"""Daily conversation summaries: day scoping, cached rows and background generation."""
from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import and_, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from ..config import settings
from ..constants import (SUMMARY_COMPLETED, SUMMARY_FAILED, SUMMARY_FALLBACK_DAYS, SUMMARY_MAX_PER_REQUEST,
                         SUMMARY_PENDING, SUMMARY_STALE_MINUTES)
from ..db import SessionLocal
from ..models import (Booth, Constituency, Message, Organisation, Thread, ThreadDailySummary, ThreadKind,
                      ThreadMember, User)
from ..timeutil import day_start_utc, organisation_today, utcnow
from . import messaging, summary_provider
from .summary_provider import SummaryContext, SummaryMessage, SummaryProviderError, SummaryResult


logger = logging.getLogger(__name__)


class _ClaimLost(Exception):
    pass


@dataclass
class DayThread:
    thread: Thread
    message_count: int
    first_message_id: int
    last_message_id: int
    first_message_at: datetime
    last_message_at: datetime


@dataclass
class DayResult:
    items: list[dict]
    pending: int
    failed: int
    claims: list[tuple[int, datetime]]
    day: date


@dataclass
class RetryResult:
    item: dict
    claims: list[tuple[int, datetime]]


@dataclass
class GenerationOutcome:
    status: str
    error_code: str | None
    summary: str
    bullets: list[str]
    message_count: int


def _user_timezone(user: User) -> str:
    return user.organisation.timezone if user.organisation else settings.timezone


def _thread_timezone(thread: Thread) -> str:
    if thread.kind == ThreadKind.booth and thread.booth:
        return thread.booth.constituency.organisation.timezone
    for member in thread.members:
        if member.user and member.user.organisation:
            return member.user.organisation.timezone
    return settings.timezone


def _thread_loader():
    return (
        selectinload(Thread.booth).selectinload(Booth.constituency).selectinload(Constituency.organisation),
        selectinload(Thread.booth).selectinload(Booth.assignments),
        selectinload(Thread.members).selectinload(ThreadMember.user).selectinload(User.organisation),
    )


def _thread_day_rows(db: Session, day: date, timezone_name: str, include_direct: bool, *,
                     visible=None, thread_id: int | None = None, thread_ids=None) -> list[DayThread]:
    start = day_start_utc(day, timezone_name)
    end = day_start_utc(day + timedelta(days=1), timezone_name)
    query = (
        select(Thread.id, Thread.kind, Thread.booth_id, Thread.name, Thread.direct_key,
               Thread.created_by, Thread.created_at, Thread.last_message_at,
               Message.id, Message.created_at)
        .join(Message, Message.thread_id == Thread.id)
        .where(Message.created_at >= start, Message.created_at < end)
    )
    if visible is not None:
        query = query.where(visible)
    if not include_direct:
        query = query.where(Thread.kind != ThreadKind.direct)
    if thread_id is not None:
        query = query.where(Thread.id == thread_id)
    if thread_ids is not None:
        query = query.where(Thread.id.in_(thread_ids))
    query = query.order_by(Message.created_at, Message.id)
    rows = db.execute(query).all()
    if not rows:
        return []

    stats: dict[int, list[int | datetime]] = {}
    for row in rows:
        thread_id_value = row[0]
        message_id = row[8]
        created_at = row[9]
        current = stats.get(thread_id_value)
        if current is None:
            stats[thread_id_value] = [1, message_id, message_id, created_at, created_at]
        else:
            current[0] += 1
            current[2] = message_id
            current[4] = created_at

    threads = {
        thread.id: thread
        for thread in db.scalars(select(Thread).where(Thread.id.in_(stats)).options(*_thread_loader()))
    }
    out: list[DayThread] = []
    for thread_id_value, values in stats.items():
        thread = threads.get(thread_id_value)
        if thread is None:
            continue
        out.append(DayThread(thread, int(values[0]), int(values[1]), int(values[2]),
                             values[3], values[4]))
    return sorted(out, key=lambda row: (-row.message_count, -row.last_message_at.timestamp(), row.thread.id))


def _member_for(thread: Thread, user: User) -> ThreadMember | None:
    if thread.kind not in (ThreadKind.direct, ThreadKind.group):
        return None
    return next((member for member in thread.members if member.user_id == user.id), None)


