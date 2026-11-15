"""The quiz backbone (Q1-Q6): 8 fixed steps, all skippable. Step 6 is Lofi's adaptive
follow-up, step 8 checks the gift day. The same steps are the fixed quiz when Lofi is off (Q7)."""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfoNotFoundError

from ..domain.dates import local_today
from ..errors import Invalid
from ..i18n import EN, ZH, Lang
from ..i18n import fmt_day as fmt_day_in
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

# The same steps in Simplified Chinese. Choice values stay English (they are what gets stored).
STEPS_ZH = {
    1: "先来点玄学：你的 MBTI 和星座是？不知道的话跳过就行。",
    2: "哪个最符合你？完全可选，只是帮 Lofi 挑衣服和配饰。",
    3: "朋友们会说你是…",
    4: "你理想中的空闲周六是…",
    5: "最近在迷什么？随便点，或者告诉我你喜欢的剧、音乐、食物或颜色。",
    6: "有什么话题你能开开心心聊上好几个小时？",
    7: "有什么受不了或过敏的东西吗？你的送礼人只会看到一条简短的“避开”提示，看不到你的原话。",
    8: "最后一题！交换日是 {day}。这天可以吗，还是你需要早点收到礼物？如果选更早的日期，你的送礼人会看到。",
}
# Chinese words for the chips, for Lofi's fixed notes (profile.rule_based).
OBSESSIONS_ZH = {
    "Snacks": "零食", "Cooking": "做饭", "Coffee or matcha": "咖啡或抹茶", "The gym": "健身",
    "Hiking and outdoors": "徒步和户外", "Watching sports": "看球", "Gaming": "打游戏",
    "New gadgets": "数码新品", "Studying and planners": "学习和手账", "Skincare": "护肤",
    "Fragrance": "香水香氛", "Fashion": "时尚穿搭", "Candles and cozy decor": "蜡烛和温馨摆件",
    "Comfy clothes": "舒服的衣服", "Little luxuries": "小小奢侈", "Board games and parties": "桌游和派对",
}


def fmt_day(day: date) -> str:
    return f"{day:%a}, {day:%b} {day.day}"


def exchange_today(ex: ExchangeDoc, now: datetime) -> date:
    """Today in the organizer's time zone (overview section 7)."""
    try:
        return local_today(ex.timezone, now)
    except (ZoneInfoNotFoundError, ValueError):
        return now.astimezone(timezone.utc).date()


def question(step: int, ex: ExchangeDoc, member: MemberDoc, lang: Lang = EN) -> QuizQuestion:
    """The question for `step`, in `lang`. Answers are stored with the English wording."""
    if member.quiz.version == 2:
        from .questionnaire import question as revised_question
        return revised_question(step, ex, member, lang)
    def q(kind, text, choices=(), free=False) -> QuizQuestion:
        return QuizQuestion(step=step, total=TOTAL, kind=kind, text=text,
                            choices=list(choices), allow_free_text=free)

    if lang == ZH:
        return _question_zh(step, ex, member, q)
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


def _question_zh(step: int, ex: ExchangeDoc, member: MemberDoc, q) -> QuizQuestion:
    """The legacy steps in Chinese, with the same kinds and choice values."""
    kinds = {1: ("mbti_zodiac", (*MBTI, *ZODIAC), False), 2: ("single", GENDERS, False),
             3: ("multi", FRIENDS_TYPES, True), 4: ("single", SATURDAY_TYPES, True),
             5: ("multi", OBSESSIONS, True), 6: ("text", (), False), 7: ("text", (), False)}
    if step == ADAPTIVE_STEP:
        follow_up = member.quiz.follow_up
        text = follow_up if follow_up and follow_up != FALLBACK_FOLLOW_UP else STEPS_ZH[step]
        return q("text", text)
    if step in kinds:
        kind, choices, free = kinds[step]
        return q(kind, STEPS_ZH[step], choices, free)
    return q("date", STEPS_ZH[GIFT_DAY_STEP].format(day=fmt_day_in(ex.gift_day, ZH)),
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
