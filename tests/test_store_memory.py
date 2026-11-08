import threading
from datetime import date, datetime, timezone

import pytest

from src.errors import (AlreadyHasTicket, ExchangeDrawn, ExchangeFull, NotDrawn, NotMember,
                        TicketTaken)
from src.models import ExchangeDoc, MemberDoc, TicketDoc, TierView
from src.store.base import DrawResult
from src.store.memory import MemoryStore

NOW = datetime(2026, 11, 7, 20, 0, tzinfo=timezone.utc)


def exchange(**kw) -> ExchangeDoc:
    base = dict(id="ex1", name="4th Floor", occasion="christmas", gift_day=date(2026, 12, 12),
                timezone="America/New_York", style="in_person", budget_mode="lucky", floor=20,
                tops={"chill": 50, "spicy": 100, "wild": 300}, organizer_uid="org",
                organizer_first_name="Lily", member_count=1, created_at=NOW)
    base.update(kw)
    return ExchangeDoc(**base)


def member(uid: str, **kw) -> MemberDoc:
    return MemberDoc(uid=uid, first_name=uid.title(), email=f"{uid}@x.com", joined_at=NOW, **kw)


@pytest.fixture
def store():
    s = MemoryStore()
    s.create_exchange(exchange(), member("org"))
    return s


def test_join_is_idempotent_and_counts_participants(store):
    store.join("ex1", member("amy"), 16)
    ex, again = store.join("ex1", member("amy"), 16)
    assert ex.member_count == 2 and again.uid == "amy"
    assert [m.uid for m in store.list_members("ex1")] == ["org", "amy"]
    assert [m.exchange_id for m in store.list_memberships("amy")] == ["ex1"]


def test_join_refuses_when_full(store):
    for i in range(15):
        store.join("ex1", member(f"u{i}"), 16)
    with pytest.raises(ExchangeFull):
        store.join("ex1", member("late"), 16)


def test_join_refuses_after_the_draw(store):
    store.draw("ex1", lambda ex, ms: DrawResult(ex.model_copy(update={"status": "drawn"}), ms))
    with pytest.raises(ExchangeDrawn):
        store.join("ex1", member("late"), 16)


def test_update_member_requires_membership_and_can_cancel(store):
    with pytest.raises(NotMember):
        store.update_member("ex1", "stranger", lambda ex, m: m)

    def refuse(ex, m):
        raise ExchangeDrawn("closed")
    with pytest.raises(ExchangeDrawn):
        store.update_member("ex1", "org", refuse)
    assert store.get_member("ex1", "org").personal_date is None


def test_callers_get_copies_not_the_stored_objects(store):
    m = store.get_member("ex1", "org")
    m.first_name = "Changed"
    assert store.get_member("ex1", "org").first_name == "Org"


def drawn_store(n_tickets: int = 2) -> MemoryStore:
    s = MemoryStore()
    s.create_exchange(exchange(), member("org"))
    s.join("ex1", member("amy"), 16)
    tickets = [TicketDoc(index=i, tier="puppy", amount=20) for i in range(n_tickets)]

    def plan(ex, ms):
        ex = ex.model_copy(update={"status": "drawn", "ladder": "chill",
                                   "tiers": [TierView(name="puppy", amount=20, count=n_tickets)]})
        ms = [m.model_copy(update={"in_draw": True}) for m in ms]
        return DrawResult(ex, ms, tickets)
    s.draw("ex1", plan)
    return s


def test_pick_ticket_rules():
    s = drawn_store()
    t = s.pick_ticket("ex1", "amy", 0, NOW)
    assert t.holder_uid == "amy"
    assert s.get_member("ex1", "amy").amount == 20
    with pytest.raises(AlreadyHasTicket):
        s.pick_ticket("ex1", "amy", 1, NOW)
    with pytest.raises(TicketTaken):
        s.pick_ticket("ex1", "org", 0, NOW)
    with pytest.raises(NotMember):
        s.pick_ticket("ex1", "stranger", 1, NOW)


def test_pick_before_draw_is_refused(store):
    store.join("ex1", member("amy"), 16)
    with pytest.raises(NotDrawn):
        store.pick_ticket("ex1", "amy", 0, NOW)


def test_two_people_picking_the_same_ticket_at_once():
    s = drawn_store()
    outcomes = []

    def pick(uid):
        try:
            s.pick_ticket("ex1", uid, 0, NOW)
            outcomes.append("won")
        except TicketTaken:
            outcomes.append("taken")
    threads = [threading.Thread(target=pick, args=(u,)) for u in ("org", "amy")]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert sorted(outcomes) == ["taken", "won"]


def test_remove_member_before_the_draw_blocks_rejoining(store):
    from src.errors import Removed
    store.join("ex1", member("amy"), 16)
    ex = store.remove_member("ex1", "amy")
    assert ex.member_count == 1 and ex.removed_uids == ["amy"]
    assert store.get_member("ex1", "amy") is None
    assert store.list_memberships("amy") == []
    with pytest.raises(Removed):
        store.join("ex1", member("amy"), 16)


def test_remove_member_after_the_draw_is_refused():
    s = drawn_store()
    with pytest.raises(ExchangeDrawn):
        s.remove_member("ex1", "amy")


def test_update_exchange_is_atomic_and_can_cancel(store):
    ex = store.update_exchange("ex1", lambda e: e.model_copy(update={"name": "New name"}))
    assert ex.name == "New name" and store.get_exchange("ex1").name == "New name"

    def refuse(e):
        raise ExchangeDrawn("closed")
    with pytest.raises(ExchangeDrawn):
        store.update_exchange("ex1", refuse)
    assert store.get_exchange("ex1").name == "New name"


def test_user_counter_stops_at_the_limit():
    from src.errors import LimitReached
    s = MemoryStore()
    assert [s.bump_user_counter("amy", "llm:2026-11-08", 3) for _ in range(3)] == [1, 2, 3]
    with pytest.raises(LimitReached):
        s.bump_user_counter("amy", "llm:2026-11-08", 3)
    assert s.bump_user_counter("amy", "llm:2026-11-09", 3) == 1      # a new day starts over
    assert s.bump_user_counter("bob", "llm:2026-11-08", 3) == 1      # per person
