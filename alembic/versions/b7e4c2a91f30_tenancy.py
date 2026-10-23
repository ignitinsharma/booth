"""tenancy: organisation flag, user organisation, email accounts

Revision ID: b7e4c2a91f30
Revises: 8f3c1a2b7d64
Create Date: 2026-10-21 14:30:00.000000
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op


revision: str = "b7e4c2a91f30"
down_revision: str | None = "8f3c1a2b7d64"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("organisations", schema=None) as batch_op:
        batch_op.add_column(sa.Column("is_tenant", sa.Boolean(), nullable=False, server_default=sa.false()))

    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.add_column(sa.Column("organisation_id", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("email", sa.String(length=255), nullable=True))
        batch_op.alter_column("phone", existing_type=sa.String(length=20), nullable=True)
        batch_op.create_foreign_key("fk_users_organisation_id", "organisations", ["organisation_id"], ["id"],
                                    ondelete="CASCADE")
        batch_op.create_index(batch_op.f("ix_users_organisation_id"), ["organisation_id"], unique=False)
        batch_op.create_index(batch_op.f("ix_users_email"), ["email"], unique=True)

    # Backfill every existing user onto the demo organisation (the first existing one).
    bind = op.get_bind()
    org_id = bind.execute(sa.text("SELECT id FROM organisations ORDER BY id LIMIT 1")).scalar()
    users = bind.execute(sa.text("SELECT COUNT(*) FROM users")).scalar()
    if users and org_id is None:
        bind.execute(sa.text("INSERT INTO organisations (name, is_tenant) VALUES ('Campaign team', :is_tenant)"),
                     {"is_tenant": False})
        org_id = bind.execute(sa.text("SELECT id FROM organisations ORDER BY id LIMIT 1")).scalar()
    if org_id is not None:
        bind.execute(sa.text("UPDATE users SET organisation_id = :org_id WHERE organisation_id IS NULL"),
                     {"org_id": org_id})


def downgrade() -> None:
    # phone was nullable only after this migration; email-only accounts get a placeholder so
    # the old NOT NULL + unique constraint can be restored.
    bind = op.get_bind()
    for (user_id,) in bind.execute(sa.text("SELECT id FROM users WHERE phone IS NULL")).fetchall():
        bind.execute(sa.text("UPDATE users SET phone = :phone WHERE id = :id"),
                     {"phone": f"missing-{user_id:010d}", "id": user_id})

    with op.batch_alter_table("users", schema=None) as batch_op:
        batch_op.drop_index("ix_users_email")
        batch_op.drop_index("ix_users_organisation_id")
        batch_op.drop_constraint("fk_users_organisation_id", type_="foreignkey")
        batch_op.alter_column("phone", existing_type=sa.String(length=20), nullable=False)
        batch_op.drop_column("email")
        batch_op.drop_column("organisation_id")

    with op.batch_alter_table("organisations", schema=None) as batch_op:
        batch_op.drop_column("is_tenant")