def _hidden(thread: Thread, member: ThreadMember | None, first_message_at: datetime) -> bool:
    if thread.kind not in (ThreadKind.direct, ThreadKind.group) or member is None:
        return False
    return member.joined_at is not None and member.joined_at > first_message_at


def _row_item(day_thread: DayThread, row: ThreadDailySummary, user: User) -> dict:
    title, _subtitle = messaging.title_for(day_thread.thread, user)
    completed = row.status == SUMMARY_COMPLETED
    return {
        "thread_id": day_thread.thread.id,
        "title": title,
        "kind": day_thread.thread.kind.value,
        "message_count": row.message_count if completed else day_thread.message_count,
        "summary": row.summary if completed else "",
        "bullets": list(row.bullets or []) if completed else [],
        "status": row.status,
    }


def _ensure_row(db: Session, thread_id: int, day: date) -> ThreadDailySummary:
    """Get the day row, tolerating two dashboard requests racing to create it."""
    row = db.scalar(select(ThreadDailySummary).where(
        ThreadDailySummary.thread_id == thread_id, ThreadDailySummary.summary_date == day))
    if row is not None:
        return row
    try:
        with db.begin_nested():
            row = ThreadDailySummary(thread_id=thread_id, summary_date=day, status=SUMMARY_PENDING)
            db.add(row)
            db.flush()
        return row
    except IntegrityError:
        row = db.scalar(select(ThreadDailySummary).where(
            ThreadDailySummary.thread_id == thread_id, ThreadDailySummary.summary_date == day))
        if row is None:
            raise
        return row


def _unstarted_or_stale(cutoff: datetime):
    return or_(ThreadDailySummary.started_at.is_(None),
               ThreadDailySummary.updated_at.is_(None),
               ThreadDailySummary.updated_at < cutoff)


def _claim(db: Session, row: ThreadDailySummary, cutoff: datetime) -> datetime | None:
    claimed_at = utcnow()
    result = db.execute(update(ThreadDailySummary).where(
        ThreadDailySummary.id == row.id,
        ThreadDailySummary.status == SUMMARY_PENDING,
        _unstarted_or_stale(cutoff),
    ).values(started_at=claimed_at, attempts=ThreadDailySummary.attempts + 1, updated_at=claimed_at))
    if not result.rowcount:
        return None
    row.started_at = claimed_at
    row.attempts = (row.attempts or 0) + 1
    row.updated_at = claimed_at
    return claimed_at


def _claim_for_retry(db: Session, row: ThreadDailySummary, cutoff: datetime) -> datetime | None:
    """Claim a failed row, or a pending row that is unstarted/stale."""
    claimed_at = utcnow()
    result = db.execute(update(ThreadDailySummary).where(
        ThreadDailySummary.id == row.id,
        or_(
            ThreadDailySummary.status == SUMMARY_FAILED,
            and_(ThreadDailySummary.status == SUMMARY_PENDING, _unstarted_or_stale(cutoff)),
        ),
    ).values(status=SUMMARY_PENDING, error_code=None, started_at=claimed_at,
             attempts=ThreadDailySummary.attempts + 1, updated_at=claimed_at))
    if not result.rowcount:
        return None
    row.status = SUMMARY_PENDING
    row.error_code = None
    row.started_at = claimed_at
    row.attempts = (row.attempts or 0) + 1
    row.updated_at = claimed_at
    return claimed_at


def _heartbeat(db: Session, summary_id: int, claimed_at: datetime) -> bool:
    result = db.execute(update(ThreadDailySummary).where(
        ThreadDailySummary.id == summary_id,
        ThreadDailySummary.status == SUMMARY_PENDING,
        ThreadDailySummary.started_at == claimed_at,
    ).values(updated_at=utcnow()))
    if not result.rowcount:
        db.rollback()
        return False
    db.commit()
    return True


def _still_claimed(db: Session, summary_id: int, claimed_at: datetime) -> bool:
    with db.no_autoflush:
        current = db.execute(select(ThreadDailySummary.status, ThreadDailySummary.started_at).where(
            ThreadDailySummary.id == summary_id)).one_or_none()
    return bool(current and current.status == SUMMARY_PENDING and current.started_at == claimed_at)


