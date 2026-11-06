from sqlalchemy import select
from sqlalchemy.exc import OperationalError
from starlette.requests import Request

from app.models import Booth, Constituency, Issue, User
from app.security import _session_fingerprint, get_current_user, hash_password, verify_password
from app.timeutil import timedelta, utcnow
from tests.conftest import FIELD
from tests.test_stats_parity import statement_count


def test_password_hashing():
    h = hash_password("secret123")
    assert verify_password("secret123", h) and not verify_password("wrong", h)


def test_unauthenticated_api_is_401(anon):
    assert anon.get("/api/v1/me").status_code == 401
    assert anon.get("/api/v1/nav-counts").status_code == 401
    assert anon.get("/media/abc.jpg", follow_redirects=False).status_code == 401


def test_bad_password(anon):
    assert anon.login("9000000002", "nope").status_code == 400


def test_role_gating(field, leader):
    # the shells hide pages by role in Next.js; the backend enforces every endpoint on its own
    assert leader.get("/api/v1/nav-counts").status_code == 200
    assert field.get("/api/v1/dashboard").status_code == 403
    assert field.get("/api/v1/admin/users").status_code == 403
    assert leader.get("/api/v1/admin/users").status_code == 403


def test_csrf_required(leader, db):
    booth = db.scalar(select(Booth).where(Booth.number == 20))
    r = leader.post("/api/v1/tasks", json={"title": "x", "booth_id": booth.id})
    assert r.status_code == 403


def test_leader_scope_excludes_other_constituency(leader, admin, db):
    other = db.scalar(select(Constituency).where(Constituency.name == "Jagraon"))
    b = Booth(constituency_id=other.id, number=501, village="Elsewhere")
    db.add(b)
    db.commit()
    assert leader.get(f"/api/v1/booths/{b.id}").status_code == 404
    assert admin.get(f"/api/v1/booths/{b.id}").status_code == 200


def test_field_sees_only_own_booths(field, db):
    other = db.scalar(select(Issue).join(Booth).where(Booth.number.not_in([14, 15])).limit(1))
    ids = {b["number"] for b in field.get("/api/v1/booths").json()}
    assert ids == {14, 15}
    if other:
        assert other.booth.number not in ids


def test_media_requires_scope(field):
    # in-scope names point at files that may not exist; out-of-scope names are hidden the same way
    assert field.get("/media/doesnotexist.jpg").status_code == 404


def test_deactivated_user_logged_out(db):
    from tests.conftest import make_client
    u = User(name="Temp", phone="9111111111", password_hash=hash_password("demo1234"))
    db.add(u)
    db.commit()
    c = make_client("9111111111")
    assert c.get("/api/v1/me").status_code == 200
    u.is_active = False
    db.commit()
    assert c.get("/api/v1/me").status_code == 401


def test_me_uses_one_read_and_throttles_last_seen(field, db):
    user = db.scalar(select(User).where(User.phone == FIELD))
    previous = user.last_seen_at
    try:
        recent = utcnow()
        user.last_seen_at = recent
        db.commit()
        with statement_count() as count:
            response = field.get("/api/v1/me")
        assert response.status_code == 200
        assert response.json()["booths"] == user.booth_numbers
        assert count[0] == 1
        db.refresh(user)
        assert user.last_seen_at == recent

        user.last_seen_at = utcnow() - timedelta(minutes=6)
        db.commit()
        with statement_count() as count:
            assert field.get("/api/v1/me").status_code == 200
        assert count[0] == 2
        db.refresh(user)
        assert user.last_seen_at > recent - timedelta(minutes=6)
    finally:
        user.last_seen_at = previous
        db.commit()


def test_current_user_recovers_once_from_a_dropped_connection(field, db, monkeypatch):
    user = db.scalar(select(User).where(User.phone == FIELD))
    user.last_seen_at = utcnow()
    db.commit()
    request = Request({
        "type": "http", "method": "GET", "path": "/api/v1/me", "headers": [],
        "session": {"uid": user.id, "fp": _session_fingerprint(user)},
    })
    execute = db.execute
    attempts = 0

    def drop_first_connection(*args, **kwargs):
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            raise OperationalError("SELECT users", {}, RuntimeError("connection dropped"),
                                   connection_invalidated=True)
        return execute(*args, **kwargs)

    monkeypatch.setattr(db, "execute", drop_first_connection)
    authenticated = get_current_user(request, db)
    assert authenticated is not None and authenticated.id == user.id
    assert attempts == 2
