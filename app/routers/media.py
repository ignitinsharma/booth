"""Uploaded photos/voice notes are only served to people who can see the issue or task they belong to."""
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Issue, Task, TaskEvent, User
from ..security import login_required
from ..services import scope, uploads

router = APIRouter()


@router.get("/media/{name}")
def media(name: str, user: User = Depends(login_required), db: Session = Depends(get_db)):
    path = uploads.path_for(name)
    booth_ids = scope.booth_ids(user)
    in_issue = db.scalar(select(Issue.id).where(or_(Issue.attachment == name, Issue.voice == name),
                                                Issue.booth_id.in_(booth_ids)))
    in_task = db.scalar(select(TaskEvent.id).join(Task).where(TaskEvent.attachment == name,
                                                              Task.booth_id.in_(booth_ids)))
    if not (in_issue or in_task):
        raise HTTPException(404)
    return FileResponse(path, headers={"Cache-Control": "private, max-age=86400"})
