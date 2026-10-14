"""Template rendering, flash messages, redirects and small form helpers shared by all routers."""
from math import ceil

from fastapi import Request
from fastapi.responses import RedirectResponse
from fastapi.templating import Jinja2Templates
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from . import labels, timeutil
from .config import APP_DIR, settings
from .models import Issue, IssueStatus, Task, TaskStatus, User
from .security import PERMISSIONS, can, csrf_token
from .services import messaging, scope

templates = Jinja2Templates(directory=APP_DIR / "templates")
env = templates.env
env.globals.update(
    L=labels, booth_label=labels.booth_label, plural=labels.plural, can=can, PERMISSIONS=PERMISSIONS,
    settings=settings, long_date=timeutil.long_date, greeting=timeutil.greeting,
)
env.filters.update(when=timeutil.when, ago=timeutil.ago, clock=timeutil.clock)


def flash(request: Request, message: str, kind: str = "ok") -> None:
    request.session.setdefault("flash", []).append([kind, message])


def redirect(url: str) -> RedirectResponse:
    return RedirectResponse(url, status_code=303)


def nav_counts(db: Session, user: User) -> dict[str, int]:
    booth_ids = scope.booth_ids(user)
    overdue = db.scalar(select(func.count()).select_from(Task).where(
        Task.booth_id.in_(booth_ids), Task.status != TaskStatus.done, Task.due_at < timeutil.utcnow()))
    open_issues = db.scalar(select(func.count()).select_from(Issue).where(
        Issue.booth_id.in_(booth_ids), Issue.status == IssueStatus.open))
    return {"tasks": overdue or 0, "issues": open_issues or 0, "messages": messaging.unread_total(db, user)}


def render(request: Request, name: str, ctx: dict | None = None, status_code: int = 200):
    ctx = dict(ctx or {})
    user = getattr(request.state, "user", None)
    ctx.setdefault("user", user)
    ctx.setdefault("path", request.url.path)
    ctx["flashes"] = request.session.pop("flash", [])
    ctx["csrf_token"] = csrf_token(request)
    db = getattr(request.state, "db", None)
    if user is not None and user.is_staff and db is not None and name.startswith(("leader/", "admin/")):
        ctx.setdefault("nav", nav_counts(db, user))
    return templates.TemplateResponse(request, name, ctx, status_code=status_code)


class Page:
    """Simple offset pagination."""

    def __init__(self, db: Session, query, page: int, per_page: int = 50):
        self.total = db.scalar(select(func.count()).select_from(query.order_by(None).subquery())) or 0
        self.pages = max(1, ceil(self.total / per_page))
        self.page = min(max(1, page), self.pages)
        self.items = list(db.scalars(query.limit(per_page).offset((self.page - 1) * per_page)).unique())


def to_int(value, default: int | None = None) -> int | None:
    try:
        return int(str(value).strip())
    except (TypeError, ValueError):
        return default
