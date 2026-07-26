import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict


class AssetBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    ip_address: str = Field(..., description="IPv4 or IPv6 address of the asset")
    mac_address: Optional[str] = Field(default=None, max_length=17)
    os_type: str = Field(default="unknown", description="Operating system or device category")
    criticality: str = Field(default="medium", description="criticality level (low, medium, high, critical)")


class AssetCreate(AssetBase):
    pass


class AssetResponse(AssetBase):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
