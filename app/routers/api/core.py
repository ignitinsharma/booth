"""JSON API core routes."""
import logging
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, selectinload
from ...config import settings
from ...constants import BOOTH_PAGE_SIZE, SYSTEM_ACTOR, THIS_BOOTH_ONLY, UNKNOWN_REPORTER
from ...db import get_db
from ...models import AuditLog, Issue, Role, Task, User
from ...security import (PERMISSIONS, can, csrf_token, login_required, login_user, logout_user,
                         require_perm, staff_required)
from ...labels import ISSUE_KIND, booth_label
from ...services import dashboard as dashboard_service
from ...services import search as search_service
from ...services import audit as audit_service, reports as report_service, scope, stats
from ...timeutil import ago, day_start_utc, greeting, long_date, organisation_today, utcnow, when
from ...services.auth import (DuplicateEmail, DuplicatePhone, RegisterError, attempt_login, change_password,
                              mask_phone, register_admin, reset_password)
from ...services.nav import nav_counts
from .schemas import (
    ActivityEntryOut, ActivityOptionOut, ActivityOptionsOut, ActivityPageOut, ActivityStatsOut,
    AttentionOut, AttentionReasonGroupOut, BoothDetailOut, BoothIssueOut, BoothOut, BoothPageOut, BoothPersonOut,
    BoothTaskOut, CriticalLeadingCauseOut, DashboardBoothMapOut, DashboardOut, FeedDailyUpdateOut, FeedOut,
    LoginIn, MeOut, NavCountsOut, OrganisationSummaryOut, PasswordIn, ResetPasswordIn, ScorePartOut, SearchBoothOut, SearchIssueOut,
    SearchOut, SearchPersonOut, SearchTaskOut, SignupIn,
)


router = APIRouter()
log = logging.getLogger("boothops")


def _feed_out(entry: AuditLog) -> FeedOut:
    update = entry.daily_update
    return FeedOut(
        id=entry.id, kind=entry.kind, action=entry.action,
        actor=entry.actor.name if entry.actor else SYSTEM_ACTOR,
        actor_id=entry.actor_id, actor_role=entry.actor.role.value if entry.actor else None,
        booth_id=entry.booth_id, booth_number=entry.booth.number if entry.booth else None,
        booth_village=entry.booth.village if entry.booth else None, when=when(entry.created_at),
        daily_update=FeedDailyUpdateOut(
            id=update.id, households_visited=update.households_visited, summary=update.summary,
            tasks_completed_24h=update.tasks_completed_24h, has_problem=update.has_problem,
        ) if update else None,
    )


def _activity_filter(db: Session, user: User, from_date: date | None, to_date: date | None,
                     booth_id: int | None, person_id: int | None, kind: str | None,
                     order: str = "desc") -> audit_service.ActivityFilter:
    today = organisation_today(user.organisation.timezone)
    start_date, end_date = from_date or today, to_date or today
    if start_date > end_date:
        raise HTTPException(400, "The start date must be on or before the end date")
    if kind is not None and kind not in audit_service.ACTIVITY_KINDS:
        raise HTTPException(400, "Invalid activity type")
    if order not in ("asc", "desc"):
        raise HTTPException(400, "Invalid activity order")
    filters = audit_service.ActivityFilter(
        day_start_utc(start_date, user.organisation.timezone),
        day_start_utc(end_date + timedelta(days=1), user.organisation.timezone),
        booth_id, person_id, kind, order)
    audit_service.validate_activity_ids(db, user, filters)
    return filters


def _activity_entry(entry: AuditLog, zone: ZoneInfo) -> ActivityEntryOut:
    local = entry.created_at.replace(tzinfo=timezone.utc).astimezone(zone)
    return ActivityEntryOut(**_feed_out(entry).model_dump(), created_at=entry.created_at,
                            day=local.date(), time=local.strftime("%I:%M %p").lstrip("0"))


