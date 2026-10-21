"""Ticket #6: every resource is scoped to the caller's organisation; cross-tenant IDs are 404."""
import uuid

import pytest
from sqlalchemy import delete, or_, select

from app.models import Assignment, AuditLog, Booth, Constituency, Organisation, Task, User
from app.security import hash_password
from tests.conftest import ADMIN, FIELD, make_client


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
    assert tenant_client.post_json("/api/v1/admin/constituencies", {"name": name}).status_code == 200
    assert name in [c["name"] for c in tenant_client.get("/api/v1/admin/org").json()["constituencies"]]
    assert name not in [c["name"] for c in admin.get("/api/v1/admin/org").json()["constituencies"]]
