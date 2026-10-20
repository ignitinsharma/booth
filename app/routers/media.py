"""Uploaded photos/voice notes are only served to people who can see the issue or task they belong to."""
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse, RedirectResponse
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..config import settings
from ..constants import MEDIA_PREFIX
from ..db import get_db
from ..models import Issue, Task, TaskEvent, User
from ..security import login_required
from ..services import scope, uploads

router = APIRouter()


@router.get(f"{MEDIA_PREFIX}/{{name}}")
def media(name: str, user: User = Depends(login_required), db: Session = Depends(get_db)):
    booth_ids = scope.booth_ids(user)
    in_issue = db.scalar(select(Issue.id).where(or_(Issue.attachment == name, Issue.voice == name),
                                                Issue.booth_id.in_(booth_ids)))
    in_task = db.scalar(select(TaskEvent.id).join(Task).where(TaskEvent.attachment == name,
                                                              Task.booth_id.in_(booth_ids)))
    if not (in_issue or in_task):
        raise HTTPException(404)
    if settings.s3_enabled:
        try:
            return FileResponse(uploads.path_for(name), headers={"Cache-Control": "private, max-age=86400"})
        except HTTPException:
            # older uploads stay on disk; new ones are in the bucket
            return RedirectResponse(uploads.presigned_url(name), status_code=307,
                                    headers={"Cache-Control": "private, max-age=300"})
    return FileResponse(uploads.path_for(name), headers={"Cache-Control": "private, max-age=86400"})
