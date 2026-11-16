"""The quiz flow (Q1-Q7): save each answer by step number, write one adaptive follow-up,
then finish the card. Resends and Back overwrite the same step, so nothing is counted or
paid for twice. The quiz closes at the draw."""
from __future__ import annotations

import re
from datetime import date

from starlette.concurrency import run_in_threadpool

from ..errors import ExchangeDrawn, Invalid, NotFound, NotMember
from ..i18n import EN, ZH, ZH_STYLE, Lang, has_cjk, remember, words
from ..models import ExchangeDoc, MemberDoc, QuizTurn
from ..schemas import QuizAnswerIn, QuizOut
from . import llm as lofi_llm
from . import profile, questionnaire
from .guard import Busy
from .quiz_steps import (ADAPTIVE_STEP, FALLBACK_FOLLOW_UP, GIFT_DAY_STEP, KEEP, TOTAL,
                         exchange_today, normalize, question)
from .safety import copies_raw, identity_words, scrub_answer, unsafe

FOLLOW_UP_TIMEOUT_S = 10
FOLLOW_UP_BUSY = Busy()
_ASKS_WHAT_THEY_WANT = re.compile(
    r"\b(want|wants|wish|wishlist|gift|gifts|present|presents|receive|buy you|get you)\b"
    r"|想要|礼物|心愿|愿望|收到|送你|买给你", re.I)

_FOLLOW_UP_RULES = (
    "You are Lofi, a chill, playful corgi running a quick personality quiz for a gift "
    "exchange. Write ONE short follow-up question (at most 20 words) that builds on the "
    "person's earlier answers and learns more about their hobbies, tastes or favorite things. "
    "Never ask what they want, wish for or would like as a gift. Never ask for names, school, "
    "location, contact details, health, mood, religion or relationships. ")
_FOLLOW_UP_REPLY = lofi_llm.DATA_RULE + '\nReply with JSON only: {"question": "..."}'
FOLLOW_UP_SYSTEM = _FOLLOW_UP_RULES + "English only. " + _FOLLOW_UP_REPLY
FOLLOW_UP_SYSTEM_ZH = _FOLLOW_UP_RULES + f"Write it in {ZH_STYLE}. " + _FOLLOW_UP_REPLY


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


async def answer(store, llm, clock, exchange_id: str, uid: str, body: QuizAnswerIn,
                 lang: Lang = EN) -> QuizOut:
    """Step 0 resumes without a model call; a fresh opted-in quiz records its version.
    A page load or reload resumes the saved quiz. Answer steps save that answer and return what's
    next. Store calls run in the thread pool, so the blocking Firestore client never stalls
    the event loop. Questions come in `lang`; each answer also records it on the member."""
    ex, member = await run_in_threadpool(load_member, store, exchange_id, uid)
    if member.quiz.done:
        return QuizOut(question=None, card=await run_in_threadpool(profile.card_for, store, member))
    if ex.status == "drawn":
        raise ExchangeDrawn("The draw already happened, so the quiz is closed.")
    if body.version == 2 and body.step == 0 and not member.quiz.turns and member.quiz.step <= 1:
        member = await run_in_threadpool(store.update_member, exchange_id, uid, _start_revised)
    total = questionnaire.last_step(ex) if member.quiz.version == 2 else TOTAL
    adaptive = questionnaire.ADAPTIVE_STEP if member.quiz.version == 2 else ADAPTIVE_STEP
    current = min(max(member.quiz.step, 1), total)
    if body.step == 0:
        return QuizOut(question=question(current, ex, member, lang), card=None)
    if body.version != member.quiz.version:
        raise Invalid("The questionnaire changed. Reload to continue your saved questions.")
    if not 1 <= body.step <= current:
        raise Invalid("Let's take the questions in order.")
    clean = questionnaire.normalize if member.quiz.version == 2 else normalize
    value = clean(body.step, body.answer, ex, exchange_today(ex, clock()))
    asked = question(body.step, ex, member).text   # the English wording, whatever was shown
    member = await run_in_threadpool(
        store.update_member, exchange_id, uid,
        lambda e, m: _save_turn(e, m, body.step, asked, value, body.version, lang))
    if member.quiz.done:
        return QuizOut(question=None, card=await run_in_threadpool(profile.card_for, store, member))
    if body.step == adaptive - 1 and member.quiz.follow_up is None:
        member = await _ensure_follow_up(store, llm, clock, exchange_id, member, lang)
    if body.step == total:
        return QuizOut(question=None,
                       card=await profile.finalize(store, llm, clock, ex, member, lang))
    return QuizOut(question=question(body.step + 1, ex, member, lang), card=None)


