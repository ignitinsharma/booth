"""JSON API (v1) for the Next.js frontend (frontend/), a future native app or integrations.
Uses the same session login and scoping rules.
Interactive docs at /api/docs when DEBUG=1."""
from datetime import datetime

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, Response, UploadFile
from pydantic import BaseModel
from sqlalchemy import case, select
from sqlalchemy.orm import Session, selectinload

from ..config import settings
from ..db import get_db
from ..models import (AuditLog, Constituency, Issue, IssueStatus, Message, Priority, Role, Task, TaskEvent, TaskStatus,
                      User)
from ..security import (PERMISSIONS, admin_required, can, csrf_token, field_required, login_required, logout_user,
                        require_perm, staff_required)
from ..labels import ISSUE_KIND, ROLE, booth_label
from ..services import announcements as announcement_service
from ..services import dashboard as dashboard_service
from ..services import issues as issue_service
from ..services import people as people_service
from ..services import reports as report_service
from ..services import search as search_service
from ..services import tasks as task_service
from ..services import messaging, scope, stats, uploads
from ..services import field as field_service
from ..services import imports as import_service
from ..services import org as org_service
from ..services import users as user_service
from ..timeutil import ago, clock, greeting, long_date, timedelta, utcnow, when
from ..services.auth import attempt_login, change_password
from ..services.nav import nav_counts

router = APIRouter(prefix="/api/v1", tags=["api"])


class MeOut(BaseModel):
    id: int
    name: str
    phone: str
    role: str
    booths: list[int]
    permissions: list[str]
    campaign: str


class NavCountsOut(BaseModel):
    tasks: int     # overdue
    issues: int    # open
    messages: int  # unread


class AttentionOut(BaseModel):
    id: int
    number: int
    village: str
    score: int
    status: str  # attention | critical
    covered: bool
    open_issues: int
    overdue: int
    last_activity: str  # "2 hr ago", "never"


class FeedOut(BaseModel):
    id: int
    kind: str  # task | issue | message | update | assign | admin | info
    action: str
    actor: str
    booth_id: int | None
    booth_number: int | None
    when: str  # "Today 6:00 PM"


class DashboardOut(BaseModel):
    greeting: str
    date: str
    booths: int
    people: int
    activities_today: int
    health: dict[str, int]  # good / attention / critical
    uncovered: int
    issues: dict[str, int]  # urgent / open / resolved (last 7 days)
    attention: list[AttentionOut]
    feed: list[FeedOut]


class SearchBoothOut(BaseModel):
    id: int
    number: int
    village: str
    constituency: str
    people: int


class SearchPersonOut(BaseModel):
    id: int
    name: str
    phone: str
    booths: str  # "Booths 14 & 15"


class SearchIssueOut(BaseModel):
    id: int
    booth_number: int
    text: str
    status: str  # open | ack | resolved | dismissed
    priority: str
    when: str


class SearchOut(BaseModel):
    q: str
    booths: list[SearchBoothOut]
    people: list[SearchPersonOut]
    issues: list[SearchIssueOut]


class ScorePartOut(BaseModel):
    key: str
    label: str
    value: int   # 0-100
    weight: int  # percent


class BoothPersonOut(BaseModel):
    id: int
    name: str
    phone: str
    is_contact: bool
    is_active: bool
    other_booths: str  # "Booth 15", "this booth only"


class BoothTaskOut(BaseModel):
    id: int
    title: str
    assignee: str | None
    priority: str
    status: str  # pending | progress | done | overdue
    due: str     # "Today 6:00 PM", "—"


class BoothIssueOut(BaseModel):
    id: int
    kind: str
    priority: str
    status: str
    text: str
    reported_by: str
    when: str


class BoothDetailOut(BaseModel):
    id: int
    number: int
    village: str
    constituency: str
    electors: int
    polling_location: str
    contact: str | None
    score: int
    status: str
    score_parts: list[ScorePartOut]
    pending_tasks: int
    overdue_tasks: int
    open_issues: int
    update_days: int  # days with a daily update in the last 7
    last_active: str
    people: list[BoothPersonOut]
    tasks: list[BoothTaskOut]
    issues: list[BoothIssueOut]
    feed: list[FeedOut]


class PersonOut(BaseModel):
    id: int
    name: str
    phone: str
    is_active: bool
    booths: list[int]
    booths_label: str  # "Booths 14 & 15", "No booths"
    tasks_done: int
    tasks_total: int
    last_seen: str     # "2 hr ago", "never"


class PersonBoothOut(BaseModel):
    id: int
    number: int
    village: str
    is_contact: bool
    visible: bool  # inside the viewer's scope (link + actions allowed)


class PersonTaskOut(BaseModel):
    id: int
    title: str
    booth_number: int
    status: str  # pending | progress | done | overdue
    due: str


class PersonDetailOut(BaseModel):
    id: int
    name: str
    phone: str
    is_active: bool
    last_seen: str
    booths_label: str
    booths: list[PersonBoothOut]
    tasks: list[PersonTaskOut]
    tasks_done: int
    feed: list[FeedOut]


class TempPasswordOut(BaseModel):
    password: str


class AssignBoothOut(BaseModel):
    id: int
    number: int
    village: str
    covered: bool  # someone is assigned


class AssignPersonOut(BaseModel):
    id: int
    name: str
    phone: str
    booth_ids: list[int]


class AssignOptionsOut(BaseModel):
    booths: list[AssignBoothOut]
    people: list[AssignPersonOut]


class AssignIn(BaseModel):
    person_id: int | None = None  # None: create a new field person from new_name + new_phone
    new_name: str = ""
    new_phone: str = ""
    booth_ids: list[int] = []
    contact: str = "none"  # none | first | all


class AssignOut(BaseModel):
    person_id: int
    booths: list[int]
    temp_password: str | None  # only for a newly created person; show once


class TaskBoothOut(BaseModel):
    id: int
    number: int
    village: str
    people: list[dict]  # [{"id", "name"}] active people at the booth


class TaskPrefillOut(BaseModel):
    booth_id: int | None
    assignee_id: int | None
    title: str
    instructions: str
    issue_id: int | None


class TaskOptionsOut(BaseModel):
    booths: list[TaskBoothOut]
    prefill: TaskPrefillOut
    today: str  # YYYY-MM-DD in the campaign timezone


class TaskIn(BaseModel):
    title: str
    booth_id: int
    assignee_id: int | None = None
    priority: str = "normal"
    due_date: str = ""  # YYYY-MM-DD
    due_time: str = ""  # HH:MM; empty means 18:00
    instructions: str = ""
    issue_id: int | None = None


class TaskCreatedOut(BaseModel):
    id: int


class TaskEventOut(BaseModel):
    id: int
    kind: str  # created | started | progress | completed | reopened | extended | reassigned | note
    note: str
    author: str
    when: str
    photo: str | None  # /media/... URL of a photo sent from the field app


