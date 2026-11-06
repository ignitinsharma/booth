"""JSON API messages routes."""
from datetime import date, timedelta, timezone
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload
from ...constants import DELETED_USER
from ...config import settings
from ...db import get_db
from ...models import Booth, Message, Role, Thread, ThreadKind, ThreadMember, User
from ...security import login_required, require_perm
from ...services import message_policy, messaging, scope, summaries
from ...timeutil import organisation_today, when
from .schemas import (
    AddGroupMembersIn, CreateGroupIn, MessageDirectoryOut, MessageOut, OpenDirectIn, RenameGroupIn, ReplyIn,
    SummaryItemOut, SummariesOut, ThreadIdOut, ThreadMemberOut, ThreadOut, ThreadSummaryOut,
)


router = APIRouter()


def _utc(dt):
    return dt.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z") if dt else None


def _phone(thread, user):
    if thread.kind != ThreadKind.direct:
        return None
    other = next((m.user for m in thread.members if m.user_id != user.id), None)
    return other.phone if other else None


def _direct_person_id(thread, user):
    if thread.kind != ThreadKind.direct:
        return None
    return next((m.user_id for m in thread.members if m.user_id != user.id), None)


@router.get("/messages/directory", response_model=MessageDirectoryOut)
def message_directory(user: User = Depends(login_required), db: Session = Depends(get_db)):
    booths = list(db.scalars(select(Booth).where(Booth.id.in_(scope.booth_ids(user))).order_by(Booth.number)))
    return {"people": message_policy.directory_for(user),
            "booths": [{"id": b.id, "number": b.number, "village": b.village} for b in booths]}


@router.post("/messages/direct", response_model=ThreadIdOut)
def open_direct(body: OpenDirectIn, user: User = Depends(login_required), db: Session = Depends(get_db)):
    person = db.get(User, body.person_id)
    if not person or not message_policy.can_message(user, person):
        raise HTTPException(404, "Person not found")
    thread = messaging.direct_thread(db, user, person)
    db.commit()
    return {"thread_id": thread.id}


@router.post("/messages/booths/{booth_id}/open", response_model=ThreadIdOut)
def open_booth(booth_id: int, user: User = Depends(login_required), db: Session = Depends(get_db)):
    booth = scope.get_booth(db, user, booth_id)
    thread = messaging.booth_thread(db, booth)
    db.commit()
    return {"thread_id": thread.id}


@router.post("/messages/groups", response_model=ThreadIdOut)
def create_group(body: CreateGroupIn, user: User = Depends(login_required), db: Session = Depends(get_db)):
    try:
        thread = messaging.create_group(db, user, body.name, body.member_ids)
    except messaging.MessageError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return {"thread_id": thread.id}


@router.patch("/messages/groups/{thread_id}", response_model=ThreadIdOut)
def rename_group(thread_id: int, body: RenameGroupIn, user: User = Depends(login_required),
                 db: Session = Depends(get_db)):
    try:
        messaging.rename_group(db, user, thread_id, body.name)
    except messaging.MessageError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return {"thread_id": thread_id}


@router.post("/messages/groups/{thread_id}/members", response_model=ThreadIdOut)
def add_group_members(thread_id: int, body: AddGroupMembersIn, user: User = Depends(login_required),
                      db: Session = Depends(get_db)):
    messaging.add_members(db, user, thread_id, body.user_ids)
    db.commit()
    return {"thread_id": thread_id}


@router.delete("/messages/groups/{thread_id}/members/{user_id}", response_model=ThreadIdOut)
def remove_group_member(thread_id: int, user_id: int, user: User = Depends(login_required),
                        db: Session = Depends(get_db)):
    messaging.remove_member(db, user, thread_id, user_id)
    db.commit()
    return {"thread_id": thread_id}


@router.get("/messages/summaries", response_model=SummariesOut)
def message_summaries(background_tasks: BackgroundTasks,
                      summary_date: date | None = Query(None, alias="date"),
                      user: User = Depends(login_required), db: Session = Depends(get_db)):
    requested_day = summary_date or organisation_today(
        user.organisation.timezone if user.organisation else settings.timezone) - timedelta(days=1)
    if not settings.summary_enabled:
        return SummariesOut(enabled=False, date=requested_day, items=[], pending=0, failed=0)
    result = (summaries.list_day(db, user, requested_day) if summary_date
              else summaries.list_latest_day(db, user, requested_day))
    db.commit()
    for summary_id, claimed_at in result.claims:
        background_tasks.add_task(summaries.run_generation, summary_id, claimed_at)
    return SummariesOut(enabled=True, date=result.day, items=result.items, pending=result.pending,
                        failed=result.failed, is_fallback=result.day != requested_day)


