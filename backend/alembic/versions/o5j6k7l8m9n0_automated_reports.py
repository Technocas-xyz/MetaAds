"""Automated Reports & Alerts

Scheduled email reports built from live Meta Ads data, their delivery
history, and alert rules.

Revision ID: o5j6k7l8m9n0
Revises: n4i5j6k7l8m9
Create Date: 2026-12-02 12:00:00.000000
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql


revision: str = "o5j6k7l8m9n0"
down_revision: Union[str, Sequence[str], None] = "n4i5j6k7l8m9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

UUID = postgresql.UUID(as_uuid=True)
JSONB = postgresql.JSONB()


def _timestamps():
    return [
        sa.Column("id", UUID, primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    ]


def upgrade() -> None:
    op.create_table(
        "automated_reports",
        *_timestamps(),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("enabled", sa.Boolean, nullable=False, server_default=sa.true()),
        sa.Column("frequency", sa.String(30), nullable=False, server_default="hourly"),
        sa.Column("timezone", sa.String(64), nullable=False, server_default="UTC"),
        sa.Column("recipients", JSONB, nullable=False, server_default="[]"),
        sa.Column("campaign_scope", sa.String(20), nullable=False, server_default="all"),
        sa.Column("campaign_ids", JSONB, nullable=False, server_default="[]"),
        sa.Column("ad_ids", JSONB, nullable=False, server_default="[]"),
        sa.Column("metrics", JSONB, nullable=False, server_default="[]"),
        sa.Column("ai_enabled", sa.Boolean, nullable=False, server_default=sa.true()),
        sa.Column("alerts_enabled", sa.Boolean, nullable=False, server_default=sa.true()),
        sa.Column("template", sa.String(30), nullable=False, server_default="professional"),
        sa.Column("next_run_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_run_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_by", UUID, sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
    )
    op.create_index("ix_automated_reports_next_run_at", "automated_reports", ["next_run_at"])

    op.create_table(
        "report_deliveries",
        sa.Column("id", UUID, primary_key=True),
        sa.Column("report_id", UUID, sa.ForeignKey("automated_reports.id", ondelete="SET NULL"), nullable=True),
        sa.Column("report_name", sa.String(255), nullable=False),
        sa.Column("kind", sa.String(20), nullable=False, server_default="report"),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("period_start", sa.DateTime(timezone=True), nullable=True),
        sa.Column("period_end", sa.DateTime(timezone=True), nullable=True),
        sa.Column("recipients", JSONB, nullable=False, server_default="[]"),
        sa.Column("subject", sa.Text, nullable=True),
        sa.Column("html", sa.Text, nullable=True),
        sa.Column("summary", JSONB, nullable=True),
        sa.Column("error", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_report_deliveries_report_id", "report_deliveries", ["report_id"])
    op.create_index("ix_report_deliveries_created_at", "report_deliveries", ["created_at"])

    op.create_table(
        "alert_rules",
        *_timestamps(),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("enabled", sa.Boolean, nullable=False, server_default=sa.true()),
        sa.Column("metric", sa.String(30), nullable=False),
        sa.Column("operator", sa.String(20), nullable=False),
        sa.Column("threshold", sa.Float, nullable=False),
        sa.Column("level", sa.String(20), nullable=False, server_default="ad"),
        sa.Column("min_spend", sa.Float, nullable=False, server_default="0"),
        sa.Column("cooldown_hours", sa.Integer, nullable=False, server_default="6"),
        sa.Column("last_triggered", JSONB, nullable=False, server_default="{}"),
        sa.Column("created_by", UUID, sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
    )


def downgrade() -> None:
    op.drop_table("alert_rules")
    op.drop_index("ix_report_deliveries_created_at", table_name="report_deliveries")
    op.drop_index("ix_report_deliveries_report_id", table_name="report_deliveries")
    op.drop_table("report_deliveries")
    op.drop_index("ix_automated_reports_next_run_at", table_name="automated_reports")
    op.drop_table("automated_reports")
