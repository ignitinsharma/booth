"""Announcements targeted at booths, separate from chat and optionally acknowledged."""
from fastapi import HTTPException
from sqlalchemy import Select, and_, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..constants import AUDIT_MESSAGE
from ..models import (Acknowledgement, Announcement, AnnouncementRead, Assignment, Booth, Priority, Role, User,
                      announcement_booths, leader_constituencies)
from ..timeutil import utcnow
from . import audit, messaging, scope

AUDIENCES = ("everyone", "selected", "contacts")


class AnnouncementError(ValueError):
    pass


def recipients_query(ann: Announcement, booth_ids: Select | None = None) -> Select:
    """Active field people assigned to any of the announcement's booths (contacts only if set)."""
    q = (select(User).join(Assignment, Assignment.user_id == User.id)
         .join(announcement_booths, announcement_booths.c.booth_id == Assignment.booth_id)
         .where(announcement_booths.c.announcement_id == ann.id, User.role == Role.field, User.is_active.is_(True)))
    if ann.contacts_only:
        q = q.where(Assignment.is_contact.is_(True))
    if booth_ids is not None:
        q = q.where(Assignment.booth_id.in_(booth_ids))
    return q.distinct()


def visible(user: User):
    """Announcements touching the caller's current booths, with contact-only field visibility."""
    if user.role == Role.field:
        eligible = (select(announcement_booths.c.announcement_id)
                    .join(Assignment, Assignment.booth_id == announcement_booths.c.booth_id)
                    .where(Assignment.user_id == user.id,
                           announcement_booths.c.booth_id.in_(scope.booth_ids(user)),
                           or_(Announcement.contacts_only.is_(False), Assignment.is_contact.is_(True),
                               Announcement.created_by_id == user.id)))
        return select(Announcement).where(Announcement.id.in_(eligible))
    in_scope = select(announcement_booths.c.announcement_id).where(
        announcement_booths.c.booth_id.in_(scope.booth_ids(user)))
    return select(Announcement).where(Announcement.id.in_(in_scope))


def _unread_ids(user: User):
    return select(AnnouncementRead.announcement_id).where(
        AnnouncementRead.user_id == user.id, AnnouncementRead.read_at.is_(None))


def unread_count_query(user: User) -> Select:
    visible_ids = visible(user).with_only_columns(Announcement.id)
    return select(func.count()).select_from(AnnouncementRead).where(
        AnnouncementRead.user_id == user.id, AnnouncementRead.read_at.is_(None),
        AnnouncementRead.announcement_id.in_(visible_ids))


def unread_count(db: Session, user: User) -> int:
    return db.scalar(unread_count_query(user)) or 0


def page(db: Session, user: User, *, status: str | None = None, before: int | None = None,
         limit: int = 20) -> list[Announcement]:
    """Newest visible announcements in one read-state group, using an id cursor."""
    q = visible(user)
    if status == "new":
        q = q.where(Announcement.id.in_(_unread_ids(user)))
    elif status == "read":
        q = q.where(Announcement.id.not_in(_unread_ids(user)))
    if before is not None:
        q = q.where(Announcement.id < before)
    return list(db.scalars(q.order_by(Announcement.id.desc()).limit(limit)
                           .options(selectinload(Announcement.booths), selectinload(Announcement.created_by))))


def unread_on_page(db: Session, user: User, announcements: list[Announcement]) -> set[int]:
    ids = [a.id for a in announcements]
    if not ids:
        return set()
    return set(db.scalars(_unread_ids(user).where(AnnouncementRead.announcement_id.in_(ids))))


def acknowledgements_on_page(db: Session, user: User, announcements: list[Announcement]) -> set[int]:
    ids = [a.id for a in announcements]
    if not ids:
        return set()
    return set(db.scalars(select(Acknowledgement.announcement_id).where(
        Acknowledgement.user_id == user.id, Acknowledgement.announcement_id.in_(ids))))


