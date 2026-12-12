from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.api.dependencies import (
    get_auth_service,
    get_current_user,
    get_settings,
    limit_attempts,
)
from app.api.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserResponse
from app.config import Settings
from app.domain.models import User
from app.services.auth_service import Authenticated, AuthService

router = APIRouter(prefix="/api/auth")


def _token_response(authenticated: Authenticated, settings: Settings) -> TokenResponse:
    return TokenResponse(
        access_token=authenticated.access_token,
        expires_in=settings.jwt_expires_minutes * 60,
        user=UserResponse.from_user(authenticated.user),
    )


@router.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(limit_attempts("register", per_minute=3))],
)
async def register(
    body: RegisterRequest,
    auth: Annotated[AuthService, Depends(get_auth_service)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> TokenResponse:
    authenticated = await auth.register(name=body.name, email=body.email, password=body.password)
    return _token_response(authenticated, settings)


@router.post("/login", dependencies=[Depends(limit_attempts("login", per_minute=5))])
async def login(
    body: LoginRequest,
    auth: Annotated[AuthService, Depends(get_auth_service)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> TokenResponse:
    authenticated = await auth.login(email=body.email, password=body.password)
    return _token_response(authenticated, settings)


@router.get("/me")
async def me(user: Annotated[User, Depends(get_current_user)]) -> UserResponse:
    return UserResponse.from_user(user)
