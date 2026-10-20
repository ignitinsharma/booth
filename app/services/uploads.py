"""Photo and voice-note uploads: S3 when configured, otherwise MEDIA_DIR with random names.

The ticket → direct POST → complete → attach lifecycle is specified in AWS.md.
"""
import re
import secrets
from pathlib import Path

from botocore.exceptions import ClientError
from fastapi import HTTPException, UploadFile
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from ..config import settings
from ..models import Upload
from ..timeutil import timedelta, utcnow

ALLOWED = {
    "image": {".jpg", ".jpeg", ".png", ".webp", ".heic"},
    "audio": {".mp3", ".m4a", ".ogg", ".wav", ".webm", ".aac"},
}

CONTENT_TYPES = {
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
    ".heic": "image/heic", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg",
    ".wav": "audio/wav", ".webm": "audio/webm", ".aac": "audio/aac",
}

# the only shape a stored name may have: what new_name() generates
NAME_RE = re.compile(r"^[0-9a-f]{32}\.(jpg|jpeg|png|webp|heic|mp3|m4a|ogg|wav|webm|aac)$")

# purpose → (kind, binding)
PURPOSES = {
    "task_photo": ("image", "task"),
    "issue_photo": ("image", "booth"),
    "issue_voice": ("audio", "booth"),
}

_client = None


def s3_client():
    global _client
    if _client is None:
        import boto3
        _client = boto3.client(
            "s3",
            region_name=settings.s3_region,
            # boto3 presigns for the global host otherwise; non-us-east-1 buckets answer 307 and a
            # browser will not re-POST a form to the redirect target
            endpoint_url=f"https://s3.{settings.s3_region}.amazonaws.com",
            aws_access_key_id=settings.s3_access_key_id,
            aws_secret_access_key=settings.s3_secret_access_key,
        )
    return _client


def normalize_content_type(raw: str | None) -> str:
    """`audio/webm;codecs=opus` → `audio/webm`: S3 POST conditions match the bare type."""
    return (raw or "").split(";")[0].strip().lower()


def content_type_for(name: str) -> str:
    try:
        return CONTENT_TYPES[Path(name).suffix.lower()]
    except KeyError:
        raise HTTPException(400, "That file type is not allowed.")


def check_magic(content_type: str, head: bytes) -> bool:
    """Do the first bytes look like the declared type? Stops a renamed file."""
    if content_type == "image/jpeg":
        return head.startswith(b"\xff\xd8\xff")
    if content_type == "image/png":
        return head.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/webp":
        return head[:4] == b"RIFF" and head[8:12] == b"WEBP"
    if content_type == "image/heic":
        return head[4:8] == b"ftyp" and head[8:12] in (b"heic", b"heix", b"hevc", b"hevx", b"mif1", b"msf1")
    if content_type == "audio/mpeg":
        return head.startswith(b"ID3") or (len(head) > 1 and head[0] == 0xFF and head[1] & 0xE0 == 0xE0)
    if content_type == "audio/mp4":
        return head[4:8] == b"ftyp" and head[8:12] in (b"M4A ", b"M4B ", b"mp41", b"mp42", b"isom", b"qt  ")
    if content_type == "audio/ogg":
        return head.startswith(b"OggS")
    if content_type == "audio/wav":
        return head[:4] == b"RIFF" and head[8:12] == b"WAVE"
    if content_type == "audio/webm":
        return head.startswith(b"\x1aE\xdf\xa3")
    if content_type == "audio/aac":
        return len(head) > 1 and head[0] == 0xFF and head[1] in (0xF1, 0xF9, 0xF0, 0xF8)
    return False


def new_name(ext: str) -> str:
    return secrets.token_hex(16) + ext.lower()


def key(name: str, area: str) -> str:
    """`area` is `pending` or `media`; the name is validated, never trusted as a path."""
    return f"{settings.s3_prefix}{area}/{_safe(name)}"


