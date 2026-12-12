from datetime import datetime
from typing import Any

from bson import ObjectId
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

    async def set_role(self, email: str, role: Role) -> bool:
        result = await self._users.update_one({"email": email}, {"$set": {"role": role.value}})
        return result.matched_count == 1

    async def find_by_email(self, email: str) -> User | None:
        document = await self._users.find_one({"email": email})
        return _to_user(document) if document is not None else None

    async def find_by_id(self, user_id: str) -> User | None:
        if not ObjectId.is_valid(user_id):
            return None
        document = await self._users.find_one({"_id": ObjectId(user_id)})
        return _to_user(document) if document is not None else None


def _to_user(document: dict[str, Any]) -> User:
    return User(
        id=str(document["_id"]),
        name=document["name"],
        email=document["email"],
        password_hash=document["password_hash"],
        role=Role(document["role"]),
    )
