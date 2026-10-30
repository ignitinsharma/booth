"""Who may start and manage conversations within an organisation."""

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..models import Assignment, Role, Thread, ThreadKind, User


def can_message(viewer: User, target: User) -> bool:
    return (viewer.id != target.id and viewer.organisation_id is not None
            and viewer.organisation_id == target.organisation_id and target.is_active)


def can_create_group(viewer: User) -> bool:
    return viewer.is_active


def can_manage_group(viewer: User, thread: Thread) -> bool:
    if thread.kind != ThreadKind.group:
        return False
    if thread.created_by == viewer.id:
        return True
    return (viewer.role == Role.admin and viewer.organisation_id is not None
            and (thread.creator is not None and thread.creator.organisation_id == viewer.organisation_id
                 or any(m.user.organisation_id == viewer.organisation_id for m in thread.members)))


def directory_for(db: Session, viewer: User) -> list[dict]:
    """All active colleagues, regardless of booth or role."""
    if viewer.organisation_id is None:
        return []
    people = db.scalars(select(User).where(User.organisation_id == viewer.organisation_id,
                                           User.is_active.is_(True), User.id != viewer.id)
                        .order_by(User.name, User.id)
                        .options(selectinload(User.assignments).selectinload(Assignment.booth)))
    return [
        {"id": person.id, "name": person.name, "phone": person.phone,
         "role": person.role.value, "booths": person.booth_numbers}
        for person in people
        if can_message(viewer, person)
    ]
