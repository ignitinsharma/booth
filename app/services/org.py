"""Organisation setup and constituency creation."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..constants import AUDIT_ADMIN
from ..models import Constituency, Organisation, User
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
