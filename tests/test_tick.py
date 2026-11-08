"""The hourly email sweep: who gets what, when, and never twice.

No stand-ins: every test runs run_tick on a MemoryStore with A's real rules
(src/domain/dates.py and src/domain/reveals.py), so the tick can't drift from them.
"""
from datetime import date, datetime, timedelta, timezone

from src.domain.dates import WRAP_UP_AT, at_local
from src.domain.reveals import due_gift_day_reveals, due_name_reveals, due_wrap_up
from src.models import ExchangeDoc, MemberDoc, TicketView
from src.notify import tick
from src.notify.tick import run_tick
from src.store.base import DrawResult
from src.store.memory import MemoryStore

T0 = datetime(2026, 11, 8, 12, tzinfo=timezone.utc)
TZ = "America/New_York"
LOOP = {"ana": "ben", "ben": "cy", "cy": "ana"}       # giver -> recipient


def morning(day: date) -> datetime:
    return at_local(day, 8, TZ)


def make_store(gift_day=date(2026, 11, 20), style="in_person", no_ticket=()):
    store = MemoryStore()
    ex = ExchangeDoc(id="abcdefghjk", name="4th <b>Floor</b>", occasion="custom",
                     custom_occasion="Mia's farewell", gift_day=gift_day, timezone=TZ, style=style,
                     budget_mode="lucky", floor=20, organizer_uid="ana",
                     organizer_first_name="Ana", created_at=T0)
    store.create_exchange(ex, MemberDoc(uid="ana", first_name="Ana", email="ana@example.com",
                                        joined_at=T0))
    for uid in ("ben", "cy"):
        store.join(ex.id, MemberDoc(uid=uid, first_name=uid.title(), email=f"{uid}@example.com",
                                    joined_at=T0), 16)

    def plan(exchange, members):
        drawn = exchange.model_copy(update={"status": "drawn", "drawn_at": T0, "ladder": "spicy"})
        return DrawResult(exchange=drawn, members=[
            m.model_copy(update={"in_draw": True, "recipient_uid": LOOP[m.uid]} | (
                {"amount": None, "ticket": None} if m.uid in no_ticket
                else {"amount": 45, "ticket": TicketView(tier="silver", amount=45)}))
            for m in members])

    store.draw(ex.id, plan)
    return store


class Outbox:
    def __init__(self, fail_first: int = 0):
        self.sent, self.fail_first = [], fail_first

    def __call__(self, mail):
        if self.fail_first:
            self.fail_first -= 1
            raise OSError("smtp down")
        self.sent.append(mail)


def tick_at(store, now, outbox):
    return run_tick(store, now, outbox, app_url="https://corgift.test")


def test_sends_exactly_what_the_reveal_lists_say_with_their_keys():
    store, out = make_store(), Outbox()
    now = morning(date(2026, 11, 20)) + timedelta(minutes=17)
    expected = ([m.key for m in due_name_reveals(store, now)]
                + [m.key for m in due_gift_day_reveals(store, now)]
                + [m.key for m in due_wrap_up(store, now)])
    assert len(expected) == 6
    tick_at(store, now, out)
    assert [m.key for m in out.sent] == expected
    assert {m.key for m in out.sent} == ({f"name:abcdefghjk:{u}" for u in LOOP}
                                         | {f"gift:abcdefghjk:{u}" for u in LOOP})


def test_in_person_names_and_ready_emails_go_out_on_the_morning_once():
    store, out = make_store(), Outbox()
    now = morning(date(2026, 11, 20)) + timedelta(minutes=17)
    assert tick_at(store, now, out) == {"sent": 6, "failed": 0, "capped": False}
    assert [m.kind for m in out.sent] == ["name"] * 3 + ["gift"] * 3
    to_ana = next(m for m in out.sent if m.kind == "name" and m.to == "ana@example.com")
    assert "is Ben." in to_ana.text and "$45" in to_ana.text
    assert "Ben" not in to_ana.subject and "45" not in to_ana.subject
    assert "&lt;b&gt;Floor&lt;/b&gt;" in to_ana.html and "<b>Floor</b>" not in to_ana.html
    assert tick_at(store, now + timedelta(hours=1), out)["sent"] == 0      # never twice
    assert store.get_runtime()["mail_count"] == 6


