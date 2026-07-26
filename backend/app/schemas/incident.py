import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict


class IncidentBase(BaseModel):
    title: str = Field(..., max_length=100)
    description: str
    threat_category: str
    confidence: float
    severity: str
    risk_score: float
    status: str = "open"
    suggested_mitigation: Optional[str] = None
    automated_action_taken: str = "none"


class IncidentCreate(IncidentBase):
    asset_id: Optional[uuid.UUID] = None


class IncidentUpdate(BaseModel):
    status: Optional[str] = Field(default=None, description="New status (open, investigating, resolved, false_positive)")
    suggested_mitigation: Optional[str] = None
    automated_action_taken: Optional[str] = None


class IncidentResponse(IncidentBase):
    id: uuid.UUID
    asset_id: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
