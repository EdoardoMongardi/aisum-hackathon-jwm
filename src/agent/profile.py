"""The end of the quiz: pick the Gift Personality, write the card line and the giver's notes
(K2, H1), and save the card. One model call; rules and templates when the model can't help (Q7).
The giver-facing notes are written once here and only read later (never regenerated per view)."""
from __future__ import annotations

import secrets

from starlette.concurrency import run_in_threadpool

from ..catalog import PERSONA_BY_KEY, PERSONA_ZH, PERSONAS, Persona
from ..i18n import EN, ZH, ZH_STYLE, Lang, has_cjk
from ..models import CardDoc, ExchangeDoc, MemberDoc, Profile
from ..schemas import SharedCardOut
from ..views import shared_card_out
from . import llm as lofi_llm
from . import questionnaire
from .guard import Busy
from .quiz_steps import (FRIENDS_TYPES, MBTI, OBSESSIONS, OBSESSIONS_ZH, SATURDAY_TYPES, TOTAL,
                         ZODIAC)
from .safety import AVOID_TRIGGERS, copies_raw, identity_words, scrub, scrub_answer, unsafe

ID_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"
FINALIZE_TIMEOUT_S = 20
FINALIZE_BUSY = Busy()
GENDER_TRAITS = {"Woman": "womenswear", "Man": "menswear"}
ZH_LINE_MAX = 36   # characters in a Chinese card line: about the room 15 English words take
NOTHING = {"no", "none", "nope", "nothing", "n/a", "na", "nah", "-", "not really", "nothing really",
           "没有", "无", "没", "没什么", "都行", "都可以"}

PERSONAL_LINES = {
    "golden_retriever": "Brings the fun, the snacks and the good vibes everywhere.",
    "black_cat": "Quiet in the group chat, loyal for life.",
    "certified_chill": "Zero stress, maximum cozy. Hoodie season never ends.",
    "treat_yo_self": "Small luxuries, big joy, no apologies.",
    "main_character": "Every room is a scene, and they're the lead.",
    "snack_goblin": "Has a snack for every mood, and shares. Mostly.",
    "let_them_cook": "Kitchen on, playlist up, everyone gets fed.",
    "iced_coffee_era": "Powered by iced coffee and good intentions.",
    "gym_rat": "Locked in, never skips leg day.",
    "gorpcore": "Dressed for a summit, headed to class.",
    "ball_knowledge": "Knows the score, the stats and the drama.",
    "final_boss": "Undefeated, unbothered, always up for one more round.",
    "gadget_goblin": "First in line for anything with a charging port.",
    "academic_weapon": "Color-coded notes and a top-of-the-curve glow.",
    "skincare_era": "Ten steps, zero shortcuts, all glow.",
    "smells_expensive": "Effortlessly put-together, and you can tell from across the room.",
}

PERSONAL_LINES_ZH = {
    "golden_retriever": "走到哪儿都自带快乐、零食和好心情。",
    "black_cat": "群里话不多，但一辈子靠得住。",
    "certified_chill": "零压力，舒适感拉满，一年四季都是卫衣季。",
    "treat_yo_self": "小小奢侈，大大快乐，绝不内疚。",
    "main_character": "走到哪儿都是一场戏，主角永远是 ta。",
    "snack_goblin": "每种心情都有对应的零食，还愿意分享。大部分时候。",
    "let_them_cook": "开火，放歌，人人都能吃饱。",
    "iced_coffee_era": "全靠冰美式和一腔热情续命。",
    "gym_rat": "自律上头，练腿日从不缺席。",
    "gorpcore": "穿得像要登顶，其实是去上课。",
    "ball_knowledge": "比分、数据、八卦，全都门儿清。",
    "final_boss": "从没输过，从不慌张，永远想再来一局。",
    "gadget_goblin": "只要能充电，ta 永远第一个排队。",
    "academic_weapon": "彩色笔记加持，自带学霸光环。",
    "skincare_era": "十步护肤从不偷懒，皮肤好到发光。",
    "smells_expensive": "随手一搭就很精致，高级感隔老远都闻得到。",
}

