"""Photo and voice-note uploads, stored on disk under MEDIA_DIR with random names."""
import secrets
from pathlib import Path

from fastapi import HTTPException, UploadFile

from ..config import settings

ALLOWED = {
    "image": {".jpg", ".jpeg", ".png", ".webp", ".heic"},
    "audio": {".mp3", ".m4a", ".ogg", ".wav", ".webm", ".aac"},
}


async def save(upload: UploadFile | None, kind: str = "image") -> str | None:
    """Save an upload and return its stored name, or None if nothing was sent."""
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
    settings.media_dir.mkdir(parents=True, exist_ok=True)
    name = secrets.token_hex(16) + ext
    (settings.media_dir / name).write_bytes(data)
    return name


def path_for(name: str) -> Path:
    if not name or "/" in name or "\\" in name or name.startswith("."):
        raise HTTPException(404)
    path = settings.media_dir / name
    if not path.is_file():
        raise HTTPException(404)
    return path
