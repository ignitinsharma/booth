"""Organisation and constituencies."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..constants import AUDIT_ADMIN
from ..models import Assignment, Booth, Constituency, Organisation, Role, User
from . import audit


class OrgError(ValueError):
    """A message to show the admin."""


def get_org(db: Session, user: User | None = None) -> Organisation:
    """The caller's organisation. Without a caller (CLI setup) fall back to the first row."""
    if user is not None and user.organisation is not None:
        return user.organisation
    org = db.scalar(select(Organisation).order_by(Organisation.id).limit(1))
    if not org:
        org = Organisation(name="Campaign team")
        db.add(org)
        db.flush()
    return org


def overview(db: Session, user: User) -> dict:
    """The caller's organisation, its constituencies (name order) with booth counts, and its totals."""
    org = get_org(db, user)
    constituency_ids = select(Constituency.id).where(Constituency.organisation_id == org.id)
    booth_ids = select(Booth.id).where(Booth.constituency_id.in_(constituency_ids))
    rows = db.execute(select(Constituency, func.count(Booth.id)).outerjoin(Booth)
                      .where(Constituency.organisation_id == org.id)
                      .group_by(Constituency.id).order_by(Constituency.name)).all()
    totals = {
        "constituencies": len(rows),
        "booths": db.scalar(select(func.count()).select_from(Booth).where(Booth.id.in_(booth_ids))),
        "assignments": db.scalar(select(func.count()).select_from(Assignment).where(
            Assignment.booth_id.in_(booth_ids))),
        "people": db.scalar(select(func.count()).select_from(User).where(
            User.role == Role.field, User.organisation_id == org.id)),
    }
    return {"org": org, "rows": rows, "totals": totals}


def rename(db: Session, user: User, name: str) -> Organisation:
    org = get_org(db, user)
    name = name.strip()[:200]
    if not name:
        raise OrgError("Enter a name for the organisation")
    if name != org.name:
        audit.log(db, user, f"Organisation renamed from {org.name} to {name}", kind=AUDIT_ADMIN)
        org.name = name
    return org


def add_constituency(db: Session, user: User, name: str) -> Constituency:
    org = get_org(db, user)
    name = name.strip()[:200]
    if not name or db.scalar(select(Constituency).where(Constituency.organisation_id == org.id,
                                                        Constituency.name == name)):
        raise OrgError("Enter a new, unique constituency name")
    c = Constituency(organisation_id=org.id, name=name)
    db.add(c)
    audit.log(db, user, f"Constituency {name} added", kind=AUDIT_ADMIN)
    db.flush()
    return c