async def save(upload: UploadFile | None, kind: str = "image", name: str | None = None) -> str | None:
    """Store the file and return its name, or None if nothing was sent.

    Pass `name` for a ticketed upload, so it lands under the name the client was given.
    """
    if upload is None or not upload.filename:
        return None
    ext = Path(upload.filename).suffix.lower()
    if ext not in ALLOWED[kind]:
        raise HTTPException(400, f"That file type is not allowed ({ext or 'no extension'}).")
    data = await upload.read(settings.max_upload_mb * 1024 * 1024 + 1)
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(400, f"File is larger than {settings.max_upload_mb} MB.")
    if not data:
        return None
    content_type = CONTENT_TYPES[ext]
    if name is not None and content_type_for(_safe(name)) != content_type:
        raise HTTPException(400, "That file does not match the upload ticket.")
    if not check_magic(content_type, data[:32]):
        raise HTTPException(400, "That file does not look like the type it claims to be.")
    name = name or new_name(ext)
    if settings.s3_enabled:
        await run_in_threadpool(lambda: s3_client().put_object(
            Bucket=settings.s3_bucket, Key=key(name, "media"), Body=data, ContentType=content_type))
    else:
        settings.media_dir.mkdir(parents=True, exist_ok=True)
        (settings.media_dir / name).write_bytes(data)
    return name


def _safe(name: str) -> str:
    if not NAME_RE.match(name or ""):
        raise HTTPException(404)
    return name


def path_for(name: str) -> Path:
    """The local file, if this upload still lives on disk."""
    path = settings.media_dir / _safe(name)
    if not path.is_file():
        raise HTTPException(404)
    return path


def presigned_url(name: str) -> str:
    """A short-lived URL for an object in the bucket. The caller checks access first."""
    content_type = content_type_for(name)
    return s3_client().generate_presigned_url(
        "get_object",
        Params={
            "Bucket": settings.s3_bucket,
            "Key": key(name, "media"),
            "ResponseContentType": content_type,
            "ResponseContentDisposition": f'inline; filename="{name}"',
            "ResponseCacheControl": "private, max-age=300",
        },
        ExpiresIn=settings.s3_get_expiry_seconds,
    )


# ── ticket → complete → attach (AWS.md §7-8) ───────────────────────────────

MB = 1024 * 1024
DAY = timedelta(days=1)
OBJECT_TTL_DAYS = 7

EXT_FOR_CONTENT_TYPE = {v: k for k, v in CONTENT_TYPES.items() if k not in (".jpeg",)}
EXT_FOR_CONTENT_TYPE["image/jpeg"] = ".jpg"



def owned(db: Session, user, upload_id: int) -> Upload:
    """The caller's upload; never reveal another person's row."""
    row = db.scalar(select(Upload).where(Upload.id == upload_id, Upload.uploaded_by_id == user.id))
    if not row:
        raise HTTPException(404, "Upload not found")
    return row


def _check_quota(db: Session, user, size: int = 0) -> None:
    day_ago, hour_ago = utcnow() - DAY, utcnow() - timedelta(hours=1)
    mine = (Upload.uploaded_by_id == user.id,)
    count, total = db.execute(
        select(func.count(Upload.id), func.coalesce(func.sum(Upload.size_bytes), 0))
        .where(*mine, Upload.created_at >= day_ago)).one()
    if count >= settings.upload_daily_count:
        raise HTTPException(429, "You have uploaded a lot today. Try again tomorrow.")
    if total + size > settings.upload_daily_mb * MB:
        raise HTTPException(429, "You have uploaded a lot today. Try again tomorrow.")
    pending = db.scalar(select(func.count(Upload.id)).where(
        *mine, Upload.status == "pending", Upload.created_at >= hour_ago))
    if pending >= settings.upload_max_pending_per_hour:
        raise HTTPException(429, "Too many uploads waiting to finish. Wait a few minutes and try again.")


def _mode() -> str:
    if settings.upload_mode == "server":
        return "server"
    if settings.s3_enabled:
        return "direct"
    if settings.upload_mode == "direct":
        raise HTTPException(503, "Storage is not configured.")
    return "server"


