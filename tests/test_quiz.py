import asyncio

import pytest

from src.agent import quiz
from src.agent.quiz_steps import FALLBACK_FOLLOW_UP
from src.errors import ExchangeDrawn, Invalid, NotMember
from src.schemas import QuizAnswerIn
from tests.fakes import FakeLLM, reply
from tests.lofi_support import clock, drawn_exchange, open_exchange

CARD = {"type": "iced_coffee_era", "personal_line": "Powered by oat lattes and big plans.",
        "summary": "A cozy café regular who loves slow mornings and playlists.",
        "hints": ["Loves café mornings", "Always has headphones on", "Into cozy desk setups"],
        "traits": ["matcha", "lofi music"], "avoid": ["edible gifts"]}
FULL = [(1, ["INFP", "Leo"]), (2, "Woman"), (3, ["Chill"]), (4, "Café hopping"),
        (5, ["Coffee or matcha"]), (6, "latte art"), (7, "peanuts"), (8, "keep")]


def send(store, llm, step, answer=None, uid="mia"):
    body = QuizAnswerIn(step=step, answer=answer)
    return asyncio.run(quiz.answer(store, llm, clock, "ex1", uid, body))


def test_step_zero_reads_where_you_are_without_saving():
    store = open_exchange()
    out = send(store, FakeLLM([]), 0)
    assert out.question.step == 1 and out.card is None
    assert store.get_member("ex1", "mia").quiz.turns == []


def test_full_quiz_takes_two_model_calls_and_ends_with_a_card():
    store = open_exchange()
    llm = FakeLLM([reply({"question": "What's your go-to café order"}), reply(CARD)])
    outs = {step: send(store, llm, step, answer) for step, answer in FULL}
    assert outs[5].question.step == 6
    assert outs[5].question.text == "What's your go-to café order?"
    assert outs[7].question.kind == "date"
    assert outs[8].question is None and outs[8].card.type == "iced_coffee_era"
    mia = store.get_member("ex1", "mia")
    assert mia.quiz.done and mia.card_id == outs[8].card.card_id and mia.personal_date is None
    assert len(llm.calls) == 2


def test_every_step_can_be_skipped():
    store, llm = open_exchange(), FakeLLM([])
    for step in range(1, 9):
        out = send(store, llm, step, None)
    assert out.card.type == "golden_retriever" and llm.calls == []
    assert store.get_member("ex1", "mia").quiz.turns[5].question == FALLBACK_FOLLOW_UP


def test_resends_and_back_never_double_count_or_double_spend():
    store = open_exchange()
    llm = FakeLLM([reply({"question": "Which café is your favorite?"})])
    for step, answer in FULL[:5]:
        send(store, llm, step, answer)
    send(store, llm, 5, ["Coffee or matcha"])        # the same answer, sent again
    send(store, llm, 3, ["Stylish"])                 # Back, then a new answer
    assert send(store, llm, 4, "Shopping and selfies").question.step == 5
    send(store, llm, 5, ["Fashion"])
    mia = store.get_member("ex1", "mia")
    assert [t.step for t in mia.quiz.turns] == [1, 2, 3, 4, 5]
    assert mia.quiz.turns[2].answer == ["Stylish"] and mia.quiz.step == 6
    assert len(llm.calls) == 1


def test_answers_come_in_order():
    with pytest.raises(Invalid):
        send(open_exchange(), FakeLLM([]), 4, "Out on a hike")


def test_follow_up_that_asks_what_they_want_is_replaced():
    store = open_exchange()
    llm = FakeLLM([reply({"question": "What gift do you want this year?"})])
    for step, answer in FULL[:5]:
        out = send(store, llm, step, answer)
    assert out.question.text == FALLBACK_FOLLOW_UP


def test_follow_up_prompt_holds_no_name():
    store = open_exchange()
    llm = FakeLLM([reply({"question": "Favorite café?"})])
    for step, answer in FULL[:4]:
        send(store, llm, step, answer)
    send(store, llm, 5, ["Mia's playlists", "Coffee or matcha"])
    user = llm.calls[0]["messages"][1]["content"]
    assert "Mia" not in user and "[name]" in user


def test_follow_up_does_not_echo_raw_answers_or_repeat_a_completed_call():
    store = open_exchange()
    llm = FakeLLM([reply({"question": "Why do you make latte art for your roommates?"})])
    for step, answer in FULL[:4]:
        send(store, llm, step, answer)
    stale = store.get_member("ex1", "mia")
    out = send(store, llm, 5, ["I make latte art for your roommates"])
    assert out.question.text == FALLBACK_FOLLOW_UP
    fresh = asyncio.run(quiz._ensure_follow_up(store, llm, clock, "ex1", stale))
    assert fresh.quiz.follow_up == FALLBACK_FOLLOW_UP and len(llm.calls) == 1


def test_daily_limit_falls_back_and_the_quiz_still_finishes():
    store = open_exchange()
    for _ in range(25):
        store.bump_user_counter("mia", "llm:2026-11-08", 25)
    llm = FakeLLM([])
    for step, answer in FULL:
        out = send(store, llm, step, answer)
    assert out.card.type == "iced_coffee_era" and llm.calls == []


def test_quiz_is_closed_after_the_draw_but_a_finished_one_still_answers():
    store = drawn_exchange()
    store.update_member("ex1", "mia", lambda e, m: m.model_copy(
        update={"quiz": m.quiz.model_copy(update={"done": False})}))
    with pytest.raises(ExchangeDrawn):
        send(store, FakeLLM([]), 0)
    assert send(store, FakeLLM([]), 0, uid="ben").question is None


def test_an_organizer_who_sits_out_has_no_quiz():
    store = open_exchange()
    store.update_member("ex1", "org", lambda e, m: m.model_copy(update={"participates": False}))
    with pytest.raises(NotMember):
        send(store, FakeLLM([]), 0, uid="org")


def test_the_last_step_sets_an_earlier_personal_date():
    store, llm = open_exchange(), FakeLLM([])
    for step in range(1, 8):
        send(store, llm, step, None)
    send(store, llm, 8, "2026-12-01")
    assert str(store.get_member("ex1", "mia").personal_date) == "2026-12-01"
