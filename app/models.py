"""Data model: Organisation → Constituency → Booth, with people linked by Assignment."""
import enum
from datetime import date, datetime
from datetime import date as date_type

from sqlalchemy import (JSON, Boolean, Column, Date, DateTime, Enum, Float, ForeignKey, Index, Integer, String,
                        event,
                        Table, Text, UniqueConstraint)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .constants import AUDIT_INFO, SUMMARY_PENDING, UPLOAD_PENDING
from .config import settings
from .db import Base
from .timeutil import utcnow
from .names import normalize_name


def _enum(e: type[enum.Enum]) -> Enum:
    return Enum(e, native_enum=False, length=20)


class Role(str, enum.Enum):
    admin = "admin"
    leader = "leader"
    field = "field"


class Priority(str, enum.Enum):
    normal = "normal"
    high = "high"
    urgent = "urgent"


class TaskStatus(str, enum.Enum):
    pending = "pending"
    progress = "progress"
    on_hold = "on_hold"
    done = "done"


class IssueStatus(str, enum.Enum):
    open = "open"
    ack = "ack"
    resolved = "resolved"
    dismissed = "dismissed"


class IssueKind(str, enum.Enum):
    problem = "problem"
    task_problem = "task_problem"
    information = "information"
    urgent = "urgent"
    other = "other"


class ThreadKind(str, enum.Enum):
    booth = "booth"
    direct = "direct"
    group = "group"


