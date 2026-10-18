"""CSV import of booths and field people (admin Import page). All or nothing: if any row has a problem, nothing is
written and the problems come back with their line numbers. Shared by the Jinja /admin/import page and the JSON API."""
import csv
import io

from fastapi import UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Assignment, Booth, Constituency, Role, User
from ..security import hash_password, temp_password
from . import audit
from .auth import normalise_phone


def to_int(value, default: int | None = None) -> int | None:
    """Cell values arrive as strings; blank or non-numeric means the default."""
    try:
        return int(str(value).strip())
    except (TypeError, ValueError):
        return default

MAX_BYTES = 5 * 1024 * 1024


class CsvError(ValueError):
    """The file can't be read at all (too large)."""


async def read_csv(upload: UploadFile) -> list[dict[str, str]]:
    """Rows as dicts with snake_case lower-case headers and trimmed values."""
    raw = await upload.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise CsvError("CSV is larger than 5 MB")
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("cp1252")
    reader = csv.DictReader(io.StringIO(text))
    reader.fieldnames = [(f or "").strip().lower().replace(" ", "_") for f in (reader.fieldnames or [])]
    return [{k: (v or "").strip() for k, v in row.items() if k} for row in reader]


def _result(filename: str | None, rows: list, errors: list) -> dict:
    return {"kind": "", "file": filename or "file.csv", "read": len(rows), "errors": errors,
            "created": 0, "updated": 0, "credentials": []}


def import_booths(db: Session, user: User, const: Constituency, rows: list[dict[str, str]], filename: str | None,
                  update_existing: bool) -> dict:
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
                errors.append((line, f"Booth {number} already exists (choose to update existing booths to overwrite it)"))
        else:
            creates.append(Booth(constituency_id=const.id, number=number, **data))
    result = {**_result(filename, rows, errors), "kind": "booths"}
    if not errors:  # all-or-nothing
        for b, data in updates:
            for k, v in data.items():
                setattr(b, k, v)
        db.add_all(creates)
        result.update(created=len(creates), updated=len(updates))
        audit.log(db, user, f"{len(creates)} booths imported, {len(updates)} updated from {result['file']} "
                            f"into {const.name}", kind="admin")
    return result


def import_people(db: Session, user: User, const: Constituency, rows: list[dict[str, str]],
                  filename: str | None) -> dict:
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
    result = {**_result(filename, rows, errors), "kind": "people"}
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
        audit.log(db, user, f"People import from {result['file']}: {result['created']} created, "
                            f"{result['updated']} updated", kind="admin")
    return result