def test_nothing_is_sent_before_its_time():
    store, out = make_store(), Outbox()
    assert tick_at(store, morning(date(2026, 11, 20)) - timedelta(minutes=1), out)["sent"] == 0
    assert out.sent == []


def test_a_late_tick_still_sends():
    store, out = make_store(), Outbox()
    assert tick_at(store, morning(date(2026, 11, 20)) + timedelta(days=3), out)["sent"] == 6


def test_ready_email_carries_no_secrets():
    store, out = make_store(), Outbox()
    tick_at(store, morning(date(2026, 11, 20)), out)
    ready_for_ben = next(m for m in out.sent if m.kind == "gift" and m.to == "ben@example.com")
    for secret in ("Ana", "45", "Silver"):
        assert secret not in ready_for_ben.text and secret not in ready_for_ben.subject
    assert "https://corgift.test/x/abcdefghjk" in ready_for_ben.text


def test_mailing_exchange_sends_names_a_week_early():
    store, out = make_store(style="mailing"), Outbox()
    tick_at(store, morning(date(2026, 11, 13)) + timedelta(minutes=5), out)
    assert [m.kind for m in out.sent] == ["name"] * 3


def test_giver_without_a_ticket_gets_no_amount_line():
    store, out = make_store(no_ticket=("ana",)), Outbox()
    tick_at(store, morning(date(2026, 11, 20)), out)
    to_ana = next(m for m in out.sent if m.kind == "name" and m.to == "ana@example.com")
    assert "is Ben." in to_ana.text and "gift amount" not in to_ana.text


def test_a_failed_send_is_retried_by_the_next_run():
    store, out = make_store(), Outbox(fail_first=1)
    now = morning(date(2026, 11, 20))
    assert tick_at(store, now, out) == {"sent": 5, "failed": 1, "capped": False}
    assert tick_at(store, now + timedelta(hours=1), out)["sent"] == 1
    assert len({m.key for m in out.sent}) == 6


def test_daily_cap_stops_sending_and_keeps_the_rest_for_later(monkeypatch):
    monkeypatch.setattr(tick, "DAILY_CAP", 2)
    store, out = make_store(), Outbox()
    now = morning(date(2026, 11, 20))
    assert tick_at(store, now, out) == {"sent": 2, "failed": 0, "capped": True}
    assert [m.kind for m in out.sent] == ["name", "name"]          # names first
    assert tick_at(store, now + timedelta(hours=1), out)["sent"] == 0
    assert tick_at(store, now + timedelta(days=1), out)["sent"] == 2


def test_wrap_up_sends_early_names_and_sealed_reveals_for_later_gift_days():
    store, out = make_store(gift_day=date(2026, 12, 25), no_ticket=("cy",)), Outbox()
    assert tick_at(store, WRAP_UP_AT - timedelta(minutes=1), out)["sent"] == 0
    tick_at(store, WRAP_UP_AT + timedelta(minutes=17), out)
    assert [m.kind for m in out.sent] == ["name"] * 3 + ["sealed"] * 3
    sealed_for_ben = next(m for m in out.sent if m.kind == "sealed" and m.to == "ben@example.com")
    assert sealed_for_ben.subject == "Don't open until Dec 25 🎁 Your Corgift reveal"
    assert sealed_for_ben.text.index("Spoiler space") < sealed_for_ben.text.index("giver was Ana")
    assert "🥈 Silver Corgi · $45" in sealed_for_ben.text
    sealed_for_ana = next(m for m in out.sent if m.kind == "sealed" and m.to == "ana@example.com")
    assert "giver was Cy." in sealed_for_ana.text and "$" not in sealed_for_ana.text  # never picked
    name_for_ana = next(m for m in out.sent if m.kind == "name" and m.to == "ana@example.com")
    assert "wraps up on Dec 3" in name_for_ana.text
    out.sent.clear()
    tick_at(store, morning(date(2026, 12, 25)), out)
    assert out.sent == []                    # no second name and no "ready" after a sealed one


