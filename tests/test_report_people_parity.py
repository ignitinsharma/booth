"""Paged people reports keep their rows and cursor while loading booths in batches."""
from sqlalchemy import delete, or_, select
from sqlalchemy.orm import Session

from app.models import Assignment, Booth, Role, User
from app.services import reports, scope
from tests.conftest import LEADER, make_client
from tests.test_stats_parity import statement_count
from tests.test_tenant_isolation import other_tenant  # noqa: F401  (shared tenant fixture)


def legacy_person_page(db: Session, user: User, rng: str, after: tuple[str, int] | None):
    q = scope.people_query(user)
    if after is not None:
        name, person_id = after
        q = q.where(or_(User.name > name, (User.name == name) & (User.id > person_id)))
    people = list(db.scalars(q.order_by(User.name, User.id).limit(41)))
    more = len(people) > 40
    people = people[:40]
    rows = reports.people_rows(db, user, rng, people)
    cursor = f"{people[-1].name}:{people[-1].id}" if more else None
    return rows, cursor


def test_report_people_page_matches_previous(admin, leader, field, other_tenant, db, monkeypatch, pytestconfig):
    leader_user = db.scalar(select(User).where(User.phone == LEADER))
    booth = db.scalar(select(Booth).where(Booth.number == 14))
    people = [User(name=f"Report parity {i:02}", organisation_id=leader_user.organisation_id,
                   password_hash="unused", role=Role.field) for i in range(42)]
    db.add_all(people)
    db.flush()
    db.add_all(Assignment(user_id=person.id, booth_id=booth.id) for person in people)
    db.commit()
    ids = [person.id for person in people]
    try:
        tenant_admin = make_client(other_tenant["admin"].phone)
        for name, client in (("admin", admin), ("leader", leader), ("tenant admin", tenant_admin)):
            assert client.get("/api/v1/me").status_code == 200
            cursor = None
            for page_number in (1, 2):
                path = "/api/v1/reports/people/page?range=7d"
                if cursor:
                    path += f"&after={cursor}"
                with monkeypatch.context() as patch:
                    patch.setattr(reports, "person_page", legacy_person_page)
                    with statement_count() as before:
                        old = client.get(path)
                with statement_count() as after:
                    new = client.get(path)
                assert old.status_code == new.status_code == 200
                assert new.json() == old.json()
                assert after[0] <= before[0]
                pytestconfig.pluginmanager.get_plugin("terminalreporter").write_line(
                    f"reports people {name} page {page_number}: {before[0]} -> {after[0]} statements")
                cursor = new.json()["next_cursor"]
                if not cursor:
                    break
            if client is not tenant_admin:
                assert page_number == 2
            assert all(item["id"] not in ids for item in tenant_admin.get(
                "/api/v1/reports/people/page").json()["items"])
        assert field.get("/api/v1/reports/people/page").status_code == 403
        csv = leader.get("/api/v1/reports/people.csv")
        assert csv.status_code == 200
        assert all(person.name in csv.text for person in people)
    finally:
        db.execute(delete(Assignment).where(Assignment.user_id.in_(ids)))
        db.execute(delete(User).where(User.id.in_(ids)))
        db.commit()
