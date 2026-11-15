"""Simplified Chinese from the server: X-Lang, the member's stored language, Lofi's words (the
quiz copy, the model prompts' one Chinese line, the fixed versions), the invite and the emails.
Values code relies on stay English: answer values, search queries, traits and the avoid list."""
import asyncio
from datetime import date, datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from src.agent import ask, gifts, profile, questionnaire, quiz, search
from src.agent.quiz_steps import question as quiz_question
from src.agent.safety import avoid_terms, copies_raw, identity_words, scrub, unsafe
from src.domain.dates import WRAP_UP_AT
from src.i18n import ZH_STYLE, fmt_day, has_cjk, parse_lang, remember, with_lang, words
from src.models import MemberDoc, Profile, QuizState
from src.schemas import DoneEvent, QuizAnswerIn, StepEvent
from src.store.firestore import FirestoreStore
from src.store.memory import MemoryStore
from tests.fakes import FakeLLM, FakeMCP, product, reply, user_headers
from tests.helpers import create_body, draw, finish_quiz, ready_group
from tests.lofi_support import (PROFILE, clock, drawn_exchange, exchange, make_app, member,
                                 open_exchange)
from tests.test_profile import ANSWERS, GOOD, quizzed
from tests.test_questionnaire import FULL
from tests.test_tick import Outbox, make_store, morning, tick_at

ZH = {"X-Lang": "zh"}
ORG = user_headers("org", "Lily Park", "lily@example.com")


# --- the language itself -------------------------------------------------------------------------

@pytest.mark.parametrize("value, lang", [("zh", "zh"), (" ZH ", "zh"), ("zh-CN", "zh"),
                                         ("zh_Hans", "zh"), ("en", "en"), ("fr", "en"),
                                         ("zhx", "en"), ("", "en"), (None, "en")])
def test_x_lang_is_chinese_or_else_english(value, lang):
    assert parse_lang(value) == lang


def test_links_dates_and_lengths_in_chinese():
    assert with_lang("https://corgift.test/x/abc", "zh") == "https://corgift.test/x/abc?lang=zh"
    assert with_lang("https://corgift.test/x/abc?ref=1&lang=en", "zh") == (
        "https://corgift.test/x/abc?ref=1&lang=zh")
    assert with_lang("https://corgift.test/x/abc", "en") == "https://corgift.test/x/abc"
    assert fmt_day(date(2026, 11, 26), "zh") == "11月26日 周四"
    assert fmt_day(date(2026, 11, 26)) == "Thu, Nov 26"
    assert words("Powered by oat lattes") == 4                 # English counts as before
    assert words("靠冰美式和满满的好意续命。") == 7               # 1 + 12 characters / 2


# --- the member's language -----------------------------------------------------------------------

def test_the_members_language_follows_create_join_and_quiz(client, store):
    ex_id = client.post("/api/exchanges", json=create_body(), headers={**ORG, **ZH}).json()[
        "exchange_id"]
    assert store.get_member(ex_id, "org").lang == "zh"
    amy = user_headers("amy")
    client.post(f"/api/exchanges/{ex_id}/join", headers=amy)
    assert store.get_member(ex_id, "amy").lang == "en"
    client.post(f"/api/exchanges/{ex_id}/join", headers={**amy, **ZH})      # back, in Chinese
    assert store.get_member(ex_id, "amy").lang == "zh"
    quiz_path = f"/api/exchanges/{ex_id}/quiz"
    client.post(quiz_path, json={"step": 0, "version": 2}, headers=amy)
    client.post(quiz_path, json={"step": 1, "answer": ["Music"], "version": 2}, headers=amy)
    assert store.get_member(ex_id, "amy").lang == "en"                      # last use wins


class _Snapshot:
    """A stand-in Firestore path that ends in one stored document."""

    def __init__(self, data: dict):
        self.data, self.exists = data, True

    def collection(self, name):
        return self

    def document(self, key):
        return self

    def get(self, transaction=None):
        return self

    def to_dict(self):
        return self.data


