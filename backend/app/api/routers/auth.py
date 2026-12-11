from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.api.dependencies import get_auth_service, get_settings
from app.api.schemas.auth import RegisterRequest, TokenResponse, UserResponse
from app.config import Settings
from app.services.auth_service import Authenticated, AuthService

router = APIRouter(prefix="/api/auth")


def _token_response(authenticated: Authenticated, settings: Settings) -> TokenResponse:
    return TokenResponse(
        access_token=authenticated.access_token,
        expires_in=settings.jwt_expires_minutes * 60,
        user=UserResponse.from_user(authenticated.user),
    )


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(
    body: RegisterRequest,
    auth: Annotated[AuthService, Depends(get_auth_service)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> TokenResponse:
    authenticated = await auth.register(name=body.name, email=body.email, password=body.password)
    return _token_response(authenticated, settings)
