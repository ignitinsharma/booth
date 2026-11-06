"""Opt-in request timing without SQL parameters or response data."""
import logging
import re
from contextvars import ContextVar
from time import perf_counter

from sqlalchemy import event
from sqlalchemy.engine import Engine
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from .constants import API_PREFIX


log = logging.getLogger("boothops.perf")
_current: ContextVar["RequestTiming | None"] = ContextVar("request_timing", default=None)
_installed: set[int] = set()
_literals = re.compile(
    r"\$([A-Za-z_][A-Za-z_0-9]*)?\$.*?\$(?:[A-Za-z_][A-Za-z_0-9]*)?\$"
    r"|'(?:''|\\.|[^'\\])*'|--[^\n]*|/\*.*?\*/",
    re.DOTALL,
)
_numbers = re.compile(r"\b(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?)\b")


def safe_sql(statement: str) -> str:
    """Keep SQL structure while removing literal values and comments."""
    scrubbed = _numbers.sub("?", _literals.sub("?", statement))
    return " ".join(scrubbed.split())[:200]


class RequestTiming:
    def __init__(self) -> None:
        self.count = 0
        self.sql_ms = 0.0
        self.slowest: list[tuple[float, str]] = []

    def record(self, elapsed_ms: float, statement: str) -> None:
        self.sql_ms += elapsed_ms
        self.slowest.append((elapsed_ms, safe_sql(statement)))
        self.slowest.sort(key=lambda item: item[0], reverse=True)
        del self.slowest[3:]


def install_sql_timing(engine: Engine) -> None:
    """Install once on the application's engine; events use request-local state."""
    if id(engine) in _installed:
        return

    @event.listens_for(engine, "before_cursor_execute")
    def before_cursor_execute(_conn, _cursor, statement, _parameters, context, _executemany):
        timing = _current.get()
        if timing is not None:
            timing.count += 1
            context._perf_started = perf_counter()
            context._perf_statement = statement

    @event.listens_for(engine, "after_cursor_execute")
    def after_cursor_execute(_conn, _cursor, _statement, _parameters, context, _executemany):
        timing = _current.get()
        started = getattr(context, "_perf_started", None)
        if timing is not None and started is not None:
            timing.record((perf_counter() - started) * 1000, context._perf_statement)

    @event.listens_for(engine, "handle_error")
    def handle_error(error_context):
        timing = _current.get()
        context = error_context.execution_context
        started = getattr(context, "_perf_started", None)
        if timing is not None and started is not None:
            timing.record((perf_counter() - started) * 1000, context._perf_statement)

    _installed.add(id(engine))


class PerfMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        timing = RequestTiming()
        token = _current.set(timing)
        started = perf_counter()
        status = 500

        async def send_with_status(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, send_with_status)
        finally:
            elapsed_ms = (perf_counter() - started) * 1000
            route = scope.get("route")
            path = getattr(route, "path", None) or "<unmatched>"
            endpoint = getattr(route, "name", None) or path
            if path != "<unmatched>" and scope["path"].startswith(f"{API_PREFIX}/") and not path.startswith(API_PREFIX):
                path = f"{API_PREFIX}{path}"
            log.info(
                "endpoint=%s path=%s status=%d total_ms=%.2f sql_count=%d sql_ms=%.2f slowest=%s",
                endpoint, path, status, elapsed_ms, timing.count, timing.sql_ms,
                [(round(ms, 2), statement) for ms, statement in timing.slowest],
            )
            _current.reset(token)
