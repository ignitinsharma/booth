"""JSON API issues routes."""
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import case, select
from sqlalchemy.orm import Session, selectinload
from ...constants import MEDIA_PREFIX
from ...db import get_db
from ...models import Issue, IssueKind, IssueStatus, Priority, Task, User
from ...security import login_required, require_perm
from ...services import issues as issue_service
from ...services import scope
from ...timeutil import timedelta, utcnow, when
from .schemas import (AskIn, AskOut, CloseIn, CreatedOut, IssueBoothOut, IssueDetailOut, IssueIn, IssueOptionsOut,
                      IssueOut, IssuePrefillOut, TaskRefOut)


router = APIRouter()
STAFF_KINDS = (IssueKind.problem, IssueKind.information, IssueKind.urgent, IssueKind.other)


@router.get("/issues", response_model=list[IssueOut])
def issues(status: IssueStatus | None = None, user: User = Depends(login_required), db: Session = Depends(get_db)):
    q = select(Issue).where(Issue.booth_id.in_(scope.booth_ids(user)))
    if status:
        q = q.where(Issue.status == status)
    # most urgent first, newest first within each priority
    urgency = {Priority.urgent: 0, Priority.high: 1, Priority.normal: 2}
    week_ago = utcnow() - timedelta(days=7)
    q = q.options(selectinload(Issue.booth), selectinload(Issue.reported_by)).order_by(
        case(urgency, value=Issue.priority), Issue.created_at.desc()).limit(500)
    return [IssueOut(id=i.id, booth=i.booth.number, kind=i.kind.value, priority=i.priority.value,
                     status=i.status.value, text=i.text, reported_by=i.reported_by.name if i.reported_by else None,
                     created_at=i.created_at, booth_id=i.booth_id, when=when(i.created_at),
                     has_photo=bool(i.attachment), has_voice=bool(i.voice), blocking_task_id=i.blocking_task_id,
                     follow_up_task_id=i.follow_up_task_id,
                     resolved_this_week=bool(i.resolved_at and i.resolved_at >= week_ago)) for i in db.scalars(q)]


@router.get("/issues/new-options", response_model=IssueOptionsOut)
def issue_options(user: User = Depends(require_perm("report_issue")), db: Session = Depends(get_db)):
    booths = scope.booths(db, user)
    if not booths:
        raise HTTPException(404, "No booths available")
    return IssueOptionsOut(
        booths=[IssueBoothOut(id=b.id, number=b.number, village=b.village) for b in booths],
        kinds=[{"value": kind.value, "label": kind.value.replace("_", " ").title()} for kind in STAFF_KINDS],
        priorities=[{"value": priority.value, "label": priority.value.title()} for priority in Priority],
        prefill=IssuePrefillOut())


@router.post("/issues", response_model=CreatedOut)
def issue_create(body: IssueIn, user: User = Depends(require_perm("report_issue")), db: Session = Depends(get_db)):
    booth = scope.get_booth(db, user, body.booth_id)
    if body.kind not in {kind.value for kind in STAFF_KINDS}:
        raise HTTPException(400, "Unknown issue kind")
    if body.priority not in Priority.__members__:
        raise HTTPException(400, "Unknown priority")
    try:
        issue = issue_service.create(db, user, booth=booth, kind=IssueKind(body.kind),
                                     priority=Priority(body.priority), text=body.text)
    except issue_service.IssueError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return CreatedOut(id=issue.id)


@router.get("/issues/{issue_id}", response_model=IssueDetailOut)
def issue_detail(issue_id: int, user: User = Depends(login_required), db: Session = Depends(get_db)):
    i = issue_service.get(db, user, issue_id)  # 404 outside the user's scope

    def ref(t: Task | None) -> TaskRefOut | None:
        return TaskRefOut(id=t.id, title=t.title) if t else None

    return IssueDetailOut(
        id=i.id, booth_id=i.booth_id, booth_number=i.booth.number, village=i.booth.village, kind=i.kind.value,
        priority=i.priority.value, status=i.status.value, text=i.text,
        reported_by=i.reported_by.name if i.reported_by else None, mine=i.reported_by_id == user.id,
        reported=when(i.created_at),
        acknowledged=when(i.acknowledged_at), follow_up_task=ref(i.follow_up_task), blocking_task=ref(i.blocking_task),
        latitude=i.latitude, longitude=i.longitude, photo=f"{MEDIA_PREFIX}/{i.attachment}" if i.attachment else None,
        voice=f"{MEDIA_PREFIX}/{i.voice}" if i.voice else None,
        closed_by=i.resolved_by.name if i.resolved_by and not i.is_open else None,
        closed=when(i.resolved_at) if i.resolved_at and not i.is_open else None, resolution_note=i.resolution_note)


def _close_issue(db: Session, user: User, issue_id: int, status: IssueStatus, note: str) -> Response:
    try:
        issue_service.close(db, issue_service.get(db, user, issue_id), user, status, note)
    except issue_service.IssueError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return Response(status_code=204)


@router.post("/issues/{issue_id}/resolve", status_code=204)
def issue_resolve(issue_id: int, body: CloseIn, user: User = Depends(require_perm("resolve_issue")),
                  db: Session = Depends(get_db)):
    return _close_issue(db, user, issue_id, IssueStatus.resolved, body.note)


@router.post("/issues/{issue_id}/dismiss", status_code=204)
def issue_dismiss(issue_id: int, body: CloseIn, user: User = Depends(require_perm("resolve_issue")),
                  db: Session = Depends(get_db)):
    return _close_issue(db, user, issue_id, IssueStatus.dismissed, body.note)


@router.post("/issues/{issue_id}/reopen", status_code=204)
def issue_reopen(issue_id: int, target: Literal["new", "acknowledged"] = "acknowledged",
                 user: User = Depends(require_perm("resolve_issue")), db: Session = Depends(get_db)):
    status = IssueStatus.open if target == "new" else IssueStatus.ack
    if issue_service.reopen(db, issue_service.get(db, user, issue_id), user, status):
        db.commit()
    return Response(status_code=204)


@router.post("/issues/{issue_id}/ask", response_model=AskOut)
def issue_ask(issue_id: int, body: AskIn, user: User = Depends(require_perm("resolve_issue")),
              db: Session = Depends(get_db)):
    try:
        thread_id = issue_service.ask(db, issue_service.get(db, user, issue_id), user, body.question)
    except issue_service.IssueError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return AskOut(thread_id=thread_id)


@router.post("/issues/{issue_id}/ack", status_code=204)
def issue_ack(issue_id: int, user: User = Depends(require_perm("resolve_issue")), db: Session = Depends(get_db)):
    if issue_service.acknowledge(db, issue_service.get(db, user, issue_id), user):
        db.commit()
    return Response(status_code=204)