class TaskDetailOut(BaseModel):
    id: int
    title: str
    instructions: str
    booth_id: int
    booth_number: int
    village: str
    assignee_id: int | None
    assignee: str | None
    priority: str
    status: str  # pending | progress | done | overdue
    state: str   # stored status: pending | progress | done
    overdue: bool
    due: str
    created_by: str | None
    people: list[dict]  # [{"id", "name"}] active people at the booth (for reassigning)
    events: list[TaskEventOut]


class StatusIn(BaseModel):
    status: str  # pending | progress | done


class ExtendIn(BaseModel):
    hours: int = 24


class ReassignIn(BaseModel):
    assignee_id: int


class NoteIn(BaseModel):
    note: str


class TaskRefOut(BaseModel):
    id: int
    title: str


class IssueDetailOut(BaseModel):
    id: int
    booth_id: int
    booth_number: int
    village: str
    kind: str
    priority: str
    status: str  # open | ack | resolved | dismissed
    text: str
    reported_by: str | None
    reported: str      # when
    acknowledged: str  # when, "—" if not yet
    follow_up_task: TaskRefOut | None
    blocking_task: TaskRefOut | None
    latitude: float | None
    longitude: float | None
    photo: str | None  # /media/... URL
    voice: str | None
    closed_by: str | None
    closed: str | None  # when
    resolution_note: str


class CloseIn(BaseModel):
    note: str = ""


class AskIn(BaseModel):
    question: str = ""


class AskOut(BaseModel):
    thread_id: int


class ThreadSummaryOut(BaseModel):
    id: int
    title: str
    subtitle: str
    kind: str  # booth | direct
    booth_id: int | None
    last: str | None  # "You: …" / "Harpreet: …"
    when: str
    unread: int


class MessageOut(BaseModel):
    id: int
    body: str
    sender: str
    mine: bool
    when: str


class ThreadOut(BaseModel):
    id: int
    title: str
    subtitle: str
    kind: str
    booth_id: int | None
    messages: list[MessageOut]  # oldest first, last 100


class ReplyIn(BaseModel):
    body: str


class MessageBoothOut(BaseModel):
    id: int
    number: int
    village: str
    people: int


class MessagePersonOut(BaseModel):
    id: int
    name: str
    booths: str  # "Booths 14 & 15"


class NewMessageOptionsOut(BaseModel):
    booths: list[MessageBoothOut]
    people: list[MessagePersonOut]


class NewMessageIn(BaseModel):
    to: str  # person | booth | several | everyone
    body: str
    person_id: int | None = None
    booth_ids: list[int] = []


class NewMessageOut(BaseModel):
    thread_id: int | None  # set when exactly one conversation received it
    label: str


class AnnouncementOut(BaseModel):
    id: int
    title: str
    body: str
    priority: str  # normal | high | urgent
    audience: str  # "Booths 14 & 15 · contacts only", "24 booths"
    when: str
    created_by: str | None
    require_ack: bool
    acknowledged: int
    recipients: int


class AnnouncementIn(BaseModel):
    title: str
    body: str
    audience: str = "everyone"  # everyone | selected | contacts
    booth_ids: list[int] = []
    priority: str = "high"
    require_ack: bool = True


class CreatedOut(BaseModel):
    id: int


class RemindOut(BaseModel):
    reminded: int


class PasswordIn(BaseModel):
    current: str
    new: str
    confirm: str


class LoginIn(BaseModel):
    phone: str
    password: str


class BoothOut(BaseModel):
    id: int
    number: int
    village: str
    electors: int
    constituency: str
    people: list[str]
    score: int
    status: str
    pending_tasks: int
    overdue_tasks: int
    open_issues: int
    last_activity: datetime | None
    last_active: str  # "2 hr ago", "never"


class TaskOut(BaseModel):
    id: int
    title: str
    booth: int
    assignee: str | None
    priority: str
    status: str  # pending | progress | done | overdue
    due_at: datetime | None
    booth_id: int
    due: str  # "Today 6:00 PM", "—"
    overdue: bool
    state: str  # stored status: pending | progress | done (status above shows "overdue" instead)


class IssueOut(BaseModel):
    id: int
    booth: int
    kind: str
    priority: str
    status: str
    text: str
    reported_by: str | None
    created_at: datetime
    booth_id: int
    when: str
    has_photo: bool
    has_voice: bool
    blocking_task_id: int | None
    follow_up_task_id: int | None
    resolved_this_week: bool


def _me(user: User) -> MeOut:
    return MeOut(id=user.id, name=user.name, phone=user.phone, role=user.role.value, booths=user.booth_numbers,
                 permissions=[key for key, _label, _grants in PERMISSIONS if can(user, key)],
                 campaign=settings.campaign_name)


class ReportSummaryOut(BaseModel):
    booths: int
    people: int
    done: int
    issues: int
    uncovered: int


class ReportBoothOut(BaseModel):
    id: int
    number: int
    village: str
    people: int
    done: int          # completed in range
    overdue: int       # now
    open_issues: int   # now
    updates: int       # daily updates in range
    score: int
    status: str        # good | attention | critical


class ReportPersonOut(BaseModel):
    id: int
    name: str
    booths: list[int]
    done: int          # completed in range
    overdue: int       # now
    issues: int        # raised in range
    updates: int       # daily updates in range
    last_seen: str     # "2 hr ago", "never"


class ReportOut(BaseModel):
    range: str        # today | 7d | 30d (unknown values fall back to 7d)
    label: str        # "Last 7 days"
    date: str
    summary: ReportSummaryOut
    booths: list[ReportBoothOut]  # lowest score first
    people: list[ReportPersonOut]


class ConstituencyOut(BaseModel):
    id: int
    name: str
    booths: int


class OrgTotalsOut(BaseModel):
    constituencies: int
    booths: int
    people: int        # field people
    assignments: int


class OrgOut(BaseModel):
    name: str
    constituencies: list[ConstituencyOut]  # name order
    totals: OrgTotalsOut


class AccountOut(BaseModel):
    id: int
    name: str
    phone: str
    role: str                     # admin | leader | field
    is_active: bool
    booths: list[int]             # field people
    constituency_ids: list[int]   # leaders
    last_seen: str                # "2 hr ago", "never"


class ConstituencyOptionOut(BaseModel):
    id: int
    name: str


class AccountsOut(BaseModel):
    users: list[AccountOut]       # role then name
    counts: dict[str, int]        # per role
    constituencies: list[ConstituencyOptionOut]


class AccountIn(BaseModel):
    name: str
    phone: str
    role: str = "field"
    constituency_ids: list[int] = []


class AccountCreatedOut(BaseModel):
    id: int
    name: str
    phone: str
    password: str  # temporary; show once


class ConstituencyIdsIn(BaseModel):
    constituency_ids: list[int] = []


