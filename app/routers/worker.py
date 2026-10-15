"""The field person's phone app. Everything is scoped to the booth currently selected."""
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..models import (Acknowledgement, Announcement, Assignment, AuditLog, Booth, DailyUpdate, Issue, IssueKind, IssueStatus,
                      Message, Priority, Task, TaskEvent, TaskStatus, User, announcement_booths)
from ..security import field_required
from ..services import audit, messaging, uploads
from ..timeutil import day_start_utc, local_today, timedelta, utcnow
from ..web import flash, redirect, render, to_int
from ..services.tasks import set_status

router = APIRouter(prefix="/m")


def current_booth(request: Request, user: User, booth: int | None = None) -> Booth | None:
    booths = user.booths
    if not booths:
        return None
    by_id = {b.id: b for b in booths}
    if booth in by_id:
        request.session["booth_id"] = booth
    return by_id.get(request.session.get("booth_id")) or booths[0]


def my_task(db: Session, user: User, task_id: int) -> Task:
    task = db.scalar(select(Task).where(Task.id == task_id, Task.assignee_id == user.id))
    if not task:
        raise HTTPException(404, "Task not found")
    return task


def pending_announcements(db: Session, user: User) -> list[Announcement]:
    my_booths = select(Assignment.booth_id).where(Assignment.user_id == user.id)
    contact_booths = select(Assignment.booth_id).where(Assignment.user_id == user.id, Assignment.is_contact.is_(True))
    targeted = select(announcement_booths.c.announcement_id).where(announcement_booths.c.booth_id.in_(my_booths))
    targeted_contacts = select(announcement_booths.c.announcement_id).where(
        announcement_booths.c.booth_id.in_(contact_booths))
    acked = select(Acknowledgement.announcement_id).where(Acknowledgement.user_id == user.id)
    return list(db.scalars(
        select(Announcement).where(
            or_(Announcement.id.in_(targeted) & ~Announcement.contacts_only,
                Announcement.id.in_(targeted_contacts) & Announcement.contacts_only),
            Announcement.id.not_in(acked),
            Announcement.created_at >= utcnow() - timedelta(days=14))
        .order_by(Announcement.created_at.desc()).limit(5)))


def streak(db: Session, user: User) -> int:
    days = set(db.scalars(select(DailyUpdate.date).where(
        DailyUpdate.user_id == user.id, DailyUpdate.date >= local_today() - timedelta(days=60)).distinct()))
    d = local_today()
    if d not in days:
        d -= timedelta(days=1)  # today's update may not be in yet
    n = 0
    while d in days:
        n += 1
        d -= timedelta(days=1)
    return n


def ctx(request: Request, user: User, db: Session, booth: Booth | None, tab: str, **extra) -> dict:
    return {"booth": booth, "tab": tab, "unread": messaging.unread_total(db, user), **extra}


@router.get("")
def home(request: Request, booth: int | None = None, user: User = Depends(field_required),
         db: Session = Depends(get_db)):
    b = current_booth(request, user, booth)
    pending = open_issues = 0
    if b:
        pending = db.scalar(select(func.count()).select_from(Task).where(
            Task.booth_id == b.id, Task.assignee_id == user.id, Task.status != TaskStatus.done)) or 0
        open_issues = db.scalar(select(func.count()).select_from(Issue).where(
            Issue.booth_id == b.id, Issue.status.in_((IssueStatus.open, IssueStatus.ack)))) or 0
    updated_today = bool(b and db.scalar(select(DailyUpdate.id).where(
        DailyUpdate.booth_id == b.id, DailyUpdate.user_id == user.id, DailyUpdate.date == local_today())))
    return render(request, "worker/home.html", ctx(
        request, user, db, b, "home", pending=pending, open_issues=open_issues, streak=streak(db, user),
        announcements=pending_announcements(db, user), updated_today=updated_today))


@router.get("/tasks")
def tasks(request: Request, booth: int | None = None, user: User = Depends(field_required),
          db: Session = Depends(get_db)):
    b = current_booth(request, user, booth)
    items = []
    if b:
        items = list(db.scalars(select(Task).where(Task.booth_id == b.id, Task.assignee_id == user.id)
                                .order_by(Task.status == TaskStatus.done, Task.due_at.is_(None), Task.due_at)
                                .limit(50)))
    return render(request, "worker/tasks.html", ctx(request, user, db, b, "tasks", tasks=items))


@router.get("/tasks/{task_id}")
def task_detail(request: Request, task_id: int, user: User = Depends(field_required), db: Session = Depends(get_db)):
    task = my_task(db, user, task_id)
    return render(request, "worker/task.html", ctx(request, user, db, task.booth, "tasks", task=task))


