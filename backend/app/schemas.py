"""Pydantic schemas for Sentinel API."""

from typing import Any
from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    """Health check response payload."""

    status: str
    service: str
    version: str
    database: str
    ai_mode: str


class AlertCreateRequest(BaseModel):
    """Schema for ingesting a synthetic security alert."""

    id: str | None = None
    timestamp: str | None = None
    source: str = "synthetic-manual"
    source_ip: str | None = None
    dest_ip: str | None = None
    host: str = Field(..., min_length=1)
    username: str | None = None
    rule_name: str = Field(..., min_length=1)
    category: str = "GENERAL_ANOMALY"
    severity: str = "MEDIUM"
    description: str = ""
    evidence: dict[str, Any] = Field(default_factory=dict)
    raw_log: str = ""
    auto_correlate: bool = True


class ApprovalDecisionRequest(BaseModel):
    """Schema for human analyst approval/rejection decision."""

    decision: str = Field(..., description="APPROVE, REJECT, or NEEDS_REVIEW")
    analyst_name: str = Field(..., min_length=1)
    rationale: str = Field(..., min_length=1)


class InjectionCheckRequest(BaseModel):
    """Schema for read-only prompt-injection sandbox evaluation."""

    payload: str = Field(..., min_length=1, max_length=2000)
