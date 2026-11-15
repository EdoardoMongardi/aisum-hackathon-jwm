"""Gift rounds (G1-G10): one model call plans searches, the server searches and filters,
one model call picks 3 with reasons, the server checks the picks and widens once if needed.
Steps stream as plain words (G8). The round is saved only when it's done.
Rounds never run out. Spending stays bounded by each person's daily model calls: after 20
of them a round uses Lofi's go-to searches, keeping the last 5 for questions and new cards
(limits.py). Prompts hold only the latest shown gifts, and
the oldest rounds are dropped from storage unless they hold a saved gift."""
from __future__ import annotations

import asyncio
import re
from dataclasses import dataclass
from datetime import datetime
from typing import AsyncIterator, Callable

from starlette.concurrency import run_in_threadpool

from ..catalog import PERSONA_BY_KEY, PERSONA_ZH, Persona
from ..errors import (CorgiftError, LofiUnavailable, NoAmountYet, NotDrawn,
                      NotFound, NotMember, QuizNotDone)
from ..i18n import EN, ZH, ZH_STYLE, Lang, has_cjk, remember, words
from ..limits import RETIRED_MESSAGE, ROUND_CALLS_PER_DAY, ROUNDS_KEPT, budget_low, lofi_retired
from ..models import ExchangeDoc, MemberDoc, Product, Round
from ..schemas import DoneEvent, ErrorEvent, RoundOut, StepEvent
from . import llm as lofi_llm
from .guard import Busy
from .safety import avoid_terms, hits_avoid, identity_words, is_excluded, scrub, unsafe
from .search import (GIFT_DOMAINS, NEVER_DOMAINS, OCCASION_WORDS, Candidate, Sleep, Window,
                     clean_queries, fallback_queries, matches_search, occasion_theme, price_window,
                     rank, screen,
                     search_all, search_depth, skips_text, spread, widen_domains, widest_min)

# The gateway may hold a call up to about 30 s (docs/aisum-api.md). A shorter wait drops Lofi
# to its go-to searches and stock reasons, which also ignore the giver's typed feedback.
LLM_TIMEOUT_S = 30
MAX_CANDIDATES = 8        # products the picker sees (more makes it slower than the gateway allows)
SHOWN_TO_MODEL = 30       # latest shown gift names the planner sees, so prompts stay small
ROUNDS_BUSY = Busy()
_BAD_REASON = re.compile(r"[$%\d]|\b(sale|deal|discount|off|ships?|shipping|stock|bestsell\w*"
                         r"|rated|ratings?|reviews?|free|cheap|price)\b"
                         r"|打折|折扣|优惠|特价|促销|包邮|运费|发货|库存|现货|销量|好评|评分"
                         r"|便宜|价格|价钱|免费|划算", re.I)
_EXCLUDE_FEEDBACK = re.compile(
    r"(?:^|[;.!]\s*)\s*(?:please\s+)?(?:i\s+)?"
    r"(?:don['’]t want|do not want|no(?: more)?|avoid|skip|anything but)\s+"
    r"(.+?)(?=[;.!]|,?\s+(?:but|instead|rather|and\s+(?:try|show|find|recommend))\b|$)",
    re.I,
)


_ALREADY_OWN = re.compile(
    r"(?:^|[;.!,]\s*)\s*(?:(?:they|she|he|we|i)\s+)?already\s+(?:owns?|has|have|got)\s+"
    r"(.+?)(?=[;.!]|,?\s+(?:but|so|instead)\b|$)",
    re.I,
)
_NOTHING_NAMED = {"one", "it", "this", "that", "these", "those", "them", "plenty", "lots", "everything"}


_NEGATED = re.compile(r"\b(?:less|not|never|without)\s+(?:so\s+|too\s+|very\s+)?[^\W\d_]+", re.I)
_WISH_FILLER = {"something", "some", "for", "their", "they", "them", "theirs", "a", "an", "the",
                "more", "and", "or", "please", "maybe", "like", "would", "could", "gift", "gifts",
                "idea", "ideas", "thing", "things", "stuff", "kind", "of", "to", "with", "in", "on",
                "about", "really", "very", "much", "bit", "little", "that", "this", "is", "are",
                "be", "it", "its", "i", "we", "you", "my", "our", "your", "try", "show", "find",
                "instead", "rather", "other", "different", "else", "one", "ones", "so", "too",
                "her", "him", "his", "she", "he", "from", "at", "related", "kinda", "sort"}


