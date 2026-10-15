"""Issue workflow steps. Shared by the Jinja /issues pages and the JSON API so both follow the same rules."""
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Issue, IssueStatus, User
from ..timeutil import utcnow
from . import audit, scope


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
    audit.log(db, actor, f"Issue #{issue.id} acknowledged", booth=issue.booth, kind="issue")
    return True
