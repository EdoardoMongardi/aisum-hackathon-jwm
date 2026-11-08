"""The quiz backbone (Q1-Q6): 8 fixed steps, all skippable. Step 6 is Lofi's adaptive
follow-up, step 8 checks the gift day. The same steps are the fixed quiz when Lofi is off (Q7)."""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfoNotFoundError

from ..domain.dates import local_today
from ..errors import Invalid
from ..models import ExchangeDoc, MemberDoc
from ..schemas import QuizQuestion

TOTAL = 8
ADAPTIVE_STEP = 6
GIFT_DAY_STEP = 8
FREE_TEXT_MAX = 300
KEEP = "keep"


MBTI = ("ISTJ", "ISFJ", "INFJ", "INTJ", "ISTP", "ISFP", "INFP", "INTP",
        "ESTP", "ESFP", "ENFP", "ENTP", "ESTJ", "ESFJ", "ENFJ", "ENTJ")
ZODIAC = ("Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio",
          "Sagittarius", "Capricorn", "Aquarius", "Pisces")
GENDERS = ("Woman", "Man", "Non-binary", "Prefer not to say")
# Step 3 chips point to a broad type (used only when nothing more specific shows up).
FRIENDS_TYPES = {
    "The life of the party": "golden_retriever", "Sweet and caring": "golden_retriever",
    "Chaotic (in a fun way)": "golden_retriever", "Chill": "certified_chill",
    "Cozy": "certified_chill", "Low-key": "black_cat", "Mysterious": "black_cat",
    "Fancy": "treat_yo_self", "Stylish": "main_character", "Extra (in a good way)": "main_character",
}
# Step 4 chips.
SATURDAY_TYPES = {
    "Sleeping in, then brunch": "certified_chill", "Out on a hike": "gorpcore",
    "Gaming all day": "final_boss", "Cooking something big": "let_them_cook",
    "Gym, then a smoothie": "gym_rat", "Café hopping": "iced_coffee_era",
    "Shopping and selfies": "main_character", "Watching the game with friends": "ball_knowledge",
    "Library grind": "academic_weapon", "Spa day at home": "skincare_era",
}
# Step 5 chips: one per Gift Personality, so the fixed quiz can always pick a type.
OBSESSIONS = {
    "Snacks": "snack_goblin", "Cooking": "let_them_cook", "Coffee or matcha": "iced_coffee_era",
    "The gym": "gym_rat", "Hiking and outdoors": "gorpcore", "Watching sports": "ball_knowledge",
    "Gaming": "final_boss", "New gadgets": "gadget_goblin",
    "Studying and planners": "academic_weapon", "Skincare": "skincare_era",
    "Fragrance": "smells_expensive", "Fashion": "main_character",
    "Candles and cozy decor": "black_cat", "Comfy clothes": "certified_chill",
    "Little luxuries": "treat_yo_self", "Board games and parties": "golden_retriever",
}
FALLBACK_FOLLOW_UP = "What's one thing you could happily talk about for hours?"


def fmt_day(day: date) -> str:
    return f"{day:%a}, {day:%b} {day.day}"


def exchange_today(ex: ExchangeDoc, now: datetime) -> date:
    """Today in the organizer's time zone (overview section 7)."""
    try:
        return local_today(ex.timezone, now)
    except (ZoneInfoNotFoundError, ValueError):
        return now.astimezone(timezone.utc).date()


def question(step: int, ex: ExchangeDoc, member: MemberDoc) -> QuizQuestion:
    if member.quiz.version == 2:
        from .questionnaire import question as revised_question
        return revised_question(step, ex, member)
    def q(kind, text, choices=(), free=False) -> QuizQuestion:
        return QuizQuestion(step=step, total=TOTAL, kind=kind, text=text,
                            choices=list(choices), allow_free_text=free)

    if step == 1:
        return q("mbti_zodiac", "Let's start with the cosmic stuff: your MBTI and your zodiac "
                 "sign? Skip either one if you don't know.", (*MBTI, *ZODIAC))
    if step == 2:
        return q("single", "Which fits you best? Totally optional, it just helps with clothes "
                 "and accessories.", GENDERS)
    if step == 3:
        return q("multi", "Your friends would describe you as…", FRIENDS_TYPES, free=True)
    if step == 4:
        return q("single", "Your perfect free Saturday looks like…", SATURDAY_TYPES, free=True)
    if step == 5:
        return q("multi", "Current obsessions? Tap any, or tell me your favorite shows, music, "
                 "food or colors.", OBSESSIONS, free=True)
    if step == ADAPTIVE_STEP:
        return q("text", member.quiz.follow_up or FALLBACK_FOLLOW_UP)
    if step == 7:
        return q("text", "Anything you can't stand or are allergic to? Your giver only sees a "
                 "short 'avoid' note, never your words.")
    return q("date", f"Last one! The swap is {fmt_day(ex.gift_day)}. Does that work, or do you "
             "need your gift sooner? If you pick an earlier date, your giver will see it.",
             (f"Keep {fmt_day(ex.gift_day)}",))


def _text(value) -> str | None:
    if not isinstance(value, str):
        return None
    text = " ".join(value.split())[:FREE_TEXT_MAX]
    return text or None


def _items(value) -> list:
    return value if isinstance(value, list) else [value]


def normalize(step: int, answer, ex: ExchangeDoc, today: date):
    """The answer as it will be stored. None means skipped (Q5); junk is dropped."""
    if step == GIFT_DAY_STEP:
        return _gift_day(answer, ex, today)
    if answer is None:
        return None
    if step == 1:
        words = [a.strip() for a in _items(answer) if isinstance(a, str)]
        mbti = next((w.upper() for w in words if w.upper() in MBTI), None)
        sign = next((w.title() for w in words if w.title() in ZODIAC), None)
        return [x for x in (mbti, sign) if x] or None
    if step == 2:
        return answer if answer in GENDERS[:3] else None
    if step in (3, 5):
        return [t for t in (_text(a) for a in _items(answer)[:12]) if t] or None
    return _text(answer)   # steps 4, 6 and 7


def _gift_day(answer, ex: ExchangeDoc, today: date) -> str:
    """KEEP, or an earlier personal date as YYYY-MM-DD (Q6). Never parsed by the model."""
    if answer is None or (isinstance(answer, str) and answer.strip().casefold() in
                          ("", KEEP, f"Keep {fmt_day(ex.gift_day)}".casefold())):
        return KEEP
    try:
        day = date.fromisoformat(answer.strip())
    except (AttributeError, TypeError, ValueError):
        raise Invalid("Pick a date from the calendar, or keep the gift day.") from None
    if day == ex.gift_day:
        return KEEP
    first, last = today + timedelta(days=1), ex.gift_day - timedelta(days=1)
    if first > last:
        raise Invalid(f"The swap is {fmt_day(ex.gift_day)}, too soon for an earlier date. "
                      "Keep the gift day?")
    if not first <= day <= last:
        raise Invalid(f"Pick a date from {fmt_day(first)} to {fmt_day(last)}.")
    return day.isoformat()