class ImportProblemOut(BaseModel):
    line: int
    message: str


class ImportCredentialOut(BaseModel):
    name: str
    phone: str
    password: str  # temporary; show once


class ImportOut(BaseModel):
    file: str
    read: int
    created: int
    updated: int
    errors: list[ImportProblemOut]           # any problem means nothing was imported
    credentials: list[ImportCredentialOut]   # new people only


class PermissionRowOut(BaseModel):
    key: str
    label: str
    grants: dict[str, bool | str]  # role -> True, False or a limited grant such as "Own scope"


class PermissionsOut(BaseModel):
    roles: list[dict[str, str]]  # [{"key", "label"}] in column order
    rows: list[PermissionRowOut]  # PERMISSIONS order (app/security.py)


class FieldBoothOut(BaseModel):
    id: int
    number: int
    village: str


class FieldAnnouncementOut(BaseModel):
    id: int
    title: str
    body: str
    priority: str  # normal | high | urgent
    require_ack: bool
    when: str


class FieldHomeTotalsOut(BaseModel):
    open_tasks: int    # my open tasks across all my booths
    overdue: int       # of those, past their due time
    open_issues: int   # open/ack issues at any of my booths
    booths: int
    streak: int


class FieldHomeBoothOut(BaseModel):
    id: int
    number: int
    village: str
    pending: int       # my open tasks here
    done: int          # my tasks done here (open ones and those finished in the last day)
    total: int
    open_issues: int   # open/ack issues at this booth


class FieldHomeDoneOut(BaseModel):
    id: int
    title: str
    booth: int         # booth number


class FieldHomeWeekOut(BaseModel):
    date: str          # YYYY-MM-DD
    label: str         # short weekday, e.g. "Mon"
    count: int         # my tasks completed that day
    tasks: list[FieldHomeDoneOut]  # first few of them (the day's list under the chart)


class FieldHomeIssueOut(BaseModel):
    id: int
    text: str
    booth: int         # booth number
    status: str        # "open" | "ack"
    mine: bool         # I reported it
    age: str           # "2 hr ago"


class FieldHomeOut(BaseModel):
    greeting: str
    first_name: str
    covers: str                       # "Booths 14 & 15", "" with no booths
    booths: list[FieldBoothOut]
    booth: FieldBoothOut | None       # the current booth (kept in the session, like the old /m app)
    pending: int                      # my open tasks at this booth
    open_issues: int                  # at this booth
    streak: int                       # days in a row with a daily update
    updated_today: bool
    unread: int
    announcements: list[FieldAnnouncementOut]  # waiting for me, newest first
    totals: FieldHomeTotalsOut                 # across all my booths (the Home dashboard)
    booth_rows: list[FieldHomeBoothOut]        # one row per booth I cover
    week: list[FieldHomeWeekOut]               # tasks completed per day, oldest first
    recent_issues: list[FieldHomeIssueOut]     # newest open/ack issues at my booths
    next_tasks: list[TaskOut]                  # my open tasks everywhere, most urgent first (Home "Up next")


class FieldTasksOut(BaseModel):
    booths: list[FieldBoothOut]
    booth: FieldBoothOut | None
    tasks: list[TaskOut]  # mine at the current booth: open by due date, completed last


class FieldBoardTaskOut(BaseModel):
    id: int
    title: str
    booth: int
    due: str      # "Today 6:00 PM", "—"
    bucket: str   # overdue | today | upcoming | completed
    overdue: bool


class FieldBoardBoothOut(BaseModel):
    id: int
    number: int
    village: str
    active: int     # my open tasks here (overdue + due today + upcoming)
    completed: int
    overdue: int
    tasks: list[FieldBoardTaskOut]  # overdue first, then due today/upcoming, completed last


class FieldBoardCountsOut(BaseModel):
    overdue: int
    today: int
    completed: int


class FieldTaskBoardOut(BaseModel):
    server_now: str  # campaign-time ISO stamp, for showing "as of" without trusting the device clock
    counts: FieldBoardCountsOut        # across every booth I cover (the summary pills)
    booths: list[FieldBoardBoothOut]   # one per booth I cover, urgent booths first


class FieldReportOptionsOut(BaseModel):
    booths: list[FieldBoothOut]
    booth: FieldBoothOut | None           # preselected: the blocking task's booth, else the current booth
    blocking: dict[str, int | str] | None  # {"id", "title"} when reporting from "Something is blocking me"
    kinds: list[dict[str, str]]            # [{"value", "label"}]


class FieldBoothProgressOut(BaseModel):
    id: int
    number: int
    village: str
    electors: int
    polling_location: str
    done: int   # my tasks done here (open ones and those finished in the last day)
    total: int


class FieldBoothsOut(BaseModel):
    booth: FieldBoothOut | None  # the current booth
    booths: list[FieldBoothProgressOut]


class FieldDailyExistingOut(BaseModel):
    summary: str
    households_visited: int
    has_problem: bool


class FieldDailyOut(BaseModel):
    date: str                                # "Friday, 16 October"
    booths: list[FieldBoothOut]
    booth: FieldBoothOut | None
    done_today: int                          # my tasks completed here in the last 24h
    remaining: int                           # my booths without an update today
    existing: FieldDailyExistingOut | None   # today's update for this booth, if already sent


class FieldDailyIn(BaseModel):
    booth_id: int
    summary: str = ""
    households_visited: int = 0
    has_problem: bool = False


class FieldDailySavedOut(BaseModel):
    created: bool
    booth_number: int


class FieldActivityOut(BaseModel):
    time: str    # "10:42 AM" in the campaign timezone
    action: str


class FieldMeOut(BaseModel):
    name: str
    initials: str
    phone: str
    covers: str  # "Booths 14 & 15", "" with no booths
    booths: int
    tasks_total: int
    tasks_done: int
    issues: int  # reported by me
    today: list[FieldActivityOut]  # my actions today, oldest first


class FieldBadgesOut(BaseModel):
    unread: int


class NameIn(BaseModel):
    name: str


@router.get("/csrf")
def csrf(request: Request):
    """The session's CSRF token. Send it as X-CSRF-Token on every POST/PUT/PATCH/DELETE."""
    return {"token": csrf_token(request)}


@router.post("/auth/login", response_model=MeOut)
def login(body: LoginIn, request: Request, db: Session = Depends(get_db)):
    user, error, status = attempt_login(request, db, body.phone, body.password)
    if not user:
        raise HTTPException(status, error)
    return _me(user)


@router.post("/auth/logout", status_code=204)
def logout(request: Request):
    logout_user(request)
    return Response(status_code=204)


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
    """Sidebar badges, the same numbers the old Jinja sidebar showed."""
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
        feed=[FeedOut(id=e.id, kind=e.kind, action=e.action, actor=e.actor.name if e.actor else "System",
                      booth_id=e.booth_id, booth_number=e.booth.number if e.booth else None, when=when(e.created_at))
              for e in d["feed"]])


