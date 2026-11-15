"""Dates and times: due dates, name reveals, gift-day reveals and the Dec 2/Dec 3 wrap-up.

Gift days and personal dates are plain dates, never times, so a phone in another zone
never shows a different day. Each exchange stores the organizer's IANA time zone, and
"the morning of" a date means 8:00 AM there. `now` always comes from the server clock (UTC).
"""
from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from ..errors import Invalid

# Loaded at import, so a missing zone database fails the deploy, not a user's request.
PT = ZoneInfo("America/Los_Angeles")

REVEAL_HOUR = 8               # "the morning of": 8:00 AM in the exchange's zone
MAILING_LEAD_DAYS = 7         # mailing givers learn the name 7 days before (H4)
MAX_DAYS_AHEAD = 365          # a gift day at most a year away

DRAW_DEADLINE = datetime(2026, 12, 3, 0, 0, tzinfo=PT)   # draws close at the end of Dec 2 PT
WRAP_UP_AT = datetime(2026, 12, 3, 8, 0, tzinfo=PT)      # early names and sealed reveal emails
KEYS_END = datetime(2026, 12, 3, 13, 0, tzinfo=PT)       # AISUM's keys stop: Lofi stops
SCORE_START = datetime(2026, 11, 8, 13, 0, tzinfo=PT)    # sign-ins count from here to KEYS_END


def valid_timezone(name: str) -> bool:
    """True for a real IANA zone name such as "America/New_York"."""
    try:
        ZoneInfo(name)
        return True
    except (KeyError, ValueError, OSError):
        return False


def local_today(tz: str, now: datetime) -> date:
    """Today's date in the exchange's zone."""
    return now.astimezone(ZoneInfo(tz)).date()


def at_local(day: date, hour: int, tz: str) -> datetime:
    """`hour`:00 on `day` in zone `tz`, as a UTC time."""
    return datetime.combine(day, time(hour), tzinfo=ZoneInfo(tz)).astimezone(timezone.utc)


def check_gift_day(day: date, tz: str, now: datetime) -> None:
    """A gift day (or personal date) must be tomorrow or later in the exchange's zone."""
    today = local_today(tz, now)
    if day <= today:
        raise Invalid("Pick a date from tomorrow on.")
    if day > today + timedelta(days=MAX_DAYS_AHEAD):
        raise Invalid("Pick a date within the next year.")


def due_date(gift_day: date, personal_date: date | None) -> date:
    """When a person's gift is due: their earlier personal date if they set one (Q6)."""
    if personal_date is not None and personal_date < gift_day:
        return personal_date
    return gift_day


def name_reveal_at(due: date, style: str, tz: str, drawn_at: datetime,
                   early: datetime | None = None) -> datetime:
    """When a giver learns their recipient's name (H4), in UTC.

    8:00 AM on the due date (in person) or 7 days before it (mailing), in the exchange's
    zone. Never before the draw, and never after the Dec 3 wrap-up, when Corgift stops.
    `early`: when the host revealed every name at once; never later than that.
    """
    day = due - timedelta(days=MAILING_LEAD_DAYS) if style == "mailing" else due
    at = min(at_local(day, REVEAL_HOUR, tz), WRAP_UP_AT.astimezone(timezone.utc))
    at = max(at, drawn_at.astimezone(timezone.utc))
    return min(at, early.astimezone(timezone.utc)) if early else at


def gift_day_reveal_at(due: date, tz: str) -> datetime:
    """When a recipient may tap to see who gave to them (V1): 8:00 AM on their due date."""
    return at_local(due, REVEAL_HOUR, tz)


def reveal_available(due: date, tz: str, now: datetime) -> bool:
    return now >= gift_day_reveal_at(due, tz)


def draws_open(now: datetime) -> bool:
    return now < DRAW_DEADLINE
