import os
from collections.abc import Iterator
from typing import Callable, TypeVar

from sqlalchemy import URL, create_engine, event
from sqlalchemy.exc import OperationalError
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from . import config  # noqa: F401  (loads .env into the environment)
from .config import settings

_T = TypeVar("_T")


class Base(DeclarativeBase):
    pass


def database_url() -> str:
    """PostgreSQL connection from AP_DB_*, overridable with DATABASE_URL."""
    override = os.environ.get("DATABASE_URL")
    if override:
        return config._resolve_sqlite(override)
    return URL.create(
        "postgresql+psycopg",
        host=os.environ.get("AP_DB_HOST", "localhost"),
        port=int(os.environ.get("AP_DB_PORT", "5432")),
        database=os.environ.get("AP_DB_NAME", "booth_db"),
        username=os.environ.get("AP_DB_USER", "ritu"),
        password=os.environ.get("AP_DB_PASSWORD", ""),  # no default: set it in .env
    ).render_as_string(hide_password=False)  # URL.create escapes the '@' in the password


def _postgres_connect_args(existing: dict | None = None) -> dict:
    connect_args = dict(existing or {})
    connect_args.setdefault("connect_timeout", settings.db_connect_timeout_seconds)
    return connect_args


def make_engine(url: str, **kwargs) -> Engine:
    if url.startswith("sqlite"):  # tests only
        kwargs.setdefault("connect_args", {"check_same_thread": False})
        engine = create_engine(url, **kwargs)

        @event.listens_for(engine, "connect")
        def _enable_fks(dbapi_conn, _record):
            dbapi_conn.execute("PRAGMA foreign_keys=ON")
        return engine
    # Recycle older pooled connections without a validation round trip on every checkout.
    kwargs.setdefault("pool_recycle", 300)
    kwargs.setdefault("pool_size", 10)
    kwargs.setdefault("max_overflow", 20)
    connect_args = _postgres_connect_args(kwargs.pop("connect_args", None))
    engine = create_engine(url, connect_args=connect_args, **kwargs)
    if settings.db_statement_timeout_ms is not None:
        timeout_ms = settings.db_statement_timeout_ms

        @event.listens_for(engine, "begin")
        def _set_local_statement_timeout(connection):
            connection.exec_driver_sql(f"SET LOCAL statement_timeout = {timeout_ms}")

    return engine


def run_with_connection_retry(session: Session, operation: Callable[[], _T]) -> _T:
    """Retry one safe request-start read after SQLAlchemy invalidates a dead connection."""
    try:
        return operation()
    except OperationalError as error:
        if not error.connection_invalidated:
            raise
        session.rollback()
        return operation()


engine = make_engine(database_url())
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
