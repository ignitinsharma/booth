"""JSON auth API used by the Next.js frontend: CSRF token, login, logout, /me permissions."""
from datetime import datetime, timezone
from sqlalchemy import delete, func, select

from app.config import settings
from app.models import Booth, Task, User
from app.security import hash_password, verify_password
from tests.conftest import ADMIN, FIELD, FIELD2, LEADER, Client, app


def json_client():
    c = Client(app)
    c.csrf = c.get("/api/v1/csrf").json()["token"]
    return c


def api_login(c, phone, password="demo1234"):
    return c.post("/api/v1/auth/login", json={"phone": phone, "password": password},
                  headers={"X-CSRF-Token": c.csrf})


def test_login_returns_me_and_starts_session():
    c = json_client()
    r = api_login(c, "+91 " + LEADER)  # phone is normalised like the form login
    assert r.status_code == 200
    assert r.json()["role"] == "leader"
    me = c.get("/api/v1/me").json()
    assert me["phone"] == LEADER and len(me["booths"]) == 0


def test_login_requires_csrf():
    c = json_client()
    r = c.post("/api/v1/auth/login", json={"phone": LEADER, "password": "demo1234"})
    assert r.status_code == 403


def test_wrong_password_and_inactive_user(db):
    c = json_client()
    r = api_login(c, LEADER, "nope")
    assert r.status_code == 400 and r.json()["detail"] == "Email/phone or password is wrong."

    user = db.scalar(select(User).where(User.phone == FIELD2))
    user.is_active = False
    db.commit()
    try:
        assert api_login(c, FIELD2).status_code == 400
    finally:
        user.is_active = True
        db.commit()


def test_throttle():
    c = json_client()
    phone = "9555512345"  # unused number, own key: the throttle counter is shared across the test run
    for _ in range(5):
        assert api_login(c, phone, "bad").status_code == 400
    assert api_login(c, phone, "bad").status_code == 429


def test_logout_keeps_csrf_for_next_login():
    c = json_client()
    assert api_login(c, FIELD).status_code == 200
    assert c.post("/api/v1/auth/logout", headers={"X-CSRF-Token": c.csrf}).status_code == 204
    assert c.get("/api/v1/me").status_code == 401
    assert api_login(c, FIELD).status_code == 200


def test_permissions():
    def perms(phone):
        c = json_client()
        return set(api_login(c, phone).json()["permissions"])

    leader, admin, field = perms(LEADER), perms(ADMIN), perms(FIELD)
    assert "create_task" in leader and "manage_users" not in leader
    assert "manage_users" in admin
    assert "report_issue" in field and "create_task" not in field


def test_nav_counts(leader, field, db):
    from app.services.nav import nav_counts
    me = db.scalar(select(User).where(User.phone == LEADER))
    assert leader.get("/api/v1/nav-counts").json() == nav_counts(db, me)
    assert field.get("/api/v1/nav-counts").status_code == 403


def test_change_password(db):
    c = json_client()
    assert api_login(c, FIELD2).status_code == 200

    def change(current, new, confirm):
        return c.post("/api/v1/account/password", json={"current": current, "new": new, "confirm": confirm},
                      headers={"X-CSRF-Token": c.csrf})

    assert change("wrong", "newpass123", "newpass123").json()["detail"] == "Current password is wrong."
    assert change("demo1234", "short", "short").status_code == 400
    assert change("demo1234", "newpass123", "different1").json()["detail"] == "The two new passwords do not match."
    try:
        assert change("demo1234", "newpass123", "newpass123").status_code == 204
        assert c.get("/api/v1/me").status_code == 200  # still signed in
        assert api_login(json_client(), FIELD2).status_code == 400  # old password gone
        assert api_login(json_client(), FIELD2, "newpass123").status_code == 200
    finally:
        assert change("newpass123", "demo1234", "demo1234").status_code == 204  # restore the seed password


def test_dashboard(leader, field, db):
    from app.services import dashboard
    me = db.scalar(select(User).where(User.phone == LEADER))
    expected = dashboard.summary(db, me)
    d = leader.get("/api/v1/dashboard").json()
    assert d["booths"] == expected["booth_count"] == 24
    assert d["health"] == expected["counts"] and sum(d["health"].values()) == 24
    assert d["issues"] == expected["issues"]
    assert [a["number"] for a in d["attention"]] == [s.booth.number for s in expected["attention"]]
    assert len(d["feed"]) == len(expected["feed"]) and d["feed"][0]["when"]
    assert d["greeting"].startswith("Good")
    assert field.get("/api/v1/dashboard").status_code == 403


def test_dashboard_reason_rules():
    from app.services.stats import BoothStats, attention_reasons
    from app.timeutil import timedelta, utcnow

    now = utcnow()
    staff = User(name="Assigned", is_active=True)

    def booth_stats(*, assigned=True, serious=0, overdue=0, age_days=0, updates=1):
        stat = BoothStats(booth=Booth(number=999, village="Test"))
        stat.people = [staff] if assigned else []
        stat.serious_issues = serious
        stat.overdue = overdue
        stat.last_activity = now - timedelta(days=age_days) if age_days is not None else None
        stat.update_days = updates
        return stat

    cases = [
        (booth_stats(assigned=False, age_days=None, updates=0), ("no_assignment",)),
        (booth_stats(serious=1), ("serious_issues",)),
        (booth_stats(overdue=1), ("overdue_tasks",)),
        (booth_stats(age_days=3), ("inactive_3_days",)),
        (booth_stats(updates=0), ("no_updates_7_days",)),
    ]
    for stat, expected in cases:
        assert attention_reasons(stat, now) == expected
    assert attention_reasons(booth_stats(serious=1, overdue=2, age_days=4, updates=0), now) == (
        "serious_issues", "overdue_tasks", "inactive_3_days", "no_updates_7_days")
    assert attention_reasons(booth_stats(assigned=False, serious=1, overdue=2, age_days=4, updates=0), now) == (
        "no_assignment",)


def test_dashboard_reasons_match_scoped_booths(leader, admin, db):
    from app.models import Constituency

    baseline = leader.get("/api/v1/dashboard").json()
    leader_user = db.scalar(select(User).where(User.phone == LEADER))
    outside_constituency = Constituency(organisation_id=leader_user.organisation_id, name="Dashboard scope check")
    outside_booth = Booth(constituency=outside_constituency, number=999, village="Outside leader scope")
    db.add(outside_booth)
    db.commit()
    try:
        dashboard = leader.get("/api/v1/dashboard").json()
        booths = leader.get("/api/v1/booths").json()
        visible_ids = {booth["id"] for booth in booths}
        assert outside_booth.id not in visible_ids
        assert dashboard["booths"] == len(booths)
        assert dashboard["reason_groups"] == baseline["reason_groups"]
        assert dashboard["critical_leading_cause"] == baseline["critical_leading_cause"]
        assert dashboard["uncovered"] == next(group["count"] for group in dashboard["reason_groups"]
                                               if group["reason"] == "no_assignment")
        reason_filters = {
            "no_assignment": "NoAssignment", "serious_issues": "SeriousIssues",
            "overdue_tasks": "OverdueTasks", "inactive_3_days": "Inactive3Days",
            "no_updates_7_days": "NoUpdates7Days",
        }
        for group in dashboard["reason_groups"]:
            matches = [booth for booth in booths if group["reason"] in booth["attention_reasons"]]
            assert group["count"] == len(matches)
            assert {booth["id"] for booth in group["booths"]} <= visible_ids
            page = leader.get("/api/v1/booths/page", params={"filter": reason_filters[group["reason"]]}).json()
            assert page["filtered_total"] == group["count"]
            assert all(group["reason"] in booth["attention_reasons"] for booth in page["items"])
        assert admin.get("/api/v1/dashboard").json()["booths"] == len(booths) + 1
    finally:
        db.rollback()
        db.delete(outside_booth)
        db.delete(outside_constituency)
        db.commit()


def test_critical_leading_cause_uses_weighted_score_deficits(monkeypatch, db):
    from app.services import dashboard, scope, stats

    user = db.scalar(select(User).where(User.phone == LEADER))
    scoped = stats.compute(db, scope.booths(db, user))
    first, second = list(scoped.values())[:2]
    first.status = second.status = "critical"
    first.components = {"activity": 90, "tasks": 100, "issues": 100, "coverage": 0, "updates": 100}
    second.components = {"activity": 0, "tasks": 100, "issues": 100, "coverage": 100, "updates": 100}
    for other in list(scoped.values())[2:]:
        other.status = "good"
    monkeypatch.setattr(stats, "compute", lambda _db, _booths: scoped)
    result = dashboard.summary(db, user)["critical_leading_cause"]
    assert result == {"component": "activity", "affected": 2, "total": 2}


def test_search(leader, field, db):
    from app.models import Issue

    def search(q, client=leader):
        r = client.get("/api/v1/search", params={"q": q})
        assert r.status_code == 200
        return r.json()

    assert [b["number"] for b in search("14")["booths"]] == [14]
    for q in ("14", "Booth 14", "booth14"):
        page = leader.get("/api/v1/booths/page", params={"q": q}).json()
        assert [b["number"] for b in page["items"]] == [14]
    village = db.scalar(select(Booth).where(Booth.number == 14)).village
    assert 14 in [b["number"] for b in search(village)["booths"]]
    assert [p["phone"] for p in search(FIELD)["people"]] == [FIELD]
    assert search(FIELD)["people"][0]["booths"] == "Booths 14 & 15"
    assert search("98000000000000")["booths"] == []  # too big for an INTEGER column: no number comparison
    issue = db.scalar(select(Issue).limit(1))
    assert issue.id in [i["id"] for i in search(f"#{issue.id}")["issues"]]
    assert search("   ") == {"q": "", "booths": [], "people": [], "tasks": [], "issues": []}
    assert field.get("/api/v1/search", params={"q": "14"}).status_code == 403


def test_search_ranking_and_formats(admin, leader, db):
    from app.models import Booth, Constituency

    const = db.scalar(select(Constituency).where(Constituency.name == "Ludhiana"))
    b = Booth(constituency=const, number=77, village="14 Mile Road", polling_location="Community Hall")
    db.add(b)
    db.commit()
    try:
        # an exact booth number outranks a village that merely contains "14"
        assert [x["number"] for x in admin.get("/api/v1/search", params={"q": "14"}).json()["booths"]][0] == 14
        # polling location is searchable
        numbers = [x["number"] for x in admin.get("/api/v1/search", params={"q": "community hall"}).json()["booths"]]
        assert numbers == [77]
        # phone digits survive spacing and punctuation
        people = leader.get("/api/v1/search", params={"q": "98000-00000"}).json()["people"]
        assert people and people[0]["phone"] == FIELD
        # words in any order still match a person
        people = leader.get("/api/v1/search", params={"q": "  SINGH   harpreet "}).json()["people"]
        assert any(p["phone"] == FIELD for p in people)
    finally:
        db.delete(b)
        db.commit()


