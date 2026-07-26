import pytest
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from app.main import app
from app.core.database import get_db, Base
from app.models.user import User
from app.core.security import hash_password

# Test database setup (async SQLite)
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
async def test_assets_and_logs_lifecycle(db_session):
    # Override get_db dependency
    async def override_get_db():
        yield db_session
        
    app.dependency_overrides[get_db] = override_get_db
    
    # 1. Create a default analyst user in db for authentication
    analyst_user = User(
        username="analyst_test",
        email="analyst@example.com",
        hashed_password=hash_password("password123"),
        role="analyst"
    )
    db_session.add(analyst_user)
    await db_session.commit()
    await db_session.refresh(analyst_user)
    
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # Get login token
        login_res = await ac.post("/api/auth/login", json={
            "username_or_email": "analyst_test",
            "password": "password123"
        })
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # 2. Create Asset
        asset_payload = {
            "name": "Database Server",
            "ip_address": "192.168.1.50",
            "mac_address": "AA:BB:CC:DD:EE:FF",
            "os_type": "Linux",
            "criticality": "high"
        }
        res = await ac.post("/api/assets/", json=asset_payload, headers=headers)
        assert res.status_code == 201
        asset_data = res.json()
        assert asset_data["name"] == "Database Server"
        asset_id = asset_data["id"]

        # 3. Ingest Log for this asset IP
        log_payload = {
            "log_type": "auth",
            "severity": "warning",
            "raw_payload": {
                "user": "root",
                "status": "failed_login",
                "port": 22
            },
            "asset_ip": "192.168.1.50"
        }
        res = await ac.post("/api/logs/ingest", json=log_payload, headers=headers)
        assert res.status_code == 201
        log_data = res.json()
        assert log_data["log_type"] == "auth"
        assert log_data["severity"] == "warning"
        assert log_data["asset_id"] == asset_id  # Asset resolved automatically!

        # 4. List Logs
        res = await ac.get("/api/logs/", headers=headers)
        assert res.status_code == 200
        logs_list = res.json()
        assert len(logs_list) >= 1
        assert logs_list[0]["raw_payload"]["user"] == "root"

    app.dependency_overrides.clear()
