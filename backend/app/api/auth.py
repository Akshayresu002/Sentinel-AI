import logging
from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.config import settings
from app.core.database import get_db
from app.core.security import hash_password, verify_password, create_access_token
from app.models.user import User
from app.schemas.user import UserCreate, UserResponse, Token, LoginRequest
from app.services.audit import log_action
from app.api.deps import get_current_active_user

router = APIRouter(prefix="/auth", tags=["Authentication"])
logger = logging.getLogger("sentinel_ai")


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(
    user_in: UserCreate, 
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """
    Register a new user in SentinelAI.
    The very first user registered automatically receives the 'admin' role.
    """
    # Check if user already exists
    existing_username = await db.execute(select(User).where(User.username == user_in.username))
    if existing_username.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered"
        )
        
    existing_email = await db.execute(select(User).where(User.email == user_in.email))
    if existing_email.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )

    # Check if this is the first user
    count_res = await db.execute(select(func.count()).select_from(User))
    user_count = count_res.scalar() or 0

    role = user_in.role
    if user_count == 0:
        role = "admin"
        logger.info("Initializing first system user as administrator.")
    else:
        # Enforce viewer role on self-registration unless admin promotes
        role = "viewer"

    hashed_pw = hash_password(user_in.password)
    new_user = User(
        username=user_in.username,
        email=user_in.email,
        hashed_password=hashed_pw,
        role=role,
    )
    
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)
    
    # Audit log
    await log_action(
        db,
        action="user_register",
        user_id=new_user.id,
        ip_address=request.client.host if request.client else None,
        details=f"Username: {new_user.username}, Assigned Role: {new_user.role}"
    )

    return new_user


@router.post("/login", response_model=Token)
async def login(
    request: Request,
    login_data: LoginRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Authenticate a user using JSON request body and return a JWT access token.
    """
    # Query by username or email
    result = await db.execute(
        select(User).where(
            (User.username == login_data.username_or_email) | 
            (User.email == login_data.username_or_email)
        )
    )
    user = result.scalar_one_or_none()
    
    if not user or not verify_password(login_data.password, user.hashed_password):
        # Audit login failure
        await log_action(
            db,
            action="user_login_failed",
            ip_address=request.client.host if request.client else None,
            details=f"Attempted identity: {login_data.username_or_email}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect username/email or password"
        )
        
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User account is deactivated"
        )

    # Audit login success
    await log_action(
        db,
        action="user_login_success",
        user_id=user.id,
        ip_address=request.client.host if request.client else None,
        details=f"Username: {user.username}"
    )

    access_token = create_access_token(subject=user.id)
    return {"access_token": access_token, "token_type": "bearer"}


@router.post("/login/swagger", response_model=Token, include_in_schema=False)
async def login_swagger(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db)
):
    """
    OAuth2 compatible token login, for Swagger UI validation support.
    """
    result = await db.execute(
        select(User).where(
            (User.username == form_data.username) | 
            (User.email == form_data.username)
        )
    )
    user = result.scalar_one_or_none()
    
    if not user or not verify_password(form_data.password, user.hashed_password):
        await log_action(
            db,
            action="user_login_swagger_failed",
            ip_address=request.client.host if request.client else None,
            details=f"Attempted: {form_data.username}"
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect username/email or password"
        )

    await log_action(
        db,
        action="user_login_swagger_success",
        user_id=user.id,
        ip_address=request.client.host if request.client else None,
        details=f"Username: {user.username}"
    )

    access_token = create_access_token(subject=user.id)
    return {"access_token": access_token, "token_type": "bearer"}


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_active_user)):
    """
    Get current authenticated user profile.
    """
    return current_user
