"""Indexes for scoped operations-board pagination and check-ins.

Revision ID: a5d6e7f80910
Revises: e6b9a1c0d482
"""
from collections.abc import Sequence

from alembic import op


revision: str = "a5d6e7f80910"
down_revision: str | None = "e6b9a1c0d482"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_index("ix_tasks_board_due", "tasks", ["booth_id", "status", "due_at", "id"])
    op.create_index("ix_tasks_board_done", "tasks", ["booth_id", "status", "completed_at", "id"])
    op.create_index("ix_issues_board_created", "issues", ["booth_id", "status", "created_at", "id"])
    op.create_index("ix_daily_updates_user_date", "daily_updates", ["user_id", "date"])


def downgrade() -> None:
    op.drop_index("ix_daily_updates_user_date", table_name="daily_updates")
    op.drop_index("ix_issues_board_created", table_name="issues")
    op.drop_index("ix_tasks_board_done", table_name="tasks")
    op.drop_index("ix_tasks_board_due", table_name="tasks")
