"""The ticket pile and picking a ticket (T3, T5, T7)."""
from tests.fakes import user_headers
from tests.helpers import draw, ready_group


def error_code(answer) -> str:
    return answer.json()["error"]["code"]


def pile(client, ex_id, uid):
    return client.get(f"/api/exchanges/{ex_id}/pile", headers=user_headers(uid))


def pick(client, ex_id, uid, index):
    return client.post(f"/api/exchanges/{ex_id}/pile/{index}", headers=user_headers(uid))


def test_no_pile_before_the_draw_or_in_classic(client, store):
    ex_id = ready_group(client, store)
    assert error_code(pile(client, ex_id, "amy")) == "NOT_DRAWN"
    classic = ready_group(client, store, budget_mode="classic", classic_amount=30)
    draw(client, classic)
    assert error_code(pile(client, classic, "amy")) == "NOT_LUCKY"
    assert error_code(pick(client, classic, "amy", 0)) == "NOT_LUCKY"


def test_only_members_see_the_pile(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    assert error_code(pile(client, ex_id, "stranger")) == "NOT_MEMBER"
    assert error_code(pick(client, ex_id, "stranger", 0)) == "NOT_MEMBER"


def test_the_pile_shows_positions_and_taken_flags_only(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    answer = pile(client, ex_id, "amy").json()
    assert answer["mine"] is None
    assert [set(t) for t in answer["tickets"]] == [{"index", "taken"}] * 4
    assert "amount" not in pile(client, ex_id, "amy").text


def test_picking_a_ticket(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    before = store.get_exchange(ex_id)
    ticket = pick(client, ex_id, "amy", 2).json()
    assert set(ticket) == {"tier", "amount"}
    assert store.get_exchange(ex_id) == before          # picks never write the exchange
    mine = pile(client, ex_id, "amy").json()
    assert mine["mine"] == ticket and mine["tickets"][2]["taken"]
    view = client.get(f"/api/exchanges/{ex_id}", headers=user_headers("amy")).json()
    assert view["tickets_left"] == 3 and view["me"]["ticket"] == ticket
    assert view["me"]["amount"] == ticket["amount"]


def test_tapping_your_own_ticket_again_gives_it_back(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    first = pick(client, ex_id, "amy", 1).json()
    assert pick(client, ex_id, "amy", 1).json() == first
    assert error_code(pick(client, ex_id, "amy", 0)) == "ALREADY_HAS_TICKET"


def test_a_taken_ticket_is_refused(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    pick(client, ex_id, "amy", 0)
    answer = pick(client, ex_id, "ben", 0)
    assert answer.status_code == 409 and error_code(answer) == "TICKET_TAKEN"
    assert error_code(pick(client, ex_id, "ben", 99)) == "NOT_FOUND"


def test_everyone_picks_and_the_pile_matches_the_tiers(client, store):
    uids = ("org", "amy", "ben", "cal", "dee", "eve")
    ex_id = ready_group(client, store, uids=uids, ladders=("wild",))
    view = draw(client, ex_id)
    amounts = sorted(pick(client, ex_id, uid, i).json()["amount"] for i, uid in enumerate(uids))
    assert amounts == sorted(t["amount"] for t in view["tiers"] for _ in range(t["count"]))
    after = client.get(f"/api/exchanges/{ex_id}", headers=user_headers("org")).json()
    assert after["tickets_left"] == 0
