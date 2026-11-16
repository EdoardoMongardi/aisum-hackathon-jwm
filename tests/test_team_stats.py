"""The team's stats page: only team accounts get in, the team is left out of every number,
nothing names anyone, and a broken sign-in list or budget lookup leaves the rest working."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace

import httpx
import pytest
import requests
from google.auth.exceptions import DefaultCredentialsError

from src import config
from src.domain.dates import KEYS_END, SCORE_START
from src.store.base import member_stat
from src.team_stats import Account, collect, counted_at, team_stats
from tests.conftest import START
from tests.fakes import user_headers
from tests.helpers import create, finish_quiz, join
from tests.test_frontend import needs_node, run_js

TEAM = frozenset({"org@example.com"})
PRIVACY_LINK = "https://aisum-hackathon.web.app/privacy"


def at(day: int, hour: int) -> datetime:
    return datetime(2026, 11, day, hour, tzinfo=timezone.utc)


@pytest.fixture
def team(monkeypatch):
    monkeypatch.setattr(config, "TEAM_EMAILS", TEAM)


@pytest.fixture
def live(app):
    """Stand-ins for the sign-in list and the LLM budget lookup."""
    app.state.accounts = lambda: []
    app.state.spend = lambda: (150.0, 1.25)
    return app.state


def stats(client) -> dict:
    answer = client.get("/api/team/stats", headers=user_headers("org"))
    assert answer.status_code == 200, answer.text
    return answer.json()


def campfires_with_outside_people(client, store) -> None:
    """org (team) runs a campfire with amy and ben, and one alone; cal starts his own."""
    with_friends = create(client, "org")
    join(client, with_friends, "amy")
    join(client, with_friends, "ben")
    finish_quiz(store, with_friends, "amy")
    create(client, "org")
    create(client, "cal")


def test_only_team_accounts_can_read_the_stats(client, live, team):
    assert client.get("/api/team/stats").status_code == 401
    assert client.get("/api/team/stats", headers=user_headers("amy")).status_code == 403
    assert client.get("/api/team/stats", headers=user_headers("org")).status_code == 200
    mixed_case = user_headers("org", email="Org@Example.com")
    assert client.get("/api/team/stats", headers=mixed_case).status_code == 200


def test_nobody_gets_in_when_the_team_list_is_missing(client, live, monkeypatch):
    monkeypatch.setattr(config, "TEAM_EMAILS", frozenset())
    answer = client.get("/api/team/stats", headers=user_headers("org"))
    assert answer.status_code == 403
    assert "TEAM_EMAILS" in answer.json()["error"]["message"]


def test_the_numbers_leave_the_team_out(client, store, live, team):
    campfires_with_outside_people(client, store)
    live.accounts = lambda: [
        Account("org", "org@example.com", at(7, 12), at(9, 1)),    # team: never counts
        Account("amy", "amy@example.com", at(8, 22), at(8, 22)),   # first sign-in inside
        Account("ben", "ben@example.com", at(8, 12), at(8, 12)),   # only before the window
        Account("cal", "cal@example.com", at(8, 12), at(9, 2)),    # signed in again inside
    ]
    data = stats(client)

    assert data["signins"] == {"available": True, "problem": None, "outside_ever": 3,
                               "counted": ["2026-11-08T22:00:00Z", "2026-11-09T02:00:00Z"]}
    funnel = {row["step"]: row["count"] for row in data["people"]["funnel"]}
    assert funnel["joined"] == 3 and funnel["quiz_done"] == 1 and funnel["in_draw"] == 0
    assert len(data["people"]["joined"]) == 3
    fires = data["campfires"]
    assert (fires["total"], fires["outside"], fires["outside_organizers"]) == (3, 2, 1)
    assert fires["status"] == {"open": 2} and fires["sizes"] == {"1": 1, "3": 1}
    assert fires["ready_to_draw"] == 1
    assert data["team_accounts"] == 1


def test_cards_made_alone_are_counted_on_their_own(client, store, clock, live, team):
    """A "just me" campfire (Get my card) isn't a campfire: it gets its own row."""
    group = create(client, "org")
    join(client, group, "amy")                       # amy: a campfire first, then a card alone
    clock.set(START + timedelta(hours=1))
    alone = {"timezone": "America/New_York"}
    amy = client.post("/api/me/solo", json=alone, headers=user_headers("amy")).json()["exchange_id"]
    finish_quiz(store, amy, "amy")
    client.post("/api/me/solo", json=alone, headers=user_headers("ben"))   # ben starts one
    clock.set(START + timedelta(hours=2))
    join(client, group, "ben")                       # then joins a campfire
    data = stats(client)
    assert data["solo"] == {"started": 2, "finished": 1, "then_campfire": 1}
    assert data["campfires"]["total"] == 1
    funnel = {row["step"]: row["count"] for row in data["people"]["funnel"]}
    assert funnel["joined"] == 2 and funnel["quiz_done"] == 0


