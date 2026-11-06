"""Booth, direct, and custom group conversations with per-user read markers."""
from dataclasses import dataclass

from fastapi import HTTPException
from sqlalchemy import and_, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from ..models import Assignment, Booth, Message, Role, Thread, ThreadKind, ThreadMember, User
from ..timeutil import utcnow
from . import message_policy, scope


def booth_thread(db: Session, booth: Booth) -> Thread:
    thread = db.scalar(select(Thread).where(Thread.booth_id == booth.id))
    if not thread:
        thread = Thread(kind=ThreadKind.booth, booth_id=booth.id)
        db.add(thread)
        db.flush()
    return thread


def direct_thread(db: Session, a: User, b: User) -> Thread:
    if not message_policy.can_message(a, b):
        raise HTTPException(404, "Person not found")
    key = f"{min(a.id, b.id)}-{max(a.id, b.id)}"
    thread = db.scalar(select(Thread).where(Thread.kind == ThreadKind.direct, Thread.direct_key == key))
    if thread:
        return thread
    try:
        with db.begin_nested():
            thread = Thread(kind=ThreadKind.direct, direct_key=key)
            thread.members = [ThreadMember(user_id=a.id), ThreadMember(user_id=b.id)]
            db.add(thread)
            db.flush()
    except IntegrityError:
        thread = db.scalar(select(Thread).where(Thread.kind == ThreadKind.direct, Thread.direct_key == key))
        if thread is None:
            raise
    return thread


class MessageError(ValueError):
    pass


def _group_name(name: str) -> str:
    name = name.strip()
    if not name or len(name) > 60:
        raise MessageError("Group name must be 1 to 60 characters")
    return name


def create_group(db: Session, creator: User, name: str, member_ids: list[int]) -> Thread:
    if not message_policy.can_create_group(creator):
        raise HTTPException(404, "Group not found")
    name = _group_name(name)
    ids = set(member_ids)
    if len(ids) < 2:
        raise MessageError("Choose at least two other members")
    people = list(db.scalars(select(User).where(User.id.in_(ids))))
    if len(people) != len(ids) or any(not message_policy.can_message(creator, p) for p in people):
        raise HTTPException(404, "Person not found")
    now = utcnow()
    thread = Thread(kind=ThreadKind.group, name=name, created_by=creator.id)
    thread.members = [ThreadMember(user_id=user_id, joined_at=now) for user_id in sorted(ids | {creator.id})]
    db.add(thread)
    db.flush()
    return thread


def _managed_group(db: Session, viewer: User, thread_id: int) -> Thread:
    thread = db.get(Thread, thread_id)
    if not thread or not message_policy.can_manage_group(viewer, thread):
        raise HTTPException(404, "Group not found")
    return thread


def rename_group(db: Session, viewer: User, thread_id: int, name: str) -> Thread:
    thread = _managed_group(db, viewer, thread_id)
    thread.name = _group_name(name)
    return thread


def add_members(db: Session, viewer: User, thread_id: int, user_ids: list[int]) -> Thread:
    thread = _managed_group(db, viewer, thread_id)
    ids = set(user_ids)
    people = list(db.scalars(select(User).where(User.id.in_(ids))))
    if len(people) != len(ids) or any(not message_policy.can_message(viewer, p) for p in people):
        raise HTTPException(404, "Person not found")
    existing = {m.user_id for m in thread.members}
    now = utcnow()
    for user_id in sorted(ids - existing):
        thread.members.append(ThreadMember(user_id=user_id, joined_at=now))
    db.flush()
    return thread


def remove_member(db: Session, viewer: User, thread_id: int, user_id: int) -> None:
    thread = db.get(Thread, thread_id)
    if not thread or thread.kind != ThreadKind.group:
        raise HTTPException(404, "Group not found")
    member = db.get(ThreadMember, (thread_id, user_id))
    if not member:
        raise HTTPException(404, "Member not found")
    if viewer.id != user_id and not message_policy.can_manage_group(viewer, thread):
        raise HTTPException(404, "Group not found")
    if viewer.id == user_id and not db.get(ThreadMember, (thread_id, viewer.id)):
        raise HTTPException(404, "Group not found")
    db.delete(member)
    db.flush()


def leave_group(db: Session, viewer: User, thread_id: int) -> None:
    remove_member(db, viewer, thread_id, viewer.id)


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


def visible_filter(user: User):
    """SQL predicate for conversations the user may see."""
    member_ids = select(ThreadMember.thread_id).where(ThreadMember.user_id == user.id)
    return or_(and_(Thread.kind == ThreadKind.booth, Thread.booth_id.in_(scope.booth_ids(user))),
               and_(Thread.kind.in_((ThreadKind.direct, ThreadKind.group)), Thread.id.in_(member_ids)))