def feedback_wish(feedback: str | None) -> str | None:
    """What the giver asked for, as a short search for rounds without the model:
    "Something for their vinyl record hobby" -> "vinyl record hobby". Whatever it rules out
    ("no mugs", "already own a kettle", "less practical") never becomes a search."""
    text = _ALREADY_OWN.sub(" ", feedback or "")
    text = _EXCLUDE_FEEDBACK.sub(" ", text)
    text = _NEGATED.sub(" ", text)
    words = [w for w in re.findall(r"[^\W\d_]+", text.casefold()) if w not in _WISH_FILLER]
    if not words:
        return None
    words = words[:5]
    return " ".join(words) + (" gift" if len(words) < 3 else "")


def feedback_exclusions(feedback: str | None) -> set[str]:
    """Explicit exclusions, kept as phrases so 'no coffee mugs' still allows coffee gear.
    'They already own a dripper' counts too; 'they already have one' names nothing."""
    terms = set()
    for match in _ALREADY_OWN.finditer(feedback or ""):
        for phrase in re.split(r",|\s+(?:or|and)\s+", match[1], flags=re.I):
            words = re.findall(r"[^\W_]+", phrase.casefold())
            while words and words[0] in {"a", "an", "the", "some", "any"}:
                words.pop(0)
            term = " ".join(words)
            if not term or term in _NOTHING_NAMED:
                continue
            terms.add(term)
            if term.endswith("s") and not term.endswith("ss") and len(words[-1]) > 3:
                terms.add(term[:-1])
    for match in _EXCLUDE_FEEDBACK.finditer(feedback or ""):
        for phrase in re.split(r",|\s+(?:or|and)\s+", match[1], flags=re.I):
            words = re.findall(r"[^\W_]+", phrase.casefold())
            while words and words[0] in {"any", "more", "the"}:
                words.pop(0)
            while words and words[-1] in {"please", "thanks"}:
                words.pop()
            if not words:
                continue
            term = " ".join(words)
            terms.add(term)
            if term.endswith("ies") and len(words[-1]) > 4:
                terms.add(term[:-3] + "y")
            elif term.endswith("s") and not term.endswith("ss") and len(words[-1]) > 3:
                terms.add(term[:-1])
    return terms

PLAN_SYSTEM = (
    "You are Lofi, a corgi who finds gifts. Write 3 or 4 short product search queries (2 to 6 "
    "words each) for one gift for the person described. Aim each query at a different kind of "
    "product, based on their concrete safe clues, interests, usage context and preferences, and "
    "tie each query to one specific clue when you can. Use the "
    "Gift Personality as a fallback when details are sparse; an interest does not imply they "
    "need its most obvious product. Do not invent details. At most one query may "
    "follow the occasion theme. The giver's feedback comes first: when it asks for a kind of "
    "gift, a hobby or a direction, aim the queries there (still different kinds of product); "
    "when it changes the style (more fun, less practical, cuter), shift every query that way; "
    "never search for anything it rules out or says they already own. "
    "Never search for alcohol, tobacco, vapes, weapons, adult items, medicine or supplements, "
    "or anything on their avoid list. No prices. "
    + "For each query, \"for\" names in 2 to 6 plain words the clue or request it serves, like "
    "\"their lazy vinyl Sundays\". "
    + lofi_llm.DATA_RULE + '\nReply with JSON only: {"queries": [{"q": "...", "for": "..."}]}')

PICK_SYSTEM = (
    "You are Lofi, a chill corgi helping a friend choose a gift. From the products, pick the "
    "number asked for: the best fits for the person, each a different kind of product, at most "
    "one themed for the occasion. For each, write one reason (at most 20 words) tied to one "
    "specific clue or interest about them. Follow the giver's feedback first: leave out what it "
    "rules out and lean the picks the way it asks. Each product shows the search that found it; "
    "skip products that don't really match that search or the person. "
    "Use only facts in the product name. Never mention prices, deals, "
    "shipping, ratings, stock or stores, and never name the person. "
    + lofi_llm.DATA_RULE
    + '\nReply with JSON only: {"picks": [{"p_key": "...", "reason": "..."}]}')
# The one line each prompt gains for a giver using Chinese. Searches stay English.
PLAN_SYSTEM_ZH = (f'\nWrite each "for" in {ZH_STYLE}. '
                  'Every "q" stays English: the catalog is English.')
