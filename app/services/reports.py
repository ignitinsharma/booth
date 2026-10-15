"""Reports for leaders and admins: booth and people performance over a date range, and the CSV exports.
Shared by the Jinja /reports page and the JSON API."""
import csv
import io

from fastapi.responses import StreamingResponse
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from ..labels import HEALTH, booth_label
from ..models import DailyUpdate, Issue, Task, TaskStatus, User
from ..timeutil import day_start_utc, local_today, timedelta, utcnow
from . import audit, scope, stats

RANGES = {"today": ("Today", 0), "7d": ("Last 7 days", 6), "30d": ("Last 30 days", 29)}


def clean_range(rng: str) -> str:
    return rng if rng in RANGES else "7d"


def _since(rng: str):
    days = RANGES[clean_range(rng)][1]
    start = local_today() - timedelta(days=days)
    return start, day_start_utc(start)


def booth_rows(db: Session, user: User, rng: str):
    """(BoothStats, completed, issues raised, daily updates) per booth in scope, in the range."""
    start_date, since = _since(rng)
    booths = scope.booths(db, user)
    st = stats.compute(db, booths)
    ids = [b.id for b in booths]
    done = dict(db.execute(select(Task.booth_id, func.count()).where(
        Task.booth_id.in_(ids), Task.status == TaskStatus.done, Task.completed_at >= since).group_by(Task.booth_id)).all())
    raised = dict(db.execute(select(Issue.booth_id, func.count()).where(
        Issue.booth_id.in_(ids), Issue.created_at >= since).group_by(Issue.booth_id)).all())
    updates = dict(db.execute(select(DailyUpdate.booth_id, func.count()).where(
        DailyUpdate.booth_id.in_(ids), DailyUpdate.date >= start_date).group_by(DailyUpdate.booth_id)).all())
    return [(st[b.id], done.get(b.id, 0), raised.get(b.id, 0), updates.get(b.id, 0)) for b in booths]


def people_rows(db: Session, user: User, rng: str):
    """(person, completed, overdue now, issues raised, daily updates) per person in scope, in the range."""
    start_date, since = _since(rng)
    people = list(db.scalars(scope.people_query(user).order_by(User.name)))
    ids = [p.id for p in people]
    now = utcnow()
    tasks = {uid: (int(d or 0), int(o or 0)) for uid, d, o in db.execute(
        select(Task.assignee_id,
               func.sum(case(((Task.status == TaskStatus.done) & (Task.completed_at >= since), 1), else_=0)),
               func.sum(case(((Task.status != TaskStatus.done) & (Task.due_at < now), 1), else_=0)))
        .where(Task.assignee_id.in_(ids)).group_by(Task.assignee_id))}
    issues = dict(db.execute(select(Issue.reported_by_id, func.count()).where(
        Issue.reported_by_id.in_(ids), Issue.created_at >= since).group_by(Issue.reported_by_id)).all())
    updates = dict(db.execute(select(DailyUpdate.user_id, func.count()).where(
        DailyUpdate.user_id.in_(ids), DailyUpdate.date >= start_date).group_by(DailyUpdate.user_id)).all())
    return [(p, *tasks.get(p.id, (0, 0)), issues.get(p.id, 0), updates.get(p.id, 0)) for p in people]


def report(db: Session, user: User, rng: str) -> dict:
    """Everything the reports page shows; booths lowest score first."""
    brows = booth_rows(db, user, rng)
    prows = people_rows(db, user, rng)
    summary = {
        "booths": len(brows), "people": len(prows),
        "done": sum(r[1] for r in brows), "issues": sum(r[2] for r in brows),
        "uncovered": sum(1 for r in brows if not r[0].covered),
    }
    return {"brows": sorted(brows, key=lambda r: r[0].score), "prows": prows, "summary": summary}


def csv_response(filename: str, header: list[str], rows) -> StreamingResponse:
    buf = io.StringIO()
    buf.write("﻿")  # BOM so Excel opens UTF-8 (Punjabi/Hindi names) correctly
    w = csv.writer(buf)
    w.writerow(header)
    w.writerows(rows)
    buf.seek(0)
    return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv; charset=utf-8",
                             headers={"Content-Disposition": f'attachment; filename="{filename}"'})


def booths_csv(db: Session, user: User, rng: str) -> StreamingResponse:
    rng = clean_range(rng)
    rows = [(s.booth.constituency.name, s.booth.number, s.booth.village, s.booth.electors, len(s.people),
             "; ".join(p.name for p in s.people), s.score, HEALTH[s.status][1], s.pending, s.overdue, done,
             s.open_issues, raised, updates)
            for s, done, raised, updates in booth_rows(db, user, rng)]
    audit.log(db, user, "Exported booth report", kind="admin")
    db.commit()
    return csv_response(f"booths-{rng}-{local_today()}.csv",
                ["Constituency", "Booth", "Village", "Electors", "People", "Names", "Score", "Status",
                 "Open tasks", "Overdue", "Completed in range", "Open issues", "Issues raised in range",
                 "Daily updates in range"], rows)


def people_csv(db: Session, user: User, rng: str) -> StreamingResponse:
    rng = clean_range(rng)
    rows = [(p.name, p.phone, booth_label(p.booth_numbers), "active" if p.is_active else "inactive",
             done, overdue, issues, updates)
            for p, done, overdue, issues, updates in people_rows(db, user, rng)]
    audit.log(db, user, "Exported people report", kind="admin")
    db.commit()
    return csv_response(f"people-{rng}-{local_today()}.csv",
                ["Name", "Phone", "Booths", "Status", "Completed in range", "Overdue now",
                 "Issues raised in range", "Daily updates in range"], rows)
