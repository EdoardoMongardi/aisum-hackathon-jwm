"""Code checks that keep Lofi safe whatever the model says (G3, G6, G7, H2, K5).

Plain, fast Python: it runs on every product and every line Lofi writes.
"""
from __future__ import annotations

import math
import re
from urllib.parse import urlsplit

from ..i18n import cjk_runs, has_cjk

# G6: never suggested. Whole words, plurals included.
EXCLUDED_TERMS = (
    "alcohol", "wine", "beer", "liquor", "vodka", "whiskey", "whisky", "vape", "vaping",
    "e-cig", "e-cigarette", "cigarette", "nicotine", "tobacco", "cigar", "knife", "knives",
    "gun", "ammo", "weapon", "lingerie", "adult", "sex toy", "cbd", "thc", "supplement",
    "vitamin", "melatonin", "protein powder", "medicine", "medication", "pill",
)
# Everyday products whose names contain an excluded word.
ALLOWED_PHRASES = ("massage gun", "glue gun")
_EXCLUDED = re.compile(
    r"\b(?:" + "|".join(re.escape(t) for t in EXCLUDED_TERMS) + r")(?:s|es)?\b", re.I)


def is_excluded(text: str) -> bool:
    """True if a product name, brand or query names something on the G6 list."""
    low = text.lower()
    for phrase in ALLOWED_PHRASES:
        low = low.replace(phrase, " ")
    return bool(_EXCLUDED.search(low))


# Ingredients can't be checked, so any food allergy rules out every edible gift and any
# scent allergy every scented one. Chinese words too, for answers typed in Chinese.
AVOID_TRIGGERS = {
    "edible": ("edible", "food", "snack", "nut", "peanut", "gluten", "dairy", "lactose",
               "shellfish", "egg", "soy", "sugar", "chocolate", "candy",
               "吃", "食", "坚果", "花生", "麸质", "乳制品", "乳糖", "牛奶", "海鲜", "贝类",
               "鸡蛋", "大豆", "糖", "巧克力"),
    "clothing": ("clothing", "size-dependent", "衣服", "尺码"),
    "maintenance": ("regular maintenance", "regular care", "经常打理", "定期打理"),
    "decor": ("decorative clutter", "小摆件"),
    "scent": ("scent", "fragrance", "perfume", "candle", "smell",
              "香味", "香水", "香氛", "香薰", "气味", "蜡烛"),
}
CATEGORY_TERMS = {
    "clothing": ("shirt", "t-shirt", "hoodie", "sweater", "jacket", "pants", "trousers",
                 "dress", "skirt", "shoes", "sneakers", "socks", "clothing", "apparel",
                 "ring", "bracelet", "gloves", "slippers", "hat", "beanie"),
    "maintenance": ("live plant", "living plant", "succulent", "bonsai", "aquarium", "terrarium"),
    "decor": ("figurine", "ornament", "statue", "sculpture", "decorative", "wall art", "poster"),
    "edible": ("snack", "candy", "candies", "chocolate", "cookie", "gummy", "gummies",
               "coffee beans", "ground coffee", "tea bags", "loose leaf", "matcha powder",
               "sauce", "spice", "seasoning", "nut", "peanut", "almond", "honey", "jam",
               "popcorn", "jerky", "cake", "treats", "food", "edible"),
    "scent": ("candle", "perfume", "fragrance", "cologne", "scented", "diffuser", "incense",
              "body mist", "essential oil"),
}
_FILLER = {"things", "thing", "anything", "stuff", "gifts", "gift", "items", "item", "with",
           "and", "the", "that", "any", "very", "really", "allergic", "allergy", "allergies",
           "hate", "hates", "dislike", "not", "avoid", "please", "too", "much", "all"}


def avoid_terms(avoid: list[str]) -> list[str]:
    """Words that rule a product out, from the recipient's avoid list."""
    terms: set[str] = set()
    for phrase in avoid:
        low = phrase.lower()
        for kind, triggers in AVOID_TRIGGERS.items():
            if any(t in low for t in triggers):
                terms.update(CATEGORY_TERMS[kind])
        for word in re.findall(r"[a-z]+", low):
            if len(word) < 3 or word in _FILLER:
                continue
            terms.add(word)
            if word.endswith("es") and len(word) > 4:
                terms.add(word[:-2])
            if word.endswith("s") and len(word) > 3:
                terms.add(word[:-1])
    return sorted(terms)


