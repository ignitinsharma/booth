"""JSON API field routes."""
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, Response, UploadFile
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from ...constants import (MSG_ADD_NOTE_OR_PHOTO, UPLOAD_ISSUE_PHOTO, UPLOAD_ISSUE_VOICE, UPLOAD_KIND_AUDIO,
                         UPLOAD_KIND_IMAGE, UPLOAD_TASK_PHOTO)
from ...db import get_db
from ...models import DailyUpdate, Role, TaskStatus, User
from ...security import field_required, task_workflow_required
from ...labels import ISSUE_KIND, booth_label
from ...services import announcements as announcement_service, messaging, nav, scope, uploads
from ...services import field as field_service
from ...timeutil import ago, clock, greeting, long_date, organisation_today, when
from .tasks import _task_detail_out, _task_out
from .schemas import (
    CreatedOut, FieldActivityOut, FieldAnnouncementOut, FieldBadgesOut, FieldBoothOut, FieldBoothProgressOut,
    FieldBoothsOut, FieldDailyExistingOut, FieldDailyIn, FieldDailyOut, FieldDailySavedOut, FieldHomeBoothOut,
    FieldHomeIssueOut, FieldHomeOut, FieldHomeTotalsOut, FieldHomeWeekOut, FieldMeOut, FieldNoteIn,
    FieldReportOptionsOut, FieldTaskBoardOut, FieldTasksOut, TaskDetailOut,
)


router = APIRouter()


def _field_booth(b) -> FieldBoothOut:
    return FieldBoothOut(id=b.id, number=b.number, village=b.village, electors=b.electors)


@router.get("/m/home", response_model=FieldHomeOut)
def field_home(request: Request, booth: int | None = None, user: User = Depends(field_required),
               db: Session = Depends(get_db)):
    b = field_service.current_booth(request, user, booth)
    h = field_service.home_summary(db, user, b)
    booths = field_service.own_booths(user)
    return FieldHomeOut(
        greeting=greeting(), first_name=user.first_name,
        covers=booth_label([x.number for x in booths]) if booths else "",
        booths=[_field_booth(x) for x in booths], booth=_field_booth(b) if b else None,
        pending=h["pending"], open_issues=h["open_issues"], streak=h["streak"], updated_today=h["updated_today"],
        unread=messaging.unread_total(db, user),
        announcements=[FieldAnnouncementOut(id=a.id, title=a.title, body=a.body, priority=a.priority.value,
                                            require_ack=a.require_ack, when=when(a.created_at), is_new=True,
                                            acknowledged=False, created_by=a.created_by.name if a.created_by else None)
                       for a in h["announcements"]],
        totals=FieldHomeTotalsOut(**field_service.home_totals(db, user, h["streak"])),
        booth_rows=[FieldHomeBoothOut(**x) for x in field_service.booth_rows(db, user)],
        week=[FieldHomeWeekOut(**x) for x in field_service.week_activity(db, user)],
        next_tasks=[_task_out(t) for t in field_service.next_tasks(db, user, limit=3)],
        recent_issues=[FieldHomeIssueOut(id=i.id, text=i.text, booth=i.booth.number, status=i.status.value,
                                         mine=i.reported_by_id == user.id, age=ago(i.created_at))
                       for i in field_service.recent_issues(db, user, limit=3)])


@router.get("/m/announcements", response_model=list[FieldAnnouncementOut])
def field_announcements(status: Literal["new", "read"] = "new", before: int | None = None,
                        user: User = Depends(field_required), db: Session = Depends(get_db)):
    anns = announcement_service.page(db, user, status=status, before=before)
    new_ids = announcement_service.unread_on_page(db, user, anns)
    acknowledged_ids = announcement_service.acknowledgements_on_page(db, user, anns)
    return [FieldAnnouncementOut(id=a.id, title=a.title, body=a.body, priority=a.priority.value,
                                 require_ack=a.require_ack, when=when(a.created_at), is_new=a.id in new_ids,
                                 acknowledged=a.id in acknowledged_ids,
                                 created_by=a.created_by.name if a.created_by else None)
            for a in anns]


@router.post("/m/announcements/{ann_id}/ack", status_code=204)
def field_ack(ann_id: int, user: User = Depends(field_required), db: Session = Depends(get_db)):
    if not field_service.acknowledge(db, user, ann_id):
        raise HTTPException(404, "Announcement not found")
    db.commit()
    return Response(status_code=204)


@router.get("/m/badges", response_model=FieldBadgesOut)
def field_badges(user: User = Depends(field_required), db: Session = Depends(get_db)):
    return FieldBadgesOut(unread=messaging.unread_total(db, user),
                          announcements=announcement_service.unread_count(db, user),
                          issues=nav.open_issue_count(db, user))


