from typing import Annotated

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StrictInt,
    StringConstraints,
)

from app.domain.models import Category
from app.domain.rules import normalise_event_code

EventCode = Annotated[str, AfterValidator(normalise_event_code)]
EventText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
# StrictInt: JSON integers only, so 2.5, "2" and true are rejected (04 §1).
PricePaise = Annotated[StrictInt, Field(ge=0, le=10_000_000)]
Seats = Annotated[StrictInt, Field(ge=1, le=100_000)]


class EventCreate(BaseModel):
    # Unknown fields fail loudly: they are usually a client bug or a
    # mass-assignment attempt (06 §6).
    model_config = ConfigDict(extra="forbid")

    code: EventCode
    name: EventText
    venue: EventText
    category: Category
    # AwareDatetime rejects times without an offset (A13).
    starts_at: AwareDatetime
    price_paise: PricePaise
    seats_available: Seats
