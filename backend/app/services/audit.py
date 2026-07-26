import logging
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.audit_log import AuditLog

logger = logging.getLogger("sentinel_ai")


async def log_action(
    db: AsyncSession,
    action: str,
    user_id: uuid.UUID | None = None,
    ip_address: str | None = None,
    details: str | None = None,
) -> AuditLog:
    """
    Log an administrative or security-sensitive action to the database audit trail.
    """
    try:
        audit_log = AuditLog(
            user_id=user_id,
            action=action,
            ip_address=ip_address,
            details=details,
        )
        db.add(audit_log)
        await db.commit()
        await db.refresh(audit_log)
        logger.info(f"Audit Logged: action={action} user_id={user_id} ip={ip_address}")
        return audit_log
    except Exception as e:
        logger.error(f"Failed to write audit log: {e}")
        await db.rollback()
        raise
