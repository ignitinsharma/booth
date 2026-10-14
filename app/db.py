import os
from collections.abc import Iterator

from sqlalchemy import URL, create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from . import config  # noqa: F401  (loads .env into the environment)


class Base(DeclarativeBase):
    pass


def database_url() -> str:
    """PostgreSQL connection from the AP_DB_* variables.

    DATABASE_URL, if set, overrides them — the test suite uses it to run on a throwaway database.
    """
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


def make_engine(url: str, **kwargs) -> Engine:
    if url.startswith("sqlite"):  # tests only
        kwargs.setdefault("connect_args", {"check_same_thread": False})
        engine = create_engine(url, **kwargs)

        @event.listens_for(engine, "connect")
        def _enable_fks(dbapi_conn, _record):
            dbapi_conn.execute("PRAGMA foreign_keys=ON")
        return engine
    # drop dead connections (e.g. after a Postgres restart) instead of failing the request
    kwargs.setdefault("pool_pre_ping", True)
    kwargs.setdefault("pool_size", 10)
    kwargs.setdefault("max_overflow", 20)
    return create_engine(url, **kwargs)


engine = make_engine(database_url())
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
