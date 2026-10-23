# BoothOps — Product Requirements

Field operations for an election campaign. BoothOps keeps track of every polling booth (and the village
around it), who is covering it, what work has been given out, what problems came back, and everything
people said — so a campaign office can see the state of the ground on one screen.

---

## 1. What it is

A campaign runs across many constituencies. Each constituency has polling booths. Each booth sits in a
village and needs people on the ground: someone to visit, hand out tasks, collect updates, and report
anything that goes wrong.

BoothOps is the tool that tracks all of that. Staff working in the office (leaders, admins) see the whole
picture on a desktop. Field workers out in the villages use a simple phone app, which keeps working when
the network drops.

The single number staff look at most is the **booth health score** — a 0–100 rating of how well a booth
is being covered, combining recent activity, tasks, issues and daily updates.

---

## 2. Who uses it

| Role | Who they are | What they see |
|---|---|---|
| **Admin** | Super admin / campaign office | Everything in their own organisation, plus the admin panel: organisation, accounts, CSV import, permissions. Created by signup or the CLI, not from the People page |
| **Leader** (supervisor) | Constituency in-charge | The booths in the constituencies an admin gives them, and the field people working there. In a tenant workspace they are automatically bound to its single constituency |
| **Field** | Volunteer / field worker | Only the booths they are personally assigned to, on a phone. A booth always belongs to their own organisation |

An admin is a leader with extra powers; a leader is a field person who can also plan. Admins sign in at
`/admin/login` with an **email and password** (the email is matched case-insensitively); legacy admin
accounts can still use their phone at `/login`. Supervisors (leaders) and field workers sign in at `/login`
with a **phone number and password**. Passwords must be at least 8 characters. A tenant admin can create only supervisors and field workers, and
every new account stays in the caller's organisation. Admins and leaders hand out temporary passwords to
new field people.

Every new admin also supplies a **recovery phone** at signup. It is stored as its last 10 digits and is
used only to recover a forgotten password. Only the last two digits are shown on the admin's own account;
it is omitted from the People page and search. Staff accounts keep their full phone for sign-in.

All "who can see what" rules pass through one place in the code, so the documentation and the live app
cannot drift apart.

---

## 3. How it's built (in plain words)

- **Two apps, one backend.**
  - A **desktop web app** for office staff (leaders and admins).
  - A **mobile web app (PWA)** for field workers, at `/user`. It installs to the phone home screen and
    can fill in text forms while offline.
- **Frontend:** Next.js (React). Runs on port 3000 in development.
- **Backend:** FastAPI, a JSON API under `/api/v1`. Runs on port 8000. All business rules live here.
- **Database:** SQLite for local work and tests; PostgreSQL in production.
- **Files:** photos and voice notes are stored on disk in a media folder (swappable for cloud storage).
- **The browser only ever talks to the frontend port.** The frontend proxies API and media calls to the
  backend, so login cookies stay on one origin.

---

## 4. Data model (plain words)

Fourteen things are stored. In order of how they fit together:

**Structure**
- **Organisation** — the campaign itself. Holds constituencies.
- **Constituency** — an election area. Holds booths.
- **Booth** — one polling booth. Has a number (unique within its constituency), a village, a polling
  location and an elector count. Booth number is the identifier used everywhere.