def list_day(db: Session, user: User, day: date) -> DayResult:
    rows = _thread_day_rows(db, day, _user_timezone(user), settings.summary_include_direct,
                            visible=messaging.visible_filter(user))
    visible = []
    for row in rows:
        if _hidden(row.thread, _member_for(row.thread, user), row.first_message_at):
            continue
        visible.append(row)
    if not visible:
        return DayResult([], 0, 0, [], day)

    existing = {
        row.thread_id: row
        for row in db.scalars(select(ThreadDailySummary).where(
            ThreadDailySummary.thread_id.in_([row.thread.id for row in visible]),
            ThreadDailySummary.summary_date == day,
        ))
    }
    for day_thread in visible:
        if day_thread.thread.id not in existing:
            existing[day_thread.thread.id] = _ensure_row(db, day_thread.thread.id, day)

    cutoff = utcnow() - timedelta(minutes=SUMMARY_STALE_MINUTES)
    claims: list[tuple[int, datetime]] = []
    for day_thread in visible:
        if len(claims) >= SUMMARY_MAX_PER_REQUEST:
            break
        row = existing[day_thread.thread.id]
        if row.status != SUMMARY_PENDING:
            continue
        claimed_at = _claim(db, row, cutoff)
        if claimed_at is not None:
            claims.append((row.id, claimed_at))

    items = [_row_item(day_thread, existing[day_thread.thread.id], user) for day_thread in visible]
    return DayResult(items, sum(item["status"] == SUMMARY_PENDING for item in items),
                     sum(item["status"] == SUMMARY_FAILED for item in items), claims, day)


def _latest_message_day(db: Session, user: User, not_after: date) -> date | None:
    """Most recent campaign-local day with a visible message, at or before not_after."""
    timezone_name = _user_timezone(user)
    cutoff = day_start_utc(not_after + timedelta(days=1), timezone_name)
    query = (
        select(func.max(Message.created_at))
        .join(Thread, Message.thread_id == Thread.id)
        .where(messaging.visible_filter(user), Message.created_at < cutoff)
    )
    if not settings.summary_include_direct:
        query = query.where(Thread.kind != ThreadKind.direct)
    latest_at = db.scalar(query)
    if latest_at is None:
        return None
    return latest_at.replace(tzinfo=timezone.utc).astimezone(ZoneInfo(timezone_name)).date()


def list_latest_day(db: Session, user: User, not_after: date) -> DayResult:
    """Summaries for the latest day with visible conversations, falling back from not_after."""
    day = _latest_message_day(db, user, not_after)
    if day is None:
        return DayResult([], 0, 0, [], not_after)
    earliest = not_after - timedelta(days=SUMMARY_FALLBACK_DAYS - 1)
    while day >= earliest:
        result = list_day(db, user, day)
        if result.items:
            return result
        day -= timedelta(days=1)
    return DayResult([], 0, 0, [], not_after)


def retry_day(db: Session, user: User, thread_id: int, day: date) -> RetryResult:
    thread = messaging.get_thread(db, user, thread_id)
    if thread.kind == ThreadKind.direct and not settings.summary_include_direct:
        raise HTTPException(404, "Conversation not found")
    rows = _thread_day_rows(db, day, _user_timezone(user), settings.summary_include_direct,
                            visible=messaging.visible_filter(user), thread_id=thread_id)
    if not rows:
        raise ValueError("No messages to summarize for that day")
    day_thread = rows[0]
    if _hidden(day_thread.thread, _member_for(day_thread.thread, user), day_thread.first_message_at):
        raise HTTPException(404, "Conversation not found")

    row = _ensure_row(db, thread_id, day)
    if row.status == SUMMARY_COMPLETED:
        return RetryResult(_row_item(day_thread, row, user), [])

    cutoff = utcnow() - timedelta(minutes=SUMMARY_STALE_MINUTES)
    claimed_at = _claim_for_retry(db, row, cutoff)
    claims = [(row.id, claimed_at)] if claimed_at is not None else []
    return RetryResult(_row_item(day_thread, row, user), claims)


