"""Focused API checks for the slim dashboard board."""
from datetime import datetime, timedelta

import pytest
from sqlalchemy import delete, select

from app.models import (Announcement, AnnouncementRead, Assignment, Booth, Constituency,
                        DailyUpdate, Issue, IssueStatus, Message, Organisation, Role, Task, TaskEvent, TaskStatus, User)
from app.services.dashboard_board import due_label
from app.timeutil import organisation_today, utcnow
from tests.conftest import FIELD
from tests.test_stats_parity import statement_count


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
              for col in ("todo", "in_progress", "on_hold", "done")}
    db.add_all(tasks)
    db.commit()
    ids = {t.id for t in tasks}
    try:
        pages = {col: admin.get(f"/api/v1/dashboard/board/tasks?column={col}&limit=30").json()
                 for col in before}
        assert pages["todo"]["counts"]["todo"] == before["todo"] + 2
        assert pages["in_progress"]["counts"]["in_progress"] == before["in_progress"] + 1
        assert pages["on_hold"]["counts"]["on_hold"] == before["on_hold"] + 1
        assert pages["done"]["counts"]["done"] == before["done"] + 1
        for col, expected in (("todo", {tasks[0].id, tasks[3].id}), ("in_progress", {tasks[1].id}),
                              ("on_hold", {tasks[2].id}),
                              ("done", {tasks[4].id})):
            assert {item["id"] for item in pages[col]["items"] if item["id"] in ids} == expected
        assert next(item for item in pages["todo"]["items"] if item["id"] == tasks[3].id)["due_at"] is None
        assert next(item for item in pages["todo"]["items"] if item["id"] == tasks[0].id)["due_at"].endswith("Z")
        assert next(item for item in pages["todo"]["items"] if item["id"] == tasks[0].id)["is_overdue"] is True
        assert next(item for item in pages["on_hold"]["items"] if item["id"] == tasks[2].id)["is_overdue"] is False
        assert next(item for item in pages["done"]["items"] if item["id"] == tasks[4].id)["is_overdue"] is False
        assert field.get("/api/v1/dashboard/board/tasks?column=todo").status_code == 403
        assert leader.get("/api/v1/dashboard/board/tasks?column=todo").status_code == 200
    finally:
        db.execute(delete(Task).where(Task.id.in_(ids)))
        db.commit()