@router.get("/activity/options", response_model=ActivityOptionsOut)
def activity_options(user: User = Depends(require_perm("view_audit")), db: Session = Depends(get_db)):
    booths, people = audit_service.activity_options(db, user)
    return ActivityOptionsOut(
        booths=[ActivityOptionOut(id=b.id, label=f"Booth {b.number} · {b.village}") for b in booths],
        people=[ActivityOptionOut(id=p.id, label=p.name) for p in people])


@router.get("/activity", response_model=ActivityPageOut)
def activity_page(from_date: date | None = Query(None, alias="from"), to_date: date | None = Query(None, alias="to"),
                  booth_id: int | None = None, person_id: int | None = None, kind: str | None = None,
                  order: str = "desc", after: str | None = None, user: User = Depends(require_perm("view_audit")),
                  db: Session = Depends(get_db)):
    filters = _activity_filter(db, user, from_date, to_date, booth_id, person_id, kind, order)
    cursor = None
    if after is not None:
        try:
            raw_time, raw_id = after.rsplit("|", 1)
            created_at, row_id = datetime.fromisoformat(raw_time), int(raw_id)
            if created_at.tzinfo is not None or row_id < 1:
                raise ValueError
            cursor = (created_at, row_id)
        except ValueError:
            raise HTTPException(400, "Invalid activity cursor") from None
    rows, next_cursor = audit_service.activity_page(db, user, filters, cursor)
    zone = ZoneInfo(user.organisation.timezone)
    return ActivityPageOut(items=[_activity_entry(row, zone) for row in rows], next_cursor=next_cursor,
                           stats=ActivityStatsOut(**audit_service.activity_stats(db, user, filters)),
                           start_date=from_date or organisation_today(user.organisation.timezone),
                           end_date=to_date or organisation_today(user.organisation.timezone))


def _safe_csv_cell(value: object) -> str:
    cell = "" if value is None else str(value)
    return f"'{cell}" if cell.lstrip(" \t\r\n").startswith(("=", "+", "-", "@")) else cell


@router.get("/activity.csv")
def activity_csv(from_date: date | None = Query(None, alias="from"), to_date: date | None = Query(None, alias="to"),
                 booth_id: int | None = None, person_id: int | None = None, kind: str | None = None,
                 order: str = "desc",
                 user: User = Depends(require_perm("view_audit")), db: Session = Depends(get_db)):
    if not can(user, "export_data"):
        raise HTTPException(403, "Permission denied")
    filters = _activity_filter(db, user, from_date, to_date, booth_id, person_id, kind, order)
    zone = ZoneInfo(user.organisation.timezone)
    rows = []
    entries = list(db.scalars(audit_service.activity_query(user, filters)))
    for entry in audit_service.deduplicate_rows(db, user, entries, len(entries),
                                                booth_id=filters.booth_id, person_id=filters.person_id):
        local = entry.created_at.replace(tzinfo=timezone.utc).astimezone(zone)
        update = entry.daily_update
        values = (entry.booth.number if entry.booth else "", entry.booth.village if entry.booth else "",
                  entry.actor.name if entry.actor else "System", entry.actor.role.value if entry.actor else "",
                  local.isoformat(timespec="seconds"), entry.kind, entry.action,
                  update.households_visited if update else "", update.summary if update else "",
                  update.tasks_completed_24h if update and update.tasks_completed_24h is not None else "",
                  "Yes" if update and update.has_problem is True else
                  "No" if update and update.has_problem is False else "")
        rows.append(tuple(_safe_csv_cell(value) for value in values))
    audit_service.log(db, user, "Exported activity", kind="admin")
    db.commit()
    return report_service.csv_response(f"activity-{organisation_today(user.organisation.timezone)}.csv",
                                       ["Booth", "Village", "Person", "Role", "Date", "Type", "Action",
                                        "Households", "Notes", "Tasks done (24h)", "Legacy problem"], rows)


