"""JSON API tasks routes."""
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload
from ...constants import MEDIA_PREFIX, SYSTEM_ACTOR
from ...db import get_db
from ...models import Task, TaskEvent, TaskStatus, User
from ...security import login_required, require_perm, staff_required
from ...services import tasks as task_service
from ...services import scope
from ...timeutil import when
from .schemas import (
    ExtendIn, NoteIn, ReassignIn, StatusIn, TaskBoothOut, TaskCreatedOut, TaskDetailOut, TaskEventOut, TaskIn,
    TaskOptionsOut, TaskOut, TaskPrefillOut,
)


router = APIRouter()


def _task_out(t: Task) -> TaskOut:
    return TaskOut(id=t.id, title=t.title, booth=t.booth.number, assignee=t.assignee.name if t.assignee else None,
                   priority=t.priority.value, status=t.display_status, due_at=t.due_at, booth_id=t.booth_id,
                   due=when(t.due_at), overdue=t.is_overdue, state=t.status.value)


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


@router.get("/tasks", response_model=list[TaskOut])
def tasks(status: TaskStatus | None = None, user: User = Depends(login_required), db: Session = Depends(get_db)):
    q = select(Task).where(Task.booth_id.in_(scope.booth_ids(user)))
    if not user.is_staff:
        q = q.where(Task.assignee_id == user.id)
    if status:
        q = q.where(Task.status == status)
    # open work first, by due date (no due date last); completed at the end
    q = (q.options(selectinload(Task.booth), selectinload(Task.assignee))
         .order_by(Task.status == TaskStatus.done, Task.due_at.is_(None), Task.due_at, Task.id.desc()).limit(500))
    return [_task_out(t) for t in db.scalars(q)]


def _task_detail_out(t: Task, people: bool) -> TaskDetailOut:
    """Shared task detail shape; `people` includes the booth's people."""
    return TaskDetailOut(
        id=t.id, title=t.title, instructions=t.instructions, booth_id=t.booth_id, booth_number=t.booth.number,
        village=t.booth.village, assignee_id=t.assignee_id, assignee=t.assignee.name if t.assignee else None,
        priority=t.priority.value, status=t.display_status, state=t.status.value, overdue=t.is_overdue,
        due_at=t.due_at, due=when(t.due_at), created_by=t.created_by.name if t.created_by else None,
        people=[{"id": a.user.id, "name": a.user.name} for a in t.booth.assignments
                if a.user.is_active] if people else [],
        events=[TaskEventOut(id=e.id, kind=e.kind, note=e.note, author=e.author.name if e.author else SYSTEM_ACTOR,
                             when=when(e.created_at), photo=f"{MEDIA_PREFIX}/{e.attachment}" if e.attachment else None)
                for e in t.events])


@router.get("/tasks/{task_id}", response_model=TaskDetailOut)
def task_detail(task_id: int, user: User = Depends(staff_required), db: Session = Depends(get_db)):
    t = db.scalar(task_service.visible(user).where(Task.id == task_id).options(
        selectinload(Task.booth), selectinload(Task.assignee), selectinload(Task.created_by),
        selectinload(Task.events).selectinload(TaskEvent.author)))
    if not t:
        raise HTTPException(404, "Task not found")  # also outside the user's scope
    return _task_detail_out(t, people=True)


@router.post("/tasks/{task_id}/status", status_code=204)
def task_set_status(task_id: int, body: StatusIn, user: User = Depends(require_perm("create_task")),
                    db: Session = Depends(get_db)):
    if body.status not in TaskStatus.__members__:
        raise HTTPException(400, "Unknown status")
    try:
        task_service.set_status(db, task_service.get(db, user, task_id), user, TaskStatus(body.status),
                                allow_hold_completion=True)
    except task_service.TaskError as e:
        raise HTTPException(409, str(e))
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
