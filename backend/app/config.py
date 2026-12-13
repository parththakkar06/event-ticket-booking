from typing import Annotated

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class DatabaseSettings(BaseSettings):
    """The settings needed to reach the database, all that the admin script uses."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    mongodb_uri: str
    mongodb_db: str = "event_booking"


class Settings(DatabaseSettings):
    """The API's configuration, read once from the environment (or backend/.env).

    Constructing it raises if a required value is missing, so a misconfigured
    deploy fails at startup instead of on the first request.
    """

    # NoDecode: the variable is a plain comma-separated list (08 §4), not JSON.
    cors_origins: Annotated[list[str], NoDecode]
    jwt_secret: str
    jwt_expires_minutes: int = 60
    # True only behind proxies that set the client's address, as on Render (06 §5).
    trust_proxy_headers: bool = False

    @field_validator("jwt_secret")
    @classmethod
    def require_long_secret(cls, value: str) -> str:
        # HS256 is only as strong as its key; 32 random bytes is the floor (06 §4).
        if len(value.encode()) < 32:
            raise ValueError("JWT_SECRET must be at least 32 bytes.")
        return value

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_comma_separated(cls, value: object) -> object:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value
