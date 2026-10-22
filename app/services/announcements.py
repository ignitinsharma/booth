"""Announcements targeted at booths, separate from chat and optionally acknowledged."""
from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..constants import AUDIT_MESSAGE
from ..models import Acknowledgement, Announcement, Assignment, Priority, Role, User, announcement_booths
from . import audit, messaging, scope

AUDIENCES = ("everyone", "selected", "contacts")


class AnnouncementError(ValueError):
    pass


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


def listing(db: Session, user: User) -> list[tuple[Announcement, int, int]]:
    """Latest 50 visible announcements with (acknowledged, total recipients)."""
    anns = list(db.scalars(visible(user).order_by(Announcement.created_at.desc()).limit(50)
                           .options(selectinload(Announcement.booths), selectinload(Announcement.created_by))))
    rows = []
    for a in anns:
        recipient_ids = select(recipients_query(a).subquery().c.id)
        total = db.scalar(select(func.count()).select_from(recipients_query(a).subquery())) or 0
        acked = db.scalar(select(func.count()).select_from(Acknowledgement).where(
            Acknowledgement.announcement_id == a.id, Acknowledgement.user_id.in_(recipient_ids))) or 0
        rows.append((a, acked, total))
    return rows


def publish(db: Session, user: User, *, title: str, body: str, audience: str, booth_ids: list[int], priority: str,
            require_ack: bool) -> Announcement:
    """Raises AnnouncementError with a user-facing message. The caller commits."""
    allowed = {b.id: b for b in scope.booths(db, user)}
    if audience == "selected":
        if any(i not in allowed for i in booth_ids):
            raise HTTPException(404, "Booth not found")
        targets = [allowed[i] for i in dict.fromkeys(booth_ids)]
    else:
        targets = list(allowed.values())
    if not targets or not title.strip() or not body.strip():
        raise AnnouncementError("Add a title, a message and at least one booth")
    ann = Announcement(title=title.strip()[:200], body=body.strip(), created_by_id=user.id,
                       priority=Priority(priority) if priority in Priority.__members__ else Priority.normal,
                       require_ack=require_ack, contacts_only=audience == "contacts", booths=targets)
    db.add(ann)
    audit.log(db, user, f"Announcement “{ann.title}” published to {len(targets)} booth(s)", kind=AUDIT_MESSAGE)
    return ann


def get(db: Session, user: User, ann_id: int) -> Announcement | None:
    return db.scalar(visible(user).where(Announcement.id == ann_id))


def remind(db: Session, user: User, ann: Announcement) -> int:
    """Message everyone who has not acknowledged. Returns how many were reminded. The caller commits."""
    acked = select(Acknowledgement.user_id).where(Acknowledgement.announcement_id == ann.id)
    pending = list(db.scalars(recipients_query(ann).where(User.id.not_in(acked))))
    for person in pending:
        messaging.send_direct(db, user, person, f"Reminder: please read and acknowledge “{ann.title}”.")
    audit.log(db, user, f"Reminder for “{ann.title}” sent to {len(pending)} people", kind=AUDIT_MESSAGE)
    return len(pending)
