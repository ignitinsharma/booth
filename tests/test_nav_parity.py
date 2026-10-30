"""Keep sidebar badge rules while combining their reads."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import timeutil
from app.models import Issue, IssueStatus, Task, TaskStatus, User
from app.routers.api import core
from app.services import announcements, messaging, scope
from tests.test_stats_parity import statement_count


def legacy_nav_counts(db: Session, user: User) -> dict[str, int]:
    booth_ids = scope.booth_ids(user)
    overdue = db.scalar(select(func.count()).select_from(Task).where(
        Task.booth_id.in_(booth_ids), Task.status != TaskStatus.done, Task.due_at < timeutil.utcnow()))
    open_issues = db.scalar(select(func.count()).select_from(Issue).where(
        Issue.booth_id.in_(booth_ids), Issue.status == IssueStatus.open))
    return {"tasks": overdue or 0, "issues": open_issues or 0,
            "messages": messaging.unread_total(db, user),
            "announcements": announcements.unread_count(db, user)}


def test_nav_counts_match_previous_for_staff(admin, leader, field, monkeypatch):
    for client in (admin, leader):
        assert client.get("/api/v1/me").status_code == 200
        with monkeypatch.context() as patch:
            patch.setattr(core, "nav_counts", legacy_nav_counts)
            with statement_count() as before:
                old = client.get("/api/v1/nav-counts")
        with statement_count() as after:
            new = client.get("/api/v1/nav-counts")
        assert old.status_code == new.status_code == 200
        assert new.json() == old.json()
        assert (before[0], after[0]) == (5, 2)
    assert field.get("/api/v1/nav-counts").status_code == 403
