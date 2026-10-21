"""Booth threads and direct threads, with per-user read markers."""
from dataclasses import dataclass

from fastapi import HTTPException
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..constants import AUDIT_MESSAGE
from ..models import Assignment, Booth, Message, Role, Thread, ThreadKind, ThreadMember, User
from ..timeutil import utcnow
from . import audit, scope


def booth_thread(db: Session, booth: Booth) -> Thread:
    thread = db.scalar(select(Thread).where(Thread.booth_id == booth.id))
    if not thread:
        thread = Thread(kind=ThreadKind.booth, booth_id=booth.id)
        db.add(thread)
        db.flush()
    return thread


def direct_thread(db: Session, a: User, b: User) -> Thread:
    mine = select(ThreadMember.thread_id).where(ThreadMember.user_id == a.id)
    theirs = select(ThreadMember.thread_id).where(ThreadMember.user_id == b.id)
    thread = db.scalar(select(Thread).where(Thread.kind == ThreadKind.direct, Thread.id.in_(mine),
                                            Thread.id.in_(theirs)))
    if not thread:
        thread = Thread(kind=ThreadKind.direct)
        thread.members = [ThreadMember(user_id=a.id), ThreadMember(user_id=b.id)]
        db.add(thread)
        db.flush()
    return thread


def _marker(db: Session, thread: Thread, user: User) -> ThreadMember:
    m = db.get(ThreadMember, (thread.id, user.id))
    if not m:
        m = ThreadMember(thread_id=thread.id, user_id=user.id)
        db.add(m)
    return m


def mark_read(db: Session, thread: Thread, user: User) -> None:
    _marker(db, thread, user).last_read_at = utcnow()


def post(db: Session, thread: Thread, sender: User, body: str) -> Message:
    msg = Message(thread_id=thread.id, sender_id=sender.id, body=body.strip())
    db.add(msg)
    thread.last_message_at = msg.created_at = utcnow()
    mark_read(db, thread, sender)
    return msg


def send_direct(db: Session, sender: User, recipient: User, body: str) -> Message:
    return post(db, direct_thread(db, sender, recipient), sender, body)


def _visible_filter(user: User):
    direct_ids = select(ThreadMember.thread_id).where(ThreadMember.user_id == user.id)
    return or_(and_(Thread.kind == ThreadKind.booth, Thread.booth_id.in_(scope.booth_ids(user))),
               and_(Thread.kind == ThreadKind.direct, Thread.id.in_(direct_ids)))


def get_thread(db: Session, user: User, thread_id: int) -> Thread:
    thread = db.scalar(select(Thread).where(Thread.id == thread_id, _visible_filter(user)))
    if not thread:
        raise HTTPException(404, "Conversation not found")
    return thread


@dataclass
class ThreadSummary:
    thread: Thread
    title: str
    subtitle: str
    last: Message | None
    unread: int


def title_for(thread: Thread, user: User) -> tuple[str, str]:
    if thread.kind == ThreadKind.booth:
        b = thread.booth
        n = len(b.assignments)
        return f"Booth {b.number} team", f"{n} {'person' if n == 1 else 'people'} assigned · {b.village}"
    other = next((m.user for m in thread.members if m.user_id != user.id), None)
    if not other:
        return "Conversation", ""
    if user.role == Role.field and other.is_staff:
        return other.name, "Your leader"
    return other.name, other.phone


def summaries(db: Session, user: User, limit: int = 50) -> list[ThreadSummary]:
    if user.role == Role.field:
        # field people always see a thread for each of their booths
        for b in user.booths:
            booth_thread(db, b)
        db.flush()
        cond = _visible_filter(user)
    else:
        cond = and_(_visible_filter(user), Thread.last_message_at.is_not(None))
    threads = list(db.scalars(
        select(Thread).where(cond)
        .order_by(Thread.last_message_at.desc().nulls_last(), Thread.id)
        .options(selectinload(Thread.members).selectinload(ThreadMember.user),
                 selectinload(Thread.booth).selectinload(Booth.assignments)).limit(limit)))
    ids = [t.id for t in threads]
    unread = unread_by_thread(db, user, ids)
    last_ids = select(func.max(Message.id)).where(Message.thread_id.in_(ids)).group_by(Message.thread_id)
    last = {m.thread_id: m for m in db.scalars(select(Message).where(Message.id.in_(last_ids))
                                                .options(selectinload(Message.sender)))}
    out = []
    for t in threads:
        title, subtitle = title_for(t, user)
        out.append(ThreadSummary(t, title, subtitle, last.get(t.id), unread.get(t.id, 0)))
    return out


def unread_by_thread(db: Session, user: User, thread_ids: list[int] | None = None) -> dict[int, int]:
    q = (select(Message.thread_id, func.count())
         .join(Thread, Thread.id == Message.thread_id)
         .outerjoin(ThreadMember, and_(ThreadMember.thread_id == Message.thread_id, ThreadMember.user_id == user.id))
         .where(Message.sender_id != user.id, _visible_filter(user),
                or_(ThreadMember.last_read_at.is_(None), Message.created_at > ThreadMember.last_read_at))
         .group_by(Message.thread_id))
    if thread_ids is not None:
        q = q.where(Message.thread_id.in_(thread_ids))
    return {tid: n for tid, n in db.execute(q)}


def unread_total(db: Session, user: User) -> int:
    return sum(unread_by_thread(db, user).values())


class MessageError(ValueError):
    pass


def send_new(db: Session, user: User, to: str, body: str, person_id: int | None,
             booth_ids: list[int]) -> tuple[int | None, str]:
    """Send one message to a person or booth team; returns (thread id, label)."""
    body = body.strip()
    if not body:
        raise MessageError("Write a message first")
    if to == "person":
        if not person_id:
            raise MessageError("Choose who to send to")
        person = scope.get_person(db, user, person_id)
        thread = direct_thread(db, user, person)
        post(db, thread, user, body)
        audit.log(db, user, f"Messaged {person.name}", kind=AUDIT_MESSAGE)
        return thread.id, person.name

    allowed = {b.id: b for b in scope.booths(db, user)}
    if to == "everyone":
        targets = list(allowed.values())
    else:
        requested = list(dict.fromkeys(booth_ids))
        if any(i not in allowed for i in requested):
            raise HTTPException(404, "Booth not found")
        targets = [allowed[i] for i in requested]
        if to == "booth":
            targets = targets[:1]
    if not targets:
        raise MessageError("Choose at least one booth")
    last = None
    for b in targets:
        last = booth_thread(db, b)
        post(db, last, user, body)
    label = f"Booth {targets[0].number} team" if len(targets) == 1 else f"{len(targets)} booth teams"
    audit.log(db, user, f"Messaged {label}", booth=targets[0] if len(targets) == 1 else None, kind=AUDIT_MESSAGE)
    return (last.id if len(targets) == 1 else None), label


def new_options(db: Session, user: User) -> dict:
    """Booths and active people the user can message."""
    people = list(db.scalars(scope.people_query(user).where(User.is_active.is_(True)).order_by(User.name)
                             .options(selectinload(User.assignments).selectinload(Assignment.booth))))
    return {"booths": scope.booths(db, user), "people": people}
