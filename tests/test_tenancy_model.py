"""Ticket #5: tenant data model, email accounts and payloads (no login/tenancy changes yet)."""
import os
import sqlite3
import subprocess
import sys
from pathlib import Path

from sqlalchemy import select

from app.models import Organisation, User
from app.services.auth import normalise_email
from tests.conftest import ADMIN, FIELD2

BASE_DIR = Path(__file__).resolve().parent.parent
PRE_TENANCY = "8f3c1a2b7d64"


def _alembic(db_path: Path, *args: str) -> subprocess.CompletedProcess:
    env = {**os.environ, "DATABASE_URL": f"sqlite:///{db_path}", "DEBUG": "1"}
    return subprocess.run([sys.executable, "-m", "alembic", *args], cwd=BASE_DIR, env=env,
                          capture_output=True, text=True)


def test_migration_upgrades_and_downgrades_with_backfill(tmp_path):
    db_path = tmp_path / "migration.db"
    pre = _alembic(db_path, "upgrade", PRE_TENANCY)
    assert pre.returncode == 0, pre.stderr

    con = sqlite3.connect(db_path)
    con.execute("INSERT INTO organisations (id, name) VALUES (1, 'Campaign team')")
    con.execute("INSERT INTO users (id, name, phone, password_hash, role, is_active, created_at) "
                "VALUES (1, 'Legacy Admin', '9000000009', 'x', 'admin', 1, '2026-01-01 00:00:00')")
    con.commit()
    con.close()

    upgrade = _alembic(db_path, "upgrade", "head")
    assert upgrade.returncode == 0, upgrade.stderr

    con = sqlite3.connect(db_path)
    assert con.execute("SELECT organisation_id FROM users WHERE id = 1").fetchone()[0] == 1
    assert con.execute("SELECT is_tenant FROM organisations WHERE id = 1").fetchone()[0] == 0
    # email is unique and phone may be null
    con.execute("INSERT INTO users (id, name, phone, password_hash, role, is_active, created_at, email) "
                "VALUES (2, 'Email Admin', NULL, 'x', 'admin', 1, '2026-01-01 00:00:00', 'a@example.com')")
    con.commit()
    try:
        con.execute("INSERT INTO users (id, name, phone, password_hash, role, is_active, created_at, email) "
                    "VALUES (3, 'Duplicate', NULL, 'x', 'admin', 1, '2026-01-01 00:00:00', 'a@example.com')")
    except sqlite3.IntegrityError:
        con.rollback()
    else:
        raise AssertionError("email unique constraint missing")
    con.close()

    downgrade = _alembic(db_path, "downgrade", PRE_TENANCY)
    assert downgrade.returncode == 0, downgrade.stderr
    con = sqlite3.connect(db_path)
    assert con.execute("SELECT phone FROM users WHERE id = 2").fetchone()[0]
    con.close()


def test_normalise_email_strips_and_lowercases():
    assert normalise_email("  Ravi@Example.COM ") == "ravi@example.com"


def test_demo_seed_attaches_every_user_to_the_demo_organisation(db):
    orgs = list(db.scalars(select(Organisation)))
    assert len(orgs) == 1
    org = orgs[0]
    assert org.is_tenant is False
    demo = list(db.scalars(select(User).where(User.phone.in_(("9000000001", "9000000002", "9800000000")))))
    assert len(demo) == 3 and all(u.organisation_id == org.id for u in demo)
    admin = db.scalar(select(User).where(User.phone == ADMIN))
    assert admin.email == "admin@boothops.demo"


def test_me_exposes_email_and_organisation_and_allows_null_phone(admin, db):
    org = db.scalar(select(Organisation))
    me = admin.get("/api/v1/me").json()
    assert me["email"] == "admin@boothops.demo"
    assert me["phone"] == "••••••••01"
    assert me["organisation"] == {"id": org.id, "name": org.name, "is_tenant": False}

    user = db.scalar(select(User).where(User.phone == ADMIN))
    old_phone, old_email = user.phone, user.email
    user.phone, user.email = None, "boss@example.com"
    db.commit()
    try:
        me = admin.get("/api/v1/me").json()
        assert me["phone"] is None and me["email"] == "boss@example.com"
    finally:
        user.phone, user.email = old_phone, old_email
        db.commit()


def test_account_and_org_payloads_expose_email_and_tenant_flag(admin, db):
    org = db.scalar(select(Organisation))
    assert admin.get("/api/v1/admin/org").json()["is_tenant"] is False

    accounts = admin.get("/api/v1/admin/users").json()
    assert accounts["is_tenant"] is False
    ravi = next(u for u in accounts["users"] if u["email"] == "admin@boothops.demo")
    assert ravi["phone"] is None

    user = db.scalar(select(User).where(User.phone == FIELD2))
    user.phone = None
    db.commit()
    try:
        row = next(u for u in admin.get("/api/v1/admin/users").json()["users"] if u["id"] == user.id)
        assert row["phone"] is None
    finally:
        user.phone = FIELD2
        db.commit()
