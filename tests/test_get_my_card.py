"""Get my card: someone who opens a shared card can get their own, in a hidden one-person
"just me" campfire, and bring it to a real exchange later. Nobody can preview, join, vote in,
edit or draw a solo campfire, and it stays off Home's list."""
import pytest

from src.domain.dates import DRAW_DEADLINE
from src.routes.common import solo_id
from tests.fakes import reply, user_headers
from tests.helpers import create, finish_quiz, join
from tests.test_profile import GOOD
from tests.test_questionnaire import FULL

TZ = {"timezone": "America/New_York"}


def solo(client, uid: str = "mia") -> str:
    answer = client.post("/api/me/solo", json=TZ, headers=user_headers(uid))
    assert answer.status_code == 200, answer.text
    return answer.json()["exchange_id"]


def code(answer) -> str:
    return answer.json()["error"]["code"]


def test_one_solo_campfire_per_person(client, store):
    mine = solo(client, "mia")
    assert solo(client, "mia") == mine == solo_id("mia")
    assert solo(client, "ben") != mine
    view = client.get(f"/api/exchanges/{mine}", headers=user_headers("mia")).json()
    assert view["solo"] is True and view["is_organizer"] is True
    assert [m["first_name"] for m in view["members"]] == ["Mia"]
    assert view["budget"]["mode"] == "classic" and view["me"]["quiz_done"] is False
    assert store.get_member(mine, "mia").quiz.version == 2     # the 15-step quiz, set by the server


def test_two_taps_at_once_open_the_same_campfire(client, store, monkeypatch):
    real = store.create_exchange

    def other_tap_won(exchange, organizer):
        real(exchange, organizer)                 # the other request saved it first
        raise RuntimeError("Document already exists")
    monkeypatch.setattr(store, "create_exchange", other_tap_won)
    assert solo(client, "mia") == solo_id("mia")
    assert [m.uid for m in store.list_members(solo_id("mia"))] == ["mia"]


def test_a_failed_create_is_not_hidden(client, store, monkeypatch):
    def broken(exchange, organizer):
        raise RuntimeError("Firestore is down")
    monkeypatch.setattr(store, "create_exchange", broken)
    try:
        client.post("/api/me/solo", json=TZ, headers=user_headers("mia"))
    except RuntimeError as error:
        assert "Firestore is down" in str(error)
    else:
        raise AssertionError("a failed create was answered as a success")


def test_someone_elses_campfire_at_your_id_is_not_yours(client, store):
    from tests.lofi_support import exchange, member   # made some other way, at Mia's id
    store.create_exchange(exchange(id=solo_id("mia"), organizer_uid="ben"), member("ben"))
    out = client.post("/api/me/solo", json=TZ, headers=user_headers("mia"))
    assert out.status_code == 404 and code(out) == "NOT_FOUND"


def test_get_my_card_needs_sign_in_and_a_real_time_zone(client):
    assert client.post("/api/me/solo", json=TZ).status_code == 401
    bad = client.post("/api/me/solo", json={"timezone": "Mars/Base"}, headers=user_headers("mia"))
    assert bad.status_code == 422 and code(bad) == "VALIDATION"


def test_get_my_card_is_outside_the_daily_campfire_limit(client):
    for _ in range(5):
        create(client, "mia")
    assert solo(client, "mia") == solo_id("mia")


def test_new_solo_campfires_close_with_the_draws_but_yours_still_opens(client, clock):
    mine = solo(client, "mia")
    clock.set(DRAW_DEADLINE)
    assert solo(client, "mia") == mine
    late = client.post("/api/me/solo", json=TZ, headers=user_headers("ben"))
    assert late.status_code == 409 and code(late) == "TOO_LATE"


def test_home_leaves_the_solo_campfire_out(client):
    group = create(client, "mia")
    solo(client, "mia")
    rows = client.get("/api/me/exchanges", headers=user_headers("mia")).json()
    assert [row["exchange_id"] for row in rows] == [group]


