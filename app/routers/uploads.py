"""Upload tickets and verification: direct-to-S3 or a server upload."""
from datetime import datetime

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..constants import (MSG_UPLOAD_ATTACHED, MSG_UPLOAD_EXPIRED, UPLOAD_ATTACHED, UPLOAD_CONFIRMED,
                         UPLOAD_EXPIRED, UPLOAD_ISSUE_PHOTO, UPLOAD_ISSUE_VOICE, UPLOADS_PREFIX, MEDIA_PREFIX,
                         UPLOAD_PURPOSES)
from ..db import get_db
from ..models import User
from ..security import task_workflow_required
from ..services import field as field_service
from ..services import uploads
from ..timeutil import utcnow

router = APIRouter(prefix=UPLOADS_PREFIX, tags=["uploads"])


class TicketIn(BaseModel):
    purpose: str
    content_type: str
    size: int
    task_id: int | None = None
    booth_id: int | None = None


class TicketOut(BaseModel):
    id: int
    mode: str  # direct | server
    url: str | None = None
    fields: dict[str, str] | None = None
    upload_url: str | None = None
    expires_at: datetime


class UploadOut(BaseModel):
    name: str
    url: str


def _out(name: str) -> UploadOut:
    return UploadOut(name=name, url=f"{MEDIA_PREFIX}/{name}")


@router.post("/ticket", response_model=TicketOut)
def create_ticket(body: TicketIn, user: User = Depends(task_workflow_required), db: Session = Depends(get_db)):
    """Reserve a name and return either the S3 POST policy or the server upload URL."""
    task = field_service.workflow_task(db, user, body.task_id) if body.task_id else None
    if body.booth_id is not None and body.purpose in (UPLOAD_ISSUE_PHOTO, UPLOAD_ISSUE_VOICE):
        field_service.workflow_booth(db, user, body.booth_id)
    if task and body.booth_id is not None and body.booth_id != task.booth_id:
        raise HTTPException(404, "Booth not found")
    return uploads.ticket(db, user, purpose=body.purpose, content_type=body.content_type,
                          size=body.size, task=task, booth_id=body.booth_id)


@router.post("/{upload_id}/file", response_model=UploadOut)
async def upload_file(upload_id: int, file: UploadFile = File(...), user: User = Depends(task_workflow_required),
                      db: Session = Depends(get_db)):
    """Server mode: receive the file under the ticketed name."""
    row = uploads.owned(db, user, upload_id)
    if row.status == UPLOAD_ATTACHED:
        raise HTTPException(409, MSG_UPLOAD_ATTACHED)
    if row.status == UPLOAD_EXPIRED or row.expires_at < utcnow():
        raise HTTPException(410, MSG_UPLOAD_EXPIRED)
    if row.status == UPLOAD_CONFIRMED:
        return _out(row.name)
    kind = UPLOAD_PURPOSES[row.purpose][0]
    name = await uploads.save(file, kind, name=row.name)
    if not name:
        raise HTTPException(400, "No file was sent.")
    row.status, row.confirmed_at = UPLOAD_CONFIRMED, utcnow()
    db.commit()
    return _out(row.name)


@router.post("/{upload_id}/complete", response_model=UploadOut)
def complete_upload(upload_id: int, user: User = Depends(task_workflow_required), db: Session = Depends(get_db)):
    """Direct mode: verify what S3 received and make it servable."""
    return _out(uploads.complete(db, user, upload_id))


@router.delete("/{upload_id}", status_code=204)
def cancel_upload(upload_id: int, user: User = Depends(task_workflow_required), db: Session = Depends(get_db)):
    uploads.cancel(db, user, upload_id)
    return Response(status_code=204)
