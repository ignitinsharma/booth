"""CSV/Excel import of booths and field people; all or nothing with per-line errors."""
import csv
import io
import re
import zipfile
import xml.etree.ElementTree as ET

from fastapi import UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..constants import AUDIT_ADMIN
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
MAX_UNPACKED = 20 * 1024 * 1024
XLSX_NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


class CsvError(ValueError):
    """The file can't be read at all (too large, corrupt or not a spreadsheet)."""


def _header(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", (value or "").lower()).strip("_")


def _table(rows: list[list[str]]) -> list[dict[str, str]]:
    """First row is the header; blank and duplicate header names are dropped."""
    if not rows:
        return []
    names = [_header(v) for v in rows[0]]
    return [{k: (row[i] or "").strip() for i, k in enumerate(names) if k and i < len(row)}
            for row in rows[1:]]


def _read_csv(raw: bytes) -> list[list[str]]:
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("cp1252")
    return list(csv.reader(io.StringIO(text)))


def _column(ref: str | None) -> int:
    letters = re.match(r"[A-Z]+", ref or "")
    index = 0
    for ch in letters.group() if letters else "":
        index = index * 26 + ord(ch) - 64
    return index - 1


def _xlsx_cell(cell: ET.Element, shared: list[str]) -> str:
    kind = cell.get("t")
    if kind == "inlineStr":
        return "".join(t.text or "" for t in cell.iter(f"{XLSX_NS}t"))
    value = cell.find(f"{XLSX_NS}v")
    raw = value.text if value is not None and value.text else ""
    if kind == "s":
        try:
            return shared[int(raw)]
        except (ValueError, IndexError):
            return ""
    if kind in ("str", "e"):
        return raw
    try:
        number = float(raw)
    except ValueError:
        return raw
    return str(int(number)) if number.is_integer() else str(number)


def _read_xlsx(raw: bytes) -> list[list[str]]:
    """A plain first-sheet reader: shared/inline strings, numbers and cached formula values.

    ponytail: no styles, dates or multiple-sheet picking. Add openpyxl when a real workbook needs them.
    """
    try:
        with zipfile.ZipFile(io.BytesIO(raw)) as book:
            if sum(i.file_size for i in book.infolist()) > MAX_UNPACKED:
                raise CsvError("Spreadsheet is too large")
            names = book.namelist()
            sheet_name = next((n for n in names if n.startswith("xl/worksheets/") and n.endswith(".xml")), None)
            if not sheet_name:
                raise CsvError("The spreadsheet has no worksheet")
            shared = []
            if "xl/sharedStrings.xml" in names:
                root = ET.fromstring(book.read("xl/sharedStrings.xml"))
                shared = ["".join(t.text or "" for t in si.iter(f"{XLSX_NS}t"))
                          for si in root.findall(f"{XLSX_NS}si")]
            sheet = ET.fromstring(book.read(sheet_name))
    except (zipfile.BadZipFile, ET.ParseError, RuntimeError) as e:
        raise CsvError("Could not read the spreadsheet. Save it as .xlsx or .csv and try again.") from e
    rows = []
    for row in sheet.iter(f"{XLSX_NS}row"):
        values = {_column(c.get("r")): _xlsx_cell(c, shared) for c in row.findall(f"{XLSX_NS}c")}
        rows.append([values.get(i, "") for i in range(max(values) + 1)] if values else [])
    return rows


async def read_table(upload: UploadFile) -> list[dict[str, str]]:
    """CSV or .xlsx rows as dicts with normalised headers and trimmed values."""
    raw = await upload.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise CsvError("File is larger than 5 MB")
    name = (upload.filename or "").lower()
    try:
        if raw.startswith(b"PK\x03\x04"):
            rows = _read_xlsx(raw)
        elif name.endswith(".csv"):
            rows = _read_csv(raw)
        elif name.endswith(".xls"):
            raise CsvError("Old .xls files are not supported. Save the sheet as .xlsx or .csv and upload again.")
        elif name.endswith(".xlsx"):
            raise CsvError("That .xlsx file is damaged or empty. Re-save it and try again.")
        else:
            raise CsvError("Unsupported file type. Upload a .csv or .xlsx file.")
    except (UnicodeDecodeError, csv.Error) as e:
        raise CsvError("Could not read the file. Upload a .csv or .xlsx file.") from e
    return _table(rows)


def _result(filename: str | None, rows: list, errors: list) -> dict:
    return {"kind": "", "file": filename or "file", "read": len(rows), "errors": errors,
            "created": 0, "updated": 0, "credentials": []}


BOOTH_NUMBER_COLUMNS = ("booth_number", "booth", "number", "booth_no", "no", "sr_no", "serial_no")
ELECTORS_COLUMNS = ("electors", "voters", "population", "total_population")


def _pick(row: dict[str, str], keys: tuple[str, ...]) -> str | None:
    for key in keys:
        if key in row:
            return row[key]
    return None


def _booth_number(row: dict[str, str]) -> int | None:
    value = _pick(row, BOOTH_NUMBER_COLUMNS)
    if value is None:
        name = _pick(row, ("booth_name", "name")) or ""
        match = re.match(r"\s*(\d+)", name)
        value = match.group(1) if match else ""
    return to_int(value)


def _village(row: dict[str, str]) -> str:
    value = _pick(row, ("village", "village_name"))
    if value is None:
        value = re.sub(r"^\s*\d+\s*[-–—.]\s*", "", _pick(row, ("booth_name", "name")) or "")
    return value.strip()


def _header_errors(rows: list[dict[str, str]]) -> list:
    """One clear error beats one wrong error per data row."""
    if not rows:
        return []
    keys = rows[0]
    found = ", ".join(list(keys)[:8]) + ("…" if len(keys) > 8 else "")
    if _pick(keys, BOOTH_NUMBER_COLUMNS) is None and _pick(keys, ("booth_name", "name")) is None:
        return [(1, f"No booth number column. Add booth_number, No or Booth NAME. Columns found: {found}")]
    if _pick(keys, ELECTORS_COLUMNS) is None:
        return [(1, f"No electors column. Add electors or Population. Columns found: {found}")]
    return []


def import_booths(db: Session, user: User, const: Constituency, rows: list[dict[str, str]], filename: str | None,
                  update_existing: bool) -> dict:
    existing = {b.number: b for b in db.scalars(select(Booth).where(Booth.constituency_id == const.id))}
    errors = _header_errors(rows)
    if errors:
        return {**_result(filename, rows, errors), "kind": "booths"}
    seen, creates, updates = set(), [], []
    for line, row in enumerate(rows, start=2):
        number = _booth_number(row)
        village = _village(row)
        electors = _pick(row, ELECTORS_COLUMNS)
        electors = 0 if electors == "" else to_int(electors)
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
                errors.append((line, f"Booth {number} already exists "
                                       "(choose to update existing booths to overwrite it)"))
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
                            f"into {const.name}", kind=AUDIT_ADMIN)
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
        if existing and existing.organisation_id != user.organisation_id:
            errors.append((line, f"{phone} belongs to another organisation"))
            continue
        if existing and existing.role != Role.field:
            errors.append((line, f"{phone} belongs to a {existing.role.value} account"))
            continue
        plan.append((name, phone, existing, [booths[n] for n in numbers]))
    result = {**_result(filename, rows, errors), "kind": "people"}
    if not errors:
        for name, phone, person, bs in plan:
            if person is None:
                password = temp_password()
                person = User(name=name, phone=phone, role=Role.field, password_hash=hash_password(password),
                              organisation=user.organisation)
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
                            f"{result['updated']} updated", kind=AUDIT_ADMIN)
    return result
