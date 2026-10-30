"""Compare batched announcement counts with the previous per-row reads."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Acknowledgement, Announcement, Booth, User
from app.services import announcements, scope
from tests.conftest import FIELD, LEADER
from tests.test_stats_parity import statement_count


def legacy_listing(db: Session, user: User, *, status: str | None = None, before: int | None = None,
                   limit: int = 20) -> list[tuple[Announcement, int, int]]:
    rows = []
    for ann in announcements.page(db, user, status=status, before=before, limit=limit):
        recipients = announcements.recipients_query(ann, scope.booth_ids(user))
        recipient_ids = select(recipients.subquery().c.id)
        total = db.scalar(select(func.count()).select_from(recipients.subquery())) or 0
        acked = db.scalar(select(func.count()).select_from(Acknowledgement).where(
            Acknowledgement.announcement_id == ann.id, Acknowledgement.user_id.in_(recipient_ids))) or 0
        rows.append((ann, acked, total))
    return rows


def test_batched_announcement_counts_match_previous_listing(leader, admin, db, monkeypatch):
    leader_id = db.scalar(select(User.id).where(User.phone == LEADER))
    field_id = db.scalar(select(User.id).where(User.phone == FIELD))
    booths = list(db.scalars(select(Booth).where(Booth.number.in_((14, 15)))))
    selected = Announcement(title="Parity selected", body="Parity body", created_by_id=leader_id, booths=booths)
    contacts = Announcement(title="Parity contacts", body="Parity body", created_by_id=leader_id,
                            contacts_only=True, booths=booths)
    db.add_all((selected, contacts))
    db.flush()
    db.add(Acknowledgement(announcement_id=selected.id, user_id=field_id))
    db.commit()

    def fetch(client, path: str, use_legacy: bool):
        with monkeypatch.context() as patch:
            if use_legacy:
                patch.setattr(announcements, "listing", legacy_listing)
            with statement_count() as count:
                response = client.get(path)
        assert response.status_code == 200
        return response.json(), count[0]

    try:
        for client in (leader, admin):
            assert client.get("/api/v1/me").status_code == 200
            for path in ("/api/v1/announcements", "/api/v1/announcements?limit=1",
                         f"/api/v1/announcements?before={contacts.id}",
                         "/api/v1/announcements?status=new", "/api/v1/announcements?status=read"):
                old, old_count = fetch(client, path, True)
                new, new_count = fetch(client, path, False)
                assert new == old
                assert old_count - new_count == (2 * len(old) - 1 if old else 0), (path, old_count, new_count)
    finally:
        db.delete(contacts)
        db.delete(selected)
        db.commit()
