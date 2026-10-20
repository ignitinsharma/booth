# AWS uploads — end-to-end specification

Status: **partially implemented.** The base S3 wiring already exists in the working tree (uncommitted);
the direct-upload flow (tickets, `uploads` table, verification, frontend helper) is still to build.
Bucket: `hb-332250068292-ap-south-1-an`, region `ap-south-1`.

This file is the single source of truth for how photos and voice notes move from a field phone to storage
and back. Update it in the same change as any upload code.

---

## 0. Current state (before Phase 2 starts)

### 0.1 Already in the working tree (uncommitted)

| Area | What exists | Where |
|---|---|---|
| Storage relay | `save()` writes a multipart file to S3 (`put_object`) when configured, else `MEDIA_DIR`; server-generated `32-hex + ext` name | `app/services/uploads.py` |
| Read path | `/media/{name}` does the scope check first, then local `FileResponse`, else a 307 to a presigned GET (TTL **3600 s**, hardcoded) | `app/routers/media.py` |
| Config | `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PREFIX`, `MAX_UPLOAD_MB`; `settings.s3_enabled` | `app/config.py:42-47,62-64` |
| Dependency | `boto3>=1.35` | `requirements.txt` |
| Tests | forced `S3_BUCKET=""` so the suite never touches the bucket | `tests/conftest.py:12` |
| Docs | S3 noted in the README and CLAUDE.md | `README.md`, `CLAUDE.md` |
| Credentials | real-looking key pair in `.env` (not tracked) — **rotate before enabling direct uploads** (§5.1) | `.env` |

Gaps between that code and this spec:

- `presigned_url()` hardcodes 3600 s; this spec uses `S3_GET_EXPIRY_SECONDS=300`.
- `save()` has no magic-byte check and only accepts an `UploadFile` (no ticket/complete flow).
- `S3_PREFIX` is not normalized or validated at startup.
- `.env.example` is absent; restore it as the tracked template (done alongside this doc).

### 0.2 Not built yet

`Upload` model + Alembic revision · `/api/v1/uploads/*` router · `ticket/complete/cancel/claim` ·
`UPLOAD_MODE` + quota settings · `check-s3` and `cleanup-uploads` CLI · magic-byte checks ·
frontend `features/field/uploads.ts` · `upload_id` attach fields · offline-queue 410 handling.

### 0.3 Current client flow (what ships today)

Field actions upload media **when the file is picked**, so submitting only attaches an id:

```
pick photo/stop recording → uploadFile(purpose, file, ctx)  (ticket → S3 → complete)
Send                      → FormData{note, upload_id}       → task update / issue create
```

Replacing a file while its upload is in flight cancels the stale upload (`DELETE /uploads/{id}` on arrival),
and leaving the page does the same. A submit re-uploads only if the file is missing, failed, or was recorded
for a different booth.

The offline queue is text-only: `toBody()` throws `NeedsSignalError` when a form value is a `File`
(`frontend/src/features/field/offline/queue.ts`). Media therefore requires signal today — unchanged in v1.

Rendering already reads `/media/<name>`: `features/tasks/components/TaskHistory.tsx:36-40` (image) and
`features/issues/components/IssueDetailScreen.tsx:105-114` (image + `<audio>`).

---

## 1. Goal & non-goals

**Goal:** field users upload task photos, issue photos and voice notes **directly to S3** using short-lived
presigned POSTs, then attach the uploaded object to a task/issue through a server-verified upload record.
No public bucket, no client-chosen keys, no client-chosen attachment names, no unauthorized DB writes.

**Non-goals for v1:** offline media queue, malware scanning, EXIF/GPS stripping, HEIC transcoding,
CloudFront, image resizing. Each has a named upgrade point in §15.

---

## 2. Decisions

| Decision | Choice | Why |
|---|---|---|
| Upload path | **Presigned POST direct to S3** | Browser → S3; the backend never relays 10 MB files |
| Pending location | `uploads/pending/<name>` | Lifecycle can expire the whole prefix |
| Final location | `uploads/media/<name>` | Lifecycle never touches confirmed media |
| Filename | `32-hex + extension`, server-generated | Same shape as existing rows and local mode |
| Attach | `upload_id` form field; server claims it | No client-supplied paths or names |
| Fallback | `UPLOAD_MODE=server` = current relay (`save()`) | Kill switch, tests, local dev |
| Read path | `/media/{name}` scope check → 307 to a 300 s presigned GET | Authorization stays server-side |
| Verification | `head_object` size/type/metadata + range-GET magic bytes | S3 stores what the policy allowed; the app checks what it claims |
| Upload table | New `uploads` table | pending/confirming/confirmed/attached lifecycle, quotas, audit |
| Offline media | Deferred | Text-only queue stays; photos/voice still need signal |
| Versioning | **Enabled**; noncurrent versions expire after **30 days** | Recover accidental deletes cheaply (decided) |
| Unreferenced media | **Deleted after 7 days** | Bounded storage; attached media is kept forever (decided) |
| Quotas | DB-backed daily count + bytes, plus a pending-ticket cap | 2+ workers make in-memory limits unreliable |

