"""The field person's app (/m): the current booth, their tasks, pending announcements and streak.
Shared by the Jinja field app (routers/worker.py) and the JSON API."""
from datetime import date

from fastapi import HTTPException, Request
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..models import (Acknowledgement, Announcement, Assignment, AuditLog, Booth, DailyUpdate, Issue, IssueKind, IssueStatus,
                      Priority, Task, TaskEvent, TaskStatus, User, announcement_booths)
from ..timeutil import day_start_utc, local_now, local_today, timedelta, to_local, utcnow, when
from . import audit
from .tasks import set_status


def current_booth(request: Request, user: User, booth: int | None = None) -> Booth | None:
    booths = user.booths
    if not booths:
        return None
    by_id = {b.id: b for b in booths}
    if booth in by_id:
        request.session["booth_id"] = booth
    return by_id.get(request.session.get("booth_id")) or booths[0]


def my_task(db: Session, user: User, task_id: int) -> Task:
    task = db.scalar(select(Task).where(Task.id == task_id, Task.assignee_id == user.id))
    if not task:
        raise HTTPException(404, "Task not found")
    return task


def pending_announcements(db: Session, user: User) -> list[Announcement]:
    my_booths = select(Assignment.booth_id).where(Assignment.user_id == user.id)
    contact_booths = select(Assignment.booth_id).where(Assignment.user_id == user.id, Assignment.is_contact.is_(True))
    targeted = select(announcement_booths.c.announcement_id).where(announcement_booths.c.booth_id.in_(my_booths))
    targeted_contacts = select(announcement_booths.c.announcement_id).where(
        announcement_booths.c.booth_id.in_(contact_booths))
    acked = select(Acknowledgement.announcement_id).where(Acknowledgement.user_id == user.id)
    return list(db.scalars(
        select(Announcement).where(
            or_(Announcement.id.in_(targeted) & ~Announcement.contacts_only,
                Announcement.id.in_(targeted_contacts) & Announcement.contacts_only),
            Announcement.id.not_in(acked),
            Announcement.created_at >= utcnow() - timedelta(days=14))
        .order_by(Announcement.created_at.desc()).limit(5)))


def streak(db: Session, user: User) -> int:
    days = set(db.scalars(select(DailyUpdate.date).where(
        DailyUpdate.user_id == user.id, DailyUpdate.date >= local_today() - timedelta(days=60)).distinct()))
    d = local_today()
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
        DailyUpdate.booth_id == b.id, DailyUpdate.user_id == user.id, DailyUpdate.date == local_today())))
    return {"pending": pending, "open_issues": open_issues, "streak": streak(db, user),
            "announcements": pending_announcements(db, user), "updated_today": updated_today}


def acknowledge(db: Session, user: User, ann_id: int) -> bool:
    """Acknowledge one of the user's pending announcements; False if it isn't one."""
    if not any(a.id == ann_id for a in pending_announcements(db, user)):
        return False
    db.add(Acknowledgement(announcement_id=ann_id, user_id=user.id))
    return True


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
                           .where(Task.assignee_id == user.id, Task.status != TaskStatus.done)
                           .order_by(Task.due_at.is_(None), Task.due_at, Task.id)
                           .limit(limit)))


# how soon a task is due, not its workflow status (the tasks page groups and labels by this)
BUCKETS = ("overdue", "today", "upcoming", "completed")