PICK_SYSTEM_ZH = f"\nWrite each reason in {ZH_STYLE}."


def _say(lang: Lang, en: str, zh: str) -> str:
    return zh if lang == ZH else en


class RoundBusy(CorgiftError):
    status, code = 409, "ROUND_IN_PROGRESS"


@dataclass
class RoundContext:
    store: object
    llm: object
    mcp: object
    clock: Callable[[], datetime]
    exchange: ExchangeDoc
    giver: MemberDoc
    recipient: MemberDoc
    feedback: str | None = None
    sleep: Sleep = asyncio.sleep
    lang: Lang = EN          # the giver's language: steps, notes and reasons follow it


def load_giver(store, exchange_id: str, uid: str) -> tuple[ExchangeDoc, MemberDoc, MemberDoc]:
    ex = store.get_exchange(exchange_id)
    if ex is None:
        raise NotFound("We couldn't find that exchange. Check the link?")
    if ex.status != "drawn":
        raise NotDrawn("The organizer hasn't drawn yet.")
    giver = store.get_member(exchange_id, uid)
    if giver is None or not giver.in_draw or not giver.recipient_uid:
        raise NotMember("You're not in this draw.")
    recipient = store.get_member(exchange_id, giver.recipient_uid)
    if recipient is None or recipient.profile is None:
        raise QuizNotDone("Lofi is still getting to know your recipient.")
    return ex, giver, recipient


def start_round(store, llm, mcp, clock, exchange_id: str, uid: str, feedback: str | None = None,
                sleep: Sleep = asyncio.sleep, lang: Lang = EN) -> RoundContext:
    """Every check that needs no model call, so refusals cost nothing."""
    if lofi_retired(clock):   # AISUM's keys have ended: no model or catalog calls
        raise LofiUnavailable(RETIRED_MESSAGE)
    ex, giver, recipient = load_giver(store, exchange_id, uid)
    if giver.amount is None:
        raise NoAmountYet("Pick and scratch your ticket first!")
    note = " ".join(feedback.split())[:200] if feedback else None
    return RoundContext(store, llm, mcp, clock, ex, giver, recipient, note or None, sleep, lang)


def round_out(r: Round) -> RoundOut:
    return RoundOut(number=r.number, products=r.products, changed=r.changed)


def list_rounds(store, exchange_id: str, uid: str) -> list[RoundOut]:
    if store.get_exchange(exchange_id) is None:
        raise NotFound("We couldn't find that exchange. Check the link?")
    giver = store.get_member(exchange_id, uid)
    if giver is None:
        raise NotMember("Join this exchange first.")
    return [round_out(r) for r in giver.rounds]


def _about(ctx: RoundContext, persona: Persona) -> list[str]:
    """What giver-facing prompts may hold: the giver-safe profile and nothing else."""
    prof = ctx.recipient.profile
    parts = [f"Gift Personality: {persona.name} ({persona.vibe}). "
             f"Gift category: {persona.gift_category}.",
             lofi_llm.wrap_data("about_them", {"summary": prof.summary, "clues": prof.hints,
                                               "interests": prof.traits}),
             lofi_llm.wrap_data("avoid", prof.avoid)]
    theme = occasion_theme(ctx.exchange)
    if theme:
        parts.append(lofi_llm.wrap_data("occasion_theme", theme))
    if ctx.feedback:
        identity = identity_words(ctx.giver.first_name, ctx.giver.email)
        identity += identity_words(ctx.recipient.first_name, ctx.recipient.email)
        parts.append(lofi_llm.wrap_data("giver_feedback", scrub(ctx.feedback, identity)))
    return parts


def plan_user(ctx: RoundContext, persona: Persona) -> str:
    parts = _about(ctx, persona)
    shown = [p.name[:80] for r in ctx.giver.rounds for p in r.products][-SHOWN_TO_MODEL:]
    if shown:
        parts.append(lofi_llm.wrap_data("already_shown", shown))
    return "\n".join(parts)


def pick_user(ctx: RoundContext, persona: Persona, candidates: list[Candidate], n: int,
              queries: list[str] | None = None) -> str:
    def found_by(c: Candidate) -> str:
        return f" | searched for: {queries[c.search]}" if queries and c.search < len(queries) else ""

    lines = [f"{c.p_key} | {c.name[:80]}" + (f" | {c.brand}" if c.brand else "") + found_by(c)
             for c in candidates]
    return "\n".join([f"Pick exactly {n}.", *_about(ctx, persona),
                      lofi_llm.wrap_data("products", lines)])


