"""Shared string constants: API paths, upload workflow, audit/event kinds and repeated messages."""

API_PREFIX = "/api/v1"
BOOTH_PAGE_SIZE = 30
UPLOADS_PREFIX = f"{API_PREFIX}/uploads"
UPLOADS_PATH = "/uploads"
MEDIA_PREFIX = "/media"

UPLOAD_PENDING = "pending"
UPLOAD_CONFIRMING = "confirming"
UPLOAD_CONFIRMED = "confirmed"
UPLOAD_ATTACHED = "attached"
UPLOAD_EXPIRED = "expired"

UPLOAD_MODE_AUTO = "auto"
UPLOAD_MODE_DIRECT = "direct"
UPLOAD_MODE_SERVER = "server"

UPLOAD_KIND_IMAGE = "image"
UPLOAD_KIND_AUDIO = "audio"

SUMMARY_PENDING = "pending"
SUMMARY_COMPLETED = "completed"
SUMMARY_FAILED = "failed"
SUMMARY_STALE_MINUTES = 10
SUMMARY_MAX_PER_REQUEST = 3
SUMMARY_FALLBACK_DAYS = 30  # inclusive campaign-local window ending at the requested day

UPLOAD_TASK_PHOTO = "task_photo"
UPLOAD_ISSUE_PHOTO = "issue_photo"
UPLOAD_ISSUE_VOICE = "issue_voice"
UPLOAD_PURPOSES = {
    UPLOAD_TASK_PHOTO: (UPLOAD_KIND_IMAGE, "task"),
    UPLOAD_ISSUE_PHOTO: (UPLOAD_KIND_IMAGE, "booth"),
    UPLOAD_ISSUE_VOICE: (UPLOAD_KIND_AUDIO, "booth"),
}
UPLOAD_ALLOWED = {
    UPLOAD_KIND_IMAGE: {".jpg", ".jpeg", ".png", ".webp", ".heic"},
    UPLOAD_KIND_AUDIO: {".mp3", ".m4a", ".ogg", ".wav", ".webm", ".aac"},
}
UPLOAD_CONTENT_TYPES = {
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
    ".heic": "image/heic", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg",
    ".wav": "audio/wav", ".webm": "audio/webm", ".aac": "audio/aac",
}
UPLOAD_OBJECT_TTL_DAYS = 7
OBJECT_AREA_PENDING = "pending"
OBJECT_AREA_MEDIA = "media"

AUDIT_TASK = "task"
AUDIT_ISSUE = "issue"
AUDIT_MESSAGE = "message"
AUDIT_UPDATE = "update"
AUDIT_ASSIGN = "assign"
AUDIT_ADMIN = "admin"
AUDIT_INFO = "info"

TASK_EVENT_CREATED = "created"
TASK_EVENT_STARTED = "started"
TASK_EVENT_ON_HOLD = "on_hold"
TASK_EVENT_RESUMED = "resumed"
TASK_EVENT_PROGRESS = "progress"
TASK_EVENT_COMPLETED = "completed"
TASK_EVENT_REOPENED = "reopened"
TASK_EVENT_EXTENDED = "extended"
TASK_EVENT_REASSIGNED = "reassigned"
TASK_EVENT_NOTE = "note"
TASK_EVENT_NUDGED = "nudged"

MSG_FILE_TYPE_NOT_ALLOWED = "That file type is not allowed."
MSG_FILE_MISMATCH = "That file does not look like the type it claims to be."
MSG_STORAGE_UNAVAILABLE = "Storage is unavailable. Please try again."
MSG_UPLOAD_ATTACHED = "That file is already attached."
MSG_UPLOAD_NOT_RECEIVED = "We have not received that file yet."
MSG_UPLOAD_EXPIRED = "This upload has expired. Please take it again."
MSG_ADD_NOTE_OR_PHOTO = "Add a note or a photo"

SYSTEM_ACTOR = "System"
UNKNOWN_REPORTER = "Unknown"
DELETED_USER = "Deleted user"
THIS_BOOTH_ONLY = "this booth only"