def test_documents_saved_before_languages_still_load():
    old = member("mia", profile=PROFILE).model_dump(mode="json")
    old.pop("lang")
    for field in ("summary_zh", "hints_zh", "avoid_zh"):
        old["profile"].pop(field)
    for loaded in (MemberDoc.model_validate(old),
                   FirestoreStore(client=_Snapshot(old)).get_member("ex1", "mia")):
        assert loaded.lang == "en" and loaded.profile.summary == PROFILE.summary
        assert loaded.profile.summary_zh is None and loaded.profile.avoid_zh == []


# --- quiz copy -----------------------------------------------------------------------------------

def test_every_question_reads_in_chinese_with_the_same_english_choices():
    m, ex = member("mia", quiz=QuizState(version=2)), exchange()      # gift day Sat, Dec 12
    for step in range(1, 16):
        en, zh = questionnaire.question(step, ex, m), questionnaire.question(step, ex, m, "zh")
        assert has_cjk(zh.title) and has_cjk(zh.text), step
        assert (zh.kind, zh.choices, zh.exclusive_choice, zh.max_choices) == (
            en.kind, en.choices, en.exclusive_choice, en.max_choices)
        assert bool(zh.help_text) == bool(en.help_text)
        assert bool(zh.placeholder) == bool(en.placeholder)
        if en.kind == "scale":
            assert has_cjk(zh.low_label) and has_cjk(zh.high_label)
    day = questionnaire.question(15, ex, m, "zh")
    assert "12月12日 周六" in day.text and day.choices == ["Keep Sat, Dec 12"]


def test_the_older_eight_step_quiz_reads_in_chinese_too():
    m, ex = member("mia"), exchange()
    for step in range(1, 9):
        en, zh = quiz_question(step, ex, m), quiz_question(step, ex, m, "zh")
        assert has_cjk(zh.text) and (zh.kind, zh.choices, zh.allow_free_text) == (
            en.kind, en.choices, en.allow_free_text)
    assert "12月12日 周六" in quiz_question(8, ex, m, "zh").text


def test_a_chinese_quiz_stores_the_same_answers_in_english_wording():
    store = open_exchange()
    with TestClient(make_app(store, FakeLLM([]), FakeMCP([]))) as client:
        headers = {"X-Test-User": "mia|Mia Chen|mia.chen@example.com", **ZH}

        def post(step, answer=None):
            body = {"step": step, "answer": answer, "version": 2}
            return client.post("/api/exchanges/ex1/quiz", headers=headers, json=body).json()

        first = post(0)["question"]
        assert first["text"] == questionnaire.PROMPTS_ZH[1]
        assert first["choices"] == list(questionnaire.INTERESTS)
        scale = post(1, ["Music", "Games"])["question"]
        assert scale["low_label"] == questionnaire.SCALES_ZH[2][0]
        post(2, 7)
    mia = store.get_member("ex1", "mia")
    assert mia.lang == "zh" and [t.answer for t in mia.quiz.turns] == [["Music", "Games"], 7]
    assert mia.quiz.turns[0].question == questionnaire.PROMPTS[1]


# --- Lofi's follow-up question -------------------------------------------------------------------

def answer(store, llm, step, value=None, lang="en"):
    body = QuizAnswerIn(step=step, answer=value, version=2)
    return asyncio.run(quiz.answer(store, llm, clock, "ex1", "mia", body, lang))


def up_to_the_follow_up(store, llm, lang):
    answer(store, llm, 0, lang=lang)
    for step in range(1, 13):
        out = answer(store, llm, step, FULL[step], lang)
    return out


@pytest.mark.parametrize("lang, wrote, shown", [
    ("zh", "你最近最爱用哪种材料做东西", "你最近最爱用哪种材料做东西？"),
    ("en", "Which materials do you enjoy using?", "Which materials do you enjoy using?")])
def test_the_follow_up_prompt_asks_for_chinese_only_in_chinese(lang, wrote, shown):
    store, llm = open_exchange(), FakeLLM([reply({"question": wrote})])
    out = up_to_the_follow_up(store, llm, lang)
    assert out.question.step == 13 and out.question.text == shown
    system = llm.calls[0]["messages"][0]["content"]
    assert (ZH_STYLE in system) == (lang == "zh")
    assert ("English only." in system) == (lang == "en")


