"""Track recipients and read state for newly published announcements.

Revision ID: c8e5d19a4720
Revises: b7e4c2a91f30
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


revision: str = "c8e5d19a4720"
down_revision: str | None = "b7e4c2a91f30"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Existing announcements get no rows, so they remain visible history without new badges.
    op.create_table(
        "announcement_reads",
        sa.Column("announcement_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("read_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["announcement_id"], ["announcements.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("announcement_id", "user_id"),
    )
    op.create_index("ix_announcement_reads_user_read", "announcement_reads", ["user_id", "read_at"])


def downgrade() -> None:
    op.drop_index("ix_announcement_reads_user_read", table_name="announcement_reads")
    op.drop_table("announcement_reads")
