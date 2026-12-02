"""Users & Access: team members, roles and per-user feature access.

Admin only. There is no email service: the admin creates the account with a
username and password (or lets the server generate a one-time temporary
password) and passes the sign-in details on.
"""
import secrets
import string
import uuid
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import require_admin
from app.models.user import User
from app.services.access import ROLES, effective_permissions, normalize_permissions
from app.services.auth_service import hash_password

router = APIRouter(prefix="/users", tags=["users"])


# ─── Schemas ─────────────────────────────────────────────────────────────────

class UserOut(BaseModel):
    id: str
    name: str
    email: str
    username: Optional[str]
    role: str
    is_active: bool
    status: str
    permissions: list[str]
    custom_permissions: bool
    last_active_at: Optional[datetime]
    created_at: Optional[datetime]


USERNAME_PATTERN = r"^[A-Za-z0-9._-]{3,50}$"


class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    email: EmailStr
    # Optional sign-in name: letters, numbers, dots, dashes and underscores.
    username: Optional[str] = Field(default=None, pattern=USERNAME_PATTERN)
    # Set by the admin; omitted = generate a temporary password.
    password: Optional[str] = Field(default=None, min_length=8, max_length=128)
    role: str = "viewer"
    permissions: Optional[list[str]] = None


class UserUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    role: Optional[str] = None
    is_active: Optional[bool] = None
    # A list sets custom access; send reset_permissions=true to go back to role defaults.
    permissions: Optional[list[str]] = None
    reset_permissions: bool = False


class UserWithPassword(BaseModel):
    user: UserOut
    # Only set when the server generated the password.
    temporary_password: Optional[str] = None


# ─── Helpers ─────────────────────────────────────────────────────────────────

def to_out(user: User) -> UserOut:
    return UserOut(
        id=str(user.id),
        name=user.name,
        email=user.email,
        username=user.username,
        role=user.role,
        is_active=user.is_active,
        status="Active" if user.is_active else "Inactive",
        permissions=effective_permissions(user.role, user.permissions),
        custom_permissions=user.permissions is not None and user.role != "admin",
        last_active_at=user.last_active_at,
        created_at=user.created_at,
    )


def temporary_password() -> str:
    alphabet = string.ascii_letters + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(12))


def check_role(role: str) -> None:
    if role not in ROLES:
        raise HTTPException(422, f"Unknown role '{role}'")


async def get_user_or_404(db: AsyncSession, user_id: str) -> User:
    try:
        uid = uuid.UUID(user_id)
    except ValueError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    user = await db.get(User, uid)
    if not user:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    return user


async def other_active_admins(db: AsyncSession, user: User) -> int:
    stmt = select(func.count()).select_from(User).where(
        User.role == "admin", User.is_active.is_(True), User.id != user.id
    )
    return (await db.execute(stmt)).scalar_one()


# ─── Endpoints ───────────────────────────────────────────────────────────────

@router.get("", response_model=list[UserOut])
async def list_users(db: AsyncSession = Depends(get_db), _: User = Depends(require_admin)):
    rows = (await db.execute(select(User).order_by(User.created_at))).scalars().all()
    return [to_out(u) for u in rows]


@router.post("", response_model=UserWithPassword, status_code=status.HTTP_201_CREATED)
async def create_user(
    body: UserCreate, db: AsyncSession = Depends(get_db), _: User = Depends(require_admin)
):
    check_role(body.role)
    email = body.email.lower()
    if (await db.execute(select(User).where(User.email == email))).scalar_one_or_none():
        raise HTTPException(status.HTTP_409_CONFLICT, "A user with this email already exists")
    username = body.username.lower() if body.username else None
    if username and (await db.execute(select(User).where(User.username == username))).scalar_one_or_none():
        raise HTTPException(status.HTTP_409_CONFLICT, "This username is already taken")
    generated = body.password is None
    password = temporary_password() if generated else body.password
    user = User(
        name=body.name.strip(),
        email=email,
        username=username,
        role=body.role,
        hashed_password=hash_password(password),
        is_active=True,
        permissions=(
            normalize_permissions(body.permissions)
            if body.permissions is not None and body.role != "admin" else None
        ),
    )
    db.add(user)
    try:
        await db.commit()
    except IntegrityError:  # lost a race on the same email/username
        await db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "A user with this email or username already exists")
    await db.refresh(user)
    return UserWithPassword(user=to_out(user), temporary_password=password if generated else None)


@router.put("/{user_id}", response_model=UserOut)
async def update_user(
    user_id: str,
    body: UserUpdate,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(require_admin),
):
    user = await get_user_or_404(db, user_id)
    is_self = user.id == admin.id

    if body.role is not None:
        check_role(body.role)
        if user.role == "admin" and body.role != "admin":
            if is_self:
                raise HTTPException(status.HTTP_400_BAD_REQUEST, "You can't remove your own admin role")
            if await other_active_admins(db, user) == 0:
                raise HTTPException(status.HTTP_400_BAD_REQUEST, "There must be at least one active administrator")
        user.role = body.role

    if body.is_active is not None and body.is_active != user.is_active:
        if not body.is_active:
            if is_self:
                raise HTTPException(status.HTTP_400_BAD_REQUEST, "You can't deactivate your own account")
            if user.role == "admin" and await other_active_admins(db, user) == 0:
                raise HTTPException(status.HTTP_400_BAD_REQUEST, "There must be at least one active administrator")
        user.is_active = body.is_active

    if body.name is not None:
        user.name = body.name.strip()

    if user.role == "admin" or body.reset_permissions:
        user.permissions = None
    elif body.permissions is not None:
        user.permissions = normalize_permissions(body.permissions)

    await db.commit()
    await db.refresh(user)
    return to_out(user)


@router.post("/{user_id}/reset-password", response_model=UserWithPassword)
async def reset_password(
    user_id: str, db: AsyncSession = Depends(get_db), _: User = Depends(require_admin)
):
    user = await get_user_or_404(db, user_id)
    password = temporary_password()
    user.hashed_password = hash_password(password)
    await db.commit()
    await db.refresh(user)
    return UserWithPassword(user=to_out(user), temporary_password=password)


@router.delete("/{user_id}")
async def delete_user(
    user_id: str, db: AsyncSession = Depends(get_db), admin: User = Depends(require_admin)
):
    user = await get_user_or_404(db, user_id)
    if user.id == admin.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You can't delete your own account")
    if user.role == "admin" and user.is_active and await other_active_admins(db, user) == 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "There must be at least one active administrator")
    try:
        await db.delete(user)
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "This user created records in the workspace and can't be deleted. Deactivate them instead.",
        )
    return {"id": user_id, "deleted": True}
