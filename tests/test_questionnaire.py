"""The agreed questionnaire, real persistence flow, legacy resume and safe fallbacks."""

import asyncio
import re
from pathlib import Path

import pytest
from pydantic import ValidationError

from src.agent import profile, questionnaire as q, quiz
from src.agent.safety import avoid_terms, hits_avoid
from src.errors import Invalid
from src.models import QuizState
from src.schemas import QuizAnswerIn
from tests.fakes import FakeLLM, reply
from tests.lofi_support import clock, exchange, member, open_exchange
from tests.test_profile import GOOD


def send(store, llm, step, answer=None, version=2):
    return asyncio.run(
        quiz.answer(
            store,
            llm,
            clock,
            "ex1",
            "mia",
            QuizAnswerIn(step=step, answer=answer, version=version),
        )
    )


def start(store, llm):
    return send(store, llm, 0)


FULL = {
    1: ["Music", "Sports & outdoors", "basketball"],
    2: 9,
    3: 2,
    4: 8,
    5: "A mug with a comfortable curved handle",
    6: 3,
    7: "depends",
    8: 2,
    9: "Listening to a whole album while making a simple lunch",
    10: 2,
    11: 9,
    12: "Learning to make little paper sculptures",
    13: "I prefer small portable things",
    14: ["Scented things", "Clothing or size-dependent items"],
    15: None,
}


def test_copy_matches_document_and_all_ten_levels_are_available():
    doc = (
        Path(__file__).resolve().parents[1] / "docs/QUIZ-QUESTIONNAIRE.md"
    ).read_text()
    m = member("mia", quiz=QuizState(version=2))
    assert len(q.SCALES) == 8
    for step in range(1, 16):
        question = q.question(step, exchange(), m)
        assert question.total == 15 and question.version == 2 and question.optional
        text = re.sub(r"\s+", " ", doc)
        if step != 15:
            assert question.text in text
        else:
            assert "Sat, Dec 12" in question.text
        if step in q.SCALES:
            assert (
                question.kind == "scale" and question.low_label and question.high_label
            )


@pytest.mark.parametrize("value", [0, 11, -1, 2.5, "7", True, [], ""])
def test_rating_validation_rejects_coercion_and_out_of_range(value):
    with pytest.raises(Invalid):
        q.normalize(2, value, exchange(), clock().date())


@pytest.mark.parametrize("value", [True, 2.5])
def test_api_schema_does_not_coerce_noninteger_scores(value):
    with pytest.raises(ValidationError):
        QuizAnswerIn(step=2, version=2, answer=value)


def test_interests_and_exclusion_constraints():
    ex, day = exchange(), clock().date()
    assert q.normalize(1, ["Music", "Games", "matcha"], ex, day) == [
        "Music",
        "Games",
        "matcha",
    ]
    for step, value in [
        (1, ["Music", "Games", "Making things"]),
        (14, ["No restrictions", "Scented things"]),
        (14, ["No restrictions", "wool"]),
        (1, ["Something else"]),
    ]:
        with pytest.raises(Invalid):
            q.normalize(step, value, ex, day)
    assert q.normalize(14, ["No restrictions"], ex, day) == ["No restrictions"]


def test_full_flow_preserves_integer_scores_free_responses_and_two_calls():
    store = open_exchange()
    llm = FakeLLM(
        [reply({"question": "Which materials do you enjoy using?"}), reply(GOOD)]
    )
    assert start(store, llm).question.total == 15
    for step, value in FULL.items():
        out = send(store, llm, step, value)
        if step == 12:
            assert (
                out.question.step == 13
                and out.question.text == "Which materials do you enjoy using?"
            )
    assert out.card and len(llm.calls) == 2
    saved = store.get_member("ex1", "mia")
    assert saved.quiz.done and saved.quiz.step == 15 and saved.quiz.version == 2
    assert type(saved.quiz.turns[1].answer) is int
    assert saved.quiz.turns[6].answer == "depends"
    assert {"scented things", "clothing"} <= set(saved.profile.avoid)
    user_prompt = llm.calls[0]["messages"][1]["content"]
    assert all(FULL[s] in user_prompt for s in (5, 9, 12))
    assert (
        "Familiar favorites" in user_prompt and "Things I've never seen" in user_prompt
    )
    assert "independent preference scales" in llm.calls[1]["messages"][0]["content"]
    assert "clothing" in avoid_terms(saved.profile.avoid)
    assert hits_avoid("Soft cotton hoodie", avoid_terms(saved.profile.avoid))


def test_skip_depends_and_unanswered_are_distinct_and_reload_is_free():
    store, llm = open_exchange(), FakeLLM([])
    start(store, llm)
    send(store, llm, 1)
    send(store, llm, 2, "depends")
    send(store, llm, 3, 1)
    out = start(store, llm)
    assert out.question.step == 4 and llm.calls == []
    turns = store.get_member("ex1", "mia").quiz.turns
    assert [t.answer for t in turns] == [None, "depends", 1]


