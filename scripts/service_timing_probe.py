"""Time the production service paths for one active staff user, without printing data."""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path
from time import perf_counter

from fastapi import Request
from sqlalchemy import event

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import security  # noqa: E402
from app.db import SessionLocal, engine  # noqa: E402
from app.models import Role, User  # noqa: E402
from app.perf import RequestTiming, _current, install_sql_timing, safe_sql  # noqa: E402
from app.routers.api import core  # noqa: E402
from app.services import dashboard, dashboard_board, messaging, nav, tasks  # noqa: E402


def explain_candidate(context) -> bool:
    compiled = getattr(context, "compiled", None)
    statement = getattr(compiled, "statement", None)
    return bool(getattr(statement, "is_select", False) and not getattr(statement, "_for_update_arg", None))


def scrub_plan_line(line: str) -> str:
    line = re.sub(r"'(?:''|[^'])*'", "'?", line)
    if line.lstrip().startswith(("Filter:", "Index Cond:", "Recheck Cond:", "Join Filter:")):
        line = re.sub(r"\b\d+(?:\.\d+)?\b", "?", line)
    return line


def main(staff_id: int) -> None:
    if engine.dialect.name != "postgresql":
        raise RuntimeError("This probe requires the app's PostgreSQL DATABASE_URL")
    install_sql_timing(engine)
    observed: dict[str, tuple[float, object]] = {}

    @event.listens_for(engine, "after_cursor_execute")
    def capture(_conn, _cursor, statement, parameters, context, _executemany):
        if _current.get() is None or not explain_candidate(context):
            return
        started = getattr(context, "_perf_started", None)
        if started is None:
            return
        elapsed = (perf_counter() - started) * 1000
        if statement not in observed or elapsed > observed[statement][0]:
            observed[statement] = (elapsed, parameters)

    with SessionLocal() as db:
        staff = db.get(User, staff_id)
        if staff is None or not staff.is_active or staff.role not in (Role.admin, Role.leader):
            raise ValueError("--staff-id must identify an active admin or leader")
        fingerprint = security._session_fingerprint(staff)

    def auth_me(db):
        request = Request({"type": "http", "method": "GET", "path": "/api/v1/me",
                           "headers": [], "session": {"uid": staff_id, "fp": fingerprint}})
        user = security.get_current_user(request, db)
        if user is None:
            raise RuntimeError("Selected staff session did not authenticate")
        core.me(user).model_dump(mode="json")

    calls = [
        ("/me auth + serialization", auth_me),
        ("/dashboard summary", lambda db, user: dashboard.summary(db, user)),
        ("/messages/threads summaries", lambda db, user: messaging.summaries(db, user)),
        *((f"/dashboard/board/tasks {column}",
           lambda db, user, column=column: dashboard_board.task_page(db, user, column, None, 15))
          for column in ("todo", "in_progress", "on_hold", "done")),
        ("/dashboard/board/tasks/all", lambda db, user: dashboard_board.task_board(db, user, 15)),
        ("/nav-counts", lambda db, user: nav.nav_counts(db, user)),
        ("/tasks/new-options", lambda db, user: tasks.new_options(db, user, None, None, None)),
    ]

    print(f"Staff ID: {staff_id}; first call=cold, second=warm; SQL time is cursor execution only")
    print(f"{'endpoint':<38} {'run':<5} {'wall_ms':>9} {'sql_count':>9} {'sql_ms':>9} {'wall-sql':>9}")
    for label, call in calls:
        for run in ("cold", "warm"):
            with SessionLocal() as db:
                user = None if label.startswith("/me ") else db.get(User, staff_id)
                timing = RequestTiming()
                token = _current.set(timing)
                try:
                    started = perf_counter()
                    if user is None:
                        call(db)
                    else:
                        call(db, user)
                    wall = (perf_counter() - started) * 1000
                finally:
                    _current.reset(token)
                    db.rollback()
                print(f"{label:<38} {run:<5} {wall:>9.2f} {timing.count:>9} "
                      f"{timing.sql_ms:>9.2f} {wall - timing.sql_ms:>9.2f}")
                for elapsed, statement in timing.slowest:
                    print(f"    slow SQL {elapsed:.2f} ms: {statement}")

    # EXPLAIN ANALYZE executes its input; require a read-only transaction and SELECT AST.
    ranked = sorted(observed.items(), key=lambda item: item[1][0], reverse=True)[:3]
    for position, (statement, (measured_ms, parameters)) in enumerate(ranked, start=1):
        print(f"\nEXPLAIN {position} (observed SQL {measured_ms:.2f} ms): {safe_sql(statement)}")
        try:
            with engine.connect() as conn:
                with conn.begin():
                    conn.exec_driver_sql("SET TRANSACTION READ ONLY")
                    conn.exec_driver_sql("SET LOCAL statement_timeout = '10s'")
                    rows = conn.exec_driver_sql("EXPLAIN (ANALYZE, BUFFERS) " + statement, parameters)
                    for (line,) in rows:
                        print(scrub_plan_line(line))
        except Exception as exc:
            print(f"EXPLAIN failed: {type(exc).__name__} (details suppressed to protect parameters)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--staff-id", type=int, required=True, help="ID of an active admin or leader")
    args = parser.parse_args()
    try:
        main(args.staff_id)
    except Exception as exc:
        print(f"Probe failed: {type(exc).__name__} (details suppressed to protect credentials/data)", file=sys.stderr)
        raise SystemExit(1) from None
