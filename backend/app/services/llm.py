import json
import logging
import httpx
import asyncio
import os
from app.core.config import settings

logger = logging.getLogger("sentinel_ai")

# Model identifier
OLLAMA_MODEL = "qwen2.5:1.5b"

# Single reusable httpx client instance
_client: httpx.AsyncClient = None

def get_http_client() -> httpx.AsyncClient:
    """
    Returns a singleton HTTP client instance.
    """
    global _client
    if _client is None or _client.is_closed:
        # Re-use connection pool for better performance and low memory
        _client = httpx.AsyncClient(timeout=60.0)
    return _client

async def close_llm_client():
    """
    Gracefully closes the shared HTTP client.
    """
    global _client
    if _client is not None and not _client.is_closed:
        await _client.aclose()
        logger.info("Shared LLM HTTP client closed.")

def get_resolved_ollama_url() -> str:
    """
    Resolves the Ollama URL. If running inside Docker and URL points to localhost,
    automatically maps it to host.docker.internal.
    """
    url = settings.OLLAMA_URL
    if os.path.exists('/.dockerenv'):
        if "localhost" in url or "127.0.0.1" in url:
            new_url = url.replace("localhost", "host.docker.internal").replace("127.0.0.1", "host.docker.internal")
            logger.debug(f"Resolved Ollama URL for Docker environment: {new_url}")
            return new_url
    return url

async def check_and_pull_model() -> bool:
    """
    Checks if the Qwen2.5:1.5B model is installed in Ollama.
    If missing, automatically pulls it.
    Handles failures gracefully if Ollama is unreachable.
    """
    logger.info("Initializing Automatic AI Model Management...")
    url = get_resolved_ollama_url()
    client = get_http_client()
    
    # 1. Check if Ollama is running
    try:
        res = await client.get(f"{url}/api/tags", timeout=5.0)
        if res.status_code != 200:
            logger.error(f"Ollama returned unexpected status: {res.status_code}. Skipping auto-download.")
            return False
    except Exception as e:
        logger.warning(
            f"Ollama server is not running or unreachable at {url}. "
            "Skipping auto-setup. Local LLM explanation features will fall back to static mode."
        )
        return False

    # 2. Check if model exists
    try:
        tags_data = res.json()
        models = tags_data.get("models", [])
        model_names = [m.get("name") for m in models]
        
        model_exists = False
        for name in model_names:
            if OLLAMA_MODEL in name or name.startswith(OLLAMA_MODEL):
                model_exists = True
                break
                
        if model_exists:
            logger.info(f"Local AI model '{OLLAMA_MODEL}' verified. Ready to use immediately.")
            return True
            
    except Exception as e:
        logger.error(f"Failed to parse Ollama model tags: {e}")
        return False

    # 3. Pull model if missing
    logger.warning(f"Local AI model '{OLLAMA_MODEL}' not found. Starting download from Ollama registry...")
    
    try:
        # Use stream to read progress chunks
        async with client.stream(
            "POST", 
            f"{url}/api/pull", 
            json={"name": OLLAMA_MODEL},
            timeout=600.0
        ) as response:
            if response.status_code != 200:
                logger.error(f"Failed to pull model: Ollama returned status {response.status_code}")
                return False
                
            async for chunk in response.aiter_text():
                if not chunk.strip():
                    continue
                try:
                    lines = chunk.strip().split("\n")
                    for line in lines:
                        if not line.strip():
                            continue
                        status_data = json.loads(line)
                        status_msg = status_data.get("status", "")
                        completed = status_data.get("completed", 0)
                        total = status_data.get("total", 0)
                        
                        if total > 0:
                            pct = (completed / total) * 100
                            logger.info(f"Ollama Pulling: {status_msg} - {pct:.1f}% ({completed}/{total})")
                        else:
                            logger.info(f"Ollama Pulling: {status_msg}")
                except Exception:
                    pass
                    
        logger.info(f"Local AI model '{OLLAMA_MODEL}' downloaded and loaded successfully.")
        return True
        
    except Exception as e:
        logger.error(f"Failed to download AI model from Ollama: {e}")
        return False

async def log_error_details(endpoint: str, request_data: any, response: any, error_details: str):
    """
    Logs comprehensive debug info when an error occurs.
    """
    url = get_resolved_ollama_url()
    try:
        client = get_http_client()
        ping_res = await client.get(f"{url}/api/tags", timeout=2.0)
        conn_status = "online" if ping_res.status_code == 200 else f"unhealthy ({ping_res.status_code})"
    except Exception as e:
        conn_status = f"offline ({str(e)})"

    logger.error(
        f"\n====== SENTINEL AI COPILOT ERROR DEBUG ======\n"
        f"Request Received: {request_data}\n"
        f"Endpoint Called: {url}{endpoint}\n"
        f"Ollama Connection Status: {conn_status}\n"
        f"Model Used: {OLLAMA_MODEL}\n"
        f"Response Received: {response}\n"
        f"Error Details: {error_details}\n"
        f"============================================="
    )

