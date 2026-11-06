"""Leader dashboard numbers."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..models import AuditLog, Issue, IssueStatus, Priority, User
from ..timeutil import day_start_utc, organisation_today, timedelta, utcnow
from . import audit, scope, stats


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

    ids = [booth.id for booth in booths]
    open_states = (IssueStatus.open, IssueStatus.ack)
    today = organisation_today(user.organisation.timezone)
    start = day_start_utc(today, user.organisation.timezone)
    end = day_start_utc(today + timedelta(days=1), user.organisation.timezone)
    today_feed = audit.without_legacy_duplicates(db, user, audit.visible(user).where(
        AuditLog.created_at >= start, AuditLog.created_at < end), audit.ActivityFilter(start, end))
    issue_q = select(
        func.count().filter(Issue.status.in_(open_states), Issue.priority == Priority.urgent).label("urgent"),
        func.count().filter(Issue.status.in_(open_states)).label("open_count"),
        func.count().filter(Issue.status == IssueStatus.resolved,
                            Issue.resolved_at >= utcnow() - timedelta(days=7)).label("resolved"),
    ).select_from(Issue).where(Issue.booth_id.in_(ids)).subquery()
    people_q = select(func.count()).select_from(
        scope.people_query(user).where(User.is_active.is_(True)).subquery())
    activity_q = select(func.count()).select_from(today_feed.subquery())
    urgent, open_count, resolved, people, activities_today = db.execute(select(
        issue_q.c.urgent, issue_q.c.open_count, issue_q.c.resolved,
        people_q.scalar_subquery(), activity_q.scalar_subquery(),
    )).one()
    issues = {"urgent": urgent, "open": open_count, "resolved": resolved}
    return {
        "booth_count": len(booths), "people_count": people, "activities_today": activities_today,
        "counts": counts, "uncovered": uncovered, "attention": attention, "issues": issues,
        "booth_map": sorted(st.values(), key=lambda s: (s.booth.number, s.booth.id)),
        "reason_groups": reason_groups, "critical_leading_cause": leading_cause,
    }
