from fastapi import APIRouter, Depends, Form, Request
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Role, User
from ..security import get_current_user, login_required, logout_user
from ..services.auth import attempt_login, change_password, normalise_phone
from ..web import flash, redirect, render

router = APIRouter()


def home_for(user: User) -> str:
    return "/m" if user.role == Role.field else "/dashboard"


def _safe_next(url: str | None) -> str | None:
    return url if url and url.startswith("/") and not url.startswith("//") else None


@router.get("/")
def index(user: User | None = Depends(get_current_user)):
    return redirect(home_for(user) if user else "/login")


@router.get("/login")
def login_page(request: Request, next: str = "", user: User | None = Depends(get_current_user)):
    if user:
        return redirect(_safe_next(next) or home_for(user))
    return render(request, "auth/login.html", {"next": next})


@router.post("/login")
def login(request: Request, phone: str = Form(...), password: str = Form(...), next: str = Form(""),
          db: Session = Depends(get_db)):
    user, error, status = attempt_login(request, db, phone, password)
    if not user:
        return render(request, "auth/login.html",
                      {"next": next, "error": error, "phone": normalise_phone(phone)}, status)
    return redirect(_safe_next(next) or home_for(user))


@router.post("/logout")
def logout(request: Request):
    logout_user(request)
    return redirect("/login")


@router.get("/account/password")
def password_page(request: Request, user: User = Depends(login_required)):
    return render(request, "auth/password.html")


@router.post("/account/password")
def change_password_form(request: Request, current: str = Form(...), new: str = Form(...), confirm: str = Form(...),
                         user: User = Depends(login_required), db: Session = Depends(get_db)):
    error = change_password(request, db, user, current, new, confirm)
    if error:
        return render(request, "auth/password.html", {"error": error}, 400)
    flash(request, "Password changed")
    return redirect(home_for(user))
