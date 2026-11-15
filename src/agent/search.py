"""Searching AISUM's catalog for a gift round (G3, G6, G7, G10), all checked in code:
the price window, the excluded list, the avoid list, links and repeats."""
from __future__ import annotations

import asyncio
import logging
import re
import weakref
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime
from typing import Awaitable, Callable

from ..catalog import Persona
from ..i18n import EN, ZH, Lang, has_cjk
from ..limits import lofi_retired
from ..mcp_client import McpError
from ..models import ExchangeDoc, Profile
from .safety import fmt_money, hits_avoid, is_excluded, price_cents, safe_url

log = logging.getLogger("corgift.lofi")

TOP_K = 15
TOP_K_MAX = 50              # AISUM's ceiling
MAX_QUERIES = 4
SEARCH_SLOTS = 4          # text searches at once per instance; 2 instances = AISUM's 8
RETRY_WAIT_CAP_S = 5      # one RATE_LIMITED wait, kept short for G9's 15 seconds
LUCKY_MIN_PCT, CLASSIC_MIN_PCT, WIDEST_PCT = 85, 70, 50
NEVER_DOMAINS = {"health"}
# Every AISUM text-search category a gift may come from (docs/aisum-api.md), minus NEVER_DOMAINS.
GIFT_DOMAINS = tuple(d for d in ("beauty", "electronics", "fashion", "health", "home_living",
                                 "jewelry_bags", "kitchen", "office", "sports", "tools", "toys")
                     if d not in NEVER_DOMAINS)
RELATED_DOMAINS = {
    "kitchen": ("home_living",), "home_living": ("kitchen", "toys"),
    "toys": ("home_living", "electronics"), "electronics": ("office", "toys"),
    "office": ("electronics", "home_living"), "sports": ("fashion", "tools"),
    "fashion": ("jewelry_bags",), "jewelry_bags": ("fashion", "beauty"),
    "beauty": ("jewelry_bags", "home_living"), "tools": ("sports", "home_living"),
}
# A light theme per preset occasion (G4). Custom names go to the model only as quoted data.
OCCASION_THEMES = {"singles_day": "treat-yourself", "friendsgiving": "cozy fall gathering",
                   "christmas": "cozy winter holiday", "hanukkah": "festival of lights",
                   "new_year": "sparkly celebration"}
# Product-name words that mark a gift as themed, for "at most one themed per round".
OCCASION_WORDS = {
    "christmas": ("christmas", "xmas", "santa", "reindeer", "snowman", "ornament"),
    "hanukkah": ("hanukkah", "chanukah", "menorah", "dreidel"),
    "friendsgiving": ("thanksgiving", "friendsgiving", "turkey", "pumpkin"),
    "new_year": ("new year", "countdown"),
}


@dataclass(frozen=True)
class Window:
    lo: int   # cents
    hi: int   # cents

    def has(self, cents: int) -> bool:
        return self.lo <= cents <= self.hi

    def text(self) -> str:
        return f"{fmt_money(self.lo)}–{fmt_money(self.hi)}"


def is_lucky(ex: ExchangeDoc) -> bool:
    """Created as Lucky Draw, including one whose draw fell back to Classic (D3), where
    everyone's amount is the floor. Read from budget_mode, never from the ladder."""
    return ex.budget_mode == "lucky"


def price_window(ex: ExchangeDoc, amount: int) -> Window:
    """G3: 85-100% of the amount in a Lucky Draw exchange (fallback Classic included),
    70-100% in an exchange created as Classic."""
    return Window(lo=amount * (LUCKY_MIN_PCT if is_lucky(ex) else CLASSIC_MIN_PCT),
                  hi=amount * 100)


def widest_min(ex: ExchangeDoc, amount: int) -> int:
    """G10's lowest price: 50% of the amount. In Lucky Draw never under 85% of the floor."""
    lo = amount * WIDEST_PCT
    if is_lucky(ex) and ex.floor:
        lo = max(lo, ex.floor * LUCKY_MIN_PCT)
    return lo


def widen_domains(domains: tuple[str, ...]) -> tuple[str, ...]:
    out = [domain for domain in domains if domain not in NEVER_DOMAINS]
    for d in domains:
        for extra in RELATED_DOMAINS.get(d, ()):
            if extra not in out and extra not in NEVER_DOMAINS:
                out.append(extra)
    return tuple(out)


def occasion_theme(ex: ExchangeDoc) -> str | None:
    if ex.occasion == "custom":
        name = (ex.custom_occasion or "").strip()
        return name[:40] or None
    return OCCASION_THEMES.get(ex.occasion)


def _dedupe(queries: list[str]) -> list[str]:
    out, seen = [], set()
    for q in queries:
        q = " ".join(q.split())[:80]
        if len(q) >= 3 and q.lower() not in seen:
            seen.add(q.lower())
            out.append(q)
    return out


