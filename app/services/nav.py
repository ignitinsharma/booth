"""Sidebar badge counts (overdue tasks, open issues, unread messages)."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import timeutil
from ..models import Issue, IssueStatus, Task, TaskStatus, User
from . import announcements, messaging, scope


def nav_counts(db: Session, user: User) -> dict[str, int]:
    booth_ids = scope.booth_ids(user)
    overdue = db.scalar(select(func.count()).select_from(Task).where(
        Task.booth_id.in_(booth_ids), Task.status.in_((TaskStatus.pending, TaskStatus.progress)),
        Task.due_at < timeutil.utcnow()))
    return {"tasks": overdue or 0, "issues": open_issue_count(db, user),
            "messages": messaging.unread_total(db, user),
            "announcements": announcements.unread_count(db, user)}


def open_issue_count(db: Session, user: User) -> int:
    return db.scalar(select(func.count()).select_from(Issue).where(
        Issue.booth_id.in_(scope.booth_ids(user)), Issue.status == IssueStatus.open)) or 0
