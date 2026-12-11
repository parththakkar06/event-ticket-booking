from fastapi import FastAPI
from httpx import AsyncClient

from tests.integration.factories import auth_headers, event_payload, register_admin, register_user


async def test_admin_deletes_an_event_without_bookings(client: AsyncClient, app: FastAPI) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])
    created = await client.post("/api/events", json=event_payload(), headers=headers)
    event_id = created.json()["id"]

    response = await client.delete(f"/api/events/{event_id}", headers=headers)

    assert response.status_code == 204
    assert response.content == b""
    # GET /api/events/{id} arrives in Phase 4 (T065); until then, check the store.
    assert await app.state.database["events"].count_documents({}) == 0


async def test_non_admin_delete_returns_403(client: AsyncClient, app: FastAPI) -> None:
    admin_headers = auth_headers((await register_admin(client, app))["access_token"])
    created = await client.post("/api/events", json=event_payload(), headers=admin_headers)
    user_headers = auth_headers((await register_user(client))["access_token"])

    response = await client.delete(f"/api/events/{created.json()['id']}", headers=user_headers)

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "ADMIN_ONLY"
    assert await app.state.database["events"].count_documents({}) == 1