def bucket(task: Task, today: date) -> str:
    if task.status == TaskStatus.done:
        return "completed"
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
    """Every task of mine, bucketed by urgency, under one heading per booth I cover (the field tasks page).

    A section is returned for each of my booths even when it has no tasks, so the page can show the gaps.
    """
    tasks = list(db.scalars(select(Task).options(selectinload(Task.booth)).where(Task.assignee_id == user.id)))
    by_booth: dict[int, list[Task]] = {}
    for t in tasks:
        by_booth.setdefault(t.booth_id, []).append(t)
    booths = {b.id: b for b in user.booths}
    booths.update({t.booth.id: t.booth for t in tasks})  # a task can outlive the assignment it was created under

    today, counts, rows = local_today(), {"overdue": 0, "today": 0, "completed": 0}, []
    for b in sorted(booths.values(), key=lambda x: x.number):
        pairs = _ordered(by_booth.get(b.id, []), today)
        n = {name: sum(1 for x, _ in pairs if x == name) for name in BUCKETS}
        counts = {k: counts[k] + n[k] for k in counts}
        rows.append({
            "id": b.id, "number": b.number, "village": b.village,
            "active": n["overdue"] + n["today"] + n["upcoming"], "completed": n["completed"], "overdue": n["overdue"],
            "tasks": [{"id": t.id, "title": t.title, "booth": b.number, "due": when(t.due_at),
                       "bucket": name, "overdue": name == "overdue"} for name, t in pairs],
        })
    # booths with something overdue first, then booths with work, then the quiet ones
    rows.sort(key=lambda r: (r["overdue"] == 0, r["active"] == 0, r["number"]))
    return {"server_now": local_now().isoformat(timespec="seconds"), "counts": counts, "booths": rows}


def start_task(db: Session, user: User, task: Task) -> None:
    if task.status == TaskStatus.pending:
        set_status(db, task, user, TaskStatus.progress)


def send_update(db: Session, user: User, task: Task, note: str, photo: str | None) -> bool:
    """A progress note and/or photo for the leader; starts a pending task. False if both are empty."""
    note = note.strip()
    if not note and not photo:
        return False
    if task.status == TaskStatus.pending:
        set_status(db, task, user, TaskStatus.progress)
    task.events.append(TaskEvent(author_id=user.id, kind="progress", note=note, attachment=photo))
    audit.log(db, user, f"Progress update on task #{task.id}", booth=task.booth, kind="task")
    return True


def complete_task(db: Session, user: User, task: Task, note: str = "") -> None:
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
    booth = next((b for b in user.booths if b.id == booth_id), None)
    if not booth:
        raise HTTPException(403, "You are not assigned to that booth")
    return booth


def report_issue(db: Session, user: User, *, booth_id: int, kind: str, text: str, priority: str,
                 task_id: int | None, latitude: str, longitude: str, photo: str | None, voice: str | None) -> Issue:
    """An issue from the field. Needs text, a photo or a voice note; the booth (and a blocking task) must be theirs."""
    booth = own_booth(user, booth_id)
    if not text.strip() and not voice and not photo:
        raise ReportError("Tell us what happened — type, add a photo or record a voice note")
    blocking = my_task(db, user, task_id) if task_id else None
    issue = Issue(booth_id=booth.id, reported_by_id=user.id,
                  kind=IssueKind(kind) if kind in IssueKind.__members__ else IssueKind.other,
                  priority=Priority(priority) if priority in Priority.__members__ else Priority.normal,
                  text=text.strip() or "(voice note / photo only)", attachment=photo, voice=voice,
                  latitude=_float(latitude), longitude=_float(longitude),
                  blocking_task_id=blocking.id if blocking else None)
    db.add(issue)
    db.flush()
    audit.log(db, user, f"Issue #{issue.id} reported" + (f" (blocking task #{blocking.id})" if blocking else ""),
              booth=booth, kind="issue")
    return issue


def booths_progress(db: Session, user: User) -> dict[int, tuple[int, int]]:
    """Per booth: (done, total) of my tasks there, counting open ones and those finished in the last day."""
    ids = [b.id for b in user.booths]
    return {bid: (int(done or 0), int(total)) for bid, done, total in db.execute(
        select(Task.booth_id, func.sum(case((Task.status == TaskStatus.done, 1), else_=0)), func.count())
        .where(Task.booth_id.in_(ids), Task.assignee_id == user.id,
               or_(Task.status != TaskStatus.done, Task.completed_at >= utcnow() - timedelta(days=1)))
        .group_by(Task.booth_id))}


