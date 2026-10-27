from dataclasses import dataclass
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy import Select, and_, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..constants import AUDIT_INFO, TASK_EVENT_COMPLETED
from ..models import AuditLog, Booth, DailyUpdate, Role, Task, TaskEvent, User
from . import scope


def log(db: Session, actor: User | None, action: str, booth: Booth | None = None, kind: str = AUDIT_INFO) -> None:
    """Record an action. The caller commits."""
    db.add(AuditLog(actor_id=actor.id if actor else None, booth_id=booth.id if booth else None,
                    kind=kind, action=action))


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
    if after is not None:
        created_at, row_id = after
        if filters.order == "asc":
            q = q.where(or_(AuditLog.created_at > created_at,
                            and_(AuditLog.created_at == created_at, AuditLog.id > row_id)))
        else:
            q = q.where(or_(AuditLog.created_at < created_at,
                            and_(AuditLog.created_at == created_at, AuditLog.id < row_id)))
    rows = list(db.scalars(q.limit(limit + 1)))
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
        conditions = [DailyUpdate.booth_id.in_(booth_ids), DailyUpdate.user_id.in_(scope.org_user_ids(user)),
                      DailyUpdate.created_at >= filters.start,
                      DailyUpdate.created_at < filters.end]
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
