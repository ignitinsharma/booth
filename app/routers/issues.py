"""Issue workflow: reported → acknowledged → (task) → resolved / dismissed. Every step is audited."""
from fastapi import APIRouter, Depends, Form, Request
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..models import Issue, IssueStatus, Priority, User
from ..security import require_perm, staff_required
from ..services import scope
from ..services import issues as issue_service
from ..timeutil import timedelta, utcnow
from ..web import Page, flash, redirect, render

router = APIRouter()

FILTERS = ["active", "open", "ack", "resolved", "dismissed", "all"]


get_issue = issue_service.get


@router.get("/issues")
def issue_list(request: Request, status: str = "active", page: int = 1,
               user: User = Depends(staff_required), db: Session = Depends(get_db)):
    status = status if status in FILTERS else "active"
    base = select(Issue).where(Issue.booth_id.in_(scope.booth_ids(user)))
    active = (IssueStatus.open, IssueStatus.ack)

    def count(q):
        return db.scalar(select(func.count()).select_from(q.subquery())) or 0

    counts = {
        "urgent": count(base.where(Issue.status.in_(active), Issue.priority == Priority.urgent)),
        "open": count(base.where(Issue.status.in_(active))),
        "resolved": count(base.where(Issue.status == IssueStatus.resolved,
                                     Issue.resolved_at >= utcnow() - timedelta(days=7))),
    }
    q = base
    if status == "active":
        q = q.where(Issue.status.in_(active))
    elif status != "all":
        q = q.where(Issue.status == IssueStatus(status))
    urgency = {Priority.urgent: 0, Priority.high: 1, Priority.normal: 2}
    q = q.order_by(case(urgency, value=Issue.priority), Issue.created_at.desc()).options(
        selectinload(Issue.booth), selectinload(Issue.reported_by))
    return render(request, "leader/issues.html",
                  {"page": Page(db, q, page, 30), "status": status, "counts": counts, "filters": FILTERS})


@router.get("/issues/{issue_id}")
def issue_detail(request: Request, issue_id: int, user: User = Depends(staff_required),
                 db: Session = Depends(get_db)):
    return render(request, "leader/issue.html", {"issue": get_issue(db, user, issue_id)})


@router.post("/issues/{issue_id}/ack")
def issue_ack(request: Request, issue_id: int, user: User = Depends(require_perm("resolve_issue")),
              db: Session = Depends(get_db)):
    issue = get_issue(db, user, issue_id)
    if issue_service.acknowledge(db, issue, user):
        db.commit()
        flash(request, f"Issue #{issue.id} acknowledged")
    return redirect(request.headers.get("referer") or "/issues")


def _close(request: Request, db: Session, user: User, issue: Issue, status: IssueStatus, note: str):
    try:
        issue_service.close(db, issue, user, status, note)
    except issue_service.IssueError as e:
        flash(request, str(e), "err")
        return redirect(f"/issues/{issue.id}")
    db.commit()
    flash(request, f"Issue #{issue.id} {'resolved' if status == IssueStatus.resolved else 'dismissed'}")
    return redirect(f"/issues/{issue.id}")


@router.post("/issues/{issue_id}/resolve")
def issue_resolve(request: Request, issue_id: int, note: str = Form(""),
                  user: User = Depends(require_perm("resolve_issue")), db: Session = Depends(get_db)):
    return _close(request, db, user, get_issue(db, user, issue_id), IssueStatus.resolved, note)


@router.post("/issues/{issue_id}/dismiss")
def issue_dismiss(request: Request, issue_id: int, note: str = Form(""),
                  user: User = Depends(require_perm("resolve_issue")), db: Session = Depends(get_db)):
    return _close(request, db, user, get_issue(db, user, issue_id), IssueStatus.dismissed, note)


@router.post("/issues/{issue_id}/reopen")
def issue_reopen(request: Request, issue_id: int, user: User = Depends(require_perm("resolve_issue")),
                 db: Session = Depends(get_db)):
    issue = get_issue(db, user, issue_id)
    if issue_service.reopen(db, issue, user):
        db.commit()
        flash(request, f"Issue #{issue.id} reopened")
    return redirect(f"/issues/{issue.id}")


@router.post("/issues/{issue_id}/ask")
def issue_ask(request: Request, issue_id: int, question: str = Form(""),
              user: User = Depends(require_perm("resolve_issue")), db: Session = Depends(get_db)):
    issue = get_issue(db, user, issue_id)
    try:
        thread_id = issue_service.ask(db, issue, user, question)
    except issue_service.IssueError as e:
        flash(request, str(e), "err")
        return redirect(f"/issues/{issue.id}")
    db.commit()
    flash(request, f"Asked {issue.reported_by.first_name} for more information")
    return redirect(f"/messages?thread={thread_id}")
