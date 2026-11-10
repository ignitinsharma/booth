"""The field person's app (/m): current booth, tasks, announcements and streak."""
from datetime import date

from fastapi import HTTPException, Request
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..constants import AUDIT_TASK, AUDIT_UPDATE, TASK_EVENT_PROGRESS
from ..models import (Announcement, AuditLog, Booth, DailyUpdate, Issue,
                      IssueKind, IssueStatus, Priority, Role, Task, TaskEvent, TaskStatus, User)
from ..timeutil import day_start_utc, local_now, local_today, organisation_today, timedelta, to_local, utcnow, when
from . import announcements as announcement_service, audit, issues as issue_service, scope, tasks as task_service
from .tasks import TaskError, set_status


def own_booths(user: User) -> list[Booth]:
    return [b for b in user.booths if b.constituency.organisation_id == user.organisation_id]


def current_booth(request: Request, user: User, booth: int | None = None) -> Booth | None:
    booths = own_booths(user)
    if not booths:
        if booth is not None:
            raise HTTPException(404, "Booth not found")
        return None
    by_id = {b.id: b for b in booths}
    if booth is not None and booth not in by_id:
        raise HTTPException(404, "Booth not found")
    if booth in by_id:
        request.session["booth_id"] = booth
    return by_id.get(request.session.get("booth_id")) or booths[0]


def my_task(db: Session, user: User, task_id: int) -> Task:
    task = db.scalar(select(Task).where(Task.id == task_id, Task.assignee_id == user.id,
                                        Task.booth_id.in_(scope.org_booth_ids(user))))
    if not task:
        raise HTTPException(404, "Task not found")
    return task


def workflow_task(db: Session, user: User, task_id: int) -> Task:
    return task_service.get(db, user, task_id) if user.role == Role.admin else my_task(db, user, task_id)


def workflow_booth(db: Session, user: User, booth_id: int) -> Booth:
    return scope.get_booth(db, user, booth_id) if user.role == Role.admin else own_booth(user, booth_id)


def pending_announcements(db: Session, user: User) -> list[Announcement]:
    return announcement_service.page(db, user, status="new", limit=5)


def streak(db: Session, user: User) -> int:
    today = organisation_today(user.organisation.timezone)
    days = set(db.scalars(select(DailyUpdate.date).where(
        DailyUpdate.user_id == user.id, DailyUpdate.booth_id.in_(scope.org_booth_ids(user)),
        DailyUpdate.date >= today - timedelta(days=60)).distinct()))
    d = today
    if d not in days:
        d -= timedelta(days=1)  # today's update may not be in yet
    n = 0
    while d in days:
        n += 1
        d -= timedelta(days=1)
    return n


def home_summary(db: Session, user: User, b: Booth | None) -> dict:
    """The numbers on the field home page for the current booth."""
    pending = open_issues = 0
    if b:
        pending = db.scalar(select(func.count()).select_from(Task).where(
            Task.booth_id == b.id, Task.assignee_id == user.id, Task.status != TaskStatus.done)) or 0
        open_issues = db.scalar(select(func.count()).select_from(Issue).where(
            Issue.booth_id == b.id, Issue.status.in_((IssueStatus.open, IssueStatus.ack)))) or 0
    updated_today = bool(b and db.scalar(select(DailyUpdate.id).where(
        DailyUpdate.booth_id == b.id, DailyUpdate.date == organisation_today(user.organisation.timezone))))
    return {"pending": pending, "open_issues": open_issues, "streak": streak(db, user),
            "announcements": pending_announcements(db, user), "updated_today": updated_today}


def acknowledge(db: Session, user: User, ann_id: int) -> bool:
    return announcement_service.mark_read(db, user, ann_id)


def my_tasks(db: Session, user: User, b: Booth | None) -> list[Task]:
    """My tasks at the booth: open ones by due date (none last), completed last."""
    if not b:
        return []
    return list(db.scalars(select(Task).options(selectinload(Task.booth), selectinload(Task.assignee))
                           .where(Task.booth_id == b.id, Task.assignee_id == user.id)
                           .order_by(Task.status == TaskStatus.done, Task.due_at.is_(None), Task.due_at)
                           .limit(50)))


def next_tasks(db: Session, user: User, limit: int = 5) -> list[Task]:
    """My open tasks across every booth, most urgent first (the Home 'Up next' list)."""
    return list(db.scalars(select(Task).options(selectinload(Task.booth), selectinload(Task.assignee))
                           .where(Task.assignee_id == user.id, Task.booth_id.in_(scope.org_booth_ids(user)),
                                  Task.status.in_((TaskStatus.pending, TaskStatus.progress)))
                           .order_by(Task.due_at.is_(None), Task.due_at, Task.id)
                           .limit(limit)))


