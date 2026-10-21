"""Accounts for the admin People and roles page."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..constants import AUDIT_ADMIN
from ..models import Assignment, Constituency, Role, User
from .auth import normalise_phone
from ..security import hash_password, temp_password
from . import audit


class UserError(ValueError):
    """A message to show the admin."""


def listing(db: Session, user: User, role: str = "") -> dict:
    """The caller's organisation's accounts (role then name, at most 500), counts and constituencies."""
    q = select(User).where(User.organisation_id == user.organisation_id).options(
        selectinload(User.assignments).selectinload(Assignment.booth),
        selectinload(User.constituencies)).order_by(User.role, User.name)
    if role in Role.__members__:
        q = q.where(User.role == Role(role))
    return {
        "users": list(db.scalars(q.limit(500))),
        "counts": {r.value: n for r, n in db.execute(
            select(User.role, func.count()).where(User.organisation_id == user.organisation_id)
            .group_by(User.role))},
        "constituencies": list(db.scalars(select(Constituency)
                                          .where(Constituency.organisation_id == user.organisation_id)
                                          .order_by(Constituency.name))),
    }


def _constituencies(db: Session, actor: User, ids: list[int]) -> list[Constituency]:
    return list(db.scalars(select(Constituency).where(
        Constituency.id.in_(ids), Constituency.organisation_id == actor.organisation_id))) if ids else []


def create(db: Session, actor: User, *, name: str, phone: str, role: str,
           constituency_ids: list[int]) -> tuple[User, str]:
    """Create an account and return it with its temporary password (show it once)."""
    phone = normalise_phone(phone)
    if role not in Role.__members__ or not name.strip() or len(phone) < 10:
        raise UserError("Name, a 10-digit phone and a role are required")
    tenant = actor.organisation is not None and actor.organisation.is_tenant
    if tenant and role == Role.admin.value:
        raise UserError("Only supervisors and field workers can be created here")
    if db.scalar(select(User).where(User.phone == phone)):
        raise UserError(f"Phone {phone} is already registered")
    password = temp_password()
    new = User(name=name.strip()[:120], phone=phone, role=Role(role), password_hash=hash_password(password),
               organisation=actor.organisation)
    if new.role == Role.leader:
        new.constituencies = (list(db.scalars(select(Constituency).where(
            Constituency.organisation_id == actor.organisation_id))) if tenant
            else _constituencies(db, actor, constituency_ids))
    db.add(new)
    audit.log(db, actor, f"Account created for {new.name} ({role})", kind=AUDIT_ADMIN)
    db.flush()
    return new, password


def set_constituencies(db: Session, actor: User, target: User, constituency_ids: list[int]) -> None:
    if target.role != Role.leader:
        raise UserError("Only leaders have constituencies")
    target.constituencies = _constituencies(db, actor, constituency_ids)
    audit.log(db, actor, f"{target.name}'s constituencies set to "
              + (", ".join(c.name for c in target.constituencies) or "none"), kind=AUDIT_ADMIN)


def toggle_active(db: Session, actor: User, target: User) -> None:
    if target.id == actor.id:
        raise UserError("You cannot deactivate yourself")
    target.is_active = not target.is_active
    audit.log(db, actor, f"{target.name} {'reactivated' if target.is_active else 'deactivated'}", kind=AUDIT_ADMIN)
