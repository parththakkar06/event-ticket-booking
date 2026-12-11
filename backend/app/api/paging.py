"""Pagination query parameters shared by every paged endpoint (04 §1, X2)."""

from typing import Annotated

from fastapi import Query

# Capped at 50 so one request can't ask for the whole collection.
Limit = Annotated[int, Query(ge=1, le=50)]
Offset = Annotated[int, Query(ge=0)]

DEFAULT_LIMIT = 20
DEFAULT_OFFSET = 0
