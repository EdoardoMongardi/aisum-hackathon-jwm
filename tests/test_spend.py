"""Spend warnings (M2): team emails at 50% and 80%, budget_low at 85%, each once."""
from datetime import datetime, timezone

import pytest

from src import config
from src.notify.spend import check_spend
from src.store.memory import MemoryStore

NOW = datetime(2026, 11, 20, 13, tzinfo=timezone.utc)


@pytest.fixture(autouse=True)
def team_inbox(monkeypatch):
    monkeypatch.setattr(config, "GMAIL_USER", "team@gmail.com", raising=False)


def run(store, spent, sent):
    return check_spend(store, NOW, fetch=lambda: (150.0, spent), notify=sent.append)


def test_under_half_does_nothing():
    store, sent = MemoryStore(), []
    assert run(store, 60.0, sent) == {"checked": True, "percent": 40.0}
    assert sent == [] and store.get_runtime()["budget_low"] is False


def test_warnings_go_out_once_per_level():
    store, sent = MemoryStore(), []
    run(store, 80.0, sent)                               # 53.3%
    run(store, 81.0, sent)
    assert [m.subject for m in sent] == ["Corgift: LLM spend passed 50%"]
    run(store, 125.0, sent)                              # 83.3%
    assert [m.key for m in sent] == ["budget_50", "budget_80"]
    assert all(m.to == "team@gmail.com" for m in sent)
    assert store.get_runtime()["budget_low"] is False


def test_85_percent_switches_lofi_to_the_fixed_versions():
    store, sent = MemoryStore(), []
    assert run(store, 130.0, sent)["percent"] == 86.7
    assert store.get_runtime()["budget_low"] is True
    assert [m.key for m in sent] == ["budget_50", "budget_80", "budget_85"]


def test_a_failed_lookup_changes_nothing():
    store, sent = MemoryStore(), []

    def broken():
        raise OSError("gateway down")

    assert check_spend(store, NOW, fetch=broken, notify=sent.append) == {"checked": False}
    assert sent == [] and store.get_runtime()["budget_low"] is False


def test_after_aisums_keys_end_there_is_nothing_to_look_up():
    # Corgift keeps going after Dec 3, but AISUM's key stops at 1:00 PM PT, so its budget can't be
    # read any more, and nothing can spend it. The hourly run says so instead of failing.
    store, sent = MemoryStore(), []

    def key_gone():
        raise OSError("401 from the gateway")

    after = datetime(2026, 12, 3, 21, 0, tzinfo=timezone.utc)      # 1:00 PM PT
    assert check_spend(store, after, fetch=key_gone, notify=sent.append) == {"checked": True, "percent": None}
    assert sent == [] and store.get_runtime()["budget_low"] is False


def test_budget_low_is_set_even_without_email():
    store = MemoryStore()
    check_spend(store, NOW, fetch=lambda: (150.0, 140.0), notify=None)
    assert store.get_runtime()["budget_low"] is True


def test_failed_warning_is_released_and_retried():
    store = MemoryStore()
    attempts = []

    def fail(mail):
        attempts.append(mail.key)
        raise OSError("delivery unavailable")

    assert check_spend(store, NOW, fetch=lambda: (150.0, 80.0), notify=fail)["checked"]
    sent = []
    run(store, 80.0, sent)
    assert attempts == ["budget_50"]
    assert [mail.key for mail in sent] == ["budget_50"]
    run(store, 80.0, sent)
    assert len(sent) == 1


def test_missing_budget_does_not_send_or_change_runtime():
    store, sent = MemoryStore(), []
    before = store.get_runtime().copy()
    assert check_spend(store, NOW, fetch=lambda: (None, 80.0), notify=sent.append) == {
        "checked": True, "percent": None}
    assert store.get_runtime() == before
    assert sent == []


def test_low_budget_switch_is_consumed_by_b():
    from src.limits import budget_low

    store = MemoryStore()
    assert not budget_low(store)
    check_spend(store, NOW, fetch=lambda: (150.0, 127.5), notify=None)
    assert budget_low(store)


def test_uncertain_warning_keeps_claim_and_is_not_retried(caplog):
    from src.notify.email import DeliveryUncertain

    store = MemoryStore()
    attempts = []

    def uncertain(mail):
        attempts.append(mail.key)
        raise DeliveryUncertain("private@example.test")

    check_spend(store, NOW, fetch=lambda: (150.0, 80.0), notify=uncertain)
    sent = []
    run(store, 80.0, sent)
    assert attempts == ["budget_50"] and sent == []
    assert "private@example.test" not in caplog.text
