"""Application configuration for Sentinel SOC Triage Platform."""

import os
from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = BASE_DIR / "data" / "sentinel.db"


@dataclass(frozen=True)
class Settings:
    """Runtime settings loaded from environment variables with safe defaults."""

    app_name: str = "Sentinel SOC Triage Platform"
    app_version: str = "0.1.0"
    db_path: Path = Path(os.getenv("SENTINEL_DB_PATH", str(DEFAULT_DB_PATH)))
    ai_provider: str = os.getenv("SENTINEL_AI_PROVIDER", "deterministic")
    ai_api_key: str | None = os.getenv("SENTINEL_AI_API_KEY")


def get_settings() -> Settings:
    """Return current settings, reading environment overrides dynamically."""
    return Settings(
        db_path=Path(os.getenv("SENTINEL_DB_PATH", str(DEFAULT_DB_PATH))),
        ai_provider=os.getenv("SENTINEL_AI_PROVIDER", "deterministic"),
        ai_api_key=os.getenv("SENTINEL_AI_API_KEY"),
    )
