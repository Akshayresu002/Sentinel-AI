import asyncio
import json
import logging
import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
import redis.asyncio as aioredis

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.log import Log
from app.models.asset import Asset
from app.models.incident import Incident
from app.ml.features import extract_features
from app.ml.models import classify_threat, detect_anomaly
from app.services.response import calculate_risk, determine_response, get_default_mitigation

logger = logging.getLogger("sentinel_ai")

# Flag to control consumer loop
_running = False
_consumer_task = None


async def process_log_event(log_data: dict, db: AsyncSession, redis_client: aioredis.Redis):
    """
    Process a single log event:
    1. Resolve asset and criticality
    2. Extract numeric feature vector
    3. Run Machine Learning models (Threat Classifier & Anomaly Detector)
    4. Dynamically calculate risk score
    5. Trigger response actions and log incident if necessary
    """
    asset_id_str = log_data.get("asset_id")
    asset_criticality = "medium"
    asset = None
    
    # 1. Resolve Asset Criticality
    if asset_id_str:
        try:
            asset_uuid = uuid.UUID(asset_id_str)
            res = await db.execute(select(Asset).where(Asset.id == asset_uuid))
            asset = res.scalar_one_or_none()
            if asset:
                asset_criticality = asset.criticality
        except Exception as e:
            logger.error(f"Worker asset resolution error: {e}")

    # 2. Feature Extraction
    features = extract_features(log_data, asset_criticality)

    # 3. Model Inference
    threat_category, confidence = classify_threat(features)
    is_anomaly = detect_anomaly(features)

    # Check if there are recent incidents for this asset to adjust risk
    has_recent = False
    if asset:
        inc_res = await db.execute(
            select(Incident).where(Incident.asset_id == asset.id).limit(1)
        )
        if inc_res.scalar_one_or_none():
            has_recent = True

    # 4. Risk Scorer
    risk_score = calculate_risk(
        severity=log_data.get("severity", "info"),
        confidence=confidence if threat_category != "normal" else 1.0,
        asset_criticality=asset_criticality,
        has_recent_incidents=has_recent
    )

    # Determine if incident needs to be raised
    # Raise incident if threat is classified as malicious (not normal) or if an anomaly is detected
    should_raise = (threat_category != "normal" and confidence > 0.45) or is_anomaly

    if should_raise:
        # Determine playbook response
        response_action = determine_response(threat_category, risk_score)
        
        # Incident Details
        title = f"Threat Detected: {threat_category.replace('_', ' ').title()}"
        severity_level = "medium"
        if risk_score >= 75.0:
            severity_level = "critical"
        elif risk_score >= 50.0:
            severity_level = "high"
        elif risk_score >= 25.0:
            severity_level = "medium"
        else:
            severity_level = "low"

        desc = (
            f"Machine Learning pipeline detected a security incident. "
            f"Log type: {log_data.get('log_type')}. "
            f"Threat Classifier: {threat_category} (confidence: {confidence:.2f}). "
            f"Anomaly Detector flag: {'Yes' if is_anomaly else 'No'}. "
            f"Payload: {json.dumps(log_data.get('raw_payload'))}"
        )

        mitigation = get_default_mitigation(threat_category, response_action)

        new_incident = Incident(
            asset_id=asset.id if asset else None,
            title=title,
            description=desc,
            threat_category=threat_category if threat_category != "normal" else "anomaly",
            confidence=confidence if threat_category != "normal" else 0.85,
            severity=severity_level,
            risk_score=risk_score,
            suggested_mitigation=mitigation,
            automated_action_taken=response_action,
            status="open"
        )
        db.add(new_incident)
        await db.commit()
        await db.refresh(new_incident)

        logger.warning(
            f"INCIDENT RAISED: id={new_incident.id} title='{title}' risk={risk_score} action={response_action}"
        )

        # Publish incident event for WebSockets pushing to Frontend
        incident_event = {
            "id": str(new_incident.id),
            "asset_id": str(new_incident.asset_id) if new_incident.asset_id else None,
            "title": new_incident.title,
            "description": new_incident.description,
            "threat_category": new_incident.threat_category,
            "confidence": new_incident.confidence,
            "severity": new_incident.severity,
            "risk_score": new_incident.risk_score,
            "status": new_incident.status,
            "suggested_mitigation": new_incident.suggested_mitigation,
            "automated_action_taken": new_incident.automated_action_taken,
            "created_at": new_incident.created_at.isoformat()
        }
        await redis_client.publish("sentinel:incidents", json.dumps(incident_event))


async def log_queue_consumer():
    """
    Log Ingestion Queue Consumer.
    Reads logs from Redis queue and processes them asynchronously.
    """
    global _running
    _running = True
    logger.info("SentinelAI Log Processor Worker started.")

    redis_client = aioredis.from_url(settings.REDIS_URL, decode_responses=True)

    while _running:
        try:
            # Pop log event from queue (blocking read)
            result = await redis_client.blpop("sentinel:queue:logs", timeout=2)
            if result:
                _, log_str = result
                log_data = json.loads(log_str)
                
                # Execute database transaction
                async with AsyncSessionLocal() as db:
                    await process_log_event(log_data, db, redis_client)
                    
        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error(f"Worker queue consumer error: {e}")
            await asyncio.sleep(2)  # Avoid tight error loop

    await redis_client.aclose()
    logger.info("SentinelAI Log Processor Worker stopped.")


def start_worker():
    """
    Start the background queue consumer task.
    """
    global _consumer_task
    if _consumer_task is None:
        _consumer_task = asyncio.create_task(log_queue_consumer())


def stop_worker():
    """
    Stop the background queue consumer task.
    """
    global _running, _consumer_task
    _running = False
    if _consumer_task:
        _consumer_task.cancel()
        _consumer_task = None