@pytest.mark.parametrize("wrote", ["What do you love making?", "你最想要什么礼物"])
def test_an_english_or_gift_asking_follow_up_becomes_the_fixed_question(wrote):
    store = open_exchange()
    out = up_to_the_follow_up(store, FakeLLM([reply({"question": wrote})]), "zh")
    assert out.question.text == questionnaire.PROMPTS_ZH[13]
    mia = store.get_member("ex1", "mia")
    assert mia.quiz.follow_up == questionnaire.PROMPTS[13]        # stored once, in English
    assert quiz.question(13, exchange(), mia).text == questionnaire.PROMPTS[13]


# --- the Gift Personality ------------------------------------------------------------------------

ZH_CARD = {**GOOD, "personal_line": "靠燕麦拿铁和远大计划续命。",
           "summary_zh": "一个爱慢悠悠早晨和歌单的咖啡馆常客。",
           "hints_zh": ["爱去咖啡馆过早晨", "耳机从不离身", "喜欢布置温馨的书桌"],
           "avoid_zh": ["坚果", "食品类礼物"]}


def test_a_chinese_profile_keeps_english_for_lofi_and_adds_chinese_for_people():
    llm = FakeLLM([reply(ZH_CARD)])
    p = asyncio.run(profile.build_profile(MemoryStore(), llm, clock, quizzed(ANSWERS), "zh"))
    assert p.personal_line == ZH_CARD["personal_line"]
    assert (p.summary_zh, p.hints_zh) == (ZH_CARD["summary_zh"], ZH_CARD["hints_zh"])
    assert (p.summary, p.hints) == (GOOD["summary"], GOOD["hints"])
    assert p.traits == ["matcha", "lofi music", "desk setup", "womenswear"]
    assert p.avoid == ["nuts", "edible gifts"] and p.avoid_zh == ["坚果", "食品类礼物"]
    system = llm.calls[0]["messages"][0]["content"]
    assert ZH_STYLE in system and '"avoid_zh"' in system

    english = FakeLLM([reply(GOOD)])
    p = asyncio.run(profile.build_profile(MemoryStore(), english, clock, quizzed(ANSWERS)))
    assert p.personal_line == GOOD["personal_line"] and p.summary_zh is None and p.avoid_zh == []
    assert ZH_STYLE not in english.calls[0]["messages"][0]["content"]


def test_chinese_lines_that_leak_a_name_or_are_not_chinese_become_chinese_templates():
    leaky = {**ZH_CARD, "personal_line": "Powered by oat lattes.",
             "summary_zh": "Mia是咖啡馆常客。", "hints_zh": ["爱去咖啡馆", "Has headphones", "在宿舍里布置书桌"]}
    p = asyncio.run(profile.build_profile(MemoryStore(), FakeLLM([reply(leaky)]), clock,
                                          quizzed(ANSWERS), "zh"))
    assert p.personal_line == profile.PERSONAL_LINES_ZH["iced_coffee_era"]
    assert "Mia" not in p.summary_zh and p.summary_zh.startswith("全靠咖啡（或抹茶）续命")
    templates = profile.template_notes_zh("iced_coffee_era", ["咖啡或抹茶", "学习和手账"])[1]
    assert p.hints_zh == ["爱去咖啡馆", templates[1], templates[2]]


def test_a_chinese_quiz_ends_with_a_chinese_card_and_lined_up_avoid_labels():
    store = open_exchange()
    llm = FakeLLM([reply({"question": "你最近最爱用哪种材料做东西"}), reply(ZH_CARD)])
    up_to_the_follow_up(store, llm, "zh")
    for step in range(13, 16):
        out = answer(store, llm, step, FULL.get(step), "zh")
    assert out.card.personal_line == ZH_CARD["personal_line"]
    assert ZH_STYLE in llm.calls[1]["messages"][0]["content"]
    p = store.get_member("ex1", "mia").profile
    assert (p.summary, p.summary_zh) == (GOOD["summary"], ZH_CARD["summary_zh"])
    assert p.avoid == ["nuts", "edible gifts", "scented things", "clothing"]
    assert p.avoid_zh == ["坚果", "食品类礼物", "", ""]


