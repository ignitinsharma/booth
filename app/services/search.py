"""Staff search across booths, people and issues, limited to the user's scope.
Used by the Jinja /search page and GET /api/v1/search."""
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from ..models import Assignment, Booth, Issue, User
from . import scope

LIMIT = 20
MAX_INT = 2**31 - 1  # Postgres INTEGER; a phone number must not be compared with booth number / issue id


def run(db: Session, user: User, q: str) -> dict:
    q = q.strip()
    if not q:
        return {"q": q, "booths": [], "people": [], "issues": []}
    like = f"%{q}%"
    ids = scope.booth_ids(user)

    booth_cond = [Booth.village.ilike(like)]
    if q.isdigit() and int(q) <= MAX_INT:
        booth_cond.append(Booth.number == int(q))
    booths = db.scalars(
        select(Booth).where(Booth.id.in_(ids), or_(*booth_cond)).order_by(Booth.number).limit(LIMIT)
        .options(selectinload(Booth.constituency), selectinload(Booth.assignments)))

    people = db.scalars(
        scope.people_query(user).where(or_(User.name.ilike(like), User.phone.ilike(like))).order_by(User.name)
        .limit(LIMIT).options(selectinload(User.assignments).selectinload(Assignment.booth)))

    issue_cond = [Issue.text.ilike(like)]
    if q.lstrip("#").isdigit() and int(q.lstrip("#")) <= MAX_INT:
        issue_cond.append(Issue.id == int(q.lstrip("#")))
    issues = db.scalars(
        select(Issue).where(Issue.booth_id.in_(ids), or_(*issue_cond)).order_by(Issue.created_at.desc())
        .limit(LIMIT).options(selectinload(Issue.booth), selectinload(Issue.reported_by)))

    return {"q": q, "booths": list(booths), "people": list(people), "issues": list(issues)}
