"""Booth health: computed in a handful of grouped queries over any number of booths."""
from dataclasses import dataclass, field
from datetime import datetime

from sqlalchemy import and_, case, func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..models import (Booth, DailyUpdate, Issue, IssueStatus, Message, Priority, Task, TaskEvent, TaskStatus,
                      Thread, User)
from ..timeutil import local_today, timedelta, utcnow

OPEN_ISSUE = (IssueStatus.open, IssueStatus.ack)


@dataclass
class BoothStats:
    booth: Booth
    people: list[User] = field(default_factory=list)
    pending: int = 0
    on_hold: int = 0
    overdue: int = 0
    done_recent: int = 0
    total_recent: int = 0
    open_issues: int = 0
    serious_issues: int = 0
    update_days: int = 0
    last_activity: datetime | None = None
    components: dict[str, int] = field(default_factory=dict)
    score: int = 0
    status: str = "good"

    @property
    def covered(self) -> bool:
        return bool(self.people)


def _latest(*values: datetime | None) -> datetime | None:
    present = [v for v in values if v]
    return max(present) if present else None


def compute(db: Session, booths: list[Booth]) -> dict[int, BoothStats]:
    """Return {booth_id: BoothStats}. `booths` should have assignments preloaded."""
    if not booths:
        return {}
    ids = [b.id for b in booths]
    now = utcnow()
    since14 = now - timedelta(days=14)
    stats = {b.id: BoothStats(booth=b, people=[a.user for a in b.assignments if a.user.is_active]) for b in booths}

    not_done = Task.status != TaskStatus.done
    overdue_eligible = Task.status.in_((TaskStatus.pending, TaskStatus.progress))
    task_counts = (
        select(Task.booth_id,
               func.sum(case((not_done, 1), else_=0)).label("pending"),
               func.sum(case((Task.status == TaskStatus.on_hold, 1), else_=0)).label("on_hold"),
               func.sum(case((and_(overdue_eligible, Task.due_at < now), 1), else_=0)).label("overdue"),
               func.sum(case((and_(Task.status == TaskStatus.done, Task.created_at >= since14), 1), else_=0))
               .label("done_recent"),
               func.sum(case((Task.created_at >= since14, 1), else_=0)).label("total_recent"))
        .where(Task.booth_id.in_(ids)).group_by(Task.booth_id).subquery())

    serious = Issue.priority.in_((Priority.high, Priority.urgent))
    issue_counts = (
        select(Issue.booth_id, func.count().label("open_issues"),
               func.sum(case((serious, 1), else_=0)).label("serious_issues"))
        .where(Issue.booth_id.in_(ids), Issue.status.in_(OPEN_ISSUE)).group_by(Issue.booth_id).subquery())

    week_ago = local_today() - timedelta(days=6)
    update_counts = (
        select(DailyUpdate.booth_id, func.count(func.distinct(DailyUpdate.date)).label("update_days"))
        .where(DailyUpdate.booth_id.in_(ids), DailyUpdate.date >= week_ago)
        .group_by(DailyUpdate.booth_id).subquery())

    # last activity = latest of task events, issues, daily updates, booth-thread messages
    task_activity = (select(Task.booth_id, func.max(TaskEvent.created_at).label("latest"))
                     .join(TaskEvent.task).where(Task.booth_id.in_(ids)).group_by(Task.booth_id).subquery())
    issue_activity = (select(Issue.booth_id, func.max(Issue.created_at).label("latest"))
                      .where(Issue.booth_id.in_(ids)).group_by(Issue.booth_id).subquery())
    update_activity = (select(DailyUpdate.booth_id, func.max(DailyUpdate.created_at).label("latest"))
                       .where(DailyUpdate.booth_id.in_(ids)).group_by(DailyUpdate.booth_id).subquery())
    message_activity = (select(Thread.booth_id, func.max(Message.created_at).label("latest"))
                        .join(Message.thread).where(Thread.booth_id.in_(ids)).group_by(Thread.booth_id).subquery())
    query = (select(Booth.id, task_counts.c.pending, task_counts.c.on_hold, task_counts.c.overdue, task_counts.c.done_recent,
                    task_counts.c.total_recent, issue_counts.c.open_issues, issue_counts.c.serious_issues,
                    update_counts.c.update_days, task_activity.c.latest, issue_activity.c.latest,
                    update_activity.c.latest, message_activity.c.latest)
             .outerjoin(task_counts, task_counts.c.booth_id == Booth.id)
             .outerjoin(issue_counts, issue_counts.c.booth_id == Booth.id)
             .outerjoin(update_counts, update_counts.c.booth_id == Booth.id)
             .outerjoin(task_activity, task_activity.c.booth_id == Booth.id)
             .outerjoin(issue_activity, issue_activity.c.booth_id == Booth.id)
             .outerjoin(update_activity, update_activity.c.booth_id == Booth.id)
             .outerjoin(message_activity, message_activity.c.booth_id == Booth.id)
             .where(Booth.id.in_(ids)))
    for (bid, pending, on_hold, overdue, done_recent, total_recent, open_issues, serious_issues,
         update_days, last_task, last_issue, last_update, last_message) in db.execute(query):
        s = stats[bid]
        s.pending, s.on_hold, s.overdue, s.done_recent, s.total_recent = (
            int(value or 0) for value in (pending, on_hold, overdue, done_recent, total_recent))
        s.open_issues, s.serious_issues, s.update_days = (
            int(value or 0) for value in (open_issues, serious_issues, update_days))
        s.last_activity = _latest(last_task, last_issue, last_update, last_message)

    for s in stats.values():
        _score(s, now)
    return stats


def _score(s: BoothStats, now: datetime) -> None:
    if s.last_activity is None:
        activity = 0
    else:
        age = (now - s.last_activity).total_seconds() / 86400
        activity = 100 if age <= 1 else 70 if age <= 3 else 40 if age <= 7 else 0
    rate = 100 * s.done_recent / s.total_recent if s.total_recent else 100
    tasks = max(0, round(rate) - 15 * s.overdue)
    issues = max(0, 100 - 25 * s.serious_issues - 10 * (s.open_issues - s.serious_issues))
    coverage = 100 if s.covered else 0
    updates = round(100 * min(s.update_days, 7) / 7) if s.covered else 0
    s.components = {"activity": activity, "tasks": tasks, "issues": issues, "coverage": coverage, "updates": updates}
    w = settings.score_weights
    s.score = round(sum(s.components[k] * w[k] for k in s.components))
    s.status = "good" if s.score >= 75 else "attention" if s.score >= 50 else "critical"


COMPONENT_LABELS = {"activity": "Activity", "tasks": "Task completion", "issues": "Issue resolution",
                    "coverage": "Coverage", "updates": "Daily updates"}

ATTENTION_REASONS = ("no_assignment", "serious_issues", "overdue_tasks", "inactive_3_days", "no_updates_7_days")


def attention_reasons(s: BoothStats, now: datetime) -> tuple[str, ...]:
    """Reason membership shared by dashboard totals and the Booths list."""
    reasons = []
    if not s.covered:
        return ("no_assignment",)
    if s.serious_issues:
        reasons.append("serious_issues")
    if s.overdue:
        reasons.append("overdue_tasks")
    if s.last_activity is None or now - s.last_activity >= timedelta(days=3):
        reasons.append("inactive_3_days")
    if s.update_days == 0:
        reasons.append("no_updates_7_days")
    return tuple(reasons)