def test_the_numbers_hold_no_names_or_emails(client, store, live, team):
    campfires_with_outside_people(client, store)
    live.accounts = lambda: [Account("amy", "amy@example.com", at(8, 22), at(8, 22))]
    text = client.get("/api/team/stats", headers=user_headers("org")).text
    for private in ("example.com", "Amy", "Ben", "Cal", "4th Floor", "farewell", '"amy"'):
        assert private not in text, private


def test_sign_ins_count_only_inside_the_window():
    hour = timedelta(hours=1)
    assert counted_at(Account("a", "a@x.com", SCORE_START - 24 * hour, SCORE_START - hour)) is None
    assert counted_at(Account("a", "a@x.com", SCORE_START - 24 * hour, SCORE_START + 2 * hour)) \
        == SCORE_START + 2 * hour
    assert counted_at(Account("a", "a@x.com", SCORE_START + hour, SCORE_START + 5 * hour)) \
        == SCORE_START + hour
    assert counted_at(Account("a", "a@x.com", KEYS_END, KEYS_END + hour)) is None
    assert counted_at(Account("a", "a@x.com", None, None)) is None


def test_spend_is_noted_once_an_hour(app, store, clock, live, team):
    collect(app.state)
    clock.set(START + timedelta(minutes=30))
    live.spend = lambda: (150.0, 2.0)
    collect(app.state)
    assert store.get_spend_log() == {"2026-11-08T20": 1.25}
    clock.set(START + timedelta(hours=1))
    data = collect(app.state)
    assert store.get_spend_log() == {"2026-11-08T20": 1.25, "2026-11-08T21": 2.0}
    assert data["llm"]["log"] == [["2026-11-08T20", 1.25], ["2026-11-08T21", 2.0]]
    assert (data["llm"]["budget"], data["llm"]["spent"]) == (150.0, 2.0)


@pytest.mark.parametrize("error, says", [
    (requests.HTTPError(response=SimpleNamespace(status_code=403)), "isn't allowed"),
    (DefaultCredentialsError("none here"), "no Google identity"),
    (requests.ConnectionError("down"), "didn't load"),
])
def test_a_missing_sign_in_list_still_shows_the_rest(client, store, live, team, error, says):
    campfires_with_outside_people(client, store)

    def broken():
        raise error
    live.accounts = broken
    data = stats(client)
    assert data["signins"]["available"] is False and says in data["signins"]["problem"]
    assert data["signins"]["counted"] == [] and data["campfires"]["outside"] == 2


class Answer:
    """A failed reply from the sign-in list, as requests hands it over."""
    def __init__(self, status, body=None):
        self.status_code, self.body = status, body

    def json(self):
        if self.body is None:
            raise ValueError("not JSON")
        return self.body


@pytest.mark.parametrize("error, shows", [
    (requests.HTTPError(response=Answer(403, {"error": {"status": "PERMISSION_DENIED",
                                                         "message": "caller x@y.com lacks it"}})),
     "(HTTP 403 PERMISSION_DENIED)"),
    (requests.HTTPError(response=Answer(400, {"error": {"status": "INVALID_ARGUMENT"}})), "(HTTP 400 INVALID_ARGUMENT)"),
    (requests.HTTPError(response=Answer(502)), "(HTTP 502)"),
    (requests.HTTPError(response=Answer(400, {"error": {"status": "see x@y.com"}})), "(HTTP 400)"),
    # The sign-in list's older error format: the word starts its message, then free text.
    (requests.HTTPError(response=Answer(400, {"error": {"code": 400, "message": "INSUFFICIENT_PERMISSION : "
        "Credential implementation x@y.com lacks it", "errors": [{"reason": "invalid"}]}})),
     "(HTTP 400 INSUFFICIENT_PERMISSION)"),
    (requests.HTTPError(response=Answer(400, {"error": {"code": 400, "message": "CONFIGURATION_NOT_FOUND"}})),
     "(HTTP 400 CONFIGURATION_NOT_FOUND)"),
    (requests.HTTPError(response=Answer(400, {"error": {"code": 400, "message": "Bad request for x@y.com"}})),
     "(HTTP 400)"),
    (requests.ConnectionError("down at 10.0.0.1"), "(ConnectionError)"),
])
def test_a_missing_sign_in_list_says_why_without_its_own_words(client, store, live, team, error, shows):
    # The team needs the code to fix it; the error's own words can hold addresses or names.
    def broken():
        raise error
    live.accounts = broken
    problem = stats(client)["signins"]["problem"]
    assert shows in problem
    assert "x@y.com" not in problem and "10.0.0.1" not in problem and "lacks" not in problem


