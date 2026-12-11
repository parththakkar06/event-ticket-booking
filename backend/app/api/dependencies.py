from typing import Any, cast

from fastapi import Request
from pymongo.asynchronous.database import AsyncDatabase


def get_database(request: Request) -> AsyncDatabase[dict[str, Any]]:
    # Set by the lifespan in main.py; app.state is untyped, hence the cast.
    return cast(AsyncDatabase[dict[str, Any]], request.app.state.database)
