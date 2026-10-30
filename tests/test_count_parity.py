"""Grouped dashboard and report counts, and the shared People scope read."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Assignment, Booth, Issue, IssueStatus, Priority, Task, TaskStatus, User
from app.services import dashboard, people, reports, scope
from tests.conftest import make_client
from tests.test_stats_parity import statement_count
from tests.test_tenant_isolation import other_tenant  # noqa: F401  (shared tenant fixture)


def legacy_issue_counts(db: Session, user: User) -> dict[str, int]:
    ids = scope.booth_ids(user)
    open_states = (IssueStatus.open, IssueStatus.ack)
    issue_q = select(func.count()).select_from(Issue).where(Issue.booth_id.in_(ids))
    return {
        "urgent": db.scalar(issue_q.where(Issue.status.in_(open_states), Issue.priority == Priority.urgent)),
        "open": db.scalar(issue_q.where(Issue.status.in_(open_states))),
        "resolved": db.scalar(issue_q.where(Issue.status == IssueStatus.resolved,
                                            Issue.resolved_at >= dashboard.utcnow() - dashboard.timedelta(days=7))),
    }


def legacy_overview(db: Session, user: User, rng: str) -> dict:
    _start, since = reports._since(rng)
    ids = scope.booth_ids(user)
    assigned = select(Assignment.id).join(User).where(
        Assignment.booth_id == Booth.id, User.is_active.is_(True)).exists()
    return {
        "booths": db.scalar(select(func.count()).select_from(Booth).where(Booth.id.in_(ids))) or 0,
        "people": db.scalar(select(func.count()).select_from(scope.people_query(user).subquery())) or 0,
        "done": db.scalar(select(func.count()).select_from(Task).where(
            Task.booth_id.in_(ids), Task.status == TaskStatus.done, Task.completed_at >= since)) or 0,
        "issues": db.scalar(select(func.count()).select_from(Issue).where(
            Issue.booth_id.in_(ids), Issue.created_at >= since)) or 0,
        "uncovered": db.scalar(select(func.count()).select_from(Booth).where(
            Booth.id.in_(ids), ~assigned)) or 0,
    }


def test_count_reductions_match_previous_for_roles_and_tenants(
        admin, leader, field, other_tenant, monkeypatch, pytestconfig):
    tenant_client = make_client(other_tenant["admin"].phone)
    current_listing = people.listing

    def legacy_listing(db: Session, user: User, q: str = "") -> dict:
        result = current_listing(db, user, q)
        result["visible"] = set(db.scalars(scope.booth_ids(user)))
        return result

    cases = (
        ("dashboard", "/api/v1/dashboard", dashboard, "issue_counts", legacy_issue_counts, 2),
        ("people", "/api/v1/people", people, "listing", legacy_listing, 1),
        ("overview", "/api/v1/reports/overview?range=7d", reports, "overview", legacy_overview, 4),
    )
    for name, client in (("admin", admin), ("leader", leader), ("tenant admin", tenant_client)):
        assert client.get("/api/v1/me").status_code == 200
        for label, path, module, function, legacy, saved in cases:
            with monkeypatch.context() as patch:
                patch.setattr(module, function, legacy)
                with statement_count() as before:
                    old = client.get(path)
            with statement_count() as after:
                new = client.get(path)
            assert old.status_code == new.status_code == 200
            assert new.json() == old.json()
            assert before[0] - after[0] == saved
            pytestconfig.pluginmanager.get_plugin("terminalreporter").write_line(
                f"{label} {name}: {before[0]} -> {after[0]} statements")
            if client is tenant_client and label == "overview":
                assert new.json()["summary"]["booths"] == 1
            if client is tenant_client and label == "people":
                assert {person["id"] for person in new.json()} == {other_tenant["field"].id}
    for path in ("/api/v1/dashboard", "/api/v1/people", "/api/v1/reports/overview"):
        assert field.get(path).status_code == 403
