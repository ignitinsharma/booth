"""Scoped, slim operations-board API."""
from typing import Literal

from fastapi import APIRouter, Depends, Query, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ...db import get_db
from ...models import User
from ...security import require_perm, staff_required
from ...services import dashboard_board

router = APIRouter(prefix="/dashboard/board")


class BoardAssigneeOut(BaseModel):
    id: int
    name: str


class BoardTaskOut(BaseModel):
    id: int
    title: str
    booth_number: int
    village: str
    assignee: BoardAssigneeOut | None
    due_label: str
    due_at: str | None
    is_overdue: bool
    priority: str
    status: str


class TaskPageOut(BaseModel):
    items: list[BoardTaskOut]
    next_cursor: str | None
    counts: dict[str, int] | None = None


class TaskColumnOut(BaseModel):
    items: list[BoardTaskOut]
    next_cursor: str | None


class TaskBoardOut(BaseModel):
    columns: dict[Literal["todo", "in_progress", "on_hold", "done"], TaskColumnOut]
    counts: dict[str, int]


class BoardIssueOut(BaseModel):
    id: int
    text: str
    booth_number: int
    village: str
    reporter: str | None
    ago: str
    priority: str
    status: str


class IssuePageOut(BaseModel):
    items: list[BoardIssueOut]
    next_cursor: str | None
    counts: dict[str, int] | None = None


class BoardAnnouncementOut(BaseModel):
    id: int
    title: str
    body_preview: str
    audience: str
    created_date: str
    read_count: int
    recipient_count: int
    read_pct: int


class AnnouncementPageOut(BaseModel):
    items: list[BoardAnnouncementOut]
    next_cursor: str | None


class BoardPersonOut(BaseModel):
    id: int
    name: str
    is_lead: bool
    booths: list[int]
    checkin_days: list[bool]
    checkin_dates: list[str]
    tasks_done: int
    tasks_total: int
    silent_days: int | None
    status: Literal["on_track", "silent"]


class PeoplePageOut(BaseModel):
    items: list[BoardPersonOut]
    next_cursor: str | None
    counts: dict[str, int] | None = None


@router.get("/tasks", response_model=TaskPageOut, response_model_exclude_unset=True)
def board_tasks(column: Literal["todo", "in_progress", "on_hold", "done"], cursor: str | None = None,
                limit: int = Query(15, ge=1, le=30), user: User = Depends(staff_required),
                db: Session = Depends(get_db)):
    return dashboard_board.task_page(db, user, column, cursor, limit)


@router.get("/tasks/all", response_model=TaskBoardOut)
def board_all_tasks(limit: int = Query(15, ge=1, le=30), user: User = Depends(staff_required),
                    db: Session = Depends(get_db)):
    return dashboard_board.task_board(db, user, limit)


@router.get("/issues", response_model=IssuePageOut, response_model_exclude_unset=True)
def board_issues(column: Literal["new", "acknowledged", "resolved"], cursor: str | None = None,
                 limit: int = Query(15, ge=1, le=30), user: User = Depends(staff_required),
                 db: Session = Depends(get_db)):
    return dashboard_board.issue_page(db, user, column, cursor, limit)


@router.get("/announcements", response_model=AnnouncementPageOut)
def board_announcements(cursor: int | None = Query(None, ge=1), limit: int = Query(15, ge=1, le=30),
                        user: User = Depends(staff_required), db: Session = Depends(get_db)):
    return dashboard_board.announcement_page(db, user, cursor, limit)


@router.get("/people", response_model=PeoplePageOut, response_model_exclude_unset=True)
def board_people(sort: Literal["attention"] = "attention", page: int = Query(1, ge=1),
                 limit: int = Query(20, ge=1, le=20), user: User = Depends(staff_required),
                 db: Session = Depends(get_db)):
    return dashboard_board.people_page(db, user, page, limit)


@router.post("/tasks/{task_id}/nudge", status_code=204)
def board_task_nudge(task_id: int, user: User = Depends(require_perm("create_task")),
                     db: Session = Depends(get_db)):
    dashboard_board.nudge_task(db, user, task_id)
    db.commit()
    return Response(status_code=204)