- **User** — a person: admin, leader or field. Has an email (admin login), an optional phone (staff login, or
  the admin's recovery phone), a password, and an active flag. One email owns one account.

**Links**
- **Assignment** — joins a person to a booth. One person can cover many booths; one booth can have many
  people. Exactly one person per booth can be marked the **contact** (the main responsible person).
- **Leader→Constituency** — which constituencies a leader oversees.

**Work**
- **Task** — something to do at a booth: a title, instructions, a priority, a due date, an assignee and a
  status (pending / in-progress / done). Overdue is derived, not stored.
- **TaskEvent** — the history of a task: created, started, progress (with photo), completed, reopened,
  extended, reassigned, note. This is the task's timeline.
- **Issue** — a problem reported from the ground. Has a kind, a priority, a status (open / acknowledged /
  resolved / dismissed), free text, and optionally a photo, a voice note and GPS coordinates. An issue can
  be linked to the task that blocked it and to a follow-up task that was raised to fix it.
- **DailyUpdate** — one per person, per booth, per day: a summary, how many households were visited, and
  whether a problem was flagged. Feeds the health score.

**Communication**
- **Thread** — a conversation. Either a **booth thread** (everyone assigned to the booth plus its leaders)
  or a **direct thread** (two people).
- **Message** — one message in a thread, with a sender and a time. Thread membership also records the last
  read time, which drives unread counts.
- **Announcement** — an office-wide or booth-specific notice, with a priority and options to require
  acknowledgement and to target contacts only. **Acknowledgement** records who has read and confirmed it.

**Everything else**
- **AuditLog** — every meaningful action, kept for the record. Doubles as the live activity feed on the
  dashboard and the activity shown on a field person's own page.

### Tenancy

The **organisation** is the tenant boundary. Every user belongs to exactly one organisation, and every
constituency belongs to one organisation. An organisation with `is_tenant = true` is a customer workspace;
the seeded demo organisation keeps `is_tenant = false` and its multi-constituency behaviour.

Admins see only their own organisation. Booth, person, constituency, task, audit and account queries
compose the caller's organisation with the existing role scope. A cross-tenant ID returns **404**, never
403, so another workspace's records cannot even be probed for existence.

---

## 5. Pages

Create and detail dialogs open over the current page without changing its URL. Bookmarked URLs for former
modal pages redirect to a list or parent page; task-detail URLs redirect to the list with `?task=ID`, which
opens the same scoped task dialog.

### 5.1 Shared / sign-in

| Route | Page | What it shows |
|---|---|---|
| `/login` | Staff login | Phone number + password for leaders and field workers. Throttled after repeated failures. |
| `/admin/login` | Admin login | Email + password, matched case-insensitively. Lands on the dashboard. |
| `/admin/signup` | Admin signup | Name, recovery phone, email, password (at least 8 characters) and constituency; creates the workspace and its first admin. |
| `/account/password` | Old password URL | Redirects to `/account`; Change password opens there as a dialog. |
| `/user/password` | Old password URL | Redirects to `/user/me`; Change password opens there as a dialog. |

### 5.2 Field app — phone (`/user/*`)

For field workers. Only their own booths, tasks and messages appear.

| Route | Page | What it shows |
|---|---|---|
| `/user` | Home | Greeting, day streak, announcements awaiting your acknowledgement, badge counts. |
| `/user/tasks` | My tasks | The tasks assigned to you, with overdue ones flagged. |
| `/user/tasks/{id}` | Old task-detail URL | Redirects to `/user/tasks?task=ID` and opens the scoped task dialog. |
| `/user/report` | Old report URL | Redirects to `/user`; Report an issue opens there as a dialog. |
| `/user/booths` | My booths | The booths you are assigned to. |
| `/user/daily` | Old daily-update URL | Redirects to `/user`; Daily update opens there as a dialog. |
| `/user/announcements` | Announcements | Updates for assigned booths; publish to own booths and acknowledge received posts. |
| `/user/messages` | Messages | Every thread (booth and direct), unread first. Opened from the sidebar; the top-bar icon and phone tab still show the same list in a popover. |
| `/user/messages/{id}` | Thread | Read and reply to one conversation. |
| `/user/me` | Me | Your profile: name, role, assigned booths, recent activity. |
| `/user/offline` | Offline | Shown when the network is down; text forms queue and send when you reconnect. |

### 5.3 Staff app — desktop (leader / admin)

Staff pages are gated by permission, so a leader sees fewer items than an admin.

| Route | Page | What it shows |
|---|---|---|
| `/dashboard` | Dashboard | Greeting, key numbers (booths, people, activity today), health tiles (good / attention / critical / unassigned), "needs your attention" list, open-issue stats, and a live activity feed. |
| `/booths` | Booth list | All booths in scope, filtered by health. |
| `/booths/{id}` | Booth detail | One booth: health score, the people covering it, its tasks and its issues. |
| `/people` | People | One place to manage a person. An **admin** sees every account (role tiles, role tabs, Create account, reset password, deactivate, edit constituencies). A **leader** sees the field people in scope, with their booth coverage and task progress. |
| `/people/{id}` | Person detail | A field person: their assignments, active toggle, reset password. |
| `/assign` | Assign | Put a person on one or more booths (and set who is the contact). |
| `/tasks` | Task list | Tasks in scope, by status and priority. |
| `/tasks/new` | Old new-task URL | Redirects to `/tasks`; Create task opens from the current page as a dialog. |
| `/tasks/{id}` | Old task-detail URL | Redirects to `/tasks?task=ID` and opens the scoped task dialog. |
| `/issues` | Issue board | Issues in scope, by status. |
| `/issues/{id}` | Issue detail | Acknowledge, resolve, dismiss, reopen, or raise a follow-up task ("ask"). |
| `/messages` | Messages | Inbox of threads on the left, the open conversation on the right. |
| `/messages/new` | Old new-message URL | Redirects to `/messages`; New message opens from the current page as a dialog. |
| `/announcements` | Announcements | Past announcements and their acknowledgement status; create new ones. |
| `/announcements/new` | Old new-announcement URL | Redirects to `/announcements`; New announcement opens from the current page as a dialog. |
| `/reports` | Reports | Analytics across scope, with CSV export for booths and people. |
| `/account` | My account | Your name, phone (masked to the last two digits for admins), role, campaign, assigned booths, and a link to change password. |
| `/account/password` | Old password URL | Redirects to `/account`; Change password opens there as a dialog. |

### 5.4 Staff app — admin only

Visible only to admins.

| Route | Page | What it shows |
|---|---|---|
| `/admin` | Organisation | The organisation and its constituencies. |
| `/admin/permissions` | Permissions | The permission matrix, rendered live from the code. |
| `/admin/roadmap` | Build phases | The build-phase roadmap. |

**Import** is not a standalone menu item: the Booths page's *Import CSV* button opens the two import cards
(Booths CSV, People CSV) in a modal over the list. The old `/admin/import` URL redirects to `/booths`.
Creating accounts, resetting passwords and assigning leaders to constituencies all live on the
single `/people` page above; the old `/admin/users` URL simply redirects there.

---

## 6. Permissions

Thirteen capabilities control what each role can do. A value like "Own booths" or "Own scope" means the
action is allowed, but only on the data that person can already see.

| Capability | Admin | Leader | Field |
|---|---|---|---|
| View booths | All | Own constituencies | Own booths |
| Create task | Yes | Yes | No |
| Complete task | Yes | Yes | Own tasks |
| Assign person to booths | Yes | Yes | No |
| Report issue | Yes | Yes | Yes |
| Resolve issue | Yes | Yes | No |
| Send message | Yes | Yes | Yes |
| Publish announcements | Yes | Yes | Own booths |
| View analytics | Yes | Own scope | No |
| Export data | Yes | Own scope | No |
| View audit log | Yes | Own scope | No |
| Manage users & roles | Yes | No | No |
| Import booths & people | Yes | No | No |

The left-hand menu on the staff app is built from this table: no permission, no menu item.

---

## 7. Key flows

**A field worker reports a problem.**
1. The worker opens Report issue, adds text and a photo, and submits (works offline too).
2. The issue lands on the Issues board, scoped to the leaders over that booth.
3. A leader opens it, acknowledges it, then either resolves it with a note, dismisses it, or raises a
   follow-up task ("ask") for someone to fix it.
4. The resolution, and who did it and when, is recorded.

**Assigning a person to booths.**
1. A leader or admin opens Assign, picks a person, and ticks the booths.
2. One booth can be marked as that person's contact booth.
3. The person immediately sees those booths in their phone app, and they appear under the booth's people.

**A task, end to end.**
1. Staff create a task for a booth, with instructions, a priority and a due date.
2. The assignee starts it, posts progress (optionally a photo), and marks it complete.
3. Leaders can extend the due date, reassign it, or add a note. Every step is on the task timeline.
4. A task left past its due date shows as overdue everywhere, and pulls the booth's health score down.

**Daily updates feed the health score.**
1. A field worker logs a daily update for a booth: summary, households visited, problem or not.
2. Updates are one of the five things that make up the booth's health score.
3. The dashboard's health tiles and attention list are built from those scores.

---

## 8. Booth health score

Each booth gets a 0–100 score from five weighted parts:

| Part | Weight | Meaning |
|---|---|---|
| Activity | 25% | How recently something happened at the booth |
| Tasks | 25% | How well tasks are being completed |
| Issues | 20% | How well issues are being resolved |
| Coverage | 15% | Whether people are assigned |
| Updates | 15% | Whether daily updates are coming in |

Bands: **75+ Good**, **50–74 Attention**, **below 50 Critical**. The weights are configurable per campaign.

---

## 9. Not built / out of scope

- **Audit log page** — dropped from the UI on purpose. The data is still recorded and used by the
  dashboard's activity feed and the field app's profile page.
- **SMS / WhatsApp OTP login** — admins use email + password and staff use phone + password today.
- **Push notifications** — none.
- **Offline photos and voice notes** — only text forms queue offline.
- **Punjabi / Hindi interface text** — English only.
- **Booth map, voice transcription, AI summaries** — planned for a later phase.
- **Docker packaging of the frontend** — the backend has Docker support; the frontend service is not yet
  in the compose file.
