from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Header, HTTPException, status, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.user import User
from app.schemas.auth import LoginRequest, LoginResponse, TokenUser
from app.services.auth_service import create_access_token, hash_password, verify_password
from app.config import settings
from app.dependencies import get_current_user
from app.services.access import effective_permissions


router = APIRouter(prefix="/auth", tags=["auth"])


def token_user(user: User) -> TokenUser:
    """The signed-in user as the frontend sees it, including feature access."""
    return TokenUser(
        id=str(user.id),
        email=user.email,
        name=user.name,
        username=user.username,
        role=user.role,
        permissions=effective_permissions(user.role, user.permissions),
    )


@router.get("/me", response_model=TokenUser)
async def me(current_user: User = Depends(get_current_user)):
    """Current user with up-to-date role and feature access."""
    return token_user(current_user)


@router.post("/sso", response_model=LoginResponse)
async def sso_login(
    x_decoinks_sso_secret: str = Header(default=""),
    x_authentik_username: str = Header(default=""),
    x_authentik_email: str = Header(default=""),
    x_authentik_name: str = Header(default=""),
    x_authentik_groups: str = Header(default=""),
    db: AsyncSession = Depends(get_db),
):
    """Exchange a trusted Authentik forward-auth identity for a local JWT."""
    if not settings.SSO_SHARED_SECRET or x_decoinks_sso_secret != settings.SSO_SHARED_SECRET:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="SSO unavailable")
    username = x_authentik_username.strip().lower()
    if not username:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing SSO identity")

    email = x_authentik_email.strip().lower()
    if not email or "@" not in email:
        email = f"{username}@decoinkssuite.com"
    name = x_authentik_name.strip() or username
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if user is None:
        groups = {g.strip().lower() for g in x_authentik_groups.replace(",", ";").split(";")}
        role = "admin" if any("admin" in group for group in groups) else "analyst"
        user = User(
            email=email,
            name=name,
            role=role,
            hashed_password=hash_password(__import__("secrets").token_urlsafe(48)),
            is_active=True,
        )
        db.add(user)
        await db.flush()
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account disabled")
    user.last_active_at = datetime.now(timezone.utc)
    await db.commit()
    token = create_access_token({"sub": str(user.id), "role": user.role})
    return LoginResponse(token=token, user=token_user(user))


async def _authenticate_and_issue_token(
    login_id: str, password: str, db: AsyncSession
) -> LoginResponse:
    """Shared logic: look up user by email or username, verify password, issue JWT."""
    login_id = login_id.strip().lower()
    column = User.email if "@" in login_id else User.username
    result = await db.execute(select(User).where(column == login_id))
    user = result.scalar_one_or_none()

    if not user or not verify_password(password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/username or password",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account disabled",
        )

    user.last_active_at = datetime.now(timezone.utc)
    await db.commit()

    token = create_access_token({"sub": str(user.id), "role": user.role})
    return LoginResponse(token=token, user=token_user(user))


@router.post("/login", response_model=LoginResponse)
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    """Authenticate via JSON body. Used by the React frontend.

    Body: { "email": "<email or username>", "password": "..." }
    """
    return await _authenticate_and_issue_token(payload.email, payload.password, db)


@router.post("/token", response_model=LoginResponse, include_in_schema=False)
async def login_form(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    """Authenticate via form data. Used internally by Swagger UI's Authorize button.

    OAuth2PasswordRequestForm gives us `form_data.username` and `form_data.password`.
    `username` may be the email or the username.
    """
    return await _authenticate_and_issue_token(form_data.username, form_data.password, db)
