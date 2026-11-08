"""Exchange lifecycle before the draw: meta, create, preview, join, view, vote, dates, remove."""
from datetime import datetime, timezone

import pytest

from src.domain.dates import DRAW_DEADLINE
from src.models import CardDoc
from src.routes.common import ID_ALPHABET
from src.schemas import PreviewOut, member_ref
from src.views import card_out, shared_card_out
from tests.fakes import user_headers
from tests.helpers import create, create_body, finish_quiz, join, vote

ORG = user_headers("org", "Lily Chen", "lily@example.com")


def error_code(answer) -> str:
    return answer.json()["error"]["code"]


def test_meta_is_public(client):
    meta = client.get("/api/meta").json()
    assert len(meta["personas"]) == 16
    assert [o["key"] for o in meta["occasions"]][-1] == "custom"
    singles = next(o for o in meta["occasions"] if o["key"] == "singles_day")
    assert singles["suggested_gift_day"] == "2026-11-11"
    assert meta["min_participants"] == 3 and meta["max_participants"] == 16
    assert meta["floor_min"] == 5 and meta["classic_max"] == 300


def test_ladders_for_the_create_form_match_the_draw(client):
    answer = client.get("/api/ladders?floor=20", headers=ORG)
    assert answer.json() == {"chill": 50, "spicy": 100, "wild": 300}
    assert error_code(client.get("/api/ladders?floor=3", headers=ORG)) == "VALIDATION"


def test_create_lucky_exchange(client, store):
    answer = client.post("/api/exchanges", json=create_body(), headers=ORG).json()
    ex_id = answer["exchange_id"]
    assert len(ex_id) == 10 and set(ex_id) <= set(ID_ALPHABET)
    assert answer["invite_url"] == f"https://corgift.test/x/{ex_id}"
    assert "Safari or Chrome" in answer["invite_text"]
    assert ("Everyone draws a gift ticket from $20 to $50, or more if everyone's up for it."
            in answer["invite_text"])
    assert "at least" not in answer["invite_text"]
    ex = store.get_exchange(ex_id)
    assert ex.tops == {"chill": 50, "spicy": 100, "wild": 300} and ex.member_count == 1
    assert ex.organizer_first_name == "Lily" and ex.timezone == "America/New_York"
    assert store.get_member(ex_id, "org").email == "lily@example.com"
    assert [m.role for m in store.list_memberships("org")] == ["organizer"]


def test_invite_uses_the_organizers_chill_top(client):
    body = create_body(tops={"chill": 40, "spicy": 80, "wild": 200})
    answer = client.post("/api/exchanges", json=body, headers=ORG).json()
    assert "from $20 to $40, or more" in answer["invite_text"]


def test_create_classic_exchange_ignores_the_floor(client, store):
    ex_id = create(client, budget_mode="classic", classic_amount=40, floor=20)
    ex = store.get_exchange(ex_id)
    assert (ex.classic_amount, ex.floor, ex.tops) == (40, None, None)


def test_create_cleans_names(client, store):
    ex_id = create(client, name="  4th   Floor\n", custom_occasion="  Mia's   farewell ")
    ex = store.get_exchange(ex_id)
    assert (ex.name, ex.custom_occasion) == ("4th Floor", "Mia's farewell")
    preset = create(client, occasion="christmas", gift_day="2026-12-12", custom_occasion="x")
    assert store.get_exchange(preset).custom_occasion is None


@pytest.mark.parametrize("overrides", [
    {"name": "   "},
    {"occasion": "birthday"},
    {"timezone": "Mars/Base"},
    {"gift_day": "2026-11-08"},                          # today in New York
    {"gift_day": "2027-12-01"},                          # more than a year away
    {"floor": 4}, {"floor": 101}, {"floor": None},
    {"budget_mode": "classic", "classic_amount": 301},
    {"budget_mode": "classic", "classic_amount": None},
    {"style": "drone"},
    {"name": "x" * 61},
    {"custom_occasion": "y" * 41},
])
def test_create_rejects_bad_input(client, overrides):
    answer = client.post("/api/exchanges", json=create_body(**overrides), headers=ORG)
    assert answer.status_code == 422 and error_code(answer) == "VALIDATION"


def test_organizer_can_opt_out(client, store):
    ex_id = create(client, organizer_participates=False)
    view = client.get(f"/api/exchanges/{ex_id}", headers=ORG).json()
    assert view["member_count"] == 0 and view["members"] == []
    assert view["is_organizer"] and view["me"]["participates"] is False


