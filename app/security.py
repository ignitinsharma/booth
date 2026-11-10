"""Passwords, sessions, CSRF, and the role/permission matrix."""
import hashlib
import hmac
import secrets
import time
from collections import defaultdict

from fastapi import Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from .config import settings
from .db import get_db, run_with_connection_retry
from .models import Assignment, Role, User
from .timeutil import timedelta, utcnow


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    iters = settings.password_iterations
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), iters).hex()
    return f"pbkdf2_sha256${iters}${salt}${digest}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, iters, salt, digest = stored.split("$")
    except ValueError:
        return False
    if algo != "pbkdf2_sha256":
        return False
    check = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), int(iters)).hex()
    return hmac.compare_digest(check, digest)


def temp_password() -> str:
    """Readable one-time password handed to a new field person."""
    return f"{secrets.token_hex(2)}-{secrets.randbelow(9000) + 1000}"


_FAILS: dict[str, list[float]] = defaultdict(list)
MAX_FAILS, WINDOW = 5, 15 * 60


def login_blocked(key: str) -> bool:
    now = time.time()
    _FAILS[key] = [t for t in _FAILS[key] if now - t < WINDOW]
    return len(_FAILS[key]) >= MAX_FAILS


def record_failed_login(key: str) -> None:
    _FAILS[key].append(time.time())


def clear_failed_logins(key: str) -> None:
    _FAILS.pop(key, None)


class NotAuthenticated(Exception):
    pass


def _session_fingerprint(user: User) -> str:
    # changing the password invalidates every existing session
    return user.password_hash[-12:]


def login_user(request: Request, user: User) -> None:
    csrf = request.session.get("csrf")
    request.session.clear()
    if csrf:
        request.session["csrf"] = csrf
    request.session["uid"] = user.id
    request.session["fp"] = _session_fingerprint(user)


def logout_user(request: Request) -> None:
    # keep the CSRF token, like login_user, so a client can log straight back in with it
    csrf = request.session.get("csrf")
    request.session.clear()
    if csrf:
        request.session["csrf"] = csrf


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User | None:
    request.state.db = db
    uid = request.session.get("uid")
    if not uid:
        return None
    user = run_with_connection_retry(db, lambda: db.execute(select(User).where(User.id == uid).options(
        joinedload(User.organisation),
        joinedload(User.assignments).joinedload(Assignment.booth),
    )).unique().scalar_one_or_none())
    if user and not user.is_active:
        request.session.pop("uid", None)
        raise HTTPException(401, {"code": "account_deactivated", "message": "This account has been deactivated. Ask your admin to activate it."})
    if not user or request.session.get("fp") != _session_fingerprint(user):
        request.session.pop("uid", None)
        return None
    now = utcnow()
    if not user.last_seen_at or now - user.last_seen_at > timedelta(minutes=5):
        user.last_seen_at = now
        db.commit()
    request.state.user = user
    return user


def login_required(user: User | None = Depends(get_current_user)) -> User:
    if not user:
        raise NotAuthenticated()
    return user


def require_role(*roles: Role):
    def dep(user: User = Depends(login_required)) -> User:
        if user.role not in roles:
            raise HTTPException(403, "You do not have access to this page.")
        return user
    return dep


staff_required = require_role(Role.admin, Role.leader)
admin_required = require_role(Role.admin)
field_required = require_role(Role.field)
task_workflow_required = require_role(Role.field, Role.admin)


# value: True / False / a string describing a limited grant (truthy).
PERMISSIONS: list[tuple[str, str, dict[Role, bool | str]]] = [
    ("view_booths", "View booths", {Role.admin: "All", Role.leader: "Own constituencies", Role.field: "Own booths"}),
    ("create_task", "Create task", {Role.admin: True, Role.leader: True, Role.field: False}),
    ("complete_task", "Complete task", {Role.admin: True, Role.leader: True, Role.field: "Own tasks"}),
    ("assign_people", "Assign person to booths", {Role.admin: True, Role.leader: True, Role.field: False}),
    ("report_issue", "Report issue", {Role.admin: True, Role.leader: True, Role.field: True}),
    ("resolve_issue", "Resolve issue", {Role.admin: True, Role.leader: True, Role.field: True}),
    ("send_message", "Send message", {Role.admin: True, Role.leader: True, Role.field: True}),
    ("announce", "Publish announcements", {Role.admin: True, Role.leader: True, Role.field: "Own booths"}),
    ("view_reports", "View analytics", {Role.admin: True, Role.leader: "Own scope", Role.field: False}),
    ("export_data", "Export data", {Role.admin: True, Role.leader: "Own scope", Role.field: False}),
    ("view_audit", "View audit log", {Role.admin: True, Role.leader: "Own scope", Role.field: False}),
    ("manage_users", "Manage users & roles", {Role.admin: True, Role.leader: False, Role.field: False}),
    ("import_data", "Import booths & people", {Role.admin: True, Role.leader: False, Role.field: False}),
]
_PERM_INDEX = {key: grants for key, _label, grants in PERMISSIONS}


def can(user: User | None, capability: str) -> bool:
    return bool(user and _PERM_INDEX[capability].get(user.role))


def require_perm(capability: str):
    def dep(user: User = Depends(login_required)) -> User:
        if not can(user, capability):
            raise HTTPException(403, "You do not have permission to do that.")
        return user
    return dep


def csrf_token(request: Request) -> str:
    token = request.session.get("csrf")
    if not token:
        token = secrets.token_urlsafe(32)
        request.session["csrf"] = token
    return token


async def csrf_protect(request: Request) -> None:
    """App-wide dependency: every unsafe request must carry the session's CSRF token."""
    if request.method not in ("POST", "PUT", "PATCH", "DELETE"):
        return
    sent = request.headers.get("x-csrf-token")
    if not sent:
        form = await request.form()  # Starlette caches the parsed form for the endpoint
        sent = form.get("csrf_token")
    expected = request.session.get("csrf", "")
    if not sent or not expected or not hmac.compare_digest(str(sent), expected):
        raise HTTPException(403, "Your session expired. Please go back, refresh the page and try again.")