@router.post("/tasks/{task_id}/start")
def task_start(request: Request, task_id: int, user: User = Depends(field_required), db: Session = Depends(get_db)):
    task = my_task(db, user, task_id)
    if task.status == TaskStatus.pending:
        set_status(db, task, user, TaskStatus.progress)
        db.commit()
    return redirect(f"/m/tasks/{task.id}")


@router.post("/tasks/{task_id}/update")
async def task_update(request: Request, task_id: int, note: str = Form(""), photo: UploadFile | None = File(None),
                      user: User = Depends(field_required), db: Session = Depends(get_db)):
    task = my_task(db, user, task_id)
    name = await uploads.save(photo, "image")
    if note.strip() or name:
        if task.status == TaskStatus.pending:
            set_status(db, task, user, TaskStatus.progress)
        task.events.append(TaskEvent(author_id=user.id, kind="progress", note=note.strip(), attachment=name))
        audit.log(db, user, f"Progress update on task #{task.id}", booth=task.booth, kind="task")
        db.commit()
        flash(request, "Update sent to your leader")
    return redirect(f"/m/tasks/{task.id}")


@router.post("/tasks/{task_id}/complete")
def task_complete(request: Request, task_id: int, note: str = Form(""), user: User = Depends(field_required),
                  db: Session = Depends(get_db)):
    task = my_task(db, user, task_id)
    set_status(db, task, user, TaskStatus.done, note.strip())
    db.commit()
    flash(request, f"Task #{task.id} marked complete")
    return redirect("/m/tasks")


@router.get("/report")
def report_form(request: Request, task: int | None = None, user: User = Depends(field_required),
                db: Session = Depends(get_db)):
    b = current_booth(request, user)
    blocking = my_task(db, user, task) if task else None
    return render(request, "worker/report.html", ctx(request, user, db, blocking.booth if blocking else b, "home",
                                                     blocking=blocking, booths=user.booths))


@router.post("/report")
async def report_submit(request: Request, booth_id: int = Form(...), kind: str = Form("problem"),
                        text: str = Form(""), priority: str = Form("normal"), task_id: str = Form(""),
                        latitude: str = Form(""), longitude: str = Form(""),
                        photo: UploadFile | None = File(None), voice: UploadFile | None = File(None),
                        user: User = Depends(field_required), db: Session = Depends(get_db)):
    booth = next((b for b in user.booths if b.id == booth_id), None)
    if not booth:
        raise HTTPException(403, "You are not assigned to that booth")
    photo_name = await uploads.save(photo, "image")
    voice_name = await uploads.save(voice, "audio")
    if not text.strip() and not voice_name and not photo_name:
        flash(request, "Tell us what happened — type, add a photo or record a voice note", "err")
        return redirect("/m/report")
    tid = to_int(task_id)
    blocking = my_task(db, user, tid) if tid else None

    def _float(v):
        try:
            return float(v)
        except ValueError:
            return None

    issue = Issue(booth_id=booth.id, reported_by_id=user.id,
                  kind=IssueKind(kind) if kind in IssueKind.__members__ else IssueKind.other,
                  priority=Priority(priority) if priority in Priority.__members__ else Priority.normal,
                  text=text.strip() or "(voice note / photo only)", attachment=photo_name, voice=voice_name,
                  latitude=_float(latitude), longitude=_float(longitude),
                  blocking_task_id=blocking.id if blocking else None)
    db.add(issue)
    db.flush()
    audit.log(db, user, f"Issue #{issue.id} reported" + (f" (blocking task #{blocking.id})" if blocking else ""),
              booth=booth, kind="issue")
    db.commit()
    flash(request, f"Issue #{issue.id} sent to your leader")
    return redirect("/m")


@router.get("/booths")
def booths(request: Request, user: User = Depends(field_required), db: Session = Depends(get_db)):
    b = current_booth(request, user)
    ids = [x.id for x in user.booths]
    today = local_today()
    progress = {bid: (int(done or 0), int(total)) for bid, done, total in db.execute(
        select(Task.booth_id, func.sum(case((Task.status == TaskStatus.done, 1), else_=0)), func.count())
        .where(Task.booth_id.in_(ids), Task.assignee_id == user.id,
               or_(Task.status != TaskStatus.done, Task.completed_at >= utcnow() - timedelta(days=1)))
        .group_by(Task.booth_id))}
    return render(request, "worker/booths.html", ctx(request, user, db, b, "home", progress=progress, today=today))