@router.get("/m/tasks", response_model=FieldTasksOut)
def field_tasks(request: Request, booth: int | None = None, user: User = Depends(field_required),
                db: Session = Depends(get_db)):
    b = field_service.current_booth(request, user, booth)
    return FieldTasksOut(booths=[_field_booth(x) for x in field_service.own_booths(user)], booth=_field_booth(b) if b else None,
                         tasks=[_task_out(t) for t in field_service.my_tasks(db, user, b)])


@router.get("/m/task-board", response_model=FieldTaskBoardOut)
def field_task_board(user: User = Depends(field_required), db: Session = Depends(get_db)):
    """Every task of mine, grouped under each booth I cover: the field tasks page in one request."""
    return FieldTaskBoardOut(**field_service.task_board(db, user))


@router.get("/m/tasks/{task_id}", response_model=TaskDetailOut)
def field_task(task_id: int, user: User = Depends(task_workflow_required), db: Session = Depends(get_db)):
    return _task_detail_out(field_service.workflow_task(db, user, task_id), people=False)


@router.post("/m/tasks/{task_id}/start", status_code=204)
def field_task_start(task_id: int, user: User = Depends(task_workflow_required), db: Session = Depends(get_db)):
    try:
        field_service.start_task(db, user, field_service.workflow_task(db, user, task_id))
    except field_service.TaskError as e:
        raise HTTPException(409, str(e))
    db.commit()
    return Response(status_code=204)


@router.post("/m/tasks/{task_id}/hold", status_code=204)
def field_task_hold(task_id: int, body: FieldNoteIn, user: User = Depends(task_workflow_required),
                    db: Session = Depends(get_db)):
    try:
        field_service.hold_task(db, user, field_service.workflow_task(db, user, task_id), body.note)
    except field_service.TaskError as e:
        raise HTTPException(409, str(e))
    db.commit()
    return Response(status_code=204)


@router.post("/m/tasks/{task_id}/resume", status_code=204)
def field_task_resume(task_id: int, user: User = Depends(task_workflow_required), db: Session = Depends(get_db)):
    try:
        field_service.resume_task(db, user, field_service.workflow_task(db, user, task_id))
    except field_service.TaskError as e:
        raise HTTPException(409, str(e))
    db.commit()
    return Response(status_code=204)


@router.post("/m/tasks/{task_id}/update", status_code=204)
async def field_task_update(task_id: int, note: str = Form(""), photo: UploadFile | None = File(None),
                            upload_id: int | None = Form(None), user: User = Depends(task_workflow_required),
                            db: Session = Depends(get_db)):
    task = field_service.workflow_task(db, user, task_id)
    if task.status == TaskStatus.on_hold:
        raise HTTPException(409, "Resume the task before sending an update")
    if upload_id is not None and photo is not None and photo.filename:
        raise HTTPException(400, "Send one photo, not both a file and an upload id")
    claimed = uploads.claim(db, user, upload_id, UPLOAD_TASK_PHOTO, task=task) if upload_id is not None else None
    name = claimed.name if claimed else await uploads.save(photo, UPLOAD_KIND_IMAGE)
    if not note.strip() and not name:
        raise HTTPException(400, MSG_ADD_NOTE_OR_PHOTO)
    if not field_service.send_update(db, user, task, note, name):
        raise HTTPException(400, MSG_ADD_NOTE_OR_PHOTO)  # e.g. an empty photo file
    if claimed:
        db.flush()
        uploads.mark_attached(db, claimed, task_event_id=task.events[-1].id)
    db.commit()
    return Response(status_code=204)


@router.post("/m/tasks/{task_id}/complete", status_code=204)
def field_task_complete(task_id: int, body: FieldNoteIn, user: User = Depends(task_workflow_required),
                        db: Session = Depends(get_db)):
    try:
        field_service.complete_task(db, user, field_service.workflow_task(db, user, task_id), body.note)
    except field_service.TaskError as e:
        raise HTTPException(409, str(e))
    db.commit()
    return Response(status_code=204)


