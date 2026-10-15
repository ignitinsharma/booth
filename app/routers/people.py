"""People and the core screen: assigning one person to one or more booths."""
import json

from fastapi import APIRouter, Depends, Form, Request
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import User
from ..security import require_perm, staff_required
from ..services import people as people_service
from ..services import scope
from ..web import flash, redirect, render, to_int

router = APIRouter()


@router.get("/people")
def people_list(request: Request, q: str = "", user: User = Depends(staff_required), db: Session = Depends(get_db)):
    return render(request, "leader/people.html", people_service.listing(db, user, q))


@router.get("/people/{person_id}")
def person_detail(request: Request, person_id: int, user: User = Depends(staff_required),
                  db: Session = Depends(get_db)):
    person = scope.get_person(db, user, person_id)
    return render(request, "leader/person.html", people_service.detail(db, user, person))


@router.get("/assign")
def assign_form(request: Request, booth: int | None = None, person: int | None = None,
                user: User = Depends(require_perm("assign_people")), db: Session = Depends(get_db)):
    o = people_service.assign_options(db, user)
    selected = set(o["person_booths"].get(person, [])) if person else ({booth} if booth else set())
    return render(request, "leader/assign.html", {
        "booths": o["booths"], "people": o["people"], "covered": o["covered"], "selected": selected,
        "person_id": person, "person_booths_json": json.dumps(o["person_booths"]),
    })


@router.post("/assign")
def assign_save(request: Request, person_id: str = Form(""), new_name: str = Form(""), new_phone: str = Form(""),
                booth_ids: list[int] = Form(default=[]), contact: str = Form("none"),
                user: User = Depends(require_perm("assign_people")), db: Session = Depends(get_db)):
    try:
        person, numbers, password = people_service.assign(db, user, to_int(person_id), new_name, new_phone,
                                                          booth_ids, contact)
    except people_service.AssignError as e:
        flash(request, str(e), "err")
        return redirect("/assign")
    db.commit()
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
    if people_service.remove_booth(db, user, person, booth):
        db.commit()
        flash(request, f"Removed Booth {booth.number} from {person.name}")
    return redirect(f"/people/{person.id}")


@router.post("/people/{person_id}/booths/{booth_id}/contact")
def make_contact(request: Request, person_id: int, booth_id: int,
                 user: User = Depends(require_perm("assign_people")), db: Session = Depends(get_db)):
    person = scope.get_person(db, user, person_id)
    booth = scope.get_booth(db, user, booth_id)
    if people_service.make_contact(db, user, person, booth):
        db.commit()
        flash(request, f"{person.name} is now the point of contact for Booth {booth.number}")
    return redirect(f"/people/{person.id}")


@router.post("/people/{person_id}/active")
def toggle_active(request: Request, person_id: int, user: User = Depends(require_perm("assign_people")),
                  db: Session = Depends(get_db)):
    person = scope.get_person(db, user, person_id)
    people_service.toggle_active(db, user, person)
    db.commit()
    flash(request, f"{person.name} {'reactivated' if person.is_active else 'deactivated'}")
    return redirect(f"/people/{person.id}")


@router.post("/people/{person_id}/reset-password")
def reset_password(request: Request, person_id: int, user: User = Depends(require_perm("assign_people")),
                   db: Session = Depends(get_db)):
    person = scope.get_person(db, user, person_id)
    password = people_service.reset_password(db, user, person)
    db.commit()
    flash(request, f"New temporary password for {person.name}: {password} — shown only once.", "info")
    return redirect(f"/people/{person.id}")