def test_all_skipped_finishes_without_gateway_and_repeats_same_card():
    store, llm = open_exchange(), FakeLLM([])
    start(store, llm)
    for step in range(1, 16):
        out = send(store, llm, step)
    assert out.card and llm.calls == []
    assert start(store, llm).card.card_id == out.card.card_id


def test_started_legacy_quiz_is_not_reinterpreted():
    store, llm = open_exchange(), FakeLLM([])
    send(store, llm, 1, ["INFP", "Leo"], version=1)
    out = start(store, llm)
    assert (
        out.question.version == 1 and out.question.total == 8 and out.question.step == 2
    )
    with pytest.raises(Invalid):
        send(store, llm, 2, 7)
    assert send(store, llm, 2, "Woman", version=1).question.step == 3


def test_low_budget_keeps_explicit_exclusions_and_no_interest_only_persona():
    store, llm = open_exchange(), FakeLLM([])
    store.set_runtime({"budget_low": True})
    start(store, llm)
    for step in range(1, 16):
        out = send(store, llm, step, FULL.get(step))
    p = store.get_member("ex1", "mia").profile
    assert out.card.type in {
        "golden_retriever",
        "black_cat",
        "certified_chill",
        "main_character",
    }
    assert "scented things" in p.avoid and "clothing" in p.avoid and llm.calls == []
    assert "games" not in p.traits


def test_version_is_checked_inside_the_store_update():
    m = member("mia", quiz=QuizState(version=2))
    with pytest.raises(Invalid):
        quiz._save_turn(exchange(), m, 1, "old question", ["INFP"], version=1)


def test_profile_does_not_echo_three_free_responses_or_expose_identity():
    store = open_exchange()
    llm = FakeLLM(
        [
            reply({"question": "What materials appeal to you?"}),
            reply(
                {
                    **GOOD,
                    "summary": "A mug with a comfortable curved handle is their favorite.",
                }
            ),
        ]
    )
    start(store, llm)
    for step, value in FULL.items():
        send(store, llm, step, value)
    assert "curved handle" not in store.get_member("ex1", "mia").profile.summary
    assert not profile.raw_texts(q.safety_answers({}))


def test_http_contract_accepts_integers_and_rejects_invalid_scores():
    from fastapi.testclient import TestClient
    from tests.fakes import FakeMCP
    from tests.lofi_support import make_app

    store, llm = open_exchange(), FakeLLM([])
    with TestClient(make_app(store, llm, FakeMCP([]))) as client:
        headers = {"X-Test-User": "mia|Mia Chen|mia.chen@example.com"}
        path = "/api/exchanges/ex1/quiz"

        def post(step, value=None):
            return client.post(
                path,
                headers=headers,
                json={"step": step, "answer": value, "version": 2},
            )

        assert post(0).json()["question"]["version"] == 2
        assert post(1, ["Music"]).json()["question"]["kind"] == "scale"
        for invalid in (0, 11, True, 3.5, "7"):
            assert post(2, invalid).status_code == 422
        assert post(2, 7).status_code == 200
        assert type(store.get_member("ex1", "mia").quiz.turns[1].answer) is int
        saved = store.get_member("ex1", "mia").quiz
        assert (
            QuizState.model_validate_json(saved.model_dump_json()).turns[1].answer == 7
        )


def test_repeated_follow_up_trigger_does_not_spend_twice():
    store = open_exchange()
    llm = FakeLLM(
        [reply({"question": "Which details make an object comfortable to use?"})]
    )
    start(store, llm)
    for step in range(1, 13):
        send(store, llm, step, FULL[step])
    first = store.get_member("ex1", "mia").quiz.follow_up
    send(store, llm, 12, FULL[12])
    assert len(llm.calls) == 1
    assert store.get_member("ex1", "mia").quiz.follow_up == first


def test_new_questionnaire_reused_card_still_jumps_to_its_date_step():
    from src.agent.reuse import reuse_card
    from src.models import CardDoc
    from tests.lofi_support import PROFILE

    store = open_exchange()
    source = exchange(id="source", organizer_uid="mia")
    owner = member(
        "mia", profile=PROFILE, card_id="abcdefghjk", quiz=QuizState(done=True, step=8)
    )
    store.create_exchange(source, owner)
    store.save_card(
        CardDoc(
            card_id="abcdefghjk",
            type=PROFILE.type,
            personal_line=PROFILE.personal_line,
            created_at=clock(),
        )
    )
    start(store, FakeLLM([]))
    out = reuse_card(store, "ex1", "mia", "source")
    assert (
        out.question.step == 15
        and out.question.kind == "date"
        and out.question.version == 2
    )
    assert send(store, FakeLLM([]), 15).card.card_id == "abcdefghjk"
