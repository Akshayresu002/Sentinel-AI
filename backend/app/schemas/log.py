import uuid
from datetime import datetime
from typing import Any, Dict, Optional
from pydantic import BaseModel, Field, ConfigDict


class LogBase(BaseModel):
    log_type: str = Field(..., description="Type of log (auth, linux, windows, network, firewall, process)")
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    severity: str = Field(default="info", description="Severity level (info, warning, error, critical)")
    raw_payload: Dict[str, Any] = Field(..., description="Key-value pairs representing the log event attributes")


class LogCreate(LogBase):
    asset_ip: Optional[str] = Field(default=None, description="Optional IP address of the source asset to link automatically")
    asset_id: Optional[uuid.UUID] = Field(default=None, description="Optional Asset UUID to link directly")


class LogResponse(BaseModel):
    id: uuid.UUID
    asset_id: Optional[uuid.UUID] = None
    log_type: str
    timestamp: datetime
    severity: str
    raw_payload: Dict[str, Any]

    model_config = ConfigDict(from_attributes=True)
