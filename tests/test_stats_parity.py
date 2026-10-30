"""Compare the grouped booth-health read with the previous seven-read version."""
from contextlib import contextmanager

from sqlalchemy import and_, case, event, func, select

from app.db import engine
from app.models import Booth, DailyUpdate, Issue, Message, Priority, Task, TaskEvent, TaskStatus, Thread
from app.services import stats
from app.timeutil import local_today, timedelta, utcnow


@contextmanager
def statement_count():
    counts = [0]

    def count(_conn, _cursor, _statement, _parameters, _context, _executemany):
        counts[0] += 1

    event.listen(engine, "before_cursor_execute", count)
    try:
        yield counts
    finally:
        event.remove(engine, "before_cursor_execute", count)


def legacy_compute(db, booths):
    """The former grouped reads, retained only as a parity reference."""
    if not booths:
        return {}
    ids = [b.id for b in booths]
    now = utcnow()
    since14 = now - timedelta(days=14)
    result = {b.id: stats.BoothStats(booth=b, people=[a.user for a in b.assignments if a.user.is_active])
              for b in booths}
    not_done = Task.status != TaskStatus.done
    for bid, pending, overdue, done_recent, total_recent in db.execute(
        select(Task.booth_id, func.sum(case((not_done, 1), else_=0)),
               func.sum(case((and_(not_done, Task.due_at < now), 1), else_=0)),
               func.sum(case((and_(Task.status == TaskStatus.done, Task.created_at >= since14), 1), else_=0)),
               func.sum(case((Task.created_at >= since14, 1), else_=0)))
        .where(Task.booth_id.in_(ids)).group_by(Task.booth_id)):
        s = result[bid]
        s.pending, s.overdue, s.done_recent, s.total_recent = (
            int(value or 0) for value in (pending, overdue, done_recent, total_recent))
    serious = Issue.priority.in_((Priority.high, Priority.urgent))
    for bid, open_n, serious_n in db.execute(
        select(Issue.booth_id, func.count(), func.sum(case((serious, 1), else_=0)))
        .where(Issue.booth_id.in_(ids), Issue.status.in_(stats.OPEN_ISSUE)).group_by(Issue.booth_id)):
        result[bid].open_issues, result[bid].serious_issues = int(open_n), int(serious_n or 0)
    week_ago = local_today() - timedelta(days=6)
    for bid, days in db.execute(
        select(DailyUpdate.booth_id, func.count(func.distinct(DailyUpdate.date)))
        .where(DailyUpdate.booth_id.in_(ids), DailyUpdate.date >= week_ago).group_by(DailyUpdate.booth_id)):
        result[bid].update_days = int(days)
    sources = [
        select(Task.booth_id, func.max(TaskEvent.created_at)).join(TaskEvent.task)
        .where(Task.booth_id.in_(ids)).group_by(Task.booth_id),
        select(Issue.booth_id, func.max(Issue.created_at)).where(Issue.booth_id.in_(ids)).group_by(Issue.booth_id),
        select(DailyUpdate.booth_id, func.max(DailyUpdate.created_at))
        .where(DailyUpdate.booth_id.in_(ids)).group_by(DailyUpdate.booth_id),
        select(Thread.booth_id, func.max(Message.created_at)).join(Message.thread)
        .where(Thread.booth_id.in_(ids)).group_by(Thread.booth_id),
    ]
    for query in sources:
        for bid, latest in db.execute(query):
            result[bid].last_activity = stats._latest(result[bid].last_activity, latest)
    for value in result.values():
        stats._score(value, now)
    return result


def test_grouped_health_matches_previous_endpoints(leader, monkeypatch):
    grouped = stats.compute

    def fetch(path, use_legacy=False):
        with monkeypatch.context() as patch:
            if use_legacy:
                patch.setattr(stats, "compute", legacy_compute)
            with statement_count() as count:
                response = leader.get(path)
        assert response.status_code == 200
        return response.json(), count[0]

    filters = ("All", "Good", "Attention", "Critical", "Uncovered", "NoAssignment", "SeriousIssues",
               "OverdueTasks", "Inactive3Days", "NoUpdates7Days")
    paths = [f"/api/v1/booths/page?filter={name}&q=14&limit=5" for name in filters]
    paths += ["/api/v1/booths/page?limit=5", "/api/v1/booths", "/api/v1/dashboard",
              "/api/v1/reports/booths/page?limit=5"]
    for path in paths:
        old, old_count = fetch(path, True)
        new, new_count = fetch(path)
        assert new == old
        assert old_count - new_count == 6, (path, old_count, new_count)
        if path.endswith("limit=5") and old.get("next_cursor"):
            next_path = f"{path}&after={old['next_cursor']}"
            assert fetch(next_path, True)[0] == fetch(next_path)[0]
    assert stats.compute is grouped


def test_grouped_health_matches_previous_csv(leader, monkeypatch):
    with monkeypatch.context() as patch:
        patch.setattr(stats, "compute", legacy_compute)
        with statement_count() as old_count:
            old = leader.get("/api/v1/reports/booths.csv")
    with statement_count() as new_count:
        new = leader.get("/api/v1/reports/booths.csv")
    assert old.status_code == new.status_code == 200
    assert old.content == new.content
    assert old_count[0] - new_count[0] == 6