async def explain_security_incident(incident_data: dict) -> str:
    """
    Generate natural language explanation and mitigation instructions for an incident.
    """
    prompt = (
        "You are an elite Cybersecurity Incident Responder. Explain the following security incident in human-readable terms. "
        "Provide a summary of the threat, the potential business impact, and a clear step-by-step mitigation plan. "
        "Respond in a direct, professional, and technical tone. Keep the explanation concise (2-3 paragraphs).\n\n"
        f"Incident Title: {incident_data.get('title')}\n"
        f"Threat Category: {incident_data.get('threat_category')}\n"
        f"Model Confidence: {incident_data.get('confidence')}\n"
        f"Dynamic Risk Score: {incident_data.get('risk_score')}/100\n"
        f"Severity: {incident_data.get('severity')}\n"
        f"Description: {incident_data.get('description')}\n"
        f"Automated Action Triggered: {incident_data.get('automated_action_taken')}\n"
    )

    url = get_resolved_ollama_url()
    client = get_http_client()
    
    # Ensure model exists before request (self-healing if Ollama restarted)
    await check_and_pull_model()

    response_text = None
    try:
        res = await client.post(
            f"{url}/api/generate",
            json={
                "model": OLLAMA_MODEL,
                "prompt": prompt,
                "stream": False,
                "options": {"temperature": 0.2}
            }
        )
        response_text = f"HTTP {res.status_code} - {res.text[:200]}"
        if res.status_code == 200:
            return res.json().get("response", "").strip()
        else:
            await log_error_details(
                endpoint="/api/generate",
                request_data={"incident_title": incident_data.get('title')},
                response=response_text,
                error_details=f"Ollama returned non-200 status code: {res.status_code}"
            )
    except Exception as e:
        await log_error_details(
            endpoint="/api/generate",
            request_data={"incident_title": incident_data.get('title')},
            response=response_text,
            error_details=f"LLM connection error: {str(e)}"
        )

    # Fallback to static text if LLM is unavailable
    return (
        f"LLM EXPLAINER OFFLINE. Static Remediation Playbook: "
        f"Execute {incident_data.get('automated_action_taken').upper()} checks immediately. "
        f"Verify log signatures for {incident_data.get('threat_category')}. "
        f"Escalate incident to Tier 2 SOC handler for manual threat hunt."
    )

async def chat_assistant(messages: list) -> str:
    """
    Handle chat conversations with the SentinelAI dashboard assistant.
    Expects a list of message dicts: [{"role": "user", "content": "..."}]
    """
    system_prompt = (
        "You are the SentinelAI Security Copilot, a helpful local AI assistant built into the SentinelAI cybersecurity dashboard. "
        "You help SOC analysts understand network status, threat detections, and best practices. "
        "Keep your answers concise, practical, and highly security-focused."
    )
    
    formatted_messages = [{"role": "system", "content": system_prompt}] + messages

    url = get_resolved_ollama_url()
    client = get_http_client()

    # Ensure model exists before request (self-healing if Ollama restarted)
    await check_and_pull_model()

    response_text = None
    try:
        res = await client.post(
            f"{url}/api/chat",
            json={
                "model": OLLAMA_MODEL,
                "messages": formatted_messages,
                "stream": False,
                "options": {"temperature": 0.5}
            }
        )
        response_text = f"HTTP {res.status_code} - {res.text[:200]}"
        if res.status_code == 200:
            return res.json().get("message", {}).get("content", "").strip()
        else:
            err_msg = f"Ollama chat endpoint returned non-200 status code: {res.status_code}"
            await log_error_details(
                endpoint="/api/chat",
                request_data=messages[-1] if messages else "No messages",
                response=response_text,
                error_details=err_msg
            )
            return f"Error: Local AI Copilot received unexpected response from Ollama (Status {res.status_code})."
    except Exception as e:
        await log_error_details(
            endpoint="/api/chat",
            request_data=messages[-1] if messages else "No messages",
            response=response_text,
            error_details=f"LLM chat assistant connection error: {str(e)}"
        )

    return "Error: Local AI Copilot is currently offline or unreachable. Please verify Ollama service status."