FINAL_SYSTEM = (
    "You are Lofi, a chill, cheeky corgi who runs gift exchanges. Someone just finished your "
    "personality quiz. Pick their Gift Personality and write notes for the friend who will "
    "secretly buy them a gift.\n\nGift Personality types (key: name. vibe. gift category):\n"
    + "\n".join(f"- {p.key}: {p.name}. {p.vibe}. {p.gift_category}." for p in PERSONAS)
    + "\n\nRules:\n"
    "- type: the best-fitting key. Use a broad type (golden_retriever, black_cat, "
    "certified_chill, treat_yo_self, main_character) when the answers don't point to one "
    "interest.\n"
    "- personal_line: one flattering, playful line for their card, at most 15 words.\n"
    "- summary: 1 or 2 sentences for their giver about their vibe and interests.\n"
    "- hints: exactly 3 short gift hints, hobby-level, at most 15 words each.\n"
    "- traits: up to 6 short interests in English, for gift searches (e.g. matcha, "
    "bouldering, anime).\n"
    "- avoid: things to keep out of gifts as short plain phrases (e.g. nuts, scented candles). "
    "Any food allergy: include \"edible gifts\". Any scent allergy: include \"scented "
    "things\". Never write \"allergic\". Empty list if nothing.\n"
    "- Never include names, nicknames, emails, schools, dorms, cities, hometowns, other "
    "people or health details. Never quote their answers word for word. English only, even "
    "if they answered in another language. No links, no numbers, no gambling words.\n"
    + lofi_llm.DATA_RULE
    + '\nReply with JSON only: {"type": "...", "personal_line": "...", "summary": "...", '
    '"hints": ["...", "...", "..."], "traits": ["..."], "avoid": ["..."]}')
# Added in Chinese. The English notes stay: Lofi's searches, questions and filters read them.
FINAL_SYSTEM_ZH = (
    f'\nChinese: write personal_line in {ZH_STYLE}. Also add "summary_zh", "hints_zh" (3) and '
    '"avoid_zh" (one per avoid item, same order): summary, hints and avoid in that Chinese. '
    "Every other field stays English.")


def card_for(store, member: MemberDoc | None) -> SharedCardOut | None:
    """The member's public card (K5), built by A's shared builder in src/views.py.
    Reads the store, so async code calls it through run_in_threadpool."""
    if member is None or not member.card_id:
        return None
    card = store.get_card(member.card_id)
    return shared_card_out(card) if card else None


def new_card_id() -> str:
    return "".join(secrets.choice(ID_ALPHABET) for _ in range(10))


def answers(member: MemberDoc) -> dict[int, object]:
    return {t.step: t.answer for t in member.quiz.turns if t.answer is not None}


def _as_list(value) -> list:
    if value is None:
        return []
    return value if isinstance(value, list) else [value]


def obsession_chips(ans: dict) -> list[str]:
    return [c for c in _as_list(ans.get(5)) if c in OBSESSIONS]


def chip_traits(ans: dict) -> list[str]:
    """Interests from tapped chips only (our own words, never typed text)."""
    picked = obsession_chips(ans) + [s for s in _as_list(ans.get(4)) if s in SATURDAY_TYPES]
    return [c.lower() for c in picked]


def raw_texts(ans: dict) -> list[str]:
    """What the person typed in their own words (not chips)."""
    known = set(OBSESSIONS) | set(SATURDAY_TYPES) | set(FRIENDS_TYPES)
    out = []
    for step in (3, 4, 5, 6, 7):
        out += [a for a in _as_list(ans.get(step)) if isinstance(a, str) and a not in known]
    return out


def rule_based_type(ans: dict) -> str:
    scores: dict[str, int] = {}
    order = []
    for chip in obsession_chips(ans):
        key = OBSESSIONS[chip]
        scores[key] = scores.get(key, 0) + 2
        order.append(key)
    saturday = SATURDAY_TYPES.get(ans.get(4)) if isinstance(ans.get(4), str) else None
    if saturday:
        scores[saturday] = scores.get(saturday, 0) + 1
        order.append(saturday)
    if scores:
        best = max(scores.values())
        return next(k for k in order if scores[k] == best)   # first tapped wins a tie
    for chip in _as_list(ans.get(3)):
        if chip in FRIENDS_TYPES:
            return FRIENDS_TYPES[chip]
    return "golden_retriever"


def rule_based_avoid(text) -> list[str]:
    """The fixed version of the avoid line. Unclear answers play safe: no edible or scented gifts."""
    if (not isinstance(text, str) or not text.strip()
            or text.strip().lower().strip(".!。！") in NOTHING):
        return []
    low = text.lower()
    out = []
    if any(t in low for t in AVOID_TRIGGERS["edible"]):
        out.append("edible gifts")
    if any(t in low for t in AVOID_TRIGGERS["scent"]):
        out.append("scented things")
    return out or ["edible gifts", "scented things"]


