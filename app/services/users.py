"""Accounts for the admin People and roles page."""
from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..constants import AUDIT_ADMIN
from ..models import Assignment, Constituency, Role, User
from ..names import normalize_name
from .auth import normalise_phone
from ..security import hash_password, temp_password
from . import audit, scope


class UserError(ValueError):
    """A message to show the admin."""


class DuplicateName(UserError):
    pass


NAME_USED = "This name is already used. Add a surname or a different name."


def _name_exists(db: Session, actor: User, normalized: str) -> bool:
    return db.scalar(select(User.id).where(
        scope.org_filter(User, actor), User.normalized_name == normalized).limit(1)) is not None


def name_exists(db: Session, actor: User, name: str) -> bool:
    return _name_exists(db, actor, normalize_name(name.strip()[:120]))


def listing(db: Session, user: User, role: str = "") -> dict:
    """The caller's organisation's accounts, counts and constituencies."""
    q = select(User).where(scope.org_filter(User, user)).options(
        selectinload(User.assignments).selectinload(Assignment.booth),
        selectinload(User.constituencies)).order_by(User.role, User.name)
    if role in Role.__members__:
        q = q.where(User.role == Role(role))
    grouped = list(db.execute(select(User.role, User.is_active, func.count()).where(
        scope.org_filter(User, user)).group_by(User.role, User.is_active)))
    return {
        "users": list(db.scalars(q)),
        "counts": {role.value: sum(n for r, _active, n in grouped if r == role) for role in Role},
        "status_counts": {
            "active": sum(n for _r, active, n in grouped if active),
            "deactivated": sum(n for _r, active, n in grouped if not active),
        },
        "role_counts_by_status": {
            status: {role.value: sum(n for r, active, n in grouped if r == role and active == expected)
                     for role in Role}
            for status, expected in (("active", True), ("deactivated", False))
        },
        "constituencies": list(db.scalars(select(Constituency)
                                          .where(scope.org_filter(Constituency, user))
                                          .order_by(Constituency.name))),
    }


def _constituencies(db: Session, actor: User, ids: list[int]) -> list[Constituency]:
    ids = list(dict.fromkeys(ids))
    rows = list(db.scalars(select(Constituency).where(
        Constituency.id.in_(ids), scope.org_filter(Constituency, actor)))) if ids else []
    if len(rows) != len(ids):
        raise HTTPException(404, "Constituency not found")
    return rows


def create(db: Session, actor: User, *, name: str, phone: str, role: str,
           constituency_ids: list[int]) -> tuple[User, str]:
    """Create an account and return it with its temporary password (show it once)."""
    name = name.strip()[:120]
    phone = normalise_phone(phone)
    if role not in Role.__members__ or not name or len(phone) < 10:
        raise UserError("Name, a 10-digit phone and a role are required")
    tenant = actor.organisation is not None and actor.organisation.is_tenant
    if tenant and role == Role.admin.value:
        raise UserError("Only supervisors and field workers can be created here")
    normalized = normalize_name(name)
    if db.get_bind().dialect.name == "postgresql":
        # One lock per organisation and normalized name closes the check/create race.
        db.execute(select(func.pg_advisory_xact_lock(actor.organisation_id, func.hashtext(normalized))))
    if _name_exists(db, actor, normalized):
        raise DuplicateName(NAME_USED)
    if db.scalar(select(User).where(User.phone == phone)):
        raise UserError(f"Phone {phone} is already registered")
    password = temp_password()
    new = User(name=name, phone=phone, role=Role(role), password_hash=hash_password(password),
               organisation=actor.organisation)
    if new.role == Role.leader:
        new.constituencies = (list(db.scalars(select(Constituency).where(
            scope.org_filter(Constituency, actor)))) if tenant
            else _constituencies(db, actor, constituency_ids))
    db.add(new)
    audit.log(db, actor, f"Account created for {new.name} ({role})", kind=AUDIT_ADMIN)
    db.flush()
    return new, password


def set_constituencies(db: Session, actor: User, target: User, constituency_ids: list[int]) -> None:
    if target.role != Role.leader:
        raise UserError("Only leaders have constituencies")
    provided = _constituencies(db, actor, constituency_ids)
    target.constituencies = (list(db.scalars(select(Constituency).where(
        scope.org_filter(Constituency, actor))))
        if actor.organisation is not None and actor.organisation.is_tenant else provided)
    audit.log(db, actor, f"{target.name}'s constituencies set to "
              + (", ".join(c.name for c in target.constituencies) or "none"), kind=AUDIT_ADMIN)


def toggle_active(db: Session, actor: User, target: User) -> None:
    if target.id == actor.id:
        raise UserError("You cannot deactivate yourself")
    if target.is_active and target.role == Role.admin:
        active_admins = db.scalar(select(func.count()).select_from(User).where(
            User.organisation_id == actor.organisation_id, User.role == Role.admin,
            User.is_active.is_(True))) or 0
        if active_admins <= 1:
            raise UserError("The last active admin cannot be deactivated")
    target.is_active = not target.is_active
    audit.log(db, actor, f"{target.name} {'reactivated' if target.is_active else 'deactivated'}", kind=AUDIT_ADMIN)
