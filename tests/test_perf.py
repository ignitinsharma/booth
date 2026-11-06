import logging

from fastapi.testclient import TestClient

from app.config import settings
from app.main import create_app
from app.perf import safe_sql
from tests.conftest import LEADER


def test_perf_log_is_off_by_default(leader, caplog):
    with caplog.at_level(logging.INFO, logger="boothops.perf"):
        assert leader.get("/api/v1/me").status_code == 200
    assert not [record for record in caplog.records if record.name == "boothops.perf"]


def test_perf_log_records_only_route_and_sql_templates(database, monkeypatch, caplog):
    monkeypatch.setattr(settings, "perf_log", True)
    with TestClient(create_app()) as client:
        csrf = client.get("/api/v1/csrf").json()["token"]
        assert client.post("/api/v1/auth/login", json={"phone": LEADER, "password": "demo1234"},
                           headers={"X-CSRF-Token": csrf}).status_code == 200
        caplog.clear()
        with caplog.at_level(logging.INFO, logger="boothops.perf"):
            assert client.get("/api/v1/dashboard").status_code == 200
        records = [record for record in caplog.records if record.name == "boothops.perf"]
    assert len(records) == 1
    message = records[0].getMessage()
    assert "endpoint=dashboard path=/api/v1/dashboard status=200" in message
    assert "total_ms=" in message
    assert "sql_count=" in message and "sql_ms=" in message and "slowest=" in message
    assert LEADER not in message and "demo1234" not in message and csrf not in message


def test_safe_sql_removes_literals_and_comments():
    statement = "SELECT 'message 9000000002', 9000000002 FROM users -- secret token\nWHERE phone = '9876543210'"
    sanitized = safe_sql(statement)
    assert sanitized.startswith("SELECT ?")
    assert all(value not in sanitized for value in ("message", "9000000002", "9876543210", "secret token"))
    assert len(sanitized) <= 200
