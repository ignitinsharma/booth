"""Creating and changing tasks."""
from datetime import date, time

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..constants import (
    AUDIT_TASK, TASK_EVENT_COMPLETED, TASK_EVENT_CREATED, TASK_EVENT_EXTENDED, TASK_EVENT_NOTE, TASK_EVENT_ON_HOLD,
    TASK_EVENT_REASSIGNED, TASK_EVENT_REOPENED, TASK_EVENT_RESUMED, TASK_EVENT_STARTED,
)
from ..models import Issue, IssueStatus, Priority, Role, Task, TaskEvent, TaskStatus, User
from ..timeutil import local_to_utc, local_today, timedelta, utcnow
from . import audit, scope


class TaskError(ValueError):
    pass


def new_options(db: Session, user: User, booth: int | None, person: int | None, issue: int | None) -> dict:
    """Booths with their active people, plus pre-filled values (from ?booth / ?person / ?issue)."""
    booths = scope.booths(db, user)
    prefill = {"booth_id": booth, "assignee_id": person, "title": "", "instructions": "", "issue_id": issue}
    if issue:
        iss = db.scalar(select(Issue).where(Issue.id == issue, Issue.booth_id.in_(scope.booth_ids(user))))
        if iss:
            prefill.update(booth_id=iss.booth_id, assignee_id=iss.reported_by_id,
                           title=f"Follow up on issue #{iss.id}", instructions=iss.text)
    people = {b.id: [{"id": a.user.id, "name": a.user.name} for a in b.assignments if a.user.is_active]
              for b in booths}
    if user.role == Role.admin:
        for choices in people.values():
            if not any(person["id"] == user.id for person in choices):
                choices.append({"id": user.id, "name": user.name})
    return {"booths": booths, "people_by_booth": people, "prefill": prefill, "today": local_today().isoformat()}


def create(db: Session, user: User, *, title: str, booth_id: int, assignee_id: int | None, priority: str,
           due_date: str, due_time: str, instructions: str, issue_id: int | None) -> Task:
    """Create a task in one of the user's booths. Raises TaskError with a user-facing message. The caller commits."""
    booth = scope.get_booth(db, user, booth_id)  # 404 outside the user's scope
    assignee = None
    if assignee_id:
        assignee = user if user.role == Role.admin and assignee_id == user.id else next(
            (a.user for a in booth.assignments if a.user_id == assignee_id), None)
        if not assignee:
            raise TaskError("That person is not assigned to this booth")
    due_at = None
    if due_date:
        try:
            due_at = local_to_utc(date.fromisoformat(due_date),
                                  time.fromisoformat(due_time) if due_time else time(18, 0))
        except ValueError:
            raise TaskError("Due date or time is not valid")
    title = title.strip()[:200]
    if not title:
        raise TaskError("Give the task a title")
    task = Task(booth_id=booth.id, assignee=assignee, created_by_id=user.id, title=title,
                instructions=instructions.strip(), priority=Priority(priority) if priority in Priority.__members__
                else Priority.normal, due_at=due_at)
    db.add(task)
    db.flush()
    task.events.append(TaskEvent(author_id=user.id, kind=TASK_EVENT_CREATED,
                                 note=f"Assigned to {assignee.name}" if assignee else "Created"))
    if issue_id:
        iss = db.scalar(select(Issue).where(Issue.id == issue_id, Issue.booth_id == booth.id))
        if iss:
            iss.follow_up_task_id = task.id
            if iss.status == IssueStatus.open:
                iss.status = IssueStatus.ack
                iss.acknowledged_at = utcnow()
    audit.log(db, user, f"Task #{task.id} “{title}” created" + (f" for {assignee.name}" if assignee else ""),
              booth=booth, kind=AUDIT_TASK)
    return task


def visible(user: User):
    """SELECT of the tasks in the user's booths."""
    return select(Task).where(Task.booth_id.in_(scope.booth_ids(user)))


def get(db: Session, user: User, task_id: int) -> Task:
    task = db.scalar(visible(user).where(Task.id == task_id))
    if not task:
        raise HTTPException(404, "Task not found")
    return task


def set_status(db: Session, task: Task, actor: User, status: TaskStatus, note: str = "",
               allow_hold_completion: bool = False) -> None:
    if task.status == status:
        return
    if status == TaskStatus.on_hold and task.status != TaskStatus.progress:
        raise TaskError("Start the task before putting it on hold")
    if task.status == TaskStatus.on_hold and status != TaskStatus.progress and not (
        allow_hold_completion and status == TaskStatus.done
    ):
        raise TaskError("Resume the task before changing its status")
    moment = utcnow()
    kind = (TASK_EVENT_RESUMED if task.status == TaskStatus.on_hold and status == TaskStatus.progress else
            {TaskStatus.done: TASK_EVENT_COMPLETED, TaskStatus.progress: TASK_EVENT_STARTED,
             TaskStatus.on_hold: TASK_EVENT_ON_HOLD}.get(status, TASK_EVENT_REOPENED))
    task.status = status
    task.completed_at = moment if status == TaskStatus.done else None
    task.events.append(TaskEvent(author_id=actor.id, kind=kind, note=note, created_at=moment))
    verb = {TASK_EVENT_COMPLETED: "marked complete", TASK_EVENT_STARTED: "started",
            TASK_EVENT_ON_HOLD: "put on hold", TASK_EVENT_RESUMED: "resumed",
            TASK_EVENT_REOPENED: "reopened"}[kind]
    audit.log(db, actor, f"Task #{task.id} {verb}", booth=task.booth, kind=AUDIT_TASK, created_at=moment)


def extend(db: Session, task: Task, actor: User, hours: int) -> int:
    """Push the deadline out from now or the current due date, whichever is later. Returns the hours used."""
    hours = max(1, min(hours, 24 * 30))
    base = task.due_at if task.due_at and task.due_at > utcnow() else utcnow()
    task.due_at = base + timedelta(hours=hours)
    task.events.append(TaskEvent(author_id=actor.id, kind=TASK_EVENT_EXTENDED,
                                 note=f"Deadline extended by {hours} hours"))
    audit.log(db, actor, f"Task #{task.id} deadline extended by {hours}h", booth=task.booth, kind=AUDIT_TASK)
    return hours


def reassign(db: Session, task: Task, actor: User, assignee_id: int) -> User:
    person = next((a.user for a in task.booth.assignments if a.user_id == assignee_id), None)
    if not person or person.role != Role.field:
        raise TaskError("That person is not assigned to this booth")
    task.assignee = person
    task.events.append(TaskEvent(author_id=actor.id, kind=TASK_EVENT_REASSIGNED, note=f"Reassigned to {person.name}"))
    audit.log(db, actor, f"Task #{task.id} reassigned to {person.name}", booth=task.booth, kind=AUDIT_TASK)
    return person


def add_note(task: Task, actor: User, note: str) -> bool:
    if not note.strip():
        return False
    task.events.append(TaskEvent(author_id=actor.id, kind=TASK_EVENT_NOTE, note=note.strip()))
    return True