def _me(user: User) -> MeOut:
    org = user.organisation
    phone = mask_phone(user.phone) if user.role == Role.admin else user.phone
    campaign = org.name if org else "Campaign"
    return MeOut(id=user.id, name=user.name, phone=phone, email=user.email, role=user.role.value,
                 organisation=OrganisationSummaryOut(id=org.id, name=org.name, is_tenant=org.is_tenant) if org else None,
                 booths=user.booth_numbers,
                 permissions=[key for key, _label, _grants in PERMISSIONS if can(user, key)],
                 campaign=campaign, summary_enabled=settings.summary_enabled)


@router.get("/csrf")
def csrf(request: Request):
    """The session's CSRF token. Send it as X-CSRF-Token on every POST/PUT/PATCH/DELETE."""
    return {"token": csrf_token(request)}


@router.post("/auth/login", response_model=MeOut)
def login(body: LoginIn, request: Request, db: Session = Depends(get_db)):
    user, error, status = attempt_login(request, db, body.identifier or body.phone or "", body.password)
    if not user:
        if error == "account_deactivated":
            raise HTTPException(401, {"code": error, "message": "This account has been deactivated. Ask your admin to activate it."})
        raise HTTPException(status, error)
    return _me(user)


@router.post("/auth/signup", response_model=MeOut)
def signup(body: SignupIn, request: Request, db: Session = Depends(get_db)):
    """Create a workspace and its first admin, then log them in."""
    try:
        user = register_admin(db, name=body.name, email=body.email, phone=body.phone, password=body.password,
                              constituency=body.constituency)
        db.commit()
    except (DuplicateEmail, DuplicatePhone) as e:
        db.rollback()
        raise HTTPException(409, str(e))
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "An account with this email or phone number already exists.")
    except RegisterError as e:
        db.rollback()
        raise HTTPException(400, str(e))
    except SQLAlchemyError:
        db.rollback()
        log.exception("Signup failed during database operation")
        raise HTTPException(500, "Something went wrong. Please try again.")

    login_user(request, user)
    return _me(user)


@router.post("/auth/logout", status_code=204)
def logout(request: Request):
    logout_user(request)
    return Response(status_code=204)


@router.post("/auth/reset-password")
def public_reset_password(body: ResetPasswordIn, request: Request, db: Session = Depends(get_db)):
    error, status = reset_password(request, db, body.phone, body.new, body.confirm)
    if error:
        raise HTTPException(status, error)
    return {"message": "If this phone number is registered, your password has been reset."}


@router.post("/account/password", status_code=204)
def account_password(body: PasswordIn, request: Request, user: User = Depends(login_required),
                     db: Session = Depends(get_db)):
    error = change_password(request, db, user, body.current, body.new, body.confirm)
    if error:
        raise HTTPException(400, error)
    return Response(status_code=204)


@router.get("/me", response_model=MeOut)
def me(user: User = Depends(login_required)):
    return _me(user)


@router.get("/nav-counts", response_model=NavCountsOut)
def nav_badges(user: User = Depends(staff_required), db: Session = Depends(get_db)):
    """Sidebar badges."""
    return nav_counts(db, user)


@router.get("/dashboard", response_model=DashboardOut)
def dashboard(user: User = Depends(staff_required), db: Session = Depends(get_db)):
    d = dashboard_service.summary(db, user)
    return DashboardOut(
        greeting=greeting(), date=long_date(), booths=d["booth_count"], people=d["people_count"],
        activities_today=d["activities_today"], health=d["counts"], uncovered=d["uncovered"], issues=d["issues"],
        booth_map=[DashboardBoothMapOut(id=s.booth.id, number=s.booth.number, village=s.booth.village,
                                        score=s.score, status=s.status) for s in d["booth_map"]],
        attention=[AttentionOut(id=s.booth.id, number=s.booth.number, village=s.booth.village, score=s.score,
                                status=s.status, covered=s.covered, open_issues=s.open_issues, overdue=s.overdue,
                                last_activity=ago(s.last_activity)) for s in d["attention"]],
        reason_groups=[AttentionReasonGroupOut(**group) for group in d["reason_groups"]],
        critical_leading_cause=CriticalLeadingCauseOut(**d["critical_leading_cause"])
        if d["critical_leading_cause"] else None)