def home_totals(db: Session, user: User, streak_days: int) -> dict:
    """My numbers across every booth I cover: open tasks, overdue tasks, open issues, booth count."""
    ids = [b.id for b in user.booths]
    open_tasks = db.scalar(select(func.count()).select_from(Task).where(
        Task.assignee_id == user.id, Task.status != TaskStatus.done)) or 0
    overdue = db.scalar(select(func.count()).select_from(Task).where(
        Task.assignee_id == user.id, Task.status != TaskStatus.done,
        Task.due_at.is_not(None), Task.due_at < utcnow())) or 0
    open_issues = 0
    if ids:
        open_issues = db.scalar(select(func.count()).select_from(Issue).where(
            Issue.booth_id.in_(ids), Issue.status.in_((IssueStatus.open, IssueStatus.ack)))) or 0
    return {"open_tasks": int(open_tasks), "overdue": int(overdue), "open_issues": int(open_issues),
            "booths": len(ids), "streak": streak_days}


def booth_rows(db: Session, user: User) -> list[dict]:
    """One row per booth I cover: my task counts there and its open issues (the Home booth cards)."""
    ids = [b.id for b in user.booths]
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
            for b in sorted(user.booths, key=lambda x: x.number)]


def week_activity(db: Session, user: User, days: int = 7, keep: int = 5) -> list[dict]:
    """My tasks completed per local day, oldest first, for the last `days` days (the Home week chart).

    Each day carries at most `keep` of them for the day's list; `count` is always the full total.
    """
    start = local_today() - timedelta(days=days - 1)
    done = db.scalars(select(Task).options(selectinload(Task.booth)).where(
        Task.assignee_id == user.id, Task.status == TaskStatus.done,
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
    ids = [b.id for b in user.booths]
    if not ids:
        return []
    return list(db.scalars(select(Issue).options(selectinload(Issue.booth)).where(
        Issue.booth_id.in_(ids), Issue.status.in_((IssueStatus.open, IssueStatus.ack)))
        .order_by(Issue.created_at.desc()).limit(limit)))


def daily_summary(db: Session, user: User, b: Booth | None) -> dict:
    """Today's update for the booth (if any), my tasks done in the last 24h, and booths still to update today."""
    if not b:
        return {"existing": None, "done_today": None, "remaining": 0}
    today = local_today()
    existing = db.scalar(select(DailyUpdate).where(DailyUpdate.booth_id == b.id, DailyUpdate.user_id == user.id,
                                                   DailyUpdate.date == today))
    done_today = db.scalar(select(func.count()).select_from(Task).where(
        Task.booth_id == b.id, Task.assignee_id == user.id, Task.status == TaskStatus.done,
        Task.completed_at >= utcnow() - timedelta(hours=24))) or 0
    submitted = set(db.scalars(select(DailyUpdate.booth_id).where(
        DailyUpdate.user_id == user.id, DailyUpdate.date == today)))
    return {"existing": existing, "done_today": done_today,
            "remaining": sum(1 for x in user.booths if x.id not in submitted)}


def save_daily(db: Session, user: User, booth: Booth, summary: str, households: int, has_problem: bool) -> bool:
    """Create or update today's update for the booth; True if it is new (only then is it audited)."""
    today = local_today()
    upd = db.scalar(select(DailyUpdate).where(DailyUpdate.booth_id == booth.id, DailyUpdate.user_id == user.id,
                                              DailyUpdate.date == today))
    is_new = upd is None
    if is_new:
        upd = DailyUpdate(booth_id=booth.id, user_id=user.id, date=today)
        db.add(upd)
    upd.summary = summary.strip()
    upd.households_visited = max(0, households)
    upd.has_problem = has_problem
    if is_new:
        audit.log(db, user, f"Daily update submitted for Booth {booth.number}", booth=booth, kind="update")
    return is_new


def me_summary(db: Session, user: User) -> dict:
    """The field Me page: my task and issue counts, and what I did today (oldest first)."""
    count = lambda *where: db.scalar(select(func.count()).select_from(where[0]).where(*where[1:])) or 0  # noqa: E731
    return {
        "task_total": count(Task, Task.assignee_id == user.id),
        "task_done": count(Task, Task.assignee_id == user.id, Task.status == TaskStatus.done),
        "issues": count(Issue, Issue.reported_by_id == user.id),
        "today": list(db.scalars(select(AuditLog).where(AuditLog.actor_id == user.id,
                                                         AuditLog.created_at >= day_start_utc(local_today()))
                                 .order_by(AuditLog.created_at).limit(30))),
    }