def test_a_chinese_card_line_too_long_for_the_card_only_loses_itself():
    long_line = {**ZH_CARD, "personal_line": "靠燕麦拿铁和远大计划续命，" * 3}
    p = asyncio.run(profile.build_profile(MemoryStore(), FakeLLM([reply(long_line)]), clock,
                                          quizzed(ANSWERS), "zh"))
    assert p.personal_line == profile.PERSONAL_LINES_ZH["iced_coffee_era"]
    assert p.summary_zh == ZH_CARD["summary_zh"] and p.summary == GOOD["summary"]


def test_the_fixed_chinese_profile_when_the_model_is_off():
    store = MemoryStore()
    store.set_runtime({"budget_low": True})
    p = asyncio.run(profile.build_profile(store, FakeLLM([]), clock, quizzed(ANSWERS), "zh"))
    assert p.type == "iced_coffee_era"
    assert p.personal_line == profile.PERSONAL_LINES_ZH["iced_coffee_era"]
    assert p.summary_zh == "全靠咖啡（或抹茶）续命。Lofi 觉得咖啡、茶和杯具准能送到 ta 心坎上。"
    assert p.hints_zh[2] == "喜欢咖啡或抹茶、学习和手账。"
    assert p.avoid == ["edible gifts"] and p.avoid_zh == [""]     # the page shows Lofi's label


def test_the_fixed_chinese_notes_follow_the_revised_preferences():
    store, llm = open_exchange(), FakeLLM([])
    store.set_runtime({"budget_low": True})
    answer(store, llm, 0, lang="zh")
    for step in range(1, 16):
        out = answer(store, llm, step, FULL.get(step), "zh")
    p = store.get_member("ex1", "mia").profile
    assert out.card.personal_line == profile.PERSONAL_LINES_ZH[p.type]
    assert p.summary_zh == "ta 的偏好更接近：新鲜发现、拿来就能用、好玩的小物件。"
    assert p.hints_zh[0] == "可以往“新鲜发现”这个方向挑。"
    assert p.summary.startswith("Their preferences lean toward")
    assert {"scented things", "clothing"} <= set(p.avoid) and len(p.avoid_zh) == len(p.avoid)
    assert llm.calls == []


def test_a_chinese_answer_about_an_allergy_still_rules_out_edible_gifts():
    assert profile.rule_based_avoid("花生过敏") == ["edible gifts"]
    assert profile.rule_based_avoid("不喜欢香水") == ["scented things"]
    assert profile.rule_based_avoid("没有") == []
    assert "chocolate" in avoid_terms(["巧克力"])                 # filters English product names


# --- what the giver reads ------------------------------------------------------------------------

def test_a_chinese_giver_reads_the_chinese_notes_and_avoid_labels(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=40)
    draw(client, ex_id)
    them = store.get_member(ex_id, "amy").recipient_uid
    notes = Profile(type="iced_coffee_era", personal_line="靠冰美式续命。",
                    summary="A café regular.", hints=["Cafés", "Headphones", "Desk setups"],
                    traits=["cold brew"], avoid=["nuts", "edible gifts", "wool"],
                    summary_zh="咖啡馆常客。", hints_zh=["咖啡馆", "耳机", "书桌布置"],
                    avoid_zh=["坚果", "", ""])
    store.update_member(ex_id, them, lambda e, m: m.model_copy(update={"profile": notes}))
    path = f"/api/exchanges/{ex_id}/recipient"
    zh = client.get(path, headers={**user_headers("amy"), **ZH}).json()
    en = client.get(path, headers=user_headers("amy")).json()
    assert (zh["summary"], zh["hints"]) == ("咖啡馆常客。", ["咖啡馆", "耳机", "书桌布置"])
    assert zh["avoid"] == ["坚果", "食品类礼物", "wool"]
    assert (en["summary"], en["avoid"]) == ("A café regular.", ["nuts", "edible gifts", "wool"])
    finish_quiz(store, ex_id, them)                        # an English profile, no Chinese notes
    zh = client.get(path, headers={**user_headers("amy"), **ZH}).json()
    assert zh["summary"].startswith("Always training") and zh["avoid"] == ["peanuts"]


