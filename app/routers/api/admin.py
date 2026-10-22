"""JSON API admin routes."""
from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session
from ...db import get_db
from ...models import Constituency, Role, User
from ...security import PERMISSIONS, admin_required
from ...labels import ROLE
from ...services import people as people_service
from ...services import imports as import_service
from ...services import org as org_service
from ...services import scope
from ...services import users as user_service
from ...timeutil import ago
from .schemas import (
    AccountCreatedOut, AccountIn, AccountOut, AccountsOut, ConstituencyIdsIn, ConstituencyOptionOut, ConstituencyOut,
    CreatedOut, ImportCredentialOut, ImportOut, ImportProblemOut, NameIn, OrgOut, OrgTotalsOut, PermissionRowOut,
    PermissionsOut, TempPasswordOut,
)


router = APIRouter()


@router.get("/admin/org", response_model=OrgOut)
def admin_org(user: User = Depends(admin_required), db: Session = Depends(get_db)):
    o = org_service.overview(db, user)
    db.commit()  # get_org creates the organisation on first use
    return OrgOut(name=o["org"].name, is_tenant=o["org"].is_tenant, totals=OrgTotalsOut(**o["totals"]),
                  constituencies=[ConstituencyOut(id=c.id, name=c.name, booths=n) for c, n in o["rows"]])


@router.post("/admin/org", status_code=204)
def admin_org_rename(body: NameIn, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    try:
        org_service.rename(db, user, body.name)
    except org_service.OrgError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return Response(status_code=204)


@router.post("/admin/constituencies", response_model=CreatedOut)
def admin_add_constituency(body: NameIn, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    try:
        c = org_service.add_constituency(db, user, body.name)
    except org_service.OrgError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return CreatedOut(id=c.id)


def _account(db: Session, user: User, user_id: int) -> User:
    target = db.scalar(select(User).where(User.id == user_id, scope.org_filter(User, user)))
    if not target:
        raise HTTPException(404, "Account not found")
    return target


@router.get("/admin/users", response_model=AccountsOut)
def admin_users(user: User = Depends(admin_required), db: Session = Depends(get_db)):
    o = user_service.listing(db, user)
    counts = {r.value: o["counts"].get(r.value, 0) for r in Role}
    return AccountsOut(
        users=[AccountOut(id=u.id, name=u.name, phone=None if u.role == Role.admin else u.phone, email=u.email,
                          role=u.role.value,
                          is_active=u.is_active, booths=u.booth_numbers,
                          constituency_ids=[c.id for c in u.constituencies],
                          last_seen=ago(u.last_seen_at)) for u in o["users"]],
        counts=counts, constituencies=[ConstituencyOptionOut(id=c.id, name=c.name) for c in o["constituencies"]],
        is_tenant=user.organisation.is_tenant if user.organisation else False)


@router.post("/admin/users", response_model=AccountCreatedOut)
def admin_create_user(body: AccountIn, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    try:
        new, password = user_service.create(db, user, **body.model_dump())
    except user_service.UserError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return AccountCreatedOut(id=new.id, name=new.name, phone=new.phone, password=password)


@router.post("/admin/users/{user_id}/constituencies", status_code=204)
def admin_set_constituencies(user_id: int, body: ConstituencyIdsIn, user: User = Depends(admin_required),
                             db: Session = Depends(get_db)):
    try:
        user_service.set_constituencies(db, user, _account(db, user, user_id), body.constituency_ids)
    except user_service.UserError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return Response(status_code=204)


@router.post("/admin/users/{user_id}/active", status_code=204)
def admin_toggle_user(user_id: int, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    try:
        user_service.toggle_active(db, user, _account(db, user, user_id))
    except user_service.UserError as e:
        raise HTTPException(400, str(e))
    db.commit()
    return Response(status_code=204)


@router.post("/admin/users/{user_id}/reset-password", response_model=TempPasswordOut)
def admin_reset_password(user_id: int, user: User = Depends(admin_required), db: Session = Depends(get_db)):
    password = people_service.reset_password(db, user, _account(db, user, user_id))
    db.commit()
    return TempPasswordOut(password=password)


async def _import_input(db: Session, user: User, constituency_id: int, file: UploadFile) -> tuple[Constituency, list]:
    const = db.scalar(select(Constituency).where(Constituency.id == constituency_id,
                                                 scope.org_filter(Constituency, user)))
    if not const:
        raise HTTPException(404, "Constituency not found")
    try:
        return const, await import_service.read_table(file)
    except import_service.CsvError as e:
        raise HTTPException(400, str(e))


def _import_out(r: dict) -> ImportOut:
    return ImportOut(file=r["file"], read=r["read"], created=r["created"], updated=r["updated"],
                     errors=[ImportProblemOut(line=n, message=m) for n, m in r["errors"]],
                     credentials=[ImportCredentialOut(name=n, phone=p, password=pw) for n, p, pw in r["credentials"]])


@router.post("/admin/import/booths", response_model=ImportOut)
async def admin_import_booths(constituency_id: int = Form(...), file: UploadFile = File(...),
                              update_existing: bool = Form(False), user: User = Depends(admin_required),
                              db: Session = Depends(get_db)):
    const, rows = await _import_input(db, user, constituency_id, file)
    result = import_service.import_booths(db, user, const, rows, file.filename, update_existing)
    db.commit()
    return _import_out(result)


@router.post("/admin/import/people", response_model=ImportOut)
async def admin_import_people(constituency_id: int = Form(...), file: UploadFile = File(...),
                              user: User = Depends(admin_required), db: Session = Depends(get_db)):
    const, rows = await _import_input(db, user, constituency_id, file)
    result = import_service.import_people(db, user, const, rows, file.filename)
    db.commit()
    return _import_out(result)


@router.get("/admin/permissions", response_model=PermissionsOut)
def admin_permissions(user: User = Depends(admin_required)):
    # rendered straight from the table the server enforces, so the page can't drift from the rules
    return PermissionsOut(roles=[{"key": r.value, "label": ROLE[r.value]} for r in Role],
                          rows=[PermissionRowOut(key=k, label=label, grants={r.value: g for r, g in grants.items()})
                                for k, label, grants in PERMISSIONS])
