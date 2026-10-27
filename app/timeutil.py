"""All datetimes are stored as naive UTC; they are converted to the campaign timezone for display."""
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from .config import settings


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def tz() -> ZoneInfo:
    return ZoneInfo(settings.timezone)


def to_local(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc).astimezone(tz())


def local_now() -> datetime:
    return datetime.now(tz())


def local_today() -> date:
    return local_now().date()


def organisation_today(timezone_name: str) -> date:
    return datetime.now(ZoneInfo(timezone_name)).date()


def local_to_utc(d: date, t: time) -> datetime:
    return datetime.combine(d, t, tzinfo=tz()).astimezone(timezone.utc).replace(tzinfo=None)


def day_start_utc(d: date, timezone_name: str | None = None) -> datetime:
    if timezone_name is None:
        return local_to_utc(d, time.min)
    return datetime.combine(d, time.min, tzinfo=ZoneInfo(timezone_name)).astimezone(timezone.utc).replace(tzinfo=None)


def _clock(dt: datetime) -> str:
    return dt.strftime("%I:%M %p").lstrip("0")


def clock(dt: datetime | None) -> str:
    return _clock(to_local(dt)) if dt else ""


def when(dt: datetime | None) -> str:
    """'Today 6:00 PM', 'Yesterday 5:00 PM', 'Tomorrow 9:00 AM', or '3 Sep, 5:00 PM'."""
    if not dt:
        return "—"
    local = to_local(dt)
    delta = (local.date() - local_today()).days
    prefix = {0: "Today", -1: "Yesterday", 1: "Tomorrow"}.get(delta)
    if prefix:
        return f"{prefix} {_clock(local)}"
    return f"{local.day} {local.strftime('%b')}, {_clock(local)}"


def ago(dt: datetime | None) -> str:
    if not dt:
        return "never"
    s = (utcnow() - dt).total_seconds()
    if s < 60:
        return "just now"
    if s < 3600:
        return f"{int(s // 60)} min ago"
    if s < 86400:
        return f"{int(s // 3600)} hr ago"
    if s < 172800:
        return "yesterday"
    return f"{int(s // 86400)} days ago"


def long_date(d: date | None = None) -> str:
    d = d or local_today()
    return f"{d.strftime('%A')}, {d.day} {d.strftime('%B')}"


def greeting() -> str:
    h = local_now().hour
    return "Good morning" if h < 12 else "Good afternoon" if h < 17 else "Good evening"


__all__ = ["utcnow", "to_local", "local_today", "local_to_utc", "day_start_utc", "clock", "when",
           "ago", "long_date", "greeting", "timedelta"]