def test_search_people_roles_and_spacing(admin, leader, db):
    person = db.scalar(select(User).where(User.phone == FIELD2))
    original_name = person.name
    person.name = "Nitin 2"
    db.commit()
    try:
        for q in ("Nitin 2", "nitin2"):
            result = admin.get("/api/v1/search", params={"q": q}).json()
            assert any(p["id"] == person.id and p["role"] == "field" for p in result["people"])
            assert result["booths"] == []

        result = admin.get("/api/v1/search", params={"q": "Simran Gill"}).json()
        assert any(p["role"] == "leader" for p in result["people"])
        assert leader.get("/api/v1/search", params={"q": "Simran Gill"}).json()["people"] == []

        result = admin.get("/api/v1/search", params={"q": "Ravi Sharma"}).json()
        assert result["people"][0]["role"] == "admin"
        assert result["people"][0]["phone"] == ""
    finally:
        person.name = original_name
        db.commit()


def test_search_tasks_and_scope(admin, leader, db):
    from app.models import Booth, Constituency, Task, User

    me = db.scalar(select(User).where(User.phone == LEADER))
    inside = db.scalar(select(Booth).where(Booth.number == 14))
    outside = Booth(constituency=db.scalar(select(Constituency).where(Constituency.name == "Jagraon")),
                    number=99, village="Far away")
    db.add(outside)
    db.flush()
    t_in = Task(booth=inside, title="Verify voter list", created_by=me)
    t_out = Task(booth=outside, title="Secret plan memo", created_by=me)
    db.add_all([t_in, t_out])
    db.commit()
    try:
        found = leader.get("/api/v1/search", params={"q": "voter list"}).json()["tasks"]
        assert [t["id"] for t in found] == [t_in.id]
        assert found[0]["booth_number"] == 14 and found[0]["status"]
        # a task outside the leader's constituency must not be discoverable
        assert leader.get("/api/v1/search", params={"q": "secret plan"}).json()["tasks"] == []
        assert [t["id"] for t in admin.get("/api/v1/search", params={"q": "secret plan"}).json()["tasks"]] == [t_out.id]
        # the task number is an identifier
        assert t_in.id in [t["id"] for t in leader.get("/api/v1/search", params={"q": str(t_in.id)}).json()["tasks"]]
    finally:
        db.delete(t_in)
        db.delete(t_out)
        db.delete(outside)
        db.commit()


def test_booth_detail(leader, field, db):
    from app.services import stats
    b14 = db.scalar(select(Booth).where(Booth.number == 14))
    d = leader.get(f"/api/v1/booths/{b14.id}").json()
    s = stats.compute(db, [b14])[b14.id]
    assert d["number"] == 14 and d["score"] == s.score and d["status"] == s.status
    assert [p["key"] for p in d["score_parts"]] == list(s.components)
    assert sum(p["weight"] for p in d["score_parts"]) == 100
    assert {p["phone"] for p in d["people"]} == {p.phone for p in b14.people}
    assert len(d["tasks"]) == len([t for t in db.scalars(select(Task).where(Task.booth_id == b14.id))])
    assert all(i["status"] for i in d["issues"])
    assert leader.get("/api/v1/booths/999999").status_code == 404
    assert field.get(f"/api/v1/booths/{b14.id}").status_code == 403


def test_people(leader, field, db):
    from app.services import people
    me = db.scalar(select(User).where(User.phone == LEADER))
    expected = people.listing(db, me)
    rows = leader.get("/api/v1/people").json()
    assert [r["id"] for r in rows] == [p.id for p in expected["people"]]
    harpreet = next(r for r in rows if r["phone"] == FIELD)
    assert harpreet["booths"] == [14, 15] and harpreet["booths_label"] == "Booths 14 & 15"
    assert (harpreet["tasks_done"], harpreet["tasks_total"]) == expected["task_counts"].get(harpreet["id"], (0, 0))
    assert field.get("/api/v1/people").status_code == 403


def test_person_detail_and_actions(leader, field, db):
    from app.models import Assignment
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    d = leader.get(f"/api/v1/people/{harpreet.id}").json()
    assert [b["number"] for b in d["booths"]] == [14, 15] and all(b["visible"] for b in d["booths"])
    assert d["tasks_done"] == sum(1 for t in d["tasks"] if t["status"] == "done")
    assert leader.get("/api/v1/people/999999").status_code == 404
    assert field.get(f"/api/v1/people/{harpreet.id}").status_code == 403

    csrf = leader.get("/api/v1/csrf").json()["token"]
    post = lambda url: leader.post(url, headers={"X-CSRF-Token": csrf})  # noqa: E731
    b15 = db.scalar(select(Booth).where(Booth.number == 15))
    contact_before = {a.user_id for a in b15.assignments if a.is_contact}

    try:
        assert post(f"/api/v1/people/{harpreet.id}/booths/{b15.id}/contact").status_code == 204
        db.expire_all()
        assert {a.user_id for a in b15.assignments if a.is_contact} == {harpreet.id}

        assert post(f"/api/v1/people/{harpreet.id}/booths/{b15.id}/remove").status_code == 204
        db.expire_all()
        assert harpreet.booth_numbers == [14]

        assert post(f"/api/v1/people/{harpreet.id}/active").status_code == 204
        db.expire_all()
        assert harpreet.is_active is False
        assert post(f"/api/v1/people/{harpreet.id}/active").status_code == 204
        db.expire_all()
        assert harpreet.is_active is True

        pw = post(f"/api/v1/people/{harpreet.id}/reset-password").json()["password"]
        db.expire_all()
        assert pw and verify_password(pw, harpreet.password_hash)
    finally:  # always put the seed data back: later tests log in as this person
        db.expire_all()
        b15 = db.get(Booth, b15.id)
        for a in b15.assignments:
            a.is_contact = a.user_id in contact_before
        if 15 not in harpreet.booth_numbers:
            db.add(Assignment(user_id=harpreet.id, booth_id=b15.id, is_contact=harpreet.id in contact_before))
        harpreet.is_active = True
        harpreet.password_hash = hash_password("demo1234")
        db.commit()

    assert field.post(f"/api/v1/people/{harpreet.id}/active", headers={"X-CSRF-Token": csrf}).status_code == 403


def test_assign_api(leader, field, db):
    csrf = leader.get("/api/v1/csrf").json()["token"]
    post = lambda body: leader.post("/api/v1/assign", json=body, headers={"X-CSRF-Token": csrf})  # noqa: E731

    o = leader.get("/api/v1/assign/options").json()
    by_number = {b["number"]: b["id"] for b in o["booths"]}
    assert len(o["booths"]) == 24 and any(not b["covered"] for b in o["booths"])
    assert field.get("/api/v1/assign/options").status_code == 403

    # validation
    assert post({"new_name": "", "new_phone": "9123412345"}).json()["detail"].startswith("Enter a name")
    assert post({"new_name": "X", "new_phone": "123"}).status_code == 400
    assert "already exists" in post({"new_name": "Dup", "new_phone": FIELD}).json()["detail"]

    # new person: booths, contact = first, temporary password works
    r = post({"new_name": "Api Person", "new_phone": "+91 91111 22222",
              "booth_ids": [by_number[20], by_number[23]], "contact": "first"}).json()
    assert r["booths"] == [20, 23] and r["temp_password"]
    person = db.get(User, r["person_id"])
    assert person.phone == "9111122222" and sorted(person.booth_numbers) == [20, 23]
    assert next(a for a in person.assignments if a.booth.number == 20).is_contact
    assert api_login(json_client(), "9111122222", r["temp_password"]).status_code == 200

    # edit: replaces the set of booths, no password returned
    r = post({"person_id": person.id, "booth_ids": [by_number[23]]}).json()
    db.expire_all()
    assert r["booths"] == [23] and r["temp_password"] is None and person.booth_numbers == [23]

    db.delete(person)  # cleanup; assignments go with it (cascade)
    db.commit()


def test_create_task_api(leader, field, db):
    from app.models import AuditLog, Issue, IssueStatus
    csrf = leader.get("/api/v1/csrf").json()["token"]
    post = lambda body: leader.post("/api/v1/tasks", json=body, headers={"X-CSRF-Token": csrf})  # noqa: E731
    b14 = db.scalar(select(Booth).where(Booth.number == 14))
    harpreet = db.scalar(select(User).where(User.phone == FIELD))

    o = leader.get("/api/v1/tasks/new-options", params={"booth": b14.id}).json()
    assert o["prefill"]["booth_id"] == b14.id and o["today"]
    assert {p["id"] for p in next(b for b in o["booths"] if b["id"] == b14.id)["people"]} >= {harpreet.id}
    assert field.get("/api/v1/tasks/new-options").status_code == 403

    # validation
    assert post({"title": " ", "booth_id": b14.id}).json()["detail"] == "Give the task a title"
    assert post({"title": "x", "booth_id": b14.id, "due_date": "2030-13-40"}).json()["detail"].startswith("Due date")
    outsider = db.scalar(select(User).where(User.phone == "9800000005"))
    assert post({"title": "x", "booth_id": b14.id, "assignee_id": outsider.id}).status_code == 400

    # issue follow-up: links the issue and acknowledges it if open
    issue = db.scalar(select(Issue).where(Issue.booth_id == b14.id, Issue.status == IssueStatus.open))
    r = post({"title": "API task", "booth_id": b14.id, "assignee_id": harpreet.id, "priority": "high",
              "due_date": "2030-01-01", "due_time": "09:30", "instructions": "Do it",
              "issue_id": issue.id if issue else None})
    assert r.status_code == 200
    task = db.get(Task, r.json()["id"])
    assert task.assignee_id == harpreet.id and task.priority.value == "high" and task.events[0].kind == "created"
    assert db.scalar(select(AuditLog).where(AuditLog.action.like(f"Task #{task.id} %")))
    if issue:
        db.expire_all()
        assert issue.follow_up_task_id == task.id and issue.status == IssueStatus.ack


def test_task_detail_and_actions(leader, field, db):
    from app.models import AuditLog
    csrf = leader.get("/api/v1/csrf").json()["token"]
    post = lambda url, body: leader.post(url, json=body, headers={"X-CSRF-Token": csrf})  # noqa: E731
    b14 = db.scalar(select(Booth).where(Booth.number == 14))
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    gurpreet = next(p for p in b14.people if p.id != harpreet.id)
    tid = post("/api/v1/tasks", {"title": "Detail test", "booth_id": b14.id, "assignee_id": harpreet.id}).json()["id"]

    d = leader.get(f"/api/v1/tasks/{tid}").json()
    assert d["booth_number"] == 14 and d["assignee"] == harpreet.name and d["state"] == "pending"
    assert [e["kind"] for e in d["events"]] == ["created"]
    assert {p["id"] for p in d["people"]} >= {harpreet.id, gurpreet.id}
    assert leader.get("/api/v1/tasks/999999").status_code == 404
    assert field.get(f"/api/v1/tasks/{tid}").status_code == 403

    assert post(f"/api/v1/tasks/{tid}/status", {"status": "done"}).status_code == 204
    assert post(f"/api/v1/tasks/{tid}/status", {"status": "pending"}).status_code == 204
    assert post(f"/api/v1/tasks/{tid}/status", {"status": "nope"}).status_code == 400
    assert post(f"/api/v1/tasks/{tid}/extend", {"hours": 48}).status_code == 204
    assert post(f"/api/v1/tasks/{tid}/reassign", {"assignee_id": gurpreet.id}).status_code == 204
    outsider = db.scalar(select(User).where(User.phone == "9800000005"))
    assert post(f"/api/v1/tasks/{tid}/reassign", {"assignee_id": outsider.id}).status_code == 400
    assert post(f"/api/v1/tasks/{tid}/note", {"note": "  checked  "}).status_code == 204
    assert post(f"/api/v1/tasks/{tid}/note", {"note": "   "}).status_code == 204  # blank notes are ignored

    d = leader.get(f"/api/v1/tasks/{tid}").json()
    assert [e["kind"] for e in d["events"]] == ["created", "completed", "reopened", "extended", "reassigned", "note"]
    assert d["assignee_id"] == gurpreet.id and d["events"][-1]["note"] == "checked"
    assert db.scalar(select(AuditLog).where(AuditLog.action == f"Task #{tid} reassigned to {gurpreet.name}"))