def iso(t: datetime) -> str:
    return t.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def test_while_the_sign_in_list_is_down_the_top_number_counts_cards_made_alone(client, store, clock, live, team):
    """Until the sign-in list loads, the top number counts everyone outside the team who used
    Corgift: joined a campfire, or got their card alone. Each person once, from their first time."""
    campfires_with_outside_people(client, store)     # amy, ben and cal join campfires at START

    def broken():
        raise requests.ConnectionError("down")
    live.accounts = broken
    clock.set(START + timedelta(hours=1))
    alone = {"timezone": "America/New_York"}
    client.post("/api/me/solo", json=alone, headers=user_headers("zoe"))   # zoe: only a card alone
    client.post("/api/me/solo", json=alone, headers=user_headers("amy"))   # amy: both, counted once
    client.post("/api/me/solo", json=alone, headers=user_headers("org"))   # the team: never
    data = stats(client)
    assert data["people"]["joined"] == [iso(START)] * 3
    assert data["people"]["used"] == [iso(START)] * 3 + [iso(START + timedelta(hours=1))]


def test_the_server_notes_each_sign_in_once(client, store, clock, monkeypatch):
    """The first signed-in request from an account notes it, with its email and the time.
    Later requests don't write again, and requests without a sign-in note nothing."""
    writes = []
    real = store.note_sign_in
    monkeypatch.setattr(store, "note_sign_in", lambda *note: (writes.append(note), real(*note)))
    client.get("/api/me/exchanges", headers=user_headers("dee"))      # signs in, does nothing else
    clock.set(START + timedelta(hours=3))
    client.get("/api/me/card", headers=user_headers("dee"))
    client.get("/api/firebase-config")
    seen = {s.uid: s for s in store.list_sign_ins()}
    assert list(seen) == ["dee"]
    assert (seen["dee"].email, seen["dee"].first_seen) == ("dee@example.com", START)
    assert len(writes) == 1


def test_a_store_never_changes_an_earlier_sign_in(store):
    store.note_sign_in("dee", "Dee@Example.com", START)
    store.note_sign_in("dee", "other@example.com", START + timedelta(days=1))
    [dee] = store.list_sign_ins()
    assert (dee.email, dee.first_seen) == ("dee@example.com", START)


def test_a_failed_note_never_breaks_the_request_and_the_next_one_tries_again(client, store, monkeypatch):
    def broken(*args, **kwargs):
        raise RuntimeError("the database is down")
    with monkeypatch.context() as patch:
        patch.setattr(store, "note_sign_in", broken)
        assert client.get("/api/me/exchanges", headers=user_headers("dee")).status_code == 200
    client.get("/api/me/exchanges", headers=user_headers("dee"))
    assert [s.uid for s in store.list_sign_ins()] == ["dee"]


def test_while_the_sign_in_list_is_down_the_top_number_counts_sign_ins_we_have_seen(
        client, store, clock, live, team, monkeypatch):
    """Until the sign-in list loads, the top number counts every account outside the team the
    app has seen signed in, plus anyone in a campfire or with a card: each once, from the
    first time. Sign-ins filled in from the sign-in list count the same way."""
    with monkeypatch.context() as patch:        # campfires from before the server noted sign-ins
        patch.setattr(store, "note_sign_in", lambda *note: None)
        campfires_with_outside_people(client, store)     # amy, ben and cal, at START

    def broken():
        raise requests.ConnectionError("down")
    live.accounts = broken
    store.note_sign_in("amy", "amy@example.com", START + timedelta(hours=3))   # filled in later
    store.note_sign_in("eve", "eve@example.com", START + timedelta(hours=1))   # only signed in
    store.note_sign_in("tia", "ORG@example.com", START + timedelta(hours=1))   # the team's address
    clock.set(START + timedelta(hours=2))
    client.get("/api/me/exchanges", headers=user_headers("dee"))               # dee only signs in
    data = stats(client)
    assert data["people"]["used"] == ([iso(START)] * 3
                                      + [iso(START + timedelta(hours=1)), iso(START + timedelta(hours=2))])


