"""POST /api/exchanges/{id}/draw: rules, ladder choice, tiers, the loop, and the lock."""
from datetime import datetime, timezone

import pytest

from src.schemas import member_ref
from tests.fakes import user_headers
from tests.helpers import create, draw, finish_quiz, join, ready_group, vote

ORG = user_headers("org")


def error_code(answer) -> str:
    return answer.json()["error"]["code"]


def post_draw(client, ex_id, uid="org"):
    return client.post(f"/api/exchanges/{ex_id}/draw", headers=user_headers(uid))


def test_only_the_organizer_draws(client, store):
    ex_id = ready_group(client, store)
    assert error_code(post_draw(client, ex_id, "amy")) == "NOT_ORGANIZER"


def test_a_draw_needs_three_people(client, store):
    ex_id = ready_group(client, store, uids=("org", "amy"))
    assert error_code(post_draw(client, ex_id)) == "TOO_FEW_PARTICIPANTS"


def test_the_draw_waits_for_everyone(client, store):
    ex_id = ready_group(client, store)
    join(client, ex_id, "sam")                      # joined, nothing else
    join(client, ex_id, "lee")
    vote(client, ex_id, "lee", "chill")             # voted, quiz not done
    answer = post_draw(client, ex_id)
    assert error_code(answer) == "NOT_EVERYONE_FINISHED"
    assert "Sam and Lee" in answer.json()["error"]["message"]
    for uid in ("sam", "lee"):
        client.delete(f"/api/exchanges/{ex_id}/members/{member_ref(ex_id, uid)}", headers=ORG)
    assert post_draw(client, ex_id).status_code == 200


def test_lucky_draw_takes_the_wildest_ladder_everyone_ticked(client, store):
    ex_id = ready_group(client, store, ladders=("chill", "spicy"))
    view = draw(client, ex_id)
    assert view["status"] == "drawn" and view["ladder"] == "spicy"
    assert view["tiers"] == [{"name": "golden", "amount": 100, "count": 1},
                             {"name": "puppy", "amount": 20, "count": 3}]
    assert view["tickets_left"] == 4 and view["draw_amount"] is None
    assert view["me"]["in_draw"] and view["me"]["ticket"] is None and view["me"]["amount"] is None
    assert len(store.list_tickets(ex_id)) == 4


def test_a_vote_with_no_ticks_counts_as_chill(client, store):
    ex_id = ready_group(client, store, ladders=("wild",))
    vote(client, ex_id, "cal")                       # an old "none" vote: no ticks at all
    view = draw(client, ex_id)
    assert view["ladder"] == "chill" and view["draw_amount"] is None
    assert view["tiers"] == [{"name": "golden", "amount": 50, "count": 1},
                             {"name": "puppy", "amount": 20, "count": 3}]
    assert view["tickets_left"] == 4 and view["me"]["amount"] is None
    assert len(store.list_tickets(ex_id)) == 4


def test_classic_exchange_gives_everyone_the_fixed_amount(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=40)
    view = draw(client, ex_id)
    assert (view["ladder"], view["draw_amount"]) == ("classic", 40)
    assert all(m.amount == 40 for m in store.list_members(ex_id))


def test_the_draw_makes_one_loop(client, store):
    ex_id = ready_group(client, store, uids=("org", "amy", "ben", "cal", "dee"))
    draw(client, ex_id)
    loop = {m.uid: m.recipient_uid for m in store.list_members(ex_id)}
    assert sorted(loop.values()) == sorted(loop)
    assert all(giver != got and loop[got] != giver for giver, got in loop.items())


def test_a_double_tap_draws_once(client, store):
    ex_id = ready_group(client, store)
    first = draw(client, ex_id)
    tickets = store.list_tickets(ex_id)
    loop = {m.uid: m.recipient_uid for m in store.list_members(ex_id)}
    second = draw(client, ex_id)
    assert second["tiers"] == first["tiers"] and store.list_tickets(ex_id) == tickets
    assert {m.uid: m.recipient_uid for m in store.list_members(ex_id)} == loop


