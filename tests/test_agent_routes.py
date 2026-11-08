from tests.fakes import reply, user_headers
from tests.lofi_support import open_exchange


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
