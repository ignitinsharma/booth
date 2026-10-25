"""JSON API core routes."""
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, selectinload
from ...config import settings
from ...constants import SYSTEM_ACTOR, THIS_BOOTH_ONLY, UNKNOWN_REPORTER
from ...db import get_db
from ...models import AuditLog, Issue, Role, Task, User
from ...security import (PERMISSIONS, can, csrf_token, login_required, login_user, logout_user,
                         staff_required)
from ...labels import ISSUE_KIND, booth_label
from ...services import dashboard as dashboard_service
from ...services import search as search_service
from ...services import scope, stats
from ...timeutil import ago, greeting, long_date, utcnow, when
from ...services.auth import (DuplicateEmail, DuplicatePhone, RegisterError, attempt_login, change_password,
                              mask_phone, register_admin, reset_password)
from ...services.nav import nav_counts
from .schemas import (
    AttentionOut, AttentionReasonGroupOut, BoothDetailOut, BoothIssueOut, BoothOut, BoothPageOut, BoothPersonOut,
    BoothTaskOut, CriticalLeadingCauseOut, DashboardOut, FeedOut,
    LoginIn, MeOut, NavCountsOut, OrganisationSummaryOut, PasswordIn, ResetPasswordIn, ScorePartOut, SearchBoothOut, SearchIssueOut,
    SearchOut, SearchPersonOut, SearchTaskOut, SignupIn,
)


router = APIRouter()


def _me(user: User) -> MeOut:
    org = user.organisation
    phone = mask_phone(user.phone) if user.role == Role.admin else user.phone
    campaign = org.name if org else "Campaign"
    return MeOut(id=user.id, name=user.name, phone=phone, email=user.email, role=user.role.value,
                 organisation=OrganisationSummaryOut(id=org.id, name=org.name, is_tenant=org.is_tenant) if org else None,
                 booths=user.booth_numbers,
                 permissions=[key for key, _label, _grants in PERMISSIONS if can(user, key)],
                 campaign=campaign)


@router.get("/csrf")
def csrf(request: Request):
    """The session's CSRF token. Send it as X-CSRF-Token on every POST/PUT/PATCH/DELETE."""
    return {"token": csrf_token(request)}


@router.post("/auth/login", response_model=MeOut)
def login(body: LoginIn, request: Request, db: Session = Depends(get_db)):
    user, error, status = attempt_login(request, db, body.identifier or body.phone or "", body.password)
    if not user:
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
        attention=[AttentionOut(id=s.booth.id, number=s.booth.number, village=s.booth.village, score=s.score,
                                status=s.status, covered=s.covered, open_issues=s.open_issues, overdue=s.overdue,
                                last_activity=ago(s.last_activity)) for s in d["attention"]],
        feed=[FeedOut(id=e.id, kind=e.kind, action=e.action, actor=e.actor.name if e.actor else SYSTEM_ACTOR,
                      booth_id=e.booth_id, booth_number=e.booth.number if e.booth else None, when=when(e.created_at))
              for e in d["feed"]],
        reason_groups=[AttentionReasonGroupOut(**group) for group in d["reason_groups"]],
        critical_leading_cause=CriticalLeadingCauseOut(**d["critical_leading_cause"])
        if d["critical_leading_cause"] else None)


@router.get("/search", response_model=SearchOut)
def search(q: str = "", user: User = Depends(staff_required), db: Session = Depends(get_db)):
    r = search_service.run(db, user, q)
    return SearchOut(
        q=r["q"],
        booths=[SearchBoothOut(id=b.id, number=b.number, village=b.village, constituency=b.constituency.name,
                               people=len(b.assignments)) for b in r["booths"]],
        people=[SearchPersonOut(id=p.id, name=p.name, phone="" if p.role == Role.admin else p.phone or "",
                                booths=booth_label(p.booth_numbers) if p.role == Role.field else "", role=p.role.value)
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
                     status=s.status, pending_tasks=s.pending, overdue_tasks=s.overdue, open_issues=s.open_issues,
                     last_activity=s.last_activity, last_active=ago(s.last_activity),
                     attention_reasons=list(stats.attention_reasons(s, now))) for s in st.values()]


@router.get("/booths/page", response_model=BoothPageOut)
def booths_page(filter: str = "All", q: str = "", after: str | None = None,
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
    page = shown[:41]
    more = len(page) > 40
    page = page[:40]
    return BoothPageOut(
        items=[BoothOut(id=s.booth.id, number=s.booth.number, village=s.booth.village, electors=s.booth.electors,
                        constituency=s.booth.constituency.name, people=[p.name for p in s.people], score=s.score,
                        covered=any(p.role == Role.field and p.is_active for p in s.people), status=s.status,
                        pending_tasks=s.pending, overdue_tasks=s.overdue, open_issues=s.open_issues,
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
    feed = db.scalars(select(AuditLog).where(AuditLog.booth_id == booth.id).order_by(AuditLog.created_at.desc())
                      .limit(50).options(selectinload(AuditLog.actor)))
    weights = settings.score_weights
    return BoothDetailOut(
        id=booth.id, number=booth.number, village=booth.village, constituency=booth.constituency.name,
        electors=booth.electors, polling_location=booth.polling_location,
        contact=booth.contact.name if booth.contact else None, score=s.score, status=s.status,
        score_parts=[ScorePartOut(key=k, label=stats.COMPONENT_LABELS[k], value=v, weight=round(weights[k] * 100))
                     for k, v in s.components.items()],
        pending_tasks=s.pending, overdue_tasks=s.overdue, open_issues=s.open_issues, update_days=s.update_days,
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
        feed=[FeedOut(id=e.id, kind=e.kind, action=e.action, actor=e.actor.name if e.actor else SYSTEM_ACTOR,
                      booth_id=e.booth_id, booth_number=booth.number, when=when(e.created_at)) for e in feed])
