import io
import subprocess
from pathlib import Path

from sqlalchemy import select

from app.models import (Acknowledgement, Announcement, Assignment, AuditLog, Booth, DailyUpdate, Issue, IssueStatus,
                        Message, Task, TaskStatus, User)
from tests.conftest import FIELD, make_client


def booth(db, n):
    return db.scalar(select(Booth).where(Booth.number == n))


def test_assign_new_person_to_several_booths(leader, db):
    ids = [booth(db, n).id for n in (20, 23, 25)]
    r = leader.post_json("/api/v1/assign", {"new_name": "Test Person", "new_phone": "+91 99887 76655",
                                            "booth_ids": ids, "contact": "first"})
    assert r.status_code == 200
    person = db.scalar(select(User).where(User.phone == "9988776655"))
    assert sorted(person.booth_numbers) == [20, 23, 25]
    assert next(a for a in person.assignments if a.booth.number == 20).is_contact
    # the temporary password returned by the API works
    pw = r.json()["temp_password"]
    assert make_client().login("9988776655", pw).status_code == 200

    # editing replaces the set of booths
    leader.post_json("/api/v1/assign", {"person_id": person.id, "booth_ids": [ids[0]]})
    db.expire_all()
    assert person.booth_numbers == [20]


def test_task_lifecycle(leader, field, db):
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    b14 = booth(db, 14)
    r = leader.post_json("/api/v1/tasks", {"title": "Check list", "booth_id": b14.id, "assignee_id": harpreet.id,
                                           "priority": "high", "due_date": "2030-01-01", "due_time": "18:00"})
    assert r.status_code == 200
    task = db.scalar(select(Task).where(Task.title == "Check list"))
    assert task.assignee_id == harpreet.id and task.priority.value == "high"

    assert field.get(f"/api/v1/m/tasks/{task.id}").status_code == 200
    field.post_json(f"/api/v1/m/tasks/{task.id}/start")
    field.post_form(f"/api/v1/m/tasks/{task.id}/update", {"note": "4 of 9 done"},
                    files={"photo": ("p.jpg", io.BytesIO(b"\xff\xd8\xfffakejpeg"), "image/jpeg")})
    db.expire_all()
    assert task.status == TaskStatus.progress
    photo = next(e.attachment for e in task.events if e.attachment)
    assert leader.get(f"/media/{photo}").status_code == 200
    field.post_json(f"/api/v1/m/tasks/{task.id}/complete", {"note": ""})
    db.expire_all()
    assert task.status == TaskStatus.done and task.completed_at
    completed_event = next(event for event in task.events if event.kind == "completed")
    completed_audit = db.scalar(select(AuditLog).where(AuditLog.action == f"Task #{task.id} marked complete",
                                                      AuditLog.created_at == completed_event.created_at))
    assert completed_audit is not None and completed_event.created_at == task.completed_at


def test_task_cannot_go_to_person_outside_booth(leader, db):
    outsider = db.scalar(select(User).where(User.phone == "9800000002"))  # covers 11-13
    r = leader.post_json("/api/v1/tasks", {"title": "Bad", "booth_id": booth(db, 14).id,
                                           "assignee_id": outsider.id})
    assert r.status_code == 400
    assert db.scalar(select(Task).where(Task.title == "Bad")) is None


def test_field_cannot_touch_others_task(field, db):
    other = db.scalar(select(Task).join(User, Task.assignee_id == User.id).where(User.phone != FIELD).limit(1))
    assert field.get(f"/api/v1/m/tasks/{other.id}").status_code == 404
    assert field.post_json(f"/api/v1/m/tasks/{other.id}/complete", {"note": ""}).status_code == 404


def test_issue_workflow(leader, field, db):
    b15 = booth(db, 15)
    r = field.post_form("/api/v1/m/issues", {"booth_id": b15.id, "kind": "problem", "text": "Road blocked",
                                             "priority": "urgent"})
    assert r.status_code == 200
    issue = db.scalar(select(Issue).where(Issue.text == "Road blocked"))
    assert issue.status == IssueStatus.open

    leader.post_json(f"/api/v1/issues/{issue.id}/ack")
    db.expire_all()
    assert issue.status == IssueStatus.ack

    # closing without a note is refused
    assert leader.post_json(f"/api/v1/issues/{issue.id}/resolve", {"note": ""}).status_code == 400
    db.expire_all()
    assert issue.status == IssueStatus.ack

    leader.post_json(f"/api/v1/issues/{issue.id}/resolve", {"note": "Cleared by panchayat"})
    db.expire_all()
    assert issue.status == IssueStatus.resolved
    assert db.scalar(select(AuditLog).where(AuditLog.action.like(f"Issue #{issue.id} resolved%")))
    # reporter is told
    assert db.scalar(select(Message).where(Message.body.like(f"Issue #{issue.id} has been resolved%")))