def presigned_post(upload: Upload) -> dict:
    """The browser POSTs the file straight to S3 with these fields."""
    meta = {"upload-id": str(upload.id), "user-id": str(upload.uploaded_by_id)}
    return s3_client().generate_presigned_post(
        Bucket=settings.s3_bucket,
        Key=key(upload.name, "pending"),
        ExpiresIn=settings.s3_put_expiry_seconds,
        Fields={"Content-Type": upload.content_type, "x-amz-server-side-encryption": "AES256",
                **{f"x-amz-meta-{k}": v for k, v in meta.items()}},
        Conditions=[
            {"Content-Type": upload.content_type},
            {"x-amz-server-side-encryption": "AES256"},
            ["content-length-range", 1, settings.max_upload_mb * MB],
            *[{f"x-amz-meta-{k}": v} for k, v in meta.items()],
        ])


def ticket(db: Session, user, *, purpose: str, content_type: str, size: int, task=None,
           booth_id: int | None = None) -> dict:
    """Reserve a name and hand back either a direct-POST policy or the server upload URL."""
    if purpose not in PURPOSES:
        raise HTTPException(400, "Unknown upload purpose.")
    kind, binding = PURPOSES[purpose]
    ctype = normalize_content_type(content_type)
    ext = EXT_FOR_CONTENT_TYPE.get(ctype)
    if ext is None or ext.lstrip(".") not in {e.lstrip(".") for e in ALLOWED[kind]}:
        raise HTTPException(400, "That file type is not allowed.")
    if size <= 0:
        raise HTTPException(400, "The file is empty.")
    if size > settings.max_upload_mb * MB:
        raise HTTPException(413, f"File is larger than {settings.max_upload_mb} MB.")
    if binding == "task" and task is None:
        raise HTTPException(400, "A task is required for that upload.")
    if binding == "booth" and booth_id is None:
        raise HTTPException(400, "A booth is required for that upload.")
    _check_quota(db, user, size)
    mode = _mode()
    row = Upload(name=new_name(ext), purpose=purpose, content_type=ctype, size_bytes=size,
                 uploaded_by_id=user.id, booth_id=booth_id, task_id=task.id if task else None,
                 expires_at=utcnow() + DAY)
    db.add(row)
    db.flush()
    out = {"id": row.id, "mode": mode, "expires_at": row.expires_at}
    if mode == "direct":
        post = presigned_post(row)
        out.update(url=post["url"], fields=post["fields"])
    else:
        out["upload_url"] = f"/uploads/{row.id}/file"
    db.commit()
    return out


def _code(err: ClientError) -> str:
    return str(err.response.get("Error", {}).get("Code", ""))


def _missing(err: ClientError) -> bool:
    return _code(err) in ("404", "NoSuchKey", "NotFound")


def _delete_pending(name: str) -> None:
    try:
        s3_client().delete_object(Bucket=settings.s3_bucket, Key=key(name, "pending"))
    except ClientError:
        pass  # the bucket's lifecycle rule removes it


def _reject(db: Session, row: Upload, message: str, status: int = 400) -> None:
    _delete_pending(row.name)
    row.status = "expired"
    db.commit()
    raise HTTPException(status, message)


def _retry_later(db: Session, row: Upload) -> None:
    row.status = "pending"
    db.commit()