---

## 3. Target flow

```
Field app                    FastAPI                          S3
   |  POST /api/v1/uploads/ticket  |                            |
   |----------------------------->| auth + role + task/booth   |
   |                              | quota + type/size check    |
   |                              | INSERT upload (pending)    |
   |                              | generate presigned POST -->|
   |<-- url + fields -------------|                            |
   |                                                           |
   |  multipart POST (fields + file last) -------------------->|
   |<-- 204 ---------------------------------------------------|
   |                                                           |
   |  POST /api/v1/uploads/{id}/complete                       |
   |----------------------------->| head_object -------------->|
   |                              | size/type/metadata check   |
   |                              | range GET 32 bytes ------->|
   |                              | magic-byte check           |
   |                              | copy pending -> media ---->|
   |                              | delete pending ----------->|
   |                              | status = confirmed         |
   |<-- {name, url} --------------|                            |
   |                                                           |
   |  POST /api/v1/m/tasks/{id}/update   (upload_id)           |
   |  POST /api/v1/m/issues              (photo_upload_id,…)   |
   |----------------------------->| claim + write DB row       |
```

`UPLOAD_MODE=server` replaces the first three steps: the ticket returns `mode:"server"` and
`upload_url=/api/v1/uploads/{id}/file`; the client posts the file there and the server calls `save()`.

---

## 4. Access model (the security contract)

| Actor | May do | Must not do |
|---|---|---|
| Field user | Ticket for their own assigned task photo; ticket for photo/voice on their own booth; read media for tasks/issues in scope | Ticket for another booth/task; attach another user's upload; choose an S3 key |
| Leader/admin | Read media in scope (existing behavior) | Create field uploads unless they also hold the field permission |
| Browser | Possess one presigned POST for one exact key, 15 min; follow one presigned GET for 5 min | List the bucket, delete objects, overwrite other keys, change metadata |
| App IAM principal | Put/Get/Delete under `uploads/pending/*` and `uploads/media/*`; List only for reconcile | Any other bucket/prefix; IAM/admin actions |
| Anonymous | Nothing | The bucket is private, TLS-only, no public ACLs |

Authorization order: session → role/permission → task/booth scope → upload ownership/purpose → single-use claim.
S3 additionally enforces the exact key, content type, size range and upload-id metadata via the POST policy.

---

## 5. AWS setup (do this before Phase 2 code)

### 5.1 Credentials

1. Rotate the access key currently sitting in `.env`. Stop using the console user for app access.
2. Create IAM user `boothops-uploads` (programmatic only) with the policy below; put the new key in `.env` only.
3. Change the console password and enable MFA on the console user.
4. Verify: `aws sts get-caller-identity` (or the `check-s3` CLI once built).