def template_notes(persona: Persona, interests: list[str]) -> tuple[str, list[str]]:
    lane = persona.gift_category.lower()
    vibe = persona.vibe[0].lower() + persona.vibe[1:]
    summary = f"{persona.vibe}. Lofi thinks {lane} will land."
    third = ("Into " + ", ".join(interests[:3]) + ".") if interests else \
        "Anything that feels picked just for them."
    return summary, [f"Gift lane: {lane}.", f"Vibe check: {vibe}.", third]


def template_notes_zh(key: str, interests: list[str]) -> tuple[str, list[str]]:
    """template_notes in Chinese, for a giver who reads Chinese. `interests` are Chinese words."""
    _, vibe, lane = PERSONA_ZH[key]
    short, _, examples = lane.partition("：")
    summary = f"{vibe}。Lofi 觉得{short}准能送到 ta 心坎上。"
    third = ("喜欢" + "、".join(interests[:3]) + "。") if interests else \
        "任何让 ta 觉得“这是专门为我挑的”的东西。"
    return summary, [f"礼物方向：{short}" + (f"（{examples}）" if examples else "") + "。",
                     f"气质速览：{vibe}。", third]


def rule_based(ans: dict) -> dict:
    key = rule_based_type(ans)
    chips = obsession_chips(ans)
    summary, hints = template_notes(PERSONA_BY_KEY[key], [c.lower() for c in chips])
    summary_zh, hints_zh = template_notes_zh(key, [OBSESSIONS_ZH.get(c, c) for c in chips])
    return {"type": key, "personal_line": PERSONAL_LINES[key], "summary": summary,
            "hints": hints, "traits": chip_traits(ans), "avoid": rule_based_avoid(ans.get(7)),
            "summary_zh": summary_zh, "hints_zh": hints_zh}


def _text(value, max_len: int) -> str | None:
    if not isinstance(value, str):
        return None
    text = " ".join(value.split())
    return text if text and len(text) <= max_len else None


def _text_list(value, max_items: int, max_len: int) -> list[str] | None:
    if value is None:
        return []
    if not isinstance(value, list):
        return None
    return [t for t in (_text(v, max_len) for v in value) if t][:max_items]


def shape_model_profile(data) -> dict | None:
    """The model's answer, strictly checked. None sends the quiz to the rule-based version.
    The Chinese notes are optional: a bad one is dropped, and make_safe uses a template."""
    if not isinstance(data, dict):
        return None
    key = data.get("type")
    if not isinstance(key, str) or key not in PERSONA_BY_KEY:
        return None
    line, summary = _text(data.get("personal_line"), 120), _text(data.get("summary"), 320)
    hints = data.get("hints")
    # A Chinese card line too long for the card only loses itself (_add_chinese), not the profile.
    if not line or (len(line.split()) > 15 and not has_cjk(line)) or not summary:
        return None
    if not isinstance(hints, list) or len(hints) != 3:
        return None
    hints = [_text(h, 120) for h in hints]
    traits, avoid = _text_list(data.get("traits"), 8, 40), _text_list(data.get("avoid"), 6, 40)
    if not all(hints) or traits is None or avoid is None:
        return None
    hints_zh = data.get("hints_zh")
    hints_zh = [_text(h, 120) for h in hints_zh] if isinstance(hints_zh, list) else []
    return {"type": key, "personal_line": line, "summary": summary, "hints": hints,
            "traits": traits, "avoid": avoid, "summary_zh": _text(data.get("summary_zh"), 320),
            "hints_zh": hints_zh if len(hints_zh) == 3 and all(hints_zh) else None,
            "avoid_zh": _avoid_pairs(data.get("avoid"), data.get("avoid_zh"))}


def _avoid_pairs(avoid, avoid_zh) -> dict[str, str]:
    """English avoid item -> its Chinese label, when the model gave one per item, in order."""
    if not isinstance(avoid, list) or not isinstance(avoid_zh, list) or len(avoid) != len(avoid_zh):
        return {}
    pairs = ((_text(en, 40), _text(zh, 40)) for en, zh in zip(avoid, avoid_zh))
    return {en: zh for en, zh in pairs if en and zh}


def _avoid_clash(type_key: str, avoid: list[str]) -> str:
    """Never give a type whose core category the person must avoid."""
    text = " ".join(avoid).lower()
    if type_key == "snack_goblin" and any(t in text for t in AVOID_TRIGGERS["edible"]):
        return "certified_chill"
    if type_key == "smells_expensive" and any(t in text for t in AVOID_TRIGGERS["scent"]):
        return "main_character"
    return type_key


