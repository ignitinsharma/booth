"""Booth and people performance reports and CSV exports."""
import csv
import io

from fastapi.responses import StreamingResponse
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..constants import AUDIT_ADMIN, BOOTH_PAGE_SIZE
from ..labels import HEALTH, booth_label
from ..models import Assignment, Booth, DailyUpdate, Issue, Task, TaskStatus, User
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
        Task.booth_id.in_(ids), Task.status == TaskStatus.done, Task.completed_at >= since)
        .group_by(Task.booth_id)).all())
    raised = dict(db.execute(select(Issue.booth_id, func.count()).where(
        Issue.booth_id.in_(ids), Issue.created_at >= since).group_by(Issue.booth_id)).all())
    updates = dict(db.execute(select(DailyUpdate.booth_id, func.count()).where(
        DailyUpdate.booth_id.in_(ids), DailyUpdate.date >= start_date).group_by(DailyUpdate.booth_id)).all())
    return [(st[b.id], done.get(b.id, 0), raised.get(b.id, 0), updates.get(b.id, 0)) for b in booths]


def people_rows(db: Session, user: User, rng: str, people: list[User] | None = None):
    """(person, completed, overdue now, issues raised, daily updates) per person in scope, in the range."""
    start_date, since = _since(rng)
    if people is None:
        people = list(db.scalars(scope.people_query(user).order_by(User.name)))
    ids = [p.id for p in people]
    booth_ids = scope.booth_ids(user)
    now = utcnow()
    tasks = {uid: (int(d or 0), int(o or 0)) for uid, d, o in db.execute(
        select(Task.assignee_id,
               func.sum(case(((Task.status == TaskStatus.done) & (Task.completed_at >= since), 1), else_=0)),
               func.sum(case(((Task.status != TaskStatus.done) & (Task.due_at < now), 1), else_=0)))
        .where(Task.assignee_id.in_(ids), Task.booth_id.in_(booth_ids)).group_by(Task.assignee_id))}
    issues = dict(db.execute(select(Issue.reported_by_id, func.count()).where(
        Issue.reported_by_id.in_(ids), Issue.booth_id.in_(booth_ids),
        Issue.created_at >= since).group_by(Issue.reported_by_id)).all())
    updates = dict(db.execute(select(DailyUpdate.user_id, func.count()).where(
        DailyUpdate.user_id.in_(ids), DailyUpdate.booth_id.in_(booth_ids),
        DailyUpdate.date >= start_date).group_by(DailyUpdate.user_id)).all())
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


def overview(db: Session, user: User, rng: str) -> dict:
    """Full-scope counts independent of the paged performance rows."""
    _start, since = _since(rng)
    ids = scope.booth_ids(user)
    assigned = select(Assignment.id).join(User).where(
        Assignment.booth_id == Booth.id, User.is_active.is_(True)).exists()
    counts = db.execute(select(
        select(func.count()).select_from(Booth).where(Booth.id.in_(ids)).scalar_subquery(),
        select(func.count()).select_from(scope.people_query(user).subquery()).scalar_subquery(),
        select(func.count()).select_from(Task).where(
            Task.booth_id.in_(ids), Task.status == TaskStatus.done, Task.completed_at >= since).scalar_subquery(),
        select(func.count()).select_from(Issue).where(
            Issue.booth_id.in_(ids), Issue.created_at >= since).scalar_subquery(),
        select(func.count()).select_from(Booth).where(Booth.id.in_(ids), ~assigned).scalar_subquery(),
    )).one()
    return {"booths": counts[0], "people": counts[1], "done": counts[2],
            "issues": counts[3], "uncovered": counts[4]}


def booth_page(db: Session, user: User, rng: str, after: tuple[int, int] | None,
               limit: int = BOOTH_PAGE_SIZE):
    """Score is computed across the visible scope, then a score/id cursor selects the page."""
    st = stats.compute(db, scope.booths(db, user))
    ordered = sorted(st.values(), key=lambda s: (s.score, s.booth.id))
    if after is not None:
        ordered = [s for s in ordered if (s.score, s.booth.id) > after]
    page = ordered[:limit + 1]
    more = len(page) > limit
    page = page[:limit]
    start_date, since = _since(rng)
    ids = [s.booth.id for s in page]
    done = dict(db.execute(select(Task.booth_id, func.count()).where(
        Task.booth_id.in_(ids), Task.status == TaskStatus.done, Task.completed_at >= since)
        .group_by(Task.booth_id)).all())
    updates = dict(db.execute(select(DailyUpdate.booth_id, func.count()).where(
        DailyUpdate.booth_id.in_(ids), DailyUpdate.date >= start_date)
        .group_by(DailyUpdate.booth_id)).all())
    rows = [(s, done.get(s.booth.id, 0), updates.get(s.booth.id, 0)) for s in page]
    cursor = f"{page[-1].score}:{page[-1].booth.id}" if more else None
    return rows, cursor


def person_page(db: Session, user: User, rng: str, after: tuple[str, int] | None):
    q = scope.people_query(user)
    if after is not None:
        name, person_id = after
        q = q.where(or_(User.name > name, (User.name == name) & (User.id > person_id)))
    people = list(db.scalars(q.order_by(User.name, User.id).limit(41)
                             .options(selectinload(User.assignments).selectinload(Assignment.booth))))
    more = len(people) > 40
    people = people[:40]
    rows = people_rows(db, user, rng, people)
    cursor = f"{people[-1].name}:{people[-1].id}" if more else None
    return rows, cursor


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
    audit.log(db, user, "Exported booth report", kind=AUDIT_ADMIN)
    db.commit()
    return csv_response(f"booths-{rng}-{local_today()}.csv",
                ["Constituency", "Booth", "Village", "Electors", "People", "Names", "Score", "Status",
                 "Open tasks", "Overdue", "Completed in range", "Open issues", "Issues raised in range",
                 "Daily updates in range"], rows)


def people_csv(db: Session, user: User, rng: str) -> StreamingResponse:
    rng = clean_range(rng)
    visible = set(db.scalars(scope.booth_ids(user)))
    rows = [(p.name, p.phone, booth_label(scope.person_booth_numbers(p, visible)),
             "active" if p.is_active else "inactive",
             done, overdue, issues, updates)
            for p, done, overdue, issues, updates in people_rows(db, user, rng)]
    audit.log(db, user, "Exported people report", kind=AUDIT_ADMIN)
    db.commit()
    return csv_response(f"people-{rng}-{local_today()}.csv",
                ["Name", "Phone", "Booths", "Status", "Completed in range", "Overdue now",
                 "Issues raised in range", "Daily updates in range"], rows)
