"""What the hourly tick emails: src/domain/reveals.py (P1)."""
from datetime import datetime, timezone

from src.domain.reveals import due_gift_day_reveals, due_name_reveals
from tests.helpers import draw, ready_group


def utc(*args) -> datetime:
    return datetime(*args, tzinfo=timezone.utc)


def test_name_reveals_are_due_from_their_time_on(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=30)
    draw(client, ex_id)
    assert due_name_reveals(store, utc(2026, 11, 20, 12, 59)) == []
    mails = due_name_reveals(store, utc(2026, 11, 20, 13, 0))
    assert len(mails) == 4 and len({m.key for m in mails}) == 4
    assert {m.key for m in mails} == {f"name:{ex_id}:{u}" for u in ("org", "amy", "ben", "cal")}
    assert all(m.kind == "name" for m in mails)
    amy = next(m for m in mails if m.to == "amy@example.com")
    got = store.get_member(ex_id, "amy").recipient_uid
    assert (amy.recipient_first_name, amy.amount, str(amy.due_date)) == (got.title(), 30,
                                                                         "2026-11-20")
    assert len(due_name_reveals(store, utc(2026, 11, 25))) == 4        # a late tick still sends


def test_gift_day_mails_name_nobody(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=30)
    draw(client, ex_id)
    mails = due_gift_day_reveals(store, utc(2026, 11, 20, 13, 0))
    assert {m.key for m in mails} == {f"gift:{ex_id}:{u}" for u in ("org", "amy", "ben", "cal")}
    assert all(m.kind == "gift" for m in mails)


def test_a_gift_day_after_dec_3_keeps_the_usual_times(client, store):
    ex_id = ready_group(client, store, gift_day="2026-12-20", budget_mode="classic",
                        classic_amount=30)
    draw(client, ex_id)
    assert due_name_reveals(store, utc(2026, 12, 4)) == []                 # no names on Dec 3
    assert due_name_reveals(store, utc(2026, 12, 20, 12, 59)) == []
    assert len(due_name_reveals(store, utc(2026, 12, 20, 13, 0))) == 4     # 8 AM in New York
    assert due_gift_day_reveals(store, utc(2026, 12, 20, 12, 59)) == []
    ready = due_gift_day_reveals(store, utc(2026, 12, 20, 13, 0))
    assert {m.key for m in ready} == {f"gift:{ex_id}:{u}" for u in ("org", "amy", "ben", "cal")}
