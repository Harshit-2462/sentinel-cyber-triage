"""FastAPI application entry point for Sentinel."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import check_db_health, init_db
from app.schemas import HealthResponse


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize SQLite storage on application startup."""
    init_db()
    yield


settings = get_settings()
app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Human-approved AI-assisted SOC incident triage platform (synthetic data only).",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", response_model=HealthResponse, tags=["System"])
def health_check() -> HealthResponse:
    """Return service and SQLite database health status."""
    current = get_settings()
    if not check_db_health():
        raise HTTPException(status_code=503, detail="Database unavailable")

    ai_mode = "hybrid" if current.ai_api_key else "deterministic"
    return HealthResponse(
        status="ok",
        service=current.app_name,
        version=current.app_version,
        database="connected",
        ai_mode=ai_mode,
    )
