from typing import Optional

from pydantic import BaseModel


class LoginRequest(BaseModel):
    # Email address or username.
    email: str
    password: str


class TokenUser(BaseModel):
    id: Optional[str] = None
    email: str
    name: str
    username: Optional[str] = None
    role: str
    # Effective feature access ("module.action" keys) — drives what the UI shows.
    permissions: list[str] = []


class LoginResponse(BaseModel):
    token: str
    user: TokenUser
