"""Tickets #6 and #11: resources and imports are scoped to the caller's organisation."""
import uuid

import pytest
from sqlalchemy import delete, func, or_, select

from app.models import Assignment, AuditLog, Booth, Constituency, Message, Organisation, Role, Task, User
from app.security import hash_password
from tests.conftest import ADMIN, FIELD, LEADER, Client, app, make_client, unique_phone


@pytest.fixture
def other_tenant(db):
    """A second organisation with its own admin, field user, booth, task and audit entry."""
    suffix = uuid.uuid4().hex[:8]
    phone = lambda prefix: f"{prefix}{uuid.uuid4().int % 10**8:08d}"  # noqa: E731
    org = Organisation(name=f"Tenant {suffix}", is_tenant=True)
    const = Constituency(organisation=org, name=f"Tenant {suffix}")
    booth = Booth(constituency=const, number=1, village=f"Village {suffix}")
    admin = User(name=f"Tenant Admin {suffix}", phone=phone("7"), email=f"admin-{suffix}@example.test",
                 role="admin", password_hash=hash_password("demo1234"), organisation=org)
    field = User(name=f"Tenant Field {suffix}", phone=phone("6"), role="field",
                 password_hash=hash_password("demo1234"), organisation=org)
    task = Task(booth=booth, assignee=field, created_by=admin, title=f"Tenant task {suffix}")
    marker = f"Tenant audit {suffix}"
    audit = AuditLog(actor=admin, booth=booth, action=marker)
    db.add_all([org, const, booth, admin, field, task, audit])
    db.commit()
    try:
        yield {"org": org, "const": const, "booth": booth, "admin": admin, "field": field,
               "task": task, "audit_marker": marker}
    finally:
        db.rollback()
        user_ids = [admin.id, field.id]
        db.execute(delete(AuditLog).where(or_(AuditLog.booth_id == booth.id, AuditLog.actor_id.in_(user_ids))))
        db.execute(delete(Task).where(Task.booth_id == booth.id))
        db.execute(delete(Assignment).where(Assignment.booth_id == booth.id))
        db.execute(delete(Booth).where(Booth.id == booth.id))
        db.execute(delete(User).where(User.organisation_id == org.id))
        db.execute(delete(Constituency).where(Constituency.organisation_id == org.id))
        db.execute(delete(Organisation).where(Organisation.id == org.id))
        db.commit()


def test_cross_tenant_reads_and_writes_return_404(admin, other_tenant, db):
    tenant = other_tenant
    demo_booth = db.scalar(select(Booth).where(Booth.number == 14))
    demo_task = db.scalar(select(Task).where(Task.booth_id == demo_booth.id))
    demo_admin = db.scalar(select(User).where(User.phone == ADMIN))
    demo_field = db.scalar(select(User).where(User.phone == FIELD))
    tenant_client = make_client(tenant["admin"].phone)

    # booths: read and write
    assert admin.get(f"/api/v1/booths/{tenant['booth'].id}").status_code == 404
    assert admin.post_json("/api/v1/tasks", {"title": "Cross tenant", "booth_id": tenant["booth"].id}).status_code == 404
    assert tenant_client.get(f"/api/v1/booths/{demo_booth.id}").status_code == 404

    # people: read and write
    assert admin.get(f"/api/v1/people/{tenant['field'].id}").status_code == 404
    assert admin.post_json(f"/api/v1/people/{tenant['field'].id}/active").status_code == 404
    assert tenant_client.get(f"/api/v1/people/{demo_field.id}").status_code == 404

    # tasks: read and write
    assert admin.get(f"/api/v1/tasks/{tenant['task'].id}").status_code == 404
    assert admin.post_json(f"/api/v1/tasks/{tenant['task'].id}/status", {"status": "done"}).status_code == 404
    assert tenant_client.get(f"/api/v1/tasks/{demo_task.id}").status_code == 404

    # account lookup: read/list and write
    accounts = admin.get("/api/v1/admin/users").json()
    assert all(u["id"] not in (tenant["admin"].id, tenant["field"].id) for u in accounts["users"])
    assert all(c["id"] != tenant["const"].id for c in accounts["constituencies"])
    assert admin.post_json(f"/api/v1/admin/users/{tenant['field'].id}/active").status_code == 404
    assert tenant_client.post_json(f"/api/v1/admin/users/{demo_admin.id}/active").status_code == 404

    # audit: the demo admin's feed never shows the other organisation's entries
    demo_feed = admin.get("/api/v1/dashboard").json()["feed"]
    assert all(e["action"] != tenant["audit_marker"] for e in demo_feed)
    tenant_feed = tenant_client.get("/api/v1/dashboard").json()["feed"]
    assert any(e["action"] == tenant["audit_marker"] for e in tenant_feed)


def test_messages_reject_foreign_booths_and_write_nothing(admin, field, other_tenant, db):
    tenant = other_tenant
    tenant_client = make_client(tenant["admin"].phone)
    db.rollback()
    demo_booth = db.scalar(select(Booth).where(Booth.number == 14))
    other_demo_booth = db.scalar(select(Booth).where(Booth.number == 30))
    demo_field = db.scalar(select(User).where(User.phone == FIELD))
    before = db.scalar(select(func.count()).select_from(Message))

    for client, booth_id in ((admin, tenant["booth"].id), (tenant_client, demo_booth.id)):
        r = client.post_json(f"/api/v1/messages/booths/{booth_id}/open")
        assert r.status_code == 404
        assert r.json()["detail"] == "Booth not found"
    assert field.post_json(f"/api/v1/messages/booths/{other_demo_booth.id}/open").status_code == 404
    assert admin.post_json("/api/v1/messages/direct", {"person_id": tenant["field"].id}).status_code == 404
    assert tenant_client.post_json("/api/v1/messages/direct", {"person_id": demo_field.id}).status_code == 404
    assert admin.post_json("/api/v1/messages/groups", {"name": "Wrong org",
                                                           "member_ids": [demo_field.id, tenant["field"].id]}).status_code == 404
    assert tenant_client.post_json("/api/v1/messages/groups", {"name": "Wrong org",
                                                                   "member_ids": [tenant["field"].id, demo_field.id]}).status_code == 404
    thread_id = admin.post_json(f"/api/v1/messages/booths/{demo_booth.id}/open").json()["thread_id"]
    assert tenant_client.post_json(f"/api/v1/messages/threads/{thread_id}", {"body": "Cross tenant"}).status_code == 404

    db.rollback()
    assert db.scalar(select(func.count()).select_from(Message)) == before


