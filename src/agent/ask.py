"""Questions to Lofi about the mystery recipient (H3): at most 5 per giver, answered only
from the giver-safe notes written at quiz end. The model never sees a name or raw answer,
and every reply is checked for names before it's shown (H2)."""
from __future__ import annotations

import logging
import re

from starlette.concurrency import run_in_threadpool

from ..errors import CorgiftError, LimitReached, LofiUnavailable
from ..i18n import CJK, EN, ZH, ZH_STYLE, Lang, cjk_runs, has_cjk, remember, words
from ..limits import QUESTIONS_PER_GIVER, RETIRED_MESSAGE, lofi_retired
from ..models import MemberDoc, Profile
from ..schemas import QuestionOut
from . import llm as lofi_llm
from .gifts import load_giver
from .guard import Busy
from .safety import identity_words, scrub, scrub_answer, unsafe

ASK_TIMEOUT_S = 30   # the gateway may hold a call up to about 30 s (docs/aisum-api.md)
QUESTIONS_BUSY = Busy()
_PRICEY = re.compile(r"[$\d]")
_WORDS = re.compile(r"[^\W\d_]+")
_COMMON = {"about", "and", "any", "anything", "are", "buy", "can", "could", "did", "does",
           "for", "from", "get", "gift", "good", "have", "her", "him", "his", "how",
           "into", "kind", "like", "more", "much", "nice", "one", "really", "she", "should",
           "some", "something", "stuff", "that", "the", "their", "them", "they", "thing",
           "think", "this", "use", "want", "was", "what", "which", "who", "why", "will",
           "with", "would", "you", "your"}
# Two-character pieces of a Chinese question that say nothing about the person.
_COMMON_ZH = {"什么", "喜欢", "礼物", "东西", "可以", "应该", "怎么", "有没", "没有", "是不",
              "不是", "会不", "不会", "一个", "这个", "那个", "他们", "她们", "我们", "你们",
              "适合", "觉得", "买什", "送什", "推荐", "合适", "会喜", "欢什", "么样", "哪些"}
log = logging.getLogger("corgift.lofi")

_ASK_RULES = (
    "You are Lofi, a chill, playful corgi. A friend is buying a gift for a mystery person and "
    "asks you about them. Answer in 1 or 2 short sentences (at most 40 words) using only the "
    "notes. If the notes don't say, say you're not sure and suggest what fits their vibe. "
    "Never say or guess who they are, never confirm or deny a guess about who they are or "
    "about their health, and never add details that aren't in the notes. Never name "
    "products, brands, stores or prices. ")
_ASK_REPLY = lofi_llm.DATA_RULE + '\nReply with JSON only: {"answer": "..."}'
ASK_SYSTEM = _ASK_RULES + "English only. " + _ASK_REPLY
ASK_SYSTEM_ZH = _ASK_RULES + f"Answer in {ZH_STYLE}. " + _ASK_REPLY


class QuestionBusy(CorgiftError):
    status, code = 409, "QUESTION_IN_PROGRESS"


def _reserve(m: MemberDoc, lang: Lang | None = None) -> MemberDoc:
    if m.questions_used >= QUESTIONS_PER_GIVER:
        raise LimitReached("You've asked Lofi 5 questions. Trust your gut!")
    m.questions_used += 1
    if lang is not None:
        remember(m, lang)   # the name-reveal email follows the giver's last use
    return m


def _refund(m: MemberDoc) -> MemberDoc:
    m.questions_used = max(0, m.questions_used - 1)
    return m


def _keywords(text: str) -> set[str]:
    """Words worth matching. Chinese has no spaces, so it counts in two-character pieces."""
    found = {word.removesuffix("s") for word in _WORDS.findall(CJK.sub(" ", text).casefold())
             if len(word) >= 3 and word not in _COMMON}
    found.update(run[i:i + 2] for run in cjk_runs(text) for i in range(len(run) - 1))
    return found - _COMMON_ZH


# When the model didn't answer, Lofi says why first (the question didn't count), then shares
# a clue if one fits, or what to do next.
NO_MODEL_LINES = {
    lofi_llm.OUT_FOR_TODAY: ("Lofi's out of thinking for today, so this question didn't count.",
                             "Ask again tomorrow!"),
    lofi_llm.FAILED: ("Lofi couldn't think that one through, so this question didn't count.",
                      "Try asking again."),
}
NO_MODEL_LINES_ZH = {
    lofi_llm.OUT_FOR_TODAY: ("Lofi 今天的脑力用完啦，这个问题不算次数。", "明天再来问吧！"),
    lofi_llm.FAILED: ("Lofi 没想明白这个问题，这次不算次数。", "再问一次试试？"),
}
BLOCKED_ANSWER = "Lofi can share gift clues. Try asking about their hobbies or style."
BLOCKED_ANSWER_ZH = "Lofi 只能分享送礼线索哦。试试问问 ta 的爱好或风格？"