def test_field_cannot_report_for_unassigned_booth(field, db):
    assert field.post_form("/api/v1/m/issues", {"booth_id": booth(db, 30).id, "text": "x"}).status_code == 404


def test_daily_update_cannot_be_overwritten(field, db):
    b14 = booth(db, 14)
    before = db.scalar(select(DailyUpdate).where(DailyUpdate.booth_id == b14.id)
                       .order_by(DailyUpdate.date.desc()))
    assert before is not None
    response = field.post_json("/api/v1/m/daily", {"booth_id": b14.id, "summary": "overwrite",
                                                     "households_visited": 9})
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "already_submitted_by_you"
    db.refresh(before)
    assert before.summary != "overwrite"


def test_offline_daily_duplicate_codes():
    """Run the existing TypeScript queue in a small Node sandbox, without a browser or server."""
    frontend = Path(__file__).resolve().parent.parent / "frontend"
    script = r"""
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const source = fs.readFileSync('src/features/field/offline/queue.ts', 'utf8');
const javascript = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText;
class ApiError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}
let outcome;
let calls = 0;
const api = { post: async () => { calls++; throw outcome; } };
const storage = new Map();
const localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
};
const window = { dispatchEvent: () => {} };
const navigator = { onLine: true };
const Event = class { constructor(type) { this.type = type; } };
const sandboxModule = { exports: {} };
new Function('require', 'module', 'exports', 'localStorage', 'window', 'navigator', 'Event', javascript)(
  () => ({ api, ApiError }), sandboxModule, sandboxModule.exports, localStorage, window, navigator, Event);
const queue = sandboxModule.exports;
const item = { id: 'one', label: 'Booth 14', path: '/m/daily',
  body: { json: { booth_id: 14, summary: 'Keep this note', households_visited: 2 } }, at: 1 };
(async () => {
  storage.set('boothops-queue:1', JSON.stringify([item]));
  outcome = new ApiError(409, 'Already saved', 'already_submitted_by_you');
  assert.equal(await queue.flush(1), 1);
  assert.deepEqual(queue.queued(1), []);
  assert.deepEqual(queue.rejected(1), []);

  storage.set('boothops-queue:2', JSON.stringify([item]));
  outcome = new ApiError(409, 'Another worker submitted', 'already_submitted_by_other');
  assert.equal(await queue.flush(2), 0);
  assert.deepEqual(queue.queued(2), []);
  assert.equal(queue.rejected(2)[0].body.json.summary, 'Keep this note');
  assert.equal(queue.rejected(2)[0].reason, 'Another worker submitted');
  assert.equal(await queue.flush(2), 0);
  assert.equal(calls, 2);
})().catch((error) => { console.error(error); process.exitCode = 1; });
"""
    result = subprocess.run(["node", "-e", script], cwd=frontend, capture_output=True, text=True, check=False)
    assert result.returncode == 0, result.stderr


def test_activity_list_legacy_rows_and_plain_text():
    """Render the shared row without a browser to check old and linked activity output."""
    frontend = Path(__file__).resolve().parent.parent / "frontend"
    script = r"""
const assert = require('node:assert/strict');
const fs = require('node:fs');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const ts = require('typescript');
const source = fs.readFileSync('src/components/shared/ActivityList.tsx', 'utf8');
const javascript = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true }
}).outputText;
const icons = new Proxy({}, { get: () => () => React.createElement('span') });
const link = ({ href, children, ...props }) => React.createElement('a', { href, ...props }, children);
const sandboxModule = { exports: {} };
new Function('require', 'module', 'exports', javascript)((name) => {
  if (name === 'next/link') return { __esModule: true, default: link };
  if (name === 'lucide-react') return icons;
  if (name === '@/components/ui/avatar') return {
    Avatar: ({ children }) => React.createElement('span', null, children),
    AvatarFallback: ({ children }) => React.createElement('span', null, children),
  };
  if (name === '@/lib/utils') return { cn: (...parts) => parts.filter(Boolean).join(' ') };
  return require(name);
}, sandboxModule, sandboxModule.exports);
const { ActivityList } = sandboxModule.exports;
const base = { id: 1, kind: 'update', action: 'Daily update submitted for Booth 26',
  actor: 'Worker', booth_id: 26, booth_number: 26, when: 'Today 10:00 AM' };
const oldHtml = renderToStaticMarkup(React.createElement(ActivityList, { items: [base] }));
assert.match(oldHtml, /Daily update submitted for Booth 26/);
assert.doesNotMatch(oldHtml, /households visited|Full update/);
const linked = { ...base, daily_update: { id: 3, households_visited: 4,
  summary: '<script>alert(1)</script>', tasks_completed_24h: null, has_problem: true } };
const linkedHtml = renderToStaticMarkup(React.createElement(ActivityList, { items: [linked] }));
assert.match(linkedHtml, /4 households visited/);
assert.match(linkedHtml, /Problem flagged: Yes/);
assert.doesNotMatch(linkedHtml, /tasks completed in the last 24h/);
assert.match(linkedHtml, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
assert.doesNotMatch(linkedHtml, /<script>/);
const staffHtml = renderToStaticMarkup(React.createElement(ActivityList, { items: [linked], staff: true }));
assert.match(staffHtml, /Booth 26/);
assert.match(staffHtml, /Worker/);
"""
    result = subprocess.run(["node", "-e", script], cwd=frontend, capture_output=True, text=True, check=False)
    assert result.returncode == 0, result.stderr


