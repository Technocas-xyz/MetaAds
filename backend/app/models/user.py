from datetime import datetime
from typing import Optional
from sqlalchemy import String, Text, Boolean, DateTime
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import TimestampedBase


class User(TimestampedBase):
    __tablename__ = "users"

    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    # Optional sign-in name (lowercase); users can sign in with email or username.
    username: Mapped[Optional[str]] = mapped_column(String(50), unique=True, nullable=True, index=True)
    hashed_password: Mapped[str] = mapped_column(Text, nullable=False)
    role: Mapped[str] = mapped_column(String(20), nullable=False, default="analyst")
    avatar_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    # Feature access as "module.action" keys; NULL = the role's defaults.
    # See app/services/access.py.
    permissions: Mapped[Optional[list]] = mapped_column(JSONB, nullable=True)
    last_active_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    competitors_created = relationship(
        "Competitor", back_populates="creator", foreign_keys="Competitor.created_by"
    )
    briefs_created = relationship(
        "Brief", back_populates="creator", foreign_keys="Brief.created_by"
    )
    campaigns_created = relationship(
        "Campaign", back_populates="creator", foreign_keys="Campaign.created_by"
    )