def _messages_for(db: Session, thread: Thread, day: date, timezone_name: str) -> list[Message]:
    start = day_start_utc(day, timezone_name)
    end = day_start_utc(day + timedelta(days=1), timezone_name)
    return list(db.scalars(
        select(Message)
        .where(Message.thread_id == thread.id, Message.created_at >= start, Message.created_at < end)
        .order_by(Message.created_at, Message.id)
        .options(selectinload(Message.sender))
    ))


def _provider_messages(messages: list[Message]) -> list[SummaryMessage]:
    return [SummaryMessage(m.sender.name if m.sender else "Unknown", m.body) for m in messages]


def _summarize(provider: summary_provider.SummaryProvider, messages: list[SummaryMessage],
               heartbeat=None) -> SummaryResult:
    def call(chunk: list[SummaryMessage], context: SummaryContext) -> SummaryResult:
        if heartbeat is not None and not heartbeat():
            raise _ClaimLost
        return provider.summarize(chunk, context)

    chunks = summary_provider.split_messages(messages, settings.summary_max_input_chars)
    if len(chunks) <= 1:
        return call(chunks[0] if chunks else [], SummaryContext())
    partials = [call(chunk, SummaryContext("summarize", index, len(chunks)))
                for index, chunk in enumerate(chunks, 1)]
    merge = [
        SummaryMessage(f"Part {index}", json.dumps(
            {"summary": result.summary, "bullets": result.bullets}, ensure_ascii=False))
        for index, result in enumerate(partials, 1)
    ]
    return call(merge, SummaryContext("merge", 1, 1))


def _generate_claimed(db: Session, summary_id: int, claimed_at: datetime) -> GenerationOutcome | None:
    row = db.get(ThreadDailySummary, summary_id)
    if row is None or row.status != SUMMARY_PENDING or row.started_at != claimed_at:
        return None
    thread = row.thread
    if thread is None:
        return None

    messages = _messages_for(db, thread, row.summary_date, _thread_timezone(thread))
    if not messages:
        if not _still_claimed(db, summary_id, claimed_at):
            db.rollback()
            return None
        row.status = SUMMARY_FAILED
        row.error_code = "no_messages"
        row.updated_at = utcnow()
        db.commit()
        return GenerationOutcome(SUMMARY_FAILED, "no_messages", "", [], 0)

    row.message_count = len(messages)
    row.first_message_id = messages[0].id
    row.last_message_id = messages[-1].id
    row.first_message_at = messages[0].created_at
    row.updated_at = utcnow()

    provider = None
    result = None
    try:
        provider = summary_provider.get_provider()
        row.model_name = provider.model
        result = _summarize(provider, _provider_messages(messages),
                            lambda: _heartbeat(db, summary_id, claimed_at))
    except _ClaimLost:
        logger.info("Daily summary %s lost its claim; stopping", summary_id)
        return None
    except SummaryProviderError as error:
        code = error.code
    except Exception as error:  # never let a provider bug take down the request worker
        logger.warning("Daily summary %s failed: %s", summary_id, type(error).__name__)
        code = "provider_error"
    else:
        code = None

    if not _still_claimed(db, summary_id, claimed_at):
        db.rollback()
        logger.info("Daily summary %s lost its claim; discarding result", summary_id)
        return None

    if result is None:
        row.status = SUMMARY_FAILED
        row.error_code = code or "provider_error"
        row.updated_at = utcnow()
        db.commit()
        logger.info("Daily summary %s failed (%s, %d messages)", summary_id, row.error_code, len(messages))
        return GenerationOutcome(row.status, row.error_code, "", [], len(messages))

    row.status = SUMMARY_COMPLETED
    row.summary = result.summary
    row.bullets = result.bullets
    row.error_code = None
    row.updated_at = utcnow()
    db.commit()
    logger.info("Daily summary %s completed (%d messages, %d bullets)",
                summary_id, len(messages), len(result.bullets))
    return GenerationOutcome(row.status, None, row.summary, list(row.bullets or []), len(messages))


def run_generation(summary_id: int, claimed_at: datetime) -> GenerationOutcome | None:
    with SessionLocal() as db:
        return _generate_claimed(db, summary_id, claimed_at)


