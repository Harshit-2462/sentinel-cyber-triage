"""Pytest fixtures for Sentinel backend tests."""

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database import init_db  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    """Provide a FastAPI TestClient backed by an isolated temporary SQLite DB."""
    test_db = tmp_path / "test_sentinel.db"
    monkeypatch.setenv("SENTINEL_DB_PATH", str(test_db))
    init_db(test_db)
    with TestClient(app) as test_client:
        yield test_client
