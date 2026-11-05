"""JSON API request and response models."""
from datetime import date, datetime

from pydantic import BaseModel, Field


class OrganisationSummaryOut(BaseModel):
    id: int
    name: str
    is_tenant: bool


class MeOut(BaseModel):
    id: int
    name: str
    phone: str | None
    email: str | None
    role: str
    organisation: OrganisationSummaryOut | None
    booths: list[int]
    permissions: list[str]
    campaign: str
    summary_enabled: bool


class SummaryItemOut(BaseModel):
    thread_id: int
    title: str
    kind: str
    message_count: int
    summary: str
    bullets: list[str]
    status: str  # pending | completed | failed


class SummariesOut(BaseModel):
    enabled: bool
    date: date
    items: list[SummaryItemOut]
    pending: int
    failed: int
    is_fallback: bool = False


class NavCountsOut(BaseModel):
    tasks: int     # overdue
    issues: int    # open
    messages: int
    announcements: int


class AttentionOut(BaseModel):
    id: int
    number: int
    village: str
    score: int
    status: str  # attention | critical
    covered: bool
    open_issues: int
    overdue: int
    last_activity: str


class FeedDailyUpdateOut(BaseModel):
    id: int
    households_visited: int
    summary: str
    tasks_completed_24h: int | None
    has_problem: bool | None


class FeedOut(BaseModel):
    id: int
    kind: str  # task | issue | message | update | assign | admin | info
    action: str
    actor: str
    actor_id: int | None = None
    actor_role: str | None = None
    booth_id: int | None
    booth_number: int | None
    booth_village: str | None = None
    when: str
    daily_update: FeedDailyUpdateOut | None = None


class ActivityEntryOut(FeedOut):
    created_at: datetime
    day: date
    time: str


class ActivityStatsOut(BaseModel):
    updates_submitted: int
    households_visited: int
    booths_reported: int
    booths_not_reported: int
    tasks_completed: int


class ActivityPageOut(BaseModel):
    items: list[ActivityEntryOut]
    next_cursor: str | None
    stats: ActivityStatsOut
    start_date: date
    end_date: date


class ActivityOptionOut(BaseModel):
    id: int
    label: str


class ActivityOptionsOut(BaseModel):
    booths: list[ActivityOptionOut]
    people: list[ActivityOptionOut]


class AttentionReasonBoothOut(BaseModel):
    id: int
    number: int
    village: str


class AttentionReasonGroupOut(BaseModel):
    reason: str
    count: int
    booths: list[AttentionReasonBoothOut]
    overdue_tasks: int | None


class CriticalLeadingCauseOut(BaseModel):
    component: str
    affected: int
    total: int


class DashboardBoothMapOut(BaseModel):
    id: int
    number: int
    village: str
    score: int
    status: str


class DashboardOut(BaseModel):
    greeting: str
    date: str
    booths: int
    people: int
    activities_today: int
    health: dict[str, int]  # good / attention / critical
    booth_map: list[DashboardBoothMapOut]
    uncovered: int
    issues: dict[str, int]  # urgent / open / resolved (last 7 days)
    attention: list[AttentionOut]
    reason_groups: list[AttentionReasonGroupOut]
    critical_leading_cause: CriticalLeadingCauseOut | None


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
    booths: str
    role: str


class SearchTaskOut(BaseModel):
    id: int
    title: str
    booth_id: int
    booth_number: int
    assignee: str | None
    status: str  # pending | progress | done | overdue
    priority: str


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
    tasks: list[SearchTaskOut]
    issues: list[SearchIssueOut]


class ScorePartOut(BaseModel):
    key: str
    label: str
    value: int   # 0-100
    weight: int


class BoothPersonOut(BaseModel):
    id: int
    name: str
    phone: str
    is_contact: bool
    is_active: bool
    other_booths: str


class BoothTaskOut(BaseModel):
    id: int
    title: str
    assignee: str | None
    priority: str
    status: str  # pending | progress | done | overdue
    due: str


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
    on_hold_tasks: int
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
    can_toggle_active: bool
    booths: list[int]
    booths_label: str  # "Booths 14 & 15", "No booths"
    tasks_done: int
    tasks_total: int
    last_seen: str


class PeopleStatusCountsOut(BaseModel):
    active: int
    deactivated: int
    unassigned_active: int


class PersonBoothOut(BaseModel):
    id: int
    number: int
    village: str
    is_contact: bool
    visible: bool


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
    can_toggle_active: bool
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
    covered: bool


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
    contact: str = "none"


class AssignOut(BaseModel):
    person_id: int
    booths: list[int]
    temp_password: str | None


class TaskBoothOut(BaseModel):
    id: int
    number: int
    village: str
    people: list[dict]


class TaskPrefillOut(BaseModel):
    booth_id: int | None
    assignee_id: int | None
    title: str
    instructions: str
    issue_id: int | None