@router.get("/search", response_model=SearchOut)
def search(q: str = "", user: User = Depends(staff_required), db: Session = Depends(get_db)):
    r = search_service.run(db, user, q)
    visible = set(db.scalars(scope.booth_ids(user)))
    return SearchOut(
        q=r["q"],
        booths=[SearchBoothOut(id=b.id, number=b.number, village=b.village, constituency=b.constituency.name,
                               people=sum(a.user.is_active for a in b.assignments)) for b in r["booths"]],
        people=[SearchPersonOut(id=p.id, name=p.name, phone="" if p.role == Role.admin else p.phone or "",
                                booths=booth_label(scope.person_booth_numbers(p, visible))
                                if p.role == Role.field else "", role=p.role.value)
                for p in r["people"]],
        tasks=[SearchTaskOut(id=t.id, title=t.title, booth_id=t.booth_id, booth_number=t.booth.number,
                             assignee=t.assignee.name if t.assignee else None,
                             status=t.display_status, priority=t.priority.value) for t in r["tasks"]],
        issues=[SearchIssueOut(id=i.id, booth_number=i.booth.number, text=i.text, status=i.status.value,
                               priority=i.priority.value, when=when(i.created_at)) for i in r["issues"]])


@router.get("/booths", response_model=list[BoothOut])
def booths(user: User = Depends(login_required), db: Session = Depends(get_db)):
    st = stats.compute(db, scope.booths(db, user))
    now = utcnow()
    return [BoothOut(id=s.booth.id, number=s.booth.number, village=s.booth.village, electors=s.booth.electors,
                     constituency=s.booth.constituency.name, people=[p.name for p in s.people], score=s.score,
                     covered=any(p.role == Role.field and p.is_active for p in s.people),
                     status=s.status, pending_tasks=s.pending, on_hold_tasks=s.on_hold,
                     overdue_tasks=s.overdue, open_issues=s.open_issues,
                     last_activity=s.last_activity, last_active=ago(s.last_activity),
                     attention_reasons=list(stats.attention_reasons(s, now))) for s in st.values()]


@router.get("/booths/page", response_model=BoothPageOut)
def booths_page(filter: str = "All", q: str = "", after: str | None = None,
                limit: int = Query(BOOTH_PAGE_SIZE, ge=1, le=BOOTH_PAGE_SIZE),
                user: User = Depends(login_required), db: Session = Depends(get_db)):
    filters = ("All", "Good", "Attention", "Critical", "Uncovered")
    reason_filters = {
        "NoAssignment": "no_assignment",
        "SeriousIssues": "serious_issues",
        "OverdueTasks": "overdue_tasks",
        "Inactive3Days": "inactive_3_days",
        "NoUpdates7Days": "no_updates_7_days",
    }
    if filter not in filters and filter not in reason_filters:
        filter = "All"
    cursor = None
    if after is not None:
        try:
            number, booth_id = (int(part) for part in after.split(":"))
            cursor = (number, booth_id)
        except (ValueError, TypeError):
            raise HTTPException(400, "Invalid booth cursor") from None

    st = stats.compute(db, scope.booths(db, user))
    now = utcnow()
    search = search_service.normalize(q).lower()
    number = search_service.identifier_number(search, "booth")
    searched = []
    for s in st.values():
        names = [p.name for p in s.people]
        if search and not (s.booth.number == number or search in s.booth.village.lower() or
                           any(search in name.lower() for name in names)):
            continue
        searched.append(s)
    counts = {name: sum(1 for s in searched if name == "All" or
              (name == "Uncovered" and not any(p.role == Role.field and p.is_active for p in s.people)) or
              (name in ("Good", "Attention", "Critical") and s.status == name.lower())) for name in filters}
    shown = [s for s in searched if filter == "All" or
             (filter == "Uncovered" and not any(p.role == Role.field and p.is_active for p in s.people)) or
             (filter in ("Good", "Attention", "Critical") and s.status == filter.lower()) or
             (filter in reason_filters and reason_filters[filter] in stats.attention_reasons(s, now))]
    filtered_total = len(shown)
    shown.sort(key=lambda s: (s.booth.number, s.booth.id))
    if cursor is not None:
        shown = [s for s in shown if (s.booth.number, s.booth.id) > cursor]
    page = shown[:limit + 1]
    more = len(page) > limit
    page = page[:limit]
    return BoothPageOut(
        items=[BoothOut(id=s.booth.id, number=s.booth.number, village=s.booth.village, electors=s.booth.electors,
                        constituency=s.booth.constituency.name, people=[p.name for p in s.people], score=s.score,
                        covered=any(p.role == Role.field and p.is_active for p in s.people), status=s.status,
                        pending_tasks=s.pending, on_hold_tasks=s.on_hold,
                        overdue_tasks=s.overdue, open_issues=s.open_issues,
                        last_activity=s.last_activity, last_active=ago(s.last_activity),
                        attention_reasons=list(stats.attention_reasons(s, now))) for s in page],
        next_cursor=f"{page[-1].booth.number}:{page[-1].booth.id}" if more else None,
        total=len(st), filtered_total=filtered_total, counts=counts)


