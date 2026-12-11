from datetime import datetime
from typing import Any

from pymongo.asynchronous.database import AsyncDatabase

from app.domain.models import Role, User


class MongoUserRepository:
    def __init__(self, database: AsyncDatabase[dict[str, Any]]) -> None:
        self._users = database["users"]

    async def add(
        self, name: str, email: str, password_hash: str, role: Role, now: datetime
    ) -> User:
        result = await self._users.insert_one(
            {
                "name": name,
                "email": email,
                "password_hash": password_hash,
                "role": role.value,
                "created_at": now,
            }
        )
        return User(
            id=str(result.inserted_id),
            name=name,
            email=email,
            password_hash=password_hash,
            role=role,
        )
