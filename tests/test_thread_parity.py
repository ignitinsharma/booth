"""Compare batched inbox member counts with the previous per-thread reads."""
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models import Booth, Message, Role, Thread, ThreadKind, ThreadMember, User
from app.services import messaging
from app.timeutil import utcnow
from tests.conftest import FIELD
from tests.test_stats_parity import statement_count


def legacy_summaries(db: Session, user: User, limit: int = 50) -> list[messaging.ThreadSummary]:
    if user.role == Role.field:
        for booth in user.booths:
            messaging.booth_thread(db, booth)
        db.flush()
        condition = and_(messaging.visible_filter(user),
                         or_(Thread.kind == ThreadKind.booth, Thread.last_message_at.is_not(None),
                             Thread.kind == ThreadKind.group))
    else:
        condition = and_(messaging.visible_filter(user),
                         or_(Thread.kind == ThreadKind.group, Thread.last_message_at.is_not(None)))
    threads = list(db.scalars(
        select(Thread).where(condition)
        .order_by(Thread.last_message_at.desc().nulls_last(), Thread.id)
        .options(selectinload(Thread.members).selectinload(ThreadMember.user),
                 selectinload(Thread.booth).selectinload(Booth.assignments)).limit(limit)))
    ids = [thread.id for thread in threads]
    unread = messaging.unread_by_thread(db, user, ids)
    last_ids = select(func.max(Message.id)).where(Message.thread_id.in_(ids)).group_by(Message.thread_id)
    last = {message.thread_id: message for message in db.scalars(
        select(Message).where(Message.id.in_(last_ids)).options(selectinload(Message.sender)))}
    result = []
    for thread in threads:
        title, subtitle = messaging.title_for(thread, user)
        latest = last.get(thread.id)
        if thread.kind == ThreadKind.group:
            member = next(item for item in thread.members if item.user_id == user.id)
            if latest and member.joined_at and latest.created_at < member.joined_at:
                latest = None
            count = len(thread.members)
        elif thread.kind == ThreadKind.booth:
            count = len(messaging.members_for(db, thread))
        else:
            count = len(thread.members)
        result.append(messaging.ThreadSummary(thread, title, subtitle, latest, unread.get(thread.id, 0), count))
    return result


def test_batched_thread_members_match_previous_inbox(leader, field, admin, db, monkeypatch):
    def fetch(client, use_legacy: bool):
        with monkeypatch.context() as patch:
            if use_legacy:
                patch.setattr(messaging, "summaries", legacy_summaries)
            with statement_count() as count:
                response = client.get("/api/v1/messages/threads")
        assert response.status_code == 200
        return response.json(), count[0]

    # Create a message visible to the leader, so unread parity includes a positive count.
    field_threads = field.get("/api/v1/messages/threads").json()
    booth_thread = next(thread for thread in field_threads if thread["kind"] == "booth")
    thread = db.get(Thread, booth_thread["id"])
    previous_last = thread.last_message_at
    field_id = db.scalar(select(User.id).where(User.phone == FIELD))
    message = Message(thread_id=thread.id, sender_id=field_id, body="Thread parity", created_at=utcnow())
    db.add(message)
    thread.last_message_at = message.created_at
    db.commit()
    try:
        for client in (leader, field, admin):
            # Warm authentication state before comparing identical endpoint reads.
            assert client.get("/api/v1/messages/threads").status_code == 200
            old, old_count = fetch(client, True)
            new, new_count = fetch(client, False)
            assert new == old
            if client is leader:
                assert any(item["unread"] > 0 for item in old)
            if any(item["kind"] == "booth" for item in old):
                assert new_count < old_count, (old_count, new_count)
    finally:
        db.delete(message)
        thread.last_message_at = previous_last
        db.commit()
