"""Scoped, slim operations-board API."""
from typing import Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ...db import get_db
from ...models import User
from ...security import staff_required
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
    priority: str
    status: str


class TaskPageOut(BaseModel):
    items: list[BoardTaskOut]
    next_cursor: str | None
    counts: dict[str, int] | None = None


@router.get("/tasks", response_model=TaskPageOut, response_model_exclude_none=True)
def board_tasks(column: Literal["overdue", "todo", "done"], cursor: str | None = None,
                limit: int = Query(15, ge=1, le=30), user: User = Depends(staff_required),
                db: Session = Depends(get_db)):
    return dashboard_board.task_page(db, user, column, cursor, limit)