def clean_queries(data, avoid: list[str]) -> list[str]:
    """The model's search queries, minus anything excluded or on the avoid list. Each may be
    a string or {"q": "...", "for": "..."} (what it's for, see gifts.query_clues).
    AISUM's catalog is English, so a query with Chinese in it is dropped too."""
    raw = data.get("queries") if isinstance(data, dict) else None
    if not isinstance(raw, list):
        return []
    raw = [item.get("q") if isinstance(item, dict) else item for item in raw]
    usable = [q for q in raw if isinstance(q, str) and not has_cjk(q) and not is_excluded(q)
              and not hits_avoid(q, avoid)]
    return _dedupe(usable)[:MAX_QUERIES]


# G12: Lofi's go-to searches per type, used whenever the model is off or unusable.
PERSONA_QUERIES = {
    "golden_retriever": ("party board game", "cozy throw blanket", "fun desk toy"),
    "black_cat": ("moody aesthetic decor", "wireless headphones", "minimalist desk lamp"),
    "certified_chill": ("oversized hoodie", "fuzzy slippers", "weighted blanket"),
    "treat_yo_self": ("mini beauty set", "silk scrunchie set", "cute jewelry dish"),
    "main_character": ("statement earrings", "crossbody bag", "trendy sunglasses"),
    "snack_goblin": ("popcorn maker", "snack bowl set", "mini waffle maker"),
    "let_them_cook": ("cooking gadget", "cast iron skillet", "herb keeper"),
    "iced_coffee_era": ("cold brew coffee maker", "insulated tumbler", "milk frother"),
    "gym_rat": ("gym duffel bag", "resistance bands set", "insulated water bottle"),
    "gorpcore": ("fleece jacket", "hiking daypack", "camping lantern"),
    "ball_knowledge": ("sports fan gear", "mini basketball hoop", "stadium blanket"),
    "final_boss": ("gaming headset", "rgb mouse pad", "controller charging stand"),
    "gadget_goblin": ("smart gadget", "wireless charging stand", "portable bluetooth speaker"),
    "academic_weapon": ("desk organizer", "aesthetic planner", "monitor light bar"),
    "skincare_era": ("skincare set", "facial roller", "makeup bag"),
    "smells_expensive": ("fragrance discovery set", "grooming kit", "leather card holder"),
}


def _turned(items: list, turn: int) -> list:
    """The list starting further along on each later round (round 1 as is)."""
    if not items:
        return items
    shift = (turn - 1) % len(items)
    return items[shift:] + items[:shift]


def fallback_queries(persona: Persona, prof: Profile, ex: ExchangeDoc,
                     avoid: list[str], turn: int = 1) -> list[str]:
    """Searches without the model: two go-to searches, one interest, one preset theme.
    Later rounds start further along the go-to searches and interests, for fresh ideas."""
    usable = _turned([q for q in PERSONA_QUERIES.get(persona.key, ()) if not hits_avoid(q, avoid)], turn)
    extras = [f"{t} gift" for t in _turned(list(prof.traits), turn)[:2]]
    extras = [q for q in extras if not is_excluded(q) and not hits_avoid(q, avoid)][:1]
    theme = OCCASION_THEMES.get(ex.occasion)   # presets only, never typed text
    if theme:
        extras.append(f"{theme} gift")
    return clean_queries({"queries": usable[:2] + extras + usable[2:]}, avoid)


_SLOTS: weakref.WeakKeyDictionary = weakref.WeakKeyDictionary()


def _slots() -> asyncio.Semaphore:
    """One semaphore per event loop (tests run several loops)."""
    loop = asyncio.get_running_loop()
    if loop not in _SLOTS:
        _SLOTS[loop] = asyncio.Semaphore(SEARCH_SLOTS)
    return _SLOTS[loop]


Sleep = Callable[[float], Awaitable[None]]


def search_depth(number: int) -> int:
    """Results per search: rounds 1-3 as always, then deeper each round, up to AISUM's 50."""
    return min(TOP_K_MAX, TOP_K + 5 * max(0, number - 3))


async def search_once(mcp, query: str, window: Window, domains: tuple[str, ...],
                      sleep: Sleep, *, clock: Callable[[], datetime] | None = None,
                      top_k: int = TOP_K) -> list | None:
    """One text search, with one wait-and-retry on RATE_LIMITED. None means it failed."""
    args = {"query": query, "top_k": top_k, "min_price": window.lo / 100,
            "max_price": window.hi / 100, "domain": list(domains)}
    for attempt in (1, 2):
        try:
            async with _slots():
                if clock is not None and lofi_retired(clock):
                    return None
                result = await mcp.call("search_products_by_text", args)
        except McpError as e:
            delay = e.retry_after_s if e.retry_after_s is not None else 2
            if e.code == "RATE_LIMITED" and attempt == 1 and 0 <= delay <= RETRY_WAIT_CAP_S:
                await sleep(delay)
                continue
            log.warning("lofi search failed (%s)", e.code)
            return None
        except Exception as e:   # network errors, timeouts
            log.warning("lofi search failed (%s)", type(e).__name__)
            return None
        items = result.get("results") if isinstance(result, dict) else None
        return items if isinstance(items, list) else None
    return None


