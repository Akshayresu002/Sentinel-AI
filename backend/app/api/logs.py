import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import redis.asyncio as aioredis

from app.core.config import settings
from app.core.database import get_db
from app.models.log import Log
from app.models.asset import Asset
from app.models.user import User
from app.schemas.log import LogCreate, LogResponse
from app.api.deps import RoleChecker

router = APIRouter(prefix="/logs", tags=["Logs"])

analyst_or_admin = RoleChecker(allowed_roles=["admin", "analyst"])


@router.post("/ingest", response_model=LogResponse, status_code=status.HTTP_201_CREATED)
async def ingest_log(
    log_in: LogCreate,
    db: AsyncSession = Depends(get_db)
):
    """
    Ingest a new security log event.
    Resolves the associated asset by IP or UUID, persists it, and dispatches to Redis.
    """
    asset_id = log_in.asset_id

    # Resolve asset by IP if asset_id is not specified
    if not asset_id and log_in.asset_ip:
        asset_res = await db.execute(select(Asset).where(Asset.ip_address == log_in.asset_ip))
        asset = asset_res.scalar_one_or_none()
        if asset:
            asset_id = asset.id

    new_log = Log(
        asset_id=asset_id,
        log_type=log_in.log_type,
        timestamp=log_in.timestamp,
        severity=log_in.severity,
        raw_payload=log_in.raw_payload,
    )
    db.add(new_log)
    await db.commit()
    await db.refresh(new_log)

    # Publish log to Redis channel for live updates and background processing
    try:
        redis_client = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
        log_event = {
            "id": str(new_log.id),
            "asset_id": str(new_log.asset_id) if new_log.asset_id else None,
            "log_type": new_log.log_type,
            "timestamp": new_log.timestamp.isoformat(),
            "severity": new_log.severity,
            "raw_payload": new_log.raw_payload,
        }
        await redis_client.publish("sentinel:logs", json.dumps(log_event))
        # Push to a redis list for queue processing
        await redis_client.rpush("sentinel:queue:logs", json.dumps(log_event))
        await redis_client.aclose()
    except Exception as e:
        # Don't fail the API call if Redis is temporarily down
        pass

    return new_log


@router.get("/", response_model=List[LogResponse])
async def list_logs(
    limit: int = 100,
    log_type: Optional[str] = None,
    severity: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(analyst_or_admin)
):
    """
    List security logs with filters (Admin/Analyst only).
    """
    query = select(Log)
    if log_type:
        query = query.where(Log.log_type == log_type)
    if severity:
        query = query.where(Log.severity == severity)
        
    query = query.order_by(Log.timestamp.desc()).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()