def complete(db: Session, user, upload_id: int) -> str:
    """Verify what S3 received, copy it to the public prefix and mark it confirmed."""
    row = owned(db, user, upload_id)
    if row.status in ("confirmed", "attached"):
        return row.name
    if row.status == "expired" or row.expires_at < utcnow():
        _reject(db, row, "This upload has expired. Please take it again.", 410)
    if not settings.s3_enabled:
        raise HTTPException(409, "We have not received that file yet.")

    res = db.execute(update(Upload).where(Upload.id == row.id, Upload.status == "pending")
                     .values(status="confirming"))
    if res.rowcount != 1:
        db.rollback()
        row = owned(db, user, upload_id)
        if row.status in ("confirmed", "attached"):
            return row.name
        raise HTTPException(409, "That upload is already being checked. Try again.")
    db.commit()

    pending, final = key(row.name, "pending"), key(row.name, "media")
    try:
        head = s3_client().head_object(Bucket=settings.s3_bucket, Key=pending)
    except ClientError as err:
        _retry_later(db, row)
        if _missing(err):
            raise HTTPException(409, "We have not received that file yet.")
        raise HTTPException(502, "Storage is unavailable. Please try again.")

    meta = head.get("Metadata") or {}
    if str(meta.get("upload-id", "")) != str(row.id) or str(meta.get("user-id", "")) != str(row.uploaded_by_id):
        _reject(db, row, "That file does not belong to this upload.", 403)
    if int(head.get("ContentLength", 0)) != row.size_bytes:
        _reject(db, row, "The file size did not match. Please take it again.")
    if normalize_content_type(head.get("ContentType")) != row.content_type:
        _reject(db, row, "The file type did not match. Please take it again.")
    try:
        head_bytes = s3_client().get_object(Bucket=settings.s3_bucket, Key=pending,
                                            Range="bytes=0-31")["Body"].read()
    except ClientError:
        _retry_later(db, row)
        raise HTTPException(502, "Storage is unavailable. Please try again.")
    if not check_magic(row.content_type, head_bytes):
        _reject(db, row, "That file does not look like the type it claims to be.")

    try:
        s3_client().head_object(Bucket=settings.s3_bucket, Key=final)
    except ClientError as err:
        if not _missing(err):
            _retry_later(db, row)
            raise HTTPException(502, "Storage is unavailable. Please try again.")
        try:
            s3_client().copy_object(
                Bucket=settings.s3_bucket, Key=final, CopySource={"Bucket": settings.s3_bucket, "Key": pending},
                ContentType=row.content_type, MetadataDirective="REPLACE",
                Metadata={"upload-id": str(row.id), "user-id": str(row.uploaded_by_id)},
                ServerSideEncryption="AES256", CacheControl="private, max-age=31536000, immutable")
        except ClientError:
            _retry_later(db, row)
            raise HTTPException(502, "Storage is unavailable. Please try again.")

    _delete_pending(row.name)
    row.status, row.confirmed_at, row.size_bytes = "confirmed", utcnow(), int(head["ContentLength"])
    db.commit()
    return row.name


def cancel(db: Session, user, upload_id: int) -> None:
    """Idempotent: pending/confirmed → expired; an attached file stays."""
    row = owned(db, user, upload_id)
    if row.status == "attached":
        raise HTTPException(409, "That file is already attached.")
    if row.status != "expired":
        if row.status in ("pending", "confirming"):
            _delete_pending(row.name)
        row.status = "expired"
        db.commit()


def claim(db: Session, user, upload_id: int, purpose: str, *, task=None,
          booth_id: int | None = None) -> Upload:
    """Take a confirmed upload for this record. The caller has already checked its scope."""
    row = owned(db, user, upload_id)
    if row.purpose != purpose:
        raise HTTPException(400, "That upload is not for this.")
    if row.status == "attached":
        raise HTTPException(409, "That file is already attached.")
    if row.status in ("pending", "confirming"):
        raise HTTPException(409, "That file has not finished uploading.")
    if row.status == "expired" or row.expires_at < utcnow():
        row.status = "expired"
        db.commit()
        raise HTTPException(410, "That upload has expired. Please take it again.")
    binding = PURPOSES[purpose][1]
    if binding == "task" and (task is None or row.task_id != task.id):
        raise HTTPException(400, "That upload was made for a different task.")
    if binding == "booth" and row.booth_id != booth_id:
        raise HTTPException(400, "That upload was made for a different booth.")
    # ponytail: two simultaneous attaches can both win; the row keeps the last event, and
    # duplicate attachments are harmless. Add SELECT ... FOR UPDATE if this ever matters.
    row.status, row.attached_at = "attached", utcnow()
    db.flush()
    return row


def mark_attached(db: Session, row: Upload, *, task_event_id: int | None = None,
                  issue_id: int | None = None) -> None:
    """Record what the upload ended up on, after the event/issue has an id."""
    if task_event_id:
        row.task_event_id = task_event_id
    if issue_id:
        row.issue_id = issue_id
    db.flush()
