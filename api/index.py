"""Vercel Serverless entrypoint for Sentinel FastAPI backend."""

import os
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Vercel serverless filesystem is read-only outside /tmp
os.environ.setdefault("SENTINEL_DB_PATH", "/tmp/sentinel.db")

from app.main import app  # noqa: E402, F401