def query_clues(data, identity: list[str], lang: Lang = EN) -> dict[str, str]:
    """What each planned search is for, in the planner's words ("their lazy vinyl Sundays"),
    kept only when short, clean and in the giver's language. Used when the picker is too slow
    to write reasons."""
    raw = data.get("queries") if isinstance(data, dict) else None
    out: dict[str, str] = {}
    for item in raw if isinstance(raw, list) else []:
        if not isinstance(item, dict) or not isinstance(item.get("q"), str):
            continue
        clue = " ".join(str(item.get("for") or "").split()).rstrip(".!。！")
        if (clue and len(clue) <= 48 and 2 <= words(clue) <= 7 and has_cjk(clue) == (lang == ZH)
                and not _BAD_REASON.search(clue) and not unsafe(clue, identity)):
            out[item["q"].strip().lower()] = clue
    return out


def fallback_reason(c: Candidate, queries: list[str], clues: dict[str, str], wish: str | None,
                    persona: Persona, lang: Lang = EN) -> str:
    """A reason without the picker: what the search that found it was for, else the persona's."""
    query = queries[c.search] if c.search < len(queries) else ""
    if wish and query == wish:
        return _say(lang, "Picked for what you asked for.", "按你说的方向挑的。")
    clue = clues.get(query.lower())
    if not clue:
        return template_reason(persona, lang)
    return _say(lang, f"Picked for {clue[0].lower() + clue[1:]}.", f"为{clue}挑的。")


def template_reason(persona: Persona, lang: Lang = EN) -> str:
    if lang == ZH:
        name, _, lane = PERSONA_ZH[persona.key]
        return f"Lofi 为“{name}”挑的：{lane.partition('：')[0]}，正对 ta 的胃口。"
    return f"Lofi's {persona.name} pick: right in their {persona.gift_category.split(':')[0].lower()} lane."


def clean_picks(data, candidates: list[Candidate], identity: list[str],
                n: int, lang: Lang = EN) -> list[tuple[Candidate, str | None]]:
    """Keep only p_keys that were in the candidates (G7). A bad reason becomes None, and so
    does one that isn't in Chinese for a giver using Chinese."""
    by_key = {c.p_key: c for c in candidates}
    picks = data.get("picks") if isinstance(data, dict) else None
    out: list[tuple[Candidate, str | None]] = []
    for item in picks if isinstance(picks, list) else []:
        key = item.get("p_key") if isinstance(item, dict) else None
        if not isinstance(key, str) or key not in by_key or key in {c.p_key for c, _ in out}:
            continue
        reason = item.get("reason")
        reason = " ".join(reason.split()) if isinstance(reason, str) else ""
        if (not reason or len(reason) > 160 or words(reason) > 20
                or (lang == ZH and not has_cjk(reason))
                or _BAD_REASON.search(reason) or unsafe(reason, identity)):
            reason = None
        out.append((by_key[key], reason))
        if len(out) == n:
            break
    return out


def fill_picks(picks: list, candidates: list[Candidate], n: int,
               fits: Callable[[Candidate], bool] = lambda c: True) -> list:
    """Top up to n with unused candidates, ones that match their own search first."""
    used = {c.p_key for c, _ in picks}
    for c in sorted(candidates, key=lambda c: not fits(c)):
        if len(picks) >= n:
            break
        if c.p_key not in used:
            picks.append((c, None))
            used.add(c.p_key)
    return picks


def limit_themed(picks: list, candidates: list[Candidate], words: tuple[str, ...]) -> list:
    """G4: at most one product per round clearly themed for the occasion."""
    if not words:
        return picks

    def themed(c: Candidate) -> bool:
        return any(w in c.name.lower() for w in words)

    used = {c.p_key for c, _ in picks}
    spare = [c for c in candidates if c.p_key not in used and not themed(c)]
    out, count = [], 0
    for c, reason in picks:
        if themed(c):
            count += 1
            if count > 1:
                if spare:
                    out.append((spare.pop(0), None))
                continue
        out.append((c, reason))
    return out