def _org_thread_ids(org_id: int):
    booth_ids = (select(Booth.id)
                 .join(Constituency, Booth.constituency_id == Constituency.id)
                 .where(Constituency.organisation_id == org_id))
    member_threads = (select(ThreadMember.thread_id)
                      .join(User, ThreadMember.user_id == User.id)
                      .where(User.organisation_id == org_id))
    return select(Thread.id).where(or_(Thread.booth_id.in_(booth_ids), Thread.id.in_(member_threads)))


def _thread_label(thread: Thread) -> str:
    user = next((member.user for member in thread.members if member.user), None)
    if user is not None:
        return messaging.title_for(thread, user)[0]
    if thread.kind == ThreadKind.booth and thread.booth:
        return f"Booth {thread.booth.number} team"
    return thread.name or "Conversation"


def _print_result(label: str, day: date, outcome: GenerationOutcome) -> None:
    if outcome.status == SUMMARY_COMPLETED:
        print(f"{label} · {day}: completed")
        print(f"  {outcome.summary}")
        for bullet in outcome.bullets:
            print(f"  - {bullet}")
    else:
        print(f"{label} · {day}: failed ({outcome.error_code or 'provider_error'})")


def _cli_one(db: Session, day_thread: DayThread, day: date, timezone_name: str, dry_run: bool) -> None:
    label = _thread_label(day_thread.thread)
    existing = db.scalar(select(ThreadDailySummary).where(
        ThreadDailySummary.thread_id == day_thread.thread.id,
        ThreadDailySummary.summary_date == day))
    if existing and existing.status == SUMMARY_COMPLETED and not dry_run:
        print(f"{label} · {day}: already summarized")
        return

    if dry_run:
        try:
            provider = summary_provider.get_provider()
            result = _summarize(provider, _provider_messages(
                _messages_for(db, day_thread.thread, day, timezone_name)))
        except SummaryProviderError as error:
            print(f"{label} · {day}: failed ({error.code})")
            return
        _print_result(label, day, GenerationOutcome(SUMMARY_COMPLETED, None, result.summary,
                                                     result.bullets, day_thread.message_count))
        return

    row = existing
    if row is None:
        row = ThreadDailySummary(thread_id=day_thread.thread.id, summary_date=day, status=SUMMARY_PENDING)
        db.add(row)
        db.flush()

    cutoff = utcnow() - timedelta(minutes=SUMMARY_STALE_MINUTES)
    claimed_at = _claim_for_retry(db, row, cutoff)
    if claimed_at is None:
        print(f"{label} · {day}: skipped (already in progress)")
        return
    row.message_count = day_thread.message_count
    row.first_message_id = day_thread.first_message_id
    row.last_message_id = day_thread.last_message_id
    row.first_message_at = day_thread.first_message_at
    db.commit()

    outcome = run_generation(row.id, claimed_at)
    if outcome is None:
        print(f"{label} · {day}: skipped (claimed by another run)")
    else:
        _print_result(label, day, outcome)


def generate_cli(db: Session, day: date | None, thread_id: int | None, dry_run: bool) -> None:
    if not settings.summary_enabled:
        print("Daily summaries are disabled (SUMMARY_ENABLED=false).")
        return
    if thread_id is not None:
        thread = db.get(Thread, thread_id)
        if thread is None:
            print(f"Conversation {thread_id} not found.")
            return
        timezone_name = _thread_timezone(thread)
        current_day = day or organisation_today(timezone_name) - timedelta(days=1)
        rows = _thread_day_rows(db, current_day, timezone_name, settings.summary_include_direct,
                                thread_id=thread_id)
        if not rows:
            print(f"No conversations with messages on {current_day}.")
            return
        for row in rows:
            _cli_one(db, row, current_day, timezone_name, dry_run)
        return

    found = False
    for org in db.scalars(select(Organisation).order_by(Organisation.id)):
        current_day = day or organisation_today(org.timezone) - timedelta(days=1)
        rows = _thread_day_rows(db, current_day, org.timezone, settings.summary_include_direct,
                                thread_ids=_org_thread_ids(org.id))
        if not rows:
            continue
        found = True
        for row in rows:
            _cli_one(db, row, current_day, org.timezone, dry_run)
    if not found:
        print("No conversations with messages on that day.")
