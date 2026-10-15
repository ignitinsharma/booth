"""Creating tasks. Used by the Jinja /tasks/new form and POST /api/v1/tasks so both follow the same rules."""
from datetime import date, time

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Issue, IssueStatus, Priority, Task, TaskEvent, User
from ..timeutil import local_to_utc, local_today, utcnow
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
    return {"booths": booths, "people_by_booth": people, "prefill": prefill, "today": local_today().isoformat()}


def create(db: Session, user: User, *, title: str, booth_id: int, assignee_id: int | None, priority: str,
           due_date: str, due_time: str, instructions: str, issue_id: int | None) -> Task:
    """Create a task in one of the user's booths. Raises TaskError with a user-facing message. The caller commits."""
    booth = scope.get_booth(db, user, booth_id)  # 404 outside the user's scope
    assignee = None
    if assignee_id:
        assignee = next((a.user for a in booth.assignments if a.user_id == assignee_id), None)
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
    task.events.append(TaskEvent(author_id=user.id, kind="created",
                                 note=f"Assigned to {assignee.name}" if assignee else "Created"))
    if issue_id:
        iss = db.scalar(select(Issue).where(Issue.id == issue_id, Issue.booth_id == booth.id))
        if iss:
            iss.follow_up_task_id = task.id
            if iss.status == IssueStatus.open:
                iss.status = IssueStatus.ack
                iss.acknowledged_at = utcnow()
    audit.log(db, user, f"Task #{task.id} “{title}” created" + (f" for {assignee.name}" if assignee else ""),
              booth=booth, kind="task")
    return task
