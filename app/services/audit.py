from dataclasses import dataclass
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import Select, and_, exists, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..constants import AUDIT_INFO, TASK_EVENT_COMPLETED
from ..models import AuditLog, Booth, DailyUpdate, Role, Task, TaskEvent, User
from . import scope


def log(db: Session, actor: User | None, action: str, booth: Booth | None = None, kind: str = AUDIT_INFO,
        created_at: datetime | None = None) -> None:
    """Record an action. The caller commits."""
    entry = AuditLog(actor_id=actor.id if actor else None, booth_id=booth.id if booth else None,
                     kind=kind, action=action)
    if created_at is not None:
        entry.created_at = created_at
    db.add(entry)


def visible(user: User) -> Select:
    q = select(AuditLog).order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
    if user.role == Role.admin:
        org_booths = scope.org_booth_ids(user)
        org_users = scope.org_user_ids(user)
        return q.where(or_(AuditLog.booth_id.in_(org_booths),
                           and_(AuditLog.booth_id.is_(None), AuditLog.actor_id.in_(org_users))))
    return q.where(or_(AuditLog.booth_id.in_(scope.booth_ids(user)),
                       and_(AuditLog.booth_id.is_(None), AuditLog.actor_id == user.id)))


ACTIVITY_KINDS = {"update", "task", "issue", "assign", "message", "admin", "info"}


@dataclass(frozen=True)
class ActivityFilter:
    start: datetime
    end: datetime
    booth_id: int | None = None
    person_id: int | None = None
    kind: str | None = None
    order: str = "desc"


def _activity_scope(user: User):
    actor_in_org = or_(AuditLog.actor_id.is_(None), AuditLog.actor_id.in_(scope.org_user_ids(user)))
    if user.role == Role.admin:
        return and_(actor_in_org, or_(AuditLog.booth_id.in_(scope.org_booth_ids(user)),
                                      and_(AuditLog.booth_id.is_(None),
                                           AuditLog.actor_id.in_(scope.org_user_ids(user)))))
    return and_(actor_in_org, AuditLog.booth_id.in_(scope.booth_ids(user)))


def activity_options(db: Session, user: User) -> tuple[list[Booth], list[User]]:
    """Only choices the staff member can actually filter to."""
    booths = list(db.scalars(select(Booth).where(Booth.id.in_(scope.booth_ids(user)))
                              .order_by(Booth.number, Booth.id)))
    actor_ids = select(AuditLog.actor_id).where(_activity_scope(user), AuditLog.actor_id.is_not(None))
    people = list(db.scalars(select(User).where(User.id.in_(actor_ids), User.organisation_id == user.organisation_id)
                             .order_by(User.name, User.id)))
    return booths, people


def validate_activity_ids(db: Session, user: User, filters: ActivityFilter) -> None:
    if filters.booth_id is not None:
        scope.get_booth(db, user, filters.booth_id)
    if filters.person_id is not None:
        actor_ids = select(AuditLog.actor_id).where(_activity_scope(user))
        person = db.scalar(select(User.id).where(User.id == filters.person_id,
                                                 User.organisation_id == user.organisation_id,
                                                 User.id.in_(actor_ids)))
        if person is None:
            raise HTTPException(404, "Person not found")


