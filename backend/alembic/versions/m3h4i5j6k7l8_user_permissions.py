"""Per-user feature access for the Users & Access page

Adds users.permissions: a JSON list of "module.action" keys. NULL means the
user gets the defaults of their role, so existing users keep working as before.

Revision ID: m3h4i5j6k7l8
Revises: l2g3h4i5j6k7
Create Date: 2026-12-01 20:00:00.000000
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql


revision: str = "m3h4i5j6k7l8"
down_revision: Union[str, Sequence[str], None] = "l2g3h4i5j6k7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("permissions", postgresql.JSONB(), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "permissions")
