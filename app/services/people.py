"""Field people visible to a leader."""
from fastapi import HTTPException
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..constants import AUDIT_ADMIN, AUDIT_ASSIGN
from ..models import Assignment, AuditLog, Booth, Role, Task, TaskStatus, User
from .auth import normalise_phone
from ..security import hash_password, temp_password
from . import audit, scope


def listing(db: Session, user: User, q: str = "") -> dict:
    query = scope.people_query(user).options(selectinload(User.assignments).selectinload(Assignment.booth))
    q = q.strip()
    if q:
        query = query.where(or_(User.name.ilike(f"%{q}%"), User.phone.ilike(f"%{q}%")))
    people = list(db.scalars(query.order_by(User.name)))
    ids = [p.id for p in people]
    task_counts = {uid: (int(done or 0), int(total)) for uid, done, total in db.execute(
        select(Task.assignee_id, func.sum(case((Task.status == TaskStatus.done, 1), else_=0)), func.count())
        .where(Task.assignee_id.in_(ids), Task.booth_id.in_(scope.booth_ids(user)))
        .group_by(Task.assignee_id))}
    visible = set(db.scalars(scope.booth_ids(user)))
    multi = sum(1 for p in people if sum(a.booth_id in visible for a in p.assignments) > 1)
    return {"people": people, "task_counts": task_counts, "multi": multi, "q": q, "visible": visible}


def status_counts(db: Session, user: User) -> dict[str, int]:
    visible = scope.people_query(user).subquery()
    by_status = dict(db.execute(select(visible.c.is_active, func.count()).group_by(visible.c.is_active)).all())
    unassigned = db.scalar(select(func.count()).select_from(User).where(
        User.id.in_(scope.people_query(user).with_only_columns(User.id)),
        User.is_active.is_(True), ~User.assignments.any())) or 0
    return {"active": by_status.get(True, 0), "deactivated": by_status.get(False, 0),
            "unassigned_active": unassigned}


def detail(db: Session, user: User, person: User) -> dict:
    """A person's tasks, recent actions (only booths the viewer can see) and the viewer's visible booth ids."""
    tasks = list(db.scalars(select(Task).where(Task.assignee_id == person.id,
                                               Task.booth_id.in_(scope.booth_ids(user)))
                            .order_by(Task.status, Task.due_at)
                            .limit(30).options(selectinload(Task.booth))))
    visible = set(db.scalars(scope.booth_ids(user)))
    feed = audit.deduplicate_rows(db, user, list(db.scalars(
        select(AuditLog).where(AuditLog.actor_id == person.id,
                               or_(AuditLog.booth_id.in_(visible), AuditLog.booth_id.is_(None)))
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).limit(20)
        .options(selectinload(AuditLog.booth), selectinload(AuditLog.actor),
                 selectinload(AuditLog.daily_update)))), 10, person_id=person.id)
    return {"person": person, "tasks": tasks, "feed": feed, "visible": visible,
            "done": sum(1 for t in tasks if t.status == TaskStatus.done)}


def remove_booth(db: Session, actor: User, person: User, booth: Booth) -> bool:
    a = db.scalar(select(Assignment).where(Assignment.user_id == person.id, Assignment.booth_id == booth.id))
    if not a:
        return False
    db.delete(a)
    audit.log(db, actor, f"{person.name} removed from Booth {booth.number}", booth=booth, kind=AUDIT_ASSIGN)
    return True


def make_contact(db: Session, actor: User, person: User, booth: Booth) -> bool:
    found = False
    for a in booth.assignments:
        a.is_contact = a.user_id == person.id
        found = found or a.is_contact
    if found:
        audit.log(db, actor, f"{person.name} made point of contact for Booth {booth.number}", booth=booth,
                  kind=AUDIT_ASSIGN)
    return found


def toggle_active(db: Session, actor: User, person: User) -> None:
    if not can_toggle_active(db, actor, person):
        raise HTTPException(403, "You cannot change this person's account status")
    person.is_active = not person.is_active
    audit.log(db, actor, f"{person.name} {'reactivated' if person.is_active else 'deactivated'}", kind=AUDIT_ADMIN)


