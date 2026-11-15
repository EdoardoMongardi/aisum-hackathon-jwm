"""Get my card: someone who opens a shared card can get their own, in a hidden one-person
"just me" campfire, and bring it to a real exchange later. Nobody can preview, join, vote in,
edit or draw a solo campfire, and it stays off Home's list."""
from src.domain.dates import DRAW_DEADLINE
from src.routes.common import solo_id
from tests.fakes import user_headers
from tests.helpers import create

TZ = {"timezone": "America/New_York"}


def solo(client, uid: str = "mia") -> str:
    answer = client.post("/api/me/solo", json=TZ, headers=user_headers(uid))
    assert answer.status_code == 200, answer.text
    return answer.json()["exchange_id"]


def code(answer) -> str:
    return answer.json()["error"]["code"]


def test_one_solo_campfire_per_person(client):
    mine = solo(client, "mia")
    assert solo(client, "mia") == mine == solo_id("mia")
    assert solo(client, "ben") != mine
    view = client.get(f"/api/exchanges/{mine}", headers=user_headers("mia")).json()
    assert view["solo"] is True and view["is_organizer"] is True
    assert [m["first_name"] for m in view["members"]] == ["Mia"]
    assert view["budget"]["mode"] == "classic" and view["me"]["quiz_done"] is False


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
