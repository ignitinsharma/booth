"""Application settings, read from environment variables (and a local .env file if present)."""
import os
from pathlib import Path

from .constants import UPLOAD_MODE_AUTO, UPLOAD_MODE_DIRECT, UPLOAD_MODE_SERVER

BASE_DIR = Path(__file__).resolve().parent.parent
APP_DIR = BASE_DIR / "app"

DEFAULT_SECRET = "dev-insecure-change-me"


def _load_dotenv(path: Path) -> None:
    """Minimal .env loader: KEY=VALUE lines; real environment variables win."""
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv(BASE_DIR / ".env")


def _env_bool(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


def _resolve_sqlite(url: str) -> str:
    # make relative sqlite paths relative to the project root, not the cwd
    if url.startswith("sqlite:///./"):
        return "sqlite:///" + str(BASE_DIR / url[len("sqlite:///./"):])
    return url


def _normalize_prefix(raw: str) -> str:
    """One clean prefix with a trailing slash: 'uploads/' → 'uploads/'."""
    parts = raw.strip().strip("/").split("/")
    if not parts or not parts[0] or any(p in ("", ".", "..") for p in parts):
        raise RuntimeError("S3_PREFIX must be a plain prefix such as 'uploads/'")
    return "/".join(parts) + "/"


class Settings:
    def __init__(self) -> None:
        env = os.environ.get
        self.debug = env("DEBUG", "1") == "1"
        self.secret_key = env("SECRET_KEY", DEFAULT_SECRET)
        self.timezone = env("TIMEZONE", "Asia/Kolkata")
        media = Path(env("MEDIA_DIR", "./media"))
        self.media_dir = media if media.is_absolute() else (BASE_DIR / media).resolve()
        self.max_upload_mb = int(env("MAX_UPLOAD_MB", "10"))
        self.s3_bucket = env("S3_BUCKET", "")
        self.s3_region = env("S3_REGION", env("AWS_REGION", "ap-south-1"))
        self.s3_access_key_id = env("S3_ACCESS_KEY_ID", env("AWS_ACCESS_KEY_ID", ""))
        self.s3_secret_access_key = env("S3_SECRET_ACCESS_KEY", env("AWS_SECRET_ACCESS_KEY", ""))
        self.s3_prefix = _normalize_prefix(env("S3_PREFIX", "uploads/"))
        self.upload_mode = env("UPLOAD_MODE", UPLOAD_MODE_AUTO).strip().lower()
        if self.upload_mode not in (UPLOAD_MODE_AUTO, UPLOAD_MODE_DIRECT, UPLOAD_MODE_SERVER):
            raise RuntimeError("UPLOAD_MODE must be auto, direct or server")
        self.s3_put_expiry_seconds = int(env("S3_PUT_EXPIRY_SECONDS", "900"))
        self.s3_get_expiry_seconds = int(env("S3_GET_EXPIRY_SECONDS", "300"))
        self.upload_daily_count = int(env("UPLOAD_DAILY_COUNT", "100"))
        self.upload_daily_mb = int(env("UPLOAD_DAILY_MB", "500"))
        self.upload_max_pending_per_hour = int(env("UPLOAD_MAX_PENDING_PER_HOUR", "20"))
        self.password_iterations = int(env("PASSWORD_ITERATIONS", "390000"))
        self.db_connect_timeout_seconds = int(env("DB_CONNECT_TIMEOUT_SECONDS", "10"))
        statement_timeout = env("DB_STATEMENT_TIMEOUT_MS", "").strip()
        self.db_statement_timeout_ms = int(statement_timeout) if statement_timeout else None
        if self.db_connect_timeout_seconds < 1:
            raise RuntimeError("DB_CONNECT_TIMEOUT_SECONDS must be a positive integer")
        if self.db_statement_timeout_ms is not None and self.db_statement_timeout_ms < 1:
            raise RuntimeError("DB_STATEMENT_TIMEOUT_MS must be a positive integer when set")
        self.summary_enabled = _env_bool("SUMMARY_ENABLED", False)
        self.summary_provider = env("SUMMARY_PROVIDER", "openai_compatible").strip().lower()
        self.summary_base_url = env("SUMMARY_BASE_URL", "").strip().rstrip("/")
        self.summary_api_key = env("SUMMARY_API_KEY", "").strip()
        self.summary_model = env("SUMMARY_MODEL", "").strip()
        self.summary_timeout_seconds = int(env("SUMMARY_TIMEOUT_SECONDS", "120"))
        self.summary_max_input_chars = max(500, int(env("SUMMARY_MAX_INPUT_CHARS", "6000")))
        self.summary_temperature = float(env("SUMMARY_TEMPERATURE", "0.2"))
        self.summary_include_direct = _env_bool("SUMMARY_INCLUDE_DIRECT", True)
        self.perf_log = _env_bool("PERF_LOG", False)
        # Booth health score weights (must sum to 1.0) — configurable per campaign
        self.score_weights = {
            "activity": float(env("SCORE_W_ACTIVITY", "0.25")),
            "tasks": float(env("SCORE_W_TASKS", "0.25")),
            "issues": float(env("SCORE_W_ISSUES", "0.20")),
            "coverage": float(env("SCORE_W_COVERAGE", "0.15")),
            "updates": float(env("SCORE_W_UPDATES", "0.15")),
        }

    def validate(self) -> None:
        if not self.debug and self.secret_key == DEFAULT_SECRET:
            raise RuntimeError("SECRET_KEY must be set when DEBUG=0")

    @property
    def s3_enabled(self) -> bool:
        return bool(self.s3_bucket and self.s3_access_key_id and self.s3_secret_access_key)


settings = Settings()
