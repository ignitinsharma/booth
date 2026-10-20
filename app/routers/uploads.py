"""Upload tickets and verification (AWS.md §7-8). Field people only, as with every upload.

Direct mode: POST /ticket → browser POSTs to S3 → POST /{id}/complete → attach.
Server mode: POST /ticket → POST /{id}/file → attach (complete is idempotent).
"""
from datetime import datetime

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import User
from ..security import field_required
from ..services import field as field_service
from ..services import uploads
from ..timeutil import utcnow

router = APIRouter(prefix="/api/v1/uploads", tags=["uploads"])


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
    return UploadOut(name=name, url=f"/media/{name}")


@router.post("/ticket", response_model=TicketOut)
def create_ticket(body: TicketIn, user: User = Depends(field_required), db: Session = Depends(get_db)):
    """Reserve a name and return either the S3 POST policy or the server upload URL."""
    task = field_service.my_task(db, user, body.task_id) if body.task_id else None
    if body.booth_id is not None and body.purpose.startswith("issue_"):
        field_service.own_booth(user, body.booth_id)  # 403 if it is not theirs
    return uploads.ticket(db, user, purpose=body.purpose, content_type=body.content_type,
                          size=body.size, task=task, booth_id=body.booth_id)


@router.post("/{upload_id}/file", response_model=UploadOut)
async def upload_file(upload_id: int, file: UploadFile = File(...), user: User = Depends(field_required),
                      db: Session = Depends(get_db)):
    """Server mode: receive the file under the ticketed name."""
    row = uploads.owned(db, user, upload_id)
    if row.status == "attached":
        raise HTTPException(409, "That file is already attached.")
    if row.status == "expired" or row.expires_at < utcnow():
        raise HTTPException(410, "This upload has expired. Please take it again.")
    if row.status == "confirmed":
        return _out(row.name)
    kind = uploads.PURPOSES[row.purpose][0]
    name = await uploads.save(file, kind, name=row.name)
    if not name:
        raise HTTPException(400, "No file was sent.")
    row.status, row.confirmed_at = "confirmed", utcnow()
    db.commit()
    return _out(row.name)


@router.post("/{upload_id}/complete", response_model=UploadOut)
def complete_upload(upload_id: int, user: User = Depends(field_required), db: Session = Depends(get_db)):
    """Direct mode: verify what S3 received and make it servable."""
    return _out(uploads.complete(db, user, upload_id))


@router.delete("/{upload_id}", status_code=204)
def cancel_upload(upload_id: int, user: User = Depends(field_required), db: Session = Depends(get_db)):
    uploads.cancel(db, user, upload_id)
    return Response(status_code=204)