def test_issues_api_and_ack(leader, field, db):
    from app.models import Issue, IssueStatus
    issues = leader.get("/api/v1/issues").json()
    assert issues and all("booth_id" in i and i["when"] for i in issues)
    rank = {"urgent": 0, "high": 1, "normal": 2}
    assert [rank[i["priority"]] for i in issues] == sorted(rank[i["priority"]] for i in issues)

    csrf = leader.get("/api/v1/csrf").json()["token"]
    issue = db.scalar(select(Issue).where(Issue.status == IssueStatus.open))
    assert leader.post(f"/api/v1/issues/{issue.id}/ack", headers={"X-CSRF-Token": csrf}).status_code == 204
    db.expire_all()
    assert issue.status == IssueStatus.ack and issue.acknowledged_at
    before = issue.acknowledged_at
    leader.post(f"/api/v1/issues/{issue.id}/ack", headers={"X-CSRF-Token": csrf})  # already acknowledged: no change
    db.expire_all()
    assert issue.acknowledged_at == before
    assert leader.post("/api/v1/issues/999999/ack", headers={"X-CSRF-Token": csrf}).status_code == 404
    assert field.post(f"/api/v1/issues/{issue.id}/ack", headers={"X-CSRF-Token": csrf}).status_code == 403


def test_issue_detail_and_actions(leader, field, db):
    from app.models import Issue, IssueStatus, Message
    csrf = leader.get("/api/v1/csrf").json()["token"]
    post = lambda url, body=None: leader.post(url, json=body or {}, headers={"X-CSRF-Token": csrf})  # noqa: E731
    issue = db.scalar(select(Issue).where(Issue.status.in_([IssueStatus.open, IssueStatus.ack])).order_by(Issue.id))

    d = leader.get(f"/api/v1/issues/{issue.id}").json()
    assert d["booth_number"] == issue.booth.number and d["text"] == issue.text and d["closed_by"] is None
    assert leader.get("/api/v1/issues/999999").status_code == 404
    assert field.get(f"/api/v1/issues/{issue.id}").status_code == 403

    messages_before = db.scalar(select(func.count()).select_from(Message))
    r = post(f"/api/v1/issues/{issue.id}/ask", {"question": "Which lane exactly?"})
    assert r.status_code == 200 and r.json()["thread_id"]

    assert post(f"/api/v1/issues/{issue.id}/resolve", {"note": "  "}).json()["detail"] == \
        "A note is required to close an issue"
    assert post(f"/api/v1/issues/{issue.id}/resolve", {"note": "Fixed by the panchayat"}).status_code == 204
    db.expire_all()
    assert issue.status == IssueStatus.resolved and issue.resolution_note == "Fixed by the panchayat"
    d = leader.get(f"/api/v1/issues/{issue.id}").json()
    assert d["closed_by"] and d["closed"] and d["resolution_note"] == "Fixed by the panchayat"
    assert db.scalar(select(func.count()).select_from(Message)) == messages_before + 2  # question + resolution

    assert post(f"/api/v1/issues/{issue.id}/reopen").status_code == 204
    db.expire_all()
    assert issue.status == IssueStatus.ack and issue.resolved_at is None
    assert post(f"/api/v1/issues/{issue.id}/dismiss", {"note": "Duplicate"}).status_code == 204
    db.expire_all()
    assert issue.status == IssueStatus.dismissed
    post(f"/api/v1/issues/{issue.id}/reopen")  # leave it open for later tests
    assert field.post(f"/api/v1/issues/{issue.id}/reopen", headers={"X-CSRF-Token": csrf}).status_code == 403


def test_messages_api(leader, field, db):
    from app.models import Message, Thread
    from app.services import messaging
    csrf = leader.get("/api/v1/csrf").json()["token"]
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    simran = db.scalar(select(User).where(User.phone == LEADER))
    # Harpreet writes to Simran, so Simran has something unread
    thread = messaging.direct_thread(db, harpreet, simran)
    messaging.post(db, thread, harpreet, "Reached the booth")
    db.commit()

    threads = leader.get("/api/v1/messages/threads").json()
    mine = next(t for t in threads if t["id"] == thread.id)
    assert mine["kind"] == "direct" and mine["unread"] >= 1 and mine["last"].startswith("Harpreet:")
    assert mine["direct_person_id"] == harpreet.id
    assert all(t["direct_person_id"] is None for t in threads if t["kind"] != "direct")

    d = leader.get(f"/api/v1/messages/threads/{thread.id}").json()  # opening marks it read
    assert d["messages"][-1]["body"] == "Reached the booth" and not d["messages"][-1]["mine"]
    assert d["timezone"] == settings.timezone
    assert d["messages"][-1]["sender_id"] == harpreet.id
    assert datetime.fromisoformat(d["messages"][-1]["created_at"]).tzinfo == timezone.utc
    assert d["messages"][-1]["created_at"].endswith("Z")
    assert next(t for t in leader.get("/api/v1/messages/threads").json() if t["id"] == thread.id)["unread"] == 0

    post = lambda body: leader.post(f"/api/v1/messages/threads/{thread.id}", json={"body": body},  # noqa: E731
                                    headers={"X-CSRF-Token": csrf})
    count = db.scalar(select(func.count()).select_from(Message).where(Message.thread_id == thread.id))
    assert post("Thanks!").status_code == 204
    assert post("   ").status_code == 204  # blank replies are ignored
    assert db.scalar(select(func.count()).select_from(Message).where(Message.thread_id == thread.id)) == count + 1
    last = leader.get(f"/api/v1/messages/threads/{thread.id}").json()["messages"][-1]
    assert last["body"] == "Thanks!" and last["mine"]
    assert last["sender_id"] == simran.id
    assert datetime.fromisoformat(last["created_at"]).tzinfo == timezone.utc

    other = Thread(kind=messaging.ThreadKind.direct)  # a conversation Simran is not part of
    db.add(other)
    db.commit()
    assert leader.get(f"/api/v1/messages/threads/{other.id}").status_code == 404
    assert field.get(f"/api/v1/messages/threads/{other.id}").status_code == 404


def test_message_open_and_reply_api(leader, field, db):
    from app.models import Message

    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    b14 = db.scalar(select(Booth).where(Booth.number == 14))
    assert harpreet.id in {p["id"] for p in leader.get("/api/v1/messages/directory").json()["people"]}
    assert leader.get("/api/v1/messages/new-options").status_code == 404
    assert leader.post_json("/api/v1/messages", {"to": "everyone", "body": "Retired"}).status_code == 404
    assert leader.post_json("/api/v1/messages/direct", {"person_id": 999999}).status_code == 404
    assert leader.post_json("/api/v1/messages/booths/999999/open").status_code == 404

    before = db.scalar(select(func.count()).select_from(Message))
    direct_id = leader.post_json("/api/v1/messages/direct", {"person_id": harpreet.id}).json()["thread_id"]
    booth_id = leader.post_json(f"/api/v1/messages/booths/{b14.id}/open").json()["thread_id"]
    assert db.scalar(select(func.count()).select_from(Message)) == before  # opening sends nothing
    assert leader.post_json(f"/api/v1/messages/threads/{direct_id}", {"body": "Hello Harpreet"}).status_code == 204
    assert leader.post_json(f"/api/v1/messages/threads/{booth_id}", {"body": "Booth note"}).status_code == 204
    assert leader.post_json(f"/api/v1/messages/threads/{booth_id}", {"body": "   "}).status_code == 204
    assert db.scalar(select(func.count()).select_from(Message)) == before + 2
    assert any(t["id"] == direct_id and t["last"].endswith("Hello Harpreet")
               for t in field.get("/api/v1/messages/threads").json())


def test_announcements_api(leader, field, db):
    from app.models import Acknowledgement, Message
    csrf = leader.get("/api/v1/csrf").json()["token"]
    post = lambda url, body=None: leader.post(url, json=body or {}, headers={"X-CSRF-Token": csrf})  # noqa: E731
    b14, b15 = (db.scalar(select(Booth).where(Booth.number == n)) for n in (14, 15))
    harpreet = db.scalar(select(User).where(User.phone == FIELD))

    assert post("/api/v1/announcements", {"title": "", "body": "x"}).json()["detail"].startswith("Add a title")
    assert post("/api/v1/announcements", {"title": "x", "body": "y", "audience": "selected"}).status_code == 400

    new_id = post("/api/v1/announcements", {"title": "Headcount Saturday", "body": "Send it in", "audience": "selected",
                                            "booth_ids": [b14.id, b15.id], "priority": "urgent"}).json()["id"]
    listed = lambda aid: next(x for x in leader.get("/api/v1/announcements").json() if x["id"] == aid)  # noqa: E731
    a = listed(new_id)
    assert a["audience"] == "Booths 14 & 15" and a["priority"] == "urgent" and a["require_ack"]
    assert a["acknowledged"] == 0 and a["recipients"] == len({p.id for b in (b14, b15) for p in b.people})
    c = listed(post("/api/v1/announcements", {"title": "Contacts", "body": "Only you", "audience": "contacts",
                                              "require_ack": False}).json()["id"])
    assert c["audience"] == "24 booths · contacts only" and not c["require_ack"]
    assert [x["id"] for x in leader.get("/api/v1/announcements").json()[:2]] == [c["id"], a["id"]]

    db.add(Acknowledgement(announcement_id=a["id"], user_id=harpreet.id))
    db.commit()
    assert listed(a["id"])["acknowledged"] == 1
    before = db.scalar(select(func.count()).select_from(Message))
    r = post(f"/api/v1/announcements/{a['id']}/remind").json()
    assert r["reminded"] == a["recipients"] - 1  # everyone except Harpreet
    assert db.scalar(select(func.count()).select_from(Message)) == before + r["reminded"]

    assert post("/api/v1/announcements/999999/remind").status_code == 404
    assert field.get("/api/v1/announcements").status_code == 403
    field_csrf = field.get("/api/v1/csrf").json()["token"]
    field_post = lambda body: field.post("/api/v1/announcements", json=body,
                                         headers={"X-CSRF-Token": field_csrf})  # noqa: E731
    own = field_post({"title": "From the booth", "body": "Progress", "audience": "selected",
                      "booth_ids": [b14.id]})
    assert own.status_code == 200, own.text
    own_id = own.json()["id"]
    assert own_id in [x["id"] for x in field.get("/api/v1/m/announcements?status=read").json()]
    assert own_id not in [x["id"] for x in field.get("/api/v1/m/announcements?status=new").json()]
    outside = db.scalar(select(Booth).where(Booth.number == 20))
    assert field_post({"title": "Outside scope", "body": "No", "audience": "selected",
                       "booth_ids": [outside.id]}).status_code == 404
    assert field.post(f"/api/v1/announcements/{own_id}/remind",
                      headers={"X-CSRF-Token": field_csrf}).status_code == 403


