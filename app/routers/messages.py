from fastapi import APIRouter, Depends, Form, Request
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..models import Message, User
from ..security import require_perm, staff_required
from ..services import messaging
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
    o = messaging.new_options(db, user)
    return render(request, "leader/message_new.html",
                  {"booths": o["booths"], "people": o["people"], "to": to, "person_id": person, "booth_id": booth})


@router.post("/messages/new")
def send_new(request: Request, to: str = Form(...), body: str = Form(...), person_id: str = Form(""),
             booth_ids: list[int] = Form(default=[]),
             user: User = Depends(require_perm("send_message")), db: Session = Depends(get_db)):
    try:
        thread_id, label = messaging.send_new(db, user, to, body, to_int(person_id), booth_ids)
    except messaging.MessageError as e:
        flash(request, str(e), "err")
        return redirect(f"/messages/new?to={to}")
    db.commit()
    flash(request, f"Message sent to {label}")
    return redirect(f"/messages?thread={thread_id}" if thread_id else "/messages")


@router.post("/messages/{thread_id}")
def reply(request: Request, thread_id: int, body: str = Form(...),
          user: User = Depends(require_perm("send_message")), db: Session = Depends(get_db)):
    thread = messaging.get_thread(db, user, thread_id)
    if body.strip():
        messaging.post(db, thread, user, body)
        db.commit()
    return redirect(f"/messages?thread={thread.id}")
