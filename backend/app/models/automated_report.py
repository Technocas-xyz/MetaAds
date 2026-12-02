"""Automated Reports & Alerts: scheduled email reports built from live Meta
Ads data, their delivery history, and alert rules."""
import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import TimestampedBase


class AutomatedReport(TimestampedBase):
    __tablename__ = "automated_reports"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    # hourly | every_3_hours | every_6_hours | every_12_hours | daily
    frequency: Mapped[str] = mapped_column(String(30), default="hourly", nullable=False)
    timezone: Mapped[str] = mapped_column(String(64), default="UTC", nullable=False)
    recipients: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    # "all" = every campaign with delivery; "specific" = campaign_ids / ad_ids
    campaign_scope: Mapped[str] = mapped_column(String(20), default="all", nullable=False)
    campaign_ids: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    ad_ids: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    metrics: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    ai_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    alerts_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    template: Mapped[str] = mapped_column(String(30), default="professional", nullable=False)
    next_run_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    last_run_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )


class ReportDelivery(Base):
    """One generated email: scheduled report, test email or alert."""
    __tablename__ = "report_deliveries"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    report_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("automated_reports.id", ondelete="SET NULL"), nullable=True, index=True
    )
    report_name: Mapped[str] = mapped_column(String(255), nullable=False)
    kind: Mapped[str] = mapped_column(String(20), default="report", nullable=False)  # report | test | alert
    status: Mapped[str] = mapped_column(String(20), nullable=False)  # sent | failed | skipped
    period_start: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    period_end: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    recipients: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    subject: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    html: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    summary: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False, index=True
    )


class AlertRule(TimestampedBase):
    """Checked every hour against the last complete hour of Meta data."""
    __tablename__ = "alert_rules"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    # spend | impressions | clicks | ctr | cpc | cpm | leads | messages | results | cpl
    metric: Mapped[str] = mapped_column(String(30), nullable=False)
    # gt | lt | rise_pct | drop_pct  (rise/drop = vs the previous hour, in %)
    operator: Mapped[str] = mapped_column(String(20), nullable=False)
    threshold: Mapped[float] = mapped_column(Float, nullable=False)
    level: Mapped[str] = mapped_column(String(20), default="ad", nullable=False)  # account | campaign | ad
    # Ignore entities that spent less than this in the hour (avoids noisy alerts).
    min_spend: Mapped[float] = mapped_column(Float, default=0, nullable=False)
    cooldown_hours: Mapped[int] = mapped_column(Integer, default=6, nullable=False)
    # {entity_id: iso timestamp} of the last alert per entity
    last_triggered: Mapped[dict] = mapped_column(JSONB, default=dict, nullable=False)
    created_by: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