def test_reports_api(leader, admin, field, db):
    from app.models import AuditLog
    r = leader.get("/api/v1/reports?range=30d").json()
    assert r["range"] == "30d" and r["label"] == "Last 30 days"
    assert r["summary"]["booths"] == len(r["booths"]) == 24  # demo leader's booths only
    assert r["summary"]["people"] == len(r["people"])
    assert r["summary"]["done"] == sum(b["done"] for b in r["booths"])
    assert r["summary"]["uncovered"] == sum(1 for b in r["booths"] if b["people"] == 0)
    scores = [b["score"] for b in r["booths"]]
    assert scores == sorted(scores)
    assert {b["status"] for b in r["booths"]} <= {"good", "attention", "critical"}
    assert [p["name"] for p in r["people"]] == sorted(p["name"] for p in r["people"])
    assert leader.get("/api/v1/reports?range=bogus").json()["range"] == "7d"
    assert admin.get("/api/v1/reports").json()["summary"]["booths"] >= 24
    assert field.get("/api/v1/reports").status_code == 403

    before = db.scalar(select(func.count()).select_from(AuditLog))
    res = leader.get("/api/v1/reports/booths.csv?range=today")
    assert res.status_code == 200 and res.headers["content-type"].startswith("text/csv")
    assert 'filename="booths-today-' in res.headers["content-disposition"]
    assert res.text.startswith("﻿Constituency,Booth,Village") and len(res.text.strip().splitlines()) == 25
    res = leader.get("/api/v1/reports/people.csv")
    assert res.text.startswith("﻿Name,Phone,Booths") and 'filename="people-7d-' in res.headers["content-disposition"]
    assert db.scalar(select(func.count()).select_from(AuditLog)) == before + 2
    assert field.get("/api/v1/reports/booths.csv").status_code == 403


def test_paged_booths_and_reports_keep_full_totals_and_exports(leader, field, db):
    import csv
    import io
    from app.models import Role

    leader_user = db.scalar(select(User).where(User.phone == LEADER))
    existing = db.scalar(select(Booth).where(Booth.number == 14))
    booths = [Booth(constituency_id=existing.constituency_id, number=1000 + i, village=f"Page village {i}")
              for i in range(219)]
    people = [User(name="Page Person", organisation_id=leader_user.organisation_id,
                   password_hash="unused", role=Role.field) for _ in range(45)]
    db.add_all([*booths, *people])
    db.commit()
    booth_ids = [b.id for b in booths]
    person_ids = [p.id for p in people]
    try:
        expected_booths = leader.get("/api/v1/booths").json()
        page = leader.get("/api/v1/booths/page").json()
        first = page
        items = list(page["items"])
        while page["next_cursor"]:
            page = leader.get(f'/api/v1/booths/page?after={page["next_cursor"]}').json()
            items.extend(page["items"])
        assert len(first["items"]) == 40 and page["next_cursor"] is None
        assert first["total"] == first["filtered_total"] == len(expected_booths) == len(items) == 243
        assert [b["id"] for b in items] == [b["id"] for b in sorted(expected_booths, key=lambda b: (b["number"], b["id"]))]
        filtered = leader.get("/api/v1/booths/page?filter=Uncovered&q=Page%20village").json()
        assert filtered["filtered_total"] == filtered["counts"]["Uncovered"] == 219
        assert filtered["counts"]["All"] == 219
        reason_page = leader.get("/api/v1/booths/page?filter=NoAssignment&q=Page%20village").json()
        reason_items = list(reason_page["items"])
        assert reason_page["filtered_total"] == 219
        while reason_page["next_cursor"]:
            reason_page = leader.get("/api/v1/booths/page", params={
                "filter": "NoAssignment", "q": "Page village", "after": reason_page["next_cursor"],
            }).json()
            reason_items.extend(reason_page["items"])
        assert len(reason_items) == len({booth["id"] for booth in reason_items}) == 219
        assert all("no_assignment" in booth["attention_reasons"] for booth in reason_items)
        assert leader.get("/api/v1/booths/page?after=bad").status_code == 400

        for rng in ("today", "7d", "30d"):
            legacy = leader.get(f"/api/v1/reports?range={rng}").json()
            overview = leader.get(f"/api/v1/reports/overview?range={rng}").json()
            assert overview["range"] == rng and overview["summary"] == legacy["summary"]
            page = leader.get(f"/api/v1/reports/booths/page?range={rng}").json()
            report_booths = page["items"]
            while page["next_cursor"]:
                page = leader.get(f'/api/v1/reports/booths/page?range={rng}&after={page["next_cursor"]}').json()
                report_booths.extend(page["items"])
            assert len(report_booths) == overview["summary"]["booths"]
            assert len({b["id"] for b in report_booths}) == len(report_booths)
            assert [(b["score"], b["id"]) for b in report_booths] == sorted(
                (b["score"], b["id"]) for b in legacy["booths"])

            page = leader.get(f"/api/v1/reports/people/page?range={rng}").json()
            report_people = page["items"]
            while page["next_cursor"]:
                page = leader.get(f'/api/v1/reports/people/page?range={rng}&after={page["next_cursor"]}').json()
                report_people.extend(page["items"])
            assert len(report_people) == overview["summary"]["people"]
            assert [(p["name"], p["id"]) for p in report_people] == sorted(
                (p["name"], p["id"]) for p in legacy["people"])

            for kind, expected in (("booths", len(report_booths)), ("people", len(report_people))):
                res = leader.get(f"/api/v1/reports/{kind}.csv?range={rng}")
                assert len(list(csv.reader(io.StringIO(res.text)))) == expected + 1

        assert field.get("/api/v1/reports/overview").status_code == 403
        assert field.get("/api/v1/reports/booths/page").status_code == 403
        assert field.get("/api/v1/reports/people/page").status_code == 403
        assert leader.get("/api/v1/reports/booths/page?after=bad").status_code == 400
        assert leader.get("/api/v1/reports/people/page?after=bad").status_code == 400
    finally:
        db.execute(delete(Booth).where(Booth.id.in_(booth_ids)))
        db.execute(delete(User).where(User.id.in_(person_ids)))
        db.commit()


def test_admin_constituencies_api(admin, leader, db):
    from app.models import AuditLog, Constituency
    csrf = admin.get("/api/v1/csrf").json()["token"]
    post = lambda url, body: admin.post(url, json=body, headers={"X-CSRF-Token": csrf})  # noqa: E731
    audits = lambda: db.scalar(select(func.count()).select_from(AuditLog))  # noqa: E731
    before = audits()
    new_id = post("/api/v1/admin/constituencies", {"name": "Amritsar North"}).json()["id"]
    added = next(c for c in admin.get("/api/v1/admin/users").json()["constituencies"] if c["id"] == new_id)
    assert added == {"id": new_id, "name": "Amritsar North"}
    assert post("/api/v1/admin/constituencies", {"name": "Amritsar North"}).status_code == 400
    assert post("/api/v1/admin/constituencies", {"name": ""}).status_code == 400
    assert audits() == before + 1

    lc = leader.get("/api/v1/csrf").json()["token"]
    assert leader.post("/api/v1/admin/constituencies", json={"name": "X"}, headers={"X-CSRF-Token": lc}).status_code == 403
    db.delete(db.get(Constituency, new_id))
    db.commit()


def test_admin_users_api(admin, leader, field, db):
    from app.models import Constituency
    csrf = admin.get("/api/v1/csrf").json()["token"]
    post = lambda url, body=None: admin.post(url, json=body or {}, headers={"X-CSRF-Token": csrf})  # noqa: E731
    o = admin.get("/api/v1/admin/users").json()
    assert set(o["counts"]) == {"admin", "leader", "field"}
    assert sum(o["counts"].values()) == len(o["users"])
    simran = next(u for u in o["users"] if u["phone"] == LEADER)
    assert simran["role"] == "leader" and simran["constituency_ids"]
    assert next(u for u in o["users"] if u["phone"] == FIELD)["booths"] == [14, 15]
    ludhiana = db.scalar(select(Constituency).where(Constituency.name == "Ludhiana"))

    bad = [{"name": "", "phone": "9876500001", "role": "field"}, {"name": "A", "phone": "123", "role": "field"},
           {"name": "A", "phone": "9876500001", "role": "boss"}]
    for body in bad:
        assert post("/api/v1/admin/users", body).json()["detail"] == "Name, a 10-digit phone and a role are required"
    assert post("/api/v1/admin/users", {"name": "Dup", "phone": LEADER, "role": "field"}).json()["detail"] \
        == f"Phone {LEADER} is already registered"

    new = post("/api/v1/admin/users", {"name": " New Leader ", "phone": "+91 98765 00001", "role": "leader",
                                       "constituency_ids": [ludhiana.id]}).json()
    assert new["name"] == "New Leader" and new["phone"] == "9876500001" and len(new["password"]) >= 8
    c = json_client()
    assert api_login(c, "9876500001", new["password"]).json()["role"] == "leader"
    row = lambda uid: next(u for u in admin.get("/api/v1/admin/users").json()["users"] if u["id"] == uid)  # noqa: E731
    assert row(new["id"])["constituency_ids"] == [ludhiana.id]

    assert post(f"/api/v1/admin/users/{new['id']}/constituencies", {"constituency_ids": []}).status_code == 204
    assert row(new["id"])["constituency_ids"] == []
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    assert post(f"/api/v1/admin/users/{harpreet.id}/constituencies", {"constituency_ids": [ludhiana.id]}).json()[
        "detail"] == "Only leaders have constituencies"

    assert post(f"/api/v1/admin/users/{new['id']}/active").status_code == 204
    assert row(new["id"])["is_active"] is False
    assert post(f"/api/v1/admin/users/{new['id']}/active").status_code == 204
    assert row(new["id"])["is_active"] is True
    me = admin.get("/api/v1/me").json()["id"]
    assert post(f"/api/v1/admin/users/{me}/active").json()["detail"] == "You cannot deactivate yourself"

    pw = post(f"/api/v1/admin/users/{new['id']}/reset-password").json()["password"]
    assert pw != new["password"] and api_login(json_client(), "9876500001", pw).status_code == 200
    assert post("/api/v1/admin/users/999999/active").status_code == 404

    for cl in (leader, field):
        assert cl.get("/api/v1/admin/users").status_code == 403
    lc = leader.get("/api/v1/csrf").json()["token"]
    assert leader.post("/api/v1/admin/users", json={"name": "X", "phone": "9876500002", "role": "admin"},
                       headers={"X-CSRF-Token": lc}).status_code == 403
    db.delete(db.get(User, new["id"]))
    db.commit()


