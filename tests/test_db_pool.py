import pytest

from app.config import Settings
from app.db import _postgres_connect_args, make_engine


def test_postgres_pool_recycles_without_checkout_ping():
    engine = make_engine("postgresql+psycopg://user:password@localhost/test")
    try:
        assert engine.pool._recycle == 300
        assert engine.pool._pre_ping is False
        assert _postgres_connect_args({"application_name": "boothops"}) == {
            "application_name": "boothops", "connect_timeout": 10,
        }
    finally:
        engine.dispose()


def test_database_timeouts_default_connect_on_statement_off(monkeypatch):
    monkeypatch.delenv("DB_CONNECT_TIMEOUT_SECONDS", raising=False)
    monkeypatch.delenv("DB_STATEMENT_TIMEOUT_MS", raising=False)
    settings = Settings()
    assert settings.db_connect_timeout_seconds == 10
    assert settings.db_statement_timeout_ms is None

    monkeypatch.setenv("DB_CONNECT_TIMEOUT_SECONDS", "7")
    monkeypatch.setenv("DB_STATEMENT_TIMEOUT_MS", "20000")
    settings = Settings()
    assert settings.db_connect_timeout_seconds == 7
    assert settings.db_statement_timeout_ms == 20000


@pytest.mark.parametrize(("name", "value"), [
    ("DB_CONNECT_TIMEOUT_SECONDS", "0"),
    ("DB_STATEMENT_TIMEOUT_MS", "-1"),
])
def test_database_timeouts_reject_non_positive_values(monkeypatch, name, value):
    monkeypatch.setenv(name, value)
    with pytest.raises(RuntimeError, match=name):
        Settings()
