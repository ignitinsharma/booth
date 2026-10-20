from fastapi import Depends, FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.sessions import SessionMiddleware

from .config import settings
from .routers import api, media, uploads
from .security import NotAuthenticated, csrf_protect


def create_app() -> FastAPI:
    """JSON API plus uploaded media. The UI is the Next.js app in frontend/."""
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