def test_admin_import_api(admin, leader, db):
    from app.models import Assignment, AuditLog, Constituency
    csrf = admin.get("/api/v1/csrf").json()["token"]
    const = Constituency(organisation_id=1, name="Import Test")
    db.add(const)
    db.commit()

    def upload(kind, text, **form):
        return admin.post(f"/api/v1/admin/import/{kind}", headers={"X-CSRF-Token": csrf},
                          data={"constituency_id": str(form.pop("cid", const.id)), **form},
                          files={"file": (f"{kind}.csv", text.encode(), "text/csv")})

    head = "booth_number,village,polling_location,electors\n"
    bad = upload("booths", head + "901,Alpha,School,100\nx,Beta,,10\n902,,,5\n901,Gamma,,1\n").json()
    assert bad["created"] == 0 and bad["read"] == 4
    assert [(e["line"], e["message"]) for e in bad["errors"]] == [
        (3, "booth_number is missing or not a number"), (4, "Booth 902: village is empty"),
        (5, "Booth 901 appears more than once in the file")]
    assert not db.scalars(select(Booth).where(Booth.constituency_id == const.id)).all()

    ok = upload("booths", "﻿" + head + "901,Alpha,School,100\n902,Beta,,50\n").json()
    assert (ok["created"], ok["updated"], ok["errors"]) == (2, 0, [])
    dup = upload("booths", head + "901,Alpha New,,120\n").json()
    assert dup["errors"][0]["message"].startswith("Booth 901 already exists")
    upd = upload("booths", head + "901,Alpha New,,120\n", update_existing="true").json()
    assert upd["updated"] == 1
    db.expire_all()
    assert db.scalar(select(Booth).where(Booth.constituency_id == const.id, Booth.number == 901)).village == "Alpha New"

    people = "name,phone,booth_numbers\n"
    assert upload("people", people + f"Simran,{LEADER},901\n").json()["errors"][0]["message"] \
        == f"{LEADER} belongs to a leader account"
    assert "do not exist in Import Test" in upload("people", people + "Ann,9876511111,999\n").json()["errors"][0]["message"]
    r = upload("people", people + 'New Worker,98765 11111,"901,902"\n' + f"Harpreet,{FIELD},902\n").json()
    assert (r["created"], r["updated"], r["errors"]) == (1, 1, [])
    assert r["credentials"][0]["name"] == "New Worker" and r["credentials"][0]["phone"] == "9876511111"
    assert api_login(json_client(), "9876511111", r["credentials"][0]["password"]).status_code == 200
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    db.expire_all()
    assert 902 in harpreet.booth_numbers

    assert upload("booths", head, cid=999999).status_code == 404
    big = upload("booths", "x" * (5 * 1024 * 1024 + 10))
    assert big.status_code == 400 and big.json()["detail"] == "File is larger than 5 MB"
    lc = leader.get("/api/v1/csrf").json()["token"]
    assert leader.post("/api/v1/admin/import/booths", headers={"X-CSRF-Token": lc}, data={"constituency_id": str(const.id)},
                       files={"file": ("b.csv", b"x", "text/csv")}).status_code == 403

    # tidy up so other tests see the demo data unchanged
    booth_ids = [b.id for b in db.scalars(select(Booth).where(Booth.constituency_id == const.id))]
    for a in db.scalars(select(Assignment).where(Assignment.booth_id.in_(booth_ids))):
        db.delete(a)
    db.delete(db.scalar(select(User).where(User.phone == "9876511111")))
    for b in db.scalars(select(Booth).where(Booth.id.in_(booth_ids))):
        db.delete(b)
    db.delete(const)
    db.commit()
    assert db.scalar(select(func.count()).select_from(AuditLog).where(AuditLog.action.like("%Import Test%"))) == 2


def test_admin_import_xlsx_and_header_aliases(admin, db):
    import io
    import zipfile

    from app.models import Assignment, Constituency

    csrf = admin.get("/api/v1/csrf").json()["token"]
    const = Constituency(organisation_id=1, name="Excel Import Test")
    db.add(const)
    db.commit()

    def upload(data, name, mime):
        return admin.post("/api/v1/admin/import/booths", headers={"X-CSRF-Token": csrf},
                          data={"constituency_id": str(const.id)}, files={"file": (name, data, mime)})

    def xlsx(sheet_rows):
        def cell(ref, value):
            return f'<c r="{ref}" t="inlineStr"><is><t>{value}</t></is></c>'

        body = "".join(f'<row r="{i}">' + "".join(cell(f"{chr(65 + j)}{i}", v)
                                                   for j, v in enumerate(row) if v) + "</row>"
                       for i, row in enumerate(sheet_rows, 1))
        xml = ('<?xml version="1.0" encoding="UTF-8"?>'
               '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
               f"<sheetData>{body}</sheetData></worksheet>")
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            z.writestr("xl/worksheets/sheet1.xml", xml)
        return buf.getvalue()

    # the real-world header: No / Booth NAME / blank village / Population
    header = ["No", "Booth NAME", "", "sarpanch name, number", "Population"]
    data = [["1", "1 - BHANGAL", "BHANGAL", "", "1015"], ["2", "2 - MAHINDPUR", "MAHINDPUR", "", "887"]]
    r = upload(xlsx([header, *data]), "booths.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").json()
    assert (r["read"], r["created"], r["errors"]) == (2, 2, [])
    db.expire_all()
    b1 = db.scalar(select(Booth).where(Booth.constituency_id == const.id, Booth.number == 1))
    assert (b1.village, b1.electors) == ("BHANGAL", 1015)

    csv_text = ('No,Booth NAME,,"sarpanch name, number",Population\n'
                "3,3 - KHERA KALMOT,KHERA KALMOT,,636\n")
    r = upload(csv_text.encode(), "booths.csv", "text/csv").json()
    assert (r["created"], r["errors"]) == (1, [])
    db.expire_all()
    assert db.scalar(select(Booth).where(Booth.constituency_id == const.id, Booth.number == 3)).electors == 636

    count = len(db.scalars(select(Booth).where(Booth.constituency_id == const.id)).all())
    bad = upload(b"a,b\n1,2\n", "bad.csv", "text/csv").json()
    assert bad["read"] == 1 and [(e["line"], e["message"][:24]) for e in bad["errors"]] == \
        [(1, "No booth number column. ")]
    assert len(db.scalars(select(Booth).where(Booth.constituency_id == const.id)).all()) == count

    assert upload(b"%PDF-1.4", "booths.pdf", "application/pdf").json()["detail"] == \
        "Unsupported file type. Upload a .csv or .xlsx file."
    assert upload(b"\xd0\xcf\x11\xe0", "booths.xls", "application/vnd.ms-excel").json()["detail"].startswith(
        "Old .xls files are not supported")

    booth_ids = [b.id for b in db.scalars(select(Booth).where(Booth.constituency_id == const.id))]
    for a in db.scalars(select(Assignment).where(Assignment.booth_id.in_(booth_ids))):
        db.delete(a)
    for b in db.scalars(select(Booth).where(Booth.id.in_(booth_ids))):
        db.delete(b)
    db.delete(const)
    db.commit()


def test_field_home_api(field, leader, db):
    b14, b15, b20 = (db.scalar(select(Booth).where(Booth.number == n)) for n in (14, 15, 20))
    h = field.get(f"/api/v1/m/home?booth={b14.id}").json()
    assert h["first_name"] == "Harpreet" and h["covers"] == "Booths 14 & 15"
    assert [b["number"] for b in h["booths"]] == [14, 15] and h["booth"]["number"] == 14
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    mine = db.scalar(select(func.count()).select_from(Task).where(
        Task.booth_id == b14.id, Task.assignee_id == harpreet.id, Task.status != "done"))
    assert h["pending"] == mine and h["streak"] >= 0 and isinstance(h["updated_today"], bool)

    assert field.get(f"/api/v1/m/home?booth={b15.id}").json()["booth"]["number"] == 15
    assert field.get("/api/v1/m/home").json()["booth"]["number"] == 15        # kept in the session
    assert field.get(f"/api/v1/m/home?booth={b20.id}").json()["booth"]["number"] == 15  # not theirs: ignored
    field.get(f"/api/v1/m/home?booth={b14.id}")

    csrf = leader.get("/api/v1/csrf").json()["token"]
    ann_id = leader.post("/api/v1/announcements", json={"title": "Field home test", "body": "Read me", "audience": "selected",
                                                        "booth_ids": [b14.id]}, headers={"X-CSRF-Token": csrf}).json()["id"]
    h = field.get("/api/v1/m/home").json()
    a = next(x for x in h["announcements"] if x["id"] == ann_id)
    assert a["require_ack"] and a["priority"] == "high" and a["when"].startswith("Today")
    fc = field.get("/api/v1/csrf").json()["token"]
    assert field.post(f"/api/v1/m/announcements/{ann_id}/ack", headers={"X-CSRF-Token": fc}).status_code == 204
    assert field.post(f"/api/v1/m/announcements/{ann_id}/ack", headers={"X-CSRF-Token": fc}).status_code == 204
    assert all(x["id"] != ann_id for x in field.get("/api/v1/m/home").json()["announcements"])
    assert field.get("/api/v1/m/badges").json()["unread"] >= 0
    for url in ("/api/v1/m/home", "/api/v1/m/badges"):
        assert leader.get(url).status_code == 403


def test_field_home_dashboard_api(field, leader, db):
    from app.timeutil import utcnow
    b14, b15 = (db.scalar(select(Booth).where(Booth.number == n)) for n in (14, 15))
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    lc = leader.get("/api/v1/csrf").json()["token"]
    ids = [leader.post("/api/v1/tasks", json={"title": f"Dash {b.number}", "booth_id": b.id, "assignee_id": harpreet.id},
                       headers={"X-CSRF-Token": lc}).json()["id"] for b in (b14, b15)]

    h = field.get("/api/v1/m/home").json()
    t = h["totals"]
    assert set(t) == {"open_tasks", "overdue", "open_issues", "booths", "streak"}
    assert t["booths"] == 2 and t["streak"] == h["streak"] and isinstance(t["open_issues"], int)
    open_now = db.scalar(select(func.count()).select_from(Task).where(
        Task.assignee_id == harpreet.id, Task.status != "done"))
    assert t["open_tasks"] == open_now and t["open_tasks"] >= 2
    overdue_now = db.scalar(select(func.count()).select_from(Task).where(
        Task.assignee_id == harpreet.id, Task.status != "done", Task.due_at.is_not(None), Task.due_at < utcnow()))
    assert t["overdue"] == overdue_now <= t["open_tasks"]

    rows = h["booth_rows"]
    assert [r["number"] for r in rows] == [14, 15]                       # ordered by booth number
    assert all({"id", "number", "village", "pending", "done", "total", "open_issues"} <= set(r) for r in rows)
    assert all(r["done"] + r["pending"] == r["total"] for r in rows)     # progress bar adds up

    week = h["week"]
    assert len(week) == 7 and [w["date"] for w in week] == sorted(w["date"] for w in week)  # oldest first
    assert all(len(w["label"]) == 3 for w in week)
    assert all(set(w) == {"date", "label", "count", "tasks"} and w["count"] >= len(w["tasks"]) for w in week)

    issues = h["recent_issues"]
    assert len(issues) <= 3
    assert all(set(i) == {"id", "text", "booth", "status", "mine", "age"} for i in issues)
    assert all(i["status"] in {"open", "ack"} and i["booth"] in {14, 15} for i in issues)
    assert all(isinstance(i["mine"], bool) and i["age"] for i in issues)

    nxt = h["next_tasks"]
    assert 1 <= len(nxt) <= 3
    mine = {x.id for x in db.scalars(select(Task).where(Task.assignee_id == harpreet.id, Task.status != "done"))}
    assert {x["id"] for x in nxt} <= mine                               # only my open tasks
    assert all(x["state"] != "done" for x in nxt)
    assert {x["booth_id"] for x in nxt} <= {b14.id, b15.id}             # only my booths
    due = [(x["due_at"] is None, x["due_at"] or "") for x in nxt]
    assert due == sorted(due)                                           # overdue/soonest first, no due date last

    fc = field.get("/api/v1/csrf").json()["token"]
    done = field.post(f"/api/v1/m/tasks/{ids[0]}/complete", json={"note": ""}, headers={"X-CSRF-Token": fc})
    assert done.status_code == 204
    after = field.get("/api/v1/m/home").json()
    today = after["week"][-1]
    assert today["date"] == week[-1]["date"] and today["count"] >= 1  # today ticks up
    assert ids[0] in {x["id"] for x in today["tasks"]}                 # and carries the day's tasks
    assert all(set(x) == {"id", "title", "booth"} and x["booth"] in {14, 15} for x in today["tasks"])
    assert after["totals"]["open_tasks"] == t["open_tasks"] - 1
    assert ids[0] not in {x["id"] for x in after["next_tasks"]}         # completed task leaves "Up next"


