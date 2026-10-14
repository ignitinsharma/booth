from fastapi import APIRouter, Depends, Request
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Booth, Issue, User
from ..security import staff_required
from ..services import dashboard as dashboard_service
from ..services import scope
from ..web import render

router = APIRouter()


@router.get("/dashboard")
def dashboard(request: Request, user: User = Depends(staff_required), db: Session = Depends(get_db)):
    return render(request, "leader/dashboard.html", dashboard_service.summary(db, user))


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
