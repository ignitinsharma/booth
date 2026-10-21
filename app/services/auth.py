"""Login and password logic shared by the JSON API and the CLI."""
from fastapi import Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..constants import AUDIT_ADMIN
from ..models import User
from ..security import (clear_failed_logins, hash_password, login_blocked, login_user, record_failed_login,
                        verify_password)
from . import audit


def normalise_phone(phone: str) -> str:
    """Store phones as the last 10 digits, so '+91 98140 12345' and '9814012345' match."""
    digits = "".join(c for c in phone if c.isdigit())
    return digits[-10:] if len(digits) > 10 else digits


def normalise_email(email: str) -> str:
    """Store emails trimmed and lowercase; email accounts are matched case-insensitively."""
    return email.strip().lower()


def attempt_login(request: Request, db: Session, identifier: str, password: str) -> tuple[User | None, str, int]:
    """Check credentials (with throttling) and start the session. Returns (user, "", 200) or (None, error, status).

    `identifier` is an email or a phone number: email is tried first, then the phone fallback.
    """
    identifier = (identifier or "").strip()
    email, phone = normalise_email(identifier), normalise_phone(identifier)
    key = f"{request.client.host if request.client else '-'}:{email if '@' in email else phone}"
    if login_blocked(key):
        return None, "Too many attempts. Try again in 15 minutes.", 429
    user = db.scalar(select(User).where(User.email == email)) if "@" in email else None
    if not user and phone:
        user = db.scalar(select(User).where(User.phone == phone))
    if not user or not user.is_active or not verify_password(password, user.password_hash):
        record_failed_login(key)
        return None, "Email/phone or password is wrong.", 400
    clear_failed_logins(key)
    login_user(request, user)
    return user, "", 200


def change_password(request: Request, db: Session, user: User, current: str, new: str, confirm: str) -> str:
    """Change the user's own password and keep them signed in. Returns "" on success, else the error message."""
    if not verify_password(current, user.password_hash):
        return "Current password is wrong."
    if len(new) < 8:
        return "New password must be at least 8 characters."
    if new != confirm:
        return "The two new passwords do not match."
    user.password_hash = hash_password(new)
    audit.log(db, user, "Changed own password", kind=AUDIT_ADMIN)
    db.commit()
    login_user(request, user)  # refresh session fingerprint
    return ""
