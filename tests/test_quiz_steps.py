from datetime import date, datetime, timezone

import pytest

from src.agent.quiz_steps import (GIFT_DAY_STEP, OBSESSIONS, TOTAL, exchange_today,
                                  normalize, question)
from src.catalog import PERSONA_BY_KEY
from src.errors import Invalid
from tests.lofi_support import exchange, member

EX = exchange()             # gift day Sat, Dec 12 2026, New York
TODAY = date(2026, 11, 8)


def test_backbone_has_eight_skippable_steps_and_never_asks_what_they_want():
    questions = [question(step, EX, member("mia")) for step in range(1, TOTAL + 1)]
    assert [q.step for q in questions] == list(range(1, 9))
    assert all(q.total == 8 and q.optional for q in questions)
    assert not any(w in q.text.lower() for q in questions for w in ("want", "wish", "what gift"))
    assert questions[0].kind == "mbti_zodiac" and questions[7].kind == "date"
    assert "Sat, Dec 12" in questions[7].text


def test_every_obsession_chip_maps_to_a_real_persona():
    assert len(OBSESSIONS) == 16
    assert set(OBSESSIONS.values()) == set(PERSONA_BY_KEY)


def test_mbti_and_zodiac_keep_only_known_values():
    assert normalize(1, ["intj", "leo", "<b>hi</b>"], EX, TODAY) == ["INTJ", "Leo"]
    assert normalize(1, ["whatever"], EX, TODAY) is None


def test_free_text_is_trimmed_and_capped():
    assert normalize(4, "  out   late  ", EX, TODAY) == "out late"
    assert len(normalize(7, "x" * 1000, EX, TODAY)) == 300
    assert normalize(3, ["Chill", "", "  "], EX, TODAY) == ["Chill"]
    assert normalize(2, "Prefer not to say", EX, TODAY) is None


@pytest.mark.parametrize("answer, stored", [
    (None, "keep"), ("Keep Sat, Dec 12", "keep"), ("2026-12-01", "2026-12-01"),
    ("2026-11-09", "2026-11-09"), ("2026-12-12", "keep"),
])
def test_gift_day_answers(answer, stored):
    assert normalize(GIFT_DAY_STEP, answer, EX, TODAY) == stored


@pytest.mark.parametrize("answer", ["2026-11-08", "2026-12-20", "next friday", "keep nonsense",
                                    ["2026-12-01"]])
def test_gift_day_refuses_today_later_dates_and_junk(answer):
    with pytest.raises(Invalid):
        normalize(GIFT_DAY_STEP, answer, EX, TODAY)


def test_today_follows_the_exchange_time_zone():
    late_utc = datetime(2026, 11, 9, 3, 0, tzinfo=timezone.utc)   # still Nov 8 in New York
    assert exchange_today(EX, late_utc) == date(2026, 11, 8)
    assert exchange_today(exchange(timezone="Not/AZone"), late_utc) == date(2026, 11, 9)
