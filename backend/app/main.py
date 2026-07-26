import logging
import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
import redis.asyncio as aioredis

from app.core.config import settings
from app.core.logging import setup_logging
from app.core.database import get_db, Base, engine

# Import models for registration
from app.models.user import User
from app.models.audit_log import AuditLog
from app.models.asset import Asset
from app.models.log import Log
from app.models.incident import Incident

# Import Routers
from app.api.auth import router as auth_router
from app.api.users import router as users_router
from app.api.assets import router as assets_router
from app.api.logs import router as logs_router
from app.api.incidents import router as incidents_router
from app.api.ai import router as ai_router
from app.api.ws import router as ws_router

# Initialize logger
logger = logging.getLogger("sentinel_ai")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup tasks
    setup_logging(level=settings.LOG_LEVEL, json_format=settings.LOG_JSON)
    logger.info("Initializing SentinelAI Backend...")
    
    # Verify & Create DB Tables
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        logger.info("Database tables created or verified successfully.")
    except Exception as e:
        logger.critical(f"Database connection/initialization failed during startup: {e}")
        
    # Initialize & Pre-load ML Models
    try:
        from app.ml.models import get_models
        get_models()
        logger.info("ML Models initialized successfully.")
    except Exception as e:
        logger.error(f"Failed to initialize ML models on startup: {e}")
        
    # Check and pull local Qwen model from Ollama
    try:
        from app.services.llm import check_and_pull_model
        asyncio.create_task(check_and_pull_model())
    except Exception as e:
        logger.error(f"Failed to run Ollama model management on startup: {e}")
        # We don't raise here so the container can start and expose a failing healthcheck
        
    # Verify Redis Connection
    try:
        redis_client = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
        await redis_client.ping()
        await redis_client.aclose()
        logger.info("Redis connection verified successfully.")
    except Exception as e:
        logger.critical(f"Redis connection failed during startup: {e}")

    # Start Background Log Processor Worker
    from app.services.worker import start_worker
    start_worker()
    logger.info("Background log processor worker started.")

    # Start WebSocket Redis Pub/Sub Listener
    from app.api.ws import start_ws_listener
    start_ws_listener()
    logger.info("WebSocket Redis listener started.")

    yield
    
    # Shutdown tasks
    logger.info("Shutting down SentinelAI Backend...")
    from app.services.worker import stop_worker
    stop_worker()
    logger.info("Background log processor worker stopped.")
    
    from app.api.ws import stop_ws_listener
    stop_ws_listener()
    logger.info("WebSocket Redis listener stopped.")

    from app.services.llm import close_llm_client
    await close_llm_client()
    logger.info("Shared LLM HTTP client closed.")

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="SentinelAI Backend API - Adaptive AI-Driven Cyber Defense System",
    version="1.0.0",
    lifespan=lifespan,
)

# Register API Routers
app.include_router(auth_router, prefix="/api")
app.include_router(users_router, prefix="/api")
app.include_router(assets_router, prefix="/api")
app.include_router(logs_router, prefix="/api")
app.include_router(incidents_router, prefix="/api")
app.include_router(ai_router, prefix="/api")
app.include_router(ws_router, prefix="/api")

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health", status_code=status.HTTP_200_OK)
async def health_check(db: AsyncSession = Depends(get_db)):
    """
    Check the health of the backend API, Postgres database, and Redis cache.
    """
    db_status = "healthy"
    redis_status = "healthy"
    
    # Test DB
    try:
        await db.execute(text("SELECT 1"))
    except Exception as e:
        logger.error(f"Healthcheck: DB connection failed: {e}")
        db_status = f"unhealthy: {str(e)}"

    # Test Redis
    try:
        redis_client = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
        await redis_client.ping()
        await redis_client.aclose()
    except Exception as e:
        logger.error(f"Healthcheck: Redis connection failed: {e}")
        redis_status = f"unhealthy: {str(e)}"
        
    overall_status = "healthy"
    if db_status != "healthy" or redis_status != "healthy":
        overall_status = "unhealthy"

    return {
        "status": overall_status,
        "services": {
            "database": db_status,
            "redis": redis_status,
            "api": "healthy"
        }
    }

@app.get("/")
async def root():
    return {
        "message": f"Welcome to {settings.PROJECT_NAME} API",
        "version": "1.0.0",
        "docs_url": "/docs"
    }
