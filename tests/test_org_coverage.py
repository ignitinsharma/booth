"""Coverage is observed through the authenticated admin Organisation API."""
from sqlalchemy import delete, func, select

from app.models import Assignment, Booth, Constituency, Organisation, Role, User
from app.security import hash_password
from tests.conftest import Client, app


def test_admin_org_coverage_counts_active_field_workers_once_and_is_tenant_scoped(admin, db):
    legacy_before = admin.get("/api/v1/admin/org").json()["totals"]
    tenant = Organisation(name="Coverage test", is_tenant=True)
    constituency = Constituency(name="Coverage test", organisation=tenant)
    owner = User(name="Coverage admin", phone="9876543210", role=Role.admin,
                 password_hash=hash_password("demo1234"), organisation=tenant)
    active_a = User(name="Active A", phone="9876543211", role=Role.field,
                    password_hash=hash_password("demo1234"), organisation=tenant)
    active_b = User(name="Active B", phone="9876543212", role=Role.field,
                    password_hash=hash_password("demo1234"), organisation=tenant)
    inactive = User(name="Inactive", phone="9876543213", role=Role.field, is_active=False,
                    password_hash=hash_password("demo1234"), organisation=tenant)
    unassigned = User(name="Unassigned", phone="9876543214", role=Role.field,
                      password_hash=hash_password("demo1234"), organisation=tenant)
    supervisor = User(name="Supervisor", phone="9876543215", role=Role.leader,
                      password_hash=hash_password("demo1234"), organisation=tenant)
    db.add_all([constituency, owner, active_a, active_b, inactive, unassigned, supervisor])
    db.commit()
    client = Client(app)
    try:
        assert client.login("9876543210").status_code == 200
        empty = client.get("/api/v1/admin/org").json()
        assert empty["totals"]["booths"] == 0
        assert empty["totals"]["covered_booths"] == 0
        assert empty["totals"]["uncovered_booths"] == 0
        assert empty["totals"]["coverage_percent"] is None
        assert {key: empty["totals"][key] for key in ("active_field_people", "inactive_field_people",
                                                       "unassigned_field_people", "supervisors")} == {
            "active_field_people": 3, "inactive_field_people": 1,
            "unassigned_field_people": 3, "supervisors": 1,
        }

        covered = Booth(number=1, village="Covered", constituency=constituency)
        inactive_only = Booth(number=2, village="Inactive only", constituency=constituency)
        empty_booth = Booth(number=3, village="Nobody", constituency=constituency)
        db.add_all([covered, inactive_only, empty_booth])
        db.flush()
        db.add_all([Assignment(booth=covered, user=active_a), Assignment(booth=covered, user=active_b),
                    Assignment(booth=inactive_only, user=inactive)])
        db.commit()

        totals = client.get("/api/v1/admin/org").json()["totals"]
        assert totals["booths"] == 3
        assert totals["covered_booths"] == 1
        assert totals["uncovered_booths"] == 2
        assert totals["coverage_percent"] == 33
        assert totals["assignments"] == 3  # existing response field remains
        assert {key: totals[key] for key in ("active_field_people", "inactive_field_people",
                                               "unassigned_field_people", "supervisors")} == {
            "active_field_people": 3, "inactive_field_people": 1,
            "unassigned_field_people": 1, "supervisors": 1,
        }
        booth_rows = {row["number"]: row for row in client.get("/api/v1/booths").json()}
        assert {number for number, row in booth_rows.items() if not row["covered"]} == {2, 3}
        assert admin.get("/api/v1/admin/org").json()["totals"] == legacy_before
    finally:
        db.rollback()
        db.execute(delete(Assignment).where(Assignment.user_id.in_([active_a.id, active_b.id, inactive.id])))
        db.execute(delete(Booth).where(Booth.constituency_id == constituency.id))
        db.execute(delete(User).where(User.organisation_id == tenant.id))
        db.execute(delete(Constituency).where(Constituency.organisation_id == tenant.id))
        db.execute(delete(Organisation).where(Organisation.id == tenant.id))
        db.commit()


def test_legacy_admin_coverage_includes_another_constituency(admin, db):
    owner = db.scalar(select(User).where(User.phone == "9000000001"))
    constituencies = db.scalars(select(Constituency).where(
        Constituency.organisation_id == owner.organisation_id).order_by(Constituency.id)).all()
    assert len(constituencies) > 1
    worker = db.scalar(select(User).where(User.phone == "9800000000"))
    before = admin.get("/api/v1/admin/org").json()["totals"]
    constituency = constituencies[-1]
    next_number = (db.scalar(select(func.max(Booth.number)).where(
        Booth.constituency_id == constituency.id)) or 0) + 1
    booth = Booth(number=next_number, village="Coverage across constituencies", constituency=constituency)
    db.add(booth)
    db.flush()
    db.add(Assignment(booth=booth, user=worker))
    db.commit()
    try:
        after = admin.get("/api/v1/admin/org").json()["totals"]
        assert after["booths"] == before["booths"] + 1
        assert after["covered_booths"] == before["covered_booths"] + 1
        assert after["uncovered_booths"] == before["uncovered_booths"]
    finally:
        db.execute(delete(Assignment).where(Assignment.booth_id == booth.id))
        db.execute(delete(Booth).where(Booth.id == booth.id))
        db.commit()