@router.get("/daily")
def daily_form(request: Request, booth: int | None = None, user: User = Depends(field_required),
               db: Session = Depends(get_db)):
    b = current_booth(request, user, booth)
    existing = done_today = None
    remaining = 0
    if b:
        existing = db.scalar(select(DailyUpdate).where(DailyUpdate.booth_id == b.id, DailyUpdate.user_id == user.id,
                                                       DailyUpdate.date == local_today()))
        done_today = db.scalar(select(func.count()).select_from(Task).where(
            Task.booth_id == b.id, Task.assignee_id == user.id, Task.status == TaskStatus.done,
            Task.completed_at >= utcnow() - timedelta(hours=24))) or 0
        submitted = set(db.scalars(select(DailyUpdate.booth_id).where(
            DailyUpdate.user_id == user.id, DailyUpdate.date == local_today())))
        remaining = sum(1 for x in user.booths if x.id not in submitted)
    return render(request, "worker/daily.html", ctx(request, user, db, b, "home", existing=existing,
                                                    done_today=done_today, remaining=remaining))


@router.post("/daily")
def daily_submit(request: Request, booth_id: int = Form(...), summary: str = Form(""),
                 households_visited: str = Form("0"), has_problem: str = Form("no"),
                 user: User = Depends(field_required), db: Session = Depends(get_db)):
    booth = next((b for b in user.booths if b.id == booth_id), None)
    if not booth:
        raise HTTPException(403, "You are not assigned to that booth")
    today = local_today()
    upd = db.scalar(select(DailyUpdate).where(DailyUpdate.booth_id == booth.id, DailyUpdate.user_id == user.id,
                                              DailyUpdate.date == today))
    is_new = upd is None
    if is_new:
        upd = DailyUpdate(booth_id=booth.id, user_id=user.id, date=today)
        db.add(upd)
    upd.summary = summary.strip()
    upd.households_visited = max(0, to_int(households_visited, 0))
    upd.has_problem = has_problem == "yes"
    if is_new:
        audit.log(db, user, f"Daily update submitted for Booth {booth.number}", booth=booth, kind="update")
    db.commit()
    flash(request, f"Update {'submitted' if is_new else 'saved'} for Booth {booth.number}")
    if upd.has_problem:
        return redirect("/m/report")
    return redirect("/m")


@router.get("/messages")
def inbox(request: Request, user: User = Depends(field_required), db: Session = Depends(get_db)):
    threads = messaging.summaries(db, user)
    db.commit()  # booth threads may have been created
    return render(request, "worker/messages.html", ctx(request, user, db, current_booth(request, user), "messages",
                                                      threads=threads))


@router.get("/messages/{thread_id}")
def thread(request: Request, thread_id: int, user: User = Depends(field_required), db: Session = Depends(get_db)):
    t = messaging.get_thread(db, user, thread_id)
    msgs = list(db.scalars(select(Message).where(Message.thread_id == t.id).order_by(Message.created_at.desc())
                           .limit(100).options(selectinload(Message.sender))))
    msgs.reverse()
    messaging.mark_read(db, t, user)
    db.commit()
    title, subtitle = messaging.title_for(t, user)
    return render(request, "worker/thread.html", ctx(request, user, db, current_booth(request, user), "messages",
                                                    thread=t, msgs=msgs, title=title, subtitle=subtitle))


@router.post("/messages/{thread_id}")
def thread_reply(request: Request, thread_id: int, body: str = Form(...), user: User = Depends(field_required),
                 db: Session = Depends(get_db)):
    t = messaging.get_thread(db, user, thread_id)
    if body.strip():
        messaging.post(db, t, user, body)
        db.commit()
    return redirect(f"/m/messages/{t.id}")


@router.post("/announcements/{ann_id}/ack")
def ack(request: Request, ann_id: int, user: User = Depends(field_required), db: Session = Depends(get_db)):
    if any(a.id == ann_id for a in pending_announcements(db, user)):
        db.add(Acknowledgement(announcement_id=ann_id, user_id=user.id))
        db.commit()
        flash(request, "Acknowledged")
    return redirect("/m")


@router.get("/me")
def me(request: Request, user: User = Depends(field_required), db: Session = Depends(get_db)):
    task_total = db.scalar(select(func.count()).select_from(Task).where(Task.assignee_id == user.id)) or 0
    task_done = db.scalar(select(func.count()).select_from(Task).where(
        Task.assignee_id == user.id, Task.status == TaskStatus.done)) or 0
    issues = db.scalar(select(func.count()).select_from(Issue).where(Issue.reported_by_id == user.id)) or 0
    today = list(db.scalars(select(AuditLog).where(AuditLog.actor_id == user.id,
                                                   AuditLog.created_at >= day_start_utc(local_today()))
                            .order_by(AuditLog.created_at).limit(30)))
    return render(request, "worker/me.html", ctx(request, user, db, current_booth(request, user), "me",
                                                task_total=task_total, task_done=task_done, issues=issues,
                                                today=today))


@router.get("/offline")
def offline(request: Request):
    return render(request, "worker/offline.html", {"tab": "", "booth": None, "unread": 0})
