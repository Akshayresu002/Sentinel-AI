import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.models.incident import Incident
from app.models.user import User
from app.schemas.ai import ChatRequest, ChatResponse, IncidentExplanationResponse
from app.services.llm import explain_security_incident, chat_assistant
from app.api.deps import RoleChecker

router = APIRouter(prefix="/ai", tags=["AI Copilot"])

# Analyst or Admin required for AI operations
analyst_or_admin = RoleChecker(allowed_roles=["admin", "analyst"])


@router.post("/explain/{incident_id}", response_model=IncidentExplanationResponse)
async def explain_incident(
    incident_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(analyst_or_admin)
):
    """
    Invoke local LLM to generate an explanation and mitigation advice for a security incident.
    Persists the result in the incident's suggested_mitigation field.
    """
    result = await db.execute(select(Incident).where(Incident.id == incident_id))
    incident = result.scalar_one_or_none()
    if not incident:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found")

    incident_data = {
        "title": incident.title,
        "threat_category": incident.threat_category,
        "confidence": incident.confidence,
        "risk_score": incident.risk_score,
        "severity": incident.severity,
        "description": incident.description,
        "automated_action_taken": incident.automated_action_taken
    }

    # Generate explanation from Qwen LLM
    explanation = await explain_security_incident(incident_data)

    # Save to database
    incident.suggested_mitigation = explanation
    await db.commit()

    return {"explanation": explanation}


@router.post("/chat", response_model=ChatResponse)
async def chat_copilot(
    chat_req: ChatRequest,
    current_user: User = Depends(analyst_or_admin)
):
    """
    Dashboard AI Copilot Chat. Allows analysts to ask questions about system threats and mitigations.
    """
    # Convert Pydantic models to dict format for Ollama client
    messages = [{"role": m.role, "content": m.content} for m in chat_req.messages]
    
    response = await chat_assistant(messages)
    return {"response": response}
