"""People and the core screen: assigning one person to one or more booths."""
import json

from fastapi import APIRouter, Depends, Form, HTTPException, Request
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..models import Assignment, AuditLog, Role, Task, TaskStatus, User
from ..security import hash_password, require_perm, staff_required, temp_password
from ..services import audit, scope
from ..web import flash, redirect, render, to_int
from .auth import normalise_phone

router = APIRouter()


@router.get("/people")
def people_list(request: Request, q: str = "", user: User = Depends(staff_required), db: Session = Depends(get_db)):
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
    return render(request, "leader/people.html",
                  {"people": people, "task_counts": task_counts, "multi": multi, "q": q})


@router.get("/people/{person_id}")
def person_detail(request: Request, person_id: int, user: User = Depends(staff_required),
                  db: Session = Depends(get_db)):
    person = scope.get_person(db, user, person_id)
    tasks = list(db.scalars(select(Task).where(Task.assignee_id == person.id)
                            .order_by(Task.status, Task.due_at).limit(30)))
    visible = set(db.scalars(scope.booth_ids(user)))
    feed = list(db.scalars(select(AuditLog).where(AuditLog.actor_id == person.id,
                                                  or_(AuditLog.booth_id.in_(visible), AuditLog.booth_id.is_(None)))
                           .order_by(AuditLog.created_at.desc()).limit(10)))
    return render(request, "leader/person.html", {
        "person": person, "tasks": tasks, "feed": feed, "visible": visible,
        "done": sum(1 for t in tasks if t.status == TaskStatus.done),
    })


@router.get("/assign")
def assign_form(request: Request, booth: int | None = None, person: int | None = None,
                user: User = Depends(require_perm("assign_people")), db: Session = Depends(get_db)):
    booths = scope.booths(db, user)
    people = list(db.scalars(scope.people_query(user).where(User.is_active.is_(True)).order_by(User.name)
                             .options(selectinload(User.assignments))))
    covered = {a.booth_id for b in booths for a in b.assignments}
    person_booths = {p.id: [a.booth_id for a in p.assignments] for p in people}
    selected = set(person_booths.get(person, [])) if person else ({booth} if booth else set())
    return render(request, "leader/assign.html", {
        "booths": booths, "people": people, "covered": covered, "selected": selected, "person_id": person,
        "person_booths_json": json.dumps(person_booths),
    })


@router.post("/assign")
def assign_save(request: Request, person_id: str = Form(""), new_name: str = Form(""), new_phone: str = Form(""),
                booth_ids: list[int] = Form(default=[]), contact: str = Form("none"),
                user: User = Depends(require_perm("assign_people")), db: Session = Depends(get_db)):
    allowed = {b.id: b for b in scope.booths(db, user)}
    chosen = [allowed[i] for i in dict.fromkeys(booth_ids) if i in allowed]
    pid = to_int(person_id)
    password = None
    if pid:
        person = scope.get_person(db, user, pid)
    else:
        name, phone = new_name.strip(), normalise_phone(new_phone)
        if not name or len(phone) < 10:
            flash(request, "Enter a name and a 10-digit phone number for the new person", "err")
            return redirect("/assign")
        if db.scalar(select(User).where(User.phone == phone)):
            flash(request, f"Someone with phone {phone} already exists — pick them from the list", "err")
            return redirect("/assign")
        password = temp_password()
        person = User(name=name, phone=phone, role=Role.field, password_hash=hash_password(password))
        db.add(person)
        db.flush()
        audit.log(db, user, f"Added {name} as a field person", kind="assign")

    if person.role != Role.field:
        raise HTTPException(400, "Only field people can be assigned to booths")

    # Only booths inside this leader's scope are touched; assignments elsewhere are left alone.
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
        targets = chosen[:1] if contact == "first" else chosen
        for b in targets:
            for a in b.assignments:
                a.is_contact = False
            a = next(a for a in person.assignments if a.booth_id == b.id)
            a.is_contact = True
    for b in added:
        audit.log(db, user, f"{person.name} assigned to Booth {b.number}", booth=b, kind="assign")
    for b in removed:
        audit.log(db, user, f"{person.name} removed from Booth {b.number}", booth=b, kind="assign")
    db.commit()
    numbers = sorted(b.number for b in chosen)
    msg = (f"{person.name} now covers {len(numbers)} booth{'s' if len(numbers) != 1 else ''}"
           + (": " + ", ".join(map(str, numbers)) if numbers else ""))
    flash(request, msg)
    if password:
        flash(request, f"Login for {person.name}: phone {person.phone}, temporary password {password} — "
                       "share it with them privately. It is shown only once.", "info")
    return redirect(f"/people/{person.id}")


@router.post("/people/{person_id}/booths/{booth_id}/remove")
def remove_booth(request: Request, person_id: int, booth_id: int,
                 user: User = Depends(require_perm("assign_people")), db: Session = Depends(get_db)):
    person = scope.get_person(db, user, person_id)
    booth = scope.get_booth(db, user, booth_id)
    a = db.scalar(select(Assignment).where(Assignment.user_id == person.id, Assignment.booth_id == booth.id))
    if a:
        db.delete(a)
        audit.log(db, user, f"{person.name} removed from Booth {booth.number}", booth=booth, kind="assign")
        db.commit()
        flash(request, f"Removed Booth {booth.number} from {person.name}")
    return redirect(f"/people/{person.id}")


@router.post("/people/{person_id}/booths/{booth_id}/contact")
def make_contact(request: Request, person_id: int, booth_id: int,
                 user: User = Depends(require_perm("assign_people")), db: Session = Depends(get_db)):
    person = scope.get_person(db, user, person_id)
    booth = scope.get_booth(db, user, booth_id)
    found = False
    for a in booth.assignments:
        a.is_contact = a.user_id == person.id
        found = found or a.is_contact
    if found:
        audit.log(db, user, f"{person.name} made point of contact for Booth {booth.number}", booth=booth,
                  kind="assign")
        db.commit()
        flash(request, f"{person.name} is now the point of contact for Booth {booth.number}")
    return redirect(f"/people/{person.id}")


@router.post("/people/{person_id}/active")
def toggle_active(request: Request, person_id: int, user: User = Depends(require_perm("assign_people")),
                  db: Session = Depends(get_db)):
    person = scope.get_person(db, user, person_id)
    person.is_active = not person.is_active
    audit.log(db, user, f"{person.name} {'reactivated' if person.is_active else 'deactivated'}", kind="admin")
    db.commit()
    flash(request, f"{person.name} {'reactivated' if person.is_active else 'deactivated'}")
    return redirect(f"/people/{person.id}")


@router.post("/people/{person_id}/reset-password")
def reset_password(request: Request, person_id: int, user: User = Depends(require_perm("assign_people")),
                   db: Session = Depends(get_db)):
    person = scope.get_person(db, user, person_id)
    password = temp_password()
    person.password_hash = hash_password(password)
    audit.log(db, user, f"Reset password for {person.name}", kind="admin")
    db.commit()
    flash(request, f"New temporary password for {person.name}: {password} — shown only once.", "info")
    return redirect(f"/people/{person.id}")
