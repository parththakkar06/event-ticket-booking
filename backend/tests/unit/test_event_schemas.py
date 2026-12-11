from datetime import UTC, datetime
from typing import Any

import pytest
from pydantic import ValidationError

from app.api.schemas.events import EventCreate


def valid_payload(**overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "code": " coldplay-mum-26 ",
        "name": "  Coldplay: Music of the Spheres ",
        "venue": "DY Patil Stadium, Navi Mumbai",
        "category": "concert",
        "starts_at": "2026-12-20T19:00:00+05:30",
        "price_paise": 450000,
        "seats_available": 120,
    }
    payload.update(overrides)
    return payload


def test_event_create_accepts_a_valid_event_and_normalises_it() -> None:
    event = EventCreate.model_validate(valid_payload())

    assert event.model_dump() == {
        "code": "COLDPLAY-MUM-26",
        "name": "Coldplay: Music of the Spheres",
        "venue": "DY Patil Stadium, Navi Mumbai",
        "category": "concert",
        "starts_at": datetime(2026, 12, 20, 13, 30, tzinfo=UTC),
        "price_paise": 450000,
        "seats_available": 120,
    }


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("code", "AB"),
        ("name", "   "),
        ("name", "x" * 121),
        ("venue", ""),
        ("category", "opera"),
        ("starts_at", "2026-12-20T19:00:00"),  # no offset
        ("price_paise", -1),
        ("price_paise", 10_000_001),
        ("price_paise", 4500.5),
        ("price_paise", "450000"),
        ("seats_available", 0),
        ("seats_available", 100_001),
        ("seats_available", True),
    ],
)
def test_event_create_rejects_an_invalid_field(field: str, value: Any) -> None:
    with pytest.raises(ValidationError) as caught:
        EventCreate.model_validate(valid_payload(**{field: value}))

    assert [error["loc"] for error in caught.value.errors()] == [(field,)]


def test_event_create_rejects_unknown_fields() -> None:
    with pytest.raises(ValidationError) as caught:
        EventCreate.model_validate(valid_payload(role="admin"))

    assert [error["type"] for error in caught.value.errors()] == ["extra_forbidden"]