def test_five_new_exchanges_a_day(client, clock):
    for _ in range(5):
        create(client)
    answer = client.post("/api/exchanges", json=create_body(), headers=ORG)
    assert answer.status_code == 429 and error_code(answer) == "LIMIT_REACHED"
    clock.set(datetime(2026, 11, 9, 20, 0, tzinfo=timezone.utc))
    create(client)


def test_no_new_exchanges_once_draws_close(client, clock):
    clock.set(DRAW_DEADLINE)
    answer = client.post("/api/exchanges", json=create_body(gift_day="2026-12-20"), headers=ORG)
    assert answer.status_code == 409 and error_code(answer) == "TOO_LATE"


def test_preview_is_public_and_shows_only_its_fields(client):
    ex_id = create(client)
    join(client, ex_id, "amy")
    preview = client.get(f"/api/exchanges/{ex_id}/preview").json()
    assert set(preview) == set(PreviewOut.model_fields)
    assert preview["member_first_names"] == ["Org", "Amy"]
    assert preview["occasion_label"] == "Mia's farewell" and preview["status"] == "open"
    assert preview["budget"] == {"mode": "lucky", "floor": 20, "classic_amount": None,
                                 "ladders": {"chill": 50, "spicy": 100, "wild": 300}}
    assert "example.com" not in str(preview)


def test_preview_says_full_at_16(client):
    ex_id = create(client)
    for i in range(15):
        join(client, ex_id, f"u{i}")
    assert client.get(f"/api/exchanges/{ex_id}/preview").json()["status"] == "full"
    late = client.post(f"/api/exchanges/{ex_id}/join", headers=user_headers("late"))
    assert error_code(late) == "EXCHANGE_FULL"


def test_unknown_exchange_is_not_found(client):
    assert error_code(client.get("/api/exchanges/nope/preview")) == "NOT_FOUND"
    assert error_code(client.post("/api/exchanges/nope/join", headers=ORG)) == "NOT_FOUND"


def test_join_twice_returns_the_same_membership(client, store):
    ex_id = create(client)
    join(client, ex_id, "amy")
    again = join(client, ex_id, "amy")
    assert again["member_count"] == 2 and again["me"]["participates"]
    assert [m["first_name"] for m in again["members"]] == ["Org", "Amy"]
    assert [m["is_me"] for m in again["members"]] == [False, True]


def test_a_second_sam_gets_a_last_initial(client):
    ex_id = create(client)
    for uid, name in (("sam", "Sam Lee"), ("sam2", "Sam Rivera"), ("sam3", "sam")):
        client.post(f"/api/exchanges/{ex_id}/join", headers=user_headers(uid, name))
    again = client.post(f"/api/exchanges/{ex_id}/join", headers=user_headers("sam2", "Sam Rivera"))
    names = [m["first_name"] for m in again.json()["members"]]
    assert names == ["Org", "Sam", "Sam R.", "sam"]     # no last name: stays as it is


def test_only_members_see_the_exchange(client):
    ex_id = create(client)
    answer = client.get(f"/api/exchanges/{ex_id}", headers=user_headers("stranger"))
    assert answer.status_code == 403 and error_code(answer) == "NOT_MEMBER"


def test_votes_are_private_and_can_change(client):
    ex_id = create(client)
    join(client, ex_id, "amy")
    mine = vote(client, ex_id, "amy", "chill", "wild")
    assert mine["me"]["vote"] == {"chill": True, "spicy": False, "wild": True}
    mine = vote(client, ex_id, "amy", "spicy")
    assert mine["me"]["vote"] == {"chill": False, "spicy": True, "wild": False}
    org_view = client.get(f"/api/exchanges/{ex_id}", headers=ORG).json()
    assert org_view["voted_count"] == 1 and org_view["me"]["vote"] is None
    assert [m["voted"] for m in org_view["members"]] == [False, True]
    assert '"spicy":true' not in client.get(f"/api/exchanges/{ex_id}", headers=ORG).text


def test_ticking_nothing_counts_as_voted(client):
    ex_id = create(client)
    view = vote(client, ex_id, "org")
    assert view["voted_count"] == 1
    assert view["me"]["vote"] == {"chill": False, "spicy": False, "wild": False}