def _duplicate_legacy_ids(db: Session, user: User, filters: ActivityFilter) -> set[int]:
    """Hide migration-created entries already represented by unmatched old messages."""
    if filters.kind not in (None, "update"):
        return set()
    zone = ZoneInfo(user.organisation.timezone)
    # Include the neighbouring day because an update and its old message can straddle midnight.
    day = timedelta(days=1)
    start = filters.start - day if filters.start > datetime.min + day else datetime.min
    end = filters.end + day if filters.end < datetime.max - day else datetime.max
    old_query = select(AuditLog.actor_id, AuditLog.booth_id, AuditLog.action, AuditLog.created_at).where(
        _activity_scope(user), AuditLog.kind == "update", AuditLog.daily_update_id.is_(None),
        AuditLog.created_at >= start, AuditLog.created_at < end)
    if filters.booth_id is not None:
        old_query = old_query.where(AuditLog.booth_id == filters.booth_id)
    if filters.person_id is not None:
        old_query = old_query.where(AuditLog.actor_id == filters.person_id)
    old = db.execute(old_query).all()
    counts: dict[tuple[int | None, int | None, str, str], int] = defaultdict(int)
    for actor_id, booth_id, action, created_at in old:
        day = created_at.replace(tzinfo=timezone.utc).astimezone(zone).date().isoformat()
        counts[(actor_id, booth_id, action, day)] += 1
    if not counts:
        return set()
    linked_query = (select(AuditLog.id, AuditLog.actor_id, AuditLog.booth_id, AuditLog.action,
                           DailyUpdate.date)
                    .join(DailyUpdate, AuditLog.daily_update_id == DailyUpdate.id)
                    .where(_activity_scope(user), AuditLog.kind == "update",
                           DailyUpdate.tasks_completed_24h.is_(None),
                           AuditLog.created_at == DailyUpdate.created_at,
                           AuditLog.created_at >= start, AuditLog.created_at < end)
                    .order_by(DailyUpdate.id, AuditLog.id))
    if filters.booth_id is not None:
        linked_query = linked_query.where(AuditLog.booth_id == filters.booth_id)
    if filters.person_id is not None:
        linked_query = linked_query.where(AuditLog.actor_id == filters.person_id)
    linked = db.execute(linked_query).all()
    hidden: set[int] = set()
    for audit_id, actor_id, booth_id, action, day in linked:
        key = (actor_id, booth_id, action, day.isoformat())
        if counts[key] > 0:
            hidden.add(audit_id)
            counts[key] -= 1
    return hidden


def deduplicate_rows(db: Session, user: User, rows: list[AuditLog], limit: int,
                     booth_id: int | None = None, person_id: int | None = None) -> list[AuditLog]:
    """Apply the same legacy handling to the short dashboard, booth and person feeds."""
    if not rows:
        return []
    dates = [row.created_at for row in rows]
    filters = ActivityFilter(min(dates), max(dates) + timedelta(microseconds=1), booth_id, person_id)
    hidden = _duplicate_legacy_ids(db, user, filters)
    return [row for row in rows if row.id not in hidden][:limit]


def without_legacy_duplicates(db: Session, user: User, query: Select, filters: ActivityFilter) -> Select:
    hidden = _duplicate_legacy_ids(db, user, filters)
    return query.where(AuditLog.id.not_in(hidden)) if hidden else query


def activity_query(user: User, filters: ActivityFilter) -> Select:
    q = select(AuditLog).where(_activity_scope(user), AuditLog.created_at >= filters.start,
                               AuditLog.created_at < filters.end)
    if filters.booth_id is not None:
        q = q.where(AuditLog.booth_id == filters.booth_id)
    if filters.person_id is not None:
        q = q.where(AuditLog.actor_id == filters.person_id)
    if filters.kind is not None:
        q = q.where(AuditLog.kind == filters.kind)
    ordered = (AuditLog.created_at.asc(), AuditLog.id.asc()) if filters.order == "asc" else (
        AuditLog.created_at.desc(), AuditLog.id.desc())
    return q.order_by(*ordered).options(
        selectinload(AuditLog.actor), selectinload(AuditLog.booth), selectinload(AuditLog.daily_update))


