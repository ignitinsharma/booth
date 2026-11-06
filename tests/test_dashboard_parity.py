"""Keep dashboard output identical while combining its aggregate reads."""
from sqlalchemy import func, select

from app.config import settings
from app.models import AuditLog, Issue, IssueStatus, Priority, User
from app.services import audit, dashboard, scope, stats
from app.timeutil import day_start_utc, organisation_today, timedelta, utcnow
from tests.test_stats_parity import statement_count


def legacy_summary(db, user: User) -> dict:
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

    ids = scope.booth_ids(user)
    open_states = (IssueStatus.open, IssueStatus.ack)
    issue_q = select(func.count()).select_from(Issue).where(Issue.booth_id.in_(ids))
    issues = {
        "urgent": db.scalar(issue_q.where(Issue.status.in_(open_states), Issue.priority == Priority.urgent)),
        "open": db.scalar(issue_q.where(Issue.status.in_(open_states))),
        "resolved": db.scalar(issue_q.where(Issue.status == IssueStatus.resolved,
                                            Issue.resolved_at >= utcnow() - timedelta(days=7))),
    }
    people = db.scalar(select(func.count()).select_from(
        scope.people_query(user).where(User.is_active.is_(True)).subquery()))
    today = organisation_today(user.organisation.timezone)
    start = day_start_utc(today, user.organisation.timezone)
    end = day_start_utc(today + timedelta(days=1), user.organisation.timezone)
    today_feed = audit.without_legacy_duplicates(db, user, audit.visible(user).where(
        AuditLog.created_at >= start, AuditLog.created_at < end), audit.ActivityFilter(start, end))
    activities_today = db.scalar(select(func.count()).select_from(today_feed.subquery()))
    return {
        "booth_count": len(booths), "people_count": people, "activities_today": activities_today,
        "counts": counts, "uncovered": uncovered, "attention": attention, "issues": issues,
        "booth_map": sorted(st.values(), key=lambda s: (s.booth.number, s.booth.id)),
        "reason_groups": reason_groups, "critical_leading_cause": leading_cause,
    }


def test_dashboard_aggregates_match_previous_output(leader, admin, monkeypatch):
    for client in (leader, admin):
        assert client.get("/api/v1/dashboard").status_code == 200
        with monkeypatch.context() as patch:
            patch.setattr(dashboard, "summary", legacy_summary)
            with statement_count() as old_count:
                old = client.get("/api/v1/dashboard")
        with statement_count() as new_count:
            new = client.get("/api/v1/dashboard")
        assert old.status_code == new.status_code == 200
        assert new.json() == old.json()
        assert new_count[0] == old_count[0] - 4
