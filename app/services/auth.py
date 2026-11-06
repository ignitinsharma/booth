"""Login and password logic shared by the JSON API and the CLI."""
import re

from fastapi import Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..constants import AUDIT_ADMIN
from ..db import run_with_connection_retry
from ..models import Constituency, Organisation, Role, User
from ..security import (clear_failed_logins, hash_password, login_blocked, login_user, record_failed_login,
                        verify_password)
from . import audit


def normalise_phone(phone: str) -> str:
    """Store phones as the last 10 digits, so '+91 98140 12345' and '9814012345' match."""
    digits = "".join(c for c in phone if c.isdigit())
    return digits[-10:] if len(digits) > 10 else digits


def mask_phone(phone: str | None) -> str | None:
    """Show up to the first three and last two digits: '9814012345' -> '981•••••45'."""
    if not phone:
        return phone
    prefix_length = min(3, (len(phone) - 1 + 1) // 2)
    suffix_length = min(2, (len(phone) - 1) // 2)
    masked_length = len(phone) - prefix_length - suffix_length
    suffix = phone[-suffix_length:] if suffix_length else ""
    return f"{phone[:prefix_length]}{'•' * masked_length}{suffix}"


def normalise_email(email: str) -> str:
    """Store emails trimmed and lowercase; email accounts are matched case-insensitively."""
    return email.strip().lower()


_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class RegisterError(ValueError):
    """A safe, user-facing signup error."""


class DuplicateEmail(RegisterError):
    pass


class DuplicatePhone(RegisterError):
    pass


def register_admin(db: Session, *, name: str, email: str, phone: str, password: str,
                   constituency: str) -> User:
    """Create a tenant organisation, its single constituency and its first admin. The caller commits."""
    name, constituency = name.strip(), constituency.strip()
    email, phone = normalise_email(email), normalise_phone(phone)
    if not name or not email or not phone or not password or not constituency:
        raise RegisterError("All fields are required.")
    if not _EMAIL_RE.fullmatch(email):
        raise RegisterError("Enter a valid email address.")
    if len(phone) != 10:
        raise RegisterError("Enter a 10-digit phone number.")
    if len(password) < 8:
        raise RegisterError("Password must be at least 8 characters.")
    if db.scalar(select(User).where(User.email == email)):
        raise DuplicateEmail("An account with this email already exists.")
    if db.scalar(select(User).where(User.phone == phone)):
        raise DuplicatePhone("An account with this phone number already exists.")

    org = Organisation(name=constituency, is_tenant=True)
    db.add(org)
    db.flush()
    db.add(Constituency(organisation_id=org.id, name=constituency))
    user = User(name=name[:120], email=email, phone=phone, password_hash=hash_password(password), role=Role.admin,
                organisation=org)
    db.add(user)
    db.flush()
    audit.log(db, user, f"Workspace {org.name} created", kind=AUDIT_ADMIN)
    audit.log(db, user, f"Account created for {user.name} (admin)", kind=AUDIT_ADMIN)
    return user


def attempt_login(request: Request, db: Session, identifier: str, password: str) -> tuple[User | None, str, int]:
    """Check credentials (with throttling) and start the session. Returns (user, "", 200) or (None, error, status).

    `identifier` is an email or a phone number: email is tried first, then the phone fallback.
    """
    identifier = (identifier or "").strip()
    email, phone = normalise_email(identifier), normalise_phone(identifier)
    key = f"{request.client.host if request.client else '-'}:{email if '@' in email else phone}"
    if login_blocked(key):
        return None, "Too many attempts. Try again in 15 minutes.", 429
    def find_user():
        user = db.scalar(select(User).where(User.email == email)) if "@" in email else None
        if not user and phone:
            user = db.scalar(select(User).where(User.phone == phone))
        return user

    user = run_with_connection_retry(db, find_user)
    if not user or not verify_password(password, user.password_hash):
        record_failed_login(key)
        return None, "Email/phone or password is wrong.", 400
    if not user.is_active:
        return None, "account_deactivated", 401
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


def reset_password(request: Request, db: Session, phone: str, new: str, confirm: str) -> tuple[str, int]:
    """Reset an active account by phone. Return a safe error and status, or ('', 200)."""
    phone = normalise_phone(phone)
    if len(phone) != 10:
        return "Enter a 10-digit phone number.", 400
    if len(new) < 8:
        return "New password must be at least 8 characters.", 400
    if new != confirm:
        return "The two new passwords do not match.", 400

    # Count every valid attempt, including unknown numbers and successful resets.
    key = f"reset:{request.client.host if request.client else '-'}:{phone}"
    if login_blocked(key):
        return "Too many attempts. Try again in 15 minutes.", 429
    record_failed_login(key)

    user = db.scalar(select(User).where(User.phone == phone, User.is_active.is_(True)))
    if user:
        user.password_hash = hash_password(new)
        audit.log(db, user, "Reset password with recovery phone", kind=AUDIT_ADMIN)
        db.commit()
    return "", 200
