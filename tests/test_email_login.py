"""Ticket #8: admins sign in with email; phone keeps working for staff and legacy admins."""
import pytest

from tests.conftest import ADMIN, json_client, remove_created_tenants


@pytest.fixture(autouse=True)
def clean_tenants(db):
    yield
    remove_created_tenants(db)


def signup(c, email="asha.verma@example.com"):
    body = {"name": "Asha Verma", "email": email, "phone": "9912345678",
            "password": "strong-password", "constituency": "Green Valley"}
    r = c.post("/api/v1/auth/signup", json=body, headers={"X-CSRF-Token": c.csrf})
    assert r.status_code == 200, r.text
    return r.json()


def login(c, **body):
    return c.post("/api/v1/auth/login", json={"password": "strong-password", **body},
                  headers={"X-CSRF-Token": c.csrf})


def test_admin_logs_in_with_email_case_insensitively():
    c = json_client()
    signup(c)
    assert c.post("/api/v1/auth/logout", headers={"X-CSRF-Token": c.csrf}).status_code == 204

    r = login(c, identifier="  ASHA.Verma@Example.COM ")

    assert r.status_code == 200, r.text
    assert r.json()["email"] == "asha.verma@example.com"
    assert r.json()["role"] == "admin"
    assert c.get("/api/v1/me").status_code == 200


def test_wrong_credentials_share_one_generic_error():
    c = json_client()
    signup(c)
    c.post("/api/v1/auth/logout", headers={"X-CSRF-Token": c.csrf})

    wrong_password = login(c, identifier="asha.verma@example.com", password="not-the-password")
    unknown_email = login(c, identifier="nobody@example.com")

    for r in (wrong_password, unknown_email):
        assert r.status_code == 400
        assert r.json()["detail"] == "Email/phone or password is wrong."


def test_legacy_admin_phone_login_still_works_with_identifier_and_phone():
    c = json_client()
    by_identifier = c.post("/api/v1/auth/login", json={"identifier": "+91 " + ADMIN, "password": "demo1234"},
                           headers={"X-CSRF-Token": c.csrf})
    assert by_identifier.status_code == 200, by_identifier.text
    assert by_identifier.json()["role"] == "admin"

    c = json_client()
    by_phone = c.post("/api/v1/auth/login", json={"phone": ADMIN, "password": "demo1234"},
                      headers={"X-CSRF-Token": c.csrf})
    assert by_phone.status_code == 200, by_phone.text


def test_staff_phone_fallback_with_identifier():
    c = json_client()
    r = c.post("/api/v1/auth/login", json={"identifier": "9000000002", "password": "demo1234"},
               headers={"X-CSRF-Token": c.csrf})
    assert r.status_code == 200, r.text
    assert r.json()["role"] == "leader"