@router.get("/booths/{booth_id}", response_model=BoothDetailOut)
def booth_detail(booth_id: int, user: User = Depends(staff_required), db: Session = Depends(get_db)):
    booth = scope.get_booth(db, user, booth_id)  # 404 outside the user's scope
    s = stats.compute(db, [booth])[booth.id]
    tasks = db.scalars(select(Task).where(Task.booth_id == booth.id).order_by(Task.status, Task.due_at)
                       .options(selectinload(Task.assignee)))
    issues = db.scalars(select(Issue).where(Issue.booth_id == booth.id).order_by(Issue.created_at.desc()).limit(50)
                        .options(selectinload(Issue.reported_by)))
    feed = audit_service.deduplicate_rows(db, user, list(db.scalars(
        select(AuditLog).where(AuditLog.booth_id == booth.id)
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).limit(100)
        .options(selectinload(AuditLog.actor), selectinload(AuditLog.daily_update)))), 50, booth_id=booth.id)
    weights = settings.score_weights
    return BoothDetailOut(
        id=booth.id, number=booth.number, village=booth.village, constituency=booth.constituency.name,
        electors=booth.electors, polling_location=booth.polling_location,
        contact=booth.contact.name if booth.contact else None, score=s.score, status=s.status,
        score_parts=[ScorePartOut(key=k, label=stats.COMPONENT_LABELS[k], value=v, weight=round(weights[k] * 100))
                     for k, v in s.components.items()],
        pending_tasks=s.pending, on_hold_tasks=s.on_hold, overdue_tasks=s.overdue,
        open_issues=s.open_issues, update_days=s.update_days,
        last_active=ago(s.last_activity),
        people=[BoothPersonOut(id=p.id, name=p.name, phone=p.phone, is_active=p.is_active,
                               is_contact=bool(booth.contact and booth.contact.id == p.id),
                               other_booths=booth_label([n for n in p.booth_numbers if n != booth.number])
                               if len(p.booth_numbers) > 1 else THIS_BOOTH_ONLY)
                for p in booth.people],
        tasks=[BoothTaskOut(id=t.id, title=t.title, assignee=t.assignee.name if t.assignee else None,
                            priority=t.priority.value, status=t.display_status, due=when(t.due_at)) for t in tasks],
        issues=[BoothIssueOut(id=i.id, kind=ISSUE_KIND[i.kind.value], priority=i.priority.value, status=i.status.value,
                              text=i.text, reported_by=i.reported_by.name if i.reported_by else UNKNOWN_REPORTER,
                              when=when(i.created_at)) for i in issues],
        feed=[_feed_out(e) for e in feed])
