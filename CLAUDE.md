# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Mandatory rules (apply in every session, in or out of plan mode)

1. **Always plan before building.** For any feature, refactor or change touching more than one file: explore the
   code, write a plan (files to change, existing components/utilities to reuse, any new dependency needed), present
   it to the user and **wait for explicit approval** before editing anything. This applies even when plan mode is
   off and the user just says "build X". Only trivial fixes (typos, a one-line bug fix) may skip this.
2. **No new libraries without admin approval.** This covers npm/pip packages, CDN scripts, and shadcn registry
   items or third-party registries not listed below.
   - First search the codebase: existing components (`frontend/src/components/`), utils, hooks, `package.json`,
     `requirements*.txt`. Reuse what is there.
   - If the current stack genuinely cannot do the job, **stop and ask the admin**: name the library, what it is
     for, why existing code/libraries can't do it, and its size and maintenance status. Install only after approval,
     then add it to the approved list below.
   - **Pre-approved (frontend):** Next.js, React, TypeScript, Tailwind CSS, shadcn/ui and the dependencies its
     components install (`@base-ui/react`, `cn`, `tw-animate-css`, class-variance-authority, lucide-react), `motion`, `recharts`,
     `@tanstack/react-query`.
   - **Pre-approved (backend):** what is already in `requirements.txt` / `requirements-dev.txt`.
3. **Ponytail is always on.** The Ponytail plugin is enabled for this project in `.claude/settings.json`. Reuse
   existing code, the standard library and platform features before writing new code. No unrequested abstractions.
4. **All UI follows [`DESIGN.md`](DESIGN.md).** Use shadcn/ui components first, Tailwind utility classes only, and
   design tokens only. Never hard-code colours, radii or shadows, and never hand-roll a component shadcn already provides.

## What this is

BoothOps: field operations for an election campaign (booths, the people covering them, tasks, issues, messaging,
announcements, daily updates, reports, audit log). FastAPI + SQLAlchemy 2 + Alembic + PostgreSQL backend.

**Frontend migration in progress:** the UI is moving from server-rendered Jinja2 + static HTML/CSS/JS (`app/templates`,
`app/static`) to **Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui** in a `frontend/` folder. FastAPI
stays as the backend and serves the API. Treat the Jinja templates and `app/static` as legacy. Don't add new Jinja
pages or new static JS/CSS. Pages are replaced one at a time in Next.js. Until it is migrated, the field app at `/m` is
still a Jinja PWA with an offline queue for text forms.

## Commands

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
cp .env.example .env                       # set SECRET_KEY and AP_DB_* (PostgreSQL)
.venv/bin/python -m app.cli init-db        # runs Alembic migrations
.venv/bin/python -m app.cli seed-demo      # demo data; password demo1234 for all demo accounts
.venv/bin/python -m app.cli create-admin   # real deployments instead of seed-demo
.venv/bin/uvicorn app.main:app --reload

.venv/bin/pytest -q                                              # all tests (throwaway SQLite)
.venv/bin/pytest tests/test_workflows.py::test_task_lifecycle -q # single test
TEST_DATABASE_URL=postgresql+psycopg://user:pw@localhost/booth_db_test .venv/bin/pytest -q

alembic revision --autogenerate -m "..."   # after changing models, then: python -m app.cli init-db
docker compose up --build                  # app + Postgres 16

