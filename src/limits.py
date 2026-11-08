"""Spending limits: per-person daily model calls, the question cap, how many gift rounds
are stored, and the low-budget switch that sends Lofi to its fixed versions (Q7, G12).
Gift rounds never run out: after 20 of the day's model calls they use Lofi's go-to
searches, so the last 5 stay for questions and new cards."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Callable

from .domain.dates import KEYS_END

from .store.base import Store

LLM_CALLS_PER_DAY = 25      # per person, all exchanges together (overview section 7)
ROUND_CALLS_PER_DAY = 20    # gift rounds stop using the model here, keeping the last 5 calls
                            # of the day for questions and new cards
ROUNDS_KEPT = 30            # gift rounds stored per giver; rounds with a saved gift stay too
QUESTIONS_PER_GIVER = 5     # H3


def utc_day(clock: Callable[[], datetime]) -> str:
    return clock().astimezone(timezone.utc).date().isoformat()


def charge_llm(store: Store, uid: str, clock: Callable[[], datetime],
               limit: int = LLM_CALLS_PER_DAY) -> int:
    """Count one model call for `uid` today, before making it. Raises LimitReached once
    today's calls reach `limit` (gift rounds pass ROUND_CALLS_PER_DAY)."""
    return store.bump_user_counter(uid, f"llm:{utc_day(clock)}", limit)


def budget_low(store: Store) -> bool:
    """True once the team's spend passed 85% (config/runtime): Lofi uses its fixed versions."""
    try:
        return bool(store.get_runtime().get("budget_low"))
    except Exception:   # a failed read must not break joining
        return False


RETIRED_MESSAGE = "Lofi has retired for the season."


def lofi_retired(clock: Callable[[], datetime]) -> bool:
    """True once AISUM's keys have stopped (Dec 3, 1:00 PM PT): no more model or catalog calls."""
    return clock() >= KEYS_END
