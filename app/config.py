"""Application settings, read from environment variables (and a local .env file if present)."""
import os
from pathlib import Path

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


def _resolve_sqlite(url: str) -> str:
    # make relative sqlite paths relative to the project root, not the cwd
    if url.startswith("sqlite:///./"):
        return "sqlite:///" + str(BASE_DIR / url[len("sqlite:///./"):])
    return url


class Settings:
    def __init__(self) -> None:
        env = os.environ.get
        self.debug = env("DEBUG", "1") == "1"
        self.secret_key = env("SECRET_KEY", DEFAULT_SECRET)
        self.timezone = env("TIMEZONE", "Asia/Kolkata")
        self.campaign_name = env("CAMPAIGN_NAME", "Campaign")
        media = Path(env("MEDIA_DIR", "./media"))
        self.media_dir = media if media.is_absolute() else (BASE_DIR / media).resolve()
        self.max_upload_mb = int(env("MAX_UPLOAD_MB", "10"))
        self.password_iterations = int(env("PASSWORD_ITERATIONS", "390000"))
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


settings = Settings()