def test_task_board_keyset_cursor_and_limit(admin, db):
    booth = db.scalar(select(Booth).where(Booth.number == 14))
    old = datetime(2020, 1, 1, 0)
    tasks = [Task(booth_id=booth.id, title=f"Board page {n}", status=TaskStatus.pending,
                  due_at=old + timedelta(minutes=n // 2)) for n in range(18)]
    tasks += [Task(booth_id=booth.id, title=f"Board null {n}", status=TaskStatus.pending)
              for n in range(2)]
    db.add_all(tasks)
    db.commit()
    ids = {t.id for t in tasks}
    try:
        first = admin.get("/api/v1/dashboard/board/tasks?column=todo&limit=15").json()
        pages = [first]
        while pages[-1]["next_cursor"]:
            pages.append(admin.get(f"/api/v1/dashboard/board/tasks?column=todo&limit=15&cursor={pages[-1]['next_cursor']}").json())
        got = [item["id"] for page in pages for item in page["items"] if item["id"] in ids]
        assert got == [t.id for t in tasks]
        assert len(got) == len(set(got))
        assert "counts" in first and all("counts" not in page for page in pages[1:])
        assert admin.get("/api/v1/dashboard/board/tasks?column=on_hold&cursor=" + first["next_cursor"]).status_code == 400
        assert admin.get("/api/v1/dashboard/board/tasks?column=todo&limit=31").status_code == 422
    finally:
        db.execute(delete(Task).where(Task.id.in_(ids)))
        db.commit()


def test_combined_task_board_matches_column_pages(admin, leader, field, monkeypatch):
    fixed = datetime(2026, 11, 5, 12)
    monkeypatch.setattr("app.services.dashboard_board.utcnow", lambda: fixed)
    for client in (admin, leader):
        with statement_count() as separate_count:
            pages = {column: client.get(f"/api/v1/dashboard/board/tasks?column={column}&limit=15").json()
                     for column in ("todo", "in_progress", "on_hold", "done")}
        with statement_count() as combined_count:
            response = client.get("/api/v1/dashboard/board/tasks/all?limit=15")
        assert response.status_code == 200
        combined = response.json()
        assert combined["counts"] == pages["todo"]["counts"]
        assert combined["columns"] == {
            column: {"items": page["items"], "next_cursor": page["next_cursor"]}
            for column, page in pages.items()
        }
        assert combined_count[0] <= separate_count[0] - 3
    assert field.get("/api/v1/dashboard/board/tasks/all").status_code == 403
    assert admin.get("/api/v1/dashboard/board/tasks/all?limit=31").status_code == 422


def test_task_is_overdue_strict_boundary(admin, db, monkeypatch):
    fixed = datetime(2026, 11, 5, 12)
    monkeypatch.setattr("app.services.dashboard_board.utcnow", lambda: fixed)
    booth = db.scalar(select(Booth).where(Booth.number == 14))
    tasks = [Task(booth_id=booth.id, title=f"Boundary {name}", status=status, due_at=due)
             for name, status, due in (("past", TaskStatus.pending, fixed - timedelta(microseconds=1)),
                                       ("equal", TaskStatus.progress, fixed),
                                       ("hold", TaskStatus.on_hold, fixed - timedelta(days=1)),
                                       ("done", TaskStatus.done, fixed - timedelta(days=1)))]
    db.add_all(tasks)
    db.commit()
    try:
        for column, task, expected in (("todo", tasks[0], True), ("in_progress", tasks[1], False),
                                       ("on_hold", tasks[2], False), ("done", tasks[3], False)):
            page = admin.get(f"/api/v1/dashboard/board/tasks?column={column}&limit=30").json()
            assert next(item for item in page["items"] if item["id"] == task.id)["is_overdue"] is expected
    finally:
        db.execute(delete(Task).where(Task.id.in_(t.id for t in tasks)))
        db.commit()


def test_issue_board_columns_and_cursor(admin, field, db):
    booth = db.scalar(select(Booth).where(Booth.number == 14))
    base = utcnow()
    issues = [Issue(booth_id=booth.id, text=f"Board issue {n}", status=state,
                    created_at=base + timedelta(seconds=n))
              for n, state in enumerate((IssueStatus.open, IssueStatus.ack,
                                         IssueStatus.resolved, IssueStatus.dismissed))]
    db.add_all(issues)
    db.commit()
    ids = {issue.id for issue in issues}
    try:
        expected = {"new": {issues[0].id}, "acknowledged": {issues[1].id},
                    "resolved": {issues[2].id, issues[3].id}}
        for column, match in expected.items():
            page = admin.get(f"/api/v1/dashboard/board/issues?column={column}&limit=30").json()
            assert {item["id"] for item in page["items"] if item["id"] in ids} == match
            assert "counts" in page
        assert field.get("/api/v1/dashboard/board/issues?column=new").status_code == 403
        assert admin.get("/api/v1/dashboard/board/issues?column=new&cursor=bad").status_code == 400
    finally:
        db.execute(delete(Issue).where(Issue.id.in_(ids)))
        db.commit()


def test_announcement_board_read_receipts_and_zero_denominator(admin, db):
    booth = db.scalar(select(Booth).where(Booth.number == 14))
    workers = list(db.scalars(select(User).where(User.role == Role.field).limit(2)))
    announcements = [Announcement(title=f"Board announcement {n}", body="Message body", booths=[booth])
                     for n in range(2)]
    db.add_all(announcements)
    db.flush()
    db.add_all([AnnouncementRead(announcement_id=announcements[0].id, user_id=workers[0].id,
                                 read_at=utcnow()),
                AnnouncementRead(announcement_id=announcements[0].id, user_id=workers[1].id)])
    db.commit()
    ids = {ann.id for ann in announcements}
    try:
        page = admin.get("/api/v1/dashboard/board/announcements?limit=2").json()
        rows = {item["id"]: item for item in page["items"] if item["id"] in ids}
        assert rows[announcements[0].id]["read_pct"] == 50
        assert rows[announcements[0].id]["read_count"] == 1
        assert rows[announcements[1].id]["recipient_count"] == 0
        assert rows[announcements[1].id]["read_pct"] == 0
    finally:
        db.execute(delete(Announcement).where(Announcement.id.in_(ids)))
        db.commit()


def test_people_board_checkins_and_silence(admin, db):
    org = db.scalar(select(Organisation).where(Organisation.is_tenant.is_(False)))
    constituency = db.scalar(select(Constituency).where(Constituency.organisation_id == org.id))
    worker = User(name="Board Checkin Worker", phone=None, password_hash="unused", role=Role.field,
                  organisation_id=org.id)
    booth = Booth(number=99998, village="Board test", constituency_id=constituency.id)
    db.add_all([worker, booth])
    db.flush()
    db.add(Assignment(user_id=worker.id, booth_id=booth.id, is_contact=True))
    db.commit()
    today = organisation_today(org.timezone)
    try:
        page = admin.get("/api/v1/dashboard/board/people?limit=20").json()
        row = next(item for item in page["items"] if item["id"] == worker.id)
        assert row["is_lead"] and row["booths"] == [booth.number]
        assert row["silent_days"] is None and row["status"] == "silent"
        assert row["checkin_days"] == [False] * 7
        assert row["checkin_dates"] == [(today - timedelta(days=6 - day)).isoformat() for day in range(7)]
        update = DailyUpdate(booth_id=booth.id, user_id=worker.id, date=today - timedelta(days=1),
                             update_day=today - timedelta(days=1), summary="Checked in")
        db.add(update)
        db.commit()
        row = next(item for item in admin.get("/api/v1/dashboard/board/people?limit=20").json()["items"]
                   if item["id"] == worker.id)
        assert row["silent_days"] == 1 and row["status"] == "on_track"
        assert row["checkin_days"][-2:] == [True, False]
        update.date = today - timedelta(days=2)
        update.update_day = update.date
        db.commit()
        row = next(item for item in admin.get("/api/v1/dashboard/board/people?limit=20").json()["items"]
                   if item["id"] == worker.id)
        assert row["silent_days"] == 2 and row["status"] == "silent"
    finally:
        db.execute(delete(DailyUpdate).where(DailyUpdate.user_id == worker.id))
        db.execute(delete(Assignment).where(Assignment.user_id == worker.id))
        db.execute(delete(User).where(User.id == worker.id))
        db.execute(delete(Booth).where(Booth.id == booth.id))
        db.commit()


def test_board_endpoints_hide_foreign_organisation(admin, leader, db):
    foreign = Organisation(name="Board foreign tenant", is_tenant=True)
    db.add(foreign)
    db.flush()
    constituency = Constituency(organisation_id=foreign.id, name="Other constituency")
    db.add(constituency)
    db.flush()
    booth = Booth(constituency_id=constituency.id, number=99999, village="Other")
    person = User(name="Foreign board worker", organisation_id=foreign.id, role=Role.field,
                  password_hash="unused")
    db.add_all([booth, person])
    db.flush()
    db.add_all([Assignment(booth_id=booth.id, user_id=person.id),
                Task(booth_id=booth.id, title="Foreign board task", due_at=datetime(2020, 1, 1)),
                Issue(booth_id=booth.id, text="Foreign board issue"),
                Announcement(title="Foreign board announcement", body="Hidden", booths=[booth])])
    db.commit()
    try:
        for client in (admin, leader):
            assert all(item["title"] != "Foreign board task" for item in client.get(
                    "/api/v1/dashboard/board/tasks?column=todo&limit=30").json()["items"])
            assert all(item["text"] != "Foreign board issue" for item in client.get(
                "/api/v1/dashboard/board/issues?column=new&limit=30").json()["items"])
            assert all(item["title"] != "Foreign board announcement" for item in client.get(
                "/api/v1/dashboard/board/announcements?limit=30").json()["items"])
            assert all(item["id"] != person.id for item in client.get(
                "/api/v1/dashboard/board/people?limit=20").json()["items"])
    finally:
        db.execute(delete(Organisation).where(Organisation.id == foreign.id))
        db.commit()


def test_task_nudge_sends_once_per_hour_and_checks_permission(leader, field, db):
    booth = db.scalar(select(Booth).where(Booth.number == 14))
    worker = db.scalar(select(User).where(User.phone == FIELD))
    task = Task(booth_id=booth.id, assignee_id=worker.id, title="Board nudge target",
                due_at=utcnow() - timedelta(days=2))
    db.add(task)
    db.commit()
    path = f"/api/v1/dashboard/board/tasks/{task.id}/nudge"
    try:
        assert field.post_json(path).status_code == 403
        assert leader.post_json(path).status_code == 204
        message = db.scalar(select(Message).where(Message.body.contains("Board nudge target")))
        assert message and message.body.startswith("Reminder:")
        assert leader.post_json(path).status_code == 429
        assert db.scalar(select(TaskEvent).where(TaskEvent.task_id == task.id,
                                                 TaskEvent.kind == "nudged")) is not None
        assert leader.post_json("/api/v1/dashboard/board/tasks/999999999/nudge").status_code == 404
    finally:
        db.execute(delete(TaskEvent).where(TaskEvent.task_id == task.id))
        db.execute(delete(Task).where(Task.id == task.id))
        db.execute(delete(Message).where(Message.body.contains("Board nudge target")))
        db.commit()


def test_task_board_status_transitions_record_events_and_completion_time(admin, db):
    booth = db.scalar(select(Booth).where(Booth.number == 14))
    task = Task(booth_id=booth.id, title="Move board task", status=TaskStatus.pending)
    db.add(task)
    db.commit()
    path = f"/api/v1/tasks/{task.id}/status"
    try:
        for target, event_kind, completed in (("on_hold", "on_hold", False),
                                               ("pending", "resumed", False),
                                               ("done", "completed", True),
                                               ("on_hold", "on_hold", False),
                                               ("done", "completed", True),
                                               ("pending", "reopened", False)):
            assert admin.post_json(path, {"status": target}).status_code == 204
            db.refresh(task)
            assert task.status == TaskStatus(target)
            assert (task.completed_at is not None) is completed
            assert db.scalar(select(TaskEvent.kind).where(TaskEvent.task_id == task.id)
                             .order_by(TaskEvent.id.desc())) == event_kind
    finally:
        db.execute(delete(TaskEvent).where(TaskEvent.task_id == task.id))
        db.execute(delete(Task).where(Task.id == task.id))
        db.commit()


def test_issue_reopen_target_keeps_default_and_supports_new(admin, db):
    booth = db.scalar(select(Booth).where(Booth.number == 14))
    issue = Issue(booth_id=booth.id, text="Reopen board issue", status=IssueStatus.resolved,
                  acknowledged_at=utcnow(), resolved_at=utcnow())
    db.add(issue)
    db.commit()
    path = f"/api/v1/issues/{issue.id}/reopen"
    try:
        assert admin.post_json(path + "?target=invalid").status_code == 422
        db.refresh(issue)
        assert issue.status == IssueStatus.resolved
        assert admin.post_json(path).status_code == 204
        db.refresh(issue)
        assert issue.status == IssueStatus.ack
        issue.status = IssueStatus.resolved
        issue.resolved_at = utcnow()
        db.commit()
        assert admin.post_json(path + "?target=new").status_code == 204
        db.refresh(issue)
        assert issue.status == IssueStatus.open
        assert issue.acknowledged_at is None and issue.resolved_at is None
    finally:
        db.execute(delete(Issue).where(Issue.id == issue.id))
        db.commit()
