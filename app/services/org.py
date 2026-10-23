"""Organisation and constituencies."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..constants import AUDIT_ADMIN
from ..models import Assignment, Booth, Constituency, Organisation, Role, User
from . import audit, scope


class OrgError(ValueError):
    """A message to show the admin."""


def get_org(db: Session, user: User | None = None) -> Organisation:
    """The caller's organisation, or a non-tenant organisation for CLI setup."""
    if user is not None:
        if user.organisation is None:
            raise OrgError("Account has no organisation")
        return user.organisation
    org = db.scalar(select(Organisation).where(Organisation.is_tenant.is_(False))
                    .order_by(Organisation.id).limit(1))
    if not org:
        org = Organisation(name="Campaign team")
        db.add(org)
        db.flush()
    return org


def overview(db: Session, user: User) -> dict:
    """The caller's organisation, its constituencies (name order) with booth counts, and its totals."""
    org = get_org(db, user)
    constituency_ids = scope.org_constituency_ids(user)
    booth_ids = select(Booth.id).where(Booth.constituency_id.in_(constituency_ids))
    rows = db.execute(select(Constituency, func.count(Booth.id)).outerjoin(Booth)
                      .where(scope.org_filter(Constituency, user))
                      .group_by(Constituency.id).order_by(Constituency.name)).all()
    covered = db.scalar(select(func.count(func.distinct(Assignment.booth_id)))
                        .select_from(Assignment).join(User, User.id == Assignment.user_id)
                        .where(Assignment.booth_id.in_(booth_ids), scope.org_filter(User, user),
                               User.role == Role.field, User.is_active.is_(True))) or 0
    total_booths = db.scalar(select(func.count()).select_from(Booth).where(Booth.id.in_(booth_ids))) or 0
    active_field = select(User.id).where(scope.org_filter(User, user), User.role == Role.field,
                                         User.is_active.is_(True)).subquery()
    assigned_field_ids = select(Assignment.user_id).where(Assignment.booth_id.in_(booth_ids))
    totals = {
        "constituencies": len(rows),
        "booths": total_booths,
        "covered_booths": covered,
        "uncovered_booths": total_booths - covered,
        "coverage_percent": round(100 * covered / total_booths) if total_booths else None,
        "assignments": db.scalar(select(func.count()).select_from(Assignment).where(
            Assignment.booth_id.in_(booth_ids))),
        "people": db.scalar(select(func.count()).select_from(User).where(
            User.role == Role.field, scope.org_filter(User, user))),
        "active_field_people": db.scalar(select(func.count()).select_from(active_field)),
        "inactive_field_people": db.scalar(select(func.count()).select_from(User).where(
            User.role == Role.field, User.is_active.is_(False), scope.org_filter(User, user))),
        "unassigned_field_people": db.scalar(select(func.count()).select_from(active_field).where(
            active_field.c.id.not_in(assigned_field_ids))),
        "supervisors": db.scalar(select(func.count()).select_from(User).where(
            User.role == Role.leader, scope.org_filter(User, user))),
    }
    return {"org": org, "rows": rows, "totals": totals}


def rename(db: Session, user: User, name: str) -> Organisation:
    org = get_org(db, user)
    name = name.strip()[:200]
    if not name:
        raise OrgError("Enter a name for the organisation")
    if org.is_tenant:
        raise OrgError("This workspace's name cannot be changed")
    if name != org.name:
        audit.log(db, user, f"Organisation renamed from {org.name} to {name}", kind=AUDIT_ADMIN)
        org.name = name
    return org


def add_constituency(db: Session, user: User, name: str) -> Constituency:
    org = get_org(db, user)
    if org.is_tenant:
        raise OrgError("This workspace is limited to its single constituency")
    name = name.strip()[:200]
    if not name or db.scalar(select(Constituency).where(scope.org_filter(Constituency, user),
                                                        Constituency.name == name)):
        raise OrgError("Enter a new, unique constituency name")
    c = Constituency(organisation_id=org.id, name=name)
    db.add(c)
    audit.log(db, user, f"Constituency {name} added", kind=AUDIT_ADMIN)
    db.flush()
    return c
