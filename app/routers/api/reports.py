"""JSON API reports routes."""
from fastapi import APIRouter, Depends, HTTPException, Query
from ...constants import BOOTH_PAGE_SIZE
from sqlalchemy.orm import Session
from ...db import get_db
from ...models import User
from ...security import can, require_perm
from ...services import reports as report_service
from ...services import scope
from ...timeutil import ago, long_date
from .schemas import (ReportBoothOut, ReportBoothPageOut, ReportOut, ReportOverviewOut,
                      ReportPersonOut, ReportPersonPageOut, ReportSummaryOut)


router = APIRouter()


@router.get("/reports", response_model=ReportOut)
def reports(range: str = "7d", user: User = Depends(require_perm("view_reports")), db: Session = Depends(get_db)):
    rng = report_service.clean_range(range)
    r = report_service.report(db, user, rng)
    visible = set(db.scalars(scope.booth_ids(user)))
    return ReportOut(
        range=rng, label=report_service.RANGES[rng][0],
        date=long_date(), summary=ReportSummaryOut(**r["summary"]),
        booths=[ReportBoothOut(id=s.booth.id, number=s.booth.number, village=s.booth.village, people=len(s.people),
                               done=done, overdue=s.overdue, open_issues=s.open_issues, updates=updates,
                               score=s.score, status=s.status) for s, done, _raised, updates in r["brows"]],
        people=[ReportPersonOut(id=p.id, name=p.name, booths=scope.person_booth_numbers(p, visible), done=done, overdue=overdue,
                                issues=issues, updates=updates, last_seen=ago(p.last_seen_at))
                for p, done, overdue, issues, updates in r["prows"]])


@router.get("/reports/overview", response_model=ReportOverviewOut)
def reports_overview(range: str = "7d", user: User = Depends(require_perm("view_reports")),
                     db: Session = Depends(get_db)):
    rng = report_service.clean_range(range)
    return ReportOverviewOut(range=rng, label=report_service.RANGES[rng][0], date=long_date(),
                             summary=ReportSummaryOut(**report_service.overview(db, user, rng)))


@router.get("/reports/booths/page", response_model=ReportBoothPageOut)
def reports_booths_page(range: str = "7d", after: str | None = None,
                        limit: int = Query(BOOTH_PAGE_SIZE, ge=1, le=BOOTH_PAGE_SIZE),
                        user: User = Depends(require_perm("view_reports")), db: Session = Depends(get_db)):
    cursor = None
    if after is not None:
        try:
            cursor = tuple(int(part) for part in after.split(":"))
            if len(cursor) != 2:
                raise ValueError
        except ValueError:
            raise HTTPException(400, "Invalid report cursor") from None
    rows, next_cursor = report_service.booth_page(db, user, report_service.clean_range(range), cursor, limit)
    return ReportBoothPageOut(
        items=[ReportBoothOut(id=s.booth.id, number=s.booth.number, village=s.booth.village,
                              people=len(s.people), done=done, overdue=s.overdue, open_issues=s.open_issues,
                              updates=updates, score=s.score, status=s.status) for s, done, updates in rows],
        next_cursor=next_cursor)


@router.get("/reports/people/page", response_model=ReportPersonPageOut)
def reports_people_page(range: str = "7d", after: str | None = None,
                        user: User = Depends(require_perm("view_reports")), db: Session = Depends(get_db)):
    cursor = None
    if after is not None:
        try:
            name, person_id = after.rsplit(":", 1)
            cursor = (name, int(person_id))
        except ValueError:
            raise HTTPException(400, "Invalid report cursor") from None
    rows, next_cursor = report_service.person_page(db, user, report_service.clean_range(range), cursor)
    visible = set(db.scalars(scope.booth_ids(user)))
    return ReportPersonPageOut(
        items=[ReportPersonOut(id=p.id, name=p.name, booths=scope.person_booth_numbers(p, visible), done=done, overdue=overdue,
                               issues=issues, updates=updates, last_seen=ago(p.last_seen_at))
               for p, done, overdue, issues, updates in rows], next_cursor=next_cursor)


@router.get("/reports/booths.csv")
def reports_booths_csv(range: str = "7d", user: User = Depends(require_perm("export_data")),
                       db: Session = Depends(get_db)):
    if not can(user, "view_reports"):
        raise HTTPException(403, "Permission denied")
    return report_service.booths_csv(db, user, range)


@router.get("/reports/people.csv")
def reports_people_csv(range: str = "7d", user: User = Depends(require_perm("export_data")),
                       db: Session = Depends(get_db)):
    if not can(user, "view_reports"):
        raise HTTPException(403, "Permission denied")
    return report_service.people_csv(db, user, range)