# frontend (Next.js 16): run FastAPI on :8000 first; /api and /media are proxied to it (API_URL overrides)
cd frontend && npm run dev                 # http://localhost:3000
cd frontend && npm run lint && npx tsc --noEmit && npm run build
cd frontend && npx shadcn@latest add <component>
```

No linter is configured. Demo logins: admin `9000000001`, leader `9000000002`, field `9800000000`.

## Architecture

**Data model** (`app/models.py`): Organisation → Constituency → Booth. People link to booths via `Assignment`
(many-to-many; one flagged `is_contact` per booth). There is deliberately no "Area" layer. Booth `number` is unique
per constituency and is the identifier shown in the UI. Leaders get constituencies through the
`leader_constituencies` table. Enums are stored as strings (`native_enum=False`), not native DB enums.

**Roles and scoping** — the core invariant:
- Three roles: `admin` (everything), `leader` (booths in their assigned constituencies), `field` (only their own booths).
- Every query for booths/tasks/issues/people/threads/audit must be filtered through `app/services/scope.py`
  (`scope.booth_ids(user)` returns a SELECT for `.in_()`; `get_booth`/`get_person` 404 if out of scope).
  Out-of-scope records return 404, not 403.
- Capabilities live in one table, `PERMISSIONS` in `app/security.py`; use `require_perm("...")` / `can(user, "...")`.
  The admin Permissions page renders that same table, so edit the table rather than documenting rules elsewhere.
- Route guards: `staff_required`, `admin_required`, `field_required` (all in `security.py`).

**Two UIs, one backend**:
- Leader/admin pages: one router per area in `app/routers/` (dashboard, booths, people, tasks, issues, messages,
  announcements, reports, admin), templates in `templates/leader/` and `templates/admin/`.
- Field app: everything under `/m` is in `app/routers/worker.py` with `templates/worker/`. It works on the "current
  booth" kept in `request.session["booth_id"]`. Field users can only touch tasks where they are the assignee (`my_task`).
- `app/routers/api/` is the JSON API at `/api/v1`, split by domain.

**Request plumbing** (`app/web.py`, `app/security.py`):
- Always render with `web.render()`. It injects user, flashes, csrf_token, and leader nav badge counts.
  POST handlers end with `web.redirect()` (303) and `web.flash()`.
- CSRF is enforced app-wide as a global dependency (`csrf_protect`). Every form needs a hidden `csrf_token`,
  and JS requests need an `X-CSRF-Token` header.
- Sessions are signed cookies. The session stores a fingerprint of the password hash, so changing a password logs
  out every session. Login throttling is in memory, per process.
- `get_current_user` stashes the DB session and user on `request.state` (used by `render`).

**Conventions**:
- All datetimes are stored as **naive UTC** (`timeutil.utcnow()`). Convert to the campaign timezone
  (`settings.timezone`, default Asia/Kolkata) only for display (`when`/`ago`/`clock` filters) or for "today"
  logic (`local_today()`, `day_start_utc()`).
- Record meaningful actions with `services.audit.log(db, actor, text, booth=, kind=)`. The caller commits.
  The audit log doubles as the live activity feed.
- Task state changes go through `routers.tasks.set_status`, which writes `TaskEvent` rows. The field router reuses it.
- Uploads (photos, voice notes) go through `services/uploads.py` into S3 when configured, otherwise
  `MEDIA_DIR`, with random names; both are served by `routers/media.py` after a scope check.
- Booth health score (`services/stats.py`) is computed for many booths in a few grouped queries. Keep it batched
  rather than per booth. The weights come from `SCORE_W_*` env vars.
- Messaging (`services/messaging.py`): each booth has one booth thread (created lazily); direct threads have two
  members. `ThreadMember.last_read_at` is the read marker for both kinds.

**Frontend (Next.js, `frontend/`)**:
- Stack and folder layout are defined in `DESIGN.md` (§1 libraries, §2 tokens, §5 folders). Don't duplicate them here.
  The theme is Jira/Atlassian-style (blue primary, flat white cards, small radii, labeled sidebar, lozenges).
- Organised by feature (`features/<feature>/{api.ts,hooks,components,types.ts}`). `page.tsx` is one line, components
  are JSX only, and all logic (API, state, handlers) lives in hooks. See DESIGN.md §5.
- **No barrel files.** Do not create `index.ts`/`index.tsx` re-export files. Import from the file that
  defines the symbol, e.g. `@/features/auth/hooks/useMe`, never `@/features/auth`.
- **`TODO.md` is the migration roadmap.** Pages are rebuilt one at a time in its order. Tick items off as they're done.
  The audit log page is intentionally not being rebuilt.
- The frontend talks to FastAPI over JSON at `/api/v1` (`app/routers/api/`). New endpoints go
  there and reuse the existing services (`scope`, `stats`, `messaging`, `audit`, `uploads`) and route guards. Don't
  re-implement business logic in TypeScript.
- Authorisation stays on the server: every endpoint filters through `services/scope.py` and checks `PERMISSIONS`.
  The frontend may hide things based on role, but never decides who can see what.
- Auth is the same session cookie: `GET /api/v1/csrf` gives the token, `POST /api/v1/auth/login|logout` manage the
  session (login shares `routers/auth.attempt_login` with the form login). Unsafe requests send `X-CSRF-Token`;
  `lib/api.ts` handles this. Hide actions using `permissions` from `/api/v1/me` (the server still enforces them).
- Display times in the campaign timezone. The API returns UTC.
- **Next.js 16 has breaking changes vs. older versions.** Read the relevant guide in
  `frontend/node_modules/next/dist/docs/` before writing Next.js code (see `frontend/AGENTS.md`).
- shadcn components here are built on **Base UI** (`@base-ui/react`), not Radix. Check the generated file in
  `components/ui/` for prop and `data-*` attribute names before using them.

**Config** (`app/config.py`): a minimal .env loader where real env vars win. DB connection comes from `AP_DB_*`,
and `DATABASE_URL` overrides it. `settings.validate()` refuses to start with the default SECRET_KEY when `DEBUG=0`.

## Tests

`tests/conftest.py` sets env vars *before* importing the app (SQLite temp DB, `PASSWORD_ITERATIONS=1000`), then
`drop_all`/`create_all` and `seed_demo()` once per session. So tests depend on the demo seed data (booth numbers,
phones), and the DB is shared across tests rather than reset per test. `TEST_DATABASE_URL` must name a database
ending in `_test`. Fixtures `anon`/`admin`/`leader`/`field` are logged-in `TestClient`s; use `client.form(url, data)`
for POSTs because it adds the CSRF token.

## Not built yet (README roadmap)

OTP login (currently phone + password with leader-issued temporary passwords), push notifications, offline queue
for photos and voice notes, Punjabi/Hindi UI, booth map, AI summaries.
