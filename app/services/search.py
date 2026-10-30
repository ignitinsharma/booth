"""Staff search across booths, people, tasks and issues, limited to the user's scope.

Ranking happens in Python over a bounded candidate set: exact identifiers and
names first, then prefix, word-prefix, substring. No external search engine and
no trigram index yet — ILIKE is enough at this data volume (add pg_trgm/GIN if
booths/tasks ever reach the tens of thousands).
"""
import re

from sqlalchemy import String, and_, cast, func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..models import Assignment, Booth, Constituency, Issue, Role, Task, User
from . import scope

CANDIDATES = 50  # rows fetched per entity before ranking
PER_TYPE = 10  # rows returned per entity
MAX_INT = 2**31 - 1  # Postgres INTEGER; a phone number must not be compared with booth number / issue id

_IDENTIFIER = 95
_EXACT = 90
_PREFIX = 75
_WORD_PREFIX = 60
_SUBSTRING = 40


def normalize(q: str) -> str:
    return " ".join(q.split())[:200]


def digits(q: str) -> str:
    return re.sub(r"\D", "", q)


def identifier_number(q: str, kind: str) -> int | None:
    match = re.fullmatch(r"(?:(booth|task|issue)\s*)?#?\s*(\d+)", q, re.IGNORECASE)
    if not match or (match.group(1) and match.group(1).casefold() != kind):
        return None
    number = int(match.group(2))
    return number if number <= MAX_INT else None


def _rank(text: str | None, q: str) -> int:
    """0 for no match; higher is better. q is already normalized and casefolded."""
    if not text:
        return 0
    t = " ".join(text.casefold().split())
    if t == q:
        return _EXACT
    if t.startswith(q):
        return _PREFIX
    words = t.split()
    q_words = q.split()
    if len(q_words) > 1 and all(any(w.startswith(part) for w in words) for part in q_words):
        return _WORD_PREFIX + 5
    if any(w.startswith(q) for w in words):
        return _WORD_PREFIX
    if q in t:
        return _SUBSTRING
    if all(part in t for part in q_words):
        return _SUBSTRING - 5
    return 0


def _phone_rank(phone: str, q: str, phone_digits: str) -> int:
    if phone_digits:
        if re.sub(r"\D", "", phone) == phone_digits:
            return 100
        if len(phone_digits) >= 3 and phone_digits in re.sub(r"\D", "", phone):
            return _WORD_PREFIX
    return _rank(phone, q)


def _word_conditions(column, q_words: list[str]):
    """Every word of the query appears in this field (order does not matter)."""
    return and_(*[column.ilike(f"%{w}%") for w in q_words])


def _number_conditions(column, number: int | None, prefix: str | None):
    conds = []
    if number is not None:
        conds.append(column == number)
    if prefix:
        conds.append(cast(column, String).ilike(f"{prefix}%"))
    return conds


def run(db: Session, user: User, q: str) -> dict:
    q = normalize(q)
    empty = {"q": q, "booths": [], "people": [], "tasks": [], "issues": []}
    if not q:
        return empty

    folded = q.casefold()
    q_words = folded.split()
    phone_digits = digits(q)
    booth_number = identifier_number(q, "booth")
    task_number = identifier_number(q, "task")
    issue_number = identifier_number(q, "issue")
    number_prefix = phone_digits if booth_number is not None else None
    ids = scope.booth_ids(user)

    booth_conds = [
        _word_conditions(Booth.village, q_words),
        _word_conditions(Booth.polling_location, q_words),
        _word_conditions(Constituency.name, q_words),
        *_number_conditions(Booth.number, booth_number, number_prefix),
    ]
    booths = list(db.scalars(
        select(Booth).join(Booth.constituency)
        .where(Booth.id.in_(ids), or_(*booth_conds))
        .order_by(Booth.number).limit(CANDIDATES)
        .options(selectinload(Booth.constituency), selectinload(Booth.assignments).selectinload(Assignment.user))
    ))

    people_conds = [_word_conditions(User.name, q_words)]
    compact = re.sub(r"\s+", "", folded)
    people_conds.append(func.replace(User.name, " ", "").ilike(f"%{compact}%"))
    if len(phone_digits) >= 3:
        people_conds.append(and_(User.role != Role.admin, User.phone.ilike(f"%{phone_digits}%")))
    people_query = (select(User).where(User.id.in_(scope.org_user_ids(user)))
                    if user.role == Role.admin else scope.people_query(user))
    people = list(db.scalars(
        people_query.where(or_(*people_conds)).order_by(User.name).limit(CANDIDATES)
        .options(selectinload(User.assignments).selectinload(Assignment.booth))
    ))

    task_conds = [
        _word_conditions(Task.title, q_words),
        _word_conditions(Task.instructions, q_words),
        Task.assignee.has(_word_conditions(User.name, q_words)),
    ]
    if task_number is not None:
        task_conds.append(Task.id == task_number)
    tasks = list(db.scalars(
        select(Task).where(Task.booth_id.in_(ids), or_(*task_conds))
        .order_by(Task.created_at.desc()).limit(CANDIDATES)
        .options(selectinload(Task.booth), selectinload(Task.assignee))
    ))

    issue_conds = [_word_conditions(Issue.text, q_words)]
    if issue_number is not None:
        issue_conds.append(Issue.id == issue_number)
    issues = list(db.scalars(
        select(Issue).where(Issue.booth_id.in_(ids), or_(*issue_conds))
        .order_by(Issue.created_at.desc()).limit(CANDIDATES)
        .options(selectinload(Issue.booth), selectinload(Issue.reported_by))
    ))

    def booth_score(b: Booth) -> int:
        return max(
            _IDENTIFIER if booth_number is not None and b.number == booth_number
            else 80 if number_prefix and str(b.number).startswith(number_prefix) else 0,
            _rank(b.village, folded),
            _rank(b.polling_location, folded) - 5,
            _rank(b.constituency.name, folded) - 10,
        )

    def person_score(p: User) -> int:
        phone_score = _phone_rank(p.phone or "", folded, phone_digits) if p.role != Role.admin else 0
        return max(phone_score, _rank(p.name, folded), _rank(p.name.replace(" ", ""), compact))

    def task_score(t: Task) -> int:
        return max(
            _IDENTIFIER if task_number is not None and t.id == task_number else 0,
            _rank(t.title, folded),
            _rank(t.instructions, folded) - 10,
            _rank(t.assignee.name, folded) - 15 if t.assignee else 0,
        )

    def issue_score(i: Issue) -> int:
        return max(
            _IDENTIFIER if issue_number is not None and i.id == issue_number else 0,
            _rank(i.text, folded),
        )

    def top(rows, score, tiebreak):
        ranked = sorted(((score(r), r) for r in rows if score(r) > 0),
                        key=lambda pair: (-pair[0], tiebreak(pair[1])))
        return [r for _s, r in ranked[:PER_TYPE]]

    return {
        "q": q,
        "booths": top(booths, booth_score, lambda b: b.number),
        "people": top(people, person_score, lambda p: p.name.casefold()),
        "tasks": top(tasks, task_score, lambda t: -t.created_at.timestamp()),
        "issues": top(issues, issue_score, lambda i: -i.created_at.timestamp()),
    }
