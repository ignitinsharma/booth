import logging
from contextlib import asynccontextmanager

from alembic.config import Config
from alembic.script import ScriptDirectory
from fastapi import Depends, FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.sessions import SessionMiddleware

from .config import BASE_DIR, settings
from .db import engine
from .perf import PerfMiddleware, install_sql_timing
from .routers import api, media, uploads
from .security import NotAuthenticated, csrf_protect


log = logging.getLogger("boothops")


def migration_warning(current: str | None, head: str | None) -> str | None:
    """None when the schema is current, else a line telling the operator what to run."""
    if current == head:
        return None
    return f"Database is at migration {current or 'none'} but the code expects {head}. Run: python -m app.cli init-db"


def check_migrations() -> None:
    """Warn at startup instead of surfacing a missing table as a 500 on first request."""
    try:
        from sqlalchemy import text

        from .db import engine

        cfg = Config(str(BASE_DIR / "alembic.ini"))
        cfg.set_main_option("script_location", str(BASE_DIR / "alembic"))
        head = ScriptDirectory.from_config(cfg).get_current_head()
        with engine.connect() as conn:
            current = conn.execute(text("SELECT version_num FROM alembic_version")).scalar()
        if warning := migration_warning(current, head):
            log.warning(warning)
    except Exception as e:  # a check must never stop the app from booting
        log.warning("Could not check database migrations: %s", e)


@asynccontextmanager
async def lifespan(app: FastAPI):
    check_migrations()
    yield


def create_app() -> FastAPI:
    """JSON API plus uploaded media. The UI is the Next.js app in frontend/."""
    settings.validate()
    app = FastAPI(
        title="BoothOps",
        lifespan=lifespan,
        dependencies=[Depends(csrf_protect)],
        docs_url="/api/docs" if settings.debug else None,
        redoc_url=None,
        openapi_url="/api/openapi.json" if settings.debug else None,
    )
    app.add_middleware(SessionMiddleware, secret_key=settings.secret_key, session_cookie="boothops",
                       max_age=60 * 60 * 24 * 30, same_site="lax", https_only=not settings.debug)
    if settings.perf_log:
        perf_log = logging.getLogger("boothops.perf")
        perf_log.setLevel(logging.INFO)
        if not perf_log.handlers and not logging.getLogger().handlers:
            handler = logging.StreamHandler()
            handler.setFormatter(logging.Formatter("%(levelname)s %(name)s: %(message)s"))
            perf_log.addHandler(handler)
        install_sql_timing(engine)
        app.add_middleware(PerfMiddleware)

    for module in (media, uploads, api):
        app.include_router(module.router)

    @app.get("/healthz", include_in_schema=False)
    def healthz():
        return {"ok": True}

    @app.exception_handler(NotAuthenticated)
    async def not_authenticated(request: Request, exc: NotAuthenticated):
        return JSONResponse({"detail": "Not authenticated"}, status_code=401)

    @app.exception_handler(StarletteHTTPException)
    async def http_error(request: Request, exc: StarletteHTTPException):
        return JSONResponse({"detail": exc.detail}, status_code=exc.status_code)

    return app


app = create_app()