def template_answer(prof: Profile, question: str, identity: list[str], why: str,
                    lang: Lang = EN) -> str:
    """Share a relevant safe clue, or say the saved profile doesn't answer the question.
    `why` is why the model didn't answer (lofi_llm.SAVING, OUT_FOR_TODAY or FAILED).
    In Chinese the clues also come from the Chinese notes, when the profile has them."""
    keywords = _keywords(question)
    notes = (*prof.hints, *prof.traits, prof.summary)
    if lang == ZH:
        notes = (*prof.hints_zh, *([prof.summary_zh] if prof.summary_zh else []), *notes)
    clues = [note for note in notes if clean_answer({"answer": note}, identity)]
    best = max(clues, key=lambda note: len(keywords & _keywords(note)), default="")
    clue = best.rstrip(".!?。！？") if best and keywords & _keywords(best) else ""
    if lang == ZH:
        if why in NO_MODEL_LINES_ZH:
            status, next_step = NO_MODEL_LINES_ZH[why]
            return status + (f"不过有条线索：{clue}。" if clue else next_step)
        if clue:
            return f"Lofi 有条线索：{clue}。"
        return "这个 Lofi 暂时还没有线索。试试问问 ta 送礼人格里的爱好或风格？"
    if why in NO_MODEL_LINES:
        status, next_step = NO_MODEL_LINES[why]
        return f"{status} " + (f"One clue it has: {clue}." if clue else next_step)
    if clue:
        return f"One clue Lofi has: {clue}."
    return "Lofi doesn't have a clue about that yet. Try a hobby or style from their card."


def ask_user(prof: Profile, question: str, identity: list[str]) -> str:
    notes = {"summary": scrub(prof.summary, identity),
             "hints": scrub_answer(prof.hints, identity),
             "interests": scrub_answer(prof.traits, identity),
             "avoid": scrub_answer(prof.avoid, identity)}
    return "\n".join([lofi_llm.wrap_data("notes", notes),
                      lofi_llm.wrap_data("giver_question", question)])


def clean_answer(data, identity: list[str], lang: Lang = EN) -> str | None:
    """A model answer that passes the checks, or None. For a giver using Chinese, the answer
    must be in Chinese."""
    text = data.get("answer") if isinstance(data, dict) else None
    if not isinstance(text, str):
        return None
    text = " ".join(text.split())
    if not text or len(text) > 300 or words(text) > 40:
        return None
    if lang == ZH and not has_cjk(text):
        return None
    if _PRICEY.search(text) or unsafe(text, identity):
        return None
    return text


async def ask_lofi(store, llm, clock, exchange_id: str, uid: str, question: str,
                   lang: Lang = EN) -> QuestionOut:
    if lofi_retired(clock):   # AISUM's keys have ended: no model call, no question counted
        raise LofiUnavailable(RETIRED_MESSAGE)
    _, _, recipient = await run_in_threadpool(load_giver, store, exchange_id, uid)
    key = (exchange_id, uid)
    if not QUESTIONS_BUSY.try_start(key):
        raise QuestionBusy("Lofi is still thinking about your last question.")
    try:
        everyone = await run_in_threadpool(store.list_members, exchange_id)
        identity = sorted({word for m in everyone for word in identity_words(m.first_name, m.email)})
        giver = await run_in_threadpool(store.update_member, exchange_id, uid,
                                        lambda e, m: _reserve(m, lang))   # count first
        data, why = None, None
        blocked = unsafe(question, identity)
        if not blocked:
            data, why = await lofi_llm.ask_json_why(
                llm, store, clock, uid, ASK_SYSTEM_ZH if lang == ZH else ASK_SYSTEM,
                ask_user(recipient.profile, question, identity),
                timeout_s=ASK_TIMEOUT_S, purpose="ask_lofi")
        answer = clean_answer(data, identity, lang)
        if answer is None:   # a fixed answer doesn't use up a question
            giver = await run_in_threadpool(store.update_member, exchange_id, uid,
                                            lambda e, m: _refund(m))
            if blocked:
                log.info("lofi ask_lofi: question blocked by privacy checks")
                answer = BLOCKED_ANSWER_ZH if lang == ZH else BLOCKED_ANSWER
            else:
                if data is not None:
                    log.info("lofi ask_lofi: model answer did not pass validation")
                answer = template_answer(recipient.profile, question, identity,
                                         why or lofi_llm.FAILED, lang)
        return QuestionOut(answer=answer,
                           remaining=max(0, QUESTIONS_PER_GIVER - giver.questions_used))
    finally:
        QUESTIONS_BUSY.done(key)
