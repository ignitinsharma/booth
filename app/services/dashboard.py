"""Leader dashboard numbers. Used by the Jinja page and GET /api/v1/dashboard so both always agree."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import AuditLog, Issue, IssueStatus, Priority, User
from ..timeutil import day_start_utc, local_today, timedelta, utcnow
from . import audit, scope, stats


def summary(db: Session, user: User) -> dict:
    booths = scope.booths(db, user)
    st = stats.compute(db, booths)
    counts = {"good": 0, "attention": 0, "critical": 0}
    for s in st.values():
        counts[s.status] += 1
    uncovered = sum(1 for s in st.values() if not s.covered)
    attention = sorted((s for s in st.values() if s.status != "good"), key=lambda s: s.score)[:6]

    ids = scope.booth_ids(user)
    open_states = (IssueStatus.open, IssueStatus.ack)
    issue_q = select(func.count()).select_from(Issue).where(Issue.booth_id.in_(ids))
    issues = {
        "urgent": db.scalar(issue_q.where(Issue.status.in_(open_states), Issue.priority == Priority.urgent)),
        "open": db.scalar(issue_q.where(Issue.status.in_(open_states))),
        "resolved": db.scalar(issue_q.where(Issue.status == IssueStatus.resolved,
                                            Issue.resolved_at >= utcnow() - timedelta(days=7))),
    }
    people = db.scalar(select(func.count()).select_from(scope.people_query(user).subquery()))
    activities_today = db.scalar(select(func.count()).select_from(
        audit.visible(user).where(AuditLog.created_at >= day_start_utc(local_today())).subquery()))
    feed = list(db.scalars(audit.visible(user).limit(12)))
    return {
        "booth_count": len(booths), "people_count": people, "activities_today": activities_today,
        "counts": counts, "uncovered": uncovered, "attention": attention, "issues": issues, "feed": feed,
    }