class TaskOptionsOut(BaseModel):
    booths: list[TaskBoothOut]
    prefill: TaskPrefillOut
    today: str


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
    kind: str  # created | started | on_hold | resumed | progress | completed | reopened | extended | reassigned | note | nudged
    note: str
    author: str
    when: str
    photo: str | None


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
    status: str  # pending | progress | on_hold | done | overdue
    state: str   # stored status: pending | progress | on_hold | done
    overdue: bool
    due_at: datetime | None
    due: str
    created_by: str | None
    people: list[dict]  # [{"id", "name"}] active people at the booth (for reassigning)
    events: list[TaskEventOut]


class StatusIn(BaseModel):
    status: str


class ExtendIn(BaseModel):
    hours: int = 24


class ReassignIn(BaseModel):
    assignee_id: int


class NoteIn(BaseModel):
    note: str


class TaskRefOut(BaseModel):
    id: int
    title: str


class IssueBoothOut(BaseModel):
    id: int
    number: int
    village: str


class IssuePrefillOut(BaseModel):
    booth_id: int | None = None
    kind: str = "problem"
    priority: str = "normal"
    text: str = ""


class IssueOptionsOut(BaseModel):
    booths: list[IssueBoothOut]
    kinds: list[dict[str, str]]
    priorities: list[dict[str, str]]
    prefill: IssuePrefillOut


class IssueIn(BaseModel):
    booth_id: int
    kind: str = "problem"
    priority: str = "normal"
    text: str = ""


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
    mine: bool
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
    kind: str  # booth | direct | group
    booth_id: int | None
    name: str | None
    member_count: int
    last_at: str | None
    search_phone: str | None
    direct_person_id: int | None
    last: str | None  # "You: …" / "Harpreet: …"
    when: str
    unread: int


class MessageOut(BaseModel):
    id: int
    body: str
    sender: str
    sender_id: int | None
    mine: bool
    when: str
    created_at: str


class ThreadOut(BaseModel):
    id: int
    title: str
    subtitle: str
    kind: str
    booth_id: int | None
    name: str | None
    member_count: int
    last_at: str | None
    search_phone: str | None
    members: list["ThreadMemberOut"]
    can_manage: bool
    timezone: str
    messages: list[MessageOut]


class ThreadMemberOut(BaseModel):
    id: int
    name: str
    role: str


class MessageDirectoryPersonOut(BaseModel):
    id: int
    name: str
    phone: str | None
    role: str
    booths: list[int]


class MessageDirectoryBoothOut(BaseModel):
    id: int
    number: int
    village: str


class MessageDirectoryOut(BaseModel):
    people: list[MessageDirectoryPersonOut]
    booths: list[MessageDirectoryBoothOut]


class OpenDirectIn(BaseModel):
    person_id: int


class CreateGroupIn(BaseModel):
    name: str
    member_ids: list[int]


class RenameGroupIn(BaseModel):
    name: str


class AddGroupMembersIn(BaseModel):
    user_ids: list[int]


class ThreadIdOut(BaseModel):
    thread_id: int


class ReplyIn(BaseModel):
    body: str


class AnnouncementOut(BaseModel):
    id: int
    title: str
    body: str
    priority: str  # normal | high | urgent
    audience: str  # "Booths 14 & 15 · contacts only", "24 booths"
    when: str
    relative_time: str | None = None
    created_by: str | None
    require_ack: bool
    acknowledged: int
    recipients: int
    is_new: bool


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


class ResetPasswordIn(BaseModel):
    phone: str
    new: str
    confirm: str


class LoginIn(BaseModel):
    password: str
    identifier: str | None = None  # email or phone
    phone: str | None = None       # kept for older clients


class SignupIn(BaseModel):
    name: str
    email: str
    phone: str
    password: str
    constituency: str


class BoothOut(BaseModel):
    id: int
    number: int
    village: str
    electors: int
    constituency: str
    people: list[str]
    covered: bool
    score: int
    status: str
    pending_tasks: int
    on_hold_tasks: int
    overdue_tasks: int
    open_issues: int
    last_activity: datetime | None
    last_active: str
    attention_reasons: list[str]


class BoothPageOut(BaseModel):
    items: list[BoothOut]
    next_cursor: str | None
    total: int
    filtered_total: int
    counts: dict[str, int]


class TaskOut(BaseModel):
    id: int
    title: str
    booth: int
    assignee: str | None
    priority: str
    status: str  # pending | progress | on_hold | done | overdue
    due_at: datetime | None
    booth_id: int
    due: str  # "Today 6:00 PM", "—"
    overdue: bool
    state: str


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
    status: str


class ReportPersonOut(BaseModel):
    id: int
    name: str
    booths: list[int]
    done: int          # completed in range
    overdue: int       # now
    issues: int        # raised in range
    updates: int       # daily updates in range
    last_seen: str


class ReportOut(BaseModel):
    range: str        # today | 7d | 30d (unknown values fall back to 7d)
    label: str        # "Last 7 days"
    date: str
    summary: ReportSummaryOut
    booths: list[ReportBoothOut]  # lowest score first
    people: list[ReportPersonOut]