def can_toggle_active(db: Session, actor: User, person: User, visible_booth_ids: set[int] | None = None) -> bool:
    if actor.role == Role.admin:
        return person.organisation_id == actor.organisation_id and person.id != actor.id
    if actor.role != Role.leader or person.role != Role.field:
        return False
    if visible_booth_ids is not None:
        return any(a.booth_id in visible_booth_ids for a in person.assignments)
    return db.scalar(select(Assignment.id).where(
        Assignment.user_id == person.id, Assignment.booth_id.in_(scope.booth_ids(actor))).limit(1)) is not None


def reset_password(db: Session, actor: User, person: User) -> str:
    """Set and return a new temporary password (show it once)."""
    password = temp_password()
    person.password_hash = hash_password(password)
    audit.log(db, actor, f"Reset password for {person.name}", kind=AUDIT_ADMIN)
    return password


def assign_options(db: Session, user: User) -> dict:
    """Booths in scope (with coverage) and active field people (with their booth ids) for the assign screen."""
    booths = scope.booths(db, user)
    people = list(db.scalars(scope.people_query(user).where(User.is_active.is_(True)).order_by(User.name)
                             .options(selectinload(User.assignments))))
    covered = {a.booth_id for b in booths for a in b.assignments if a.user.is_active}
    visible = {b.id for b in booths}
    return {"booths": booths, "people": people, "covered": covered,
            "person_booths": {p.id: [a.booth_id for a in p.assignments if a.booth_id in visible] for p in people}}


class AssignError(ValueError):
    pass


def assign(db: Session, actor: User, person_id: int | None, new_name: str, new_phone: str, booth_ids: list[int],
           contact: str) -> tuple[User, list[int], str | None]:
    """Set which of the actor's booths a person covers, creating them if needed."""
    allowed = {b.id: b for b in scope.booths(db, actor)}
    if any(i not in allowed for i in booth_ids):
        raise HTTPException(404, "Booth not found")
    chosen = [allowed[i] for i in dict.fromkeys(booth_ids)]
    password = None
    if person_id:
        person = scope.get_person(db, actor, person_id)
    else:
        name, phone = new_name.strip(), normalise_phone(new_phone)
        if not name or len(phone) < 10:
            raise AssignError("Enter a name and a 10-digit phone number for the new person")
        if db.scalar(select(User).where(User.phone == phone)):
            raise AssignError(f"Someone with phone {phone} already exists — pick them from the list")
        password = temp_password()
        person = User(name=name, phone=phone, role=Role.field, password_hash=hash_password(password),
                      organisation=actor.organisation)
        db.add(person)
        db.flush()
        audit.log(db, actor, f"Added {name} as a field person", kind=AUDIT_ASSIGN)

    if person.role != Role.field:
        raise HTTPException(400, "Only field people can be assigned to booths")  # the UI never offers this

    current = {a.booth_id: a for a in person.assignments}
    chosen_ids = {b.id for b in chosen}
    added, removed = [], []
    for bid, a in list(current.items()):
        if bid in allowed and bid not in chosen_ids:
            removed.append(allowed[bid])
            person.assignments.remove(a)
    for b in chosen:
        if b.id not in current:
            person.assignments.append(Assignment(booth_id=b.id, booth=b))
            added.append(b)
    if contact != "none" and chosen:
        for b in (chosen[:1] if contact == "first" else chosen):
            for a in b.assignments:
                a.is_contact = False
            next(a for a in person.assignments if a.booth_id == b.id).is_contact = True
    for b in added:
        audit.log(db, actor, f"{person.name} assigned to Booth {b.number}", booth=b, kind=AUDIT_ASSIGN)
    for b in removed:
        audit.log(db, actor, f"{person.name} removed from Booth {b.number}", booth=b, kind=AUDIT_ASSIGN)
    return person, sorted(b.number for b in chosen), password
