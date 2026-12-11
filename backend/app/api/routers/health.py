from typing import Annotated, Any

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import PyMongoError

from app.api.dependencies import get_database
from app.api.errors import error_response

router = APIRouter()


@router.get("/api/health")
async def health(
    database: Annotated[AsyncDatabase[dict[str, Any]], Depends(get_database)],
) -> JSONResponse:
    # Render's health check and the SPA's "waking up" banner both rely on this
    # answering only when the database is actually reachable.
    try:
        await database.command("ping")
    except PyMongoError:
        return error_response(503, "SERVICE_UNAVAILABLE", "The database is unavailable.")
    return JSONResponse({"status": "ok"})