def test_per_run_cap_defers_remaining_messages(monkeypatch):
    monkeypatch.setattr(tick, "PER_RUN_CAP", 2)
    store, out = make_store(), Outbox()
    now = morning(date(2026, 11, 20))
    assert tick_at(store, now, out) == {"sent": 2, "failed": 0, "capped": True}
    assert tick_at(store, now + timedelta(hours=1), out)["sent"] == 2
    assert tick_at(store, now + timedelta(hours=2), out)["sent"] == 2
    assert len({mail.key for mail in out.sent}) == 6


def test_repeated_delivery_failures_stop_and_release_claims():
    store, out = make_store(), Outbox(fail_first=3)
    now = morning(date(2026, 11, 20))
    assert tick_at(store, now, out) == {"sent": 0, "failed": 3, "capped": False}
    assert tick_at(store, now + timedelta(hours=1), out)["sent"] == 6
    assert len({mail.key for mail in out.sent}) == 6


def test_overlapping_runs_share_atomic_daily_quota(monkeypatch):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier

    monkeypatch.setattr(tick, "DAILY_CAP", 2)
    store, out = make_store(), []
    original = store.get_runtime
    reads = Barrier(2)
    sends = Barrier(2)

    def concurrent_runtime():
        snapshot = original()
        reads.wait(timeout=5)
        return snapshot

    monkeypatch.setattr(store, "get_runtime", concurrent_runtime)

    def send(mail):
        out.append(mail)
        if len(out) <= 2:
            sends.wait(timeout=5)

    now = morning(date(2026, 11, 20))
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs = [pool.submit(tick_at, store, now, send) for _ in range(2)]
        results = [job.result(timeout=10) for job in jobs]
    assert sum(result["sent"] for result in results) == 2
    assert len({mail.key for mail in out}) == 2


def test_deadline_stops_before_another_send_and_leaves_it_retryable():
    store, out = make_store(), []
    elapsed = [0.0]

    def send(mail):
        out.append(mail)
        elapsed[0] += 11

    now = morning(date(2026, 11, 20))
    result = run_tick(store, now, send, app_url="https://corgift.test",
                      timer=lambda: elapsed[0], max_seconds=10)
    assert result == {"sent": 1, "failed": 0, "capped": True}
    assert tick_at(store, now, out.append)["sent"] == 5


def test_uncertain_submission_keeps_claims_instead_of_sending_twice():
    from src.notify.email import DeliveryUncertain

    store, out = make_store(), []

    def uncertain(mail):
        out.append(mail)
        raise DeliveryUncertain("connection lost after possible acceptance")

    now = morning(date(2026, 11, 20))
    assert tick_at(store, now, uncertain)["failed"] == 3
    assert tick_at(store, now, out.append)["sent"] == 3
    assert len(out) == len({mail.key for mail in out}) == 6


def test_runtime_counter_migration_reserves_old_sends(monkeypatch):
    monkeypatch.setattr(tick, "DAILY_CAP", 3)
    store, out = make_store(), Outbox()
    now = morning(date(2026, 11, 20))
    store.set_runtime({"mail_day": now.date().isoformat(), "mail_count": 2})
    assert tick_at(store, now, out)["sent"] == 1


def test_zero_time_budget_does_not_claim_or_send():
    store, out = make_store(), Outbox()
    now = morning(date(2026, 11, 20))
    assert run_tick(store, now, out, app_url="https://corgift.test", max_seconds=0) == {
        "sent": 0, "failed": 0, "capped": True}
    assert tick_at(store, now, out)["sent"] == 6
