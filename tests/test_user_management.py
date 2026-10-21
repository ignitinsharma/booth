"""Ticket #10: tenant-safe user management."""
import uuid

import pytest
from sqlalchemy import delete, func, select

from app.models import Announcement, Assignment, AuditLog, Booth, Constituency, Organisation, User
from app.security import hash_password
from tests.conftest import FIELD, make_client, unique_phone


@pytest.fixture
def tenant(db):
    """A tenant organisation with one constituency, one booth and its own admin."""
    suffix = uuid.uuid4().hex[:8]
    org = Organisation(name=f"Tenant {suffix}", is_tenant=True)
    const = Constituency(organisation=org, name=f"Tenant {suffix}")
    booth = Booth(constituency=const, number=1, village=f"Village {suffix}")
    admin = User(name=f"Tenant Admin {suffix}", phone=f"7{uuid.uuid4().int % 10**9:09d}",
                 email=f"admin-{suffix}@example.test", role="admin",
                 password_hash=hash_password("demo1234"), organisation=org)
    db.add_all([org, const, booth, admin])
    db.commit()
    try:
        yield {"org": org, "const": const, "booth": booth, "admin": admin,
               "client": make_client(admin.phone)}
    finally:
        db.rollback()
        user_ids = select(User.id).where(User.organisation_id == org.id)
        db.execute(delete(AuditLog).where(AuditLog.actor_id.in_(user_ids)))
        db.execute(delete(Assignment).where(Assignment.booth_id == booth.id))
        db.execute(delete(Booth).where(Booth.id == booth.id))
        db.execute(delete(User).where(User.organisation_id == org.id))
        db.execute(delete(Constituency).where(Constituency.organisation_id == org.id))
        db.execute(delete(Organisation).where(Organisation.id == org.id))
        db.commit()


def _create(client, **body):
    return client.post_json("/api/v1/admin/users", {"name": "New Person", "phone": unique_phone(), "role": "field", **body})


def test_tenant_admin_cannot_create_admin(tenant, db):
    before = db.scalar(select(func.count()).select_from(User).where(User.organisation_id == tenant["org"].id))
    r = _create(tenant["client"], role="admin")

    assert r.status_code == 400
    db.rollback()
    after = db.scalar(select(func.count()).select_from(User).where(User.organisation_id == tenant["org"].id))
    assert after == before


def test_tenant_supervisor_is_auto_bound_to_the_single_constituency(tenant, db):
    db.rollback()
    foreign = db.scalar(select(Constituency).where(Constituency.organisation_id != tenant["org"].id))
    phone = unique_phone()
    r = _create(tenant["client"], name="Tenant Supervisor", phone=phone, role="leader",
                constituency_ids=[foreign.id])

    assert r.status_code == 200, r.text
    db.rollback()
    created = db.scalar(select(User).where(User.phone == phone))
    assert [c.id for c in created.constituencies] == [tenant["const"].id]


def test_tenant_supervisor_cannot_be_unbound(tenant, db):
    db.rollback()
    phone = unique_phone()
    created = _create(tenant["client"], name="Bound Supervisor", phone=phone, role="leader")
    assert created.status_code == 200, created.text
    user_id = created.json()["id"]
    db.rollback()

    assert tenant["client"].post_json(f"/api/v1/admin/users/{user_id}/constituencies",
                                      {"constituency_ids": []}).status_code == 204
    db.rollback()
    assert [c.id for c in db.get(User, user_id).constituencies] == [tenant["const"].id]

    foreign = db.scalar(select(Constituency).where(Constituency.organisation_id != tenant["org"].id))
    r = tenant["client"].post_json(f"/api/v1/admin/users/{user_id}/constituencies",
                                   {"constituency_ids": [foreign.id]})
    assert r.status_code == 404
    assert r.json()["detail"] == "Constituency not found"
    db.rollback()
    assert [c.id for c in db.get(User, user_id).constituencies] == [tenant["const"].id]


def test_legacy_supervisor_cannot_be_bound_to_another_tenants_constituency(admin, tenant, db):
    db.rollback()
    phone = unique_phone()
    r = _create(admin, name="Cross Supervisor", phone=phone, role="leader",
                constituency_ids=[tenant["const"].id])

    assert r.status_code == 404
    assert r.json()["detail"] == "Constituency not found"
    db.rollback()
    assert db.scalar(select(User).where(User.phone == phone)) is None


def test_legacy_organisation_still_allows_multiple_constituencies(admin, db):
    db.rollback()
    ids = [c.id for c in db.scalars(select(Constituency).where(Constituency.name.in_(("Ludhiana", "Jagraon"))))]
    assert len(ids) == 2
    phone = unique_phone()

    r = _create(admin, name="Legacy Supervisor", phone=phone, role="leader", constituency_ids=ids)
    assert r.status_code == 200, r.text
    row = next(u for u in admin.get("/api/v1/admin/users").json()["users"] if u["id"] == r.json()["id"])
    assert set(row["constituency_ids"]) == set(ids)

    db.rollback()
    db.delete(db.scalar(select(User).where(User.phone == phone)))
    db.commit()


def test_cross_tenant_user_writes_return_404(tenant, db):
    db.rollback()
    demo_field = db.scalar(select(User).where(User.phone == FIELD))
    base = f"/api/v1/admin/users/{demo_field.id}"

    assert tenant["client"].post_json(f"{base}/active").status_code == 404
    assert tenant["client"].post_json(f"{base}/reset-password").status_code == 404
    assert tenant["client"].post_json(f"{base}/constituencies", {"constituency_ids": []}).status_code == 404


def test_organisation_membership_cannot_be_changed_through_the_api(tenant, db):
    db.rollback()
    demo_org = db.scalar(select(Organisation).where(Organisation.is_tenant.is_(False)))
    phone = unique_phone()

    r = _create(tenant["client"], name="Stays Here", phone=phone, organisation_id=demo_org.id)
    assert r.status_code == 200, r.text
    db.rollback()
    created = db.scalar(select(User).where(User.phone == phone))
    assert created.organisation_id == tenant["org"].id


def test_field_workers_are_assigned_only_to_booths_in_the_callers_organisation(admin, tenant, db):
    db.rollback()
    phone = unique_phone()
    created = _create(admin, name="Demo Field", phone=phone, role="field")
    assert created.status_code == 200, created.text

    r = admin.post_json("/api/v1/assign", {"person_id": created.json()["id"],
                                           "booth_ids": [tenant["booth"].id], "contact": "none"})
    assert r.status_code == 404
    assert r.json()["detail"] == "Booth not found"
    db.rollback()
    assert db.scalar(select(Assignment).where(Assignment.user_id == created.json()["id"])) is None

    db.execute(delete(AuditLog).where(AuditLog.actor_id == created.json()["id"]))
    db.execute(delete(User).where(User.id == created.json()["id"]))
    db.commit()


def test_announcements_reject_foreign_booths_and_write_nothing(admin, tenant, db):
    db.rollback()
    demo_booth = db.scalar(select(Booth).where(Booth.number == 14))
    before = db.scalar(select(func.count()).select_from(Announcement))

    for client, booth_id in ((tenant["client"], demo_booth.id), (admin, tenant["booth"].id)):
        r = client.post_json("/api/v1/announcements", {"title": "Cross tenant", "body": "Nope",
                                                       "audience": "selected", "booth_ids": [booth_id]})
        assert r.status_code == 404
        assert r.json()["detail"] == "Booth not found"

    db.rollback()
    assert db.scalar(select(func.count()).select_from(Announcement)) == before
