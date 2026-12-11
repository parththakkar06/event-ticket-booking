import pytest

from app.config import Settings


def test_cors_origins_are_read_from_a_comma_separated_variable(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("MONGODB_URI", "mongodb://unused:27017")
    monkeypatch.setenv("JWT_SECRET", "unit-test-signing-key-not-a-real-secret-00000000")
    monkeypatch.setenv("CORS_ORIGINS", " https://tickets.example , http://localhost:5173 ,")

    # _env_file=None: read only the environment, never a developer's backend/.env.
    settings = Settings(_env_file=None)

    assert settings.cors_origins == ["https://tickets.example", "http://localhost:5173"]