# how soon a task is due, not its workflow status (the tasks page groups and labels by this)
BUCKETS = ("overdue", "today", "upcoming", "on_hold", "completed")


def bucket(task: Task, today: date) -> str:
    if task.status == TaskStatus.done:
        return "completed"
    if task.status == TaskStatus.on_hold:
        return "on_hold"
    if task.is_overdue:
        return "overdue"
    return "today" if task.due_at and to_local(task.due_at).date() == today else "upcoming"


def _ordered(tasks: list[Task], today: date) -> list[tuple[str, Task]]:
    """Each task with its bucket, overdue first, then today/upcoming by due date, completed most recent first."""
    rank = {name: i for i, name in enumerate(BUCKETS)}
    of = {t.id: bucket(t, today) for t in tasks}
    soon = sorted((t for t in tasks if of[t.id] != "completed"),
                  key=lambda t: (rank[of[t.id]], t.due_at is None, t.due_at or utcnow(), t.id))
    done = sorted((t for t in tasks if of[t.id] == "completed"),
                  key=lambda t: t.completed_at or utcnow(), reverse=True)
    return [(of[t.id], t) for t in soon] + [("completed", t) for t in done]


def task_board(db: Session, user: User) -> dict:
    """Every task of mine, bucketed by urgency under one heading per booth."""
    tasks = list(db.scalars(select(Task).options(selectinload(Task.booth)).where(
        Task.assignee_id == user.id, Task.booth_id.in_(scope.org_booth_ids(user)))))
    by_booth: dict[int, list[Task]] = {}
    for t in tasks:
        by_booth.setdefault(t.booth_id, []).append(t)
    booths = {b.id: b for b in own_booths(user)}
    booths.update({t.booth.id: t.booth for t in tasks})  # a task can outlive the assignment it was created under

    today, counts, rows = local_today(), {"overdue": 0, "today": 0, "on_hold": 0, "completed": 0}, []
    for b in sorted(booths.values(), key=lambda x: x.number):
        pairs = _ordered(by_booth.get(b.id, []), today)
        n = {name: sum(1 for x, _ in pairs if x == name) for name in BUCKETS}
        counts = {k: counts[k] + n[k] for k in counts}
        rows.append({
            "id": b.id, "number": b.number, "village": b.village,
            "active": n["overdue"] + n["today"] + n["upcoming"] + n["on_hold"],
            "completed": n["completed"], "overdue": n["overdue"], "on_hold": n["on_hold"],
            "tasks": [{"id": t.id, "title": t.title, "booth": b.number, "due": when(t.due_at),
                       "bucket": name, "overdue": name == "overdue"} for name, t in pairs],
        })
    # booths with something overdue first, then booths with work, then the quiet ones
    rows.sort(key=lambda r: (r["overdue"] == 0, r["active"] == 0, r["number"]))
    return {"server_now": local_now().isoformat(timespec="seconds"), "counts": counts, "booths": rows}


def start_task(db: Session, user: User, task: Task) -> None:
    if task.status == TaskStatus.on_hold:
        raise TaskError("Resume the task before starting it")
    if task.status == TaskStatus.pending:
        set_status(db, task, user, TaskStatus.progress)


def hold_task(db: Session, user: User, task: Task, reason: str = "") -> None:
    if task.status != TaskStatus.progress:
        raise TaskError("Start the task before putting it on hold")
    set_status(db, task, user, TaskStatus.on_hold, reason.strip()[:200])


def resume_task(db: Session, user: User, task: Task) -> None:
    if task.status != TaskStatus.on_hold:
        raise TaskError("This task is not on hold")
    set_status(db, task, user, TaskStatus.progress)


def send_update(db: Session, user: User, task: Task, note: str, photo: str | None) -> bool:
    """A progress note and/or photo for the leader; starts a pending task. False if both are empty."""
    if task.status == TaskStatus.on_hold:
        raise TaskError("Resume the task before sending an update")
    note = note.strip()
    if not note and not photo:
        return False
    if task.status == TaskStatus.pending:
        set_status(db, task, user, TaskStatus.progress)
    task.events.append(TaskEvent(author_id=user.id, kind=TASK_EVENT_PROGRESS, note=note, attachment=photo))
    audit.log(db, user, f"Progress update on task #{task.id}", booth=task.booth, kind=AUDIT_TASK)
    return True


def complete_task(db: Session, user: User, task: Task, note: str = "") -> None:
    if task.status == TaskStatus.on_hold:
        raise TaskError("Resume the task before changing its status")
    set_status(db, task, user, TaskStatus.done, note.strip())


class ReportError(ValueError):
    """A message to show the field person."""


def _float(v: str) -> float | None:
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def own_booth(user: User, booth_id: int) -> Booth:
    """One of the user's booths; check this before saving any upload."""
    booth = next((b for b in own_booths(user) if b.id == booth_id), None)
    if not booth:
        raise HTTPException(404, "Booth not found")
    return booth


