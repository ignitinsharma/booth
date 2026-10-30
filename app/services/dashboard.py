"""Leader dashboard numbers."""
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..models import AuditLog, Issue, IssueStatus, Priority, User
from ..timeutil import day_start_utc, organisation_today, timedelta, utcnow
from . import audit, scope, stats


def issue_counts(db: Session, user: User) -> dict[str, int]:
    ids = scope.booth_ids(user)
    open_states = (IssueStatus.open, IssueStatus.ack)
    urgent, open_count, resolved = db.execute(select(
        func.sum(case(((Issue.status.in_(open_states)) & (Issue.priority == Priority.urgent), 1), else_=0)),
        func.sum(case((Issue.status.in_(open_states), 1), else_=0)),
        func.sum(case(((Issue.status == IssueStatus.resolved) &
                       (Issue.resolved_at >= utcnow() - timedelta(days=7)), 1), else_=0)),
    ).where(Issue.booth_id.in_(ids))).one()
    return {"urgent": int(urgent or 0), "open": int(open_count or 0), "resolved": int(resolved or 0)}


def summary(db: Session, user: User) -> dict:
    booths = scope.booths(db, user)
    st = stats.compute(db, booths)
    now = utcnow()
    counts = {"good": 0, "attention": 0, "critical": 0}
    for s in st.values():
        counts[s.status] += 1
    attention = sorted((s for s in st.values() if s.status != "good"), key=lambda s: s.score)[:6]
    reason_groups = []
    memberships = {s.booth.id: stats.attention_reasons(s, now) for s in st.values()}
    for reason in stats.ATTENTION_REASONS:
        matches = [s for s in st.values() if reason in memberships[s.booth.id]]
        reason_groups.append({
            "reason": reason, "count": len(matches),
            "booths": [{"id": s.booth.id, "number": s.booth.number, "village": s.booth.village}
                       for s in matches[:3]] if len(matches) <= 3 else [],
            "overdue_tasks": sum(s.overdue for s in matches) if reason == "overdue_tasks" else None,
        })
    uncovered = reason_groups[0]["count"]
    critical = [s for s in st.values() if s.status == "critical"]
    leading_cause = None
    if critical:
        component = max(stats.COMPONENT_LABELS, key=lambda key: sum(
            (100 - s.components[key]) * settings.score_weights[key] for s in critical))
        leading_cause = {
            "component": component, "affected": sum(s.components[component] < 100 for s in critical),
            "total": len(critical),
        }

    issues = issue_counts(db, user)
    people = db.scalar(select(func.count()).select_from(
        scope.people_query(user).where(User.is_active.is_(True)).subquery()))
    today = organisation_today(user.organisation.timezone)
    start = day_start_utc(today, user.organisation.timezone)
    end = day_start_utc(today + timedelta(days=1), user.organisation.timezone)
    today_feed = audit.without_legacy_duplicates(db, user, audit.visible(user).where(
        AuditLog.created_at >= start, AuditLog.created_at < end), audit.ActivityFilter(start, end))
    activities_today = db.scalar(select(func.count()).select_from(today_feed.subquery()))
    feed = audit.deduplicate_rows(db, user, list(db.scalars(audit.visible(user).limit(24))), 12)
    return {
        "booth_count": len(booths), "people_count": people, "activities_today": activities_today,
        "counts": counts, "uncovered": uncovered, "attention": attention, "issues": issues, "feed": feed,
        "reason_groups": reason_groups, "critical_leading_cause": leading_cause,
    }
