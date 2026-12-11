import pytest
from pydantic import ValidationError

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


def test_jwt_secret_shorter_than_32_bytes_stops_startup() -> None:
    with pytest.raises(ValidationError) as caught:
        Settings(
            _env_file=None,
            mongodb_uri="mongodb://unused:27017",
            cors_origins=["http://localhost:5173"],
            jwt_secret="x" * 31,
        )

    assert [error["loc"] for error in caught.value.errors()] == [("jwt_secret",)]


def test_jwt_secret_length_is_measured_in_bytes() -> None:
    # 11 three-byte characters: 11 characters but 33 bytes, so it is accepted.
    settings = Settings(
        _env_file=None,
        mongodb_uri="mongodb://unused:27017",
        cors_origins=["http://localhost:5173"],
        jwt_secret="€" * 11,
    )

    assert settings.jwt_secret == "€" * 11
