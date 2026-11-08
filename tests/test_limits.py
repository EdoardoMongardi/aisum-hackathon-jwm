from datetime import datetime, timedelta, timezone

import pytest

from src.errors import LimitReached
from src.limits import LLM_CALLS_PER_DAY, ROUND_CALLS_PER_DAY, budget_low, charge_llm, utc_day
from src.store.memory import MemoryStore


def at(day: int, hour: int = 12):
    return lambda: datetime(2026, 11, day, hour, tzinfo=timezone.utc)


def test_utc_day_is_the_utc_date():
    assert utc_day(at(8, 23)) == "2026-11-08"
    assert utc_day(lambda: datetime(2026, 11, 8, 23, tzinfo=timezone(-timedelta(hours=5)))) == "2026-11-09"


def test_charge_llm_stops_at_the_daily_cap_per_person():
    store = MemoryStore()
    for _ in range(LLM_CALLS_PER_DAY):
        charge_llm(store, "amy", at(8))
    with pytest.raises(LimitReached):
        charge_llm(store, "amy", at(8))
    assert charge_llm(store, "ben", at(8)) == 1
    assert charge_llm(store, "amy", at(9)) == 1


def test_budget_low_reads_the_runtime_switch():
    store = MemoryStore()
    assert budget_low(store) is False
    store.set_runtime({"budget_low": True})
    assert budget_low(store) is True


def test_gift_rounds_stop_early_so_the_last_calls_stay_for_questions():
    store = MemoryStore()
    for _ in range(ROUND_CALLS_PER_DAY):
        charge_llm(store, "amy", at(8), ROUND_CALLS_PER_DAY)
    with pytest.raises(LimitReached):
        charge_llm(store, "amy", at(8), ROUND_CALLS_PER_DAY)
    for _ in range(LLM_CALLS_PER_DAY - ROUND_CALLS_PER_DAY):
        charge_llm(store, "amy", at(8))
    with pytest.raises(LimitReached):
        charge_llm(store, "amy", at(8))
