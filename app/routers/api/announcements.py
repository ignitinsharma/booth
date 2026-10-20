"""JSON API announcements routes."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ...db import get_db
from ...models import User
from ...security import require_perm, staff_required
from ...labels import booth_label
from ...services import announcements as announcement_service
from ...timeutil import when
from .schemas import AnnouncementIn, AnnouncementOut, CreatedOut, RemindOut


router = APIRouter()


@router.get("/announcements", response_model=list[AnnouncementOut])
def announcements(user: User = Depends(staff_required), db: Session = Depends(get_db)):
    out = []
    for a, acked, total in announcement_service.listing(db, user):
        numbers = [b.number for b in a.booths]
        where = booth_label(numbers) if len(numbers) <= 6 else f"{len(numbers)} booths"
        out.append(AnnouncementOut(
            id=a.id, title=a.title, body=a.body, priority=a.priority.value,
            audience=where + (" · contacts only" if a.contacts_only else ""), when=when(a.created_at),
            created_by=a.created_by.name if a.created_by else None, require_ack=a.require_ack,
            acknowledged=acked, recipients=total))
    return out


@router.post("/announcements", response_model=CreatedOut)
def announcement_publish(body: AnnouncementIn, user: User = Depends(require_perm("announce")),
                         db: Session = Depends(get_db)):
    try:
        a = announcement_service.publish(db, user, title=body.title, body=body.body, audience=body.audience,
                                         booth_ids=body.booth_ids, priority=body.priority,
                                         require_ack=body.require_ack)
    except announcement_service.AnnouncementError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return CreatedOut(id=a.id)


@router.post("/announcements/{ann_id}/remind", response_model=RemindOut)
def announcement_remind(ann_id: int, user: User = Depends(require_perm("announce")), db: Session = Depends(get_db)):
    ann = announcement_service.get(db, user, ann_id)
    if not ann:
        raise HTTPException(404, "Announcement not found")
    reminded = announcement_service.remind(db, user, ann)
    db.commit()
    return RemindOut(reminded=reminded)
