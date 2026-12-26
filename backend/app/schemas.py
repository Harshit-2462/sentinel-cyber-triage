"""Pydantic schemas for Sentinel API."""

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Health check response payload."""

    status: str
    service: str
    version: str
    database: str
    ai_mode: str
