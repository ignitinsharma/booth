"""Who can see what. Every query for booths, tasks, issues or people goes through these."""
from fastapi import HTTPException
from sqlalchemy import Select, exists, or_, select
from sqlalchemy.orm import Session, selectinload

from ..models import Assignment, Booth, Constituency, Role, User, leader_constituencies


def org_filter(model, user: User):
    """The condition that keeps rows of an organisation-owned model inside the caller's organisation."""
    return model.organisation_id == user.organisation_id


def org_constituency_ids(user: User) -> Select:
    """A SELECT of the constituency ids inside the user's organisation."""
    return select(Constituency.id).where(org_filter(Constituency, user))


def org_user_ids(user: User) -> Select:
    """A SELECT of the user ids inside the user's organisation."""
    return select(User.id).where(org_filter(User, user))


def org_booth_ids(user: User) -> Select:
    """A SELECT of the booth ids inside the user's organisation."""
    return select(Booth.id).where(Booth.constituency_id.in_(org_constituency_ids(user)))


def booth_ids(user: User) -> Select:
    """A SELECT of the booth ids this user may see — use with .in_()."""
    if user.role == Role.admin:
        q = select(Booth.id)
    elif user.role == Role.leader:
        q = select(Booth.id).where(Booth.constituency_id.in_(
            select(leader_constituencies.c.constituency_id).where(leader_constituencies.c.user_id == user.id)))
    else:
        q = select(Booth.id).where(Booth.id.in_(
            select(Assignment.booth_id).where(Assignment.user_id == user.id)))
    return q.where(Booth.constituency_id.in_(org_constituency_ids(user)))


def booths(db: Session, user: User) -> list[Booth]:
    q = (select(Booth).where(Booth.id.in_(booth_ids(user))).order_by(Booth.number)
         .options(selectinload(Booth.assignments).selectinload(Assignment.user)))
    return list(db.scalars(q))


def get_booth(db: Session, user: User, booth_id: int) -> Booth:
    booth = db.scalar(select(Booth).where(Booth.id == booth_id, Booth.id.in_(booth_ids(user))))
    if not booth:
        raise HTTPException(404, "Booth not found")
    return booth


def people_query(user: User) -> Select:
    """Field people visible to a leader: anyone assigned inside their scope, plus anyone not yet assigned."""
    q = select(User).where(User.role == Role.field, User.organisation_id == user.organisation_id)
    if user.role == Role.admin:
        return q
    assigned_in_scope = exists().where(Assignment.user_id == User.id, Assignment.booth_id.in_(booth_ids(user)))
    unassigned = ~exists().where(Assignment.user_id == User.id)
    return q.where(or_(assigned_in_scope, unassigned))


def get_person(db: Session, user: User, person_id: int) -> User:
    person = db.scalar(people_query(user).where(User.id == person_id))
    if not person:
        raise HTTPException(404, "Person not found")
    return person


def person_booth_numbers(person: User, visible_ids: set[int]) -> list[int]:
    """Only the person's booths the viewer may see."""
    return sorted(a.booth.number for a in person.assignments if a.booth_id in visible_ids)