@router.get("/search", response_model=SearchOut)
def search(q: str = "", user: User = Depends(staff_required), db: Session = Depends(get_db)):
    r = search_service.run(db, user, q)
    return SearchOut(
        q=r["q"],
        booths=[SearchBoothOut(id=b.id, number=b.number, village=b.village, constituency=b.constituency.name,
                               people=len(b.assignments)) for b in r["booths"]],
        people=[SearchPersonOut(id=p.id, name=p.name, phone=p.phone, booths=booth_label(p.booth_numbers))
                for p in r["people"]],
        issues=[SearchIssueOut(id=i.id, booth_number=i.booth.number, text=i.text, status=i.status.value,
                               priority=i.priority.value, when=when(i.created_at)) for i in r["issues"]])


@router.get("/booths", response_model=list[BoothOut])
def booths(user: User = Depends(login_required), db: Session = Depends(get_db)):
    st = stats.compute(db, scope.booths(db, user))
    return [BoothOut(id=s.booth.id, number=s.booth.number, village=s.booth.village, electors=s.booth.electors,
                     constituency=s.booth.constituency.name, people=[p.name for p in s.people], score=s.score,
                     status=s.status, pending_tasks=s.pending, overdue_tasks=s.overdue, open_issues=s.open_issues,
                     last_activity=s.last_activity, last_active=ago(s.last_activity)) for s in st.values()]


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
                               if len(p.booth_numbers) > 1 else "this booth only")
                for p in booth.people],
        tasks=[BoothTaskOut(id=t.id, title=t.title, assignee=t.assignee.name if t.assignee else None,
                            priority=t.priority.value, status=t.display_status, due=when(t.due_at)) for t in tasks],
        issues=[BoothIssueOut(id=i.id, kind=ISSUE_KIND[i.kind.value], priority=i.priority.value, status=i.status.value,
                              text=i.text, reported_by=i.reported_by.name if i.reported_by else "Unknown",
                              when=when(i.created_at)) for i in issues],
        feed=[FeedOut(id=e.id, kind=e.kind, action=e.action, actor=e.actor.name if e.actor else "System",
                      booth_id=e.booth_id, booth_number=booth.number, when=when(e.created_at)) for e in feed])


@router.get("/people", response_model=list[PersonOut])
def people(user: User = Depends(staff_required), db: Session = Depends(get_db)):
    d = people_service.listing(db, user)
    return [PersonOut(id=p.id, name=p.name, phone=p.phone, is_active=p.is_active, booths=p.booth_numbers,
                      booths_label=booth_label(p.booth_numbers), tasks_done=d["task_counts"].get(p.id, (0, 0))[0],
                      tasks_total=d["task_counts"].get(p.id, (0, 0))[1], last_seen=ago(p.last_seen_at))
            for p in d["people"]]


@router.get("/people/{person_id}", response_model=PersonDetailOut)
def person_detail(person_id: int, user: User = Depends(staff_required), db: Session = Depends(get_db)):
    person = scope.get_person(db, user, person_id)  # 404 outside the user's scope
    d = people_service.detail(db, user, person)
    return PersonDetailOut(
        id=person.id, name=person.name, phone=person.phone, is_active=person.is_active,
        last_seen=ago(person.last_seen_at), booths_label=booth_label(person.booth_numbers),
        booths=[PersonBoothOut(id=a.booth_id, number=a.booth.number, village=a.booth.village, is_contact=a.is_contact,
                               visible=a.booth_id in d["visible"])
                for a in sorted(person.assignments, key=lambda a: a.booth.number)],
        tasks=[PersonTaskOut(id=t.id, title=t.title, booth_number=t.booth.number, status=t.display_status,
                             due=when(t.due_at)) for t in d["tasks"]],
        tasks_done=d["done"],
        feed=[FeedOut(id=e.id, kind=e.kind, action=e.action, actor=e.actor.name if e.actor else "System",
                      booth_id=e.booth_id, booth_number=e.booth.number if e.booth else None, when=when(e.created_at))
              for e in d["feed"]])


@router.post("/people/{person_id}/booths/{booth_id}/remove", status_code=204)
def person_remove_booth(person_id: int, booth_id: int, user: User = Depends(require_perm("assign_people")),
                        db: Session = Depends(get_db)):
    person, booth = scope.get_person(db, user, person_id), scope.get_booth(db, user, booth_id)
    if people_service.remove_booth(db, user, person, booth):
        db.commit()
    return Response(status_code=204)


@router.post("/people/{person_id}/booths/{booth_id}/contact", status_code=204)
def person_make_contact(person_id: int, booth_id: int, user: User = Depends(require_perm("assign_people")),
                        db: Session = Depends(get_db)):
    person, booth = scope.get_person(db, user, person_id), scope.get_booth(db, user, booth_id)
    if people_service.make_contact(db, user, person, booth):
        db.commit()
    return Response(status_code=204)


@router.post("/people/{person_id}/active", status_code=204)
def person_toggle_active(person_id: int, user: User = Depends(require_perm("assign_people")),
                         db: Session = Depends(get_db)):
    people_service.toggle_active(db, user, scope.get_person(db, user, person_id))
    db.commit()
    return Response(status_code=204)


@router.post("/people/{person_id}/reset-password", response_model=TempPasswordOut)
def person_reset_password(person_id: int, user: User = Depends(require_perm("assign_people")),
                          db: Session = Depends(get_db)):
    password = people_service.reset_password(db, user, scope.get_person(db, user, person_id))
    db.commit()
    return TempPasswordOut(password=password)


@router.get("/assign/options", response_model=AssignOptionsOut)
def assign_options(user: User = Depends(require_perm("assign_people")), db: Session = Depends(get_db)):
    o = people_service.assign_options(db, user)
    return AssignOptionsOut(
        booths=[AssignBoothOut(id=b.id, number=b.number, village=b.village, covered=b.id in o["covered"])
                for b in o["booths"]],
        people=[AssignPersonOut(id=p.id, name=p.name, phone=p.phone, booth_ids=o["person_booths"][p.id])
                for p in o["people"]])


@router.post("/assign", response_model=AssignOut)
def assign(body: AssignIn, user: User = Depends(require_perm("assign_people")), db: Session = Depends(get_db)):
    try:
        person, numbers, password = people_service.assign(db, user, body.person_id, body.new_name, body.new_phone,
                                                          body.booth_ids, body.contact)
    except people_service.AssignError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return AssignOut(person_id=person.id, booths=numbers, temp_password=password)


@router.get("/tasks/new-options", response_model=TaskOptionsOut)
def task_options(booth: int | None = None, person: int | None = None, issue: int | None = None,
                 user: User = Depends(require_perm("create_task")), db: Session = Depends(get_db)):
    o = task_service.new_options(db, user, booth, person, issue)
    return TaskOptionsOut(
        booths=[TaskBoothOut(id=b.id, number=b.number, village=b.village, people=o["people_by_booth"][b.id])
                for b in o["booths"]],
        prefill=TaskPrefillOut(**o["prefill"]), today=o["today"])


