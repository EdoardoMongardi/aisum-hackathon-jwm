import json

from src.agent import gifts
from src.models import Round
from tests.fakes import FakeLLM, FakeMCP, product, reply, user_headers
from tests.lofi_support import NOW, drawn_exchange, open_exchange


CURRENT = {"step": 0, "answer": None}   # step 0: "give me the current question"

CARD = {"type": "gadget_goblin", "personal_line": "First in line for every new gadget.",
        "summary": "A tinkerer who loves new tech.",
        "hints": ["Loves new tech", "Desk always upgraded", "Reads gadget reviews"],
        "traits": ["gadgets"], "avoid": []}


def test_quiz_route_walks_to_a_card(app, client, llm):
    app.state.store = open_exchange()
    llm.replies = [reply({"question": "Which gadget do you use most?"}), reply(CARD)]
    mia = user_headers("mia", "Mia", "mia.chen@example.com")
    first = client.post("/api/exchanges/ex1/quiz", json=CURRENT, headers=mia)   # load or resume
    assert first.status_code == 200 and first.json()["question"]["step"] == 1
    for step in range(1, 8):
        answer = ["New gadgets"] if step == 5 else None
        res = client.post("/api/exchanges/ex1/quiz", json={"step": step, "answer": answer},
                          headers=mia)
        assert res.json()["question"]["step"] == step + 1
    done = client.post("/api/exchanges/ex1/quiz", json={"step": 8, "answer": "keep"}, headers=mia)
    body = done.json()
    assert body["question"] is None and body["card"]["type"] == "gadget_goblin"
    assert set(body["card"]) == {"card_id", "type", "persona_name", "image_url", "mbti",
                                 "zodiac", "personal_line"}
    resumed = client.post("/api/exchanges/ex1/quiz", json=CURRENT, headers=mia)
    assert resumed.json() == body
    assert len(llm.calls) == 2


def test_quiz_route_errors_use_the_shared_shape(app, client, llm):
    app.state.store = open_exchange()
    signed_out = client.post("/api/exchanges/ex1/quiz", json=CURRENT)
    assert signed_out.status_code == 401
    stranger = client.post("/api/exchanges/ex1/quiz", json=CURRENT, headers=user_headers("zed"))
    assert stranger.status_code == 403 and stranger.json()["error"]["code"] == "NOT_MEMBER"
    skip_ahead = client.post("/api/exchanges/ex1/quiz", json={"step": 5},
                             headers=user_headers("mia"))
    assert skip_ahead.status_code == 422 and skip_ahead.json()["error"]["code"] == "VALIDATION"
    assert llm.calls == []


COFFEE = [product("k1", "Glass Cold Brew Coffee Maker", 58, "kitchen"),
          product("k2", "Insulated Travel Tumbler", 54, "kitchen"),
          product("k3", "Ceramic Pour-Over Dripper Set", 52, "kitchen")]


def events_of(response):
    return [json.loads(line[6:]) for line in response.text.splitlines()
            if line.startswith("data: ")]


def test_rounds_stream_steps_then_done_and_get_lists_them(app, client):
    store = drawn_exchange(amount=60)
    llm = FakeLLM([reply({"queries": ["cold brew"]}), reply({"picks": []})])
    app.state.store, app.state.llm, app.state.mcp = store, llm, FakeMCP(COFFEE)
    org = user_headers("org")
    res = client.post("/api/exchanges/ex1/rounds", json={"feedback": None}, headers=org)
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/event-stream")
    events = events_of(res)
    assert events[0]["type"] == "step" and events[-1]["type"] == "done"
    assert len(events[-1]["round"]["products"]) == 3
    assert not gifts.ROUNDS_BUSY.running(("ex1", "org"))
    listed = client.get("/api/exchanges/ex1/rounds", headers=org).json()
    assert [r["number"] for r in listed] == [1] and "rounds_left" not in listed[0]
    assert client.get("/api/exchanges/ex1/rounds", headers=user_headers("mia")).json() == []
    assert len(llm.calls) == 2


def test_round_before_the_ticket_is_refused_before_any_spend(app, client):
    llm, mcp = FakeLLM([]), FakeMCP(COFFEE)
    app.state.store, app.state.llm, app.state.mcp = drawn_exchange(amount=None), llm, mcp
    res = client.post("/api/exchanges/ex1/rounds", json={}, headers=user_headers("org"))
    assert res.status_code == 409 and res.json()["error"]["code"] == "NO_AMOUNT_YET"
    assert llm.calls == [] and mcp.calls == []
    assert not gifts.ROUNDS_BUSY.running(("ex1", "org"))


def test_a_double_tap_is_refused_while_a_round_runs(app, client):
    app.state.store = drawn_exchange(amount=60)
    assert gifts.ROUNDS_BUSY.try_start(("ex1", "org"))
    try:
        res = client.post("/api/exchanges/ex1/rounds", json={}, headers=user_headers("org"))
        assert res.status_code == 409 and res.json()["error"]["code"] == "ROUND_IN_PROGRESS"
    finally:
        gifts.ROUNDS_BUSY.done(("ex1", "org"))


def test_a_fourth_round_starts_like_any_other(app, client):
    """Rounds never run out; spending stays bounded by each person's daily model calls."""
    store = drawn_exchange(amount=60)
    used = [Round(number=n, products=[], created_at=NOW) for n in (1, 2, 3)]
    store.update_member("ex1", "org", lambda e, m: m.model_copy(update={"rounds": used}))
    llm = FakeLLM([reply({"queries": ["cold brew"]}), reply({"picks": []})])
    app.state.store, app.state.llm, app.state.mcp = store, llm, FakeMCP(COFFEE)
    res = client.post("/api/exchanges/ex1/rounds", json={}, headers=user_headers("org"))
    assert res.status_code == 200
    events = events_of(res)
    assert events[-1]["type"] == "done" and events[-1]["round"]["number"] == 4
