import asyncio
from datetime import datetime, timedelta, timezone

import pytest

from src.agent import ask, gifts, quiz, search
from src.agent import llm as lofi_llm
from src.agent.quiz_steps import FALLBACK_FOLLOW_UP
from src.errors import LofiUnavailable
from src.limits import RETIRED_MESSAGE, lofi_retired
from src.mcp_client import McpError
from src.schemas import QuizAnswerIn
from src.store.memory import MemoryStore
from tests.fakes import FakeLLM, FakeMCP, product, reply, user_headers
from tests.lofi_support import drawn_exchange, open_exchange

KEYS_END_UTC = datetime(2026, 12, 3, 21, 0, tzinfo=timezone.utc)   # Dec 3, 1:00 PM PT


def after():
    return KEYS_END_UTC


def test_lofi_retires_exactly_when_the_keys_end():
    assert lofi_retired(after)
    assert not lofi_retired(lambda: datetime(2026, 12, 3, 20, 59, tzinfo=timezone.utc))


def test_no_model_call_and_nothing_counted_after_the_keys_end():
    store, llm = MemoryStore(), FakeLLM([reply({"ok": True})])
    out = asyncio.run(lofi_llm.ask_json(llm, store, after, "amy", "system", "user",
                                        timeout_s=5, purpose="test"))
    assert out is None and llm.calls == []
    assert store.bump_user_counter("amy", "llm:2026-12-03", 99) == 1   # only this bump


def test_the_quiz_goes_on_with_the_fixed_questions_and_card():
    store, llm = open_exchange(), FakeLLM([reply({"question": "Unused?"})])
    for step in range(1, 9):
        answer = ["New gadgets"] if step == 5 else None
        out = asyncio.run(quiz.answer(store, llm, after, "ex1", "mia",
                                      QuizAnswerIn(step=step, answer=answer)))
    assert out.card.type == "gadget_goblin" and llm.calls == []
    assert store.get_member("ex1", "mia").quiz.turns[5].question == FALLBACK_FOLLOW_UP


def test_rounds_are_refused_before_any_search():
    store, llm, mcp = drawn_exchange(amount=60), FakeLLM([]), FakeMCP([product("k1", "Mug", 55)])
    with pytest.raises(LofiUnavailable) as err:
        gifts.start_round(store, llm, mcp, after, "ex1", "org")
    assert err.value.message == RETIRED_MESSAGE and mcp.calls == []


def test_questions_are_refused_and_not_counted():
    store, llm = drawn_exchange(), FakeLLM([reply({"answer": "Cozy things."})])
    with pytest.raises(LofiUnavailable):
        asyncio.run(ask.ask_lofi(store, llm, after, "ex1", "org", "Desk stuff?"))
    assert llm.calls == [] and store.get_member("ex1", "org").questions_used == 0


def test_search_does_not_retry_after_the_keys_end():
    now = KEYS_END_UTC - timedelta(seconds=1)
    mcp = FakeMCP([], fail_with=McpError("busy", code="RATE_LIMITED", retry_after_s=1))

    async def wait(seconds):
        nonlocal now
        now += timedelta(seconds=seconds)

    items = asyncio.run(search.search_once(mcp, "mug", search.Window(5100, 6000),
                                           ("kitchen",), wait, clock=lambda: now))
    assert items is None and len(mcp.calls) == 1


def test_the_round_route_answers_lofi_unavailable(app, client):
    app.state.store = drawn_exchange(amount=60)
    app.state.clock = after
    res = client.post("/api/exchanges/ex1/rounds", json={}, headers=user_headers("org"))
    assert res.status_code == 503
    assert res.json()["error"] == {"code": "LOFI_UNAVAILABLE", "message": RETIRED_MESSAGE}
