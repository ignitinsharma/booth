"""Add cached daily conversation summaries.

Revision ID: b8f1c2d3e4a5
Revises: f4c7d2e9a631
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


revision: str = "b8f1c2d3e4a5"
down_revision: str | None = "f4c7d2e9a631"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "thread_daily_summaries",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("thread_id", sa.Integer(), nullable=False),
        sa.Column("summary_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("bullets", sa.JSON(), nullable=False),
        sa.Column("message_count", sa.Integer(), nullable=False),
        sa.Column("first_message_id", sa.Integer(), nullable=True),
        sa.Column("last_message_id", sa.Integer(), nullable=True),
        sa.Column("first_message_at", sa.DateTime(), nullable=True),
        sa.Column("model_name", sa.String(length=100), nullable=True),
        sa.Column("error_code", sa.String(length=40), nullable=True),
        sa.Column("attempts", sa.Integer(), nullable=False),
        sa.Column("started_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["thread_id"], ["threads.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("thread_id", "summary_date", name="uq_thread_daily_summaries_thread_day"),
    )
    op.create_index("ix_thread_daily_summaries_date_status", "thread_daily_summaries",
                    ["summary_date", "status"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_thread_daily_summaries_date_status", table_name="thread_daily_summaries")
    op.drop_table("thread_daily_summaries")
