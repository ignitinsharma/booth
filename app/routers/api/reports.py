"""JSON API reports routes."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ...db import get_db
from ...models import User
from ...security import require_perm
from ...services import reports as report_service
from ...timeutil import ago, long_date
from .schemas import ReportBoothOut, ReportOut, ReportPersonOut, ReportSummaryOut


router = APIRouter()


@router.get("/reports", response_model=ReportOut)
def reports(range: str = "7d", user: User = Depends(require_perm("view_reports")), db: Session = Depends(get_db)):
    rng = report_service.clean_range(range)
    r = report_service.report(db, user, rng)
    return ReportOut(
        range=rng, label=report_service.RANGES[rng][0],
        date=long_date(), summary=ReportSummaryOut(**r["summary"]),
        booths=[ReportBoothOut(id=s.booth.id, number=s.booth.number, village=s.booth.village, people=len(s.people),
                               done=done, overdue=s.overdue, open_issues=s.open_issues, updates=updates,
                               score=s.score, status=s.status) for s, done, _raised, updates in r["brows"]],
        people=[ReportPersonOut(id=p.id, name=p.name, booths=p.booth_numbers, done=done, overdue=overdue,
                                issues=issues, updates=updates, last_seen=ago(p.last_seen_at))
                for p, done, overdue, issues, updates in r["prows"]])


@router.get("/reports/booths.csv")
def reports_booths_csv(range: str = "7d", user: User = Depends(require_perm("export_data")),
                       db: Session = Depends(get_db)):
    return report_service.booths_csv(db, user, range)


@router.get("/reports/people.csv")
def reports_people_csv(range: str = "7d", user: User = Depends(require_perm("export_data")),
                       db: Session = Depends(get_db)):
    return report_service.people_csv(db, user, range)