def test_a_solo_campfire_link_is_not_an_invitation(client):
    page = client.get(f"/x/{solo(client, 'mia')}")
    assert page.status_code == 200
    assert "og:title" not in page.text and "Just me" not in page.text   # the plain app


GUARDED = [
    ("get", "/preview", None),
    ("post", "/join", None),
    ("put", "/vote", {"chill": True}),
    ("put", "/personal-date", {"personal_date": None}),
    ("delete", "/members/someone", None),
    ("post", "/draw", None),
    ("post", "/reveal-names", None),
    ("patch", "", {"name": "Mine now"}),
]


@pytest.mark.parametrize("method,path,body", GUARDED, ids=[m + p for m, p, _ in GUARDED])
def test_nobody_can_open_join_or_change_a_solo_campfire(client, method, path, body):
    mine = solo(client, "mia")
    for uid in ("mia", "ben"):
        options = {"headers": user_headers(uid)}
        if body is not None:
            options["json"] = body
        out = getattr(client, method)(f"/api/exchanges/{mine}{path}", **options)
        assert out.status_code == 404 and code(out) == "NOT_FOUND", (uid, out.text)


def answer(client, exchange_id: str, step: int, value=None, uid: str = "mia") -> dict:
    out = client.post(f"/api/exchanges/{exchange_id}/quiz",
                      json={"step": step, "answer": value, "version": 2}, headers=user_headers(uid))
    assert out.status_code == 200, out.text
    return out.json()


def test_the_solo_quiz_ends_before_the_gift_day_with_a_card(client, store, llm):
    llm.replies = [reply({"question": "Which materials do you enjoy using?"}), reply(GOOD)]
    mine = solo(client)
    first = answer(client, mine, 0)
    assert first["question"]["step"] == 1 and first["question"]["total"] == 14
    for step in range(1, 15):
        out = answer(client, mine, step, FULL[step])
    assert out["question"] is None and out["card"]
    assert len(llm.calls) == 2      # the follow-up question and the card
    mia = store.get_member(mine, "mia")
    assert mia.quiz.done and mia.card_id == out["card"]["card_id"] and mia.personal_date is None
    assert answer(client, mine, 0)["card"]["card_id"] == mia.card_id


def test_a_group_quiz_still_ends_on_the_gift_day(client, store):
    group = create(client, "org")
    join(client, group, "mia")
    assert answer(client, group, 0)["question"]["total"] == 15
    for step in range(1, 15):
        assert answer(client, group, step)["question"]["step"] == step + 1
    out = answer(client, group, 15, "2026-11-19")
    assert out["card"] and str(store.get_member(group, "mia").personal_date) == "2026-11-19"


def test_a_solo_card_is_offered_in_the_next_campfire(client, store):
    mine = solo(client)
    finish_quiz(store, mine, "mia")
    offer = client.get("/api/me/card", headers=user_headers("mia")).json()
    assert offer["from_exchange_id"] == mine and offer["solo"] is True
    group = create(client, "org")
    join(client, group, "mia")
    out = client.post(f"/api/exchanges/{group}/quiz/reuse", json={"from_exchange_id": mine},
                      headers=user_headers("mia")).json()
    assert out["question"]["kind"] == "date"      # the gift day is still theirs to confirm
    assert store.get_member(group, "mia").card_id == "card-mia"


def test_a_group_card_is_not_marked_solo(client, store):
    group = create(client, "org")
    join(client, group, "mia")
    finish_quiz(store, group, "mia")
    assert client.get("/api/me/card", headers=user_headers("mia")).json()["solo"] is False


def test_reusing_a_card_in_the_solo_campfire_finishes_it(client, store):
    group = create(client, "org")
    join(client, group, "mia")
    finish_quiz(store, group, "mia")
    mine = solo(client)
    out = client.post(f"/api/exchanges/{mine}/quiz/reuse", json={"from_exchange_id": group},
                      headers=user_headers("mia")).json()
    assert out["question"] is None and out["card"]["card_id"] == "card-mia"
    assert store.get_member(mine, "mia").quiz.done
