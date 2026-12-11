from typing import Any

import pytest
from fastapi import FastAPI
from httpx import AsyncClient

from tests.integration.factories import auth_headers, event_payload, register_admin

UNKNOWN_ID = "6b1c2d63cb54e8327f1f9d5c"  # well-formed, but no event has it
MALFORMED_ID = "not-an-object-id"

_UPDATE_BODY: dict[str, Any] = {k: v for k, v in event_payload().items() if k != "seats_available"}

REQUESTS = [
    pytest.param("PUT", "/api/events/{id}", _UPDATE_BODY, id="update"),
    pytest.param("DELETE", "/api/events/{id}", None, id="delete"),
    pytest.param("POST", "/api/events/{id}/add-seats", {"seats": 5}, id="add-seats"),
]


@pytest.mark.parametrize("event_id", [UNKNOWN_ID, MALFORMED_ID], ids=["unknown", "malformed"])
@pytest.mark.parametrize(("method", "path", "body"), REQUESTS)
async def test_unknown_or_malformed_event_id_returns_404(
    client: AsyncClient,
    app: FastAPI,
    method: str,
    path: str,
    body: dict[str, Any] | None,
    event_id: str,
) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])

    response = await client.request(method, path.format(id=event_id), json=body, headers=headers)

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "EVENT_NOT_FOUND"
