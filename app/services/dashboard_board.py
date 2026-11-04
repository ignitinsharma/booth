"""Small, scoped pages for the dashboard operations board."""
import base64
import json
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from ..models import Booth, Task, TaskStatus, User
from ..timeutil import utcnow
from . import scope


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
    except (ValueError, UnicodeError, TypeError, KeyError) as exc:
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
    overdue = (Task.status.in_((TaskStatus.pending, TaskStatus.progress)) & (Task.due_at < now))
    todo = (Task.status.in_((TaskStatus.pending, TaskStatus.progress, TaskStatus.on_hold)) &
            or_(Task.status == TaskStatus.on_hold, Task.due_at.is_(None), Task.due_at >= now))
    return {"overdue": overdue, "todo": todo, "done": Task.status == TaskStatus.done}


def task_page(db: Session, user: User, column: str, cursor: str | None, limit: int) -> dict:
    state = decode_cursor(cursor, column) if cursor else None
    try:
        now = datetime.fromisoformat(state["now"]) if state else utcnow()
        after_id = int(state["id"]) if state else None
        after_at = datetime.fromisoformat(state["at"]) if state and state["at"] else None
    except (ValueError, TypeError, KeyError) as exc:
        raise HTTPException(400, "Invalid board cursor") from exc
    if state and (after_id <= 0 or (column == "overdue" and after_at is None)):
        raise HTTPException(400, "Invalid board cursor")

    filters = _task_filters(now)
    q = (select(Task, Booth.number, Booth.village, User.id, User.name)
         .join(Booth, Booth.id == Task.booth_id)
         .outerjoin(User, User.id == Task.assignee_id)
         .where(Task.booth_id.in_(scope.booth_ids(user)), filters[column]))
    if column == "overdue":
        if state:
            q = q.where(or_(Task.due_at > after_at, (Task.due_at == after_at) & (Task.id > after_id)))
        q = q.order_by(Task.due_at, Task.id)
    elif column == "todo":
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
              "priority": task.priority.value, "status": task.status.value}
             for task, number, village, person_id, name in rows]
    result = {"items": items, "next_cursor": None}
    if more:
        last = rows[-1][0]
        at = last.due_at if column != "done" else last.completed_at
        result["next_cursor"] = encode_cursor(column=column, id=last.id, at=at.isoformat() if at else None,
                                               now=now.isoformat())
    if cursor is None:
        totals = db.execute(select(*(func.sum(case((predicate, 1), else_=0)) for predicate in filters.values()))
                            .select_from(Task).where(Task.booth_id.in_(scope.booth_ids(user)))).one()
        result["counts"] = {name: int(total or 0) for name, total in zip(filters, totals)}
    return result