def get_thread(db: Session, user: User, thread_id: int) -> Thread:
    thread = db.scalar(select(Thread).where(Thread.id == thread_id, visible_filter(user)))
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
    member_count: int


@dataclass
class ThreadSummaryBatch:
    items: list[ThreadSummary]
    created_booth_threads: bool


def members_for(db: Session, thread: Thread) -> list[User]:
    if thread.kind == ThreadKind.booth:
        assigned = [a.user for a in thread.booth.assignments]
        admins = list(db.scalars(select(User).where(User.organisation_id == thread.booth.constituency.organisation_id,
                                                    User.role == Role.admin)))
        return sorted({u.id: u for u in assigned + admins}.values(), key=lambda u: (u.name, u.id))
    return sorted((m.user for m in thread.members), key=lambda u: (u.name, u.id))


def title_for(thread: Thread, user: User) -> tuple[str, str]:
    if thread.kind == ThreadKind.group:
        count = len(thread.members)
        return thread.name or "Group", f"{count} members"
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


def summaries(db: Session, user: User, limit: int = 50) -> ThreadSummaryBatch:
    created_booth_threads = False
    if user.role == Role.field:
        # field people always see a thread for each of their booths
        booth_ids = [booth.id for booth in user.booths]
        if booth_ids:
            existing = set(db.scalars(select(Thread.booth_id).where(Thread.booth_id.in_(booth_ids))))
            missing = set(booth_ids) - existing
            if missing:
                db.add_all(Thread(kind=ThreadKind.booth, booth_id=booth_id) for booth_id in sorted(missing))
                db.flush()
                created_booth_threads = True
        cond = and_(visible_filter(user),
                    or_(Thread.kind == ThreadKind.booth, Thread.last_message_at.is_not(None),
                        Thread.kind == ThreadKind.group))
    else:
        cond = and_(visible_filter(user),
                    or_(Thread.kind == ThreadKind.group, Thread.last_message_at.is_not(None)))
    threads = list(db.scalars(
        select(Thread).where(cond)
        .order_by(Thread.last_message_at.desc().nulls_last(), Thread.id)
        .options(selectinload(Thread.members).joinedload(ThreadMember.user),
                 joinedload(Thread.booth).selectinload(Booth.assignments).joinedload(Assignment.user),
                 joinedload(Thread.booth).joinedload(Booth.constituency)).limit(limit)))
    org_ids = {t.booth.constituency.organisation_id for t in threads if t.kind == ThreadKind.booth}
    admin_ids: dict[int, set[int]] = {org_id: set() for org_id in org_ids}
    if org_ids:
        for org_id, user_id in db.execute(select(User.organisation_id, User.id).where(
                User.organisation_id.in_(org_ids), User.role == Role.admin)):
            admin_ids[org_id].add(user_id)
    ids = [t.id for t in threads]
    unread = unread_by_thread(db, user, ids)
    last_ids = select(func.max(Message.id)).where(Message.thread_id.in_(ids)).group_by(Message.thread_id)
    last = {m.thread_id: m for m in db.scalars(select(Message).where(Message.id.in_(last_ids))
                                                .options(joinedload(Message.sender)))}
    out = []
    for t in threads:
        title, subtitle = title_for(t, user)
        latest = last.get(t.id)
        if t.kind == ThreadKind.group:
            member = next(m for m in t.members if m.user_id == user.id)
            if latest and member.joined_at and latest.created_at < member.joined_at:
                latest = None
            count = len(t.members)
        elif t.kind == ThreadKind.booth:
            count = len({a.user.id for a in t.booth.assignments} |
                        admin_ids[t.booth.constituency.organisation_id])
        else:
            count = len(t.members)
        out.append(ThreadSummary(t, title, subtitle, latest, unread.get(t.id, 0), count))
    return ThreadSummaryBatch(out, created_booth_threads)


def unread_by_thread(db: Session, user: User, thread_ids: list[int] | None = None) -> dict[int, int]:
    q = (select(Message.thread_id, func.count())
         .join(Thread, Thread.id == Message.thread_id)
         .outerjoin(ThreadMember, and_(ThreadMember.thread_id == Message.thread_id, ThreadMember.user_id == user.id))
         .where(Message.sender_id != user.id, visible_filter(user),
                or_(ThreadMember.last_read_at.is_(None), Message.created_at > ThreadMember.last_read_at),
                or_(Thread.kind != ThreadKind.group, ThreadMember.joined_at.is_(None),
                    Message.created_at >= ThreadMember.joined_at))
         .group_by(Message.thread_id))
    if thread_ids is not None:
        q = q.where(Message.thread_id.in_(thread_ids))
    return {tid: n for tid, n in db.execute(q)}


def unread_total(db: Session, user: User) -> int:
    return sum(unread_by_thread(db, user).values())