def make_safe(draft: dict, ans: dict, identity: list[str], lang: Lang = EN) -> Profile:
    """Code checks on every line, whoever wrote it (H2, K5): bad lines become templates.
    In Chinese the card line is Chinese and the giver's notes gain Chinese copies."""
    raw = raw_texts(ans)

    def ok(text: str) -> bool:
        return not unsafe(text, identity) and not copies_raw(text, raw)

    avoid = [a for a in draft["avoid"] if ok(a) and "allerg" not in a.lower() and "过敏" not in a]
    raw_avoid = ans.get(7)
    if not avoid or (isinstance(raw_avoid, str) and any(
        term in raw_avoid.lower() for triggers in AVOID_TRIGGERS.values() for term in triggers
    )):
        for entry in rule_based_avoid(raw_avoid):
            if entry not in avoid:
                avoid.append(entry)
    avoid = avoid[-5:]
    key = _avoid_clash(draft["type"], avoid)
    persona = PERSONA_BY_KEY[key]
    t_summary, t_hints = template_notes(persona, [c.lower() for c in obsession_chips(ans)])
    same = key == draft["type"]
    line = draft["personal_line"] if same and ok(draft["personal_line"]) else PERSONAL_LINES[key]
    summary = draft["summary"] if same and ok(draft["summary"]) else t_summary
    hints = [h if same and ok(h) else t for h, t in zip(draft["hints"], t_hints)]
    traits: list[str] = []
    for t in [t.lower() for t in draft["traits"]] + [GENDER_TRAITS.get(ans.get(2), "")]:
        if t and t not in traits and ok(t):
            traits.append(t)
    badges = _as_list(ans.get(1))
    prof = Profile(type=key, mbti=next((b for b in badges if b in MBTI), None),
                   zodiac=next((b for b in badges if b in ZODIAC), None), personal_line=line,
                   summary=summary, hints=hints, traits=traits[:7], avoid=avoid)
    if lang == ZH:
        _add_chinese(prof, draft if same else {}, ok,
                     [OBSESSIONS_ZH.get(c, c) for c in obsession_chips(ans)])
    return prof


def _add_chinese(prof: Profile, draft: dict, ok, interests: list[str]) -> None:
    """The Chinese card line and the giver's Chinese notes, under the same checks. A line that
    isn't actually Chinese, or fails a check, becomes its Chinese template."""
    def fine(text) -> bool:
        return isinstance(text, str) and has_cjk(text) and "过敏" not in text and ok(text)

    t_summary, t_hints = template_notes_zh(prof.type, interests)
    line = draft.get("personal_line")
    fits = isinstance(line, str) and len(line) <= ZH_LINE_MAX
    prof.personal_line = line if fits and fine(line) else PERSONAL_LINES_ZH[prof.type]
    summary = draft.get("summary_zh")
    prof.summary_zh = summary if fine(summary) else t_summary
    hints = draft.get("hints_zh") or [None] * 3
    prof.hints_zh = [h if fine(h) else t for h, t in zip(hints, t_hints)]
    labels = draft.get("avoid_zh") or {}
    prof.avoid_zh = [labels[a] if fine(labels.get(a)) else "" for a in prof.avoid]


def revised_fallback(ans):
    preferences = questionnaire.preferences(ans)
    picked = [v for v in ans.get(1, []) or []
              if v in questionnaire.INTERESTS and v != "Something else"]
    interests = [v.lower() for v in picked]
    # Broad character cues only; a hobby chip never decides the entire card.
    key = "golden_retriever"
    if type(ans.get(6)) is int and ans[6] >= 8:
        key = "main_character"
    elif type(ans.get(7)) is int and ans[7] <= 3:
        key = "black_cat"
    elif type(ans.get(4)) is int and ans[4] <= 3:
        key = "certified_chill"
    summary, hints = template_notes(PERSONA_BY_KEY[key], interests)
    summary_zh, hints_zh = template_notes_zh(key, [questionnaire.INTERESTS_ZH[v] for v in picked])
    if preferences:
        summary = "Their preferences lean toward " + ", ".join(preferences[:3]) + "."
        hints = [f"Consider {v}." for v in preferences[:3]]
        hints += ["Stay close to their stated interests."] * (3-len(hints))
        leanings = [questionnaire.PREFERENCES_ZH.get(v, v) for v in preferences[:3]]
        summary_zh = "ta 的偏好更接近：" + "、".join(leanings) + "。"
        hints_zh = [f"可以往“{v}”这个方向挑。" for v in leanings]
        hints_zh += ["贴近 ta 说过的兴趣就好。"] * (3 - len(hints_zh))
    return {"type": key, "personal_line": PERSONAL_LINES[key], "summary": summary,
            "hints": hints, "traits": interests[:3] + preferences[:3], "avoid": [],
            "summary_zh": summary_zh, "hints_zh": hints_zh}


