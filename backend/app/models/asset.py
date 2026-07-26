import uuid
from datetime import datetime
from sqlalchemy import String, DateTime
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class Asset(Base):
    __tablename__ = "assets"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    ip_address: Mapped[str] = mapped_column(String(45), unique=True, index=True, nullable=False)
    mac_address: Mapped[str | None] = mapped_column(String(17), nullable=True)
    os_type: Mapped[str] = mapped_column(String(50), default="unknown", nullable=False)  # Linux, Windows, MacOS, Network
    criticality: Mapped[str] = mapped_column(String(20), default="medium", nullable=False)  # low, medium, high, critical
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False
    )

    # Relationships
    logs = relationship("Log", back_populates="asset", cascade="all, delete-orphan")
    incidents = relationship("Incident", back_populates="asset")
