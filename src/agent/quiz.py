"""The quiz flow (Q1-Q7): save each answer by step number, write one adaptive follow-up,
then finish the card. Resends and Back overwrite the same step, so nothing is counted or
paid for twice. The quiz closes at the draw."""
from __future__ import annotations

import re
from datetime import date

from starlette.concurrency import run_in_threadpool

from ..errors import ExchangeDrawn, Invalid, NotFound, NotMember
from ..models import ExchangeDoc, MemberDoc, QuizTurn
from ..schemas import QuizAnswerIn, QuizOut
from . import llm as lofi_llm
from . import profile
from .guard import Busy
from .quiz_steps import (ADAPTIVE_STEP, FALLBACK_FOLLOW_UP, KEEP, TOTAL, exchange_today,
                         normalize, question)
from .safety import copies_raw, identity_words, scrub_answer, unsafe

FOLLOW_UP_TIMEOUT_S = 10
FOLLOW_UP_BUSY = Busy()
_ASKS_WHAT_THEY_WANT = re.compile(
    r"\b(want|wants|wish|wishlist|gift|gifts|present|presents|receive|buy you|get you)\b", re.I)

FOLLOW_UP_SYSTEM = (
    "You are Lofi, a chill, playful corgi running a quick personality quiz for a gift "
    "exchange. Write ONE short follow-up question (at most 20 words) that builds on the "
    "person's earlier answers and learns more about their hobbies, tastes or favorite things. "
    "Never ask what they want, wish for or would like as a gift. Never ask for names, school, "
    "location, contact details, health, mood, religion or relationships. English only. "
    + lofi_llm.DATA_RULE + '\nReply with JSON only: {"question": "..."}')


def load_member(store, exchange_id: str, uid: str) -> tuple[ExchangeDoc, MemberDoc]:
    ex = store.get_exchange(exchange_id)
    if ex is None:
        raise NotFound("We couldn't find that exchange. Check the link?")
    member = store.get_member(exchange_id, uid)
    if member is None:
        raise NotMember("Join this exchange first.")
    if not member.participates:
        raise NotMember("You're organizing without taking part, so there's no quiz for you.")
    return ex, member


async def answer(store, llm, clock, exchange_id: str, uid: str, body: QuizAnswerIn) -> QuizOut:
    """Step 0 means "give me the current question" (or the card): it saves and spends nothing,
    so a page load or reload resumes the quiz. Steps 1-8 save that answer and return what's
    next. Store calls run in the thread pool, so the blocking Firestore client never stalls
    the event loop."""
    ex, member = await run_in_threadpool(load_member, store, exchange_id, uid)
    if member.quiz.done:
        return QuizOut(question=None, card=await run_in_threadpool(profile.card_for, store, member))
    if ex.status == "drawn":
        raise ExchangeDrawn("The draw already happened, so the quiz is closed.")
    current = min(max(member.quiz.step, 1), TOTAL)
    if body.step == 0:
        return QuizOut(question=question(current, ex, member), card=None)
    if not 1 <= body.step <= current:
        raise Invalid("Let's take the questions in order.")
    value = normalize(body.step, body.answer, ex, exchange_today(ex, clock()))
    asked = question(body.step, ex, member).text
    member = await run_in_threadpool(store.update_member, exchange_id, uid,
                                     lambda e, m: _save_turn(e, m, body.step, asked, value))
    if member.quiz.done:
        return QuizOut(question=None, card=await run_in_threadpool(profile.card_for, store, member))
    if body.step == ADAPTIVE_STEP - 1 and member.quiz.follow_up is None:
        member = await _ensure_follow_up(store, llm, clock, exchange_id, member)
    if body.step == TOTAL:
        return QuizOut(question=None, card=await profile.finalize(store, llm, clock, ex, member))
    return QuizOut(question=question(body.step + 1, ex, member), card=None)


def _save_turn(ex: ExchangeDoc, m: MemberDoc, step: int, asked: str, value) -> MemberDoc:
    if m.quiz.done:
        return m
    if ex.status == "drawn":
        raise ExchangeDrawn("The draw already happened, so the quiz is closed.")
    turns = [t for t in m.quiz.turns if t.step != step]   # one answer per step
    turns.append(QuizTurn(step=step, question=asked, answer=value))
    m.quiz.turns = sorted(turns, key=lambda t: t.step)
    m.quiz.step = min(max(m.quiz.step, step + 1), TOTAL)
    if step == TOTAL:
        m.personal_date = None if value == KEEP else date.fromisoformat(value)
    return m


async def _ensure_follow_up(store, llm, clock, exchange_id: str, member: MemberDoc) -> MemberDoc:
    key = (exchange_id, member.uid)
    if not FOLLOW_UP_BUSY.try_start(key):
        await FOLLOW_UP_BUSY.wait(key)
        return await run_in_threadpool(store.get_member, exchange_id, member.uid) or member
    try:
        fresh = await run_in_threadpool(store.get_member, exchange_id, member.uid) or member
        if fresh.quiz.follow_up is not None or fresh.quiz.done:
            return fresh
        text = await write_follow_up(store, llm, clock, fresh)
        return await run_in_threadpool(store.update_member, exchange_id, member.uid,
                                       lambda e, m: _set_follow_up(m, text))
    finally:
        FOLLOW_UP_BUSY.done(key)


def _set_follow_up(m: MemberDoc, text: str) -> MemberDoc:
    if m.quiz.follow_up is None:   # first one wins, so Back never pays for a second
        m.quiz.follow_up = text
    return m


async def write_follow_up(store, llm, clock, member: MemberDoc) -> str:
    """Lofi's adaptive question (Q4), built on steps 3-5. The fixed question when unusable."""
    identity = identity_words(member.first_name, member.email)
    earlier = [{"question": t.question, "answer": scrub_answer(t.answer, identity)}
               for t in member.quiz.turns if t.step in (3, 4, 5) and t.answer is not None]
    if not earlier:
        return FALLBACK_FOLLOW_UP
    data = await lofi_llm.ask_json(llm, store, clock, member.uid, FOLLOW_UP_SYSTEM,
                                   lofi_llm.wrap_data("earlier_answers", earlier),
                                   timeout_s=FOLLOW_UP_TIMEOUT_S, purpose="quiz_follow_up")
    text = data.get("question") if data else None
    if not isinstance(text, str):
        return FALLBACK_FOLLOW_UP
    text = " ".join(text.split())
    raw = profile.raw_texts(profile.answers(member))
    if (not 8 <= len(text) <= 160 or len(text.split()) > 20
            or _ASKS_WHAT_THEY_WANT.search(text) or unsafe(text, identity) or copies_raw(text, raw)):
        return FALLBACK_FOLLOW_UP
    return text if text.endswith("?") else text + "?"
