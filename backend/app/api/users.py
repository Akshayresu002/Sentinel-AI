import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.models.user import User
from app.models.audit_log import AuditLog
from app.schemas.user import UserResponse, UserUpdate
from app.schemas.audit_log import AuditLogResponse
from app.services.audit import log_action
from app.api.deps import RoleChecker, get_current_active_user

router = APIRouter(prefix="/users", tags=["Users"])

# Only Admins can manage users
admin_checker = RoleChecker(allowed_roles=["admin"])


@router.get("/", response_model=List[UserResponse])
async def list_users(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(admin_checker)
):
    """
    List all registered users (Admin only).
    """
    result = await db.execute(select(User).order_by(User.created_at.desc()))
    return result.scalars().all()


@router.put("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: uuid.UUID,
    user_update: UserUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(admin_checker)
):
    """
    Update a user's role or status (Admin only).
    Cannot deactivate oneself or demote oneself.
    """
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        
    if user.id == current_user.id:
        if user_update.is_active is False or (user_update.role and user_update.role != "admin"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Admin users cannot modify their own active status or admin role."
            )

    if user_update.role is not None:
        if user_update.role not in ["admin", "analyst", "viewer"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid role selected. Allowed: admin, analyst, viewer"
            )
        user.role = user_update.role

    if user_update.is_active is not None:
        user.is_active = user_update.is_active

    await db.commit()
    await db.refresh(user)

    # Log audit event
    await log_action(
        db,
        action="user_updated_by_admin",
        user_id=current_user.id,
        ip_address=request.client.host if request.client else None,
        details=f"Target User ID: {user.id}, New Role: {user.role}, Active: {user.is_active}"
    )

    return user


@router.get("/audit-logs", response_model=List[AuditLogResponse])
async def get_system_audit_logs(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(admin_checker)
):
    """
    Retrieve all system administrative and auth audit logs (Admin only).
    """
    result = await db.execute(select(AuditLog).order_by(AuditLog.timestamp.desc()))
    return result.scalars().all()