# --- gift rounds ---------------------------------------------------------------------------------

class BySearch:
    """Each search finds its own products, like AISUM does."""

    def __init__(self, results: dict[str, list[dict]]):
        self.results, self.calls = results, []

    async def call(self, name, arguments):
        self.calls.append((name, arguments))
        return {"results": self.results.get(arguments["query"], [])}


async def no_sleep(seconds):
    return None


def run_round(store, llm, mcp, lang="zh"):
    async def go():
        ctx = gifts.start_round(store, llm, mcp, clock, "ex1", "org", None, sleep=no_sleep,
                                lang=lang)
        return [e async for e in gifts.run_round(ctx)]
    return asyncio.run(go())


COFFEE = {"cold brew gear": [product("k1", "Glass Cold Brew Coffee Maker", 58, "kitchen"),
                             product("k2", "Insulated Travel Tumbler", 54, "kitchen")],
          "milk frother": [product("k4", "Electric Milk Frother", 59, "kitchen"),
                           product("k5", "Gooseneck Kettle", 57, "kitchen")]}


def test_a_chinese_round_talks_in_chinese_but_searches_in_english():
    store, mcp = drawn_exchange(amount=60), BySearch(COFFEE)
    plan = reply({"queries": [{"q": "cold brew gear", "for": "ta 慢悠悠的咖啡早晨"},
                              {"q": "冷萃咖啡壶", "for": "冷萃"},
                              {"q": "milk frother", "for": "奶泡拉花"}]})
    pick = reply({"picks": [{"p_key": "k1", "reason": "冷萃咖啡壶，正适合 ta 慢悠悠的早晨。"},
                            {"p_key": "k4", "reason": "Great for latte art."}]})
    llm = FakeLLM([plan, pick])
    events = run_round(store, llm, mcp)
    steps = [e.text for e in events if isinstance(e, StepEvent)]
    assert steps[0] == "正在为“冰美式续命党”嗅礼物灵感…" and all(has_cjk(s) for s in steps)
    assert "正在找 $51–$60 的咖啡、茶和杯具…" in steps
    assert [args["query"] for _, args in mcp.calls] == ["cold brew gear", "milk frother"]
    rnd = events[-1].round
    reasons = {p.p_key: p.reason for p in rnd.products}
    assert reasons == {"k1": "冷萃咖啡壶，正适合 ta 慢悠悠的早晨。", "k4": "为奶泡拉花挑的。",
                       "k2": "为ta 慢悠悠的咖啡早晨挑的。"}
    assert rnd.changed is None
    plan_system, pick_system = (call["messages"][0]["content"] for call in llm.calls)
    assert ZH_STYLE in plan_system and '"q" stays English' in plan_system
    assert ZH_STYLE in pick_system
    assert store.get_member("ex1", "org").lang == "zh"


def test_an_english_round_has_no_chinese_line():
    llm = FakeLLM([reply({"queries": ["cold brew gear"]}), reply({"picks": []})])
    events = run_round(drawn_exchange(amount=60), llm, BySearch(COFFEE), lang="en")
    assert isinstance(events[-1], DoneEvent)
    assert not any(ZH_STYLE in call["messages"][0]["content"] for call in llm.calls)
    assert not any(has_cjk(e.text) for e in events if isinstance(e, StepEvent))