def test_field_tasks_api(field, leader, db):
    b14, b15, b20 = (db.scalar(select(Booth).where(Booth.number == n)) for n in (14, 15, 20))
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    r = field.get(f"/api/v1/m/tasks?booth={b14.id}").json()
    assert r["booth"]["number"] == 14 and [b["number"] for b in r["booths"]] == [14, 15]
    expected = {t.id for t in db.scalars(select(Task).where(Task.booth_id == b14.id, Task.assignee_id == harpreet.id))}
    assert {t["id"] for t in r["tasks"]} == expected
    states = [t["state"] for t in r["tasks"]]
    assert states == sorted(states, key=lambda s: s == "done")  # completed last
    assert all(t["booth"] == 14 and t["assignee"] == "Harpreet Singh" for t in r["tasks"])

    r15 = field.get(f"/api/v1/m/tasks?booth={b15.id}").json()
    assert r15["booth"]["number"] == 15 and all(t["booth"] == 15 for t in r15["tasks"])
    assert field.get(f"/api/v1/m/tasks?booth={b20.id}").json()["booth"]["number"] == 15  # not theirs: ignored
    field.get(f"/api/v1/m/tasks?booth={b14.id}")
    assert leader.get("/api/v1/m/tasks").status_code == 403


def test_field_task_board_api(field, leader, db):
    """The tasks page: one section per booth I cover, each task bucketed and ordered by urgency, with counts."""
    from app.timeutil import local_today, timedelta
    b14, b15 = (db.scalar(select(Booth).where(Booth.number == n)) for n in (14, 15))
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    lc = leader.get("/api/v1/csrf").json()["token"]
    today = local_today()

    def make(title, booth, due):
        return leader.post("/api/v1/tasks", json={"title": title, "booth_id": booth.id, "assignee_id": harpreet.id,
                                                  "due_date": due, "due_time": "09:00"},
                           headers={"X-CSRF-Token": lc}).json()["id"]

    past = make("Board past", b14, (today - timedelta(days=2)).isoformat())
    later = make("Board later", b14, (today + timedelta(days=3)).isoformat())
    finished = make("Board finished", b15, "")
    fc = field.get("/api/v1/csrf").json()["token"]
    field.post(f"/api/v1/m/tasks/{finished}/complete", json={"note": ""}, headers={"X-CSRF-Token": fc})
    assert leader.get("/api/v1/m/task-board").status_code == 403

    board = field.get("/api/v1/m/task-board").json()
    assert set(board) == {"server_now", "counts", "booths"} and set(board["counts"]) == {"overdue", "today", "completed"}
    assert {b["number"] for b in board["booths"]} == {a.booth.number for a in harpreet.assignments}
    assert board["counts"]["overdue"] == sum(b["overdue"] for b in board["booths"])
    assert board["counts"]["completed"] == sum(b["completed"] for b in board["booths"])
    assert board["counts"]["today"] == sum(1 for b in board["booths"] for t in b["tasks"] if t["bucket"] == "today")

    rank = {name: i for i, name in enumerate(("overdue", "today", "upcoming", "completed"))}
    for b in board["booths"]:
        ids = [t["id"] for t in b["tasks"]]
        assert len(ids) == len(set(ids)) and all(t["booth"] == b["number"] for t in b["tasks"])
        assert b["active"] + b["completed"] == len(ids)  # the section header adds up
        assert b["overdue"] == sum(1 for t in b["tasks"] if t["bucket"] == "overdue")
        assert [rank[t["bucket"]] for t in b["tasks"]] == sorted(rank[t["bucket"]] for t in b["tasks"])

    t14 = next(b for b in board["booths"] if b["number"] == 14)["tasks"]
    order = [t["id"] for t in t14]
    assert order.index(past) < order.index(later)  # overdue before a task due later
    assert next(t for t in t14 if t["id"] == past)["bucket"] == "overdue"
    assert next(t for t in t14 if t["id"] == later)["bucket"] == "upcoming"

    t15 = next(b for b in board["booths"] if b["number"] == 15)["tasks"]
    at = [t["id"] for t in t15].index(finished)
    assert t15[at]["bucket"] == "completed"
    assert at >= sum(1 for t in t15 if t["bucket"] != "completed")  # completed tasks sit at the end


def test_field_task_board_empty_booth_rows_last(field, db):
    """A booth I cover with nothing to do still gets a section, and quiet booths sort below busy ones."""
    from app.models import Assignment
    from app.services import field as field_service
    from app.timeutil import timedelta, utcnow
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    b14, quiet = (db.scalar(select(Booth).where(Booth.number == n)) for n in (14, 22))
    db.add(Task(title="Overdue at 14", booth_id=b14.id, assignee_id=harpreet.id, due_at=utcnow() - timedelta(days=1)))
    db.add(Assignment(user_id=harpreet.id, booth_id=quiet.id))
    db.flush()
    db.expire_all()
    try:
        rows = {b["number"]: b for b in field_service.task_board(db, harpreet)["booths"]}
        assert {14, 15, 22} <= set(rows)  # the quiet booth is here too
        assert rows[22]["tasks"] == [] and rows[22]["active"] == rows[22]["completed"] == 0
        assert rows[14]["overdue"] and rows[14]["tasks"][0]["overdue"]  # overdue work first
        assert list(rows)[-1] == 22  # nothing to do: last
    finally:
        db.rollback()  # the extra assignment and task are only for this test


def test_field_home_week_keep_and_recent_issues(field, db):
    """The Home week chart keeps a handful per day, and the issues panel shows only mine, newest first."""
    from app.models import Assignment, Issue, IssueStatus
    from app.services import field as field_service
    from app.timeutil import utcnow
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    b14, far = (db.scalar(select(Booth).where(Booth.number == n)) for n in (14, 22))
    db.add(Assignment(user_id=harpreet.id, booth_id=far.id))
    for i in range(8):  # today's completions: more than the chart keeps
        db.add(Task(title=f"Kept {i}", booth_id=b14.id, assignee_id=harpreet.id, status="done", completed_at=utcnow()))
    for i in range(4):  # one older, four open at my booth, one resolved, one at the far booth
        db.add(Issue(booth_id=b14.id, text=f"Issue {i}", reported_by_id=harpreet.id if i % 2 == 0 else None,
                     status=IssueStatus.open))
    db.add(Issue(booth_id=far.id, text="Far away", status=IssueStatus.open))
    db.add(Issue(booth_id=b14.id, text="Already resolved", status=IssueStatus.resolved))
    db.flush()
    db.expire_all()
    try:
        today = field_service.week_activity(db, harpreet)[-1]
        assert today["count"] >= 8 and len(today["tasks"]) == 5  # count is the total, the list is capped
        assert all(set(t) == {"id", "title", "booth"} and t["booth"] == 14 for t in today["tasks"])

        issues = field_service.recent_issues(db, harpreet, limit=3)
        assert len(issues) == 3
        assert [i.created_at for i in issues] == sorted((i.created_at for i in issues), reverse=True)
        assert all(i.status in (IssueStatus.open, IssueStatus.ack) and "resolved" not in i.text for i in issues)
        assert all(i.booth_id in {b14.id, far.id} for i in issues)  # only booths I cover
    finally:
        db.rollback()


def test_field_task_actions_api(field, leader, db):
    from app.models import TaskEvent
    b14 = db.scalar(select(Booth).where(Booth.number == 14))
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    lc = leader.get("/api/v1/csrf").json()["token"]
    tid = leader.post("/api/v1/tasks", json={"title": "Field detail test", "booth_id": b14.id, "assignee_id": harpreet.id,
                                             "priority": "high", "instructions": "Line one\nLine two"},
                      headers={"X-CSRF-Token": lc}).json()["id"]
    fc = field.get("/api/v1/csrf").json()["token"]
    post = lambda url, **kw: field.post(url, headers={"X-CSRF-Token": fc}, **kw)  # noqa: E731

    d = field.get(f"/api/v1/m/tasks/{tid}").json()
    assert d["title"] == "Field detail test" and d["state"] == "pending" and d["people"] == []
    assert d["instructions"] == "Line one\nLine two" and d["booth_number"] == 14

    assert post(f"/api/v1/m/tasks/{tid}/update", data={"note": "  "}).json()["detail"] == "Add a note or a photo"
    bad = post(f"/api/v1/m/tasks/{tid}/update", data={"note": "x"}, files={"photo": ("a.exe", b"MZ", "application/octet-stream")})
    assert bad.status_code == 400 and "not allowed" in bad.json()["detail"]
    ok = post(f"/api/v1/m/tasks/{tid}/update", data={"note": "4 of 9 done"},
              files={"photo": ("p.png", b"\x89PNG\r\n\x1a\nfake", "image/png")})
    assert ok.status_code == 204
    d = field.get(f"/api/v1/m/tasks/{tid}").json()
    assert d["state"] == "progress"  # an update starts a pending task
    upd = d["events"][-1]
    assert upd["kind"] == "progress" and upd["note"] == "4 of 9 done" and upd["photo"].startswith("/media/")
    assert field.get(upd["photo"]).status_code == 200 and leader.get(upd["photo"]).status_code == 200
    other = json_client()
    api_login(other, FIELD2)
    assert other.get(upd["photo"]).status_code == 404  # not their booth

    assert post(f"/api/v1/m/tasks/{tid}/start").status_code == 204  # already started: no change
    assert post(f"/api/v1/m/tasks/{tid}/complete", json={"note": "All done"}).status_code == 204
    d = field.get(f"/api/v1/m/tasks/{tid}").json()
    assert d["state"] == "done" and d["events"][-1]["kind"] == "completed"
    assert leader.get(f"/api/v1/tasks/{tid}").json()["events"][-2]["photo"] == upd["photo"]

    assert other.get(f"/api/v1/m/tasks/{tid}").status_code == 404
    assert leader.get(f"/api/v1/m/tasks/{tid}").status_code == 403
    for e in db.scalars(select(TaskEvent).where(TaskEvent.task_id == tid)):
        db.delete(e)
    db.delete(db.get(Task, tid))
    db.commit()


