import asyncio

import pytest

from src.agent import quiz, reuse
from src.errors import ExchangeDrawn, NotFound
from src.models import CardDoc
from src.schemas import QuizAnswerIn
from tests.fakes import FakeLLM, user_headers
from tests.lofi_support import (NOW, PROFILE, clock, drawn_exchange, exchange,
                                member, open_exchange)


def mia_with_a_card():
    """Mia finished the quiz in ex1, then joined ex2 (organized by Zoe)."""
    store = open_exchange()
    store.save_card(CardDoc(card_id="card000001", type=PROFILE.type, mbti=PROFILE.mbti,
                            zodiac=PROFILE.zodiac, personal_line=PROFILE.personal_line,
                            created_at=NOW))

    def finish(e, m):
        m.profile, m.card_id, m.quiz.done = PROFILE, "card000001", True
        return m

    store.update_member("ex1", "mia", finish)
    store.create_exchange(exchange(id="ex2", name="Book Club", organizer_uid="zoe"),
                          member("zoe"))
    store.join("ex2", member("mia", "Mia", "mia.chen@example.com"), 16)
    return store


def test_latest_card_finds_a_finished_quiz_elsewhere():
    found = reuse.latest_card(mia_with_a_card(), "mia")
    assert found.from_exchange_id == "ex1" and found.card.card_id == "card000001"
    assert reuse.latest_card(open_exchange(), "mia") is None


def test_reuse_jumps_to_the_gift_day_and_finishes_without_the_model():
    store, llm = mia_with_a_card(), FakeLLM([])
    out = reuse.reuse_card(store, "ex2", "mia", "ex1")
    assert out.question.step == 8 and out.question.kind == "date"
    body = QuizAnswerIn(step=8, answer="2026-12-01")
    done = asyncio.run(quiz.answer(store, llm, clock, "ex2", "mia", body))
    assert done.card.card_id == "card000001" and llm.calls == []
    mia = store.get_member("ex2", "mia")
    assert mia.quiz.done and mia.profile == PROFILE and str(mia.personal_date) == "2026-12-01"


def test_reuse_refuses_unknown_cards_and_closed_quizzes():
    store = mia_with_a_card()
    with pytest.raises(NotFound):
        reuse.reuse_card(store, "ex2", "mia", "ex2")
    with pytest.raises(NotFound):
        reuse.reuse_card(store, "ex2", "mia", "nope")
    store.update_member("ex1", "mia", lambda e, m: m.model_copy(update={"card_id": "missing"}))
    with pytest.raises(NotFound):
        reuse.reuse_card(store, "ex2", "mia", "ex1")
    drawn = drawn_exchange()
    drawn.update_member("ex1", "mia", lambda e, m: m.model_copy(
        update={"quiz": m.quiz.model_copy(update={"done": False})}))
    with pytest.raises(ExchangeDrawn):
        reuse.reuse_card(drawn, "ex1", "mia", "ex9")


def test_reuse_routes(app, client, llm):
    app.state.store = mia_with_a_card()
    assert client.get("/api/me/card").status_code == 401
    mia = user_headers("mia", "Mia", "mia.chen@example.com")
    card = client.get("/api/me/card", headers=mia).json()
    assert card["from_exchange_id"] == "ex1" and card["exchange_name"] == "4th Floor"
    assert client.get("/api/me/card", headers=user_headers("zoe")).json() is None
    out = client.post("/api/exchanges/ex2/quiz/reuse", json={"from_exchange_id": "ex1"},
                      headers=mia)
    assert out.status_code == 200 and out.json()["question"]["step"] == 8
    assert llm.calls == []
