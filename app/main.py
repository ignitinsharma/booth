from urllib.parse import quote

from fastapi import Depends, FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.sessions import SessionMiddleware

from .config import APP_DIR, settings
from .routers import (admin, announcements, api, auth, booths, dashboard, issues, media, messages, people, reports,
                      tasks, worker)
from .security import NotAuthenticated, csrf_protect
from .web import redirect, render


def create_app() -> FastAPI:
    settings.validate()
    app = FastAPI(
        title="BoothOps",
        dependencies=[Depends(csrf_protect)],
        docs_url="/api/docs" if settings.debug else None,
        redoc_url=None,
        openapi_url="/api/openapi.json" if settings.debug else None,
    )
    app.add_middleware(SessionMiddleware, secret_key=settings.secret_key, session_cookie="boothops",
                       max_age=60 * 60 * 24 * 30, same_site="lax", https_only=not settings.debug)
    app.mount("/static", StaticFiles(directory=APP_DIR / "static"), name="static")

    for module in (auth, dashboard, booths, people, tasks, issues, messages, announcements, reports, admin,
                   worker, media, api):
        app.include_router(module.router)

    @app.get("/sw.js", include_in_schema=False)
    def service_worker():
        # served from the root so its scope covers /m
        return FileResponse(APP_DIR / "static" / "sw.js", media_type="application/javascript",
                            headers={"Cache-Control": "no-cache"})

    @app.get("/healthz", include_in_schema=False)
    def healthz():
        return {"ok": True}

    @app.exception_handler(NotAuthenticated)
    async def not_authenticated(request: Request, exc: NotAuthenticated):
        if request.url.path.startswith("/api/"):
            return JSONResponse({"detail": "Not authenticated"}, status_code=401)
        return redirect(f"/login?next={quote(request.url.path)}")

    @app.exception_handler(StarletteHTTPException)
    async def http_error(request: Request, exc: StarletteHTTPException):
        if request.url.path.startswith(("/api/", "/static/", "/media/")):
            return JSONResponse({"detail": exc.detail}, status_code=exc.status_code)
        message = exc.detail if exc.status_code != 404 or exc.detail != "Not Found" else "That page does not exist."
        return render(request, "error.html", {"status": exc.status_code, "message": message}, exc.status_code)

    return app


app = create_app()
