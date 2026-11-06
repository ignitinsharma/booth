"""Small, scoped pages for the dashboard operations board."""
import base64
import binascii
import json
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from ..constants import AUDIT_TASK, TASK_EVENT_NUDGED
from ..models import AnnouncementRead, Booth, DailyUpdate, Issue, IssueStatus, Task, TaskEvent, TaskStatus, User
from ..timeutil import ago, organisation_today, timedelta, utcnow, when
from ..labels import booth_label
from . import announcements, audit, message_policy, messaging, people as people_service, scope


def encode_cursor(**values) -> str:
    raw = json.dumps(values, separators=(",", ":")).encode()
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def decode_cursor(cursor: str, column: str) -> dict:
    try:
        raw = base64.urlsafe_b64decode(cursor + "=" * (-len(cursor) % 4))
        values = json.loads(raw)
        if not isinstance(values, dict) or values.get("column") != column:
            raise ValueError
        return values
    except (ValueError, UnicodeError, TypeError, KeyError, binascii.Error) as exc:
        raise HTTPException(400, "Invalid board cursor") from exc


def due_label(due_at: datetime | None, now: datetime, timezone_name: str) -> str:
    """Count whole local calendar-day differences; partial late days stay 'Due today'."""
    if due_at is None:
        return "No due date"
    zone = ZoneInfo(timezone_name)
    due = due_at.replace(tzinfo=timezone.utc).astimezone(zone).date()
    today = now.replace(tzinfo=timezone.utc).astimezone(zone).date()
    days = (due - today).days
    if days == -1:
        return "Due yesterday"
    if days < -1:
        return f"{-days} days late"
    if days == 0:
        return "Due today"
    if days == 1:
        return "Due tomorrow"
    return f"Due {due.strftime('%a') if days <= 6 else due.strftime('%-d %b')}"


def _task_filters(now: datetime):
    return {"todo": Task.status == TaskStatus.pending,
            "in_progress": Task.status == TaskStatus.progress,
            "on_hold": Task.status == TaskStatus.on_hold,
            "done": Task.status == TaskStatus.done}


def _task_counts(db: Session, user: User) -> dict[str, int]:
    filters = _task_filters(utcnow())
    totals = db.execute(select(*(func.sum(case((predicate, 1), else_=0)) for predicate in filters.values()))
                        .select_from(Task).where(Task.booth_id.in_(scope.booth_ids(user)))).one()
    return {name: int(total or 0) for name, total in zip(filters, totals)}


def task_page(db: Session, user: User, column: str, cursor: str | None, limit: int,
              *, include_counts: bool = True) -> dict:
    state = decode_cursor(cursor, column) if cursor else None
    try:
        now = datetime.fromisoformat(state["now"]) if state else utcnow()
        after_id = int(state["id"]) if state else None
        after_at = datetime.fromisoformat(state["at"]) if state and state["at"] else None
    except (ValueError, TypeError, KeyError) as exc:
        raise HTTPException(400, "Invalid board cursor") from exc
    if state and after_id <= 0:
        raise HTTPException(400, "Invalid board cursor")

    filters = _task_filters(now)
    q = (select(Task, Booth.number, Booth.village, User.id, User.name)
         .join(Booth, Booth.id == Task.booth_id)
         .outerjoin(User, User.id == Task.assignee_id)
         .where(Task.booth_id.in_(scope.booth_ids(user)), filters[column]))
    if column != "done":
        if state:
            q = q.where((Task.due_at.is_(None) & (Task.id > after_id)) if after_at is None else or_(
                Task.due_at > after_at, (Task.due_at == after_at) & (Task.id > after_id), Task.due_at.is_(None)))
        q = q.order_by(Task.due_at.is_(None), Task.due_at, Task.id)
    else:
        if state:
            q = q.where((Task.completed_at.is_(None) & (Task.id < after_id)) if after_at is None else or_(
                Task.completed_at < after_at, (Task.completed_at == after_at) & (Task.id < after_id),
                Task.completed_at.is_(None)))
        q = q.order_by(Task.completed_at.is_(None), Task.completed_at.desc(), Task.id.desc())
    rows = list(db.execute(q.limit(limit + 1)))
    more = len(rows) > limit
    rows = rows[:limit]
    items = [{"id": task.id, "title": task.title, "booth_number": number, "village": village,
              "assignee": {"id": person_id, "name": name} if person_id else None,
              "due_label": due_label(task.due_at, now, user.organisation.timezone),
              "due_at": task.due_at.isoformat() + "Z" if task.due_at else None,
              "is_overdue": bool(task.due_at and task.due_at < now and task.status not in
                                 (TaskStatus.done, TaskStatus.on_hold)),
              "priority": task.priority.value, "status": task.status.value}
             for task, number, village, person_id, name in rows]
    result = {"items": items, "next_cursor": None}
    if more:
        last = rows[-1][0]
        at = last.due_at if column != "done" else last.completed_at
        result["next_cursor"] = encode_cursor(column=column, id=last.id, at=at.isoformat() if at else None,
                                               now=now.isoformat())
    if cursor is None and include_counts:
        result["counts"] = _task_counts(db, user)
    return result


