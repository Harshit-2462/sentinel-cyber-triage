"""FastAPI application entry point for Sentinel."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.database import check_db_health, get_connection, init_db
from app.routes import alerts, approvals, audit, incidents, overview, playbooks, triage
from app.schemas import HealthResponse
from app.services.ingestor import seed_playbooks_from_catalog


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize SQLite storage and seed curated playbooks on startup."""
    init_db()
    with get_connection() as conn:
        seed_playbooks_from_catalog(conn)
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
    allow_origin_regex=r"https://.*\.(vercel\.app|onrender\.com|trycloudflare\.com)",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(overview.router)
app.include_router(alerts.router)
app.include_router(incidents.router)
app.include_router(triage.router)
app.include_router(playbooks.router)
app.include_router(approvals.router)
app.include_router(audit.router)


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


FRONTEND_DIST = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_frontend(full_path: str):
        """Serve the built React SPA for non-API routes in single-server deployment."""
        target = FRONTEND_DIST / full_path
        if full_path and target.is_file():
            return FileResponse(str(target))
        return FileResponse(str(FRONTEND_DIST / "index.html"))
