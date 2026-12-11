from datetime import datetime
from typing import Any

from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import DuplicateKeyError

from app.domain.errors import EmailAlreadyRegistered
from app.domain.models import Role, User


class MongoUserRepository:
    def __init__(self, database: AsyncDatabase[dict[str, Any]]) -> None:
        self._users = database["users"]

    async def add(
        self, name: str, email: str, password_hash: str, role: Role, now: datetime
    ) -> User:
        try:
            result = await self._users.insert_one(
                {
                    "name": name,
                    "email": email,
                    "password_hash": password_hash,
                    "role": role.value,
                    "created_at": now,
                }
            )
        except DuplicateKeyError as error:
            # uniq_email is the only unique index on users besides _id.
            raise EmailAlreadyRegistered(
                f"An account with the email {email} already exists."
            ) from error
        return User(
            id=str(result.inserted_id),
            name=name,
            email=email,
            password_hash=password_hash,
            role=role,
        )