@router.post("/tasks", response_model=TaskCreatedOut)
def task_create(body: TaskIn, user: User = Depends(require_perm("create_task")), db: Session = Depends(get_db)):
    try:
        task = task_service.create(db, user, **body.model_dump())
    except task_service.TaskError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return TaskCreatedOut(id=task.id)


@router.get("/reports", response_model=ReportOut)
def reports(range: str = "7d", user: User = Depends(require_perm("view_reports")), db: Session = Depends(get_db)):
    rng = report_service.clean_range(range)
    r = report_service.report(db, user, rng)
    return ReportOut(
        range=rng, label=report_service.RANGES[rng][0],
        date=long_date(), summary=ReportSummaryOut(**r["summary"]),
        booths=[ReportBoothOut(id=s.booth.id, number=s.booth.number, village=s.booth.village, people=len(s.people),
                               done=done, overdue=s.overdue, open_issues=s.open_issues, updates=updates,
                               score=s.score, status=s.status) for s, done, _raised, updates in r["brows"]],
        people=[ReportPersonOut(id=p.id, name=p.name, booths=p.booth_numbers, done=done, overdue=overdue,
                                issues=issues, updates=updates, last_seen=ago(p.last_seen_at))
                for p, done, overdue, issues, updates in r["prows"]])


@router.get("/reports/booths.csv")
def reports_booths_csv(range: str = "7d", user: User = Depends(require_perm("export_data")),
                       db: Session = Depends(get_db)):
    return report_service.booths_csv(db, user, range)


@router.get("/reports/people.csv")
def reports_people_csv(range: str = "7d", user: User = Depends(require_perm("export_data")),
                       db: Session = Depends(get_db)):
    return report_service.people_csv(db, user, range)


@router.get("/announcements", response_model=list[AnnouncementOut])
def announcements(user: User = Depends(staff_required), db: Session = Depends(get_db)):
    out = []
    for a, acked, total in announcement_service.listing(db, user):
        numbers = [b.number for b in a.booths]
        where = booth_label(numbers) if len(numbers) <= 6 else f"{len(numbers)} booths"
        out.append(AnnouncementOut(
            id=a.id, title=a.title, body=a.body, priority=a.priority.value,
            audience=where + (" · contacts only" if a.contacts_only else ""), when=when(a.created_at),
            created_by=a.created_by.name if a.created_by else None, require_ack=a.require_ack,
            acknowledged=acked, recipients=total))
    return out


@router.post("/announcements", response_model=CreatedOut)
def announcement_publish(body: AnnouncementIn, user: User = Depends(require_perm("announce")),
                         db: Session = Depends(get_db)):
    try:
        a = announcement_service.publish(db, user, title=body.title, body=body.body, audience=body.audience,
                                         booth_ids=body.booth_ids, priority=body.priority,
                                         require_ack=body.require_ack)
    except announcement_service.AnnouncementError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return CreatedOut(id=a.id)


@router.post("/announcements/{ann_id}/remind", response_model=RemindOut)
def announcement_remind(ann_id: int, user: User = Depends(require_perm("announce")), db: Session = Depends(get_db)):
    ann = announcement_service.get(db, user, ann_id)
    if not ann:
        raise HTTPException(404, "Announcement not found")
    reminded = announcement_service.remind(db, user, ann)
    db.commit()
    return RemindOut(reminded=reminded)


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
                     messages=[MessageOut(id=m.id, body=m.body, sender=m.sender.name if m.sender else "Deleted user",
                                          mine=m.sender_id == user.id, when=when(m.created_at)) for m in msgs])


@router.post("/messages/threads/{thread_id}", status_code=204)
def message_reply(thread_id: int, body: ReplyIn, user: User = Depends(require_perm("send_message")),
                  db: Session = Depends(get_db)):
    t = messaging.get_thread(db, user, thread_id)
    if body.body.strip():
        messaging.post(db, t, user, body.body)
        db.commit()
    return Response(status_code=204)


@router.get("/tasks", response_model=list[TaskOut])
def tasks(status: TaskStatus | None = None, user: User = Depends(login_required), db: Session = Depends(get_db)):
    q = select(Task).where(Task.booth_id.in_(scope.booth_ids(user)))
    if not user.is_staff:
        q = q.where(Task.assignee_id == user.id)
    if status:
        q = q.where(Task.status == status)
    # open work first, by due date (no due date last); completed at the end - same as the Jinja /tasks page
    q = (q.options(selectinload(Task.booth), selectinload(Task.assignee))
         .order_by(Task.status == TaskStatus.done, Task.due_at.is_(None), Task.due_at, Task.id.desc()).limit(500))
    return [_task_out(t) for t in db.scalars(q)]


def _task_out(t: Task) -> TaskOut:
    return TaskOut(id=t.id, title=t.title, booth=t.booth.number, assignee=t.assignee.name if t.assignee else None,
                   priority=t.priority.value, status=t.display_status, due_at=t.due_at, booth_id=t.booth_id,
                   due=when(t.due_at), overdue=t.is_overdue, state=t.status.value)


@router.get("/tasks/{task_id}", response_model=TaskDetailOut)
def task_detail(task_id: int, user: User = Depends(staff_required), db: Session = Depends(get_db)):
    t = db.scalar(task_service.visible(user).where(Task.id == task_id).options(
        selectinload(Task.booth), selectinload(Task.assignee), selectinload(Task.created_by),
        selectinload(Task.events).selectinload(TaskEvent.author)))
    if not t:
        raise HTTPException(404, "Task not found")  # also outside the user's scope
    return _task_detail_out(t, people=True)


def _task_detail_out(t: Task, people: bool) -> TaskDetailOut:
    """Shared by the leaders' task page and the field app (which doesn't need the booth's people)."""
    return TaskDetailOut(
        id=t.id, title=t.title, instructions=t.instructions, booth_id=t.booth_id, booth_number=t.booth.number,
        village=t.booth.village, assignee_id=t.assignee_id, assignee=t.assignee.name if t.assignee else None,
        priority=t.priority.value, status=t.display_status, state=t.status.value, overdue=t.is_overdue,
        due=when(t.due_at), created_by=t.created_by.name if t.created_by else None,
        people=[{"id": a.user.id, "name": a.user.name} for a in t.booth.assignments if a.user.is_active] if people else [],
        events=[TaskEventOut(id=e.id, kind=e.kind, note=e.note, author=e.author.name if e.author else "System",
                             when=when(e.created_at), photo=f"/media/{e.attachment}" if e.attachment else None)
                for e in t.events])


