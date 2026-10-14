from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..models import AuditLog, Issue, Task, User
from ..security import staff_required
from ..services import scope, stats
from ..web import render

router = APIRouter()

FILTERS = ["All", "Good", "Attention", "Critical", "Uncovered"]
TABS = ["overview", "people", "tasks", "issues", "activity"]


@router.get("/booths")
def booth_list(request: Request, filter: str = "All", q: str = "",
               user: User = Depends(staff_required), db: Session = Depends(get_db)):
    booths = scope.booths(db, user)
    st = stats.compute(db, booths)
    rows = list(st.values())
    if filter == "Uncovered":
        rows = [s for s in rows if not s.covered]
    elif filter in ("Good", "Attention", "Critical"):
        rows = [s for s in rows if s.status == filter.lower()]
    q = q.strip()
    if q:
        ql = q.lower()
        rows = [s for s in rows if ql == str(s.booth.number) or ql in s.booth.village.lower()
                or any(ql in p.name.lower() for p in s.people)]
    rows.sort(key=lambda s: s.booth.number)
    return render(request, "leader/booths.html",
                  {"rows": rows, "total": len(booths), "filter": filter, "filters": FILTERS, "q": q})


@router.get("/booths/{booth_id}")
def booth_detail(request: Request, booth_id: int, tab: str = "overview",
                 user: User = Depends(staff_required), db: Session = Depends(get_db)):
    booth = scope.get_booth(db, user, booth_id)
    s = stats.compute(db, [booth])[booth.id]
    tab = tab if tab in TABS else "overview"
    ctx = {"booth": booth, "s": s, "tab": tab, "tabs": TABS, "component_labels": stats.COMPONENT_LABELS}
    if tab == "tasks":
        ctx["tasks"] = list(db.scalars(select(Task).where(Task.booth_id == booth.id)
                                       .order_by(Task.status, Task.due_at).options(selectinload(Task.assignee))))
    elif tab == "issues":
        ctx["issues"] = list(db.scalars(select(Issue).where(Issue.booth_id == booth.id)
                                        .order_by(Issue.created_at.desc()).limit(50)))
    elif tab == "activity":
        ctx["feed"] = list(db.scalars(select(AuditLog).where(AuditLog.booth_id == booth.id)
                                      .order_by(AuditLog.created_at.desc()).limit(50)))
    return render(request, "leader/booth.html", ctx)