@router.post("/messages/summaries/{thread_id}/generate", response_model=SummaryItemOut)
def message_summary_generate(thread_id: int, background_tasks: BackgroundTasks,
                             summary_date: date | None = Query(None, alias="date"),
                             user: User = Depends(login_required), db: Session = Depends(get_db)):
    day = summary_date or organisation_today(
        user.organisation.timezone if user.organisation else settings.timezone) - timedelta(days=1)
    if not settings.summary_enabled:
        raise HTTPException(404, "Summaries are not available")
    try:
        result = summaries.retry_day(db, user, thread_id, day)
    except ValueError as error:
        raise HTTPException(400, str(error)) from None
    db.commit()
    for summary_id, claimed_at in result.claims:
        background_tasks.add_task(summaries.run_generation, summary_id, claimed_at)
    return SummaryItemOut(**result.item)


@router.get("/messages/threads", response_model=list[ThreadSummaryOut])
def message_threads(user: User = Depends(login_required), db: Session = Depends(get_db)):
    """Everyone's inbox (leaders and the field app); messaging only returns conversations the user may see."""
    summaries = messaging.summaries(db, user)
    out = []
    for t in summaries.items:
        visible_at = t.last.created_at if t.thread.kind == ThreadKind.group and t.last else \
            t.thread.last_message_at if t.thread.kind != ThreadKind.group else None
        last = None
        if t.last:
            who = "You" if t.last.sender_id == user.id else (t.last.sender.first_name if t.last.sender else "")
            last = f"{who}: {t.last.body}"
        out.append(ThreadSummaryOut(id=t.thread.id, title=t.title, subtitle=t.subtitle, kind=t.thread.kind.value,
                                    booth_id=t.thread.booth_id, last=last, when=when(visible_at),
                                    unread=t.unread, name=t.thread.name, member_count=t.member_count,
                                    last_at=_utc(visible_at),
                                    search_phone=_phone(t.thread, user),
                                    direct_person_id=_direct_person_id(t.thread, user)))
    if summaries.created_booth_threads:
        db.commit()
    return out


@router.get("/messages/threads/{thread_id}", response_model=ThreadOut)
def message_thread(thread_id: int, user: User = Depends(login_required), db: Session = Depends(get_db)):
    t = db.get(Thread, thread_id)
    can_manage = bool(t and message_policy.can_manage_group(user, t))
    membership = db.get(ThreadMember, (t.id, user.id)) if t and t.kind == ThreadKind.group else None
    if not membership and not (can_manage and user.role == Role.admin):
        t = messaging.get_thread(db, user, thread_id)  # 404 if not visible to the user
    query = select(Message).where(Message.thread_id == t.id)
    if membership and membership.joined_at is not None:
        query = query.where(Message.created_at >= membership.joined_at)
    msgs = []
    if t.kind != ThreadKind.group or membership:
        msgs = list(db.scalars(query.order_by(Message.created_at.desc())
                               .limit(100).options(selectinload(Message.sender))))
    msgs.reverse()
    title, subtitle = messaging.title_for(t, user)
    members = messaging.members_for(db, t)
    last_at = _utc(msgs[-1].created_at) if t.kind == ThreadKind.group and msgs else _utc(t.last_message_at) \
        if t.kind != ThreadKind.group else None
    if t.kind != ThreadKind.group or membership:
        messaging.mark_read(db, t, user)
    db.commit()
    return ThreadOut(id=t.id, title=title, subtitle=subtitle, kind=t.kind.value, booth_id=t.booth_id,
                     timezone=settings.timezone, name=t.name, member_count=len(members), last_at=last_at,
                     search_phone=_phone(t, user),
                     members=[ThreadMemberOut(id=m.id, name=m.name, role=m.role.value) for m in members],
                     can_manage=can_manage,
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