def activity_page(db: Session, user: User, filters: ActivityFilter,
                  after: tuple[datetime, int] | None, limit: int = 40) -> tuple[list[AuditLog], str | None]:
    q = activity_query(user, filters)
    rows: list[AuditLog] = []
    cursor = after
    batch_size = 2 * (limit + 1)
    while len(rows) <= limit:
        page_query = q
        if cursor is not None:
            created_at, row_id = cursor
            if filters.order == "asc":
                page_query = page_query.where(or_(AuditLog.created_at > created_at,
                                                  and_(AuditLog.created_at == created_at, AuditLog.id > row_id)))
            else:
                page_query = page_query.where(or_(AuditLog.created_at < created_at,
                                                  and_(AuditLog.created_at == created_at, AuditLog.id < row_id)))
        batch = list(db.scalars(page_query.limit(batch_size)))
        if not batch:
            break
        rows.extend(deduplicate_rows(db, user, batch, batch_size,
                                     booth_id=filters.booth_id, person_id=filters.person_id))
        cursor = (batch[-1].created_at, batch[-1].id)
        if len(batch) < batch_size:
            break
    more = len(rows) > limit
    page = rows[:limit]
    cursor = f"{page[-1].created_at.isoformat(timespec='microseconds')}|{page[-1].id}" if more else None
    return page, cursor


def activity_stats(db: Session, user: User, filters: ActivityFilter) -> dict[str, int]:
    booth_ids = scope.booth_ids(user)
    booth_where = [Booth.id.in_(booth_ids)]
    if filters.booth_id is not None:
        booth_where.append(Booth.id == filters.booth_id)
    booth_total = db.scalar(select(func.count()).select_from(Booth).where(*booth_where)) or 0

    updates = reported = households = 0
    if filters.kind in (None, "update"):
        linked_audit = select(AuditLog.id).where(AuditLog.daily_update_id == DailyUpdate.id)
        hidden = _duplicate_legacy_ids(db, user, filters)
        in_range = linked_audit.where(AuditLog.created_at >= filters.start,
                                      AuditLog.created_at < filters.end)
        if hidden:
            in_range = in_range.where(AuditLog.id.not_in(hidden))
        matching_date = exists(in_range)
        if hidden:
            zone = ZoneInfo(user.organisation.timezone)
            start_day = filters.start.replace(tzinfo=timezone.utc).astimezone(zone).date()
            end_day = filters.end.replace(tzinfo=timezone.utc).astimezone(zone).date()
            hidden_updates = select(AuditLog.daily_update_id).where(AuditLog.id.in_(hidden))
            matching_date = or_(matching_date, and_(DailyUpdate.id.in_(hidden_updates),
                                                     DailyUpdate.date >= start_day,
                                                     DailyUpdate.date < end_day))
        conditions = [DailyUpdate.booth_id.in_(booth_ids), DailyUpdate.user_id.in_(scope.org_user_ids(user)),
                      or_(matching_date, and_(~exists(linked_audit),
                                               DailyUpdate.created_at >= filters.start,
                                               DailyUpdate.created_at < filters.end))]
        if filters.booth_id is not None:
            conditions.append(DailyUpdate.booth_id == filters.booth_id)
        if filters.person_id is not None:
            conditions.append(DailyUpdate.user_id == filters.person_id)
        updates, households, reported = db.execute(select(
            func.count(DailyUpdate.id), func.coalesce(func.sum(DailyUpdate.households_visited), 0),
            func.count(func.distinct(DailyUpdate.booth_id))).where(*conditions)).one()

    tasks_completed = 0
    if filters.kind in (None, "task"):
        conditions = [Task.booth_id.in_(booth_ids),
                      or_(TaskEvent.author_id.is_(None), TaskEvent.author_id.in_(scope.org_user_ids(user))),
                      TaskEvent.kind == TASK_EVENT_COMPLETED,
                      TaskEvent.created_at >= filters.start, TaskEvent.created_at < filters.end]
        if filters.booth_id is not None:
            conditions.append(Task.booth_id == filters.booth_id)
        if filters.person_id is not None:
            conditions.append(TaskEvent.author_id == filters.person_id)
        tasks_completed = db.scalar(select(func.count()).select_from(TaskEvent).join(Task).where(*conditions)) or 0
    return {"updates_submitted": int(updates), "households_visited": int(households),
            "booths_reported": int(reported), "booths_not_reported": max(0, booth_total - int(reported)),
            "tasks_completed": int(tasks_completed)}