leader_constituencies = Table(
    "leader_constituencies", Base.metadata,
    Column("user_id", ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    Column("constituency_id", ForeignKey("constituencies.id", ondelete="CASCADE"), primary_key=True),
)

announcement_booths = Table(
    "announcement_booths", Base.metadata,
    Column("announcement_id", ForeignKey("announcements.id", ondelete="CASCADE"), primary_key=True),
    Column("booth_id", ForeignKey("booths.id", ondelete="CASCADE"), primary_key=True),
)


class Organisation(Base):
    __tablename__ = "organisations"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    is_tenant: Mapped[bool] = mapped_column(Boolean, default=False)
    timezone: Mapped[str] = mapped_column(String(64), default=lambda: settings.timezone)
    constituencies: Mapped[list["Constituency"]] = relationship(
        back_populates="organisation", order_by="Constituency.name")
    users: Mapped[list["User"]] = relationship(back_populates="organisation")


class Constituency(Base):
    __tablename__ = "constituencies"
    __table_args__ = (UniqueConstraint("organisation_id", "name"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    organisation_id: Mapped[int] = mapped_column(ForeignKey("organisations.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(200))
    organisation: Mapped[Organisation] = relationship(back_populates="constituencies")
    booths: Mapped[list["Booth"]] = relationship(back_populates="constituency", order_by="Booth.number")


class User(Base):
    __tablename__ = "users"
    __table_args__ = (Index("ix_users_org_normalized_name", "organisation_id", "normalized_name"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    normalized_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    organisation_id: Mapped[int | None] = mapped_column(
        ForeignKey("organisations.id", ondelete="CASCADE"), index=True)
    phone: Mapped[str | None] = mapped_column(String(20), unique=True, index=True)
    email: Mapped[str | None] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[Role] = mapped_column(_enum(Role), default=Role.field, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime)

    organisation: Mapped[Organisation | None] = relationship(back_populates="users")
    constituencies: Mapped[list[Constituency]] = relationship(secondary=leader_constituencies)
    assignments: Mapped[list["Assignment"]] = relationship(
        back_populates="user", cascade="all, delete-orphan")

    @property
    def booths(self) -> list["Booth"]:
        return sorted((a.booth for a in self.assignments), key=lambda b: b.number)

    @property
    def booth_numbers(self) -> list[int]:
        return [b.number for b in self.booths]

    @property
    def first_name(self) -> str:
        return self.name.split(" ")[0]

    @property
    def initials(self) -> str:
        return "".join(p[0] for p in self.name.split()[:2]).upper()

    @property
    def is_staff(self) -> bool:
        return self.role in (Role.admin, Role.leader)


@event.listens_for(User, "before_insert")
@event.listens_for(User, "before_update")
def _sync_normalized_user_name(_mapper, _connection, user: User) -> None:
    user.normalized_name = normalize_name(user.name)


class Booth(Base):
    __tablename__ = "booths"
    __table_args__ = (UniqueConstraint("constituency_id", "number"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    constituency_id: Mapped[int] = mapped_column(ForeignKey("constituencies.id", ondelete="CASCADE"), index=True)
    number: Mapped[int] = mapped_column(Integer)
    village: Mapped[str] = mapped_column(String(200))
    polling_location: Mapped[str] = mapped_column(String(255), default="")
    electors: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    constituency: Mapped[Constituency] = relationship(back_populates="booths")
    assignments: Mapped[list["Assignment"]] = relationship(
        back_populates="booth", cascade="all, delete-orphan")

    @property
    def people(self) -> list[User]:
        return [a.user for a in sorted(self.assignments, key=lambda a: (not a.is_contact, a.user.name))]

    @property
    def contact(self) -> User | None:
        return next((a.user for a in self.assignments if a.is_contact), None)


class Assignment(Base):
    __tablename__ = "assignments"
    __table_args__ = (UniqueConstraint("user_id", "booth_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    booth_id: Mapped[int] = mapped_column(ForeignKey("booths.id", ondelete="CASCADE"), index=True)
    is_contact: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    user: Mapped[User] = relationship(back_populates="assignments")
    booth: Mapped[Booth] = relationship(back_populates="assignments")


class Task(Base):
    __tablename__ = "tasks"
    __table_args__ = (
        Index("ix_tasks_board_due", "booth_id", "status", "due_at", "id"),
        Index("ix_tasks_board_done", "booth_id", "status", "completed_at", "id"),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    booth_id: Mapped[int] = mapped_column(ForeignKey("booths.id", ondelete="CASCADE"), index=True)
    assignee_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    created_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    title: Mapped[str] = mapped_column(String(200))
    instructions: Mapped[str] = mapped_column(Text, default="")
    priority: Mapped[Priority] = mapped_column(_enum(Priority), default=Priority.normal)
    status: Mapped[TaskStatus] = mapped_column(_enum(TaskStatus), default=TaskStatus.pending, index=True)
    due_at: Mapped[datetime | None] = mapped_column(DateTime, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime)

    booth: Mapped[Booth] = relationship()
    assignee: Mapped[User | None] = relationship(foreign_keys=[assignee_id])
    created_by: Mapped[User | None] = relationship(foreign_keys=[created_by_id])
    events: Mapped[list["TaskEvent"]] = relationship(
        back_populates="task", order_by="TaskEvent.created_at", cascade="all, delete-orphan")

    @property
    def is_overdue(self) -> bool:
        return self.status not in (TaskStatus.done, TaskStatus.on_hold) and self.due_at is not None and self.due_at < utcnow()

    @property
    def display_status(self) -> str:
        return "overdue" if self.is_overdue else self.status.value


class TaskEvent(Base):
    __tablename__ = "task_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    task_id: Mapped[int] = mapped_column(ForeignKey("tasks.id", ondelete="CASCADE"), index=True)
    author_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    kind: Mapped[str] = mapped_column(String(30))  # TASK_EVENT_* in app/constants.py
    note: Mapped[str] = mapped_column(Text, default="")
    attachment: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)

    task: Mapped[Task] = relationship(back_populates="events")
    author: Mapped[User | None] = relationship()


class Issue(Base):
    __tablename__ = "issues"
    __table_args__ = (Index("ix_issues_board_created", "booth_id", "status", "created_at", "id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    booth_id: Mapped[int] = mapped_column(ForeignKey("booths.id", ondelete="CASCADE"), index=True)
    reported_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    kind: Mapped[IssueKind] = mapped_column(_enum(IssueKind), default=IssueKind.problem)
    priority: Mapped[Priority] = mapped_column(_enum(Priority), default=Priority.normal)
    status: Mapped[IssueStatus] = mapped_column(_enum(IssueStatus), default=IssueStatus.open, index=True)
    text: Mapped[str] = mapped_column(Text)
    attachment: Mapped[str | None] = mapped_column(String(255))
    voice: Mapped[str | None] = mapped_column(String(255))
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)
    blocking_task_id: Mapped[int | None] = mapped_column(ForeignKey("tasks.id", ondelete="SET NULL"))
    follow_up_task_id: Mapped[int | None] = mapped_column(ForeignKey("tasks.id", ondelete="SET NULL"))
    resolution_note: Mapped[str] = mapped_column(Text, default="")
    resolved_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)

    booth: Mapped[Booth] = relationship()
    reported_by: Mapped[User | None] = relationship(foreign_keys=[reported_by_id])
    resolved_by: Mapped[User | None] = relationship(foreign_keys=[resolved_by_id])
    blocking_task: Mapped[Task | None] = relationship(foreign_keys=[blocking_task_id])
    follow_up_task: Mapped[Task | None] = relationship(foreign_keys=[follow_up_task_id])

    @property
    def is_open(self) -> bool:
        return self.status in (IssueStatus.open, IssueStatus.ack)


class Thread(Base):
    """A booth, direct, or custom group conversation."""
    __tablename__ = "threads"
    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[ThreadKind] = mapped_column(_enum(ThreadKind))
    booth_id: Mapped[int | None] = mapped_column(ForeignKey("booths.id", ondelete="CASCADE"), unique=True)
    name: Mapped[str | None] = mapped_column(String(60))
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    direct_key: Mapped[str | None] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    last_message_at: Mapped[datetime | None] = mapped_column(DateTime, index=True)

    booth: Mapped[Booth | None] = relationship()
    creator: Mapped[User | None] = relationship(foreign_keys=[created_by])
    members: Mapped[list["ThreadMember"]] = relationship(back_populates="thread", cascade="all, delete-orphan")
    messages: Mapped[list["Message"]] = relationship(
        back_populates="thread", order_by="Message.created_at", cascade="all, delete-orphan")


class ThreadMember(Base):
    """Explicit membership for direct and group threads; read marker for all threads."""
    __tablename__ = "thread_members"
    thread_id: Mapped[int] = mapped_column(ForeignKey("threads.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    last_read_at: Mapped[datetime | None] = mapped_column(DateTime)
    joined_at: Mapped[datetime | None] = mapped_column(DateTime)

    thread: Mapped[Thread] = relationship(back_populates="members")
    user: Mapped[User] = relationship()


class Message(Base):
    __tablename__ = "messages"
    id: Mapped[int] = mapped_column(primary_key=True)
    thread_id: Mapped[int] = mapped_column(ForeignKey("threads.id", ondelete="CASCADE"), index=True)
    sender_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)

    thread: Mapped[Thread] = relationship(back_populates="messages")
    sender: Mapped[User | None] = relationship()


class ThreadDailySummary(Base):
    """One AI-generated summary per conversation per organisation-local day."""
    __tablename__ = "thread_daily_summaries"
    __table_args__ = (
        UniqueConstraint("thread_id", "summary_date", name="uq_thread_daily_summaries_thread_day"),
        Index("ix_thread_daily_summaries_date_status", "summary_date", "status"),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    thread_id: Mapped[int] = mapped_column(ForeignKey("threads.id", ondelete="CASCADE"))
    summary_date: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(16), default=SUMMARY_PENDING)
    summary: Mapped[str] = mapped_column(Text, default="")
    bullets: Mapped[list[str]] = mapped_column(JSON, default=list)
    message_count: Mapped[int] = mapped_column(Integer, default=0)
    first_message_id: Mapped[int | None] = mapped_column(Integer)
    last_message_id: Mapped[int | None] = mapped_column(Integer)
    first_message_at: Mapped[datetime | None] = mapped_column(DateTime)
    model_name: Mapped[str | None] = mapped_column(String(100))
    error_code: Mapped[str | None] = mapped_column(String(40))
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    started_at: Mapped[datetime | None] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)

    thread: Mapped[Thread] = relationship()


class Announcement(Base):
    __tablename__ = "announcements"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text)
    priority: Mapped[Priority] = mapped_column(_enum(Priority), default=Priority.normal)
    require_ack: Mapped[bool] = mapped_column(Boolean, default=True)
    contacts_only: Mapped[bool] = mapped_column(Boolean, default=False)
    created_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)

    booths: Mapped[list[Booth]] = relationship(secondary=announcement_booths)
    created_by: Mapped[User | None] = relationship()
    acknowledgements: Mapped[list["Acknowledgement"]] = relationship(cascade="all, delete-orphan")


class AnnouncementRead(Base):
    """A recipient at publication time; absence means an older, already-read history item."""
    __tablename__ = "announcement_reads"
    announcement_id: Mapped[int] = mapped_column(ForeignKey("announcements.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    read_at: Mapped[datetime | None] = mapped_column(DateTime)


class Acknowledgement(Base):
    __tablename__ = "acknowledgements"
    announcement_id: Mapped[int] = mapped_column(ForeignKey("announcements.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class DailyUpdate(Base):
    __tablename__ = "daily_updates"
    __table_args__ = (
        UniqueConstraint("booth_id", "update_day", name="uq_daily_updates_booth_update_day"),
        Index("ix_daily_updates_user_date", "user_id", "date"),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    booth_id: Mapped[int] = mapped_column(ForeignKey("booths.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    date: Mapped[date] = mapped_column(Date, index=True)
    update_day: Mapped[date_type | None] = mapped_column(Date, nullable=True)
    summary: Mapped[str] = mapped_column(Text, default="")
    households_visited: Mapped[int] = mapped_column(Integer, default=0)
    has_problem: Mapped[bool | None] = mapped_column(Boolean)
    tasks_completed_24h: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)

    booth: Mapped[Booth] = relationship()
    user: Mapped[User] = relationship()


class Upload(Base):
    """A photo/voice object moving pending → confirmed → attached; `name` is the stored filename."""
    __tablename__ = "uploads"
    __table_args__ = (Index("ix_uploads_user_created", "uploaded_by_id", "created_at"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    purpose: Mapped[str] = mapped_column(String(20))  # UPLOAD_* purposes in app/constants.py
    content_type: Mapped[str] = mapped_column(String(64))
    size_bytes: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(16), default=UPLOAD_PENDING, index=True)  # UPLOAD_* statuses
    uploaded_by_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    booth_id: Mapped[int | None] = mapped_column(ForeignKey("booths.id", ondelete="SET NULL"))
    task_id: Mapped[int | None] = mapped_column(ForeignKey("tasks.id", ondelete="SET NULL"))
    task_event_id: Mapped[int | None] = mapped_column(ForeignKey("task_events.id", ondelete="SET NULL"))
    issue_id: Mapped[int | None] = mapped_column(ForeignKey("issues.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime)
    attached_at: Mapped[datetime | None] = mapped_column(DateTime)
    expires_at: Mapped[datetime] = mapped_column(DateTime)


class AuditLog(Base):
    """Every meaningful action. Doubles as the live activity feed."""
    __tablename__ = "audit_log"
    id: Mapped[int] = mapped_column(primary_key=True)
    actor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    booth_id: Mapped[int | None] = mapped_column(ForeignKey("booths.id", ondelete="SET NULL"), index=True)
    daily_update_id: Mapped[int | None] = mapped_column(ForeignKey("daily_updates.id", ondelete="SET NULL"), index=True)
    kind: Mapped[str] = mapped_column(String(20), default=AUDIT_INFO)  # AUDIT_* kinds in app/constants.py
    action: Mapped[str] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)

    actor: Mapped[User | None] = relationship()
    booth: Mapped[Booth | None] = relationship()
    daily_update: Mapped[DailyUpdate | None] = relationship()