def kept_rounds(rounds: list[Round], favorites: list[str]) -> list[Round]:
    """The newest ROUNDS_KEPT rounds, plus any older round holding a saved gift or feedback
    that rules something out, so "no candles" still holds many rounds later."""
    if len(rounds) <= ROUNDS_KEPT:
        return rounds
    saved = set(favorites)
    older = [r for r in rounds[:-ROUNDS_KEPT]
             if any(p.p_key in saved for p in r.products) or feedback_exclusions(r.feedback)]
    return older + rounds[-ROUNDS_KEPT:]


def round_note(changed: list[str], count: int, lang: Lang = EN) -> str | None:
    """The round's "what changed" note (G10), or None when nothing changed and 3 fit."""
    if lang == ZH:
        note = ("Lofi " + "，".join(changed) + "。") if changed else ""
        return (note + (f"目前只有 {count} 件合适。" if count < 3 else "")) or None
    note = ("Lofi " + " and ".join(changed) + ".") if changed else None
    if count < 3:
        note = f"{note} " if note else ""
        note += f"Only {count} fit right now."
    return note


def next_number(rounds: list[Round]) -> int:
    return max((r.number for r in rounds), default=0) + 1


def _add_round(m: MemberDoc, new: Round, lang: Lang | None = None) -> MemberDoc:
    if lang is not None:
        remember(m, lang)   # the name-reveal email follows the giver's last use
    if any(r.number == new.number for r in m.rounds):
        return m   # a double tap finished first: keep that round
    m.rounds = kept_rounds([*m.rounds, new], m.favorites)
    return m


