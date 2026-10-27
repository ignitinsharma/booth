"""Complete daily update records and link their activity rows.

Revision ID: f4c7d2e9a631
Revises: e2a9b6c41d73
"""
import logging
from collections import defaultdict
from collections.abc import Sequence
from datetime import timezone
from zoneinfo import ZoneInfo

import sqlalchemy as sa
from alembic import op

from app.config import settings


revision: str = "f4c7d2e9a631"
down_revision: str | None = "e2a9b6c41d73"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

logger = logging.getLogger(__name__)
OLD_UNIQUE = "uq_daily_updates_booth_id_user_id_date"
NAMING = {"uq": "uq_%(table_name)s_%(column_0_name)s_%(column_1_name)s_%(column_2_name)s"}


def _old_unique_name(bind: sa.Connection) -> str:
    for constraint in sa.inspect(bind).get_unique_constraints("daily_updates"):
        if set(constraint["column_names"]) == {"booth_id", "user_id", "date"}:
            return constraint["name"] or OLD_UNIQUE
    raise RuntimeError("Expected daily_updates booth/user/date unique constraint was not found")


def _collision_report(bind: sa.Connection) -> None:
    updates = sa.table("daily_updates", sa.column("id"), sa.column("booth_id"),
                       sa.column("user_id"), sa.column("date", sa.Date()))
    collisions = bind.execute(sa.select(updates.c.booth_id, updates.c.date, sa.func.count())
                              .group_by(updates.c.booth_id, updates.c.date)
                              .having(sa.func.count() > 1)
                              .order_by(updates.c.booth_id, updates.c.date)).all()
    logger.warning("Daily update booth/day collisions: %d", len(collisions))
    for booth_id, day, count in collisions:
        rows = bind.execute(sa.select(updates.c.id, updates.c.user_id)
                            .where(updates.c.booth_id == booth_id, updates.c.date == day)
                            .order_by(updates.c.id)).all()
        logger.error("Collision: booth_id=%s date=%s updates=%s rows=%s", booth_id, day, count, rows)


def _link_old_activity(bind: sa.Connection) -> None:
    updates = sa.table("daily_updates", sa.column("id"), sa.column("booth_id"), sa.column("user_id"),
                       sa.column("date", sa.Date()), sa.column("created_at", sa.DateTime()))
    booths = sa.table("booths", sa.column("id"), sa.column("number"), sa.column("constituency_id"))
    constituencies = sa.table("constituencies", sa.column("id"), sa.column("organisation_id"))
    organisations = sa.table("organisations", sa.column("id"), sa.column("timezone"))
    audit = sa.table("audit_log", sa.column("id"), sa.column("actor_id"), sa.column("booth_id"),
                     sa.column("kind"), sa.column("action"), sa.column("created_at", sa.DateTime()),
                     sa.column("daily_update_id"))
    candidates: dict[tuple[int, int, str, str], list[int]] = defaultdict(list)
    rows = bind.execute(sa.select(updates.c.id, updates.c.booth_id, updates.c.user_id, updates.c.date,
                                  booths.c.number, organisations.c.timezone)
                        .join(booths, booths.c.id == updates.c.booth_id)
                        .join(constituencies, constituencies.c.id == booths.c.constituency_id)
                        .join(organisations, organisations.c.id == constituencies.c.organisation_id)).all()
    for update_id, booth_id, user_id, day, number, _zone in rows:
        candidates[(user_id, booth_id, str(day), f"Daily update submitted for Booth {number}")].append(update_id)
    matched = skipped = 0
    rows = bind.execute(sa.select(audit.c.id, audit.c.actor_id, audit.c.booth_id, audit.c.action,
                                  audit.c.created_at, organisations.c.timezone)
                        .join(booths, booths.c.id == audit.c.booth_id)
                        .join(constituencies, constituencies.c.id == booths.c.constituency_id)
                        .join(organisations, organisations.c.id == constituencies.c.organisation_id)
                        .where(audit.c.kind == "update")).all()
    audit_groups: dict[tuple[int, int, str, str], list[int]] = defaultdict(list)
    for audit_id, actor_id, booth_id, action, created_at, zone in rows:
        if actor_id is None or booth_id is None or created_at is None:
            skipped += 1
            continue
        local_day = created_at.replace(tzinfo=timezone.utc).astimezone(ZoneInfo(zone)).date().isoformat()
        audit_groups[(actor_id, booth_id, local_day, action)].append(audit_id)
    for key, audit_ids in audit_groups.items():
        matches = candidates.get(key, [])
        if len(matches) == 1 and len(audit_ids) == 1:
            bind.execute(sa.update(audit).where(audit.c.id == audit_ids[0]).values(daily_update_id=matches[0]))
            matched += 1
        else:
            skipped += len(audit_ids)
    missing = bind.execute(sa.select(updates.c.id, updates.c.user_id, updates.c.booth_id,
                                     updates.c.created_at, booths.c.number)
                           .join(booths, booths.c.id == updates.c.booth_id)
                           .outerjoin(audit, audit.c.daily_update_id == updates.c.id)
                           .where(audit.c.id.is_(None))).all()
    for update_id, user_id, booth_id, created_at, number in missing:
        bind.execute(sa.insert(audit).values(actor_id=user_id, booth_id=booth_id,
                                             daily_update_id=update_id, kind="update",
                                             action=f"Daily update submitted for Booth {number}",
                                             created_at=created_at))
    logger.warning("Old activity rows: linked=%d unmatched=%d; updates given activity=%d",
                   matched, skipped, len(missing))