def report_issue(db: Session, user: User, *, booth_id: int, kind: str, text: str, priority: str,
                 task_id: int | None, latitude: str, longitude: str, photo: str | None, voice: str | None) -> Issue:
    """An issue from the field or an admin. The booth and blocking task must be in the user's scope."""
    booth = workflow_booth(db, user, booth_id)
    if not text.strip() and not voice and not photo:
        raise ReportError("Tell us what happened — type, add a photo or record a voice note")
    blocking = workflow_task(db, user, task_id) if task_id else None
    if blocking and blocking.booth_id != booth.id:
        raise ReportError("That task belongs to a different booth")
    return issue_service.create(
        db, user, booth=booth, kind=IssueKind(kind) if kind in IssueKind.__members__ else IssueKind.other,
        priority=Priority(priority) if priority in Priority.__members__ else Priority.normal, text=text,
        attachment=photo, voice=voice, latitude=_float(latitude), longitude=_float(longitude),
        blocking_task_id=blocking.id if blocking else None)


def booths_progress(db: Session, user: User) -> dict[int, tuple[int, int]]:
    """Per booth: (done, total) of my tasks there, counting open ones and those finished in the last day."""
    ids = [b.id for b in own_booths(user)]
    return {bid: (int(done or 0), int(total)) for bid, done, total in db.execute(
        select(Task.booth_id, func.sum(case((Task.status == TaskStatus.done, 1), else_=0)), func.count())
        .where(Task.booth_id.in_(ids), Task.assignee_id == user.id,
               or_(Task.status != TaskStatus.done, Task.completed_at >= utcnow() - timedelta(days=1)))
        .group_by(Task.booth_id))}


def home_totals(db: Session, user: User, streak_days: int) -> dict:
    """My numbers across every booth I cover: open tasks, overdue tasks, open issues, booth count."""
    ids = [b.id for b in own_booths(user)]
    open_tasks = db.scalar(select(func.count()).select_from(Task).where(
        Task.assignee_id == user.id, Task.booth_id.in_(scope.org_booth_ids(user)),
        Task.status != TaskStatus.done)) or 0
    overdue = db.scalar(select(func.count()).select_from(Task).where(
        Task.assignee_id == user.id, Task.booth_id.in_(scope.org_booth_ids(user)),
        Task.status.in_((TaskStatus.pending, TaskStatus.progress)),
        Task.due_at.is_not(None), Task.due_at < utcnow())) or 0
    open_issues = 0
    if ids:
        open_issues = db.scalar(select(func.count()).select_from(Issue).where(
            Issue.booth_id.in_(ids), Issue.status.in_((IssueStatus.open, IssueStatus.ack)))) or 0
    return {"open_tasks": int(open_tasks), "overdue": int(overdue), "open_issues": int(open_issues),
            "booths": len(ids), "streak": streak_days}


def booth_rows(db: Session, user: User) -> list[dict]:
    """One row per booth I cover: my task counts there and its open issues (the Home booth cards)."""
    ids = [b.id for b in own_booths(user)]
    pending = dict(db.execute(select(Task.booth_id, func.count()).where(
        Task.booth_id.in_(ids), Task.assignee_id == user.id, Task.status != TaskStatus.done)
        .group_by(Task.booth_id)).all()) if ids else {}
    issues = dict(db.execute(select(Issue.booth_id, func.count()).where(
        Issue.booth_id.in_(ids), Issue.status.in_((IssueStatus.open, IssueStatus.ack)))
        .group_by(Issue.booth_id)).all()) if ids else {}
    progress = booths_progress(db, user)
    return [{"id": b.id, "number": b.number, "village": b.village, "pending": int(pending.get(b.id, 0)),
             "done": int(progress.get(b.id, (0, 0))[0]), "total": int(progress.get(b.id, (0, 0))[1]),
             "open_issues": int(issues.get(b.id, 0))}
            for b in sorted(own_booths(user), key=lambda x: x.number)]


def week_activity(db: Session, user: User, days: int = 7, keep: int = 5) -> list[dict]:
    """My tasks completed per local day, oldest first, for the last `days` days."""
    start = local_today() - timedelta(days=days - 1)
    done = db.scalars(select(Task).options(selectinload(Task.booth)).where(
        Task.assignee_id == user.id, Task.booth_id.in_(scope.org_booth_ids(user)), Task.status == TaskStatus.done,
        Task.completed_at >= day_start_utc(start)).order_by(Task.completed_at.desc()))
    by_day = {start + timedelta(days=i): {"count": 0, "tasks": []} for i in range(days)}
    for t in done:
        day = by_day.get(to_local(t.completed_at).date()) if t.completed_at else None
        if day is not None:
            day["count"] += 1
            if len(day["tasks"]) < keep:
                day["tasks"].append({"id": t.id, "title": t.title, "booth": t.booth.number})
    return [{"date": d.isoformat(), "label": d.strftime("%a"), "count": v["count"], "tasks": v["tasks"]}
            for d, v in by_day.items()]


