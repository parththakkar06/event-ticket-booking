from fastapi import FastAPI
from httpx import AsyncClient

from tests.integration.factories import auth_headers, event_payload, register_admin, register_user


async def test_admin_creates_an_event(client: AsyncClient, app: FastAPI) -> None:
    admin = await register_admin(client, app)

    response = await client.post(
        "/api/events", json=event_payload(), headers=auth_headers(admin["access_token"])
    )

    assert response.status_code == 201
    event = response.json()
    assert event == {
        "id": event["id"],
        "code": "COLDPLAY-MUM-26",
        "name": "Coldplay: Music of the Spheres",
        "venue": "DY Patil Stadium, Navi Mumbai",
        "category": "concert",
        "starts_at": "2026-12-20T13:30:00Z",
        "price_paise": 450000,
        "seats_available": 120,
    }
    assert response.headers["location"] == f"/api/events/{event['id']}"


async def test_non_admin_cannot_create_an_event(client: AsyncClient, app: FastAPI) -> None:
    user = await register_user(client)

    response = await client.post(
        "/api/events", json=event_payload(), headers=auth_headers(user["access_token"])
    )

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "ADMIN_ONLY"
    assert await app.state.database["events"].count_documents({}) == 0


async def test_role_changes_apply_to_an_existing_token(client: AsyncClient, app: FastAPI) -> None:
    user = await register_user(client)
    headers = auth_headers(user["access_token"])
    users = app.state.database["users"]

    await users.update_one({"email": user["user"]["email"]}, {"$set": {"role": "admin"}})
    promoted = await client.post("/api/events", json=event_payload(), headers=headers)

    await users.update_one({"email": user["user"]["email"]}, {"$set": {"role": "user"}})
    demoted = await client.post(
        "/api/events", json=event_payload(code="OTHER-EVENT"), headers=headers
    )

    assert promoted.status_code == 201
    assert demoted.status_code == 403
    assert demoted.json()["error"]["code"] == "ADMIN_ONLY"


async def test_unauthenticated_create_returns_401(client: AsyncClient, app: FastAPI) -> None:
    response = await client.post("/api/events", json=event_payload())

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHENTICATED"
    assert await app.state.database["events"].count_documents({}) == 0


async def test_create_with_an_existing_code_in_another_case_returns_409(
    client: AsyncClient, app: FastAPI
) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])
    first = await client.post(
        "/api/events", json=event_payload(code="COLDPLAY-MUM-26"), headers=headers
    )
    assert first.status_code == 201

    response = await client.post(
        "/api/events", json=event_payload(code=" coldplay-mum-26 "), headers=headers
    )

    assert response.status_code == 409
    assert response.json()["error"] == {
        "code": "EVENT_CODE_TAKEN",
        "message": "An event with code COLDPLAY-MUM-26 already exists.",
    }
    assert await app.state.database["events"].count_documents({}) == 1


async def test_create_with_starts_at_in_the_past_returns_422(
    client: AsyncClient, app: FastAPI
) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])

    # The frozen clock reads 2026-12-11 10:00 UTC; this is one minute earlier.
    response = await client.post(
        "/api/events", json=event_payload(starts_at="2026-12-11T09:59:00Z"), headers=headers
    )

    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "VALIDATION_ERROR"
    assert [detail["field"] for detail in error["details"]] == ["starts_at"]
    assert await app.state.database["events"].count_documents({}) == 0


async def test_invalid_fields_return_422_with_one_detail_per_field(
    client: AsyncClient, app: FastAPI
) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])
    body = event_payload(
        code="x!",
        name="   ",
        category="opera",
        starts_at="2026-12-20T19:00:00",
        price_paise=2.5,
        seats_available=0,
    )
    del body["venue"]

    response = await client.post("/api/events", json=body, headers=headers)

    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "VALIDATION_ERROR"
    assert sorted(detail["field"] for detail in error["details"]) == [
        "category",
        "code",
        "name",
        "price_paise",
        "seats_available",
        "starts_at",
        "venue",
    ]


async def test_a_free_event_can_be_created(client: AsyncClient, app: FastAPI) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])

    response = await client.post("/api/events", json=event_payload(price_paise=0), headers=headers)

    assert response.status_code == 201
    assert response.json()["price_paise"] == 0


async def test_a_start_outside_the_supported_years_returns_422(
    client: AsyncClient, app: FastAPI
) -> None:
    headers = auth_headers((await register_admin(client, app))["access_token"])

    response = await client.post(
        "/api/events", json=event_payload(starts_at="9999-12-31T23:59:59-05:00"), headers=headers
    )

    assert response.status_code == 422
    assert [d["field"] for d in response.json()["error"]["details"]] == ["starts_at"]