def upgrade() -> None:
    bind = op.get_bind()
    _collision_report(bind)
    old_unique = _old_unique_name(bind)
    organisations_count = bind.execute(sa.text("SELECT COUNT(*) FROM organisations")).scalar_one()
    op.add_column("organisations", sa.Column("timezone", sa.String(64), nullable=False,
                                            server_default=settings.timezone))
    logger.info("Organisations backfilled with timezone %s: %d", settings.timezone, organisations_count)
    with op.batch_alter_table("daily_updates", naming_convention=NAMING) as batch_op:
        batch_op.drop_constraint(old_unique, type_="unique")
        batch_op.add_column(sa.Column("update_day", sa.Date(), nullable=True))
        batch_op.create_unique_constraint("uq_daily_updates_booth_update_day", ["booth_id", "update_day"])
        batch_op.alter_column("has_problem", existing_type=sa.Boolean(), nullable=True)
        batch_op.add_column(sa.Column("tasks_completed_24h", sa.Integer(), nullable=True))
    updates = sa.table("daily_updates", sa.column("id"), sa.column("booth_id"),
                       sa.column("date", sa.Date()), sa.column("update_day", sa.Date()))
    first_ids = sa.select(sa.func.min(updates.c.id)).group_by(updates.c.booth_id, updates.c.date)
    bind.execute(sa.update(updates).where(updates.c.id.in_(first_ids)).values(update_day=updates.c.date))
    assigned = bind.execute(sa.select(sa.func.count()).select_from(updates)
                            .where(updates.c.update_day.is_not(None))).scalar_one()
    unassigned = bind.execute(sa.select(sa.func.count()).select_from(updates)
                              .where(updates.c.update_day.is_(None))).scalar_one()
    logger.warning("Daily update days backfilled: assigned=%d legacy_collisions_null=%d", assigned, unassigned)
    with op.batch_alter_table("audit_log") as batch_op:
        batch_op.add_column(sa.Column("daily_update_id", sa.Integer(), nullable=True))
        batch_op.create_foreign_key("fk_audit_log_daily_update_id", "daily_updates", ["daily_update_id"], ["id"],
                                    ondelete="SET NULL")
        batch_op.create_index("ix_audit_log_daily_update_id", ["daily_update_id"])
    _link_old_activity(bind)
    logger.info("Daily update migration complete: existing updates=%d", bind.execute(
        sa.text("SELECT COUNT(*) FROM daily_updates")).scalar_one())


def downgrade() -> None:
    bind = op.get_bind()
    with op.batch_alter_table("audit_log") as batch_op:
        batch_op.drop_index("ix_audit_log_daily_update_id")
        batch_op.drop_constraint("fk_audit_log_daily_update_id", type_="foreignkey")
        batch_op.drop_column("daily_update_id")
    null_flags = bind.execute(sa.text("SELECT COUNT(*) FROM daily_updates WHERE has_problem IS NULL")).scalar_one()
    logger.warning("Downgrade replaces %d NULL problem flags with false", null_flags)
    bind.execute(sa.text("UPDATE daily_updates SET has_problem = :value WHERE has_problem IS NULL"), {"value": False})
    with op.batch_alter_table("daily_updates", naming_convention=NAMING) as batch_op:
        batch_op.drop_constraint("uq_daily_updates_booth_update_day", type_="unique")
        batch_op.create_unique_constraint(OLD_UNIQUE, ["booth_id", "user_id", "date"])
        batch_op.alter_column("has_problem", existing_type=sa.Boolean(), nullable=False)
        batch_op.drop_column("tasks_completed_24h")
        batch_op.drop_column("update_day")
    op.drop_column("organisations", "timezone")
    logger.info("Daily update migration downgraded")
