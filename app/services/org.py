"""Organisation and constituencies (the admin Organisation page). Shared by the Jinja /admin page and the JSON API."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import Assignment, Booth, Constituency, Organisation, Role, User
from . import audit


class OrgError(ValueError):
    """A message to show the admin."""


def get_org(db: Session) -> Organisation:
    org = db.scalar(select(Organisation).limit(1))
    if not org:
        org = Organisation(name="Campaign team")
        db.add(org)
        db.flush()
    return org


def overview(db: Session) -> dict:
    """The organisation, its constituencies (name order) with booth counts, and overall totals."""
    org = get_org(db)
    rows = db.execute(select(Constituency, func.count(Booth.id)).outerjoin(Booth)
                      .group_by(Constituency.id).order_by(Constituency.name)).all()
    totals = {
        "constituencies": len(rows),
        "booths": db.scalar(select(func.count()).select_from(Booth)),
        "assignments": db.scalar(select(func.count()).select_from(Assignment)),
        "people": db.scalar(select(func.count()).select_from(User).where(User.role == Role.field)),
    }
    return {"org": org, "rows": rows, "totals": totals}


def rename(db: Session, user: User, name: str) -> Organisation:
    org = get_org(db)
    name = name.strip()[:200]
    if not name:
        raise OrgError("Enter a name for the organisation")
    if name != org.name:
        audit.log(db, user, f"Organisation renamed from {org.name} to {name}", kind="admin")
        org.name = name
    return org


def add_constituency(db: Session, user: User, name: str) -> Constituency:
    org = get_org(db)
    name = name.strip()[:200]
    if not name or db.scalar(select(Constituency).where(Constituency.organisation_id == org.id,
                                                        Constituency.name == name)):
        raise OrgError("Enter a new, unique constituency name")
    c = Constituency(organisation_id=org.id, name=name)
    db.add(c)
    audit.log(db, user, f"Constituency {name} added", kind="admin")
    db.flush()
    return c