def hits_avoid(text: str, terms: list[str]) -> bool:
    low = text.lower()
    return any(re.search(r"\b" + re.escape(t) + r"(?:s|es)?\b", low) for t in terms)


# Words that must never reach a giver or a public card (H2, K5, T6), in English and Chinese.
SCHOOL_WORDS = ("nyu", "berkeley", "university", "college", "campus", "dorm", "hometown",
                "school", "大学", "学校", "校园", "宿舍", "家乡", "老家")
GAMBLING_WORDS = ("bet", "bets", "gamble", "gambling", "jackpot", "odds",
                  "赌", "下注", "博彩", "头奖", "赔率", "彩票")
BLOCKED_BITS = ("fuck", "shit", "bitch", "slut", "whore", "retard", "nigg", "fagg",
                "傻逼", "操你", "婊子", "贱人", "他妈的")
CJK_COPY = 8   # Chinese characters in a row that count as quoting someone (about 5 words)
_LINKISH = re.compile(r"https?://|www\.|\.(?:com|net|org|io|app)\b|@", re.I)
_LONG_DIGITS = re.compile(r"\d[\d\s().-]{6,}\d")   # phone-like


def identity_words(first_name: str, email: str) -> list[str]:
    """The person's first name and the pieces of their email name, lowercased."""
    local = (email or "").split("@")[0].lower()
    words = {w for w in re.split(r"[^a-z]+", local) if len(w) >= 2}
    words.update(w for w in re.split(r"\W+", (first_name or "").lower()) if len(w) >= 2)
    if len(local) >= 2:
        words.add(local)
    return sorted(words)


def _word(w: str) -> str:
    """A pattern for `w` as a whole word. Chinese has no spaces, so only Latin letters and
    digits count as joined to it: "Mia喜欢" still names Mia. A Chinese word matches anywhere."""
    if has_cjk(w):
        return re.escape(w)
    return r"(?<![a-z0-9])" + re.escape(w) + r"(?![a-z0-9])"


def unsafe(text: str, identity: list[str]) -> bool:
    """True if a line Lofi wrote could identify someone, carries a link, or reads badly."""
    low = text.lower()
    if _LINKISH.search(low) or _LONG_DIGITS.search(low):
        return True
    if any(bit in low for bit in BLOCKED_BITS):
        return True
    words = (*identity, *SCHOOL_WORDS, *GAMBLING_WORDS)
    return any(re.search(_word(w), low) for w in words)


def copies_raw(text: str, raw_texts: list[str], n: int = 5) -> bool:
    """True if `text` repeats `n` or more words in a row from what the person typed,
    or CJK_COPY Chinese characters in a row."""
    def grams(s: str) -> set[tuple[str, ...]]:
        words = re.findall(r"\w+", s.lower())
        return {tuple(words[i:i + n]) for i in range(len(words) - n + 1)}

    def chinese(s: str) -> set[str]:
        return {run[i:i + CJK_COPY] for run in cjk_runs(s)
                for i in range(len(run) - CJK_COPY + 1)}
    mine, mine_zh = grams(text), chinese(text)
    return any(mine & grams(raw) or mine_zh & chinese(raw) for raw in raw_texts)


def scrub(text: str, identity: list[str]) -> str:
    """Hide emails and the person's name before their text goes to the model."""
    text = re.sub(r"\S+@\S+", "[email]", text)
    for w in sorted(identity, key=len, reverse=True):
        text = re.sub(_word(w.lower()), "[name]", text, flags=re.I)
    return text


def scrub_answer(answer, identity: list[str]):
    if isinstance(answer, list):
        return [scrub(a, identity) if isinstance(a, str) else a for a in answer]
    return scrub(answer, identity) if isinstance(answer, str) else answer


def fmt_money(cents: int) -> str:
    return f"${cents // 100}" if cents % 100 == 0 else f"${cents / 100:.2f}"


def price_cents(value) -> int | None:
    """A catalog price in whole cents, or None when it's missing or nonsense."""
    if value is None or isinstance(value, bool):
        return None
    try:
        number = float(value)
    except (OverflowError, TypeError, ValueError):
        return None
    cents = number * 100
    if not math.isfinite(cents) or cents < 0.5:
        return None
    return round(cents) or None


def safe_url(url) -> bool:
    if not isinstance(url, str) or len(url) >= 2048 or not url.startswith(("https://", "http://")):
        return False
    if any(char.isspace() or ord(char) < 32 or char == "\\" for char in url):
        return False
    try:
        parsed = urlsplit(url)
        return bool(parsed.hostname) and parsed.username is None
    except ValueError:
        return False
