"""Field people visible to a leader. Used by the Jinja /people page and GET /api/v1/people."""
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..models import Assignment, Task, TaskStatus, User
from . import scope


def listing(db: Session, user: User, q: str = "") -> dict:
    query = scope.people_query(user).options(selectinload(User.assignments).selectinload(Assignment.booth))
    q = q.strip()
    if q:
        query = query.where(or_(User.name.ilike(f"%{q}%"), User.phone.ilike(f"%{q}%")))
    people = list(db.scalars(query.order_by(User.name)))
    ids = [p.id for p in people]
    task_counts = {uid: (int(done or 0), int(total)) for uid, done, total in db.execute(
        select(Task.assignee_id, func.sum(case((Task.status == TaskStatus.done, 1), else_=0)), func.count())
        .where(Task.assignee_id.in_(ids)).group_by(Task.assignee_id))}
    multi = sum(1 for p in people if len(p.assignments) > 1)
    return {"people": people, "task_counts": task_counts, "multi": multi, "q": q}
