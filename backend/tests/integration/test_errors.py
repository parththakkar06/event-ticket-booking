from httpx import AsyncClient


async def test_unknown_route_returns_404_with_error_envelope(client: AsyncClient) -> None:
    response = await client.get("/api/no-such-route")

    assert response.status_code == 404
    assert response.json() == {
        "error": {"code": "NOT_FOUND", "message": "The requested resource was not found."}
    }


async def test_wrong_method_on_known_route_returns_405_with_error_envelope(
    client: AsyncClient,
) -> None:
    response = await client.post("/api/health")

    assert response.status_code == 405
    assert response.json() == {
        "error": {
            "code": "METHOD_NOT_ALLOWED",
            "message": "This method is not allowed on this resource.",
        }
    }
