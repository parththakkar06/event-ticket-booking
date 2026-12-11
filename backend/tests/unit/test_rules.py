import pytest

from app.domain.rules import normalise_event_code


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
