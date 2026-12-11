from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Configuration read once from the environment (or backend/.env).

    Constructing it raises if a required value is missing, so a misconfigured
    deploy fails at startup instead of on the first request.
    """

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    mongodb_uri: str
    mongodb_db: str = "event_booking"
