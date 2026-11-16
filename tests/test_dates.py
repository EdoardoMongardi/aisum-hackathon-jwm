from datetime import date, datetime, timezone

import pytest

from src.domain.dates import (DRAW_DEADLINE, KEYS_END, WRAP_UP_AT, check_gift_day, due_date,
                              gift_day_reveal_at, local_today, name_reveal_at, reveal_available,
                              valid_timezone)
from src.errors import Invalid

NY, SH, LA = "America/New_York", "Asia/Shanghai", "America/Los_Angeles"
EARLY = datetime(2026, 11, 8, 20, 0, tzinfo=timezone.utc)      # a draw long before gift day


def utc(*args) -> datetime:
    return datetime(*args, tzinfo=timezone.utc)


def test_wrap_up_times_are_in_pacific_time():
    assert DRAW_DEADLINE == utc(2026, 12, 3, 8, 0)     # end of Dec 2 PT
    assert WRAP_UP_AT == utc(2026, 12, 3, 16, 0)       # Dec 3, 8:00 AM PT
    assert KEYS_END == utc(2026, 12, 3, 21, 0)         # Dec 3, 1:00 PM PT


@pytest.mark.parametrize("gift_day, personal, expected", [
    (date(2026, 12, 12), None, date(2026, 12, 12)),
    (date(2026, 12, 12), date(2026, 12, 5), date(2026, 12, 5)),     # earlier personal date wins
    (date(2026, 12, 12), date(2026, 12, 12), date(2026, 12, 12)),
    (date(2026, 12, 12), date(2026, 12, 20), date(2026, 12, 12)),   # a later one is ignored
])
def test_due_date(gift_day, personal, expected):
    assert due_date(gift_day, personal) == expected


def test_name_reveal_is_8am_on_the_day_in_person():
    assert name_reveal_at(date(2026, 11, 20), "in_person", NY, EARLY) == utc(2026, 11, 20, 13, 0)
    assert name_reveal_at(date(2026, 11, 11), "in_person", SH, EARLY) == utc(2026, 11, 11, 0, 0)


def test_name_reveal_is_7_days_earlier_for_mailing():
    assert name_reveal_at(date(2026, 11, 20), "mailing", NY, EARLY) == utc(2026, 11, 13, 13, 0)


def test_name_reveal_never_comes_before_the_draw():
    drawn = utc(2026, 11, 18, 20, 0)
    assert name_reveal_at(date(2026, 11, 20), "mailing", NY, drawn) == drawn


def test_name_reveal_comes_by_the_dec_3_wrap_up_at_the_latest():
    assert name_reveal_at(date(2026, 12, 25), "in_person", NY, EARLY) == WRAP_UP_AT
    assert name_reveal_at(date(2026, 12, 9), "mailing", NY, EARLY) == utc(2026, 12, 2, 13, 0)


def test_daylight_saving_keeps_8am_local():
    assert gift_day_reveal_at(date(2027, 3, 14), NY) == utc(2027, 3, 14, 12, 0)   # EDT
    assert gift_day_reveal_at(date(2026, 11, 20), NY) == utc(2026, 11, 20, 13, 0)  # EST


def test_gift_day_reveal_opens_at_8am_on_the_due_date():
    due = date(2026, 11, 20)
    assert not reveal_available(due, NY, utc(2026, 11, 20, 5, 0))     # midnight in New York
    assert not reveal_available(due, NY, utc(2026, 11, 20, 12, 59))
    assert reveal_available(due, NY, utc(2026, 11, 20, 13, 0))
    assert reveal_available(due, NY, utc(2026, 11, 25, 0, 0))         # any time after


def test_local_today_uses_the_exchange_zone_not_utc():
    now = utc(2026, 11, 8, 5, 0)          # Nov 7, 9 PM in LA; Nov 8, 1 PM in Shanghai
    assert local_today(LA, now) == date(2026, 11, 7)
    assert local_today(SH, now) == date(2026, 11, 8)


def test_gift_day_must_be_tomorrow_or_later_in_the_exchange_zone():
    now = utc(2026, 11, 8, 5, 0)
    check_gift_day(date(2026, 11, 8), LA, now)            # tomorrow in LA: fine
    with pytest.raises(Invalid):
        check_gift_day(date(2026, 11, 8), SH, now)        # today in Shanghai: too soon
    with pytest.raises(Invalid):
        check_gift_day(date(2027, 11, 9), LA, now)        # more than a year away


@pytest.mark.parametrize("name, ok", [
    ("America/New_York", True), ("Asia/Shanghai", True), ("UTC", True),
    ("Mars/Base", False), ("", False), ("../../etc/passwd", False), ("America", False),
])
def test_valid_timezone(name, ok):
    assert valid_timezone(name) is ok
