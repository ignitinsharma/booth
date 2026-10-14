from sqlalchemy import select

from app.models import Booth, Constituency, Issue, User
from app.security import hash_password, verify_password


def test_password_hashing():
    h = hash_password("secret123")
    assert verify_password("secret123", h) and not verify_password("wrong", h)


def test_login_required_redirects(anon):
    r = anon.get("/dashboard", follow_redirects=False)
    assert r.status_code == 303 and r.headers["location"].startswith("/login")
    assert anon.get("/api/v1/me").status_code == 401


def test_bad_password(anon):
    assert anon.login("9000000002", "nope").status_code == 400


def test_role_redirects(field, leader):
    assert field.get("/", follow_redirects=False).headers["location"] == "/m"
    assert leader.get("/", follow_redirects=False).headers["location"] == "/dashboard"


def test_field_cannot_open_leader_or_admin(field):
    assert field.get("/dashboard").status_code == 403
    assert field.get("/admin").status_code == 403


def test_leader_cannot_open_admin(leader):
    assert leader.get("/admin/users").status_code == 403


def test_csrf_required(leader, db):
    booth = db.scalar(select(Booth).where(Booth.number == 20))
    r = leader.post("/tasks", data={"title": "x", "booth_id": booth.id}, follow_redirects=False)
    assert r.status_code == 403


def test_leader_scope_excludes_other_constituency(leader, admin, db):
    other = db.scalar(select(Constituency).where(Constituency.name == "Jagraon"))
    b = Booth(constituency_id=other.id, number=501, village="Elsewhere")
    db.add(b)
    db.commit()
    assert leader.get(f"/booths/{b.id}").status_code == 404
    assert admin.get(f"/booths/{b.id}").status_code == 200


def test_field_sees_only_own_booths(field, db):
    other = db.scalar(select(Issue).join(Booth).where(Booth.number.not_in([14, 15])).limit(1))
    ids = {b["number"] for b in field.get("/api/v1/booths").json()}
    assert ids == {14, 15}
    if other:
        assert other.booth.number not in ids


def test_media_requires_scope(field, anon):
    assert anon.get("/media/abc.jpg", follow_redirects=False).status_code == 303
    assert field.get("/media/doesnotexist.jpg").status_code == 404


def test_deactivated_user_logged_out(db):
    from tests.conftest import make_client
    u = User(name="Temp", phone="9111111111", password_hash=hash_password("demo1234"))
    db.add(u)
    db.commit()
    c = make_client("9111111111")
    assert c.get("/m").status_code == 200
    u.is_active = False
    db.commit()
    assert c.get("/m", follow_redirects=False).status_code == 303