def test_a_chinese_round_without_the_model_uses_chinese_fixed_lines():
    store = drawn_exchange(amount=60)
    store.set_runtime({"budget_low": True})
    coffee = [product(f"c{i}", f"Coffee Thing {i}", 55, "kitchen") for i in range(2)]
    events = run_round(store, FakeLLM([]), FakeMCP(coffee))
    rnd = events[-1].round
    assert "Lofi 今天在省电，先用它的拿手搜索…" in [e.text for e in events if isinstance(e, StepEvent)]
    assert rnd.changed == "Lofi 这轮走简单路线，看了相关品类，把价格放宽到 $30–$60。目前只有 2 件合适。"
    assert {p.reason for p in rnd.products} == {
        "Lofi 为“冰美式续命党”挑的：咖啡、茶和杯具，正对 ta 的胃口。"}


def test_queries_with_chinese_never_reach_the_english_catalog():
    assert search.clean_queries({"queries": ["冷萃咖啡壶", "cold brew gear", {"q": "抹茶 set"}]},
                                []) == ["cold brew gear"]
    assert search.skips_text(12, search.Skips(budget=3, blocked=2), "zh") == (
        "看了 12 件商品，跳过了 3 件超出预算的和 2 件在 Lofi 禁选清单上的。")


# --- Ask Lofi ------------------------------------------------------------------------------------

def ask_in(store, llm, question, lang="zh"):
    return asyncio.run(ask.ask_lofi(store, llm, clock, "ex1", "org", question, lang))


def test_ask_lofi_answers_a_chinese_giver_in_chinese():
    store = drawn_exchange()
    llm = FakeLLM([reply({"answer": "当然！温馨的书桌布置很适合 ta 的咖啡馆气质。"})])
    out = ask_in(store, llm, "ta 喜欢书桌上的小东西吗？")
    assert out.answer == "当然！温馨的书桌布置很适合 ta 的咖啡馆气质。" and out.remaining == 4
    system = llm.calls[0]["messages"][0]["content"]
    assert ZH_STYLE in system and "English only." not in system
    assert "English only." in ask.ASK_SYSTEM and ZH_STYLE not in ask.ASK_SYSTEM
    assert store.get_member("ex1", "org").lang == "zh"


def test_chinese_fixed_answers_share_a_chinese_clue():
    notes = PROFILE.model_copy(update={"summary_zh": "爱慢悠悠早晨的咖啡馆常客。",
                                       "hints_zh": ["爱去咖啡馆", "耳机从不离身", "喜欢布置书桌"]})
    store = drawn_exchange(profile=notes)
    wrong_language = FakeLLM([reply({"answer": "Yes, they always have headphones on."})])
    out = ask_in(store, wrong_language, "ta 爱用耳机吗？")
    assert out.answer == "Lofi 没想明白这个问题，这次不算次数。不过有条线索：耳机从不离身。"
    assert out.remaining == 5
    store.set_runtime({"budget_low": True})
    assert ask_in(store, FakeLLM([]), "ta 爱用耳机吗？").answer == "Lofi 有条线索：耳机从不离身。"
    assert "没有线索" in ask_in(store, FakeLLM([]), "ta 集邮吗？").answer
    assert ask_in(store, FakeLLM([]), "是Mia吗？").answer == ask.BLOCKED_ANSWER_ZH


# --- privacy checks on Chinese text --------------------------------------------------------------

def test_names_and_copied_answers_are_caught_inside_chinese_text():
    identity = identity_words("Mia", "mia.chen@example.com")
    assert unsafe("Mia超爱冷萃咖啡", identity) and unsafe("ta 在宿舍里养猫", [])
    assert not unsafe("ta 超爱冷萃咖啡", identity)
    assert unsafe("Ask Mia about it", identity) and not unsafe("A Miami trip", identity)
    assert scrub("我叫Mia，最爱抹茶", identity) == "我叫[name]，最爱抹茶"
    raw = ["我每天早上都要喝一杯燕麦拿铁才能醒"]
    assert copies_raw("ta 每天早上都要喝一杯燕麦拿铁", raw)
    assert not copies_raw("ta 很爱燕麦拿铁", raw)


# --- the invite ----------------------------------------------------------------------------------