@router.get("/m/report-options", response_model=FieldReportOptionsOut)
def field_report_options(request: Request, task: int | None = None, user: User = Depends(task_workflow_required),
                         db: Session = Depends(get_db)):
    blocking = field_service.workflow_task(db, user, task) if task else None
    if user.role == Role.admin:
        booths = [blocking.booth] if blocking else scope.booths(db, user)
        b = blocking.booth if blocking else (booths[0] if booths else None)
    else:
        booths = field_service.own_booths(user)
        b = blocking.booth if blocking else field_service.current_booth(request, user)
    return FieldReportOptionsOut(
        booths=[_field_booth(x) for x in booths], booth=_field_booth(b) if b else None,
        blocking={"id": blocking.id, "title": blocking.title} if blocking else None,
        kinds=[{"value": k, "label": label} for k, label in ISSUE_KIND.items()])


@router.post("/m/issues", response_model=CreatedOut)
async def field_report(booth_id: int = Form(...), kind: str = Form("problem"), text: str = Form(""),
                       priority: str = Form("normal"), task_id: int | None = Form(None), latitude: str = Form(""),
                       longitude: str = Form(""), photo: UploadFile | None = File(None),
                       voice: UploadFile | None = File(None), photo_upload_id: int | None = Form(None),
                       voice_upload_id: int | None = Form(None), user: User = Depends(task_workflow_required),
                       db: Session = Depends(get_db)):
    field_service.workflow_booth(db, user, booth_id)  # before any file is saved
    if task_id:
        field_service.workflow_task(db, user, task_id)
    if (photo is not None and photo.filename and photo_upload_id is not None) or \
            (voice is not None and voice.filename and voice_upload_id is not None):
        raise HTTPException(400, "Send one file per attachment, not both a file and an upload id")
    claimed = []
    photo_name = None
    if photo_upload_id is not None:
        row = uploads.claim(db, user, photo_upload_id, UPLOAD_ISSUE_PHOTO, booth_id=booth_id)
        claimed.append(row)
        photo_name = row.name
    else:
        photo_name = await uploads.save(photo, UPLOAD_KIND_IMAGE)
    voice_name = None
    if voice_upload_id is not None:
        row = uploads.claim(db, user, voice_upload_id, UPLOAD_ISSUE_VOICE, booth_id=booth_id)
        claimed.append(row)
        voice_name = row.name
    else:
        voice_name = await uploads.save(voice, UPLOAD_KIND_AUDIO)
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
                              total=progress.get(x.id, (0, 0))[1]) for x in field_service.own_booths(user)])


@router.get("/m/daily", response_model=FieldDailyOut)
def field_daily(request: Request, booth: int | None = None, user: User = Depends(field_required),
                db: Session = Depends(get_db)):
    b = field_service.current_booth(request, user)
    if booth is not None:
        b = field_service.own_booth(user, booth)
    d = field_service.daily_summary(db, user, b)
    e = d["existing"]
    return FieldDailyOut(
        date=long_date(organisation_today(user.organisation.timezone)),
        booths=[_field_booth(x) for x in field_service.own_booths(user)], booth=_field_booth(b) if b else None,
        done_today=d["done_today"] or 0, remaining=d["remaining"], submitted_today=d["submitted_today"],
        existing=FieldDailyExistingOut(summary=e.summary, households_visited=e.households_visited,
                                       has_problem=e.has_problem) if e else None)


@router.post("/m/daily", response_model=FieldDailySavedOut)
def field_daily_save(body: FieldDailyIn, user: User = Depends(field_required), db: Session = Depends(get_db)):
    booth = field_service.own_booth(user, body.booth_id)
    try:
        field_service.save_daily(db, user, booth, body.summary, body.households_visited)
        db.commit()
    except field_service.DailyDuplicate as error:
        raise HTTPException(409, {"code": error.code, "message": str(error)}) from error
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    except IntegrityError as error:
        db.rollback()
        existing = db.scalar(select(DailyUpdate).where(
            DailyUpdate.booth_id == booth.id, DailyUpdate.date == organisation_today(user.organisation.timezone)))
        if not existing:
            raise
        duplicate = field_service.DailyDuplicate("already_submitted_by_you" if existing.user_id == user.id
                                                 else "already_submitted_by_other")
        raise HTTPException(409, {"code": duplicate.code, "message": str(duplicate)}) from error
    return FieldDailySavedOut(created=True, booth_number=booth.number)


@router.get("/m/me", response_model=FieldMeOut)
def field_me(user: User = Depends(field_required), db: Session = Depends(get_db)):
    m = field_service.me_summary(db, user)
    booths = field_service.own_booths(user)
    return FieldMeOut(name=user.name, initials=user.initials, phone=user.phone,
                      covers=booth_label([b.number for b in booths]) if booths else "", booths=len(booths),
                      tasks_total=m["task_total"], tasks_done=m["task_done"], issues=m["issues"],
                      today=[FieldActivityOut(time=clock(e.created_at), action=e.action) for e in m["today"]])
