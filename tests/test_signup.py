"""Ticket #7: self-serve admin signup creates one tenant, one constituency and one admin."""
import pytest
from sqlalchemy import delete, func, select

from app.models import Constituency, Organisation, Role, User
from tests.conftest import Client, app


@pytest.fixture(autouse=True)
def remove_created_tenants(db):
    """The suite shares one database; leave only the demo organisation behind."""
    yield
    db.rollback()
    demo = db.scalar(select(Organisation).where(Organisation.is_tenant.is_(False)))
    if demo:
        db.execute(delete(Organisation).where(Organisation.id != demo.id))
        db.commit()


def json_client():
    c = Client(app)
    c.csrf = c.get("/api/v1/csrf").json()["token"]
    return c


def signup_body(**overrides):
    return {
        "name": "Asha Verma",
        "email": "asha.verma@example.com",
        "password": "strong-password",
        "constituency": "Green Valley",
        **overrides,
    }


def signup(c, **overrides):
    return c.post("/api/v1/auth/signup", json=signup_body(**overrides),
                  headers={"X-CSRF-Token": c.csrf})


def counts(db):
    """Fresh row counts: roll back so the test session sees the API's committed rows."""
    db.rollback()
    return (
        db.scalar(select(func.count()).select_from(Organisation)),
        db.scalar(select(func.count()).select_from(Constituency)),
        db.scalar(select(func.count()).select_from(User)),
    )


def test_signup_creates_org_constituency_and_admin_then_logs_in(db):
    c = json_client()
    r = signup(c, name="  Asha Verma ", email="  Asha.Verma@Example.COM ")

    assert r.status_code == 200, r.text
    body = r.json()
    assert body["name"] == "Asha Verma"
    assert body["email"] == "asha.verma@example.com"
    assert body["phone"] is None
    assert body["role"] == "admin"
    assert body["organisation"]["name"] == "Green Valley"
    assert body["organisation"]["is_tenant"] is True

    me = c.get("/api/v1/me")
    assert me.status_code == 200
    assert me.json()["id"] == body["id"]

    db.rollback()
    user = db.scalar(select(User).where(User.email == "asha.verma@example.com"))
    assert user is not None and user.role == Role.admin
    org = db.get(Organisation, user.organisation_id)
    assert org.is_tenant is True and org.name == "Green Valley"
    constituency = db.scalar(select(Constituency).where(Constituency.organisation_id == org.id))
    assert constituency is not None and constituency.name == "Green Valley"


def test_duplicate_email_returns_409_and_writes_nothing(db):
    c = json_client()
    assert signup(c, email="duplicate.owner@example.com").status_code == 200
    before = counts(db)

    r = signup(c, email="  DUPLICATE.OWNER@example.com  ", constituency="Other Place")

    assert r.status_code == 409
    assert counts(db) == before


def test_validation_failures_write_nothing(db):
    c = json_client()
    before = counts(db)

    for body in (
        {"name": ""},
        {"email": "   "},
        {"password": ""},
        {"password": "short"},
        {"constituency": "  "},
    ):
        r = signup(c, **body)
        assert r.status_code == 400, body
        assert counts(db) == before, body


def test_new_admin_only_sees_their_own_organisation(db):
    c = json_client()
    r = signup(c, email="lone.admin@example.com", constituency="Lone Constituency")
    assert r.status_code == 200, r.text
    org_id = r.json()["organisation"]["id"]

    # the demo seed has booths and accounts; this workspace starts empty
    assert c.get("/api/v1/booths").json() == []

    users = c.get("/api/v1/admin/users")
    assert users.status_code == 200
    payload = users.json()
    assert payload["is_tenant"] is True
    assert [u["email"] for u in payload["users"]] == ["lone.admin@example.com"]
    assert payload["counts"] == {"admin": 1, "leader": 0, "field": 0}

    org = db.get(Organisation, org_id)
    assert org.is_tenant is True
    assert db.scalar(select(func.count()).select_from(Constituency)
                     .where(Constituency.organisation_id == org_id)) == 1