def listing(db: Session, user: User, *, status: str | None = None, before: int | None = None,
            limit: int = 20) -> list[tuple[Announcement, int, int]]:
    """Visible staff announcements with (acknowledged, total field recipients)."""
    anns = page(db, user, status=status, before=before, limit=limit)
    if not anns:
        return []
    ids = [a.id for a in anns]
    recipients = (select(announcement_booths.c.announcement_id.label("announcement_id"),
                         User.id.label("user_id"))
                  .join(Assignment, Assignment.booth_id == announcement_booths.c.booth_id)
                  .join(User, User.id == Assignment.user_id)
                  .join(Announcement, Announcement.id == announcement_booths.c.announcement_id)
                  .where(announcement_booths.c.announcement_id.in_(ids), User.role == Role.field,
                         User.is_active.is_(True), Assignment.booth_id.in_(scope.booth_ids(user)),
                         or_(Announcement.contacts_only.is_(False), Assignment.is_contact.is_(True)))
                  .distinct().subquery())
    counts = {ann_id: (int(total), int(acked)) for ann_id, total, acked in db.execute(
        select(recipients.c.announcement_id, func.count(), func.count(Acknowledgement.user_id))
        .outerjoin(Acknowledgement, and_(Acknowledgement.announcement_id == recipients.c.announcement_id,
                                         Acknowledgement.user_id == recipients.c.user_id))
        .group_by(recipients.c.announcement_id))}
    return [(a, counts.get(a.id, (0, 0))[1], counts.get(a.id, (0, 0))[0]) for a in anns]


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
    db.flush()
    # Snapshot current recipients. New assignments can see old posts as read history,
    # and posts from before this table existed have no unread rows.
    field_ids = set(db.scalars(recipients_query(ann).with_only_columns(User.id)))
    field_ids.discard(user.id)  # Publishing does not create a new/unread item for its author.
    target_ids = [b.id for b in targets]
    leader_ids = (select(leader_constituencies.c.user_id)
                  .join(Booth, Booth.constituency_id == leader_constituencies.c.constituency_id)
                  .where(Booth.id.in_(target_ids)))
    staff_ids = set(db.scalars(select(User.id).where(
        User.organisation_id == user.organisation_id, User.is_active.is_(True), User.id != user.id,
        or_(User.role == Role.admin, (User.role == Role.leader) & User.id.in_(leader_ids)))))
    db.add_all(AnnouncementRead(announcement_id=ann.id, user_id=recipient_id)
               for recipient_id in field_ids | staff_ids)
    audit.log(db, user, f"Announcement “{ann.title}” published to {len(targets)} booth(s)", kind=AUDIT_MESSAGE)
    return ann


def get(db: Session, user: User, ann_id: int) -> Announcement | None:
    return db.scalar(visible(user).where(Announcement.id == ann_id))


def mark_read(db: Session, user: User, ann_id: int) -> bool:
    """Idempotently clear a personal new badge and acknowledge required field posts."""
    ann = get(db, user, ann_id)
    if not ann:
        return False
    receipt = db.get(AnnouncementRead, (ann_id, user.id))
    if receipt and receipt.read_at is None:
        receipt.read_at = utcnow()
    if user.role == Role.field and ann.require_ack and not db.get(Acknowledgement, (ann_id, user.id)):
        db.add(Acknowledgement(announcement_id=ann_id, user_id=user.id))
    return True


def remind(db: Session, user: User, ann: Announcement) -> int:
    """Message unacknowledged recipients in the caller's booth scope. The caller commits."""
    acked = select(Acknowledgement.user_id).where(Acknowledgement.announcement_id == ann.id)
    pending = list(db.scalars(recipients_query(ann, scope.booth_ids(user)).where(User.id.not_in(acked))))
    for person in pending:
        messaging.send_direct(db, user, person, f"Reminder: please read and acknowledge “{ann.title}”.")
    audit.log(db, user, f"Reminder for “{ann.title}” sent to {len(pending)} people", kind=AUDIT_MESSAGE)
    return len(pending)