async def build_profile(store, llm, clock, member: MemberDoc, lang: Lang = EN) -> Profile:
    """The profile from the saved answers. In Chinese (`lang`), the card line is Chinese and
    the giver's notes also get Chinese copies; type, traits and avoid always stay English."""
    ans = answers(member)
    identity = identity_words(member.first_name, member.email)
    revised = member.quiz.version == 2
    safe_ans = questionnaire.safety_answers(ans) if revised else ans
    draft = None
    source = questionnaire.model_items(member) if revised else [
        {"question": t.question, "answer": t.answer} for t in member.quiz.turns
        if t.step < TOTAL and t.answer is not None]
    has_data = bool(source) if revised else any(step in ans for step in (3, 4, 5, 6, 7))
    if has_data:
        items = [{**item, "question": scrub(item["question"], identity),
                  "answer": scrub_answer(item["answer"], identity)} for item in source]
        system = FINAL_SYSTEM
        if revised:
            system += (
                " These are independent preference scales with labeled endpoints. Do not sum "
                "them. Depends and skipped answers are unknown, not midpoint scores. "
                "Combine concrete details from the three free responses with multiple "
                "preferences. An interest alone never implies a specific product. "
                "No diagnosis, hidden-psychology claims or invented preferences. "
                "Only explicitly stated interests may justify a specialized persona. "
                "Summarize safe usage context and preferences in summary, hints and traits. "
                "Explicit exclusions always override other evidence.")
        if lang == ZH:
            system += FINAL_SYSTEM_ZH
        data = await lofi_llm.ask_json(
            llm, store, clock, member.uid, system, lofi_llm.wrap_data("quiz_answers", items),
            timeout_s=FINALIZE_TIMEOUT_S, purpose="quiz_finalize")
        draft = shape_model_profile(data)
    fallback = revised_fallback(ans) if revised else rule_based(ans)
    prof = make_safe(draft or fallback, safe_ans, identity, lang)
    labels = dict(zip(prof.avoid, prof.avoid_zh))
    if revised:
        mandatory = [questionnaire.AVOID_MAP[v] for v in ans.get(14, []) or []
                     if v in questionnaire.AVOID_MAP]
        prof.avoid = list(dict.fromkeys([*prof.avoid, *mandatory]))
        key = _avoid_clash(prof.type, prof.avoid)
        if key != prof.type:
            prof.type, prof.personal_line = key, PERSONAL_LINES[key]
            prof.summary, prof.hints = template_notes(PERSONA_BY_KEY[key], [])
            if lang == ZH:
                prof.personal_line = PERSONAL_LINES_ZH[key]
                prof.summary_zh, prof.hints_zh = template_notes_zh(key, [])
    if lang == ZH:
        prof.avoid_zh = [labels.get(a, "") for a in prof.avoid]   # still lined up with avoid
    return prof


def _finish(m: MemberDoc, prof: Profile, card_id: str) -> MemberDoc:
    if m.quiz.done and m.card_id:
        return m   # another request finished first: keep its card
    m.profile, m.card_id = prof, card_id
    m.quiz.done, m.quiz.step = True, questionnaire.TOTAL if m.quiz.version == 2 else TOTAL
    return m


async def finalize(store, llm, clock, ex: ExchangeDoc, member: MemberDoc,
                   lang: Lang = EN) -> SharedCardOut | None:
    """Write the profile and card once, in `lang`. Repeats and double taps get the same card."""
    key = (ex.id, member.uid)
    if not FINALIZE_BUSY.try_start(key):
        await FINALIZE_BUSY.wait(key)
        latest = await run_in_threadpool(store.get_member, ex.id, member.uid)
        return await run_in_threadpool(card_for, store, latest)
    try:
        fresh = await run_in_threadpool(store.get_member, ex.id, member.uid) or member
        if fresh.quiz.done and fresh.card_id:
            return await run_in_threadpool(card_for, store, fresh)
        if fresh.profile and fresh.card_id:   # a reused card (P1, Task B15): nothing new to write
            prof, card_id = fresh.profile, fresh.card_id
        else:
            prof = await build_profile(store, llm, clock, fresh, lang)
            card = CardDoc(card_id=new_card_id(), type=prof.type, mbti=prof.mbti,
                           zodiac=prof.zodiac, personal_line=prof.personal_line,
                           created_at=clock())
            await run_in_threadpool(store.save_card, card)
            card_id = card.card_id
        saved = await run_in_threadpool(store.update_member, ex.id, member.uid,
                                        lambda e, m: _finish(m, prof, card_id))
        return await run_in_threadpool(card_for, store, saved)
    finally:
        FINALIZE_BUSY.done(key)
