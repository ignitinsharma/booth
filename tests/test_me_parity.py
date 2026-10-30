"""Authentication and /me parity with the previous lazy relationship reads."""
from datetime import datetime, timedelta

from fastapi import Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import security
from app.config import settings
from app.db import get_db
from app.models import Assignment, User
from app.routers.api import core
from tests.conftest import FIELD2, app, make_client
from tests.test_stats_parity import statement_count
from tests.test_tenant_isolation import other_tenant  # noqa: F401  (shared tenant fixture)


def legacy_current_user(request: Request, db: Session = Depends(get_db)) -> User | None:
    request.state.db = db
    uid = request.session.get("uid")
    if not uid:
        return None
    user = db.get(User, uid)
    if user and not user.is_active:
        request.session.pop("uid", None)
        raise HTTPException(401, {"code": "account_deactivated", "message": "This account has been deactivated. Ask your admin to activate it."})
    if not user or request.session.get("fp") != security._session_fingerprint(user):
        request.session.pop("uid", None)
        return None
    now = security.utcnow()
    if not user.last_seen_at or now - user.last_seen_at > timedelta(minutes=5):
        user.last_seen_at = now
        db.commit()
    request.state.user = user
    return user


def legacy_me(user: User, _db: Session):
    org = user.organisation
    phone = core.mask_phone(user.phone) if user.role == core.Role.admin else user.phone
    campaign = org.name if org else "Campaign"
    return core.MeOut(id=user.id, name=user.name, phone=phone, email=user.email, role=user.role.value,
                      organisation=core.OrganisationSummaryOut(id=org.id, name=org.name, is_tenant=org.is_tenant)
                      if org else None, booths=user.booth_numbers,
                      permissions=[key for key, _label, _grants in core.PERMISSIONS if core.can(user, key)],
                      campaign=campaign, summary_enabled=settings.summary_enabled)


def compare_me(client, monkeypatch):
    assert client.get("/api/v1/me").status_code == 200  # warm last_seen_at
    try:
        with monkeypatch.context() as patch:
            app.dependency_overrides[security.get_current_user] = legacy_current_user
            patch.setattr(core, "_me", legacy_me)
            with statement_count() as before:
                old = client.get("/api/v1/me")
    finally:
        app.dependency_overrides.pop(security.get_current_user, None)
    with statement_count() as after:
        new = client.get("/api/v1/me")
    assert old.status_code == new.status_code == 200
    assert new.json() == old.json()
    assert (before[0], after[0]) == (3 + len(old.json()["booths"]), 2)
    return new.json()


def test_me_matches_previous_for_roles(admin, leader, field, monkeypatch):
    for client in (admin, leader, field):
        compare_me(client, monkeypatch)


def test_me_stays_within_organisation(other_tenant, admin, monkeypatch, db):
    tenant = other_tenant
    db.add(Assignment(user_id=tenant["field"].id, booth_id=tenant["booth"].id))
    db.commit()
    tenant_client = make_client(tenant["field"].phone)
    own = compare_me(tenant_client, monkeypatch)
    demo = compare_me(admin, monkeypatch)
    assert own["organisation"]["id"] == tenant["org"].id
    assert own["booths"] == [tenant["booth"].number]
    assert demo["organisation"]["id"] != own["organisation"]["id"]


def test_deactivated_session_still_rejected(db):
    client = make_client(FIELD2)
    user = db.scalar(select(User).where(User.phone == FIELD2))
    try:
        user.is_active = False
        db.commit()
        response = client.get("/api/v1/me")
        assert response.status_code == 401
        assert response.json()["detail"]["code"] == "account_deactivated"
    finally:
        user.is_active = True
        db.commit()


def test_changed_session_fingerprint_still_rejected(db):
    client = make_client(FIELD2)
    user = db.scalar(select(User).where(User.phone == FIELD2))
    previous = user.password_hash
    try:
        user.password_hash = previous + "changed"
        db.commit()
        assert client.get("/api/v1/me").status_code == 401
    finally:
        user.password_hash = previous
        db.commit()


def test_last_seen_five_minute_rule_is_unchanged(db, monkeypatch):
    client = make_client(FIELD2)
    user = db.scalar(select(User).where(User.phone == FIELD2))
    previous = user.last_seen_at
    now = datetime(2026, 1, 1, 12, 0)
    try:
        user.last_seen_at = now - timedelta(minutes=5)
        db.commit()
        monkeypatch.setattr(security, "utcnow", lambda: now)
        assert client.get("/api/v1/me").status_code == 200
        db.refresh(user)
        assert user.last_seen_at == now - timedelta(minutes=5)

        just_after = now + timedelta(microseconds=1)
        monkeypatch.setattr(security, "utcnow", lambda: just_after)
        assert client.get("/api/v1/me").status_code == 200
        db.refresh(user)
        assert user.last_seen_at == just_after

        user.last_seen_at = None
        db.commit()
        assert client.get("/api/v1/me").status_code == 200
        db.refresh(user)
        assert user.last_seen_at == just_after
    finally:
        user.last_seen_at = previous
        db.commit()
