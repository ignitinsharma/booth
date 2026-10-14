from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import User
from ..security import staff_required
from ..services import dashboard as dashboard_service
from ..services import search as search_service
from ..web import render

router = APIRouter()


@router.get("/dashboard")
def dashboard(request: Request, user: User = Depends(staff_required), db: Session = Depends(get_db)):
    return render(request, "leader/dashboard.html", dashboard_service.summary(db, user))


@router.get("/search")
def search(request: Request, q: str = "", user: User = Depends(staff_required), db: Session = Depends(get_db)):
    return render(request, "leader/search.html", search_service.run(db, user, q))
