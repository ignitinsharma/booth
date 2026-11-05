"""Issue workflow steps."""
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..constants import AUDIT_ISSUE
from ..models import Issue, IssueStatus, User
from ..timeutil import utcnow
from . import audit, message_policy, messaging, scope


def get(db: Session, user: User, issue_id: int) -> Issue:
    issue = db.scalar(select(Issue).where(Issue.id == issue_id, Issue.booth_id.in_(scope.booth_ids(user))))
    if not issue:
        raise HTTPException(404, "Issue not found")
    return issue


def acknowledge(db: Session, issue: Issue, actor: User) -> bool:
    """Open -> acknowledged. Returns False if the issue was not open. The caller commits."""
    if issue.status != IssueStatus.open:
        return False
    issue.status = IssueStatus.ack
    issue.acknowledged_at = utcnow()
    audit.log(db, actor, f"Issue #{issue.id} acknowledged", booth=issue.booth, kind=AUDIT_ISSUE)
    return True


class IssueError(ValueError):
    pass


def close(db: Session, issue: Issue, actor: User, status: IssueStatus, note: str) -> None:
    """Resolve or dismiss with a required note; the note also goes to the reporter. The caller commits."""
    note = note.strip()
    if not note:
        raise IssueError("A note is required to close an issue")
    issue.status = status
    issue.resolution_note = note
    issue.resolved_by_id = actor.id
    issue.resolved_at = utcnow()
    verb = "resolved" if status == IssueStatus.resolved else "dismissed"
    audit.log(db, actor, f"Issue #{issue.id} {verb}: {note[:200]}", booth=issue.booth, kind=AUDIT_ISSUE)
    if issue.reported_by and message_policy.can_message(actor, issue.reported_by):
        messaging.send_direct(db, actor, issue.reported_by, f"Issue #{issue.id} has been {verb}: {note}")


def reopen(db: Session, issue: Issue, actor: User, target: IssueStatus = IssueStatus.ack) -> bool:
    if issue.is_open:
        return False
    issue.status = target
    if target == IssueStatus.open:
        issue.acknowledged_at = None
    issue.resolved_at = None
    audit.log(db, actor, f"Issue #{issue.id} reopened", booth=issue.booth, kind=AUDIT_ISSUE)
    return True


def ask(db: Session, issue: Issue, actor: User, question: str) -> int:
    """Message the reporter for more information. Returns the conversation (thread) id. The caller commits."""
    if not issue.reported_by:
        raise IssueError("The reporter's account no longer exists")
    body = f"About issue #{issue.id} at Booth {issue.booth.number}: " + (
        question.strip() or "could you share more information, ideally with a photo?")
    thread = messaging.direct_thread(db, actor, issue.reported_by)
    messaging.post(db, thread, actor, body)
    audit.log(db, actor, f"Asked {issue.reported_by.name} for more information on issue #{issue.id}",
              booth=issue.booth, kind=AUDIT_ISSUE)
    return thread.id