async def search_all(mcp, queries: list[str], window: Window,
                     domains: tuple[str, ...] | list[tuple[str, ...]], sleep: Sleep, *,
                     clock: Callable[[], datetime] | None = None,
                     top_k: int = TOP_K) -> tuple[list, int]:
    """All queries in parallel, each in the same categories or in its own (a list, one per
    query). Returns every result and how many searches failed."""
    each = domains if domains and isinstance(domains[0], tuple) else [domains] * len(queries)
    found = await asyncio.gather(*(search_once(mcp, q, window, d, sleep, clock=clock, top_k=top_k)
                                   for q, d in zip(queries, each)))
    # Each result remembers which search found it, so the shortlist can take turns (spread).
    items = [{**item, "_search": i} if isinstance(item, dict) else item
             for i, r in enumerate(found) if r for item in r]
    return items, sum(1 for r in found if r is None)


@dataclass(frozen=True)
class Candidate:
    p_key: str
    name: str
    brand: str | None
    price: float
    cents: int
    image_url: str
    click_url: str
    score: float
    search: int = 0          # which of the round's searches found it (first one wins)


@dataclass
class Skips:
    budget: int = 0
    blocked: int = 0
    repeat: int = 0
    broken: int = 0


def _norm(name: str) -> str:
    return " ".join(re.findall(r"[^\W_]+", name.casefold()))


def screen(items: list, window: Window, avoid: list[str],
           seen: set[str], *, seen_names: Iterable[str] = ()) -> tuple[list[Candidate], Skips]:
    """Keep only products that pass every code check, as AISUM returned them."""
    out: list[Candidate] = []
    keys: set[str] = set()
    names = {_norm(name) for name in seen_names}
    skips = Skips()
    for it in items:
        if not isinstance(it, dict):
            skips.broken += 1
            continue
        p_key, name = it.get("p_key"), it.get("product_name")
        img, url = it.get("img_url"), it.get("click_url")
        if not (isinstance(p_key, str) and p_key and isinstance(name, str) and name.strip()
                and safe_url(img) and safe_url(url)):
            skips.broken += 1
            continue
        raw_price = it.get("product_price")
        cents = price_cents(raw_price)
        if cents is None or not window.lo / 100 <= float(raw_price) <= window.hi / 100:
            skips.budget += 1
            continue
        brand = it.get("brand") if isinstance(it.get("brand"), str) else None
        label = f"{name} {brand or ''}"
        if is_excluded(label) or hits_avoid(label, avoid):
            skips.blocked += 1
            continue
        if p_key in seen or p_key in keys or _norm(name) in names:
            skips.repeat += 1
            continue
        keys.add(p_key)
        names.add(_norm(name))
        score = it.get("score")
        score = float(score) if isinstance(score, (int, float)) and not isinstance(score, bool) else 0.0
        found_by = it.get("_search") if isinstance(it.get("_search"), int) else 0
        out.append(Candidate(p_key, name, brand, float(raw_price), cents, img, url, score, found_by))
    return out, skips


_PLAIN = {"and", "for", "the", "with", "from", "set", "pack", "gift", "gifts", "new", "one"}


def _content(text: str) -> set[str]:
    return {w.removesuffix("s") for w in re.findall(r"[^\W\d_]+", text.casefold())
            if len(w) >= 3 and w not in _PLAIN}


def matches_search(name: str, query: str) -> bool:
    """Whether a product's name shares a real word with the search that found it. AISUM
    returns its closest items even when nothing fits, like oven brushes for a vinyl brush."""
    return bool(_content(name) & _content(query))


def rank(candidates: list[Candidate], window: Window) -> list[Candidate]:
    """Inside the first price window first, then the catalog's own score."""
    return sorted(candidates, key=lambda c: (not window.has(c.cents), -c.score))


def _taking_turns(ranked: list[Candidate]) -> list[Candidate]:
    queues: dict[int, list[Candidate]] = {}
    for c in ranked:
        queues.setdefault(c.search, []).append(c)
    out: list[Candidate] = []
    while any(queues.values()):
        for queue in queues.values():
            if queue:
                out.append(queue.pop(0))
    return out


def spread(ranked: list[Candidate], window: Window, n: int) -> list[Candidate]:
    """The picker's shortlist: up to n, taking turns between the round's searches so one
    search can't fill it (each keeps its own order). Inside the price window still comes first."""
    inside = [c for c in ranked if window.has(c.cents)]
    outside = [c for c in ranked if not window.has(c.cents)]
    return (_taking_turns(inside) + _taking_turns(outside))[:n]


def skips_text(total: int, skips: Skips, lang: Lang = EN) -> str:
    """A G8 step in plain words, from counts only (never the raw query)."""
    parts = []
    if lang == ZH:
        if skips.budget:
            parts.append(f"{skips.budget} 件超出预算的")
        if skips.blocked:
            parts.append(f"{skips.blocked} 件在 Lofi 禁选清单上的")
        return f"看了 {total} 件商品" + (f"，跳过了 {'和 '.join(parts)}。" if parts else "。")
    if skips.budget:
        parts.append(f"{skips.budget} outside your budget")
    if skips.blocked:
        parts.append(f"{skips.blocked} on Lofi's no-go list")
    return f"Checked {total} products" + (f": skipped {' and '.join(parts)}." if parts else ".")