### 5.2 IAM policy (least privilege)

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PendingObjects",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::hb-332250068292-ap-south-1-an/uploads/pending/*"
    },
    {
      "Sid": "MediaObjects",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::hb-332250068292-ap-south-1-an/uploads/media/*"
    },
    {
      "Sid": "ListForReconcile",
      "Effect": "Allow",
      "Action": ["s3:ListBucket"],
      "Resource": "arn:aws:s3:::hb-332250068292-ap-south-1-an",
      "Condition": {
        "StringLike": {"s3:prefix": ["uploads/pending/*", "uploads/media/*"]}
      }
    }
  ]
}
```

No `s3:*`, no other buckets, no IAM, no STS. The browser never uses these credentials; presigned URLs
are signed by the app.

### 5.3 Bucket hardening

Already on: Block Public Access (all four), SSE `AES256`, BucketOwnerEnforced. Add:

- **TLS-only bucket policy:** deny `aws:SecureTransport=false`.
- **CORS:** exactly the real app origins. Include `http://localhost:3000` for dev, and the LAN origin
  (e.g. `http://192.168.x.x:3000`) **only if phones reach the dev server that way** — otherwise direct
  uploads fail at preflight on the LAN.
- **Versioning:** enabled; expire noncurrent versions after 30 days.
- **Lifecycle:**
  - `uploads/pending/` → expire current objects after 1 day.
  - abort incomplete multipart uploads after 1 day (POST is single-part; harmless).
  - `uploads/media/` → do not expire. Optional: transition to STANDARD_IA after 90 days.
- **Retention of unreferenced media:** the app's `cleanup-uploads` command deletes objects/media files
  older than 7 days that no `Issue.attachment`, `Issue.voice` or `TaskEvent.attachment` references
  (decided). Attached media is never deleted by the app.

Verify: an unsigned public GET is 403; plain HTTP is denied; a cross-origin POST from an unlisted origin
fails preflight.

CORS config:

```json
{
  "CORSRules": [{
    "AllowedOrigins": ["http://localhost:3000", "https://<production-origin>"],
    "AllowedMethods": ["POST", "GET", "HEAD"],
    "AllowedHeaders": ["content-type", "x-amz-*"],
    "ExposeHeaders": ["ETag", "x-amz-request-id"],
    "MaxAgeSeconds": 3000
  }]
}
```

Replace `<production-origin>` at deploy time. No wildcard origin in production.

### 5.4 Presigned POST policy (generated by the app)

```python
s3.generate_presigned_post(
    Bucket=bucket,
    Key=f"uploads/pending/{name}",
    Fields={
        "Content-Type": content_type,
        "x-amz-server-side-encryption": "AES256",
        "x-amz-meta-upload-id": str(upload.id),
        "x-amz-meta-user-id": str(user.id),
    },
    Conditions=[
        {"Content-Type": content_type},
        {"x-amz-server-side-encryption": "AES256"},
        {"x-amz-meta-upload-id": str(upload.id)},
        {"x-amz-meta-user-id": str(user.id)},
        ["content-length-range", 1, max_bytes],
    ],
    ExpiresIn=settings.s3_put_expiry_seconds,   # 900
)
```

Notes:

- Passing `Key=` makes boto3 add an exact-match `key` condition; the ticket cannot be reused for another key.
- Do **not** add an `acl` field: ACLs are disabled by BucketOwnerEnforced.
- `Content-Type` must be the **normalized** type (no `;codecs=…`), or the browser part will not match and S3
  returns 403 (§11-A2).
- S3 answers a successful POST with **204** by default.

---

## 6. Data model

New table `uploads` in `app/models.py`; one Alembic revision. All timestamps are **naive UTC**
(`timeutil.utcnow()`), matching the rest of the schema — not timezone-aware.

| Column | Type | Notes |
|---|---|---|
| `id` | int PK | |
| `name` | String(64), unique | `<32 hex>.<ext>`; same value stored in `TaskEvent.attachment` / `Issue.attachment` / `Issue.voice` |
| `purpose` | String(20) | `task_photo`, `issue_photo`, `issue_voice` |
| `content_type` | String(64) | server-derived from the extension |
| `size_bytes` | int | declared at ticket, verified at complete |
| `status` | String(16) | `pending`, `confirming`, `confirmed`, `attached`, `expired` |
| `uploaded_by_id` | FK users, not null | |
| `booth_id` | FK booths, nullable | issue purposes |
| `task_id` | FK tasks, nullable | task photos |
| `task_event_id` | FK task_events, nullable, `SET NULL` | set on attach |
| `issue_id` | FK issues, nullable, `SET NULL` | set on attach |
| `created_at` | DateTime (naive UTC) | |
| `confirmed_at` | DateTime (naive UTC), nullable | |
| `attached_at` | DateTime (naive UTC), nullable | |
| `expires_at` | DateTime (naive UTC) | pending compliance window (1 day) |

Indexes: unique `name`, `(uploaded_by_id, created_at)`, `status`.
No change to existing attachment columns; existing names are already `32 hex + ext`.
Migration uses batch mode for SQLite (already configured in `alembic/env.py`).

---

## 7. Config additions (`app/config.py`, `.env`, `.env.example`)

```
UPLOAD_MODE=auto                 # auto | direct | server
S3_PREFIX=uploads/               # normalized: no leading slash, no "..", trailing slash required
S3_PUT_EXPIRY_SECONDS=900
S3_GET_EXPIRY_SECONDS=300
UPLOAD_DAILY_COUNT=100
UPLOAD_DAILY_MB=500
UPLOAD_MAX_PENDING_PER_HOUR=20
```

`MAX_UPLOAD_MB=10` remains the per-file cap in both modes.

- `auto` = direct when `s3_enabled`, otherwise server (disk). Tests and local dev run in `server` mode.
- `direct` without S3 configured must **fail at startup or ticket time** (400/503) rather than silently
  falling back — an operator who chose `direct` wants to know storage is misconfigured.
- Normalize `S3_PREFIX` in `Settings.__init__`: strip leading `/`, reject `..`, ensure exactly one trailing `/`.
- `.env.example` is a tracked template and is **not** read by code; only `.env` is. Keep both in sync.

---

## 8. Backend changes

### 8.1 `app/services/uploads.py`

Existing pieces to keep: `ALLOWED`, `CONTENT_TYPES`, lazy `s3_client()`, `_safe()`, `path_for()`, `save()`.

Add:

- `PURPOSES`: purpose → (`image`/`audio`, `task`/`booth`).
- `NAME_RE = re.compile(r"^[0-9a-f]{32}\.(jpg|jpeg|png|webp|heic|mp3|m4a|ogg|wav|webm|aac)$")`.
  `_safe()` additionally requires `NAME_RE` (blocks `/`, `\`, `..`, dotfiles and arbitrary keys).
- `key(name, area)` → `f"{prefix}{area}/{name}"`; `area` ∈ `pending`, `media`.
- `new_name(ext)` → `secrets.token_hex(16) + ext`.
- `content_type_for(name)` → map from extension; reject unknown.
- `normalize_content_type(raw)` → `raw.split(";")[0].strip().lower()`; unknown → 400.
- `check_magic(content_type, head: bytes)` → signatures for JPEG, PNG, WEBP, HEIC, MP3, M4A, OGG, WAV,
  WEBM, AAC (32 bytes is enough; HEIC needs the `ftyp` brand at offset 4).
- `ticket(db, user, purpose, task/booth, content_type, size)`:
  - validate purpose, role and scope;
  - derive the extension from the declared content type (there is no client filename to trust);
  - validate `1 ≤ size ≤ MAX_UPLOAD_MB`;
  - enforce daily count/bytes and the pending-ticket cap via DB aggregate;
  - insert `Upload(status="pending")`, `db.flush()`;
  - generate the presigned POST (or return `mode:"server"` + `upload_url`);
  - commit; return `{id, mode, url, fields?, upload_url?, expires_at}`.
- `complete(db, user, upload_id)`:
  - load row; 404 if missing or not the owner;
  - if `confirmed`/`attached` → return the name (idempotent);
  - conditional `UPDATE … SET status='confirming' WHERE id=:id AND status='pending'`; an empty rowcount →
    re-read → return the name if confirmed, else 409;
  - S3 disabled (server mode): the row is confirmed by `/file`, so a still-`pending` row means the file
    never arrived → 409;
  - `head_object(pending)`: must exist, `ContentLength == size_bytes`, `ContentType == content_type`,
    metadata `upload-id`/`user-id` must match;
  - range GET the first 32 bytes → `check_magic`;
  - if the final key is missing, `copy_object(..., MetadataDirective="REPLACE", ContentType=…,
    ServerSideEncryption="AES256")`; then delete pending;
  - set `status='confirmed'`, `confirmed_at`, actual size; commit;
  - on S3/validation failure: reset to `pending` (or `expired` past the window) and return 400/409/502
    without leaking S3 details.
- `cancel(db, user, upload_id)`: idempotent; `pending`/`confirming`/unattached `confirmed` → `expired`
  (best-effort delete of the pending object); `attached` → 409.
- `claim(db, user, upload_id, purpose, task=None, booth_id=None)`:
  - owner, purpose and binding match; the caller re-checks scope at attach time;
  - already attached, still uploading or expired → 409/410; no silent reuse;
  - set `attached` + `attached_at`; return the row (its `.name` is the stored name).
- `mark_attached(db, upload, task_event_id=None, issue_id=None)`: record what it ended up on, after the
  event/issue has an id.
- `save()` (server mode) gains magic-byte validation and writes to `key(name, "media")`.
- `presigned_url(name)` uses `S3_GET_EXPIRY_SECONDS` and sets `ResponseContentType`,
  `ResponseContentDisposition=inline; filename="<name>"`, `ResponseCacheControl=private, max-age=300`.

`_client` stays a module global behind `s3_client()` so tests monkeypatch `uploads.s3_client` with a fake.

### 8.2 `app/routers/uploads.py` (new)

Mount it in `app/main.py`'s router loop alongside `media` and `api`.

| Method | Path | Body | Result |
|---|---|---|---|
| POST | `/api/v1/uploads/ticket` | JSON `{purpose, content_type, size, task_id?, booth_id?}` | `{id, mode, url, fields?, upload_url?, expires_at}` (`upload_url` is `/uploads/{id}/file`; the frontend wrapper adds `/api/v1`) |
| POST | `/api/v1/uploads/{id}/file` | multipart `file` | `{name, url}` (server mode only; stores locally or to S3 and marks confirmed) |
| POST | `/api/v1/uploads/{id}/complete` | `{}` | `{name, url}` |
| DELETE | `/api/v1/uploads/{id}` | | 204 |

All require login + field permission. `ticket`, `complete` and `cancel` are CSRF-protected by the existing
global dependency; `/file` uses the existing multipart handling.

Errors: 400 bad type/size/purpose, 403 scope, 404 not yours, 409 wrong state, 410 expired, 413 too large,
429 quota, 502 S3 failure.

### 8.3 Attach without breaking old clients

Keep the existing multipart endpoints and add optional form fields:

- `POST /api/v1/m/tasks/{id}/update` (`api.py:1540`): add `upload_id: int | None = Form(None)`.
  Reject `photo` + `upload_id` together with 400. If `upload_id`: `claim(..., "task_photo", task=task)`
  then `mark_attached(task_event_id=…)`; else legacy `uploads.save()`.
- `POST /api/v1/m/issues` (`api.py:1571`): add `photo_upload_id`, `voice_upload_id: int | None = Form(None)`.
  Same either/or rule per file. Claim each against the booth, then set `Issue.attachment` / `Issue.voice`.
- After creating the `TaskEvent`/`Issue`, `db.flush()` then `mark_attached` with the new IDs, so a lost
  response can be retried idempotently.
- Scope is re-checked inside `claim()`, not just at ticket time (a task may be reassigned in between).
- The multipart path remains for the current Next.js client and the online branch of the offline queue.
  Remove it only after a deprecation window, and only when no client sends files to these endpoints.

### 8.4 `app/routers/media.py`

- Keep the DB scope check; never issue a URL for an unreferenced name — an `uploads` row alone is **not**
  enough. Only `Issue.attachment`, `Issue.voice` and `TaskEvent.attachment` count.
- Local file first (legacy uploads), then presigned S3 GET.
- Presigned GET TTL 300 s; `ResponseContentType` from the extension,
  `ResponseContentDisposition=inline; filename="<name>"`, `ResponseCacheControl=private, max-age=300`.
- Redirect response headers: `Cache-Control: private, max-age=60`, `Referrer-Policy: no-referrer`,
  `X-Content-Type-Options: nosniff`.
- Never log the signed URL (the query string contains credentials).
- If neither local nor S3 has it: 404.

### 8.5 `app/cli.py`

- `check-s3`: `head_bucket`, then put/get/delete a tiny `uploads/_healthcheck` object.
- `cleanup-uploads`:
  - reset stale `confirming` rows older than 15 min to `pending`;
  - mark pending rows past `expires_at` as `expired`;
  - list `uploads/media/` and `MEDIA_DIR`; delete objects/files older than 7 days that no
    `Issue.attachment`, `Issue.voice` or `TaskEvent.attachment` references (reconcile);
  - delete `expired` rows older than 30 days.
- Run daily via cron/Task Scheduler. Lifecycle is the backstop for pending objects.

---

## 9. Frontend changes

### 9.1 `frontend/src/features/field/uploads.ts` (new, ~60 lines)

```ts
async function uploadFile(purpose, file, ctx) {
  const ticket = await api.post("/uploads/ticket", {
    purpose, content_type: contentType(file), size: file.size, ...ctx,
  });

  if (ticket.mode === "direct") {
    const form = new FormData();
    for (const [k, v] of Object.entries(ticket.fields)) form.append(k, v);
    form.append("file", file);                    // must be last
    // cross-origin: no session cookie, no CSRF header
    const res = await fetch(ticket.url, { method: "POST", body: form, credentials: "omit" });
    if (!res.ok) throw new UploadError("Could not reach storage", res.status);
  } else {
    const form = new FormData();
    form.append("file", file);
    await api.post(ticket.upload_url, form);      // same-origin; api wrapper adds CSRF
  }

  return api.post(`/uploads/${ticket.id}/complete`, {});
}
```

- `contentType(file)`: `file.type.split(";")[0].trim().toLowerCase()`; fall back to an extension map when
  the browser reports `""` (HEIC); reject unsupported extensions/sizes **before** requesting a ticket.
- No new library: `FormData` + `fetch` + the existing `api` wrapper. No progress bar in v1 (spinner only).
- Do not send the direct S3 POST through `lib/api.ts` — that wrapper prefixes `/api/v1`, adds CSRF and
  `credentials:"include"`, none of which belong on an S3 request.

### 9.2 Task update (`useFieldTask.ts`, `api.ts`)

- Picking a photo starts `uploadFile("task_photo", photo, {task_id})` immediately; the screen shows
  "Uploading photo…" and Send stays disabled until it is confirmed.
- Send posts `FormData {note, upload_id}` with no file.
- If the upload failed, Send stays disabled until the photo is removed or picked again.
- On `complete` 410/expired: request a new ticket and retry **once**.
- On attach failure after a confirmed upload: keep `upload_id` and offer retry; never re-upload.

### 9.3 Issue report (`useReportIssue.ts`, `api.ts`)

- Picking a photo or stopping a recording starts `uploadFile("issue_photo" | "issue_voice", …, {booth_id})`
  immediately; there is a status line per file and Submit stays disabled while either is in flight.
- Submit uses `FormData` with `photo_upload_id` / `voice_upload_id` (no files).
- If the booth changes after an upload was confirmed, that file is re-uploaded for the new booth on submit.
- If voice succeeds but photo fails, do **not** create the issue; say which file failed. The voice upload
  expires and is cleaned by lifecycle.
- The offline behavior is unchanged: media actions still require signal in v1.

### 9.4 Offline queue (`offline/queue.ts`)

`upload_id` is a string, so an attach action **can** be queued after a successful upload. That introduces
one required change:

- `flush()` currently treats `[400, 403, 404, 409, 422]` as permanently rejected. **Add `410`**: an upload
  that expired before the queued attach was sent must move to the "couldn't send" list, not loop forever.
- Everything else is unchanged: `NeedsSignalError` still fires when a `File` is attached offline, and
  `sendOrQueue` still sends media immediately when online.

### 9.5 Rendering

- `TaskHistory` and `IssueDetailScreen` keep using `/media/<name>`; add `loading="lazy"` and
  `referrerPolicy="no-referrer"` to the images (and keep the `<audio>` element as is).
- The Next.js `/media/*` rewrite keeps the request same-origin; FastAPI answers 307 to the S3 URL and the
  browser follows it directly. `next.config.ts` needs no change.
- Do not add `next/image` here: it would proxy and cache signed URLs.

### 9.6 Service worker

`frontend/public/sw.js` only handles **same-origin GETs**; S3 is cross-origin and `/media` is not in
`isData`, so signed URLs are never cached. Keep that invariant and leave a comment when touching the file.

### 9.7 Offline media (deferred)

If required later: store the `Blob` in IndexedDB (raw API, no library) keyed by a client UUID; queue
`{kind, blobKey, task/booth}`; upload on reconnect; clear on logout/shared-device switch and on the
service worker's `clear-data` message. Never put blobs in `localStorage`.

---

## 10. Failure & retry matrix

| Failure | Behavior |
|---|---|
| Ticket request fails (401/403/429) | Show the server message; no upload attempt |
| S3 POST 403 (expired signature / origin) | Re-ticket once and retry; then surface the error |
| S3 POST succeeds, `complete` network fails | Retry `complete` on the next action/reconnect; it is idempotent |
| `complete` 409 (already confirming/confirmed) | Re-read status; return success if confirmed |
| `complete` 400 (size/type/magic/metadata mismatch) | Mark expired; tell the user to pick the file again |
| Attach network fails after confirmed | Keep `upload_id`; retry attach; never re-upload |
| Attach 409 already attached | Treat as success if it is the same task/issue |
| Attach 410 (upload expired) | Ask for the file again; never retry the stale id |
| Process dies in `confirming` | Cleanup resets after 15 min; lifecycle deletes pending after 1 day |
| S3 down | `UPLOAD_MODE=server` still needs S3 when configured; only `S3_BUCKET=""` + restart gives disk fallback |

---

## 11. Edge cases

### A. Client / transport

| # | Case | Handling |
|---|---|---|
| A1 | `File.type` is `""` (some HEIC/file-picker paths) | Extension map fallback; reject if the extension is unknown |
| A2 | `File.type` carries parameters (`audio/webm;codecs=opus`) | Normalize with `split(";")[0].lower()` for both the ticket and the POST; otherwise S3 403s. The recorder already stores the base type (`useVoiceRecorder.ts:67`), but file-picker uploads may not |
| A3 | Declared MIME ↔ extension mismatch | 400 at ticket; magic bytes catch the rest at complete |
| A4 | Uppercase extension (`.JPG`) | Lowercased server-side; names are always generated lowercase |
| A5 | Zero-byte file | Client pre-check; `content-length-range` min 1 rejects it; 400 |
| A6 | File over `MAX_UPLOAD_MB` | Client pre-check; S3 policy rejects; complete re-verifies `ContentLength` |
| A7 | Filename contains `../`, `\`, leading dot | Ignored — the client never chooses a name; `_safe()` + `NAME_RE` guard reads |
| A8 | HEIC upload | Accepted and stored, but Chrome/Firefox cannot render it in `<img>`; admins on those browsers see a broken image. Safari is fine. Fix = client-side canvas re-encode to JPEG (deferred, §15) |
| A9 | Double click / two tabs | Two tickets → two rows/keys; one is attached, the other expires. Re-POSTing the same ticket overwrites the same key with identical bytes; complete is idempotent |
| A10 | Ticket expires mid-upload (15 min) | S3 403 → one fresh ticket + retry |
| A11 | Reverse proxy body limit | Server mode needs the proxy limit ≥ `MAX_UPLOAD_MB` (nginx `client_max_body_size`) |
| A12 | Phone clock skew | The 15-min window tolerates small skew; do not rely on client time for expiry |

### B. Server verification

| # | Case | Handling |
|---|---|---|
| B1 | `complete` before the POST finished | `head_object` 404 → 409; client retries |
| B2 | Truncated or oversized object | Size mismatch → 400, mark expired, ask for the file again |
| B3 | Metadata `upload-id`/`user-id` mismatch | 400; the row is not confirmed |
| B4 | Content-type mismatch between head and row | 400 |
| B5 | Magic bytes don't match the declared type | 400; never copy to `media/` |
| B6 | `complete` called twice | Second call returns the same name; no second copy |
| B7 | Crash while `confirming` | Cleanup resets after 15 min; the copy is idempotent |
| B8 | Final key already exists on retry | Skip the copy, delete pending, confirm |
| B9 | Upload never attached | Stays `confirmed`; reconcile deletes the object after 7 days, row after 30 |
| B10 | S3 error mid-flow | 502/409 without leaking S3 internals; row reset to pending |

### C. Attach

| # | Case | Handling |
|---|---|---|
| C1 | Attach twice to the same task/issue | 409 on the second attach (the client shows success if it is retrying a lost response) |
| C2 | Attach to a different entity | 409 |
| C3 | Someone else's upload | 404 |
| C4 | Wrong purpose (voice as photo, etc.) | 400 |
| C5 | Task/booth reassigned after the ticket | Scope re-check at claim → 404 |
| C6 | Attach after `expires_at` | 410; ask for the file again |
| C7 | Both `photo` and `upload_id` sent | 400 — never silently prefer one |
| C8 | Voice uploaded but photo upload failed | Do not create the issue; name the failing file; the voice upload expires |
| C9 | Upload confirmed but issue/task write fails | Keep the upload; retry the attach; no re-upload |
| C10 | Issue/task deleted after attach | FKs `SET NULL`; media becomes unreferenced and is reconciled after 7 days |

### D. Offline queue

| # | Case | Handling |
|---|---|---|
| D1 | Photo/voice attached with no signal | `NeedsSignalError` (unchanged in v1) |
| D2 | Attach (`upload_id`) queued, upload expires before flush | 410 → move to the rejected list (`flush()` must include 410) |
| D3 | Queued attach to a reassigned task | 404 → rejected list (already works) |
| D4 | Queue flush on a shared phone | Queue is per user id (`boothops-queue:<id>`); unchanged |

### E. Serving

| # | Case | Handling |
|---|---|---|
| E1 | `/media/<name>` for an object with no referencing row | 404 even if the S3 object exists |
| E2 | Anonymous / out-of-scope access | 401 / 404 (never 403) |
| E3 | Signed URL leaked or logged | Never log it; 300 s TTL; `Referrer-Policy: no-referrer`; `Cache-Control: private` |
| E4 | Audio seeking (`Range`) | Presigned GET supports ranges; do not cache a signed URL beyond its TTL |
| E5 | Browser cache outlives the signature | Already-downloaded bytes remain usable; a new load gets a fresh redirect |
| E6 | Service worker | Only same-origin GETs; `/media` is not in `isData`; S3 is cross-origin — no caching |

### F. Quotas / abuse

| # | Case | Handling |
|---|---|---|
| F1 | Ticket spam without uploading | Pending-ticket cap per hour + pending lifecycle (1 day) |
| F2 | Concurrent tickets | The DB aggregate check is advisory: two simultaneous requests may slightly exceed the daily cap. Acceptable; tighten with a per-day counter table only if abuse appears |
| F3 | Valid ticket tampering | Exact key, bound metadata, 15-min expiry; no list/delete permissions in the browser |
| F4 | Uploading more than `MAX_UPLOAD_MB` | S3 policy rejects; complete re-checks |

### G. Config / ops

| # | Case | Handling |
|---|---|---|
| G1 | `S3_PREFIX` malformed | Normalized at startup; reject `..` |
| G2 | S3 not fully configured | `s3_enabled` false → disk (tests, dev). `UPLOAD_MODE=direct` must error, not silently fall back |
| G3 | Wrong CORS origin (LAN IP, new domain) | Direct upload fails preflight; add the exact origin (scheme/host/port) |
| G4 | Tests | `tests/conftest.py` forces `S3_BUCKET=""`; never let a test reach a real bucket |
| G5 | Credentials in `.env` | Rotate before direct uploads; `.env` stays untracked |

---

## 12. Tests

Backend, no new test libraries; inject a fake S3 client by monkeypatching `uploads.s3_client` (or
`uploads._client`).

1. `test_upload_ticket_requires_scope`: another user's task/booth → 404/403.
2. `test_ticket_validates_type_and_size`: `.exe`, oversized, mismatched MIME → 400/413.
3. `test_ticket_quota`: daily count/bytes/pending cap → 429.
4. `test_complete_happy_path`: fake head + range + copy + delete → confirmed; attach works; `/media` 307s
   and an unreferenced (but confirmed) name still 404s.
5. `test_complete_rejects_wrong_owner_size_type_metadata_magic` → 404/400.
6. `test_complete_idempotent`: second call returns the same name, no second copy.
7. `test_attach_upload_twice` and `test_attach_another_users_upload` → 409/404.
8. `test_task_update_upload_id` and `test_report_upload_ids` via multipart form fields.
9. `test_legacy_multipart_still_works` (existing tests must stay green).
10. `test_media_scope` stays; add "no presigned URL for an unreferenced name" even when an upload row exists.
11. `test_magic_bytes` table-driven for every allowed type (including HEIC `ftyp` brands).
12. `test_safe_name` traversal cases (also enforces `NAME_RE`).
13. `test_cleanup_resets_confirming_and_expires_pending`.
14. `test_content_type_normalization` (`audio/webm;codecs=opus` → `audio/webm`).
15. `test_upload_expired_attach_returns_410`.
16. `test_prefix_normalization` (leading `/`, `..`, missing trailing `/`).

Frontend verification (no test framework in this repo): `npm run lint`, `npx tsc --noEmit`,
`npm run build`; manual phone test for camera HEIC, voice WebM/M4A, and a flaky-network retry.

AWS manual check: `python -m app.cli check-s3`; then one real ticket → browser POST → complete → attach →
`/media` view. Confirm an unsigned GET is 403 and plain HTTP is denied.

---

## 13. Rollout & rollback

1. **AWS:** rotate the key, create the IAM user/policy, CORS, TLS-only policy, versioning, lifecycle. Verify.
2. **Backend base:** config + `Upload` model + migration + `_safe`/`NAME_RE` + magic bytes + `save()` hardening.
   Deploy with `UPLOAD_MODE=server` (no behavior change; the relay already exists).
3. **Backend flow:** ticket/complete/cancel/file + media presign/TTL + tests. Keep `UPLOAD_MODE=server`.
4. **Frontend:** upload helper + attach by `upload_id`, still in server mode. Test on a phone; multipart remains.
5. **Enable direct:** set `UPLOAD_MODE=auto` (or `direct`) in one environment; watch S3 4xx/CORS and complete
   failures for a day.
6. **Cleanup:** enable the daily `cleanup-uploads` job; confirm lifecycle deleted a test pending object.
7. **Later:** remove the legacy multipart path after the deprecation window; add offline media/scanning if needed.

**Rollback:** set `UPLOAD_MODE=server` — no frontend deploy needed, because the ticket response tells the
client which mode to use. If S3 must be bypassed entirely, set `S3_BUCKET=""` and restart: new uploads go to
disk and `/media` serves them (older S3 objects are then unreachable until S3 is re-enabled).

---

## 14. Acceptance criteria

- Anonymous and cross-booth media access still 401/404; no presigned URL for unreferenced names.
- A client cannot upload outside `uploads/pending/` or choose its key; ticket reuse for another key fails.
- A user cannot attach another user's upload, a wrong-purpose upload, or an upload bound to another task/booth.
- Size, content type, metadata and magic bytes are verified server-side.
- Bucket has BPA, SSE, TLS-only, no public ACLs, restricted CORS, versioning, pending lifecycle.
- Uploads work for JPEG/PNG/WebP/HEIC and MP3/M4A/OGG/WAV/WebM/AAC; legacy local media still serves.
- A queued attach whose upload expired lands in the rejected list instead of retrying forever.
- `pytest -q`, `npm run lint`, `npx tsc --noEmit`, `npm run build` pass.
- Rollback to server mode is one env change.

---

## 15. Deferred upgrades (with trigger)

| Deferred | Add when |
|---|---|
| Offline media queue (IndexedDB) | Field users routinely lose signal mid-upload |
| XHR progress bar | Users complain uploads feel stuck on slow networks |
| Client-side canvas re-encode (fixes HEIC display, strips EXIF/GPS) | Privacy review requires it, or admins report broken HEIC images |
| Malware scan (Lambda/ClamAV) | Opening uploads to non-field users or public sharing |
| CloudFront | Media egress cost or latency becomes visible |
| Date-partitioned keys | Millions of objects; flat keys are fine now |
| Server-side SHA-256 | Compliance requires integrity beyond TLS + size + magic bytes |

---

## 16. Closed decisions

1. **Production CORS origins:** `http://localhost:3000` plus one `https://<production-origin>` placeholder
   filled at deploy time. A LAN origin is added only if phones actually use one.
2. **Versioning:** on; noncurrent versions expire after 30 days.
3. **Media retention:** unreferenced media older than 7 days is deleted; attached media is kept.
4. **Offline media:** deferred (v1 keeps media online-only).
5. **`.env.example`:** kept as the tracked template, restored with blank `S3_*`/`UPLOAD_*` placeholders.
