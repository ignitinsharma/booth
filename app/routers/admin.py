from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Constituency, Role, User
from ..security import admin_required
from ..services import imports as import_service
from ..services import org as org_service
from ..services import people as people_service
from ..services import users as user_service
from ..web import flash, redirect, render

router = APIRouter(prefix="/admin")


@router.get("")
def org_page(request: Request, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    return render(request, "admin/org.html", org_service.overview(db))


@router.post("/org")
def org_rename(request: Request, name: str = Form(...), user: User = Depends(admin_required),
               db: Session = Depends(get_db)):
    try:
        org_service.rename(db, user, name)
    except org_service.OrgError as e:
        flash(request, str(e), "err")
        return redirect("/admin")
    db.commit()
    return redirect("/admin")


@router.post("/constituencies")
def add_constituency(request: Request, name: str = Form(...), user: User = Depends(admin_required),
                     db: Session = Depends(get_db)):
    try:
        c = org_service.add_constituency(db, user, name)
    except org_service.OrgError as e:
        flash(request, str(e), "err")
        return redirect("/admin")
    db.commit()
    flash(request, f"Constituency {c.name} added")
    return redirect("/admin")


# ── users ──────────────────────────────────────────────────────────────────

@router.get("/users")
def users_page(request: Request, role: str = "", user: User = Depends(admin_required), db: Session = Depends(get_db)):
    return render(request, "admin/users.html", {**user_service.listing(db, role), "role": role})


@router.post("/users")
def create_user(request: Request, name: str = Form(...), phone: str = Form(...), role: str = Form(...),
                constituency_ids: list[int] = Form(default=[]),
                user: User = Depends(admin_required), db: Session = Depends(get_db)):
    try:
        new, password = user_service.create(db, user, name=name, phone=phone, role=role,
                                            constituency_ids=constituency_ids)
    except user_service.UserError as e:
        flash(request, str(e), "err")
        return redirect("/admin/users")
    db.commit()
    flash(request, f"Account created. {new.name} logs in with phone {new.phone} and temporary password "
                   f"{password} — shown only once.", "info")
    return redirect("/admin/users")


@router.post("/users/{user_id}/constituencies")
def set_constituencies(request: Request, user_id: int, constituency_ids: list[int] = Form(default=[]),
                       user: User = Depends(admin_required), db: Session = Depends(get_db)):
    target = db.get(User, user_id)
    if not target or target.role != Role.leader:
        raise HTTPException(404)
    user_service.set_constituencies(db, user, target, constituency_ids)
    db.commit()
    flash(request, f"Updated constituencies for {target.name}")
    return redirect("/admin/users")


@router.post("/users/{user_id}/active")
def toggle_user(request: Request, user_id: int, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(404)
    try:
        user_service.toggle_active(db, user, target)
    except user_service.UserError as e:
        flash(request, str(e), "err")
        return redirect("/admin/users")
    db.commit()
    return redirect("/admin/users")


@router.post("/users/{user_id}/reset-password")
def reset_user_password(request: Request, user_id: int, user: User = Depends(admin_required),
                        db: Session = Depends(get_db)):
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(404)
    password = people_service.reset_password(db, user, target)
    db.commit()
    flash(request, f"New temporary password for {target.name}: {password} — shown only once.", "info")
    return redirect("/admin/users")


# ── CSV import ─────────────────────────────────────────────────────────────

def _constituencies(db: Session) -> list[Constituency]:
    return list(db.scalars(select(Constituency).order_by(Constituency.name)))


@router.get("/import")
def import_page(request: Request, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    return render(request, "admin/import.html", {"constituencies": _constituencies(db)})


async def _rows(file: UploadFile) -> list[dict[str, str]]:
    try:
        return await import_service.read_csv(file)
    except import_service.CsvError as e:
        raise HTTPException(400, str(e))


@router.post("/import/booths")
async def import_booths(request: Request, constituency_id: int = Form(...), file: UploadFile = File(...),
                        update_existing: str = Form(""), user: User = Depends(admin_required),
                        db: Session = Depends(get_db)):
    const = db.get(Constituency, constituency_id)
    if not const:
        raise HTTPException(404, "Constituency not found")
    result = import_service.import_booths(db, user, const, await _rows(file), file.filename, bool(update_existing))
    db.commit()
    return render(request, "admin/import.html", {"constituencies": _constituencies(db), "result": result})


@router.post("/import/people")
async def import_people(request: Request, constituency_id: int = Form(...), file: UploadFile = File(...),
                        user: User = Depends(admin_required), db: Session = Depends(get_db)):
    const = db.get(Constituency, constituency_id)
    if not const:
        raise HTTPException(404, "Constituency not found")
    result = import_service.import_people(db, user, const, await _rows(file), file.filename)
    db.commit()
    return render(request, "admin/import.html", {"constituencies": _constituencies(db), "result": result})


@router.get("/permissions")
def permissions_page(request: Request, user: User = Depends(admin_required)):
    return render(request, "admin/permissions.html", {"roles": [Role.admin, Role.leader, Role.field]})


@router.get("/roadmap")
def roadmap_page(request: Request, user: User = Depends(admin_required)):
    return render(request, "admin/roadmap.html")
