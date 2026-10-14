import csv
import io

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..models import Assignment, Booth, Constituency, Organisation, Role, User
from ..security import admin_required, hash_password, temp_password
from ..services import audit
from ..web import flash, redirect, render, to_int
from .auth import normalise_phone

router = APIRouter(prefix="/admin")


def _org(db: Session) -> Organisation:
    org = db.scalar(select(Organisation).limit(1))
    if not org:
        org = Organisation(name="Campaign team")
        db.add(org)
        db.flush()
    return org


@router.get("")
def org_page(request: Request, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    org = _org(db)
    rows = db.execute(select(Constituency, func.count(Booth.id)).outerjoin(Booth)
                      .group_by(Constituency.id).order_by(Constituency.name)).all()
    totals = {
        "booths": db.scalar(select(func.count()).select_from(Booth)),
        "assignments": db.scalar(select(func.count()).select_from(Assignment)),
        "people": db.scalar(select(func.count()).select_from(User).where(User.role == Role.field)),
    }
    return render(request, "admin/org.html", {"org": org, "rows": rows, "totals": totals})


@router.post("/org")
def org_rename(request: Request, name: str = Form(...), user: User = Depends(admin_required),
               db: Session = Depends(get_db)):
    org = _org(db)
    org.name = name.strip()[:200] or org.name
    db.commit()
    return redirect("/admin")


@router.post("/constituencies")
def add_constituency(request: Request, name: str = Form(...), user: User = Depends(admin_required),
                     db: Session = Depends(get_db)):
    org = _org(db)
    name = name.strip()
    if not name or db.scalar(select(Constituency).where(Constituency.organisation_id == org.id,
                                                        Constituency.name == name)):
        flash(request, "Enter a new, unique constituency name", "err")
        return redirect("/admin")
    db.add(Constituency(organisation_id=org.id, name=name))
    audit.log(db, user, f"Constituency {name} added", kind="admin")
    db.commit()
    flash(request, f"Constituency {name} added")
    return redirect("/admin")


# ── users ──────────────────────────────────────────────────────────────────

@router.get("/users")
def users_page(request: Request, role: str = "", user: User = Depends(admin_required), db: Session = Depends(get_db)):
    q = select(User).options(selectinload(User.assignments).selectinload(Assignment.booth),
                             selectinload(User.constituencies)).order_by(User.role, User.name)
    if role in Role.__members__:
        q = q.where(User.role == Role(role))
    users = list(db.scalars(q.limit(500)))
    counts = {r.value: n for r, n in db.execute(select(User.role, func.count()).group_by(User.role))}
    constituencies = list(db.scalars(select(Constituency).order_by(Constituency.name)))
    return render(request, "admin/users.html",
                  {"users": users, "counts": counts, "role": role, "constituencies": constituencies})


@router.post("/users")
def create_user(request: Request, name: str = Form(...), phone: str = Form(...), role: str = Form(...),
                constituency_ids: list[int] = Form(default=[]),
                user: User = Depends(admin_required), db: Session = Depends(get_db)):
    phone = normalise_phone(phone)
    if role not in Role.__members__ or not name.strip() or len(phone) < 10:
        flash(request, "Name, a 10-digit phone and a role are required", "err")
        return redirect("/admin/users")
    if db.scalar(select(User).where(User.phone == phone)):
        flash(request, f"Phone {phone} is already registered", "err")
        return redirect("/admin/users")
    password = temp_password()
    new = User(name=name.strip(), phone=phone, role=Role(role), password_hash=hash_password(password))
    if new.role == Role.leader:
        new.constituencies = list(db.scalars(select(Constituency).where(Constituency.id.in_(constituency_ids))))
    db.add(new)
    audit.log(db, user, f"Account created for {new.name} ({role})", kind="admin")
    db.commit()
    flash(request, f"Account created. {new.name} logs in with phone {phone} and temporary password "
                   f"{password} — shown only once.", "info")
    return redirect("/admin/users")


@router.post("/users/{user_id}/constituencies")
def set_constituencies(request: Request, user_id: int, constituency_ids: list[int] = Form(default=[]),
                       user: User = Depends(admin_required), db: Session = Depends(get_db)):
    target = db.get(User, user_id)
    if not target or target.role != Role.leader:
        raise HTTPException(404)
    target.constituencies = list(db.scalars(select(Constituency).where(Constituency.id.in_(constituency_ids))))
    audit.log(db, user, f"{target.name}'s constituencies set to "
              + (", ".join(c.name for c in target.constituencies) or "none"), kind="admin")
    db.commit()
    flash(request, f"Updated constituencies for {target.name}")
    return redirect("/admin/users")


@router.post("/users/{user_id}/active")
def toggle_user(request: Request, user_id: int, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(404)
    if target.id == user.id:
        flash(request, "You cannot deactivate yourself", "err")
        return redirect("/admin/users")
    target.is_active = not target.is_active
    audit.log(db, user, f"{target.name} {'reactivated' if target.is_active else 'deactivated'}", kind="admin")
    db.commit()
    return redirect("/admin/users")


@router.post("/users/{user_id}/reset-password")
def reset_user_password(request: Request, user_id: int, user: User = Depends(admin_required),
                        db: Session = Depends(get_db)):
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(404)
    password = temp_password()
    target.password_hash = hash_password(password)
    audit.log(db, user, f"Password reset for {target.name}", kind="admin")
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
