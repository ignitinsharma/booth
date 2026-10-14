from datetime import date, time

from fastapi import APIRouter, Depends, Form, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..models import Issue, IssueStatus, Priority, Role, Task, TaskEvent, TaskStatus, User
from ..security import require_perm, staff_required
from ..services import audit, scope
from ..timeutil import local_to_utc, local_today, timedelta, utcnow
from ..web import Page, flash, redirect, render, to_int

router = APIRouter()

STATUS_FILTERS = ["all", "pending", "progress", "done", "overdue"]


def visible_tasks(user: User):
    return select(Task).where(Task.booth_id.in_(scope.booth_ids(user)))


def get_task(db: Session, user: User, task_id: int) -> Task:
    task = db.scalar(visible_tasks(user).where(Task.id == task_id))
    if not task:
        raise HTTPException(404, "Task not found")
    return task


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
    booths = scope.booths(db, user)
    prefill = {"booth_id": booth, "assignee_id": person, "title": "", "instructions": "", "issue_id": issue}
    if issue:
        iss = db.scalar(select(Issue).where(Issue.id == issue, Issue.booth_id.in_(scope.booth_ids(user))))
        if iss:
            prefill.update(booth_id=iss.booth_id, assignee_id=iss.reported_by_id,
                           title=f"Follow up on issue #{iss.id}", instructions=iss.text)
    people = {b.id: [{"id": a.user.id, "name": a.user.name} for a in b.assignments if a.user.is_active]
              for b in booths}
    return render(request, "leader/task_form.html", {
        "booths": booths, "people_by_booth": people, "prefill": prefill,
        "today": local_today().isoformat(),
    })


@router.post("/tasks")
def task_create(request: Request, title: str = Form(...), booth_id: int = Form(...), assignee_id: str = Form(""),
                priority: str = Form("normal"), due_date: str = Form(""), due_time: str = Form(""),
                instructions: str = Form(""), issue_id: str = Form(""),
                user: User = Depends(require_perm("create_task")), db: Session = Depends(get_db)):
    booth = scope.get_booth(db, user, booth_id)
    assignee = None
    aid = to_int(assignee_id)
    if aid:
        assignee = next((a.user for a in booth.assignments if a.user_id == aid), None)
        if not assignee:
            flash(request, "That person is not assigned to this booth", "err")
            return redirect(f"/tasks/new?booth={booth.id}")
    due_at = None
    if due_date:
        try:
            due_at = local_to_utc(date.fromisoformat(due_date),
                                  time.fromisoformat(due_time) if due_time else time(18, 0))
        except ValueError:
            flash(request, "Due date or time is not valid", "err")
            return redirect(f"/tasks/new?booth={booth.id}")
    title = title.strip()[:200]
    if not title:
        flash(request, "Give the task a title", "err")
        return redirect(f"/tasks/new?booth={booth.id}")
    task = Task(booth_id=booth.id, assignee=assignee, created_by_id=user.id, title=title,
                instructions=instructions.strip(), priority=Priority(priority) if priority in Priority.__members__
                else Priority.normal, due_at=due_at)
    db.add(task)
    db.flush()
    task.events.append(TaskEvent(author_id=user.id, kind="created",
                                 note=f"Assigned to {assignee.name}" if assignee else "Created"))
    iid = to_int(issue_id)
    if iid:
        iss = db.scalar(select(Issue).where(Issue.id == iid, Issue.booth_id == booth.id))
        if iss:
            iss.follow_up_task_id = task.id
            if iss.status == IssueStatus.open:
                iss.status = IssueStatus.ack
                iss.acknowledged_at = utcnow()
    audit.log(db, user, f"Task #{task.id} “{title}” created" + (f" for {assignee.name}" if assignee else ""),
              booth=booth, kind="task")
    db.commit()
    flash(request, f"Task #{task.id} created" + (f" and sent to {assignee.first_name}" if assignee else ""))
    return redirect(f"/tasks/{task.id}")


@router.get("/tasks/{task_id}")
def task_detail(request: Request, task_id: int, user: User = Depends(staff_required), db: Session = Depends(get_db)):
    task = get_task(db, user, task_id)
    people = [a.user for a in task.booth.assignments if a.user.is_active]
    return render(request, "leader/task.html", {"task": task, "people": people})


def set_status(db: Session, task: Task, actor: User, status: TaskStatus, note: str = "") -> None:
    if task.status == status:
        return
    kind = {TaskStatus.done: "completed", TaskStatus.progress: "started"}.get(status, "reopened")
    task.status = status
    task.completed_at = utcnow() if status == TaskStatus.done else None
    task.events.append(TaskEvent(author_id=actor.id, kind=kind, note=note))
    verb = {"completed": "marked complete", "started": "started", "reopened": "reopened"}[kind]
    audit.log(db, actor, f"Task #{task.id} {verb}", booth=task.booth, kind="task")


@router.post("/tasks/{task_id}/status")
def task_status(request: Request, task_id: int, status: str = Form(...),
                user: User = Depends(require_perm("create_task")), db: Session = Depends(get_db)):
    task = get_task(db, user, task_id)
    if status not in TaskStatus.__members__:
        raise HTTPException(400, "Unknown status")
    set_status(db, task, user, TaskStatus(status))
    db.commit()
    flash(request, f"Task #{task.id} updated")
    return redirect(f"/tasks/{task.id}")


@router.post("/tasks/{task_id}/extend")
def task_extend(request: Request, task_id: int, hours: int = Form(24),
                user: User = Depends(require_perm("create_task")), db: Session = Depends(get_db)):
    task = get_task(db, user, task_id)
    hours = max(1, min(hours, 24 * 30))
    base = task.due_at if task.due_at and task.due_at > utcnow() else utcnow()
    task.due_at = base + timedelta(hours=hours)
    task.events.append(TaskEvent(author_id=user.id, kind="extended", note=f"Deadline extended by {hours} hours"))
    audit.log(db, user, f"Task #{task.id} deadline extended by {hours}h", booth=task.booth, kind="task")
    db.commit()
    flash(request, f"Deadline extended by {hours} hours")
    return redirect(f"/tasks/{task.id}")


@router.post("/tasks/{task_id}/reassign")
def task_reassign(request: Request, task_id: int, assignee_id: int = Form(...),
                  user: User = Depends(require_perm("create_task")), db: Session = Depends(get_db)):
    task = get_task(db, user, task_id)
    person = next((a.user for a in task.booth.assignments if a.user_id == assignee_id), None)
    if not person or person.role != Role.field:
        flash(request, "That person is not assigned to this booth", "err")
        return redirect(f"/tasks/{task.id}")
    task.assignee = person
    task.events.append(TaskEvent(author_id=user.id, kind="reassigned", note=f"Reassigned to {person.name}"))
    audit.log(db, user, f"Task #{task.id} reassigned to {person.name}", booth=task.booth, kind="task")
    db.commit()
    flash(request, f"Task #{task.id} reassigned to {person.name}")
    return redirect(f"/tasks/{task.id}")


@router.post("/tasks/{task_id}/note")
def task_note(request: Request, task_id: int, note: str = Form(...),
              user: User = Depends(staff_required), db: Session = Depends(get_db)):
    task = get_task(db, user, task_id)
    if note.strip():
        task.events.append(TaskEvent(author_id=user.id, kind="note", note=note.strip()))
        db.commit()
    return redirect(f"/tasks/{task.id}")