def test_a_chinese_creator_gets_a_chinese_invite_with_a_chinese_link(client):
    body = create_body(occasion="friendsgiving", custom_occasion=None, gift_day="2026-11-26")
    answer = client.post("/api/exchanges", json=body, headers={**ORG, **ZH}).json()
    url = f"https://corgift.test/x/{answer['exchange_id']}?lang=zh"
    assert answer["invite_url"] == url
    assert answer["invite_text"] == (
        "🎁 来 Corgift 加入我们的礼物交换“4th Floor”吧！主题：感恩节（好友聚会）。"
        "送礼日：11月26日 周四。每人抽一张 $20 到 $50 的礼物签，大家都想玩大点的话还能更高。\n"
        f"请用 Safari 或 Chrome 打开，不要在微信里直接打开：{url}")
    classic = client.post("/api/exchanges", json=create_body(budget_mode="classic",
                                                             classic_amount=30),
                          headers={**ORG, **ZH}).json()
    assert "主题：Mia's farewell。" in classic["invite_text"]
    assert "每人送 $30 的礼物。" in classic["invite_text"]
    english = client.post("/api/exchanges", json=create_body(), headers=ORG).json()
    assert "?lang" not in english["invite_url"] and "Safari or Chrome" in english["invite_text"]


# --- emails --------------------------------------------------------------------------------------

def speaks_chinese(store, uid):
    store.update_member("abcdefghjk", uid, lambda e, m: remember(m, "zh"))


def test_reveal_emails_follow_each_readers_language():
    store, out = make_store(), Outbox()          # ana gives to ben, ben to cy, cy to ana
    speaks_chinese(store, "ana")
    tick_at(store, morning(date(2026, 11, 20)) + timedelta(minutes=17), out)
    name = next(m for m in out.sent if m.kind == "name" and m.to == "ana@example.com")
    assert "你在“4th <b>Floor</b>”里的神秘好友是 Ben。" in name.text
    assert "你的礼物金额：$45。" in name.text and "11月20日 周五" in name.text
    assert name.subject == "Lofi 拿到你神秘好友的名字啦 🐾"
    assert "https://corgift.test/x/abcdefghjk?lang=zh" in name.text
    assert '<html lang="zh-Hans">' in name.html and "&lt;b&gt;Floor&lt;/b&gt;" in name.html
    ready = next(m for m in out.sent if m.kind == "gift" and m.to == "ana@example.com")
    assert ready.subject == "你的送礼日揭晓准备好啦 🎁" and "?lang=zh" in ready.text
    for secret in ("Cy", "45", "银柯基"):
        assert secret not in ready.text and secret not in ready.subject
    for mail in out.sent:
        assert "Ben" not in mail.subject and "45" not in mail.subject
    to_ben = next(m for m in out.sent if m.kind == "name" and m.to == "ben@example.com")
    assert to_ben.text.startswith("Hi Ben,") and "?lang" not in to_ben.text


def test_the_sealed_reveal_in_chinese():
    store, out = make_store(gift_day=date(2026, 12, 25)), Outbox()
    speaks_chinese(store, "ben")                 # ana gave to ben: a silver ticket, $45
    tick_at(store, WRAP_UP_AT + timedelta(minutes=17), out)
    sealed = next(m for m in out.sent if m.kind == "sealed" and m.to == "ben@example.com")
    assert sealed.subject == "12月25日前别打开 🎁 你的 Corgift 揭晓"
    assert sealed.text.index("下面是防剧透空白") < sealed.text.index("送你礼物的是 Ana。")
    assert "ta 抽到了 🥈 银柯基 · $45。" in sealed.text and "12月25日 周五之前" in sealed.text
    assert "Ana" not in sealed.subject and "45" not in sealed.subject
    english = next(m for m in out.sent if m.kind == "sealed" and m.to == "cy@example.com")
    assert english.subject == "Don't open until Dec 25 🎁 Your Corgift reveal"


def test_a_tick_without_stored_languages_still_writes_english():
    store, out = make_store(), Outbox()
    tick_at(store, datetime(2026, 11, 20, 14, tzinfo=timezone.utc), out)
    assert out.sent and not any(has_cjk(m.text) or has_cjk(m.subject) for m in out.sent)