def test_no_vote_in_classic(client):
    ex_id = create(client, budget_mode="classic", classic_amount=30)
    answer = client.put(f"/api/exchanges/{ex_id}/vote", json={"chill": True}, headers=ORG)
    assert error_code(answer) == "NOT_LUCKY"


def test_quiz_progress_is_counted(client, store):
    ex_id = create(client)
    finish_quiz(store, ex_id, "org")
    view = client.get(f"/api/exchanges/{ex_id}", headers=ORG).json()
    assert view["quiz_done_count"] == 1 and view["me"]["quiz_done"]
    assert view["me"]["card"]["personal_line"] == "personal line of org"


@pytest.mark.parametrize("value, stored", [
    ("2026-11-15", "2026-11-15"),
    ("2026-11-20", None),               # the group's own day: nothing to store
    (None, None),
])
def test_personal_date(client, value, stored):
    ex_id = create(client)
    answer = client.put(f"/api/exchanges/{ex_id}/personal-date",
                        json={"personal_date": value}, headers=ORG).json()
    assert answer["me"]["personal_date"] == stored
    assert answer["me"]["due_date"] == (stored or "2026-11-20")


@pytest.mark.parametrize("value", ["2026-11-08", "2026-11-21"])
def test_personal_date_must_be_between_tomorrow_and_the_gift_day(client, value):
    ex_id = create(client)
    answer = client.put(f"/api/exchanges/{ex_id}/personal-date",
                        json={"personal_date": value}, headers=ORG)
    assert error_code(answer) == "VALIDATION"


def test_organizer_removes_someone_who_cannot_rejoin(client, store):
    ex_id = create(client)
    join(client, ex_id, "amy")
    ref = member_ref(ex_id, "amy")
    view = client.delete(f"/api/exchanges/{ex_id}/members/{ref}", headers=ORG).json()
    assert [m["first_name"] for m in view["members"]] == ["Org"]
    amy = user_headers("amy")
    assert error_code(client.get(f"/api/exchanges/{ex_id}", headers=amy)) == "NOT_MEMBER"
    assert error_code(client.post(f"/api/exchanges/{ex_id}/join", headers=amy)) == "REMOVED"
    assert store.list_memberships("amy") == []


def test_remove_rules(client):
    ex_id = create(client)
    join(client, ex_id, "amy")
    org_ref = member_ref(ex_id, "org")
    by_amy = client.delete(f"/api/exchanges/{ex_id}/members/{org_ref}", headers=user_headers("amy"))
    assert error_code(by_amy) == "NOT_ORGANIZER"
    assert error_code(client.delete(f"/api/exchanges/{ex_id}/members/{org_ref}",
                                    headers=ORG)) == "VALIDATION"
    assert error_code(client.delete(f"/api/exchanges/{ex_id}/members/nobody",
                                    headers=ORG)) == "NOT_MEMBER"


def test_cards_with_an_unknown_persona_still_show():
    card = CardDoc(card_id="abcdefghjk", type="retired_persona", mbti="INTJ", zodiac="Leo",
                   personal_line="Knows every trail",
                   created_at=datetime(2026, 11, 8, tzinfo=timezone.utc))
    shared = shared_card_out(card)
    assert (shared.persona_name, shared.image_url) == (
        "Gift Personality", "/static/img/personas/golden_retriever.webp")
    assert shared.card_id == "abcdefghjk" and card_out(card).personal_line == "Knows every trail"


def test_gift_day_is_a_plain_date_everywhere(client):
    ex_id = create(client, timezone="Asia/Shanghai")
    assert client.get(f"/api/exchanges/{ex_id}/preview").json()["gift_day"] == "2026-11-20"


def test_each_member_shows_whether_they_started_the_chat(client, store):
    """The campfire egg gets a hairline crack once someone answers Lofi's first question."""
    ex_id = create(client)
    join(client, ex_id, "amy")
    join(client, ex_id, "ben")

    def started() -> dict:
        view = client.get(f"/api/exchanges/{ex_id}", headers=ORG).json()
        return {m["ref"]: m["quiz_started"] for m in view["members"]}

    assert set(started().values()) == {False}
    answer = client.post(f"/api/exchanges/{ex_id}/quiz", json={"step": 1, "answer": ["INTJ", "Leo"]},
                         headers=user_headers("amy"))
    assert answer.status_code == 200, answer.text
    finish_quiz(store, ex_id, "ben")
    assert started() == {member_ref(ex_id, "org"): False, member_ref(ex_id, "amy"): True,
                         member_ref(ex_id, "ben"): True}
