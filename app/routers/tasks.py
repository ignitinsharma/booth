from fastapi import APIRouter, Depends, Form, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..models import Task, TaskStatus, User
from ..security import require_perm, staff_required
from ..services import tasks as task_service
from ..timeutil import utcnow
from ..web import Page, flash, redirect, render, to_int

router = APIRouter()

STATUS_FILTERS = ["all", "pending", "progress", "done", "overdue"]


visible_tasks = task_service.visible
get_task = task_service.get


def apply_filter(q, status: str):
    now = utcnow()
    if status == "overdue":
        return q.where(Task.status != TaskStatus.done, Task.due_at < now)
    if status in ("pending", "progress", "done"):
        return q.where(Task.status == TaskStatus(status))
    return q


@router.get("/tasks")
def task_list(request: Request, status: str = "all", page: int = 1,
              user: User = Depends(staff_required), db: Session = Depends(get_db)):
    status = status if status in STATUS_FILTERS else "all"
    base = visible_tasks(user)
    counts = {s: db.scalar(select(func.count()).select_from(apply_filter(base, s).subquery()))
              for s in ("pending", "progress", "done", "overdue")}
    q = (apply_filter(base, status).options(selectinload(Task.booth), selectinload(Task.assignee))
         .order_by(Task.status == TaskStatus.done, Task.due_at.is_(None), Task.due_at, Task.id.desc()))
    return render(request, "leader/tasks.html",
                  {"page": Page(db, q, page), "status": status, "counts": counts, "filters": STATUS_FILTERS})


@router.get("/tasks/new")
def task_form(request: Request, booth: int | None = None, person: int | None = None, issue: int | None = None,
              user: User = Depends(require_perm("create_task")), db: Session = Depends(get_db)):
    return render(request, "leader/task_form.html", task_service.new_options(db, user, booth, person, issue))


@router.post("/tasks")
def task_create(request: Request, title: str = Form(...), booth_id: int = Form(...), assignee_id: str = Form(""),
                priority: str = Form("normal"), due_date: str = Form(""), due_time: str = Form(""),
                instructions: str = Form(""), issue_id: str = Form(""),
                user: User = Depends(require_perm("create_task")), db: Session = Depends(get_db)):
    try:
        task = task_service.create(db, user, title=title, booth_id=booth_id, assignee_id=to_int(assignee_id),
                                   priority=priority, due_date=due_date, due_time=due_time,
                                   instructions=instructions, issue_id=to_int(issue_id))
    except task_service.TaskError as e:
        flash(request, str(e), "err")
        return redirect(f"/tasks/new?booth={booth_id}")
    db.commit()
    flash(request, f"Task #{task.id} created" + (f" and sent to {task.assignee.first_name}" if task.assignee else ""))
    return redirect(f"/tasks/{task.id}")


@router.get("/tasks/{task_id}")
def task_detail(request: Request, task_id: int, user: User = Depends(staff_required), db: Session = Depends(get_db)):
    task = get_task(db, user, task_id)
    people = [a.user for a in task.booth.assignments if a.user.is_active]
    return render(request, "leader/task.html", {"task": task, "people": people})


@router.post("/tasks/{task_id}/status")
def task_status(request: Request, task_id: int, status: str = Form(...),
                user: User = Depends(require_perm("create_task")), db: Session = Depends(get_db)):
    task = get_task(db, user, task_id)
    if status not in TaskStatus.__members__:
        raise HTTPException(400, "Unknown status")
    task_service.set_status(db, task, user, TaskStatus(status))
    db.commit()
    flash(request, f"Task #{task.id} updated")
    return redirect(f"/tasks/{task.id}")


@router.post("/tasks/{task_id}/extend")
def task_extend(request: Request, task_id: int, hours: int = Form(24),
                user: User = Depends(require_perm("create_task")), db: Session = Depends(get_db)):
    task = get_task(db, user, task_id)
    hours = task_service.extend(db, task, user, hours)
    db.commit()
    flash(request, f"Deadline extended by {hours} hours")
    return redirect(f"/tasks/{task.id}")


@router.post("/tasks/{task_id}/reassign")
def task_reassign(request: Request, task_id: int, assignee_id: int = Form(...),
                  user: User = Depends(require_perm("create_task")), db: Session = Depends(get_db)):
    task = get_task(db, user, task_id)
    try:
        person = task_service.reassign(db, task, user, assignee_id)
    except task_service.TaskError as e:
        flash(request, str(e), "err")
        return redirect(f"/tasks/{task.id}")
    db.commit()
    flash(request, f"Task #{task.id} reassigned to {person.name}")
    return redirect(f"/tasks/{task.id}")


@router.post("/tasks/{task_id}/note")
def task_note(request: Request, task_id: int, note: str = Form(...),
              user: User = Depends(staff_required), db: Session = Depends(get_db)):
    task = get_task(db, user, task_id)
    if task_service.add_note(task, user, note):
        db.commit()
    return redirect(f"/tasks/{task.id}")