def recent_issues(db: Session, user: User, limit: int = 3) -> list[Issue]:
    """Open or acknowledged issues at my booths, newest first (the Home issues panel)."""
    ids = [b.id for b in own_booths(user)]
    if not ids:
        return []
    return list(db.scalars(select(Issue).options(selectinload(Issue.booth)).where(
        Issue.booth_id.in_(ids), Issue.status.in_((IssueStatus.open, IssueStatus.ack)))
        .order_by(Issue.created_at.desc()).limit(limit)))


def daily_summary(db: Session, user: User, b: Booth | None) -> dict:
    """Today's update for the booth (if any), my tasks done in the last 24h, and booths still to update today."""
    if not b:
        return {"existing": None, "done_today": None, "remaining": 0, "submitted_today": []}
    today = organisation_today(user.organisation.timezone)
    existing = db.scalar(select(DailyUpdate).where(DailyUpdate.booth_id == b.id, DailyUpdate.user_id == user.id,
                                                   DailyUpdate.date == today))
    done_today = db.scalar(select(func.count()).select_from(Task).where(
        Task.booth_id == b.id, Task.assignee_id == user.id, Task.status == TaskStatus.done,
        Task.completed_at >= utcnow() - timedelta(hours=24))) or 0
    submitted = set(db.scalars(select(DailyUpdate.booth_id).where(
        DailyUpdate.booth_id.in_(scope.booth_ids(user)),
        DailyUpdate.date == today)))
    return {"existing": existing, "done_today": done_today,
            "remaining": sum(1 for x in own_booths(user) if x.id not in submitted),
            "submitted_today": sorted(submitted)}


class DailyDuplicate(ValueError):
    def __init__(self, code: str):
        self.code = code
        super().__init__("You already submitted an update for this booth today." if code == "already_submitted_by_you"
                         else "Another worker already submitted an update for this booth today.")


def save_daily(db: Session, user: User, booth: Booth, summary: str, households: int) -> DailyUpdate:
    """Create exactly one update per booth and organisation-local day."""
    today = organisation_today(user.organisation.timezone)
    existing = db.scalar(select(DailyUpdate).where(DailyUpdate.booth_id == booth.id, DailyUpdate.date == today))
    if existing:
        raise DailyDuplicate("already_submitted_by_you" if existing.user_id == user.id
                             else "already_submitted_by_other")
    maximum = booth.electors if booth.electors is not None else 9999
    if households > maximum:
        raise ValueError(f"Households visited cannot exceed {maximum} for Booth {booth.number}.")
    completed = db.scalar(select(func.count()).select_from(Task).where(
        Task.booth_id == booth.id, Task.assignee_id == user.id, Task.status == TaskStatus.done,
        Task.completed_at >= utcnow() - timedelta(hours=24))) or 0
    moment = utcnow()
    upd = DailyUpdate(booth_id=booth.id, user_id=user.id, date=today, update_day=today, summary=summary.strip(),
                      households_visited=households, has_problem=None, tasks_completed_24h=completed,
                      created_at=moment)
    db.add(upd)
    db.flush()
    db.add(AuditLog(actor_id=user.id, booth_id=booth.id, daily_update_id=upd.id, kind=AUDIT_UPDATE,
                    action=f"Daily update submitted for Booth {booth.number}", created_at=moment))
    return upd


def me_summary(db: Session, user: User) -> dict:
    """The field Me page: my task and issue counts, and what I did today (oldest first)."""
    count = lambda *where: db.scalar(select(func.count()).select_from(where[0]).where(*where[1:])) or 0  # noqa: E731
    return {
        "task_total": count(Task, Task.assignee_id == user.id, Task.booth_id.in_(scope.org_booth_ids(user))),
        "task_done": count(Task, Task.assignee_id == user.id, Task.booth_id.in_(scope.org_booth_ids(user)),
                           Task.status == TaskStatus.done),
        "issues": count(Issue, Issue.reported_by_id == user.id, Issue.booth_id.in_(scope.org_booth_ids(user))),
        "today": audit.deduplicate_rows(db, user, list(db.scalars(
            select(AuditLog).where(AuditLog.actor_id == user.id,
                                   or_(AuditLog.booth_id.is_(None),
                                       AuditLog.booth_id.in_(scope.org_booth_ids(user))),
                                   AuditLog.created_at >= day_start_utc(
                                       organisation_today(user.organisation.timezone),
                                       user.organisation.timezone))
            .order_by(AuditLog.created_at, AuditLog.id).limit(60))), 30, person_id=user.id),
    }
