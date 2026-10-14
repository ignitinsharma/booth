from fastapi import APIRouter, Depends, Form, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Role, User
from ..security import (clear_failed_logins, get_current_user, hash_password, login_blocked, login_required,
                        login_user, logout_user, record_failed_login, verify_password)
from ..services import audit
from ..web import flash, redirect, render

router = APIRouter()


def home_for(user: User) -> str:
    return "/m" if user.role == Role.field else "/dashboard"


def normalise_phone(phone: str) -> str:
    """Store phones as the last 10 digits, so '+91 98140 12345' and '9814012345' match."""
    digits = "".join(c for c in phone if c.isdigit())
    return digits[-10:] if len(digits) > 10 else digits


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


def attempt_login(request: Request, db: Session, phone: str, password: str) -> tuple[User | None, str, int]:
    """Check credentials (with throttling) and start the session. Returns (user, "", 200) or (None, error, status).
    Shared by the HTML form and the JSON API."""
    phone = normalise_phone(phone)
    key = f"{request.client.host if request.client else '-'}:{phone}"
    if login_blocked(key):
        return None, "Too many attempts. Try again in 15 minutes.", 429
    user = db.scalar(select(User).where(User.phone == phone))
    if not user or not user.is_active or not verify_password(password, user.password_hash):
        record_failed_login(key)
        return None, "Phone number or password is wrong.", 400
    clear_failed_logins(key)
    login_user(request, user)
    return user, "", 200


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


def change_password(request: Request, db: Session, user: User, current: str, new: str, confirm: str) -> str:
    """Change the user's own password and keep them signed in. Returns "" on success, else the error message.
    Shared by the HTML form and the JSON API."""
    if not verify_password(current, user.password_hash):
        return "Current password is wrong."
    if len(new) < 8:
        return "New password must be at least 8 characters."
    if new != confirm:
        return "The two new passwords do not match."
    user.password_hash = hash_password(new)
    audit.log(db, user, "Changed own password", kind="admin")
    db.commit()
    login_user(request, user)  # refresh session fingerprint
    return ""


@router.post("/account/password")
def change_password_form(request: Request, current: str = Form(...), new: str = Form(...), confirm: str = Form(...),
                         user: User = Depends(login_required), db: Session = Depends(get_db)):
    error = change_password(request, db, user, current, new, confirm)
    if error:
        return render(request, "auth/password.html", {"error": error}, 400)
    flash(request, "Password changed")
    return redirect(home_for(user))
