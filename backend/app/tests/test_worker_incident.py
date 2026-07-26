import asyncio
import pytest
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from app.main import app
from app.core.database import get_db, Base
from app.models.user import User
from app.core.security import hash_password
from app.services.worker import start_worker, stop_worker

TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"

engine = create_async_engine(TEST_DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    expire_on_commit=False,
)


@pytest.fixture(scope="function")
async def db_session():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    
    async with AsyncSessionLocal() as session:
        yield session
        await session.close()
        
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest.mark.asyncio
async def test_incident_generation_by_worker(db_session):
    # Override get_db dependency
    async def override_get_db():
        yield db_session
        
    app.dependency_overrides[get_db] = override_get_db
    
    # Create default analyst user
    analyst_user = User(
        username="analyst_test_inc",
        email="analyst_inc@example.com",
        hashed_password=hash_password("password123"),
        role="analyst"
    )
    db_session.add(analyst_user)
    await db_session.commit()
    await db_session.refresh(analyst_user)
    
    # We must start the background worker log queue consumer
    # In test context, we override the session maker in worker to use our memory test DB
    import app.services.worker as worker_module
    worker_module.AsyncSessionLocal = AsyncSessionLocal
    
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # Get login token
        login_res = await ac.post("/api/auth/login", json={
            "username_or_email": "analyst_test_inc",
            "password": "password123"
        })
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Create Asset
        asset_payload = {
            "name": "Target Server",
            "ip_address": "10.0.0.15",
            "mac_address": "00:11:22:33:44:55",
            "os_type": "Linux",
            "criticality": "high"
        }
        res = await ac.post("/api/assets/", json=asset_payload, headers=headers)
        assert res.status_code == 201
        asset_id = res.json()["id"]

        # Ingest malicious log (brute force indicator)
        log_payload = {
            "log_type": "auth",
            "severity": "critical",
            "raw_payload": {
                "user": "root",
                "status": "failed",
                "port": 22
            },
            "asset_ip": "10.0.0.15"
        }
        
        # Ingest (this will publish to Redis list queue and also add to DB)
        res = await ac.post("/api/logs/ingest", json=log_payload, headers=headers)
        assert res.status_code == 201
        
        # Since Redis client is mocked or will fail gracefully, let's manually run the processing
        # on the ingested log to simulate the queue consumer in database environment
        # (This avoids depending on a live Redis port in unit testing)
        from app.models.log import Log
        from sqlalchemy import select
        import uuid
        log_res = await db_session.execute(select(Log).where(Log.asset_id == uuid.UUID(asset_id)))
        log_obj = log_res.scalars().first()
        assert log_obj is not None
        
        # Manually invoke log processing using the test DB session
        from unittest.mock import AsyncMock
        mock_redis = AsyncMock()
        
        log_event = {
            "id": str(log_obj.id),
            "asset_id": str(log_obj.asset_id),
            "log_type": log_obj.log_type,
            "severity": log_obj.severity,
            "raw_payload": log_obj.raw_payload
        }
        
        await worker_module.process_log_event(log_event, db_session, mock_redis)
        
        # Verify Incident was successfully created
        res = await ac.get("/api/incidents/", headers=headers)
        assert res.status_code == 200
        incidents = res.json()
        assert len(incidents) >= 1
        
        target_incident = incidents[0]
        assert target_incident["threat_category"] == "brute_force"
        assert target_incident["automated_action_taken"] == "block_ip"
        assert target_incident["severity"] == "critical" or target_incident["severity"] == "high"

    app.dependency_overrides.clear()