@router.post("/tasks/{task_id}/status", status_code=204)
def task_set_status(task_id: int, body: StatusIn, user: User = Depends(require_perm("create_task")),
                    db: Session = Depends(get_db)):
    if body.status not in TaskStatus.__members__:
        raise HTTPException(400, "Unknown status")
    task_service.set_status(db, task_service.get(db, user, task_id), user, TaskStatus(body.status))
    db.commit()
    return Response(status_code=204)


@router.post("/tasks/{task_id}/extend", status_code=204)
def task_extend(task_id: int, body: ExtendIn, user: User = Depends(require_perm("create_task")),
                db: Session = Depends(get_db)):
    task_service.extend(db, task_service.get(db, user, task_id), user, body.hours)
    db.commit()
    return Response(status_code=204)


@router.post("/tasks/{task_id}/reassign", status_code=204)
def task_reassign(task_id: int, body: ReassignIn, user: User = Depends(require_perm("create_task")),
                  db: Session = Depends(get_db)):
    try:
        task_service.reassign(db, task_service.get(db, user, task_id), user, body.assignee_id)
    except task_service.TaskError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return Response(status_code=204)


@router.post("/tasks/{task_id}/note", status_code=204)
def task_note(task_id: int, body: NoteIn, user: User = Depends(staff_required), db: Session = Depends(get_db)):
    if task_service.add_note(task_service.get(db, user, task_id), user, body.note):
        db.commit()
    return Response(status_code=204)


@router.get("/issues", response_model=list[IssueOut])
def issues(status: IssueStatus | None = None, user: User = Depends(login_required), db: Session = Depends(get_db)):
    q = select(Issue).where(Issue.booth_id.in_(scope.booth_ids(user)))
    if status:
        q = q.where(Issue.status == status)
    # most urgent first, newest first within each priority - same as the Jinja /issues page
    urgency = {Priority.urgent: 0, Priority.high: 1, Priority.normal: 2}
    week_ago = utcnow() - timedelta(days=7)
    q = q.options(selectinload(Issue.booth), selectinload(Issue.reported_by)).order_by(
        case(urgency, value=Issue.priority), Issue.created_at.desc()).limit(500)
    return [IssueOut(id=i.id, booth=i.booth.number, kind=i.kind.value, priority=i.priority.value,
                     status=i.status.value, text=i.text, reported_by=i.reported_by.name if i.reported_by else None,
                     created_at=i.created_at, booth_id=i.booth_id, when=when(i.created_at),
                     has_photo=bool(i.attachment), has_voice=bool(i.voice), blocking_task_id=i.blocking_task_id,
                     follow_up_task_id=i.follow_up_task_id,
                     resolved_this_week=bool(i.resolved_at and i.resolved_at >= week_ago)) for i in db.scalars(q)]


@router.get("/issues/{issue_id}", response_model=IssueDetailOut)
def issue_detail(issue_id: int, user: User = Depends(staff_required), db: Session = Depends(get_db)):
    i = issue_service.get(db, user, issue_id)  # 404 outside the user's scope

    def ref(t: Task | None) -> TaskRefOut | None:
        return TaskRefOut(id=t.id, title=t.title) if t else None

    return IssueDetailOut(
        id=i.id, booth_id=i.booth_id, booth_number=i.booth.number, village=i.booth.village, kind=i.kind.value,
        priority=i.priority.value, status=i.status.value, text=i.text,
        reported_by=i.reported_by.name if i.reported_by else None, reported=when(i.created_at),
        acknowledged=when(i.acknowledged_at), follow_up_task=ref(i.follow_up_task), blocking_task=ref(i.blocking_task),
        latitude=i.latitude, longitude=i.longitude, photo=f"/media/{i.attachment}" if i.attachment else None,
        voice=f"/media/{i.voice}" if i.voice else None,
        closed_by=i.resolved_by.name if i.resolved_by and not i.is_open else None,
        closed=when(i.resolved_at) if i.resolved_at and not i.is_open else None, resolution_note=i.resolution_note)


def _close_issue(db: Session, user: User, issue_id: int, status: IssueStatus, note: str) -> Response:
    try:
        issue_service.close(db, issue_service.get(db, user, issue_id), user, status, note)
    except issue_service.IssueError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return Response(status_code=204)


@router.post("/issues/{issue_id}/resolve", status_code=204)
def issue_resolve(issue_id: int, body: CloseIn, user: User = Depends(require_perm("resolve_issue")),
                  db: Session = Depends(get_db)):
    return _close_issue(db, user, issue_id, IssueStatus.resolved, body.note)


@router.post("/issues/{issue_id}/dismiss", status_code=204)
def issue_dismiss(issue_id: int, body: CloseIn, user: User = Depends(require_perm("resolve_issue")),
                  db: Session = Depends(get_db)):
    return _close_issue(db, user, issue_id, IssueStatus.dismissed, body.note)


@router.post("/issues/{issue_id}/reopen", status_code=204)
def issue_reopen(issue_id: int, user: User = Depends(require_perm("resolve_issue")), db: Session = Depends(get_db)):
    if issue_service.reopen(db, issue_service.get(db, user, issue_id), user):
        db.commit()
    return Response(status_code=204)


@router.post("/issues/{issue_id}/ask", response_model=AskOut)
def issue_ask(issue_id: int, body: AskIn, user: User = Depends(require_perm("resolve_issue")),
              db: Session = Depends(get_db)):
    try:
        thread_id = issue_service.ask(db, issue_service.get(db, user, issue_id), user, body.question)
    except issue_service.IssueError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return AskOut(thread_id=thread_id)


@router.post("/issues/{issue_id}/ack", status_code=204)
def issue_ack(issue_id: int, user: User = Depends(require_perm("resolve_issue")), db: Session = Depends(get_db)):
    if issue_service.acknowledge(db, issue_service.get(db, user, issue_id), user):
        db.commit()
    return Response(status_code=204)


@router.get("/admin/org", response_model=OrgOut)
def admin_org(user: User = Depends(admin_required), db: Session = Depends(get_db)):
    o = org_service.overview(db)
    db.commit()  # get_org creates the organisation on first use
    return OrgOut(name=o["org"].name, totals=OrgTotalsOut(**o["totals"]),
                  constituencies=[ConstituencyOut(id=c.id, name=c.name, booths=n) for c, n in o["rows"]])


