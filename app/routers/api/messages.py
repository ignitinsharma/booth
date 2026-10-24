"""JSON API messages routes."""
from datetime import timezone
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload
from ...constants import DELETED_USER
from ...config import settings
from ...db import get_db
from ...models import Message, User
from ...security import login_required, require_perm, staff_required
from ...labels import booth_label
from ...services import messaging
from ...timeutil import when
from .schemas import (
    MessageBoothOut, MessageOut, MessagePersonOut, NewMessageIn, NewMessageOptionsOut, NewMessageOut, ReplyIn,
    ThreadOut, ThreadSummaryOut,
)


router = APIRouter()


@router.get("/messages/new-options", response_model=NewMessageOptionsOut)
def new_message_options(user: User = Depends(staff_required), db: Session = Depends(get_db)):  # leader composer
    o = messaging.new_options(db, user)
    return NewMessageOptionsOut(
        booths=[MessageBoothOut(id=b.id, number=b.number, village=b.village, people=len(b.assignments))
                for b in o["booths"]],
        people=[MessagePersonOut(id=p.id, name=p.name, booths=booth_label(p.booth_numbers)) for p in o["people"]])


@router.post("/messages", response_model=NewMessageOut)
def new_message(body: NewMessageIn, user: User = Depends(staff_required), db: Session = Depends(get_db)):
    try:
        thread_id, label = messaging.send_new(db, user, body.to, body.body, body.person_id, body.booth_ids)
    except messaging.MessageError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return NewMessageOut(thread_id=thread_id, label=label)


@router.get("/messages/threads", response_model=list[ThreadSummaryOut])
def message_threads(user: User = Depends(login_required), db: Session = Depends(get_db)):
    """Everyone's inbox (leaders and the field app); messaging only returns conversations the user may see."""
    out = []
    for t in messaging.summaries(db, user):
        last = None
        if t.last:
            who = "You" if t.last.sender_id == user.id else (t.last.sender.first_name if t.last.sender else "")
            last = f"{who}: {t.last.body}"
        out.append(ThreadSummaryOut(id=t.thread.id, title=t.title, subtitle=t.subtitle, kind=t.thread.kind.value,
                                    booth_id=t.thread.booth_id, last=last, when=when(t.thread.last_message_at),
                                    unread=t.unread))
    db.commit()  # summaries may create booth threads lazily
    return out


@router.get("/messages/threads/{thread_id}", response_model=ThreadOut)
def message_thread(thread_id: int, user: User = Depends(login_required), db: Session = Depends(get_db)):
    t = messaging.get_thread(db, user, thread_id)  # 404 if not visible to the user
    msgs = list(db.scalars(select(Message).where(Message.thread_id == t.id).order_by(Message.created_at.desc())
                           .limit(100).options(selectinload(Message.sender))))
    msgs.reverse()
    title, subtitle = messaging.title_for(t, user)
    messaging.mark_read(db, t, user)
    db.commit()
    return ThreadOut(id=t.id, title=title, subtitle=subtitle, kind=t.kind.value, booth_id=t.booth_id,
                     timezone=settings.timezone,
                     messages=[MessageOut(id=m.id, body=m.body, sender=m.sender.name if m.sender else DELETED_USER,
                                          sender_id=m.sender_id, mine=m.sender_id == user.id, when=when(m.created_at),
                                          created_at=m.created_at.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z"))
                               for m in msgs])


@router.post("/messages/threads/{thread_id}", status_code=204)
def message_reply(thread_id: int, body: ReplyIn, user: User = Depends(require_perm("send_message")),
                  db: Session = Depends(get_db)):
    t = messaging.get_thread(db, user, thread_id)
    if body.body.strip():
        messaging.post(db, t, user, body.body)
        db.commit()
    return Response(status_code=204)
