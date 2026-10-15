"""Announcements are separate from chat: they target booths and can require acknowledgement."""
from fastapi import APIRouter, Depends, Form, HTTPException, Request
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import User
from ..security import require_perm, staff_required
from ..services import announcements as announcement_service
from ..services import scope
from ..web import flash, redirect, render

router = APIRouter()


@router.get("/announcements")
def announcement_list(request: Request, user: User = Depends(staff_required), db: Session = Depends(get_db)):
    return render(request, "leader/announcements.html",
                  {"rows": announcement_service.listing(db, user), "booths": scope.booths(db, user)})


@router.post("/announcements")
def announcement_create(request: Request, title: str = Form(...), body: str = Form(...),
                        audience: str = Form("everyone"), booth_ids: list[int] = Form(default=[]),
                        priority: str = Form("high"), require_ack: str = Form("yes"),
                        user: User = Depends(require_perm("announce")), db: Session = Depends(get_db)):
    try:
        announcement_service.publish(db, user, title=title, body=body, audience=audience, booth_ids=booth_ids,
                                     priority=priority, require_ack=require_ack == "yes")
    except announcement_service.AnnouncementError as e:
        flash(request, str(e), "err")
        return redirect("/announcements")
    db.commit()
    flash(request, "Announcement published")
    return redirect("/announcements")


@router.post("/announcements/{ann_id}/remind")
def announcement_remind(request: Request, ann_id: int, user: User = Depends(require_perm("announce")),
                        db: Session = Depends(get_db)):
    ann = announcement_service.get(db, user, ann_id)
    if not ann:
        raise HTTPException(404)
    sent = announcement_service.remind(db, user, ann)
    db.commit()
    flash(request, f"Reminder sent to {sent} people who have not acknowledged")
    return redirect("/announcements")
