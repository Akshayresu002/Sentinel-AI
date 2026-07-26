import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class AuditLogBase(BaseModel):
    action: str
    ip_address: Optional[str] = None
    details: Optional[str] = None


class AuditLogCreate(AuditLogBase):
    user_id: Optional[uuid.UUID] = None


class AuditLogResponse(AuditLogBase):
    id: uuid.UUID
    user_id: Optional[uuid.UUID] = None
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True)