def test_field_report_api(field, leader, db):
    from app.models import Issue
    b14, b15, b20 = (db.scalar(select(Booth).where(Booth.number == n)) for n in (14, 15, 20))
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    fc = field.get("/api/v1/csrf").json()["token"]
    post = lambda data, files=None: field.post("/api/v1/m/issues", data=data, files=files,  # noqa: E731
                                               headers={"X-CSRF-Token": fc})

    field.get(f"/api/v1/m/home?booth={b15.id}")
    o = field.get("/api/v1/m/report-options").json()
    assert o["booth"]["number"] == 15 and o["blocking"] is None and [b["number"] for b in o["booths"]] == [14, 15]
    assert {"value": "task_problem", "label": "Task problem"} in o["kinds"]
    mine = db.scalar(select(Task).where(Task.booth_id == b14.id, Task.assignee_id == harpreet.id))
    o = field.get(f"/api/v1/m/report-options?task={mine.id}").json()
    assert o["booth"]["number"] == 14 and o["blocking"] == {"id": mine.id, "title": mine.title}
    others = db.scalar(select(Task).where(Task.assignee_id != harpreet.id))
    assert field.get(f"/api/v1/m/report-options?task={others.id}").status_code == 404

    assert post({"booth_id": b14.id, "text": " "}).json()["detail"].startswith("Tell us what happened")
    assert post({"booth_id": b20.id, "text": "x"}).status_code == 403
    assert post({"booth_id": b14.id, "text": "x", "task_id": others.id}).status_code == 404
    assert post({"booth_id": b14.id}, {"voice": ("v.exe", b"x", "application/octet-stream")}).status_code == 400

    created = []
    r = post({"booth_id": b14.id, "kind": "task_problem", "text": "Road blocked", "priority": "urgent",
              "task_id": mine.id, "latitude": "30.9", "longitude": "75.85"})
    created.append(r.json()["id"])
    i = leader.get(f"/api/v1/issues/{created[-1]}").json()
    assert i["text"] == "Road blocked" and i["kind"] == "task_problem" and i["priority"] == "urgent"
    assert i["blocking_task"]["id"] == mine.id and (i["latitude"], i["longitude"]) == (30.9, 75.85)
    r = post({"booth_id": b15.id, "kind": "nonsense", "priority": "x"},
             {"photo": ("p.png", b"\x89PNG\r\n\x1a\nfake", "image/png"), "voice": ("v.webm", b"\x1aE\xdf\xa3fake", "audio/webm")})
    created.append(r.json()["id"])
    i = leader.get(f"/api/v1/issues/{created[-1]}").json()
    assert i["text"] == "(voice note / photo only)" and i["kind"] == "other" and i["priority"] == "normal"
    assert i["photo"].startswith("/media/") and i["voice"].startswith("/media/") and i["latitude"] is None
    for url in (i["photo"], i["voice"]):
        assert leader.get(url).status_code == 200 and field.get(url).status_code == 200

    assert leader.get("/api/v1/m/report-options").status_code == 403
    for iid in created:
        db.delete(db.get(Issue, iid))
    db.commit()
    field.get(f"/api/v1/m/home?booth={b14.id}")


def test_field_booths_api(field, leader, db):
    from datetime import timedelta
    from app.timeutil import utcnow
    b14, b15 = (db.scalar(select(Booth).where(Booth.number == n)) for n in (14, 15))
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    field.get(f"/api/v1/m/home?booth={b14.id}")

    def counts(booth):
        mine = list(db.scalars(select(Task).where(Task.booth_id == booth.id, Task.assignee_id == harpreet.id)))
        recent = [t for t in mine if t.status != "done" or (t.completed_at and t.completed_at >= utcnow() - timedelta(days=1))]
        return sum(t.status == "done" for t in recent), len(recent)

    r = field.get("/api/v1/m/booths").json()
    assert r["booth"]["number"] == 14 and [b["number"] for b in r["booths"]] == [14, 15]
    for b, booth in zip(r["booths"], (b14, b15)):
        assert (b["done"], b["total"]) == counts(booth)
        assert b["village"] == booth.village and b["electors"] == (booth.electors or 0)

    old = Task(booth_id=b15.id, assignee_id=harpreet.id, title="Old done", status="done",
               completed_at=utcnow() - timedelta(days=3))
    new = Task(booth_id=b15.id, assignee_id=harpreet.id, title="Open one")
    db.add_all([old, new])
    db.commit()
    b = next(x for x in field.get("/api/v1/m/booths").json()["booths"] if x["number"] == 15)
    assert (b["done"], b["total"]) == counts(b15)  # the open task counts, the 3-day-old one doesn't
    assert leader.get("/api/v1/m/booths").status_code == 403
    db.delete(old)
    db.delete(new)
    db.commit()


def test_field_daily_api(field, leader, db):
    from app.models import AuditLog, DailyUpdate
    from app.timeutil import local_today
    b14, b15, b20 = (db.scalar(select(Booth).where(Booth.number == n)) for n in (14, 15, 20))
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    # start from a clean "today" for this test
    for u in db.scalars(select(DailyUpdate).where(DailyUpdate.user_id == harpreet.id, DailyUpdate.date == local_today())):
        db.delete(u)
    db.commit()
    fc = field.get("/api/v1/csrf").json()["token"]
    post = lambda body: field.post("/api/v1/m/daily", json=body, headers={"X-CSRF-Token": fc})  # noqa: E731

    d = field.get(f"/api/v1/m/daily?booth={b14.id}").json()
    assert d["booth"]["number"] == 14 and d["existing"] is None and d["remaining"] == 2 and d["done_today"] >= 0
    audits = lambda: db.scalar(select(func.count()).select_from(AuditLog).where(AuditLog.action.like("Daily update%")))  # noqa: E731
    before = audits()
    r = post({"booth_id": b14.id, "summary": " Visited the east lane ", "households_visited": 12}).json()
    assert r == {"created": True, "booth_number": 14}
    d = field.get("/api/v1/m/daily").json()
    assert d["existing"] == {"summary": "Visited the east lane", "households_visited": 12, "has_problem": False}
    assert d["remaining"] == 1 and field.get("/api/v1/m/home").json()["updated_today"] is True

    r = post({"booth_id": b14.id, "summary": "Edited", "households_visited": -5, "has_problem": True}).json()
    assert r["created"] is False
    assert field.get("/api/v1/m/daily").json()["existing"] == {"summary": "Edited", "households_visited": 0, "has_problem": True}
    assert db.scalar(select(func.count()).select_from(DailyUpdate).where(
        DailyUpdate.user_id == harpreet.id, DailyUpdate.booth_id == b14.id, DailyUpdate.date == local_today())) == 1
    assert audits() == before + 1  # only the first submit is audited

    assert field.get(f"/api/v1/m/daily?booth={b15.id}").json()["existing"] is None
    assert post({"booth_id": b20.id, "summary": "x"}).status_code == 403
    assert leader.get("/api/v1/m/daily").status_code == 403
    field.get(f"/api/v1/m/home?booth={b14.id}")


def test_field_messages_api(field, leader, db):
    from app.models import Thread
    from app.services import messaging
    b14, b15, b20 = (db.scalar(select(Booth).where(Booth.number == n)) for n in (14, 15, 20))
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    simran = db.scalar(select(User).where(User.phone == LEADER))
    dm = messaging.direct_thread(db, simran, harpreet)
    messaging.post(db, dm, simran, "Can you check booth 15 today?")
    db.commit()

    threads = field.get("/api/v1/messages/threads").json()  # booth threads are created for field people
    titles = {t["title"] for t in threads}
    assert {"Booth 14 team", "Booth 15 team"} <= titles and "Booth 20 team" not in titles
    mine = next(t for t in threads if t["id"] == dm.id)
    assert mine["unread"] >= 1 and mine["last"].startswith("Simran:")
    unread_before = field.get("/api/v1/m/badges").json()["unread"]

    d = field.get(f"/api/v1/messages/threads/{dm.id}").json()
    assert d["messages"][-1]["body"] == "Can you check booth 15 today?" and not d["messages"][-1]["mine"]
    assert field.get("/api/v1/m/badges").json()["unread"] == unread_before - mine["unread"]

    fc = field.get("/api/v1/csrf").json()["token"]
    assert field.post(f"/api/v1/messages/threads/{dm.id}", json={"body": "On my way"},
                      headers={"X-CSRF-Token": fc}).status_code == 204
    assert leader.get(f"/api/v1/messages/threads/{dm.id}").json()["messages"][-1]["body"] == "On my way"

    other_booth = messaging.booth_thread(db, b20)
    db.commit()
    assert field.get(f"/api/v1/messages/threads/{other_booth.id}").status_code == 404
    assert field.post(f"/api/v1/messages/threads/{other_booth.id}", json={"body": "x"},
                      headers={"X-CSRF-Token": fc}).status_code == 404
    b14_thread = next(t for t in threads if t["title"] == "Booth 14 team")
    assert field.get(f"/api/v1/messages/threads/{b14_thread['id']}").json()["subtitle"].endswith(b14.village)


