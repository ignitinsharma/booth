from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import User
from ..security import require_perm
from ..services import audit
from ..services import reports as report_service
from ..services.reports import csv_response
from ..timeutil import local_today, to_local
from ..web import Page, render

router = APIRouter()


@router.get("/reports")
def reports(request: Request, range: str = "7d", user: User = Depends(require_perm("view_reports")),
            db: Session = Depends(get_db)):
    rng = report_service.clean_range(range)
    return render(request, "leader/reports.html", {"rng": rng, "ranges": report_service.RANGES,
                                                   **report_service.report(db, user, rng)})


@router.get("/reports/booths.csv")
def booths_csv(range: str = "7d", user: User = Depends(require_perm("export_data")), db: Session = Depends(get_db)):
    return report_service.booths_csv(db, user, range)


@router.get("/reports/people.csv")
def people_csv(range: str = "7d", user: User = Depends(require_perm("export_data")), db: Session = Depends(get_db)):
    return report_service.people_csv(db, user, range)


@router.get("/audit")
def audit_page(request: Request, page: int = 1, user: User = Depends(require_perm("view_audit")),
               db: Session = Depends(get_db)):
    return render(request, "leader/audit.html", {"page": Page(db, audit.visible(user), page, 100)})


@router.get("/audit.csv")
def audit_csv(user: User = Depends(require_perm("export_data")), db: Session = Depends(get_db)):
    entries = db.scalars(audit.visible(user).limit(20000))
    rows = [(to_local(e.created_at).strftime("%Y-%m-%d %H:%M"), e.actor.name if e.actor else "system",
             e.action, f"Booth {e.booth.number}" if e.booth else "") for e in entries]
    return csv_response(f"audit-{local_today()}.csv", ["When", "Who", "What", "Where"], rows)
