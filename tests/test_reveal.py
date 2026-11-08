"""The recipient's gift-day reveal: GET and POST /api/exchanges/{id}/reveal (V1, P1)."""
from datetime import datetime, timezone

from tests.fakes import user_headers
from tests.helpers import draw, ready_group

AMY = user_headers("amy")
GIFT_MORNING = datetime(2026, 11, 20, 13, 0, tzinfo=timezone.utc)    # 8 AM in New York


def error_code(answer) -> str:
    return answer.json()["error"]["code"]


def drawn_and_picked(client, store) -> str:
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    for i, uid in enumerate(("org", "amy", "ben", "cal")):
        client.post(f"/api/exchanges/{ex_id}/pile/{i}", headers=user_headers(uid))
    return ex_id


def test_nothing_before_the_draw(client, store):
    ex_id = ready_group(client, store)
    assert error_code(client.get(f"/api/exchanges/{ex_id}/reveal", headers=AMY)) == "NOT_DRAWN"


def test_the_reveal_stays_closed_until_8am_on_the_due_date(client, store, clock):
    ex_id = drawn_and_picked(client, store)
    status = client.get(f"/api/exchanges/{ex_id}/reveal", headers=AMY).json()
    assert status == {"available_from": "2026-11-20", "revealed": False, "reveal": None}
    clock.set(datetime(2026, 11, 20, 12, 59, tzinfo=timezone.utc))
    answer = client.post(f"/api/exchanges/{ex_id}/reveal", headers=AMY)
    assert answer.status_code == 409 and error_code(answer) == "NOT_YET"


def test_tapping_reveals_the_giver_and_their_ticket(client, store, clock):
    ex_id = drawn_and_picked(client, store)
    giver = next(m for m in store.list_members(ex_id) if m.recipient_uid == "amy")
    clock.set(GIFT_MORNING)
    status = client.post(f"/api/exchanges/{ex_id}/reveal", headers=AMY).json()
    assert status["revealed"]
    assert status["reveal"]["giver_first_name"] == giver.first_name
    assert (status["reveal"]["tier"], status["reveal"]["amount"]) == (giver.ticket.tier,
                                                                      giver.ticket.amount)
    assert status["reveal"]["card"]["personal_line"] == "personal line of amy"
    again = client.get(f"/api/exchanges/{ex_id}/reveal", headers=AMY).json()
    assert again == status
    tapped = store.get_member(ex_id, "amy").revealed_at
    client.post(f"/api/exchanges/{ex_id}/reveal", headers=AMY)
    assert store.get_member(ex_id, "amy").revealed_at == tapped


def test_a_giver_who_never_picked_shows_no_amount(client, store, clock):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    clock.set(GIFT_MORNING)
    reveal = client.post(f"/api/exchanges/{ex_id}/reveal", headers=AMY).json()["reveal"]
    assert (reveal["tier"], reveal["amount"]) == (None, None)


def test_others_cannot_open_my_reveal(client, store, clock):
    ex_id = drawn_and_picked(client, store)
    clock.set(GIFT_MORNING)
    client.post(f"/api/exchanges/{ex_id}/reveal", headers=user_headers("ben"))
    assert client.get(f"/api/exchanges/{ex_id}/reveal", headers=AMY).json()["revealed"] is False
