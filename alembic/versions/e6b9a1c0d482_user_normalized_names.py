"""Add an indexed account-name key without changing existing account names.

Revision ID: e6b9a1c0d482
Revises: b8f1c2d3e4a5
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

from app.names import normalize_name


revision: str = "e6b9a1c0d482"
down_revision: str | None = "b8f1c2d3e4a5"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("users", sa.Column("normalized_name", sa.String(length=255), nullable=True))
    users = sa.table("users", sa.column("id", sa.Integer()), sa.column("name", sa.String()),
                     sa.column("normalized_name", sa.String()))
    bind = op.get_bind()
    for user_id, name in bind.execute(sa.select(users.c.id, users.c.name)):
        bind.execute(sa.update(users).where(users.c.id == user_id)
                     .values(normalized_name=normalize_name(name)))
    op.create_index("ix_users_org_normalized_name", "users", ["organisation_id", "normalized_name"],
                    unique=False)


def downgrade() -> None:
    op.drop_index("ix_users_org_normalized_name", table_name="users")
    op.drop_column("users", "normalized_name")
