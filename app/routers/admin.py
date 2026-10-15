import csv
import io

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Assignment, Booth, Constituency, Role, User
from ..security import admin_required, hash_password, temp_password
from ..services import audit
from ..services import org as org_service
from ..services import people as people_service
from ..services import users as user_service
from ..web import flash, redirect, render, to_int
from .auth import normalise_phone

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

async def _read_csv(upload: UploadFile) -> list[dict[str, str]]:
    raw = await upload.read(5 * 1024 * 1024 + 1)
    if len(raw) > 5 * 1024 * 1024:
        raise HTTPException(400, "CSV is larger than 5 MB")
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("cp1252")
    reader = csv.DictReader(io.StringIO(text))
    reader.fieldnames = [(f or "").strip().lower().replace(" ", "_") for f in (reader.fieldnames or [])]
    return [{k: (v or "").strip() for k, v in row.items() if k} for row in reader]


@router.get("/import")
def import_page(request: Request, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    constituencies = list(db.scalars(select(Constituency).order_by(Constituency.name)))
    return render(request, "admin/import.html", {"constituencies": constituencies})


@router.post("/import/booths")
async def import_booths(request: Request, constituency_id: int = Form(...), file: UploadFile = File(...),
                        update_existing: str = Form(""), user: User = Depends(admin_required),
                        db: Session = Depends(get_db)):
    const = db.get(Constituency, constituency_id)
    if not const:
        raise HTTPException(404, "Constituency not found")
    rows = await _read_csv(file)
    existing = {b.number: b for b in db.scalars(select(Booth).where(Booth.constituency_id == const.id))}
    errors, seen, creates, updates = [], set(), [], []
    for line, row in enumerate(rows, start=2):
        number = to_int(row.get("booth_number") or row.get("booth") or row.get("number"))
        village = row.get("village", "")
        electors = to_int(row.get("electors") or "0")
        if number is None:
            errors.append((line, "booth_number is missing or not a number"))
            continue
        if not village:
            errors.append((line, f"Booth {number}: village is empty"))
            continue
        if electors is None:
            errors.append((line, f"Booth {number}: electors is not a number"))
            continue
        if number in seen:
            errors.append((line, f"Booth {number} appears more than once in the file"))
            continue
        seen.add(number)
        data = {"village": village, "polling_location": row.get("polling_location", ""), "electors": electors}
        if number in existing:
            if update_existing:
                updates.append((existing[number], data))
            else:
                errors.append((line, f"Booth {number} already exists (tick 'update existing' to overwrite)"))
        else:
            creates.append(Booth(constituency_id=const.id, number=number, **data))
    result = {"kind": "booths", "file": file.filename, "read": len(rows), "errors": errors,
              "created": 0, "updated": 0}
    if not errors:  # all-or-nothing
        for b, data in updates:
            for k, v in data.items():
                setattr(b, k, v)
        db.add_all(creates)
        result.update(created=len(creates), updated=len(updates))
        audit.log(db, user, f"{len(creates)} booths imported, {len(updates)} updated from {file.filename} "
                            f"into {const.name}", kind="admin")
        db.commit()
    constituencies = list(db.scalars(select(Constituency).order_by(Constituency.name)))
    return render(request, "admin/import.html", {"constituencies": constituencies, "result": result})


@router.post("/import/people")
async def import_people(request: Request, constituency_id: int = Form(...), file: UploadFile = File(...),
                        user: User = Depends(admin_required), db: Session = Depends(get_db)):
    const = db.get(Constituency, constituency_id)
    if not const:
        raise HTTPException(404, "Constituency not found")
    rows = await _read_csv(file)
    booths = {b.number: b for b in db.scalars(select(Booth).where(Booth.constituency_id == const.id))}
    errors, plan, seen = [], [], set()
    for line, row in enumerate(rows, start=2):
        name, phone = row.get("name", ""), normalise_phone(row.get("phone", ""))
        raw = row.get("booth_numbers") or row.get("booths") or ""
        numbers = [to_int(x) for x in raw.replace(";", ",").split(",") if x.strip()]
        if not name or len(phone) < 10:
            errors.append((line, "name and a 10-digit phone are required"))
            continue
        if phone in seen:
            errors.append((line, f"Phone {phone} appears more than once in the file"))
            continue
        seen.add(phone)
        if None in numbers:
            errors.append((line, f"{name}: booth_numbers must be numbers like \"14,15\""))
            continue
        missing = [n for n in numbers if n not in booths]
        if missing:
            errors.append((line, f"{name}: booth(s) {', '.join(map(str, missing))} do not exist in {const.name}"))
            continue
        existing = db.scalar(select(User).where(User.phone == phone))
        if existing and existing.role != Role.field:
            errors.append((line, f"{phone} belongs to a {existing.role.value} account"))
            continue
        plan.append((name, phone, existing, [booths[n] for n in numbers]))
    result = {"kind": "people", "file": file.filename, "read": len(rows), "errors": errors,
              "created": 0, "updated": 0, "credentials": []}
    if not errors:
        for name, phone, person, bs in plan:
            if person is None:
                password = temp_password()
                person = User(name=name, phone=phone, role=Role.field, password_hash=hash_password(password))
                db.add(person)
                result["created"] += 1
                result["credentials"].append((name, phone, password))
            else:
                result["updated"] += 1
            have = {a.booth_id for a in person.assignments}
            for b in bs:
                if b.id not in have:
                    person.assignments.append(Assignment(booth=b))
        audit.log(db, user, f"People import from {file.filename}: {result['created']} created, "
                            f"{result['updated']} updated", kind="admin")
        db.commit()
    constituencies = list(db.scalars(select(Constituency).order_by(Constituency.name)))
    return render(request, "admin/import.html", {"constituencies": constituencies, "result": result})


@router.get("/permissions")
def permissions_page(request: Request, user: User = Depends(admin_required)):
    return render(request, "admin/permissions.html", {"roles": [Role.admin, Role.leader, Role.field]})


@router.get("/roadmap")
def roadmap_page(request: Request, user: User = Depends(admin_required)):
    return render(request, "admin/roadmap.html")