def _start_revised(e, m):
    if e.status == "drawn":
        raise ExchangeDrawn("The draw already happened, so the quiz is closed.")
    if not m.quiz.done and not m.quiz.turns and m.quiz.step <= 1:
        m.quiz.version = 2
    return m


def _save_turn(ex: ExchangeDoc, m: MemberDoc, step: int, asked: str, value, version=None,
               lang: Lang | None = None) -> MemberDoc:
    if m.quiz.done:
        return m
    if ex.status == "drawn":
        raise ExchangeDrawn("The draw already happened, so the quiz is closed.")
    if version is not None and version != m.quiz.version:
        raise Invalid("The questionnaire changed. Reload to continue your saved questions.")
    if lang is not None:
        remember(m, lang)   # emails follow the language they last used
    turns = [t for t in m.quiz.turns if t.step != step]   # one answer per step
    turns.append(QuizTurn(step=step, question=asked, answer=value))
    m.quiz.turns = sorted(turns, key=lambda t: t.step)
    total = questionnaire.last_step(ex) if m.quiz.version == 2 else TOTAL
    m.quiz.step = min(max(m.quiz.step, step + 1), total)
    if step == (questionnaire.GIFT_DAY_STEP if m.quiz.version == 2 else GIFT_DAY_STEP):
        m.personal_date = None if value == KEEP else date.fromisoformat(value)
    return m


async def _ensure_follow_up(store, llm, clock, exchange_id: str, member: MemberDoc,
                           lang: Lang = EN) -> MemberDoc:
    key = (exchange_id, member.uid)
    if not FOLLOW_UP_BUSY.try_start(key):
        await FOLLOW_UP_BUSY.wait(key)
        return await run_in_threadpool(store.get_member, exchange_id, member.uid) or member
    try:
        fresh = await run_in_threadpool(store.get_member, exchange_id, member.uid) or member
        if fresh.quiz.follow_up is not None or fresh.quiz.done:
            return fresh
        text = await write_follow_up(store, llm, clock, fresh, lang)
        return await run_in_threadpool(store.update_member, exchange_id, member.uid,
                                       lambda e, m: _set_follow_up(m, text))
    finally:
        FOLLOW_UP_BUSY.done(key)


def _set_follow_up(m: MemberDoc, text: str) -> MemberDoc:
    if m.quiz.follow_up is None:   # first one wins, so Back never pays for a second
        m.quiz.follow_up = text
    return m


async def write_follow_up(store, llm, clock, member: MemberDoc, lang: Lang = EN) -> str:
    """One follow-up from the saved questionnaire, in `lang`, or a fixed question when unusable.
    The fixed one is returned (and stored) in English; question() shows it in the reader's
    language."""
    identity = identity_words(member.first_name, member.email)
    fallback = questionnaire.PROMPTS[13] if member.quiz.version == 2 else FALLBACK_FOLLOW_UP
    source = questionnaire.model_items(member) if member.quiz.version == 2 else [
        {"question": t.question, "answer": t.answer} for t in member.quiz.turns
        if t.step in (3, 4, 5) and t.answer is not None]
    earlier = [{**item, "answer": scrub_answer(item["answer"], identity)} for item in source]
    if not earlier:
        return fallback
    system = FOLLOW_UP_SYSTEM_ZH if lang == ZH else FOLLOW_UP_SYSTEM
    if member.quiz.version == 2:
        system += (
            " Build on a concrete detail or unresolved preference. Do not infer hidden "
            "psychology. Interpret each scale using its endpoints, not a total score.")
    data = await lofi_llm.ask_json(llm, store, clock, member.uid, system,
                                   lofi_llm.wrap_data("earlier_answers", earlier),
                                   timeout_s=FOLLOW_UP_TIMEOUT_S, purpose="quiz_follow_up")
    text = data.get("question") if data else None
    if not isinstance(text, str):
        return fallback
    text = " ".join(text.split())
    raw = (questionnaire.raw_texts(profile.answers(member)) if member.quiz.version == 2
           else profile.raw_texts(profile.answers(member)))
    chinese = has_cjk(text)
    if (not (5 if chinese else 8) <= len(text) <= 160 or words(text) > 20
            or (lang == ZH and not chinese)
            or _ASKS_WHAT_THEY_WANT.search(text) or unsafe(text, identity) or copies_raw(text, raw)):
        return fallback
    if text.endswith(("?", "？")):
        return text
    return text + ("？" if chinese else "?")