def task_board(db: Session, user: User, limit: int) -> dict:
    columns = ("todo", "in_progress", "on_hold", "done")
    pages = {column: task_page(db, user, column, None, limit, include_counts=False) for column in columns}
    return {"columns": pages, "counts": _task_counts(db, user)}


def issue_page(db: Session, user: User, column: str, cursor: str | None, limit: int) -> dict:
    state = decode_cursor(cursor, column) if cursor else None
    try:
        after_id = int(state["id"]) if state else None
        after_at = datetime.fromisoformat(state["at"]) if state else None
    except (ValueError, TypeError, KeyError) as exc:
        raise HTTPException(400, "Invalid board cursor") from exc
    if state and (after_id <= 0 or after_at is None):
        raise HTTPException(400, "Invalid board cursor")
    filters = {"new": Issue.status == IssueStatus.open,
               "acknowledged": Issue.status == IssueStatus.ack,
               "resolved": Issue.status.in_((IssueStatus.resolved, IssueStatus.dismissed))}
    q = (select(Issue, Booth.number, Booth.village, User.name)
         .join(Booth, Booth.id == Issue.booth_id)
         .outerjoin(User, User.id == Issue.reported_by_id)
         .where(Issue.booth_id.in_(scope.booth_ids(user)), filters[column]))
    if state:
        q = q.where(or_(Issue.created_at < after_at,
                        (Issue.created_at == after_at) & (Issue.id < after_id)))
    rows = list(db.execute(q.order_by(Issue.created_at.desc(), Issue.id.desc()).limit(limit + 1)))
    more = len(rows) > limit
    rows = rows[:limit]
    result = {"items": [{"id": issue.id, "text": issue.text, "booth_number": number,
                          "village": village, "reporter": reporter, "ago": ago(issue.created_at),
                          "priority": issue.priority.value, "status": issue.status.value}
                         for issue, number, village, reporter in rows], "next_cursor": None}
    if more:
        last = rows[-1][0]
        result["next_cursor"] = encode_cursor(column=column, at=last.created_at.isoformat(), id=last.id)
    if cursor is None:
        totals = db.execute(select(*(func.sum(case((predicate, 1), else_=0)) for predicate in filters.values()))
                            .select_from(Issue).where(Issue.booth_id.in_(scope.booth_ids(user)))).one()
        result["counts"] = {name: int(total or 0) for name, total in zip(filters, totals)}
    return result


def announcement_page(db: Session, user: User, cursor: int | None, limit: int) -> dict:
    rows = announcements.page(db, user, before=cursor, limit=limit + 1)
    more = len(rows) > limit
    rows = rows[:limit]
    ids = [ann.id for ann in rows]
    # Denominator is every publication-time recipient in AnnouncementRead, including staff;
    # it does not drift when booth assignments later change.
    receipt_counts = {ann_id: (total, read) for ann_id, total, read in db.execute(
        select(AnnouncementRead.announcement_id, func.count(),
               func.sum(case((AnnouncementRead.read_at.is_not(None), 1), else_=0)))
        .where(AnnouncementRead.announcement_id.in_(ids))
        .group_by(AnnouncementRead.announcement_id))}
    visible = set(db.scalars(scope.booth_ids(user)))
    items = []
    for ann in rows:
        numbers = [booth.number for booth in ann.booths if booth.id in visible]
        audience = booth_label(numbers) if len(numbers) <= 6 else f"{len(numbers)} booths"
        if ann.contacts_only:
            audience += " · contacts only"
        total, read = receipt_counts.get(ann.id, (0, 0))
        items.append({"id": ann.id, "title": ann.title, "body_preview": ann.body[:180],
                      "audience": audience, "created_date": when(ann.created_at),
                      "read_count": int(read), "recipient_count": int(total),
                      "read_pct": round(100 * read / total) if total else 0})
    return {"items": items, "next_cursor": str(rows[-1].id) if more else None}