def test_nothing_changes_after_the_draw(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    amy = user_headers("amy")
    assert error_code(client.post(f"/api/exchanges/{ex_id}/join",
                                  headers=user_headers("late"))) == "EXCHANGE_DRAWN"
    assert error_code(client.put(f"/api/exchanges/{ex_id}/vote", json={},
                                 headers=amy)) == "EXCHANGE_DRAWN"
    assert error_code(client.put(f"/api/exchanges/{ex_id}/personal-date",
                                 json={"personal_date": None}, headers=amy)) == "EXCHANGE_DRAWN"
    assert error_code(client.delete(f"/api/exchanges/{ex_id}/members/{member_ref(ex_id, 'amy')}",
                                    headers=ORG)) == "EXCHANGE_DRAWN"
    assert client.get(f"/api/exchanges/{ex_id}/preview").json()["status"] == "drawn"


def test_the_host_can_still_draw_after_dec_3(client, store, clock):
    ex_id = ready_group(client, store, gift_day="2026-12-12")
    clock.set(datetime(2026, 12, 4, 20, 0, tzinfo=timezone.utc))     # Dec 4, noon PT
    assert draw(client, ex_id)["status"] == "drawn"


def test_no_draw_once_the_gift_day_came(client, store, clock):
    ex_id = ready_group(client, store)
    clock.set(datetime(2026, 11, 20, 13, 0, tzinfo=timezone.utc))
    assert error_code(post_draw(client, ex_id)) == "TOO_LATE"


def test_a_personal_date_that_passed_falls_back_to_the_gift_day(client, store, clock):
    ex_id = ready_group(client, store)
    client.put(f"/api/exchanges/{ex_id}/personal-date", json={"personal_date": "2026-11-10"},
               headers=user_headers("amy"))
    clock.set(datetime(2026, 11, 10, 20, 0, tzinfo=timezone.utc))
    draw(client, ex_id)
    assert store.get_member(ex_id, "amy").personal_date is None


def test_an_organizer_who_opted_out_is_not_drawn(client, store):
    ex_id = create(client, organizer_participates=False)
    for uid in ("amy", "ben", "cal"):
        join(client, ex_id, uid)
        vote(client, ex_id, uid, "chill")
        finish_quiz(store, ex_id, uid)
    view = draw(client, ex_id)
    assert view["me"]["in_draw"] is False and view["member_count"] == 3
    assert "org" not in {m.recipient_uid for m in store.list_members(ex_id)}


@pytest.mark.parametrize("n", [3, 9, 11, 16])
def test_one_ticket_per_person_at_every_size(client, store, n):
    uids = ["org"] + [f"u{i}" for i in range(n - 1)]
    ex_id = ready_group(client, store, uids=uids, ladders=("wild",))
    view = draw(client, ex_id)
    assert len(store.list_tickets(ex_id)) == n == view["tickets_left"]
    assert sum(t["count"] for t in view["tiers"]) == n


def test_the_circle_shows_every_type_only_after_the_draw(client, store):
    """Before the draw nobody sees anyone else's Gift Personality. After it, everyone gets the
    same list of types, sorted, so no character on the campfire can be matched to a person."""
    ex_id = create(client)
    personas = {"org": "snack_goblin", "amy": "black_cat", "ben": "gym_rat", "cal": "black_cat"}
    for uid in ("amy", "ben", "cal"):
        join(client, ex_id, uid)
    for uid, persona in personas.items():
        vote(client, ex_id, uid, "chill")
        finish_quiz(store, ex_id, uid, persona)
    before = client.get(f"/api/exchanges/{ex_id}", headers=user_headers("amy")).json()
    assert before["circle"] is None
    draw(client, ex_id)
    circles = [client.get(f"/api/exchanges/{ex_id}", headers=user_headers(uid)).json()["circle"]
               for uid in personas]
    assert all(circle == circles[0] for circle in circles)
    assert [face["type"] for face in circles[0]] == sorted(personas.values())
    assert all(set(face) == {"type", "persona_name", "image_url"} for face in circles[0])


def test_the_circle_leaves_out_an_organizer_who_is_not_taking_part(client, store):
    ex_id = create(client, organizer_participates=False)
    for uid in ("amy", "ben", "cal"):
        join(client, ex_id, uid)
        vote(client, ex_id, uid, "chill")
        finish_quiz(store, ex_id, uid)
    draw(client, ex_id)
    assert len(client.get(f"/api/exchanges/{ex_id}", headers=ORG).json()["circle"]) == 3
