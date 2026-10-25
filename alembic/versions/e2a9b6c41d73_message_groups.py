"""Add custom groups and stable direct conversation keys.

Revision ID: e2a9b6c41d73
Revises: c8e5d19a4720
"""
import logging
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


revision: str = "e2a9b6c41d73"
down_revision: str | None = "c8e5d19a4720"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

logger = logging.getLogger(__name__)


def upgrade() -> None:
    with op.batch_alter_table("threads") as batch_op:
        batch_op.add_column(sa.Column("name", sa.String(60), nullable=True))
        batch_op.add_column(sa.Column("created_by", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("direct_key", sa.String(64), nullable=True))
        batch_op.create_foreign_key("fk_threads_created_by_users", "users", ["created_by"], ["id"], ondelete="SET NULL")
        batch_op.create_unique_constraint("uq_threads_direct_key", ["direct_key"])
    with op.batch_alter_table("thread_members") as batch_op:
        batch_op.add_column(sa.Column("joined_at", sa.DateTime(), nullable=True))

    members = sa.table("thread_members", sa.column("thread_id", sa.Integer()), sa.column("user_id", sa.Integer()))
    threads = sa.table("threads", sa.column("id", sa.Integer()), sa.column("kind", sa.String()),
                       sa.column("last_message_at", sa.DateTime()), sa.column("direct_key", sa.String()))
    bind = op.get_bind()
    pairs = bind.execute(
        sa.select(threads.c.id, threads.c.last_message_at, sa.func.min(members.c.user_id),
                  sa.func.max(members.c.user_id))
        .join(members, members.c.thread_id == threads.c.id)
        .where(threads.c.kind == "direct")
        .group_by(threads.c.id, threads.c.last_message_at)
        .having(sa.func.count(members.c.user_id) == 2)
        .order_by(threads.c.last_message_at.desc().nulls_last(), threads.c.id.desc())
    )
    seen: set[str] = set()
    collisions = 0
    for thread_id, _, first, second in pairs:
        key = f"{first}-{second}"
        if key in seen:
            collisions += 1
            continue
        seen.add(key)
        bind.execute(sa.update(threads).where(threads.c.id == thread_id).values(direct_key=key))
    logger.warning("Direct thread backfill: %d collision(s) left with NULL direct_key", collisions)


def downgrade() -> None:
    with op.batch_alter_table("thread_members") as batch_op:
        batch_op.drop_column("joined_at")
    with op.batch_alter_table("threads") as batch_op:
        batch_op.drop_constraint("uq_threads_direct_key", type_="unique")
        batch_op.drop_constraint("fk_threads_created_by_users", type_="foreignkey")
        batch_op.drop_column("direct_key")
        batch_op.drop_column("created_by")
        batch_op.drop_column("name")