PEOPLE_SILENT_DAYS = 2


def people_page(db: Session, user: User, page: int, limit: int) -> dict:
    """Silent means no daily update for two whole campaign-local calendar days."""
    listing = people_service.listing(db, user)
    people = listing["people"]
    ids = [person.id for person in people]
    today = organisation_today(user.organisation.timezone)
    first_day = today - timedelta(days=6)
    checkins = {person_id: set() for person_id in ids}
    for person_id, date in db.execute(select(DailyUpdate.user_id, DailyUpdate.date).where(
        DailyUpdate.user_id.in_(ids), DailyUpdate.booth_id.in_(scope.booth_ids(user)),
        DailyUpdate.date >= first_day, DailyUpdate.date <= today).distinct()):
        checkins[person_id].add(date)
    last_dates = dict(db.execute(select(DailyUpdate.user_id, func.max(DailyUpdate.date)).where(
        DailyUpdate.user_id.in_(ids), DailyUpdate.booth_id.in_(scope.booth_ids(user)))
        .group_by(DailyUpdate.user_id)).all())
    visible = set(db.scalars(scope.booth_ids(user)))

    def sort_key(person: User):
        last = last_dates.get(person.id)
        silent = (today - last).days if last else None
        done, total = listing["task_counts"].get(person.id, (0, 0))
        return (-1 if silent is None else -silent, done / total if total else 0, person.name, person.id)

    people.sort(key=sort_key)
    sliced = people[(page - 1) * limit:page * limit]
    items = []
    for person in sliced:
        last = last_dates.get(person.id)
        silent = (today - last).days if last else None
        done, total = listing["task_counts"].get(person.id, (0, 0))
        assignments = [assignment for assignment in person.assignments if assignment.booth_id in visible]
        items.append({"id": person.id, "name": person.name,
                      "is_lead": any(a.is_contact for a in assignments),
                      "booths": sorted(a.booth.number for a in assignments),
                      "checkin_days": [first_day + timedelta(days=n) in checkins[person.id] for n in range(7)],
                      "checkin_dates": [(first_day + timedelta(days=n)).isoformat() for n in range(7)],
                      "tasks_done": done, "tasks_total": total, "silent_days": silent,
                      "status": "silent" if silent is None or silent >= PEOPLE_SILENT_DAYS else "on_track"})
    return {"items": items, "next_cursor": str(page + 1) if page * limit < len(people) else None,
            **({"counts": {"all": len(people)}} if page == 1 else {})}


def nudge_task(db: Session, user: User, task_id: int) -> None:
    """Lock the task, then enforce one durable nudge per task in any rolling hour."""
    task = db.scalar(select(Task).where(Task.id == task_id, Task.booth_id.in_(scope.booth_ids(user)))
                     .with_for_update())
    if task is None:
        raise HTTPException(404, "Task not found")
    if not task.is_overdue:
        raise HTTPException(400, "Only overdue tasks can be nudged")
    if not task.assignee or not message_policy.can_message(user, task.assignee):
        raise HTTPException(400, "This task has no eligible assignee to nudge")
    now = utcnow()
    recent = db.scalar(select(TaskEvent.id).where(
        TaskEvent.task_id == task.id, TaskEvent.kind == TASK_EVENT_NUDGED,
        TaskEvent.created_at > now - timedelta(hours=1)).limit(1))
    if recent is not None:
        raise HTTPException(429, "This task was nudged in the last hour")
    label = due_label(task.due_at, now, user.organisation.timezone)
    messaging.send_direct(db, user, task.assignee, f"Reminder: {task.title} is overdue ({label}).")
    db.add(TaskEvent(task_id=task.id, author_id=user.id, kind=TASK_EVENT_NUDGED,
                     note=f"Nudge sent to {task.assignee.name}", created_at=now))
    audit.log(db, user, f"Task #{task.id} nudged", booth=task.booth, kind=AUDIT_TASK, created_at=now)
