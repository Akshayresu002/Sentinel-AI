import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.models.incident import Incident
from app.models.user import User
from app.schemas.incident import IncidentResponse, IncidentUpdate
from app.services.audit import log_action
from app.api.deps import RoleChecker

router = APIRouter(prefix="/incidents", tags=["Incidents"])

analyst_or_admin = RoleChecker(allowed_roles=["admin", "analyst"])


@router.get("/", response_model=List[IncidentResponse])
async def list_incidents(
    status_filter: Optional[str] = None,
    severity_filter: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(analyst_or_admin)
):
    """
    List security incidents with filtering by status and severity (Admin/Analyst only).
    """
    query = select(Incident)
    if status_filter:
        query = query.where(Incident.status == status_filter)
    if severity_filter:
        query = query.where(Incident.severity == severity_filter)
        
    query = query.order_by(Incident.created_at.desc())
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{incident_id}", response_model=IncidentResponse)
async def get_incident(
    incident_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(analyst_or_admin)
):
    """
    Get details of a specific incident (Admin/Analyst only).
    """
    result = await db.execute(select(Incident).where(Incident.id == incident_id))
    incident = result.scalar_one_or_none()
    if not incident:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found")
    return incident


@router.put("/{incident_id}", response_model=IncidentResponse)
async def update_incident(
    incident_id: uuid.UUID,
    incident_in: IncidentUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(analyst_or_admin)
):
    """
    Update incident status or mitigation notes (Admin/Analyst only).
    """
    result = await db.execute(select(Incident).where(Incident.id == incident_id))
    incident = result.scalar_one_or_none()
    if not incident:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found")

    if incident_in.status:
        if incident_in.status not in ["open", "investigating", "resolved", "false_positive"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid incident status value."
            )
        incident.status = incident_in.status

    if incident_in.suggested_mitigation is not None:
        incident.suggested_mitigation = incident_in.suggested_mitigation

    if incident_in.automated_action_taken is not None:
        incident.automated_action_taken = incident_in.automated_action_taken

    await db.commit()
    await db.refresh(incident)

    await log_action(
        db,
        action="incident_updated",
        user_id=current_user.id,
        ip_address=request.client.host if request.client else None,
        details=f"Incident ID: {incident.id}, Status: {incident.status}"
    )

    return incident