def test_org_lookup_is_the_callers_organisation(admin, other_tenant):
    tenant = other_tenant
    tenant_client = make_client(tenant["admin"].phone)

    own = tenant_client.get("/api/v1/admin/org").json()
    assert own["name"] == tenant["org"].name and own["is_tenant"] is True
    assert [c["id"] for c in own["constituencies"]] == [tenant["const"].id]
    assert own["totals"]["booths"] == 1

    demo = admin.get("/api/v1/admin/org").json()
    assert demo["name"] != tenant["org"].name and demo["is_tenant"] is False
    assert all(c["id"] != tenant["const"].id for c in demo["constituencies"])

    name = f"Added {uuid.uuid4().hex[:8]}"
    assert tenant_client.post_json("/api/v1/admin/constituencies", {"name": name}).status_code == 400
    assert name not in [c["name"] for c in tenant_client.get("/api/v1/admin/org").json()["constituencies"]]

    rename = tenant_client.post_json("/api/v1/admin/org", {"name": f"Renamed {uuid.uuid4().hex[:8]}"})
    assert rename.status_code == 400
    assert tenant_client.get("/api/v1/admin/org").json()["name"] == tenant["org"].name


def _import(client, kind, constituency_id, text):
    return client.post(f"/api/v1/admin/import/{kind}", headers={"X-CSRF-Token": client.csrf},
                       data={"constituency_id": str(constituency_id)},
                       files={"file": (f"{kind}.csv", text.encode(), "text/csv")})


def test_import_people_creates_users_in_the_callers_organisation(other_tenant, db):
    tenant = other_tenant
    client = make_client(tenant["admin"].phone)
    suffix, phone = uuid.uuid4().hex[:8], unique_phone()

    r = _import(client, "people", tenant["const"].id,
                f"name,phone,booth_numbers\nImported {suffix},{phone},1\n")
    body = r.json()
    assert r.status_code == 200
    assert (body["created"], body["updated"], body["errors"]) == (1, 0, [])

    db.expire_all()
    imported = db.scalar(select(User).where(User.phone == phone))
    assert imported.organisation_id == tenant["org"].id
    assert imported.role == Role.field and imported.booth_numbers == [1]
    assert client.get(f"/api/v1/people/{imported.id}").status_code == 200

    login = Client(app)
    assert login.login(phone, body["credentials"][0]["password"]).status_code == 200


def test_import_people_rejects_other_organisations_users_and_writes_nothing(other_tenant, db):
    tenant = other_tenant
    client = make_client(tenant["admin"].phone)
    demo_field = db.scalar(select(User).where(User.phone == FIELD))
    demo_leader = db.scalar(select(User).where(User.phone == LEADER))
    assert demo_field.organisation_id != tenant["org"].id
    phone = unique_phone()

    r = _import(client, "people", tenant["const"].id,
                "name,phone,booth_numbers\n"
                f"Valid {uuid.uuid4().hex[:8]},{phone},1\n"
                f"Foreign Field,{demo_field.phone},1\n"
                f"Foreign Leader,{demo_leader.phone},1\n")
    body = r.json()
    assert r.status_code == 200
    assert (body["created"], body["updated"]) == (0, 0)
    assert len(body["errors"]) == 2
    assert all("another organisation" in e["message"] for e in body["errors"])

    db.expire_all()
    assert db.scalar(select(User).where(User.phone == phone)) is None
    assert demo_field.organisation_id == demo_leader.organisation_id != tenant["org"].id
    assert not db.scalars(select(Assignment).where(
        Assignment.user_id.in_((demo_field.id, demo_leader.id)),
        Assignment.booth_id == tenant["booth"].id)).all()


def test_import_rejects_other_organisations_constituency(admin, other_tenant, db):
    tenant = other_tenant
    tenant_client = make_client(tenant["admin"].phone)
    demo_admin = db.scalar(select(User).where(User.phone == ADMIN))
    demo_const = db.scalar(select(Constituency).where(Constituency.organisation_id == demo_admin.organisation_id))
    phone = unique_phone()

    for client, cid, kind, text in (
            (tenant_client, demo_const.id, "booths", "booth_number,village,electors\n777,Cross,10\n"),
            (tenant_client, demo_const.id, "people", f"name,phone,booth_numbers\nCross Person,{phone},14\n"),
            (admin, tenant["const"].id, "booths", "booth_number,village,electors\n778,Cross,10\n")):
        r = _import(client, kind, cid, text)
        assert r.status_code == 404 and r.json()["detail"] == "Constituency not found"

    db.expire_all()
    assert db.scalar(select(Booth).where(Booth.constituency_id == demo_const.id, Booth.number == 777)) is None
    assert db.scalar(select(User).where(User.phone == phone)) is None
    assert tenant["booth"].number == 1
