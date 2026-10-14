"""Announcements are separate from chat: they target booths and can require acknowledgement."""
from fastapi import APIRouter, Depends, Form, HTTPException, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..models import Acknowledgement, Announcement, Assignment, Priority, Role, User, announcement_booths
from ..security import require_perm, staff_required
from ..services import audit, messaging, scope
from ..web import flash, redirect, render

router = APIRouter()


def recipients_query(ann: Announcement):
    """Active field people assigned to any of the announcement's booths (contacts only if set)."""
    q = (select(User).join(Assignment, Assignment.user_id == User.id)
         .join(announcement_booths, announcement_booths.c.booth_id == Assignment.booth_id)
         .where(announcement_booths.c.announcement_id == ann.id, User.role == Role.field, User.is_active.is_(True)))
    if ann.contacts_only:
        q = q.where(Assignment.is_contact.is_(True))
    return q.distinct()


def visible(user: User):
    """Announcements the leader can see: any that touches a booth in their scope."""
    in_scope = select(announcement_booths.c.announcement_id).where(
        announcement_booths.c.booth_id.in_(scope.booth_ids(user)))
    return select(Announcement).where(Announcement.id.in_(in_scope))


@router.get("/announcements")
def announcement_list(request: Request, user: User = Depends(staff_required), db: Session = Depends(get_db)):
    anns = list(db.scalars(visible(user).order_by(Announcement.created_at.desc()).limit(50)
                           .options(selectinload(Announcement.booths))))
    rows = []
    for a in anns:
        recipient_ids = select(recipients_query(a).subquery().c.id)
        total = db.scalar(select(func.count()).select_from(recipients_query(a).subquery())) or 0
        acked = db.scalar(select(func.count()).select_from(Acknowledgement).where(
            Acknowledgement.announcement_id == a.id, Acknowledgement.user_id.in_(recipient_ids))) or 0
        rows.append((a, acked, total))
    booths = scope.booths(db, user)
    return render(request, "leader/announcements.html", {"rows": rows, "booths": booths})


@router.post("/announcements")
def announcement_create(request: Request, title: str = Form(...), body: str = Form(...),
                        audience: str = Form("everyone"), booth_ids: list[int] = Form(default=[]),
                        priority: str = Form("high"), require_ack: str = Form("yes"),
                        user: User = Depends(require_perm("announce")), db: Session = Depends(get_db)):
    allowed = {b.id: b for b in scope.booths(db, user)}
    if audience == "selected":
        targets = [allowed[i] for i in dict.fromkeys(booth_ids) if i in allowed]
    else:
        targets = list(allowed.values())
    if not targets or not title.strip() or not body.strip():
        flash(request, "Add a title, a message and at least one booth", "err")
        return redirect("/announcements")
    ann = Announcement(title=title.strip()[:200], body=body.strip(), created_by_id=user.id,
                       priority=Priority(priority) if priority in Priority.__members__ else Priority.normal,
                       require_ack=require_ack == "yes", contacts_only=audience == "contacts", booths=targets)
    db.add(ann)
    audit.log(db, user, f"Announcement “{ann.title}” published to {len(targets)} booth(s)", kind="message")
    db.commit()
    flash(request, "Announcement published")
    return redirect("/announcements")


@router.post("/announcements/{ann_id}/remind")
def announcement_remind(request: Request, ann_id: int, user: User = Depends(require_perm("announce")),
                        db: Session = Depends(get_db)):
    ann = db.scalar(visible(user).where(Announcement.id == ann_id))
    if not ann:
        raise HTTPException(404)
    acked = select(Acknowledgement.user_id).where(Acknowledgement.announcement_id == ann.id)
    pending = list(db.scalars(recipients_query(ann).where(User.id.not_in(acked))))
    for person in pending:
        messaging.send_direct(db, user, person, f"Reminder: please read and acknowledge “{ann.title}”.")
    audit.log(db, user, f"Reminder for “{ann.title}” sent to {len(pending)} people", kind="message")
    db.commit()
    flash(request, f"Reminder sent to {len(pending)} people who have not acknowledged")
    return redirect("/announcements")
