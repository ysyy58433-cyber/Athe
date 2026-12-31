"""Persist total_pages for cross-device reading progress.

Revision ID: 0057
Revises: 0056
Create Date: 2026-12-31
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0057"
down_revision: str | None = "0056"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "reading_progress",
        sa.Column("total_pages", sa.Integer(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("reading_progress", "total_pages")
