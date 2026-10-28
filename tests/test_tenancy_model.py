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


def _seed_old_daily(db_path: Path, *, collision: bool) -> None:
    con = sqlite3.connect(db_path)
    existing_org = con.execute("SELECT id FROM organisations ORDER BY id LIMIT 1").fetchone()
    if existing_org:
        org_id = existing_org[0]
    else:
        con.execute("INSERT INTO organisations (id, name, is_tenant) VALUES (81, 'Old campaign', 0)")
        org_id = 81
    con.execute("INSERT INTO constituencies (id, organisation_id, name) VALUES (81, ?, 'Old seat')", (org_id,))
    con.execute("INSERT INTO booths (id, constituency_id, number, village, polling_location, electors, created_at) "
                "VALUES (81, 81, 26, 'Old village', 'School', 100, '2026-10-25 00:00:00')")
    for user_id in (81, 82):
        con.execute("INSERT INTO users (id, name, phone, password_hash, role, is_active, created_at, organisation_id) "
                    "VALUES (?, ?, ?, 'x', 'field', 1, '2026-10-25 00:00:00', ?)",
                    (user_id, f'Worker {user_id}', f'98000000{user_id}', org_id))
    con.execute("INSERT INTO daily_updates (id, booth_id, user_id, date, summary, households_visited, "
                "has_problem, created_at) VALUES (81, 81, 81, '2026-10-25', 'Old note', 3, 1, "
                "'2026-10-25 06:00:00')")
    if collision:
        con.execute("INSERT INTO daily_updates (id, booth_id, user_id, date, summary, households_visited, "
                    "has_problem, created_at) VALUES (82, 81, 82, '2026-10-25', 'Other note', 4, 0, "
                    "'2026-10-25 06:01:00')")
    else:
        con.execute("INSERT INTO audit_log (id, actor_id, booth_id, kind, action, created_at) "
                    "VALUES (81, 81, 81, 'update', 'Daily update submitted for Booth 26', "
                    "'2026-10-25 06:00:01')")
        con.execute("INSERT INTO audit_log (id, actor_id, booth_id, kind, action, created_at) "
                    "VALUES (82, 81, 81, 'update', 'Unrelated old message', '2026-10-25 06:00:02')")
    con.commit()
    con.close()


def test_daily_migration_preserves_collisions_and_backfills_one_update_day(tmp_path):
    db_path = tmp_path / "daily_collision.db"
    before = _alembic(db_path, "upgrade", "e2a9b6c41d73")
    assert before.returncode == 0, before.stderr
    _seed_old_daily(db_path, collision=True)
    con = sqlite3.connect(db_path)
    con.execute("INSERT INTO daily_updates (id, booth_id, user_id, date, summary, households_visited, "
                "has_problem, created_at) VALUES (83, 81, 81, '2026-10-26', 'Next day', 5, 0, "
                "'2026-10-26 06:00:00')")
    original = list(con.execute("SELECT id, booth_id, user_id, date, summary, households_visited, "
                                "has_problem, created_at FROM daily_updates ORDER BY id"))
    con.commit()
    con.close()
    result = _alembic(db_path, "upgrade", "head")
    assert result.returncode == 0, result.stderr
    assert "booth_id=81" in result.stderr
    assert "assigned=2 legacy_collisions_null=1" in result.stderr
    con = sqlite3.connect(db_path)
    assert "timezone" in [row[1] for row in con.execute("PRAGMA table_info(organisations)")]
    assert list(con.execute("SELECT id, booth_id, user_id, date, summary, households_visited, "
                            "has_problem, created_at FROM daily_updates ORDER BY id")) == original
    assert list(con.execute("SELECT id, update_day FROM daily_updates ORDER BY id")) == [
        (81, "2026-10-25"), (82, None), (83, "2026-10-26")]
    assert list(con.execute("SELECT daily_update_id FROM audit_log WHERE daily_update_id IN (81, 82, 83) "
                            "ORDER BY daily_update_id")) == [(81,), (82,), (83,)]
    try:
        con.execute("INSERT INTO daily_updates (booth_id, user_id, date, update_day, summary, households_visited, "
                    "has_problem, created_at) VALUES (81, 82, '2026-10-25', '2026-10-25', 'New', 1, NULL, "
                    "'2026-10-25 07:00:00')")
    except sqlite3.IntegrityError:
        con.rollback()
    else:
        raise AssertionError("booth/update_day unique constraint missing")
    con.close()
    downgrade = _alembic(db_path, "downgrade", "e2a9b6c41d73")
    assert downgrade.returncode == 0, downgrade.stderr
    con = sqlite3.connect(db_path)
    assert "update_day" not in [row[1] for row in con.execute("PRAGMA table_info(daily_updates)")]
    assert con.execute("SELECT COUNT(*) FROM daily_updates WHERE booth_id = 81").fetchone()[0] == 3
    con.close()


def test_daily_migration_links_only_exact_old_activity_and_preserves_values(tmp_path):
    db_path = tmp_path / "daily_legacy.db"
    before = _alembic(db_path, "upgrade", "e2a9b6c41d73")
    assert before.returncode == 0, before.stderr
    _seed_old_daily(db_path, collision=False)
    result = _alembic(db_path, "upgrade", "head")
    assert result.returncode == 0, result.stderr
    con = sqlite3.connect(db_path)
    assert con.execute("SELECT has_problem, tasks_completed_24h FROM daily_updates WHERE id = 81").fetchone() == (1, None)
    assert con.execute("SELECT daily_update_id FROM audit_log WHERE id = 81").fetchone() == (81,)
    assert con.execute("SELECT daily_update_id FROM audit_log WHERE id = 82").fetchone() == (None,)
    assert con.execute("SELECT timezone FROM organisations ORDER BY id LIMIT 1").fetchone()[0] == "Asia/Kolkata"
    assert any(row[2] == "daily_updates" and row[6] == "SET NULL"
               for row in con.execute("PRAGMA foreign_key_list(audit_log)"))
    try:
        con.execute("INSERT INTO daily_updates (booth_id, user_id, date, update_day, summary, households_visited, "
                    "has_problem, created_at) VALUES (81, 82, '2026-10-25', '2026-10-25', 'Collision', 1, NULL, "
                    "'2026-10-25 06:02:00')")
    except sqlite3.IntegrityError:
        con.rollback()
    else:
        raise AssertionError("booth/day unique constraint missing")
    con.close()
    downgrade = _alembic(db_path, "downgrade", "e2a9b6c41d73")
    assert downgrade.returncode == 0, downgrade.stderr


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
    assert me["phone"] == "900•••••01"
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


def test_account_payload_exposes_email_and_tenant_flag(admin, db):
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
