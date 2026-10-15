"""Every page renders for the roles that should see it."""
import pytest
from sqlalchemy import select

from app.models import Booth, Issue, Task, Thread, User
from tests.conftest import FIELD

LEADER_PAGES = ["/dashboard", "/booths", "/booths?filter=Critical", "/booths?filter=Uncovered", "/people",
                "/assign", "/tasks", "/tasks?status=overdue", "/tasks/new", "/issues", "/issues?status=all",
                "/messages", "/messages/new", "/announcements", "/reports", "/reports?range=today", "/audit",
                "/search?q=Rampura", "/search?q=14", "/account/password"]
ADMIN_PAGES = ["/admin", "/admin/users", "/admin/import", "/admin/permissions", "/admin/roadmap"]
FIELD_PAGES = ["/m", "/m/tasks", "/m/report", "/m/booths", "/m/daily", "/m/messages", "/m/me", "/m/offline"]


@pytest.mark.parametrize("url", LEADER_PAGES)
def test_leader_pages(leader, url):
    r = leader.get(url)
    assert r.status_code == 200, r.text[:500]


@pytest.mark.parametrize("url", LEADER_PAGES + ADMIN_PAGES)
def test_admin_pages(admin, url):
    assert admin.get(url).status_code == 200


@pytest.mark.parametrize("url", FIELD_PAGES)
def test_field_pages(field, url):
    assert field.get(url).status_code == 200


def test_detail_pages(leader, db):
    booth = db.scalar(select(Booth).where(Booth.number == 14))
    for tab in ["overview", "people", "tasks", "issues", "activity"]:
        assert leader.get(f"/booths/{booth.id}?tab={tab}").status_code == 200
    person = db.scalar(select(User).where(User.phone == FIELD))
    assert leader.get(f"/people/{person.id}").status_code == 200
    task = db.scalar(select(Task).limit(1))
    assert leader.get(f"/tasks/{task.id}").status_code == 200
    issue = db.scalar(select(Issue).limit(1))
    assert leader.get(f"/issues/{issue.id}").status_code == 200
    thread = db.scalar(select(Thread).limit(1))
    assert leader.get(f"/messages?thread={thread.id}").status_code == 200


def test_csv_exports(leader):
    for url in ["/reports/booths.csv", "/reports/people.csv", "/audit.csv"]:
        r = leader.get(url)
        assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")


def test_api(leader, field):
    assert leader.get("/api/v1/me").json()["role"] == "leader"
    booths = leader.get("/api/v1/booths").json()
    assert len(booths) == 24 and all(b["last_active"] for b in booths)
    assert {b["number"] for b in field.get("/api/v1/booths").json()} == {14, 15}
    assert field.get("/api/v1/tasks").status_code == 200
    tasks = leader.get("/api/v1/tasks").json()
    assert all(t["due"] and "booth_id" in t for t in tasks)
    assert all(t["overdue"] == (t["status"] == "overdue") for t in tasks)
    done = [i for i, t in enumerate(tasks) if t["status"] == "done"]
    assert not done or done == list(range(done[0], len(tasks)))  # completed tasks come last
