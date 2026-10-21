import os
import tempfile
import uuid

# configure before the app is imported
_tmp = tempfile.mkdtemp()
_test_url = os.environ.get("TEST_DATABASE_URL")
if _test_url and not _test_url.rsplit("/", 1)[-1].split("?")[0].endswith("_test"):
    # the suite drops every table — never let it touch a real database
    raise SystemExit("TEST_DATABASE_URL must name a database ending in '_test'")
os.environ["DATABASE_URL"] = _test_url or f"sqlite:///{_tmp}/test.db"
os.environ["MEDIA_DIR"] = f"{_tmp}/media"
os.environ["S3_BUCKET"] = ""  # tests upload to the temp MEDIA_DIR, never a real bucket
os.environ["PASSWORD_ITERATIONS"] = "1000"
os.environ["DEBUG"] = "1"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import delete, select  # noqa: E402

from app import cli  # noqa: E402
from app.db import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Organisation  # noqa: E402

ADMIN, LEADER, FIELD, FIELD2 = "9000000001", "9000000002", "9800000000", "9800000003"


@pytest.fixture(scope="session", autouse=True)
def database():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    cli.seed_demo()
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture
def db():
    with SessionLocal() as s:
        yield s


class Client(TestClient):
    """Logs in through the JSON API (the Jinja form no longer exists) and keeps the CSRF token."""

    csrf = ""

    def login(self, phone, password="demo1234"):
        self.csrf = self.get("/api/v1/csrf").json()["token"]
        return self.post("/api/v1/auth/login", json={"phone": phone, "password": password},
                         headers={"X-CSRF-Token": self.csrf})

    def post_json(self, url, body=None, **kw):
        """POST a JSON body with the CSRF header (the API's default content type)."""
        return self.post(url, json=body if body is not None else {}, headers={"X-CSRF-Token": self.csrf}, **kw)

    def post_form(self, url, data=None, files=None, **kw):
        """POST multipart/form-data (used by the import and field-report endpoints)."""
        headers = {"X-CSRF-Token": self.csrf, **kw.pop("headers", {})}
        return self.post(url, data=data or {}, files=files, headers=headers, **kw)


def make_client(phone=None):
    c = Client(app)
    if phone:
        assert c.login(phone).status_code == 200
    return c


@pytest.fixture
def anon():
    return make_client()


@pytest.fixture
def admin():
    return make_client(ADMIN)


@pytest.fixture
def leader():
    return make_client(LEADER)


@pytest.fixture
def field():
    return make_client(FIELD)


def json_client():
    """An anonymous JSON client that already holds a CSRF token."""
    c = Client(app)
    c.csrf = c.get("/api/v1/csrf").json()["token"]
    return c


def unique_phone() -> str:
    """A phone that cannot collide with the demo seed or another test."""
    return f"9{uuid.uuid4().int % 10**9:09d}"


def remove_created_tenants(db) -> None:
    """The suite shares one database; leave only the demo organisation behind."""
    db.rollback()
    demo = db.scalar(select(Organisation).where(Organisation.is_tenant.is_(False)))
    if demo:
        db.execute(delete(Organisation).where(Organisation.id != demo.id))
        db.commit()
