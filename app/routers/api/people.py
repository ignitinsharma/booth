"""JSON API people routes."""
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session
from ...db import get_db
from ...models import User
from ...security import require_perm, staff_required
from ...labels import booth_label
from ...services import people as people_service
from ...services import scope
from ...timeutil import ago, when
from .schemas import (
    AssignBoothOut, AssignIn, AssignOptionsOut, AssignOut, AssignPersonOut, PersonBoothOut, PersonDetailOut,
    PeopleStatusCountsOut, PersonOut, PersonTaskOut, TempPasswordOut,
)
from .core import _feed_out


router = APIRouter()


@router.get("/people", response_model=list[PersonOut])
def people(user: User = Depends(staff_required), db: Session = Depends(get_db)):
    d = people_service.listing(db, user)
    visible = set(db.scalars(scope.booth_ids(user)))
    return [PersonOut(id=p.id, name=p.name, phone=p.phone, is_active=p.is_active,
                      can_toggle_active=people_service.can_toggle_active(db, user, p, visible),
                      booths=scope.person_booth_numbers(p, visible),
                      booths_label=booth_label(scope.person_booth_numbers(p, visible)),
                      tasks_done=d["task_counts"].get(p.id, (0, 0))[0],
                      tasks_total=d["task_counts"].get(p.id, (0, 0))[1], last_seen=ago(p.last_seen_at))
            for p in d["people"]]


@router.get("/people/status-counts", response_model=PeopleStatusCountsOut)
def people_status_counts(user: User = Depends(staff_required), db: Session = Depends(get_db)):
    return PeopleStatusCountsOut(**people_service.status_counts(db, user))


@router.get("/people/{person_id}", response_model=PersonDetailOut)
def person_detail(person_id: int, user: User = Depends(staff_required), db: Session = Depends(get_db)):
    person = scope.get_person(db, user, person_id)  # 404 outside the user's scope
    d = people_service.detail(db, user, person)
    visible_assignments = [a for a in person.assignments if a.booth_id in d["visible"]]
    visible_numbers = sorted(a.booth.number for a in visible_assignments)
    return PersonDetailOut(
        id=person.id, name=person.name, phone=person.phone, is_active=person.is_active,
        can_toggle_active=people_service.can_toggle_active(db, user, person, d["visible"]),
        last_seen=ago(person.last_seen_at), booths_label=booth_label(visible_numbers),
        booths=[PersonBoothOut(id=a.booth_id, number=a.booth.number, village=a.booth.village, is_contact=a.is_contact,
                               visible=True)
                for a in sorted(visible_assignments, key=lambda a: a.booth.number)],
        tasks=[PersonTaskOut(id=t.id, title=t.title, booth_number=t.booth.number, status=t.display_status,
                             due=when(t.due_at)) for t in d["tasks"]],
        tasks_done=d["done"],
        feed=[_feed_out(e) for e in d["feed"]])


@router.post("/people/{person_id}/booths/{booth_id}/remove", status_code=204)
def person_remove_booth(person_id: int, booth_id: int, user: User = Depends(require_perm("assign_people")),
                        db: Session = Depends(get_db)):
    person, booth = scope.get_person(db, user, person_id), scope.get_booth(db, user, booth_id)
    if people_service.remove_booth(db, user, person, booth):
        db.commit()
    return Response(status_code=204)


@router.post("/people/{person_id}/booths/{booth_id}/contact", status_code=204)
def person_make_contact(person_id: int, booth_id: int, user: User = Depends(require_perm("assign_people")),
                        db: Session = Depends(get_db)):
    person, booth = scope.get_person(db, user, person_id), scope.get_booth(db, user, booth_id)
    if people_service.make_contact(db, user, person, booth):
        db.commit()
    return Response(status_code=204)


@router.post("/people/{person_id}/active", status_code=204)
def person_toggle_active(person_id: int, user: User = Depends(require_perm("assign_people")),
                         db: Session = Depends(get_db)):
    people_service.toggle_active(db, user, scope.get_person(db, user, person_id))
    db.commit()
    return Response(status_code=204)


@router.post("/people/{person_id}/reset-password", response_model=TempPasswordOut)
def person_reset_password(person_id: int, user: User = Depends(require_perm("assign_people")),
                          db: Session = Depends(get_db)):
    password = people_service.reset_password(db, user, scope.get_person(db, user, person_id))
    db.commit()
    return TempPasswordOut(password=password)


@router.get("/assign/options", response_model=AssignOptionsOut)
def assign_options(user: User = Depends(require_perm("assign_people")), db: Session = Depends(get_db)):
    o = people_service.assign_options(db, user)
    return AssignOptionsOut(
        booths=[AssignBoothOut(id=b.id, number=b.number, village=b.village, covered=b.id in o["covered"])
                for b in o["booths"]],
        people=[AssignPersonOut(id=p.id, name=p.name, phone=p.phone, booth_ids=o["person_booths"][p.id])
                for p in o["people"]])


@router.post("/assign", response_model=AssignOut)
def assign(body: AssignIn, user: User = Depends(require_perm("assign_people")), db: Session = Depends(get_db)):
    try:
        person, numbers, password = people_service.assign(db, user, body.person_id, body.new_name, body.new_phone,
                                                          body.booth_ids, body.contact)
    except people_service.AssignError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return AssignOut(person_id=person.id, booths=numbers, temp_password=password)