class ReportBoothPageOut(BaseModel):
    items: list[ReportBoothOut]
    next_cursor: str | None


class ReportPersonPageOut(BaseModel):
    items: list[ReportPersonOut]
    next_cursor: str | None


class ReportOverviewOut(BaseModel):
    range: str
    label: str
    date: str
    summary: ReportSummaryOut


class AccountOut(BaseModel):
    id: int
    name: str
    phone: str | None
    email: str | None
    role: str                     # admin | leader | field
    is_active: bool
    booths: list[int]             # field people
    constituency_ids: list[int]   # leaders
    last_seen: str


class ConstituencyOptionOut(BaseModel):
    id: int
    name: str


class AccountsOut(BaseModel):
    users: list[AccountOut]       # role then name
    counts: dict[str, int]        # per role
    status_counts: dict[str, int]
    role_counts_by_status: dict[str, dict[str, int]]
    constituencies: list[ConstituencyOptionOut]
    is_tenant: bool


class AccountIn(BaseModel):
    name: str
    phone: str
    role: str = "field"
    constituency_ids: list[int] = []


class AccountNameCheckOut(BaseModel):
    exists: bool


class AccountCreatedOut(BaseModel):
    id: int
    name: str
    phone: str | None
    password: str


class ConstituencyIdsIn(BaseModel):
    constituency_ids: list[int] = []


class ImportProblemOut(BaseModel):
    line: int
    message: str


class ImportCredentialOut(BaseModel):
    name: str
    phone: str
    password: str


class ImportOut(BaseModel):
    file: str
    read: int
    created: int
    updated: int
    errors: list[ImportProblemOut]           # any problem means nothing was imported
    credentials: list[ImportCredentialOut]


class FieldBoothOut(BaseModel):
    id: int
    number: int
    village: str
    electors: int | None = None


class FieldAnnouncementOut(BaseModel):
    id: int
    title: str
    body: str
    priority: str  # normal | high | urgent
    require_ack: bool
    when: str
    is_new: bool
    acknowledged: bool
    created_by: str | None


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
    open_issues: int


class FieldHomeDoneOut(BaseModel):
    id: int
    title: str
    booth: int


class FieldHomeWeekOut(BaseModel):
    date: str          # YYYY-MM-DD
    label: str         # short weekday, e.g. "Mon"
    count: int         # my tasks completed that day
    tasks: list[FieldHomeDoneOut]


class FieldHomeIssueOut(BaseModel):
    id: int
    text: str
    booth: int         # booth number
    status: str        # "open" | "ack"
    mine: bool         # I reported it
    age: str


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
    next_tasks: list[TaskOut]


class FieldTasksOut(BaseModel):
    booths: list[FieldBoothOut]
    booth: FieldBoothOut | None
    tasks: list[TaskOut]


class FieldBoardTaskOut(BaseModel):
    id: int
    title: str
    booth: int
    due: str      # "Today 6:00 PM", "—"
    bucket: str   # overdue | today | upcoming | on_hold | completed
    overdue: bool


class FieldBoardBoothOut(BaseModel):
    id: int
    number: int
    village: str
    active: int     # my open tasks here, including on hold
    completed: int
    overdue: int
    on_hold: int
    tasks: list[FieldBoardTaskOut]


class FieldBoardCountsOut(BaseModel):
    overdue: int
    today: int
    on_hold: int
    completed: int


class FieldTaskBoardOut(BaseModel):
    server_now: str  # campaign-time ISO stamp, for showing "as of" without trusting the device clock
    counts: FieldBoardCountsOut        # across every booth I cover (the summary pills)
    booths: list[FieldBoardBoothOut]


class FieldReportOptionsOut(BaseModel):
    booths: list[FieldBoothOut]
    booth: FieldBoothOut | None           # preselected: the blocking task's booth, else the current booth
    blocking: dict[str, int | str] | None  # {"id", "title"} when reporting from "Something is blocking me"
    kinds: list[dict[str, str]]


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
    has_problem: bool | None


class FieldDailyOut(BaseModel):
    date: str                                # "Friday, 16 October"
    booths: list[FieldBoothOut]
    booth: FieldBoothOut | None
    done_today: int                          # my tasks completed here in the last 24h
    remaining: int                           # my booths without an update today
    submitted_today: list[int]
    existing: FieldDailyExistingOut | None


class FieldDailyIn(BaseModel):
    booth_id: int
    summary: str = Field(default="", max_length=2000)
    households_visited: int = Field(default=0, strict=True, ge=0)
    has_problem: bool | None = None  # accepted from an older offline queue; new rows store NULL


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
    today: list[FieldActivityOut]


class FieldBadgesOut(BaseModel):
    unread: int
    announcements: int
    issues: int


class NameIn(BaseModel):
    name: str


class FieldNoteIn(BaseModel):
    note: str = ""
