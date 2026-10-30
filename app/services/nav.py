"""Sidebar badge counts (overdue tasks, open issues, unread messages)."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import timeutil
from ..models import Issue, IssueStatus, Task, TaskStatus, User
from . import announcements, messaging, scope


def nav_counts(db: Session, user: User) -> dict[str, int]:
    booth_ids = scope.booth_ids(user)
    overdue = (select(func.count()).select_from(Task).where(
        Task.booth_id.in_(booth_ids), Task.status != TaskStatus.done,
        Task.due_at < timeutil.utcnow()).scalar_subquery())
    open_issues = (select(func.count()).select_from(Issue).where(
        Issue.booth_id.in_(booth_ids), Issue.status == IssueStatus.open).scalar_subquery())
    counts = db.execute(select(overdue, open_issues, messaging.unread_total_query(user).scalar_subquery(),
                               announcements.unread_count_query(user).scalar_subquery())).one()
    return {"tasks": counts[0], "issues": counts[1], "messages": counts[2], "announcements": counts[3]}
