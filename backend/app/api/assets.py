import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.models.asset import Asset
from app.models.user import User
from app.schemas.asset import AssetCreate, AssetResponse
from app.services.audit import log_action
from app.api.deps import RoleChecker

router = APIRouter(prefix="/assets", tags=["Assets"])

# Analysts and Admins can view and manage assets
analyst_or_admin = RoleChecker(allowed_roles=["admin", "analyst"])
admin_only = RoleChecker(allowed_roles=["admin"])


@router.get("/", response_model=List[AssetResponse])
async def list_assets(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(analyst_or_admin)
):
    """
    List all tracked assets (Admin/Analyst).
    """
    result = await db.execute(select(Asset).order_by(Asset.name))
    return result.scalars().all()


@router.post("/", response_model=AssetResponse, status_code=status.HTTP_201_CREATED)
async def create_asset(
    asset_in: AssetCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(analyst_or_admin)
):
    """
    Create a new asset (Admin/Analyst).
    """
    # Check if IP address is already registered
    result = await db.execute(select(Asset).where(Asset.ip_address == asset_in.ip_address))
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Asset with this IP address already exists."
        )

    new_asset = Asset(
        name=asset_in.name,
        ip_address=asset_in.ip_address,
        mac_address=asset_in.mac_address,
        os_type=asset_in.os_type,
        criticality=asset_in.criticality,
    )
    db.add(new_asset)
    await db.commit()
    await db.refresh(new_asset)

    await log_action(
        db,
        action="asset_created",
        user_id=current_user.id,
        ip_address=request.client.host if request.client else None,
        details=f"Asset ID: {new_asset.id}, Name: {new_asset.name}, IP: {new_asset.ip_address}"
    )

    return new_asset


@router.get("/{asset_id}", response_model=AssetResponse)
async def get_asset(
    asset_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(analyst_or_admin)
):
    """
    Get details of a specific asset (Admin/Analyst).
    """
    result = await db.execute(select(Asset).where(Asset.id == asset_id))
    asset = result.scalar_one_or_none()
    if not asset:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Asset not found")
    return asset


@router.delete("/{asset_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_asset(
    asset_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(admin_only)
):
    """
    Delete an asset (Admin only).
    """
    result = await db.execute(select(Asset).where(Asset.id == asset_id))
    asset = result.scalar_one_or_none()
    if not asset:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Asset not found")

    await db.delete(asset)
    await db.commit()

    await log_action(
        db,
        action="asset_deleted",
        user_id=current_user.id,
        ip_address=request.client.host if request.client else None,
        details=f"Asset ID: {asset_id}, Name: {asset.name}, IP: {asset.ip_address}"
    )
