"""Who can see what. Every query for booths, tasks, issues or people goes through these."""
from fastapi import HTTPException
from sqlalchemy import Select, exists, or_, select
from sqlalchemy.orm import Session, selectinload

from ..models import Assignment, Booth, Role, User, leader_constituencies


def booth_ids(user: User) -> Select:
    """A SELECT of the booth ids this user may see — use with .in_()."""
    if user.role == Role.admin:
        return select(Booth.id)
    if user.role == Role.leader:
        return select(Booth.id).where(Booth.constituency_id.in_(
            select(leader_constituencies.c.constituency_id).where(leader_constituencies.c.user_id == user.id)))
    return select(Assignment.booth_id).where(Assignment.user_id == user.id)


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
    q = select(User).where(User.role == Role.field)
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
