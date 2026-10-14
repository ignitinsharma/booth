from fastapi import APIRouter, Depends, Form, Request
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..models import Message, User
from ..security import require_perm, staff_required
from ..services import audit, messaging, scope
from ..web import flash, redirect, render, to_int

router = APIRouter()


@router.get("/messages")
def inbox(request: Request, thread: int | None = None, user: User = Depends(staff_required),
          db: Session = Depends(get_db)):
    threads = messaging.summaries(db, user)
    current = None
    msgs = []
    if thread:
        current = messaging.get_thread(db, user, thread)
    elif threads:
        current = threads[0].thread
    title = subtitle = ""
    if current:
        msgs = list(db.scalars(select(Message).where(Message.thread_id == current.id)
                               .order_by(Message.created_at.desc()).limit(100).options(selectinload(Message.sender))))
        msgs.reverse()
        title, subtitle = messaging.title_for(current, user)
        messaging.mark_read(db, current, user)
        db.commit()
    return render(request, "leader/messages.html", {
        "threads": threads, "current": current, "msgs": msgs, "title": title, "subtitle": subtitle})


@router.get("/messages/new")
def new_form(request: Request, to: str = "booth", person: int | None = None, booth: int | None = None,
             user: User = Depends(require_perm("send_message")), db: Session = Depends(get_db)):
    booths = scope.booths(db, user)
    people = list(db.scalars(scope.people_query(user).where(User.is_active.is_(True)).order_by(User.name)))
    return render(request, "leader/message_new.html",
                  {"booths": booths, "people": people, "to": to, "person_id": person, "booth_id": booth})


@router.post("/messages/new")
def send_new(request: Request, to: str = Form(...), body: str = Form(...), person_id: str = Form(""),
             booth_ids: list[int] = Form(default=[]),
             user: User = Depends(require_perm("send_message")), db: Session = Depends(get_db)):
    body = body.strip()
    if not body:
        flash(request, "Write a message first", "err")
        return redirect("/messages/new")
    if to == "person":
        pid = to_int(person_id)
        if not pid:
            flash(request, "Choose who to send to", "err")
            return redirect("/messages/new?to=person")
        person = scope.get_person(db, user, pid)
        thread = messaging.direct_thread(db, user, person)
        messaging.post(db, thread, user, body)
        audit.log(db, user, f"Messaged {person.name}", kind="message")
        db.commit()
        flash(request, f"Message sent to {person.name}")
        return redirect(f"/messages?thread={thread.id}")

    allowed = {b.id: b for b in scope.booths(db, user)}
    if to == "everyone":
        targets = list(allowed.values())
    else:
        targets = [allowed[i] for i in dict.fromkeys(booth_ids) if i in allowed]
        if to == "booth":
            targets = targets[:1]
    if not targets:
        flash(request, "Choose at least one booth", "err")
        return redirect(f"/messages/new?to={to}")
    last = None
    for b in targets:
        last = messaging.booth_thread(db, b)
        messaging.post(db, last, user, body)
    label = f"Booth {targets[0].number} team" if len(targets) == 1 else f"{len(targets)} booth teams"
    audit.log(db, user, f"Messaged {label}", booth=targets[0] if len(targets) == 1 else None, kind="message")
    db.commit()
    flash(request, f"Message sent to {label}")
    return redirect(f"/messages?thread={last.id}" if len(targets) == 1 else "/messages")


@router.post("/messages/{thread_id}")
def reply(request: Request, thread_id: int, body: str = Form(...),
          user: User = Depends(require_perm("send_message")), db: Session = Depends(get_db)):
    thread = messaging.get_thread(db, user, thread_id)
    if body.strip():
        messaging.post(db, thread, user, body)
        db.commit()
    return redirect(f"/messages?thread={thread.id}")