def test_message_direct_directory_and_booth_open(field, leader, admin, db):
    from app.models import Thread, ThreadKind
    from tests.conftest import make_client

    other = make_client(FIELD2)
    me = db.scalar(select(User).where(User.phone == FIELD))
    person = db.scalar(select(User).where(User.phone == FIELD2))
    directory = field.get("/api/v1/messages/directory").json()
    assert me.id not in {p["id"] for p in directory["people"]}
    assert person.id in {p["id"] for p in directory["people"]}
    assert directory["people"][0].keys() >= {"id", "name", "phone", "role", "booths"}
    assert {b["number"] for b in directory["booths"]} == {14, 15}
    person.is_active = False
    db.commit()
    try:
        assert person.id not in {p["id"] for p in field.get("/api/v1/messages/directory").json()["people"]}
        assert field.post_json("/api/v1/messages/direct", {"person_id": person.id}).status_code == 404
    finally:
        person.is_active = True
        db.commit()

    opened = field.post_json("/api/v1/messages/direct", {"person_id": person.id})
    assert opened.status_code == 200
    thread_id = opened.json()["thread_id"]
    try:
        assert other.post_json("/api/v1/messages/direct", {"person_id": me.id}).json() == {"thread_id": thread_id}
        assert field.post_json("/api/v1/messages/direct", {"person_id": person.id}).json() == {"thread_id": thread_id}
        assert db.scalar(select(func.count()).select_from(Thread).where(
            Thread.kind == ThreadKind.direct, Thread.direct_key == f"{min(me.id, person.id)}-{max(me.id, person.id)}")) == 1
        assert thread_id not in {t["id"] for t in field.get("/api/v1/messages/threads").json()}
        detail = field.get(f"/api/v1/messages/threads/{thread_id}").json()
        assert detail["search_phone"] == person.phone and detail["member_count"] == 2
        assert detail["can_manage"] is False
        assert detail["last_at"] is None
    finally:
        db.expire_all()
        db.delete(db.get(Thread, thread_id))
        db.commit()

    b15 = db.scalar(select(Booth).where(Booth.number == 15))
    b20 = db.scalar(select(Booth).where(Booth.number == 20))
    booth_id = field.post_json(f"/api/v1/messages/booths/{b15.id}/open").json()["thread_id"]
    assert field.get(f"/api/v1/messages/threads/{booth_id}").json()["can_manage"] is False
    assert field.post_json(f"/api/v1/messages/booths/{b20.id}/open").status_code == 404
    booth_thread = db.scalar(select(Thread).where(Thread.booth_id == b15.id))
    previous_last = booth_thread.last_message_at
    booth_thread.last_message_at = None  # earlier messaging tests have posted to every demo booth
    db.commit()
    try:
        assert any(t["booth_id"] == b15.id for t in field.get("/api/v1/messages/threads").json())
        assert all(t["booth_id"] != b15.id for t in leader.get("/api/v1/messages/threads").json())
        assert all(t["booth_id"] != b15.id for t in admin.get("/api/v1/messages/threads").json())
    finally:
        booth_thread.last_message_at = previous_last
        db.commit()


def test_message_group_history_unread_and_departures(field, leader, db):
    from app.models import Thread
    from app.services import messaging
    from tests.conftest import make_client

    other = make_client(FIELD2)
    newcomer = make_client("9800000004")
    me = db.scalar(select(User).where(User.phone == FIELD))
    lead = db.scalar(select(User).where(User.phone == LEADER))
    second = db.scalar(select(User).where(User.phone == FIELD2))
    fourth = db.scalar(select(User).where(User.phone == "9800000004"))
    created = field.post_json("/api/v1/messages/groups", {"name": "  Cross booth  ",
                                                           "member_ids": [lead.id, second.id]})
    assert created.status_code == 200
    thread_id = created.json()["thread_id"]
    try:
        assert newcomer.get(f"/api/v1/messages/threads/{thread_id}").status_code == 404
        assert field.post_json(f"/api/v1/messages/threads/{thread_id}", {"body": "Before join"}).status_code == 204
        assert field.post_json(f"/api/v1/messages/groups/{thread_id}/members", {"user_ids": [fourth.id]}).status_code == 200
        item = next(t for t in newcomer.get("/api/v1/messages/threads").json() if t["id"] == thread_id)
        assert item["kind"] == "group" and item["name"] == "Cross booth"
        assert item["direct_person_id"] is None
        assert item["last"] is None and item["last_at"] is None and item["unread"] == 0
        assert newcomer.get(f"/api/v1/messages/threads/{thread_id}").json()["messages"] == []
        assert lead.id in {m["id"] for m in newcomer.get(f"/api/v1/messages/threads/{thread_id}").json()["members"]}
        assert leader.post_json(f"/api/v1/messages/threads/{thread_id}", {"body": "After join"}).status_code == 204
        item = next(t for t in newcomer.get("/api/v1/messages/threads").json() if t["id"] == thread_id)
        assert item["last"].endswith("After join") and item["last_at"].endswith("Z") and item["unread"] == 1
        assert [m["body"] for m in newcomer.get(f"/api/v1/messages/threads/{thread_id}").json()["messages"]] == ["After join"]
        assert field.delete(f"/api/v1/messages/groups/{thread_id}/members/{fourth.id}",
                            headers={"X-CSRF-Token": field.csrf}).status_code == 200
        assert newcomer.get(f"/api/v1/messages/threads/{thread_id}").status_code == 404
        assert thread_id not in {t["id"] for t in newcomer.get("/api/v1/messages/threads").json()}
        assert thread_id not in messaging.unread_by_thread(db, fourth)
        assert other.delete(f"/api/v1/messages/groups/{thread_id}/members/{second.id}",
                            headers={"X-CSRF-Token": other.csrf}).status_code == 200
        assert other.get(f"/api/v1/messages/threads/{thread_id}").status_code == 404
        assert thread_id not in messaging.unread_by_thread(db, second)
    finally:
        db.expire_all()
        db.delete(db.get(Thread, thread_id))
        db.commit()


def test_message_group_management_and_validation(field, leader, admin, db):
    from app.models import Thread

    me = db.scalar(select(User).where(User.phone == FIELD))
    lead = db.scalar(select(User).where(User.phone == LEADER))
    second = db.scalar(select(User).where(User.phone == FIELD2))
    fourth = db.scalar(select(User).where(User.phone == "9800000004"))
    for name, ids in [("  ", [lead.id, second.id]), ("Few", [lead.id]), ("Same", [lead.id, lead.id])]:
        assert field.post_json("/api/v1/messages/groups", {"name": name, "member_ids": ids}).status_code == 400
    created = field.post_json("/api/v1/messages/groups", {"name": "Team", "member_ids": [lead.id, second.id]})
    thread_id = created.json()["thread_id"]
    path = f"/api/v1/messages/groups/{thread_id}"
    try:
        detail_path = f"/api/v1/messages/threads/{thread_id}"
        assert field.get(detail_path).json()["can_manage"] is True
        assert leader.get(detail_path).json()["can_manage"] is False
        admin_detail = admin.get(detail_path)
        assert admin_detail.status_code == 200
        assert admin_detail.json()["can_manage"] is True
        assert admin_detail.json()["messages"] == []  # non-member admin manages without reading history
        assert thread_id not in {t["id"] for t in admin.get("/api/v1/messages/threads").json()}
        assert leader.patch(path, json={"name": "Denied"}, headers={"X-CSRF-Token": leader.csrf}).status_code == 404
        assert leader.post_json(path + "/members", {"user_ids": [fourth.id]}).status_code == 404
        assert leader.delete(path + f"/members/{second.id}",
                             headers={"X-CSRF-Token": leader.csrf}).status_code == 404
        assert field.patch(path, json={"name": "Creator rename"}, headers={"X-CSRF-Token": field.csrf}).status_code == 200
        assert admin.patch(path, json={"name": "Admin rename"}, headers={"X-CSRF-Token": admin.csrf}).status_code == 200
        assert admin.post_json(path + "/members", {"user_ids": [fourth.id]}).status_code == 200
        assert admin.delete(path + f"/members/{fourth.id}",
                            headers={"X-CSRF-Token": admin.csrf}).status_code == 200
        assert field.get(f"/api/v1/messages/threads/{thread_id}").json()["name"] == "Admin rename"
        assert admin.get(f"/api/v1/messages/threads/{thread_id}").json()["can_manage"] is True
    finally:
        db.expire_all()
        db.delete(db.get(Thread, thread_id))
        db.commit()


def test_message_migration_direct_key_collisions(caplog):
    """Exercise the migration against a throwaway in-memory SQLite database."""
    import importlib.util
    from pathlib import Path

    import sqlalchemy as sa
    from alembic.operations import Operations
    from alembic.runtime.migration import MigrationContext

    migration_path = Path(__file__).resolve().parents[1] / "alembic/versions/e2a9b6c41d73_message_groups.py"
    spec = importlib.util.spec_from_file_location("message_groups_migration_test", migration_path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    engine = sa.create_engine("sqlite:///:memory:")
    meta = sa.MetaData()
    sa.Table("users", meta, sa.Column("id", sa.Integer, primary_key=True))
    threads = sa.Table("threads", meta, sa.Column("id", sa.Integer, primary_key=True),
                       sa.Column("kind", sa.String(20), nullable=False),
                       sa.Column("last_message_at", sa.DateTime))
    members = sa.Table("thread_members", meta, sa.Column("thread_id", sa.Integer),
                       sa.Column("user_id", sa.Integer), sa.Column("last_read_at", sa.DateTime))
    with engine.begin() as conn:
        meta.create_all(conn)
        conn.execute(sa.insert(meta.tables["users"]), [{"id": i} for i in (1, 2, 3)])
        conn.execute(sa.insert(threads), [
            {"id": 10, "kind": "direct", "last_message_at": datetime(2026, 1, 1)},
            {"id": 11, "kind": "direct", "last_message_at": datetime(2026, 2, 1)},
            {"id": 12, "kind": "direct", "last_message_at": datetime(2026, 3, 1)},
        ])
        conn.execute(sa.insert(members), [{"thread_id": tid, "user_id": uid}
                                          for tid, users in ((10, (1, 2)), (11, (2, 1)), (12, (1, 2, 3)))
                                          for uid in users])
        migration.op = Operations(MigrationContext.configure(conn))
        with caplog.at_level("WARNING"):
            migration.upgrade()
        assert "1 collision(s) left with NULL direct_key" in caplog.text
        assert {row.id: row.direct_key for row in conn.execute(sa.text("SELECT id, direct_key FROM threads"))} == \
            {10: None, 11: "1-2", 12: None}
        migration.downgrade()
        assert "direct_key" not in {c["name"] for c in sa.inspect(conn).get_columns("threads")}


def test_field_me_api(field, leader, db):
    from app.models import DailyUpdate, Issue
    from app.timeutil import local_today
    harpreet = db.scalar(select(User).where(User.phone == FIELD))
    b14 = db.scalar(select(Booth).where(Booth.number == 14))
    for u in db.scalars(select(DailyUpdate).where(DailyUpdate.user_id == harpreet.id, DailyUpdate.date == local_today())):
        db.delete(u)  # so the submit below is new (and audited)
    db.commit()
    fc = field.get("/api/v1/csrf").json()["token"]
    field.post("/api/v1/m/daily", json={"booth_id": b14.id, "summary": "Me page test"}, headers={"X-CSRF-Token": fc})

    m = field.get("/api/v1/m/me").json()
    assert m["name"] == "Harpreet Singh" and m["initials"] == "HS" and m["phone"] == FIELD
    assert m["covers"] == "Booths 14 & 15" and m["booths"] == 2
    count = lambda *w: db.scalar(select(func.count()).select_from(w[0]).where(*w[1:]))  # noqa: E731
    assert m["tasks_total"] == count(Task, Task.assignee_id == harpreet.id)
    assert m["tasks_done"] == count(Task, Task.assignee_id == harpreet.id, Task.status == "done")
    assert m["issues"] == count(Issue, Issue.reported_by_id == harpreet.id)
    assert "Daily update submitted for Booth 14" in [t["action"] for t in m["today"]]
    assert all(t["time"].endswith(("AM", "PM")) for t in m["today"])
    assert leader.get("/api/v1/m/me").status_code == 403


def test_migration_mismatch_is_reported():
    from app.main import migration_warning

    assert migration_warning("8f3c1a2b7d64", "8f3c1a2b7d64") is None
    assert "init-db" in migration_warning("d6ed3dfc4c91", "8f3c1a2b7d64")
    assert "init-db" in migration_warning(None, "8f3c1a2b7d64")
