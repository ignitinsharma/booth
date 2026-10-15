"""Field people visible to a leader. Used by the Jinja /people page and GET /api/v1/people."""
from fastapi import HTTPException
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..models import Assignment, AuditLog, Booth, Role, Task, TaskStatus, User
from ..routers.auth import normalise_phone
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
        .where(Task.assignee_id.in_(ids)).group_by(Task.assignee_id))}
    multi = sum(1 for p in people if len(p.assignments) > 1)
    return {"people": people, "task_counts": task_counts, "multi": multi, "q": q}


def detail(db: Session, user: User, person: User) -> dict:
    """A person's tasks, recent actions (only booths the viewer can see) and the viewer's visible booth ids."""
    tasks = list(db.scalars(select(Task).where(Task.assignee_id == person.id).order_by(Task.status, Task.due_at)
                            .limit(30).options(selectinload(Task.booth))))
    visible = set(db.scalars(scope.booth_ids(user)))
    feed = list(db.scalars(select(AuditLog).where(AuditLog.actor_id == person.id,
                                                  or_(AuditLog.booth_id.in_(visible), AuditLog.booth_id.is_(None)))
                           .order_by(AuditLog.created_at.desc()).limit(10)
                           .options(selectinload(AuditLog.booth), selectinload(AuditLog.actor))))
    return {"person": person, "tasks": tasks, "feed": feed, "visible": visible,
            "done": sum(1 for t in tasks if t.status == TaskStatus.done)}


# ── leader actions (shared by the Jinja forms and the JSON API; the caller commits) ──

def remove_booth(db: Session, actor: User, person: User, booth: Booth) -> bool:
    a = db.scalar(select(Assignment).where(Assignment.user_id == person.id, Assignment.booth_id == booth.id))
    if not a:
        return False
    db.delete(a)
    audit.log(db, actor, f"{person.name} removed from Booth {booth.number}", booth=booth, kind="assign")
    return True


def make_contact(db: Session, actor: User, person: User, booth: Booth) -> bool:
    found = False
    for a in booth.assignments:
        a.is_contact = a.user_id == person.id
        found = found or a.is_contact
    if found:
        audit.log(db, actor, f"{person.name} made point of contact for Booth {booth.number}", booth=booth,
                  kind="assign")
    return found


def toggle_active(db: Session, actor: User, person: User) -> None:
    person.is_active = not person.is_active
    audit.log(db, actor, f"{person.name} {'reactivated' if person.is_active else 'deactivated'}", kind="admin")


def reset_password(db: Session, actor: User, person: User) -> str:
    """Set and return a new temporary password (show it once)."""
    password = temp_password()
    person.password_hash = hash_password(password)
    audit.log(db, actor, f"Reset password for {person.name}", kind="admin")
    return password


def assign_options(db: Session, user: User) -> dict:
    """Booths in scope (with coverage) and active field people (with their booth ids) for the assign screen."""
    booths = scope.booths(db, user)
    people = list(db.scalars(scope.people_query(user).where(User.is_active.is_(True)).order_by(User.name)
                             .options(selectinload(User.assignments))))
    covered = {a.booth_id for b in booths for a in b.assignments}
    return {"booths": booths, "people": people, "covered": covered,
            "person_booths": {p.id: [a.booth_id for a in p.assignments] for p in people}}


class AssignError(ValueError):
    pass


def assign(db: Session, actor: User, person_id: int | None, new_name: str, new_phone: str, booth_ids: list[int],
           contact: str) -> tuple[User, list[int], str | None]:
    """Set which of the actor's booths a person covers (creating the person if person_id is None).
    Booths outside the actor's scope are left alone. Returns (person, booth numbers chosen, temp password or None).
    Raises AssignError with a user-facing message. The caller commits."""
    allowed = {b.id: b for b in scope.booths(db, actor)}
    chosen = [allowed[i] for i in dict.fromkeys(booth_ids) if i in allowed]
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
        person = User(name=name, phone=phone, role=Role.field, password_hash=hash_password(password))
        db.add(person)
        db.flush()
        audit.log(db, actor, f"Added {name} as a field person", kind="assign")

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
        audit.log(db, actor, f"{person.name} assigned to Booth {b.number}", booth=b, kind="assign")
    for b in removed:
        audit.log(db, actor, f"{person.name} removed from Booth {b.number}", booth=b, kind="assign")
    return person, sorted(b.number for b in chosen), password
