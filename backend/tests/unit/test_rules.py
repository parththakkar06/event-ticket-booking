import pytest

from app.domain.rules import normalise_event_code, total_price


def test_normalise_event_code_trims_and_uppercases() -> None:
    assert normalise_event_code("  coldplay-mum-26 ") == "COLDPLAY-MUM-26"


@pytest.mark.parametrize(
    "raw",
    [
        "AB",  # too short
        "A" * 21,  # too long
        "",
        "COLD PLAY",  # inner space
        "COLD_PLAY",  # underscore
        "CAFÉ-26",  # non-ASCII letter survives upper()
        "AB\nC",  # embedded newline
    ],
)
def test_normalise_event_code_rejects_codes_outside_the_allowed_format(raw: str) -> None:
    with pytest.raises(ValueError):
        normalise_event_code(raw)


def test_total_price_multiplies_unit_price_by_tickets() -> None:
    assert total_price(unit_price_paise=450_000, tickets=2) == 900_000


def test_total_price_of_a_free_event_is_zero() -> None:
    assert total_price(unit_price_paise=0, tickets=5) == 0


def test_total_price_is_exact_at_the_largest_allowed_values() -> None:
    # Integer paise never round, even at max price x max seats (ADR-0018).
    assert total_price(unit_price_paise=10_000_000, tickets=100_000) == 1_000_000_000_000