@router.post("/admin/org", status_code=204)
def admin_org_rename(body: NameIn, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    try:
        org_service.rename(db, user, body.name)
    except org_service.OrgError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return Response(status_code=204)


@router.post("/admin/constituencies", response_model=CreatedOut)
def admin_add_constituency(body: NameIn, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    try:
        c = org_service.add_constituency(db, user, body.name)
    except org_service.OrgError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return CreatedOut(id=c.id)


def _account(db: Session, user_id: int) -> User:
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(404, "Account not found")
    return target


@router.get("/admin/users", response_model=AccountsOut)
def admin_users(user: User = Depends(admin_required), db: Session = Depends(get_db)):
    o = user_service.listing(db)
    counts = {r.value: o["counts"].get(r.value, 0) for r in Role}
    return AccountsOut(
        users=[AccountOut(id=u.id, name=u.name, phone=u.phone, role=u.role.value, is_active=u.is_active,
                          booths=u.booth_numbers, constituency_ids=[c.id for c in u.constituencies],
                          last_seen=ago(u.last_seen_at)) for u in o["users"]],
        counts=counts, constituencies=[ConstituencyOptionOut(id=c.id, name=c.name) for c in o["constituencies"]])


@router.post("/admin/users", response_model=AccountCreatedOut)
def admin_create_user(body: AccountIn, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    try:
        new, password = user_service.create(db, user, **body.model_dump())
    except user_service.UserError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return AccountCreatedOut(id=new.id, name=new.name, phone=new.phone, password=password)


@router.post("/admin/users/{user_id}/constituencies", status_code=204)
def admin_set_constituencies(user_id: int, body: ConstituencyIdsIn, user: User = Depends(admin_required),
                             db: Session = Depends(get_db)):
    try:
        user_service.set_constituencies(db, user, _account(db, user_id), body.constituency_ids)
    except user_service.UserError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return Response(status_code=204)


@router.post("/admin/users/{user_id}/active", status_code=204)
def admin_toggle_user(user_id: int, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    try:
        user_service.toggle_active(db, user, _account(db, user_id))
    except user_service.UserError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return Response(status_code=204)


@router.post("/admin/users/{user_id}/reset-password", response_model=TempPasswordOut)
def admin_reset_password(user_id: int, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    password = people_service.reset_password(db, user, _account(db, user_id))
    db.commit()
    return TempPasswordOut(password=password)


async def _import_input(db: Session, constituency_id: int, file: UploadFile) -> tuple[Constituency, list]:
    const = db.get(Constituency, constituency_id)
    if not const:
        raise HTTPException(404, "Constituency not found")
    try:
        return const, await import_service.read_csv(file)
    except import_service.CsvError as e:
        raise HTTPException(400, str(e))


def _import_out(r: dict) -> ImportOut:
    return ImportOut(file=r["file"], read=r["read"], created=r["created"], updated=r["updated"],
                     errors=[ImportProblemOut(line=n, message=m) for n, m in r["errors"]],
                     credentials=[ImportCredentialOut(name=n, phone=p, password=pw) for n, p, pw in r["credentials"]])


@router.post("/admin/import/booths", response_model=ImportOut)
async def admin_import_booths(constituency_id: int = Form(...), file: UploadFile = File(...),
                              update_existing: bool = Form(False), user: User = Depends(admin_required),
                              db: Session = Depends(get_db)):
    const, rows = await _import_input(db, constituency_id, file)
    result = import_service.import_booths(db, user, const, rows, file.filename, update_existing)
    db.commit()
    return _import_out(result)


@router.post("/admin/import/people", response_model=ImportOut)
async def admin_import_people(constituency_id: int = Form(...), file: UploadFile = File(...),
                              user: User = Depends(admin_required), db: Session = Depends(get_db)):
    const, rows = await _import_input(db, constituency_id, file)
    result = import_service.import_people(db, user, const, rows, file.filename)
    db.commit()
    return _import_out(result)


@router.get("/admin/permissions", response_model=PermissionsOut)
def admin_permissions(user: User = Depends(admin_required)):
    # rendered straight from the table the server enforces, so the page can't drift from the rules
    return PermissionsOut(roles=[{"key": r.value, "label": ROLE[r.value]} for r in Role],
                          rows=[PermissionRowOut(key=k, label=label, grants={r.value: g for r, g in grants.items()})
                                for k, label, grants in PERMISSIONS])


# ── field app (/m) ─────────────────────────────────────────────────────────

def _field_booth(b) -> FieldBoothOut:
    return FieldBoothOut(id=b.id, number=b.number, village=b.village)


@router.get("/m/home", response_model=FieldHomeOut)
def field_home(request: Request, booth: int | None = None, user: User = Depends(field_required),
               db: Session = Depends(get_db)):
    b = field_service.current_booth(request, user, booth)
    h = field_service.home_summary(db, user, b)
    return FieldHomeOut(
        greeting=greeting(), first_name=user.first_name, covers=booth_label(user.booth_numbers) if user.booths else "",
        booths=[_field_booth(x) for x in user.booths], booth=_field_booth(b) if b else None,
        pending=h["pending"], open_issues=h["open_issues"], streak=h["streak"], updated_today=h["updated_today"],
        unread=messaging.unread_total(db, user),
        announcements=[FieldAnnouncementOut(id=a.id, title=a.title, body=a.body, priority=a.priority.value,
                                            require_ack=a.require_ack, when=when(a.created_at))
                       for a in h["announcements"]],
        totals=FieldHomeTotalsOut(**field_service.home_totals(db, user, h["streak"])),
        booth_rows=[FieldHomeBoothOut(**x) for x in field_service.booth_rows(db, user)],
        week=[FieldHomeWeekOut(**x) for x in field_service.week_activity(db, user)],
        next_tasks=[_task_out(t) for t in field_service.next_tasks(db, user, limit=3)],
        recent_issues=[FieldHomeIssueOut(id=i.id, text=i.text, booth=i.booth.number, status=i.status.value,
                                         mine=i.reported_by_id == user.id, age=ago(i.created_at))
                       for i in field_service.recent_issues(db, user, limit=3)])


@router.post("/m/announcements/{ann_id}/ack", status_code=204)
def field_ack(ann_id: int, user: User = Depends(field_required), db: Session = Depends(get_db)):
    if not field_service.acknowledge(db, user, ann_id):
        raise HTTPException(404, "Announcement not found")
    db.commit()
    return Response(status_code=204)


@router.get("/m/badges", response_model=FieldBadgesOut)
def field_badges(user: User = Depends(field_required), db: Session = Depends(get_db)):
    return FieldBadgesOut(unread=messaging.unread_total(db, user))


@router.get("/m/tasks", response_model=FieldTasksOut)
def field_tasks(request: Request, booth: int | None = None, user: User = Depends(field_required),
                db: Session = Depends(get_db)):
    b = field_service.current_booth(request, user, booth)
    return FieldTasksOut(booths=[_field_booth(x) for x in user.booths], booth=_field_booth(b) if b else None,
                         tasks=[_task_out(t) for t in field_service.my_tasks(db, user, b)])



@router.get("/m/task-board", response_model=FieldTaskBoardOut)
def field_task_board(user: User = Depends(field_required), db: Session = Depends(get_db)):
    """Every task of mine, grouped under each booth I cover: the field tasks page in one request."""
    return FieldTaskBoardOut(**field_service.task_board(db, user))


class NoteIn(BaseModel):
    note: str = ""


@router.get("/m/tasks/{task_id}", response_model=TaskDetailOut)
def field_task(task_id: int, user: User = Depends(field_required), db: Session = Depends(get_db)):
    return _task_detail_out(field_service.my_task(db, user, task_id), people=False)


@router.post("/m/tasks/{task_id}/start", status_code=204)
def field_task_start(task_id: int, user: User = Depends(field_required), db: Session = Depends(get_db)):
    field_service.start_task(db, user, field_service.my_task(db, user, task_id))
    db.commit()
    return Response(status_code=204)


@router.post("/m/tasks/{task_id}/update", status_code=204)
async def field_task_update(task_id: int, note: str = Form(""), photo: UploadFile | None = File(None),
                            upload_id: int | None = Form(None), user: User = Depends(field_required),
                            db: Session = Depends(get_db)):
    task = field_service.my_task(db, user, task_id)
    if upload_id is not None and photo is not None and photo.filename:
        raise HTTPException(400, "Send one photo, not both a file and an upload id")
    claimed = uploads.claim(db, user, upload_id, "task_photo", task=task) if upload_id is not None else None
    name = claimed.name if claimed else await uploads.save(photo, "image")
    if not note.strip() and not name:
        raise HTTPException(400, "Add a note or a photo")
    if not field_service.send_update(db, user, task, note, name):
        raise HTTPException(400, "Add a note or a photo")  # e.g. an empty photo file
    if claimed:
        db.flush()
        uploads.mark_attached(db, claimed, task_event_id=task.events[-1].id)
    db.commit()
    return Response(status_code=204)


@router.post("/m/tasks/{task_id}/complete", status_code=204)
def field_task_complete(task_id: int, body: NoteIn, user: User = Depends(field_required),
                        db: Session = Depends(get_db)):
    field_service.complete_task(db, user, field_service.my_task(db, user, task_id), body.note)
    db.commit()
    return Response(status_code=204)


@router.get("/m/report-options", response_model=FieldReportOptionsOut)
def field_report_options(request: Request, task: int | None = None, user: User = Depends(field_required),
                         db: Session = Depends(get_db)):
    blocking = field_service.my_task(db, user, task) if task else None
    b = blocking.booth if blocking else field_service.current_booth(request, user)
    return FieldReportOptionsOut(
        booths=[_field_booth(x) for x in user.booths], booth=_field_booth(b) if b else None,
        blocking={"id": blocking.id, "title": blocking.title} if blocking else None,
        kinds=[{"value": k, "label": label} for k, label in ISSUE_KIND.items()])


@router.post("/m/issues", response_model=CreatedOut)
async def field_report(booth_id: int = Form(...), kind: str = Form("problem"), text: str = Form(""),
                       priority: str = Form("normal"), task_id: int | None = Form(None), latitude: str = Form(""),
                       longitude: str = Form(""), photo: UploadFile | None = File(None),
                       voice: UploadFile | None = File(None), photo_upload_id: int | None = Form(None),
                       voice_upload_id: int | None = Form(None), user: User = Depends(field_required),
                       db: Session = Depends(get_db)):
    field_service.own_booth(user, booth_id)  # before any file is saved
    if task_id:
        field_service.my_task(db, user, task_id)
    if (photo is not None and photo.filename and photo_upload_id is not None) or \
            (voice is not None and voice.filename and voice_upload_id is not None):
        raise HTTPException(400, "Send one file per attachment, not both a file and an upload id")
    claimed = []
    photo_name = None
    if photo_upload_id is not None:
        row = uploads.claim(db, user, photo_upload_id, "issue_photo", booth_id=booth_id)
        claimed.append(row)
        photo_name = row.name
    else:
        photo_name = await uploads.save(photo, "image")
    voice_name = None
    if voice_upload_id is not None:
        row = uploads.claim(db, user, voice_upload_id, "issue_voice", booth_id=booth_id)
        claimed.append(row)
        voice_name = row.name
    else:
        voice_name = await uploads.save(voice, "audio")
    if not text.strip() and not photo_name and not voice_name:
        raise HTTPException(400, "Tell us what happened — type, add a photo or record a voice note")
    try:
        issue = field_service.report_issue(
            db, user, booth_id=booth_id, kind=kind, text=text, priority=priority, task_id=task_id,
            latitude=latitude, longitude=longitude, photo=photo_name, voice=voice_name)
    except field_service.ReportError as e:
        raise HTTPException(400, str(e))
    for row in claimed:
        uploads.mark_attached(db, row, issue_id=issue.id)
    db.commit()
    return CreatedOut(id=issue.id)


@router.get("/m/booths", response_model=FieldBoothsOut)
def field_booths(request: Request, user: User = Depends(field_required), db: Session = Depends(get_db)):
    b = field_service.current_booth(request, user)
    progress = field_service.booths_progress(db, user)
    return FieldBoothsOut(booth=_field_booth(b) if b else None, booths=[
        FieldBoothProgressOut(id=x.id, number=x.number, village=x.village, electors=x.electors or 0,
                              polling_location=x.polling_location or "", done=progress.get(x.id, (0, 0))[0],
                              total=progress.get(x.id, (0, 0))[1]) for x in user.booths])


@router.get("/m/daily", response_model=FieldDailyOut)
def field_daily(request: Request, booth: int | None = None, user: User = Depends(field_required),
                db: Session = Depends(get_db)):
    b = field_service.current_booth(request, user, booth)
    d = field_service.daily_summary(db, user, b)
    e = d["existing"]
    return FieldDailyOut(
        date=long_date(), booths=[_field_booth(x) for x in user.booths], booth=_field_booth(b) if b else None,
        done_today=d["done_today"] or 0, remaining=d["remaining"],
        existing=FieldDailyExistingOut(summary=e.summary, households_visited=e.households_visited,
                                       has_problem=e.has_problem) if e else None)


@router.post("/m/daily", response_model=FieldDailySavedOut)
def field_daily_save(body: FieldDailyIn, user: User = Depends(field_required), db: Session = Depends(get_db)):
    booth = field_service.own_booth(user, body.booth_id)
    created = field_service.save_daily(db, user, booth, body.summary, body.households_visited, body.has_problem)
    db.commit()
    return FieldDailySavedOut(created=created, booth_number=booth.number)


@router.get("/m/me", response_model=FieldMeOut)
def field_me(user: User = Depends(field_required), db: Session = Depends(get_db)):
    m = field_service.me_summary(db, user)
    return FieldMeOut(name=user.name, initials=user.initials, phone=user.phone,
                      covers=booth_label(user.booth_numbers) if user.booths else "", booths=len(user.booths),
                      tasks_total=m["task_total"], tasks_done=m["task_done"], issues=m["issues"],
                      today=[FieldActivityOut(time=clock(e.created_at), action=e.action) for e in m["today"]])