async def run_round(ctx: RoundContext) -> AsyncIterator[StepEvent | DoneEvent | ErrorEvent]:
    if lofi_retired(ctx.clock):
        yield ErrorEvent(code="LOFI_UNAVAILABLE", message=RETIRED_MESSAGE)
        return
    ex, giver, prof = ctx.exchange, ctx.giver, ctx.recipient.profile
    persona = PERSONA_BY_KEY.get(prof.type, PERSONA_BY_KEY["golden_retriever"])
    number = next_number(giver.rounds)
    depth = search_depth(number)
    window = price_window(ex, giver.amount)
    avoid = set(avoid_terms(prof.avoid))
    for feedback in [*(r.feedback for r in giver.rounds), ctx.feedback]:
        avoid.update(feedback_exclusions(feedback))
    avoid = sorted(avoid)
    shown = [p for r in giver.rounds for p in r.products]
    seen = {p.p_key for p in shown}
    seen_names = [p.name for p in shown]
    identity = identity_words(ctx.recipient.first_name, ctx.recipient.email)
    lang, zh = ctx.lang, ctx.lang == ZH
    lane = persona.gift_category.split(":")[0].lower()
    name_zh, _, lane_zh = PERSONA_ZH[persona.key]
    lane_zh = lane_zh.partition("：")[0]

    changed: list[str] = []
    yield StepEvent(text=_say(lang, f"Sniffing out ideas for a {persona.name}…",
                              f"正在为“{name_zh}”嗅礼物灵感…"))
    use_fixed = await run_in_threadpool(budget_low, ctx.store)
    plan = None
    if use_fixed:
        changed.append(_say(lang, "kept it simple this round", "这轮走简单路线"))
        yield StepEvent(text=_say(lang, "Lofi is saving energy today, so it's using its go-to "
                                  "searches…", "Lofi 今天在省电，先用它的拿手搜索…"))
    else:
        plan = await lofi_llm.ask_json(ctx.llm, ctx.store, ctx.clock, giver.uid,
                                       PLAN_SYSTEM + (PLAN_SYSTEM_ZH if zh else ""),
                                       plan_user(ctx, persona), timeout_s=LLM_TIMEOUT_S,
                                       purpose="round_plan", limit=ROUND_CALLS_PER_DAY)
    own = tuple(d for d in persona.domains if d not in NEVER_DOMAINS)
    planned = clean_queries(plan, avoid)
    clues = query_clues(plan, identity, lang)
    wish = None
    if not planned and ctx.feedback:   # no model: the giver's own words still lead
        names = identity_words(ctx.giver.first_name, ctx.giver.email) + identity
        wish = feedback_wish(scrub(ctx.feedback, names))
        if wish and (is_excluded(wish) or hits_avoid(wish, avoid)):
            wish = None
    queries = planned or clean_queries(
        {"queries": [*([wish] if wish else []), *fallback_queries(persona, prof, ex, avoid, turn=number)]},
        avoid)
    # Lofi's own searches (from clues or feedback) may look in any gift category; the go-to
    # searches stay in the Gift Personality's own.
    domains = [GIFT_DOMAINS if planned or q == wish else own for q in queries]

    yield StepEvent(text=_say(lang, f"Looking for {lane} at {window.text()}…",
                              f"正在找 {window.text()} 的{lane_zh}…"))
    items, failed = await search_all(ctx.mcp, queries, window, domains, ctx.sleep, clock=ctx.clock,
                                     top_k=depth)
    if failed == len(queries):
        if lofi_retired(ctx.clock):
            yield ErrorEvent(code="LOFI_UNAVAILABLE", message=RETIRED_MESSAGE)
            return
        yield ErrorEvent(code="LOFI_UNAVAILABLE", message="Lofi's nose is busy right now. "
                         "Try again in a minute: this didn't use up a round.")
        return
    candidates, skips = screen(items, window, avoid, seen, seen_names=seen_names)
    yield StepEvent(text=skips_text(len(items), skips, lang))

    if len(candidates) < 3:   # G10, first: related categories at the same price
        wider = [widen_domains(d) for d in domains]
        if wider != domains:
            yield StepEvent(text=_say(lang, "Not enough yet. Checking related categories…",
                                      "还不太够，去相关品类看看…"))
            more, _ = await search_all(ctx.mcp, queries, window, wider, ctx.sleep, clock=ctx.clock,
                                       top_k=depth)
            items, domains = items + more, wider
            candidates, _ = screen(items, window, avoid, seen, seen_names=seen_names)
            changed.append(_say(lang, "looked in related categories", "看了相关品类"))
    if len(candidates) < 3:   # G10, then: a lower minimum, never over the amount
        lowest = widest_min(ex, giver.amount)
        if lowest < window.lo:
            lower = Window(lowest, window.hi)
            yield StepEvent(text=_say(lang, f"Still thin. Trying {lower.text()}…",
                                      f"还是有点少，试试 {lower.text()}…"))
            more, _ = await search_all(ctx.mcp, queries, lower, domains, ctx.sleep, clock=ctx.clock,
                                       top_k=depth)
            items = items + more
            candidates, _ = screen(items, lower, avoid, seen, seen_names=seen_names)
            changed.append(_say(lang, f"went down to {lower.text()}",
                                f"把价格放宽到 {lower.text()}"))
    if not candidates:
        yield ErrorEvent(code="NO_GIFTS_FOUND", message=f"Lofi couldn't find gifts at "
                         f"{window.text()} right now. Try different feedback: this didn't use "
                         "up a round.")
        return

    candidates = spread(rank(candidates, window), window, MAX_CANDIDATES)
    n = min(3, len(candidates))
    yield StepEvent(text=_say(lang, f"Picking the best {n} for them…",
                              f"正在为 ta 挑出最合适的 {n} 件…"))
    pick = None
    if not use_fixed:
        pick = await lofi_llm.ask_json(ctx.llm, ctx.store, ctx.clock, giver.uid,
                                       PICK_SYSTEM + (PICK_SYSTEM_ZH if zh else ""),
                                       pick_user(ctx, persona, candidates, n, queries),
                                       timeout_s=LLM_TIMEOUT_S, purpose="round_pick",
                                       limit=ROUND_CALLS_PER_DAY)
    picks = fill_picks(clean_picks(pick, candidates, identity, n, lang), candidates, n,
                       lambda c: c.search < len(queries) and matches_search(c.name, queries[c.search]))
    picks = limit_themed(picks, candidates, OCCASION_WORDS.get(ex.occasion, ()))
    products = [Product(p_key=c.p_key, name=c.name, brand=c.brand, price=c.price,
                        image_url=c.image_url, click_url=c.click_url,
                        reason=reason or fallback_reason(c, queries, clues, wish, persona, lang))
                for c, reason in picks]
    note = round_note(changed, len(products), lang)
    new = Round(number=number, feedback=ctx.feedback, products=products, changed=note,
                created_at=ctx.clock())
    saved = await run_in_threadpool(ctx.store.update_member, ex.id, giver.uid,
                                    lambda e, m: _add_round(m, new, lang))
    stored = next(r for r in saved.rounds if r.number == number)
    yield DoneEvent(round=round_out(stored))
