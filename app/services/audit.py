from sqlalchemy import Select, and_, or_, select
from sqlalchemy.orm import Session

from ..constants import AUDIT_INFO
from ..models import AuditLog, Booth, Role, User
from . import scope


def log(db: Session, actor: User | None, action: str, booth: Booth | None = None, kind: str = AUDIT_INFO) -> None:
    """Record an action. The caller commits."""
    db.add(AuditLog(actor_id=actor.id if actor else None, booth_id=booth.id if booth else None,
                    kind=kind, action=action))


def visible(user: User) -> Select:
    q = select(AuditLog).order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
    if user.role == Role.admin:
        org_booths = scope.org_booth_ids(user)
        org_users = scope.org_user_ids(user)
        return q.where(or_(AuditLog.booth_id.in_(org_booths),
                           and_(AuditLog.booth_id.is_(None), AuditLog.actor_id.in_(org_users))))
    return q.where(or_(AuditLog.booth_id.in_(scope.booth_ids(user)), AuditLog.actor_id == user.id))