def test_the_team_page_falls_back_to_everyone_who_used_corgift():
    page = (Path(__file__).resolve().parents[1] / "static" / "js" / "team" / "main.js").read_text()
    assert "perDay(data.people.used, days, today)" in page
    assert "Sign-ins we've seen (our estimate)" in page


def test_a_failed_budget_lookup_leaves_the_budget_empty(app, store, live, team):
    def down():
        raise httpx.ConnectError("no route")
    live.spend = down
    data = collect(app.state)
    assert (data["llm"]["budget"], data["llm"]["spent"]) == (None, None)
    assert store.get_spend_log() == {}


def test_model_calls_today_leave_the_team_out(app, store, live, team):
    live.accounts = lambda: [Account("org", "org@example.com", None, None)]
    for _ in range(3):
        store.bump_user_counter("org", "llm:2026-11-08", 25)
    for _ in range(25):
        store.bump_user_counter("amy", "llm:2026-11-08", 25)
    store.bump_user_counter("ben", "llm:2026-11-07", 25)        # yesterday
    data = collect(app.state)
    assert (data["llm"]["calls_today"], data["llm"]["at_daily_limit"]) == (25, 1)


def test_the_stats_are_worked_out_at_most_once_a_minute(app, live, team):
    reads = []
    live.accounts = lambda: reads.append(1) or []
    team_stats(app.state)
    team_stats(app.state)
    assert reads == [1]


def test_member_stats_read_the_dates_firestore_stores_as_text():
    stat = member_stat("ex1", {"uid": "u1", "email": "u1@x.com", "joined_at": "2026-11-09T01:00:00Z",
                               "quiz": {"done": True}, "amount": 45, "questions_used": 0,
                               "favorites": ["p1"], "revealed_at": None})
    assert stat.joined_at == at(9, 1)
    assert (stat.quiz_done, stat.has_amount, stat.asked_lofi, stat.saved_gift, stat.revealed) \
        == (True, True, False, True, False)


@needs_node
def test_the_page_counts_by_local_day_across_the_window():
    # run_js runs in California time: 22:00 and 07:30 UTC are both still Nov 8 there.
    got = run_js("team/data.js", """(() => {
      const days = m.windowDays("2026-11-08T21:00:00Z", "2026-12-03T21:00:00Z");
      return [days.length, days[0], days[days.length - 1],
        m.perDay(["2026-11-08T22:00:00Z", "2026-11-09T07:30:00Z", "2026-11-09T09:00:00Z"],
                 days, "2026-11-09"),
        m.daysLeft("2026-12-03T21:00:00Z", new Date("2026-11-08T21:00:00Z"))];
    })()""")
    assert got == [26, "2026-11-08", "2026-12-03",
                   [{"day": "2026-11-08", "added": 2, "total": 2},
                    {"day": "2026-11-09", "added": 1, "total": 3}], 25]


@needs_node
def test_chart_ticks_are_round_numbers_from_zero():
    got = run_js("team/data.js", "[m.ticks(0), m.ticks(3), m.ticks(13), m.ticks(0.29)]")
    assert got == [[0, 1], [0, 1, 2, 3], [0, 5, 10, 15], [0, 0.1, 0.2, 0.3]]


@needs_node
def test_the_budget_pace_needs_a_few_hours_of_notes():
    got = run_js("team/data.js", """[
      m.burnPerDay([["2026-11-09T00", 1.0], ["2026-11-09T01", 1.1]]),
      m.burnPerDay([["2026-11-09T00", 1.0], ["2026-11-09T06", 1.6]]),
      m.burnPerDay([["2026-11-08T00", 0], ["2026-11-08T12", 1], ["2026-11-09T06", 4]]),
      m.runsOutAt(10, 2, new Date("2026-11-09T00:00:00Z")).toISOString(),
      m.runsOutAt(10, 0)]""")
    assert got[0] is None and got[4] is None
    assert got[1] == pytest.approx(2.4) and got[2] == pytest.approx(4.0)
    assert got[3] == "2026-11-14T00:00:00.000Z"


def test_the_team_page_keeps_the_sign_in_notice(client):
    page = client.get("/team")
    assert page.status_code == 200
    assert "Sign in with Google" in page.text and PRIVACY_LINK in page.text
    assert page.headers["cache-control"] == "no-cache"
    assert page.headers["x-robots-tag"] == "noindex"


def test_a_team_members_card_made_alone_is_left_out(client, store, live, team):
    """org is on the team: their own "just me" campfire never counts."""
    client.post("/api/me/solo", json={"timezone": "America/New_York"}, headers=user_headers("org"))
    assert stats(client)["solo"] == {"started": 0, "finished": 0, "then_campfire": 0}
