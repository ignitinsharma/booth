"""Field people visible to a leader. Used by the Jinja /people page and GET /api/v1/people."""
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..models import Assignment, AuditLog, Booth, Task, TaskStatus, User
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
