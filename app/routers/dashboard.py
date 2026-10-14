from fastapi import APIRouter, Depends, Request
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import AuditLog, Booth, Issue, IssueStatus, Priority, User
from ..security import staff_required
from ..services import audit, scope, stats
from ..timeutil import day_start_utc, local_today, timedelta, utcnow
from ..web import render

router = APIRouter()


@router.get("/dashboard")
def dashboard(request: Request, user: User = Depends(staff_required), db: Session = Depends(get_db)):
    booths = scope.booths(db, user)
    st = stats.compute(db, booths)
    counts = {"good": 0, "attention": 0, "critical": 0}
    for s in st.values():
        counts[s.status] += 1
    uncovered = sum(1 for s in st.values() if not s.covered)
    attention = sorted((s for s in st.values() if s.status != "good"), key=lambda s: s.score)[:6]

    ids = scope.booth_ids(user)
    open_states = (IssueStatus.open, IssueStatus.ack)
    issue_q = select(func.count()).select_from(Issue).where(Issue.booth_id.in_(ids))
    issues = {
        "urgent": db.scalar(issue_q.where(Issue.status.in_(open_states), Issue.priority == Priority.urgent)),
        "open": db.scalar(issue_q.where(Issue.status.in_(open_states))),
        "resolved": db.scalar(issue_q.where(Issue.status == IssueStatus.resolved,
                                            Issue.resolved_at >= utcnow() - timedelta(days=7))),
    }
    people = db.scalar(select(func.count()).select_from(scope.people_query(user).subquery()))
    today_start = day_start_utc(local_today())
    activities_today = db.scalar(select(func.count()).select_from(
        audit.visible(user).where(AuditLog.created_at >= today_start).subquery()))
    feed = list(db.scalars(audit.visible(user).limit(12)))
    return render(request, "leader/dashboard.html", {
        "booth_count": len(booths), "people_count": people, "activities_today": activities_today,
        "counts": counts, "uncovered": uncovered, "attention": attention, "issues": issues, "feed": feed,
    })


@router.get("/search")
def search(request: Request, q: str = "", user: User = Depends(staff_required), db: Session = Depends(get_db)):
    q = q.strip()
    booths, people, issues = [], [], []
    if q:
        like = f"%{q}%"
        ids = scope.booth_ids(user)
        cond = [Booth.village.ilike(like)]
        if q.isdigit():
            cond.append(Booth.number == int(q))
        booths = list(db.scalars(select(Booth).where(Booth.id.in_(ids), or_(*cond)).order_by(Booth.number).limit(20)))
        people = list(db.scalars(scope.people_query(user).where(or_(User.name.ilike(like), User.phone.ilike(like)))
                                 .order_by(User.name).limit(20)))
        issue_cond = [Issue.text.ilike(like)]
        if q.lstrip("#").isdigit():
            issue_cond.append(Issue.id == int(q.lstrip("#")))
        issues = list(db.scalars(select(Issue).where(Issue.booth_id.in_(ids), or_(*issue_cond))
                                 .order_by(Issue.created_at.desc()).limit(20)))
    return render(request, "leader/search.html", {"q": q, "booths": booths, "people": people, "issues": issues})
