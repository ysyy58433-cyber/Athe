"""tenant settings

Revision ID: 0002_tenant_settings
Revises: 0001_initial
Create Date: 2026-12-31
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0002_tenant_settings"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("tenants", sa.Column("settings_json", sa.Text(), nullable=False, server_default="{}"))


def downgrade() -> None:
    op.drop_column("tenants", "settings_json")
