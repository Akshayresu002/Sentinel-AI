import pytest
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from app.main import app
from app.core.database import get_db, Base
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
async def test_register_and_login(db_session):
    # Override get_db dependency
    async def override_get_db():
        yield db_session
        
    app.dependency_overrides[get_db] = override_get_db
    
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # 1. Register first user (should automatically become Admin)
        register_payload = {
            "username": "admin_test",
            "email": "admin@example.com",
            "password": "strongpassword123",
            "role": "viewer"  # Request viewer but first user gets admin
        }
        res = await ac.post("/api/auth/register", json=register_payload)
        assert res.status_code == 201
        data = res.json()
        assert data["username"] == "admin_test"
        assert data["role"] == "admin"  # first user auto-promotion

        # 2. Login
        login_payload = {
            "username_or_email": "admin_test",
            "password": "strongpassword123"
        }
        res = await ac.post("/api/auth/login", json=login_payload)
        assert res.status_code == 200
        token_data = res.json()
        assert "access_token" in token_data
        assert token_data["token_type"] == "bearer"

        # 3. Retrieve /me
        headers = {"Authorization": f"Bearer {token_data['access_token']}"}
        res = await ac.get("/api/auth/me", headers=headers)
        assert res.status_code == 200
        me_data = res.json()
        assert me_data["username"] == "admin_test"
        assert me_data["role"] == "admin"
        
    app.dependency_overrides.clear()
