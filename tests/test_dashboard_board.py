"""Focused API checks for the slim dashboard board."""
from datetime import datetime, timedelta

import pytest
from sqlalchemy import delete, select

from app.models import Booth, Task, TaskStatus, User
from app.services.dashboard_board import due_label
from app.timeutil import utcnow
from tests.conftest import FIELD


@pytest.mark.parametrize(("due", "expected"), [
    (datetime(2026, 11, 3, 18), "2 days late"),
    (datetime(2026, 11, 4, 18), "Due yesterday"),
    (datetime(2026, 11, 5, 1), "Due today"),
    (datetime(2026, 11, 5, 19), "Due tomorrow"),
    (datetime(2026, 11, 7, 19), "Due Sun"),
    (None, "No due date"),
])
def test_due_label_uses_campaign_calendar_days(due, expected):
    # 18:30 UTC on 4 Nov is midnight in Kolkata on 5 Nov.
    assert due_label(due, datetime(2026, 11, 4, 18, 30), "Asia/Kolkata") == expected


def test_task_board_classification_counts_and_scope(admin, leader, field, db):
    booth = db.scalar(select(Booth).where(Booth.number == 14))
    worker = db.scalar(select(User).where(User.phone == FIELD))
    now = utcnow()
    tasks = [
        Task(booth_id=booth.id, assignee_id=worker.id, title="Board overdue", status=TaskStatus.pending,
             due_at=now - timedelta(days=2)),
        Task(booth_id=booth.id, title="Board upcoming", status=TaskStatus.progress,
             due_at=now + timedelta(days=2)),
        Task(booth_id=booth.id, title="Board hold", status=TaskStatus.on_hold,
             due_at=now - timedelta(days=1)),
        Task(booth_id=booth.id, title="Board no due", status=TaskStatus.pending),
        Task(booth_id=booth.id, title="Board complete", status=TaskStatus.done,
             completed_at=now),
    ]
    before = {col: admin.get(f"/api/v1/dashboard/board/tasks?column={col}").json()["counts"][col]
              for col in ("overdue", "todo", "done")}
    db.add_all(tasks)
    db.commit()
    ids = {t.id for t in tasks}
    try:
        pages = {col: admin.get(f"/api/v1/dashboard/board/tasks?column={col}&limit=30").json()
                 for col in before}
        assert pages["overdue"]["counts"]["overdue"] == before["overdue"] + 1
        assert pages["todo"]["counts"]["todo"] == before["todo"] + 3
        assert pages["done"]["counts"]["done"] == before["done"] + 1
        for col, expected in (("overdue", {tasks[0].id}), ("todo", {t.id for t in tasks[1:4]}),
                              ("done", {tasks[4].id})):
            assert {item["id"] for item in pages[col]["items"] if item["id"] in ids} == expected
        assert field.get("/api/v1/dashboard/board/tasks?column=overdue").status_code == 403
        assert leader.get("/api/v1/dashboard/board/tasks?column=overdue").status_code == 200
    finally:
        db.execute(delete(Task).where(Task.id.in_(ids)))
        db.commit()


def test_task_board_keyset_cursor_and_limit(admin, db):
    booth = db.scalar(select(Booth).where(Booth.number == 14))
    old = datetime(2020, 1, 1, 0)
    tasks = [Task(booth_id=booth.id, title=f"Board page {n}", status=TaskStatus.pending,
                  due_at=old + timedelta(minutes=n)) for n in range(18)]
    db.add_all(tasks)
    db.commit()
    ids = {t.id for t in tasks}
    try:
        first = admin.get("/api/v1/dashboard/board/tasks?column=overdue&limit=15").json()
        second = admin.get(f"/api/v1/dashboard/board/tasks?column=overdue&limit=15&cursor={first['next_cursor']}").json()
        got = [item["id"] for page in (first, second) for item in page["items"] if item["id"] in ids]
        assert got == [t.id for t in tasks]
        assert len(got) == len(set(got))
        assert "counts" in first and "counts" not in second
        assert admin.get("/api/v1/dashboard/board/tasks?column=todo&cursor=" + first["next_cursor"]).status_code == 400
        assert admin.get("/api/v1/dashboard/board/tasks?column=overdue&limit=31").status_code == 422
    finally:
        db.execute(delete(Task).where(Task.id.in_(ids)))
        db.commit()
