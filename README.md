# BoothOps

Field operations for an election campaign: booths, the people who cover them, tasks, issues, messaging,
announcements, daily updates, reports and a full audit log.

**Stack:** FastAPI · SQLAlchemy 2 · Alembic · Jinja2 templates · PostgreSQL.
The field app is a mobile web app (PWA) at `/m` that keeps working offline for text forms.

## Screenshots

![BoothOps staging dashboard showing the campaign overview and booth map](docs/screenshots/dashboard.webp)

The dashboard shows campaign totals and booth health at a glance.

| Booths | Tasks |
| --- | --- |
| ![Demo booth cards with health scores, staffing, and open work](docs/screenshots/booths.webp) | ![Demo task list with booth, assignee, priority, and status](docs/screenshots/tasks.webp) |
| Review booth coverage and spot open issues or staffing gaps. | Track assignments and filter work by status. |

The Booths and Tasks views show seeded demo data.

## Run it locally

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
touch .env                           # then set SECRET_KEY and DATABASE_URL or AP_DB_*
createdb booth_db                    # if the database does not exist yet
.venv/bin/python -m app.cli init-db  # create tables (Alembic migrations)
.venv/bin/python -m app.cli seed-demo   # optional sample data
```

`.env` is untracked; see `app/config.py` for every supported setting.

- **Backend** — `.venv/bin/python -m uvicorn app.main:app --reload` (run from the repository root, port 8000)
- **Frontend** — `npm run dev` (run from the `frontend` directory in a second terminal, port 3000)

Use `http://localhost:8000` for the legacy pages listed below. All demo accounts use `demo1234`.

| Role | Sign in | Sees |
|---|---|---|
| Super admin | `admin@boothops.demo` at `/admin/login` (phone `9000000001` is the legacy fallback) | everything, including accounts and CSV import |
| Leader | `9000000002` at `/login` | all 24 booths in Ludhiana |
| Field person | `9800000000` at `/login` | Harpreet Singh, Booths 14 & 15 (open on a phone, or narrow your browser) |

For a real deployment, skip `seed-demo` and run `python -m app.cli create-admin --email <admin@example.com>` instead.
The email is the admin-door sign-in; the phone stays available as the legacy fallback. Self-serve signup at
`/admin/signup` requires a recovery phone; it is stored as its last 10 digits, masked on the admin's own
account and omitted from the People list and search.
If you forget your password, use **Forgot password?** from either sign-in page. Enter the account's phone number
and a new password at `/forgot-password`; the form gives the same response for registered and unregistered numbers.
Admins return to the email sign-in, while staff return to the phone sign-in. A successful reset ends existing
sessions. Phone-only recovery means someone who knows a registered number can change its password; the reset
endpoint limits repeated attempts and records successful resets in the audit log. Add OTP before treating the
phone number as proof of ownership.

Run the backend tests with `.venv/bin/pytest -q`. They use a temporary SQLite database by default.
To use PostgreSQL, set `TEST_DATABASE_URL` to an empty disposable database whose name ends in `_test`.

## Database settings

The app connects to PostgreSQL using `AP_DB_HOST`, `AP_DB_PORT`, `AP_DB_NAME`, `AP_DB_USER` and
`AP_DB_PASSWORD`. Set them in `.env` or in the environment. If `DATABASE_URL` is set, it overrides them.

`DB_CONNECT_TIMEOUT_SECONDS` defaults to `10`. `DB_STATEMENT_TIMEOUT_MS` is unset by default; when set, the app
applies that timeout transaction-locally, adding one setup statement per transaction. For production, set the
timeout on the application database role instead, using a direct administrative connection:

```sql
ALTER ROLE boothops_app SET statement_timeout = '20s';
```

Reconnect existing application sessions after changing the role setting. Use the actual PostgreSQL role configured
for the app in place of `boothops_app`.

## Roles and scope

- **Super admin**: everything, including constituencies, accounts, CSV import and the permission matrix.
- **Leader**: the booths in the constituencies an admin gives them, and the field people working there.
- **Field person**: only the booths they are assigned to. One person can cover any number of booths.

All scoping goes through `app/services/scope.py`. The permission matrix lives in `app/security.py`
(`PERMISSIONS`). Edit that table when changing role capabilities.

## Project layout

```
app/
  main.py            app factory, middleware, error pages
  config.py          settings from environment / .env
  models.py          database tables
  security.py        passwords, sessions, CSRF, roles & permission matrix
  services/          scope (who sees what), stats (booth health score), messaging, audit, uploads
  routers/           one module per area: dashboard, booths, people, tasks, issues, messages,
                     announcements, reports, admin, worker (/m), media, api (/api/v1)
  templates/         leader/, admin/, worker/, auth/
  static/            app.css, app.js (offline queue), sw.js (service worker), manifest.json
alembic/             migrations: after changing models run
                     `alembic revision --autogenerate -m "..."` then `python -m app.cli init-db`
```

## Add a modal

1. Build the dialog content as a standalone client component. Keep form data in a shared React Query key and show loading within the form.
2. Add its typed props to `frontend/src/lib/modal-store.ts` and its dynamic import to `frontend/src/lib/modal-registry.ts`; render it in the existing `ModalHost` in `frontend/src/components/layout/ModalHost.tsx`.
3. Call `useModalStore().open(name, props, trigger)` from each button or card, and call `preloadModal(name)` on hover and focus. Close through the store without navigating.

## Booth health score

Five components (activity recency, task completion, issue resolution, coverage, daily updates) are
weighted 25/25/20/15/15 by default. Change the weights with the `SCORE_W_*` env vars. A score of 75 or
more is *Good*, 50–74 is *Attention*, and below 50 is *Critical*.

## Production

- `docker compose up --build` runs the app with PostgreSQL. Set a real `SECRET_KEY` and `DEBUG=0`.
- Put it behind HTTPS (nginx, Caddy, or a platform load balancer). With `DEBUG=0`, session cookies are
  HTTPS-only.
- Uploaded photos and voice notes go to S3 when `S3_BUCKET` + keys are set, otherwise to
  `MEDIA_DIR`. On a single server, put `MEDIA_DIR` on a persistent volume.
- Login throttling is in memory, one counter per process. With several workers or servers, move it to
  Redis.
- The JSON API is at `/api/v1`, with interactive docs at `/api/docs` when `DEBUG=1`.

## Not built yet

- SMS or WhatsApp OTP login. Today admins use email + password and staff use phone + password; leaders hand out temporary passwords.
- Push notifications.
- Offline queuing for photos and voice notes. Text forms already queue.
- Punjabi and Hindi interface text.
- Booth map, voice transcription and AI summaries (Phase 3).
