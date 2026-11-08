import asyncio

import pytest

from src.agent import ask
from src.errors import LimitReached
from src.limits import LLM_CALLS_PER_DAY, ROUND_CALLS_PER_DAY, charge_llm
from tests.fakes import FakeLLM, reply, user_headers
from tests.lofi_support import PROFILE, clock, drawn_exchange


def asked(store, llm, text="Would they like something for their desk?", uid="org"):
    return asyncio.run(ask.ask_lofi(store, llm, clock, "ex1", uid, text))


def test_answers_come_from_the_notes_and_count_down():
    store = drawn_exchange()
    llm = FakeLLM([reply({"answer": "Yes! A cozy desk setup fits their café vibe."})])
    out = asked(store, llm)
    assert out.answer == "Yes! A cozy desk setup fits their café vibe." and out.remaining == 4
    user = llm.calls[0]["messages"][1]["content"]
    assert '<data name="notes">' in user and '<data name="giver_question">' in user
    assert "Mia" not in user and "mia.chen" not in user and PROFILE.personal_line not in user


@pytest.mark.parametrize("bad", [reply({"answer": "Yes, it's Mia!"}),
                                 reply({"answer": "Not Ben, that's for sure."}),
                                 reply({"answer": "Spend about $40."}), reply("not json")])
def test_answers_that_name_anyone_or_talk_prices_become_the_fixed_answer(bad):
    out = asked(drawn_exchange(), FakeLLM([bad]))
    assert out.answer == ("Lofi couldn't think that one through, so this question didn't count. "
                          "One clue it has: Into cozy desk setups.") and out.remaining == 5


def test_five_questions_is_the_limit():
    store = drawn_exchange()
    for _ in range(5):
        asked(store, FakeLLM([reply({"answer": "They love cozy things."})]))
    with pytest.raises(LimitReached):
        asked(store, FakeLLM([]))


def test_low_budget_answers_from_the_notes_without_the_model():
    store, llm = drawn_exchange(), FakeLLM([])
    store.set_runtime({"budget_low": True})
    desk = asked(store, llm)
    headphones = asked(store, llm, text="Do they use headphones?")
    unknown = asked(store, llm, text="Do they collect stamps?")
    assert desk.answer == "One clue Lofi has: Into cozy desk setups."
    assert headphones.answer == "One clue Lofi has: Always has headphones on."
    assert "doesn't have a clue" in unknown.answer
    assert desk.remaining == headphones.remaining == unknown.remaining == 5
    assert llm.calls == []


def test_identity_guess_skips_the_model_and_does_not_use_a_question():
    llm = FakeLLM([])
    store = drawn_exchange(profile=PROFILE.model_copy(update={"summary": "Ask Ben at ben@example.com."}))
    out = asked(store, llm, text="Is it Mia?")
    assert "Ben" not in out.answer and "@" not in out.answer
    assert out.remaining == 5 and llm.calls == []


def test_questions_route(app, client, llm):
    app.state.store = drawn_exchange()
    llm.replies = [reply({"answer": "They'd love a cozy desk upgrade."})]
    assert client.post("/api/exchanges/ex1/questions", json={"question": "Desk stuff?"}).status_code == 401
    res = client.post("/api/exchanges/ex1/questions", json={"question": "Desk stuff?"},
                      headers=user_headers("org"))
    assert res.status_code == 200 and res.json() == {
        "answer": "They'd love a cozy desk upgrade.", "remaining": 4}


def test_a_clue_is_shared_only_when_a_real_word_of_the_question_matches():
    """Filler words like "who", "good" or "for" never make a note look relevant."""
    store, llm = drawn_exchange(), FakeLLM([])
    store.set_runtime({"budget_low": True})
    vague = asked(store, llm, text="Who would they share a good gift with?")
    assert "doesn't have a clue" in vague.answer
    assert asked(store, llm, text="Are they into slow mornings?").answer.startswith("One clue Lofi has:")


def test_out_of_model_calls_today_says_so_and_does_not_use_a_question():
    """After a day of More ideas, Lofi says it's out of thinking instead of "no clue"."""
    store, llm = drawn_exchange(), FakeLLM([])
    for _ in range(LLM_CALLS_PER_DAY):
        charge_llm(store, "org", clock)
    vague = asked(store, llm, text="What would you suggest?")
    desk = asked(store, llm)
    assert vague.answer == ("Lofi's out of thinking for today, so this question didn't count. "
                            "Ask again tomorrow!")
    assert desk.answer == ("Lofi's out of thinking for today, so this question didn't count. "
                           "One clue it has: Into cozy desk setups.")
    assert vague.remaining == desk.remaining == 5 and llm.calls == []


def test_a_failed_model_call_asks_to_try_again():
    out = asked(drawn_exchange(), FakeLLM([reply("not json")]), text="What would you suggest?")
    assert out.answer == ("Lofi couldn't think that one through, so this question didn't count. "
                          "Try asking again.") and out.remaining == 5


def test_questions_still_get_lofi_after_gift_rounds_used_their_share():
    """Gift rounds stop using the model at 20 calls a day; questions can use the last 5."""
    store = drawn_exchange()
    for _ in range(ROUND_CALLS_PER_DAY):
        charge_llm(store, "org", clock, ROUND_CALLS_PER_DAY)
    out = asked(store, FakeLLM([reply({"answer": "They'd love a cozy desk upgrade."})]))
    assert out.answer == "They'd love a cozy desk upgrade." and out.remaining == 4
