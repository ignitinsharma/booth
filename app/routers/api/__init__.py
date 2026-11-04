"""JSON API (v1) for the Next.js frontend, a native app or integrations."""
from fastapi import APIRouter

from ...constants import API_PREFIX
from . import admin, announcements, core, dashboard_board, field, issues, messages, people, reports, tasks

router = APIRouter(prefix=API_PREFIX, tags=["api"])
for module in (core, people, tasks, issues, reports, announcements, messages, admin, field, dashboard_board):
    router.include_router(module.router)
