"""Adds six sample events through the API."""

from datetime import date

from httpx import AsyncClient


async def seed_events(client: AsyncClient, email: str, password: str, today: date) -> list[str]:
    raise NotImplementedError