def test_messages_and_unread(leader, field, db):
    b14 = booth(db, 14)
    opened = leader.post_json(f"/api/v1/messages/booths/{b14.id}/open")
    assert opened.status_code == 200
    thread_id = opened.json()["thread_id"]
    assert leader.post_json(f"/api/v1/messages/threads/{thread_id}", {"body": "Hello Booth 14"}).status_code == 204
    field_thread = next(t for t in field.get("/api/v1/messages/threads").json() if t["id"] == thread_id)
    assert field_thread["last"].endswith("Hello Booth 14") and field_thread["unread"] > 0
    # booth 30 team should not see it
    other = make_client("9800000003")  # Jaswinder, booth 18
    assert "Hello Booth 14" not in other.get("/api/v1/messages/threads").text
    assert other.get(f"/api/v1/messages/threads/{thread_id}").status_code == 404


def test_announcement_ack(leader, field, db):
    leader.post_json("/api/v1/announcements", {"title": "Headcount due", "body": "Before Friday",
                                               "audience": "everyone", "priority": "high", "require_ack": True})
    ann = db.scalar(select(Announcement).where(Announcement.title == "Headcount due"))
    assert "Headcount due" in field.get("/api/v1/m/home").text
    field.post_json(f"/api/v1/m/announcements/{ann.id}/ack")
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    assert db.get(Acknowledgement, (ann.id, harpreet.id))
    assert "Headcount due" not in field.get("/api/v1/m/home").text


def test_booth_import_all_or_nothing(admin, db):
    const_id = booth(db, 14).constituency_id
    bad = "booth_number,village,polling_location,electors\n900,Newtown,School,100\n14,Dup,School,5\n"
    admin.post_form("/api/v1/admin/import/booths", {"constituency_id": const_id},
                    files={"file": ("b.csv", io.BytesIO(bad.encode()), "text/csv")})
    assert booth(db, 900) is None  # nothing created because row 3 conflicts
    good = "booth_number,village,polling_location,electors\n900,Newtown,School,100\n901,Oldtown,,50\n"
    admin.post_form("/api/v1/admin/import/booths", {"constituency_id": const_id},
                    files={"file": ("b.csv", io.BytesIO(good.encode()), "text/csv")})
    assert booth(db, 900) and booth(db, 901)


def test_people_import(admin, db):
    const_id = booth(db, 14).constituency_id
    data = 'name,phone,booth_numbers\nNew Worker,9876501234,"29,30"\n'
    r = admin.post_form("/api/v1/admin/import/people", {"constituency_id": const_id},
                        files={"file": ("p.csv", io.BytesIO(data.encode()), "text/csv")})
    assert r.status_code == 200 and r.json()["credentials"][0]["phone"] == "9876501234"
    u = db.scalar(select(User).where(User.phone == "9876501234"))
    assert u.booth_numbers == [29, 30]


def test_remove_assignment(leader, db):
    person = db.scalar(select(User).where(User.phone == "9800000011"))  # booth 34
    b = booth(db, 34)
    leader.post_json(f"/api/v1/people/{person.id}/booths/{b.id}/remove")
    assert db.scalar(select(Assignment).where(Assignment.user_id == person.id, Assignment.booth_id == b.id)) is None
