import asyncio

import pytest

from src.agent import gifts, search
from src.errors import NoAmountYet, NotMember
from src.limits import ROUND_CALLS_PER_DAY, charge_llm
from src.mcp_client import McpError
from src.models import Product, QuizTurn, Round
from src.schemas import DoneEvent, ErrorEvent, StepEvent
from tests.fakes import FakeLLM, FakeMCP, product, reply
from tests.lofi_support import clock, drawn_exchange

COFFEE = [product("k1", "Glass Cold Brew Coffee Maker", 58, "kitchen"),
          product("k2", "Insulated Travel Tumbler", 54, "kitchen"),
          product("k3", "Ceramic Pour-Over Dripper Set", 52, "kitchen"),
          product("k4", "Electric Milk Frother", 59, "kitchen"),
          product("k5", "Gooseneck Kettle", 57, "kitchen"),
          product("k6", "Espresso Cup Set", 53, "kitchen")]
HOME = [product("h1", "Cozy Knit Throw Blanket", 55, "home_living"),
        product("h2", "Desk Plant Pot", 52, "home_living"),
        product("h3", "Ceramic Table Lamp", 56, "home_living")]
PLAN = reply({"queries": ["cold brew gear", "coffee mug", "milk frother", "wine glasses"]})


def picks(*pairs):
    return reply({"picks": [{"p_key": k, "reason": r} for k, r in pairs]})


async def no_sleep(seconds):
    return None


def run(store, llm, mcp, uid="org", feedback=None):
    async def go():
        ctx = gifts.start_round(store, llm, mcp, clock, "ex1", uid, feedback, sleep=no_sleep)
        return [e async for e in gifts.run_round(ctx)]
    return asyncio.run(go())


def done(events) -> DoneEvent:
    assert isinstance(events[-1], DoneEvent), events[-1]
    return events[-1]


def test_round_one_shows_three_catalog_products_in_the_window():
    store, mcp = drawn_exchange(amount=60), FakeMCP(COFFEE)
    llm = FakeLLM([PLAN, picks(("k1", "For slow café mornings and cold brew rituals."),
                               ("zzz", "made up"), ("k3", "Pour-over suits their calm vibe."))])
    events = run(store, llm, mcp)
    rnd = done(events).round
    assert [p.p_key for p in rnd.products] == ["k1", "k3", "k2"]
    assert rnd.products[0].reason == "For slow café mornings and cold brew rituals."
    assert rnd.products[2].reason.startswith("Lofi's Iced Coffee Era pick")
    assert rnd.products[0].click_url == "https://shop.example/k1?tag=aff"
    assert rnd.products[0].name == "Glass Cold Brew Coffee Maker" and rnd.products[0].price == 58
    assert rnd.number == 1 and rnd.changed is None
    assert [c[1]["query"] for c in mcp.calls] == ["cold brew gear", "coffee mug", "milk frother"]
    assert all(c[1]["min_price"] == 51.0 and c[1]["max_price"] == 60.0 for c in mcp.calls)
    assert all(c[1]["domain"] == list(search.GIFT_DOMAINS) for c in mcp.calls)   # Lofi's own searches
    assert len(store.get_member("ex1", "org").rounds) == 1


def test_steps_are_plain_words_and_never_echo_queries():
    store = drawn_exchange(amount=60)
    events = run(store, FakeLLM([PLAN, picks()]), FakeMCP(COFFEE))
    steps = [e.text for e in events if isinstance(e, StepEvent)]
    assert "Looking for coffee, tea and drinkware at $51–$60…" in steps
    assert not any("cold brew gear" in s for s in steps)


class IgnoresPrices(FakeMCP):
    async def call(self, name, arguments):
        loose = {k: v for k, v in arguments.items() if k not in ("min_price", "max_price")}
        return await super().call(name, loose)


def test_code_filters_price_exclusions_and_avoid_when_search_ignores_prices():
    bad = [product("x1", "Cheap Mug", 30, "kitchen"), product("x2", "Fancy Grinder", 75, "kitchen"),
           product("x3", "Mystery Box", None, "kitchen"),
           product("x4", "Red Wine Glass Set", 55, "kitchen"),
           product("x5", "Scented Candle Trio", 56, "kitchen")]
    llm = FakeLLM([PLAN, picks(("x4", "Fun"), ("x2", "Fancy"), ("k1", "Cold brew lover."))])
    rnd = done(run(drawn_exchange(amount=60), llm, IgnoresPrices(bad + COFFEE[:3]))).round
    assert {p.p_key for p in rnd.products} == {"k1", "k2", "k3"}
    assert all(5100 <= round(p.price * 100) <= 6000 for p in rnd.products)


def test_reasons_with_invented_facts_or_the_name_become_templates():
    llm = FakeLLM([PLAN, picks(("k1", "50% off today and ships free!"),
                               ("k3", "Mia will love it"), ("k99", "Not real"))])
    rnd = done(run(drawn_exchange(amount=60), llm, FakeMCP(COFFEE))).round
    assert [p.p_key for p in rnd.products] == ["k1", "k3", "k2"]
    assert all(p.reason.startswith("Lofi's") for p in rnd.products)


def test_later_rounds_skip_shown_products_and_follow_feedback():
    store, mcp = drawn_exchange(amount=60), FakeMCP(COFFEE)
    run(store, FakeLLM([PLAN, picks()]), mcp)
    mcp.products = [dict(COFFEE[0], p_key="new-listing"), *COFFEE]
    llm = FakeLLM([PLAN, picks()])
    rnd = done(run(store, llm, mcp, feedback="more fun, less practical")).round
    assert rnd.number == 2
    assert {p.p_key for p in rnd.products} == {"k4", "k5", "k6"}
    plan_prompt = llm.calls[0]["messages"][1]["content"]
    assert '<data name="giver_feedback">\nmore fun, less practical' in plan_prompt
    assert '<data name="already_shown">' in plan_prompt
    assert store.get_member("ex1", "org").rounds[1].feedback == "more fun, less practical"


def test_explicit_feedback_filters_queries_and_catalog_matches_across_rounds():
    store = drawn_exchange(amount=60)
    first_catalog = FakeMCP([product("m1", "Coffee Mug Set", 55, "kitchen"), *COFFEE[:3]])
    llm = FakeLLM([PLAN, picks(("m1", "Looks cozy"))])
    first = done(run(store, llm, first_catalog,
                     feedback="I don't want coffee mugs, but try brewing gear.")).round
    assert {p.p_key for p in first.products} == {"k1", "k2", "k3"}
    assert all("coffee mug" not in args["query"] for _, args in first_catalog.calls)

    store.set_runtime({"budget_low": True})
    second_catalog = FakeMCP([product("m2", "Insulated Coffee Mug", 55, "kitchen"), *COFFEE[3:]])
    second = done(run(store, FakeLLM([]), second_catalog)).round
    assert {p.p_key for p in second.products} == {"k4", "k5", "k6"}


def test_rounds_never_run_out():
    store, mcp = drawn_exchange(amount=60), FakeMCP(COFFEE + HOME)
    for _ in range(3):
        done(run(store, FakeLLM([reply("junk"), reply("junk")]), mcp))
    assert store.get_member("ex1", "org").rounds[2].changed == "Lofi looked in related categories."
    fresh = [product(f"n{i}", f"New Kitchen Find {i}", 55, "kitchen") for i in range(3)]
    later = FakeMCP(COFFEE + HOME + fresh)
    rnd = done(run(store, FakeLLM([reply("junk"), reply("junk")]), later)).round
    assert rnd.number == 4 and {p.p_key for p in rnd.products} == {"n0", "n1", "n2"}
    assert all(c[1]["top_k"] == 20 for c in later.calls)     # round 4 digs deeper


def old_round(number: int, names: list[str]) -> Round:
    return Round(number=number, created_at=clock(), products=[
        Product(p_key=f"old-{n}", name=n, price=55, image_url="https://img.example/old.jpg",
                click_url="https://shop.example/old", reason="An earlier idea.") for n in names])


def test_the_planner_sees_only_the_latest_shown_gifts():
    store = drawn_exchange(amount=60)
    rounds = [old_round(i + 1, [f"Gift A{3 * i + j:02}" for j in range(3)]) for i in range(12)]
    store.update_member("ex1", "org", lambda ex, m: m.model_copy(update={"rounds": rounds}))
    llm = FakeLLM([PLAN, picks()])
    rnd = done(run(store, llm, FakeMCP(COFFEE))).round
    prompt = llm.calls[0]["messages"][1]["content"]
    assert "Gift A35" in prompt and "Gift A06" in prompt and "Gift A05" not in prompt
    assert rnd.number == 13


def test_old_rounds_leave_storage_but_saved_gifts_and_exclusions_stay():
    rounds = [old_round(i + 1, [f"Gift A{3 * i + j:02}" for j in range(3)]) for i in range(32)]
    assert [r.number for r in gifts.kept_rounds(rounds, [])] == list(range(3, 33))
    assert [r.number for r in gifts.kept_rounds(rounds, ["old-Gift A01"])] == [1, *range(3, 33)]
    rounds[1] = rounds[1].model_copy(update={"feedback": "No candles, please."})
    rounds[0] = rounds[0].model_copy(update={"feedback": "more fun, less practical"})
    assert [r.number for r in gifts.kept_rounds(rounds, [])] == [2, *range(3, 33)]
    assert gifts.next_number([old_round(5, []), old_round(9, [])]) == 10   # never reused


def test_later_rounds_dig_deeper_and_rotate_go_to_searches():
    assert [search.search_depth(n) for n in (1, 3, 4, 5, 10, 40)] == [15, 15, 20, 25, 50, 50]
    store = drawn_exchange(amount=60)
    store.set_runtime({"budget_low": True})        # Lofi's go-to searches only
    first, second = FakeMCP(COFFEE), FakeMCP(COFFEE)
    done(run(store, FakeLLM([]), first))
    done(run(store, FakeLLM([]), second))
    q1, q2 = [c[1]["query"] for c in first.calls], [c[1]["query"] for c in second.calls]
    assert q1[0] == "cold brew coffee maker" and q2 != q1


def test_widening_tries_related_categories_then_a_lower_price_never_more():
    items = [product("k1", "Cold Brew Maker", 58, "kitchen"),
             product("h1", "Cozy Throw Blanket", 55, "home_living"),
             product("h2", "Desk Plant Pot", 35, "home_living"),
             product("h3", "Floor Lamp", 65, "home_living"),
             product("t1", "Puzzle", 40, "toys")]
    no_model = FakeLLM([reply("junk"), reply("junk")])   # go-to searches: the persona's category
    events = run(drawn_exchange(amount=60), no_model, FakeMCP(items))
    rnd = done(events).round
    assert [p.p_key for p in rnd.products] == ["k1", "h1", "h2"]
    assert rnd.changed == "Lofi looked in related categories and went down to $30–$60."
    steps = [e.text for e in events if isinstance(e, StepEvent)]
    assert "Not enough yet. Checking related categories…" in steps
    assert "Still thin. Trying $30–$60…" in steps


def test_floor_tickets_never_widen_below_85_percent_of_the_floor():
    items = [product("c1", "Mini Mug", 18, "kitchen"), product("c2", "Coaster Set", 19, "home_living"),
             product("c3", "Tea Spoon", 12, "kitchen")]
    no_model = FakeLLM([reply("junk"), reply("junk")])
    rnd = done(run(drawn_exchange(amount=20), no_model, FakeMCP(items))).round
    assert [p.p_key for p in rnd.products] == ["c1", "c2"]
    assert rnd.changed == "Lofi looked in related categories. Only 2 fit right now."


def test_a_lucky_draw_that_fell_back_to_classic_keeps_the_lucky_window():
    items = [product("c1", "Mini Mug", 18, "kitchen"), product("c2", "Coaster Set", 19, "home_living"),
             product("c3", "Tea Spoon", 15, "kitchen"), product("c4", "Sticker Pack", 12, "home_living")]
    store = drawn_exchange(amount=20, ladder="classic")   # D3: everyone's amount is the floor
    mcp = FakeMCP(items)
    rnd = done(run(store, FakeLLM([reply("junk"), reply("junk")]), mcp)).round
    assert all(c[1]["min_price"] == 17.0 for c in mcp.calls)   # 85% of $20, never lower
    assert [p.p_key for p in rnd.products] == ["c1", "c2"]
    assert rnd.changed == "Lofi looked in related categories. Only 2 fit right now."


def test_classic_uses_70_percent_and_widens_to_half():
    items = [product("k1", "Cold Brew Maker", 40, "kitchen"),
             product("h1", "Throw Blanket", 33, "home_living"),
             product("h2", "Plant Pot", 25, "home_living")]
    store = drawn_exchange(amount=45, budget_mode="classic", floor=None, tops=None,
                           classic_amount=45)
    mcp = FakeMCP(items)
    rnd = done(run(store, FakeLLM([PLAN, picks()]), mcp)).round
    assert mcp.calls[0][1]["min_price"] == 31.5
    assert [p.p_key for p in rnd.products] == ["k1", "h1", "h2"]
    assert "$22.50–$45" in rnd.changed


def test_junk_model_replies_still_give_a_round():
    mcp = FakeMCP(COFFEE)
    rnd = done(run(drawn_exchange(amount=60), FakeLLM([reply("not json"), reply(None)]), mcp)).round
    assert len(rnd.products) == 3 and all(p.reason.startswith("Lofi's") for p in rnd.products)
    assert mcp.calls[0][1]["query"] == "cold brew coffee maker"


def test_low_budget_rounds_make_no_model_calls_and_say_so():
    store, llm = drawn_exchange(amount=60), FakeLLM([])
    store.set_runtime({"budget_low": True})
    events = run(store, llm, FakeMCP(COFFEE))
    rnd = done(events).round
    assert len(rnd.products) == 3 and llm.calls == []
    assert rnd.changed == "Lofi kept it simple this round."
    assert "Lofi is saving energy today, so it's using its go-to searches…" in [
        e.text for e in events if isinstance(e, StepEvent)]


def test_searches_that_stay_limited_end_with_a_friendly_error_and_no_round():
    store = drawn_exchange(amount=60)
    mcp = FakeMCP([], fail_with=McpError("busy", code="RATE_LIMITED", retry_after_s=60))
    events = run(store, FakeLLM([PLAN]), mcp)
    assert isinstance(events[-1], ErrorEvent) and events[-1].code == "LOFI_UNAVAILABLE"
    assert store.get_member("ex1", "org").rounds == []


def test_nothing_in_range_ends_with_a_friendly_error_and_no_round():
    store = drawn_exchange(amount=60)
    events = run(store, FakeLLM([PLAN]), FakeMCP([product("x", "Big TV", 900, "kitchen")]))
    assert events[-1].code == "NO_GIFTS_FOUND" and "$51–$60" in events[-1].message
    assert store.get_member("ex1", "org").rounds == []


def test_at_most_one_occasion_themed_product():
    themed = [product("s1", "Santa Mug", 55, "kitchen"),
              product("s2", "Christmas Tree Coffee Cup", 56, "kitchen"),
              product("s3", "Reindeer Tumbler", 57, "kitchen")]
    llm = FakeLLM([PLAN, picks(("s1", "Festive"), ("s2", "Festive"), ("s3", "Festive"))])
    rnd = done(run(drawn_exchange(amount=60), llm, FakeMCP(themed + COFFEE[:2]))).round
    assert [p.p_key for p in rnd.products] == ["s1", "k1", "k2"]
    llm = FakeLLM([PLAN, picks()])
    rnd = done(run(drawn_exchange(amount=60), llm, FakeMCP(themed))).round
    assert [p.p_key for p in rnd.products] == ["s1"]
    assert "Only 1 fit right now" in rnd.changed


def test_prompts_hold_no_name_email_or_raw_answers():
    store = drawn_exchange(amount=60)
    raw = QuizTurn(step=6, question="?", answer="I'm Mia from NYU and I love cold brew")
    store.update_member("ex1", "mia", lambda e, m: m.model_copy(
        update={"quiz": m.quiz.model_copy(update={"turns": [raw]})}))
    llm = FakeLLM([PLAN, picks()])
    run(store, llm, FakeMCP(COFFEE), feedback="Mia might like this, ask mia.chen@example.com")
    prompts = " ".join(msg["content"] for call in llm.calls for msg in call["messages"])
    assert "Mia" not in prompts and "mia.chen" not in prompts and "NYU" not in prompts


def test_refusals_happen_before_any_model_call():
    llm, mcp = FakeLLM([]), FakeMCP(COFFEE)
    with pytest.raises(NoAmountYet):
        run(drawn_exchange(amount=None), llm, mcp)
    with pytest.raises(NotMember):
        run(drawn_exchange(amount=60), llm, mcp, uid="zed")
    assert llm.calls == [] and mcp.calls == []


def test_the_planner_and_picker_see_the_concrete_clues():
    llm = FakeLLM([PLAN, picks()])
    done(run(drawn_exchange(amount=60), llm, FakeMCP(COFFEE)))
    plan_prompt, pick_prompt = (c["messages"][1]["content"] for c in llm.calls)
    for prompt in (plan_prompt, pick_prompt):
        assert '"clues"' in prompt and "Into cozy desk setups" in prompt


class BySearch:
    """Each search finds its own products, like AISUM does."""

    def __init__(self, results: dict[str, list[dict]]):
        self.results, self.calls = results, []

    async def call(self, name, arguments):
        self.calls.append((name, arguments))
        return {"results": self.results.get(arguments["query"], [])}


def test_one_search_cannot_fill_the_picker_shortlist():
    """improvements.md point 3: the picker sees candidates from every search."""
    brew = [dict(product(f"b{i}", f"Cold Brew Bottle {i}", 55, "kitchen"), score=0.9) for i in range(14)]
    mug = [dict(product("m1", "Speckled Stoneware Mug", 55, "kitchen"), score=0.3)]
    frother = [dict(product("f1", "Handheld Milk Frother", 55, "kitchen"), score=0.2)]
    mcp = BySearch({"cold brew gear": brew, "coffee mug": mug, "milk frother": frother})
    llm = FakeLLM([PLAN, picks()])
    done(run(drawn_exchange(amount=60), llm, mcp))
    shortlist = llm.calls[1]["messages"][1]["content"]
    assert "Speckled Stoneware Mug" in shortlist and "Handheld Milk Frother" in shortlist
    assert shortlist.count("Cold Brew Bottle") == gifts.MAX_CANDIDATES - 2


def test_feedback_saying_they_already_own_something_rules_it_out():
    assert gifts.feedback_exclusions("They already own a dripper, so try something else.") >= {"dripper"}
    assert gifts.feedback_exclusions("She already has wireless headphones and a speaker") >= {
        "wireless headphones", "speaker"}
    assert gifts.feedback_exclusions("they already have one") == set()
    assert gifts.feedback_exclusions("more practical please") == set()


def test_the_givers_wish_becomes_a_search_without_what_it_rules_out():
    wish = gifts.feedback_wish
    assert wish("Something for their vinyl record hobby.") == "vinyl record hobby"
    assert wish("Less practical, more fun and playful.") == "fun playful gift"
    assert wish("not coffee related, something cozy for reading") == "cozy reading gift"
    assert wish("They already own a kettle and a scale. No mugs.") is None
    assert wish(None) is None


def test_without_the_model_the_givers_words_still_lead_the_search():
    """More ideas with typed feedback, when Lofi's model is off: the wish is searched first,
    in every gift category; the go-to searches stay in the persona's category."""
    store, mcp = drawn_exchange(amount=60), FakeMCP(COFFEE)
    store.set_runtime({"budget_low": True})
    done(run(store, FakeLLM([]), mcp, feedback="Something for their vinyl record hobby."))
    first, *rest = [c[1] for c in mcp.calls]
    assert first["query"] == "vinyl record hobby" and first["domain"] == list(search.GIFT_DOMAINS)
    assert rest and all(c["domain"] == ["kitchen"] for c in rest)


def test_the_picker_sees_what_each_product_was_searched_for():
    llm = FakeLLM([PLAN, picks()])
    done(run(drawn_exchange(amount=60), llm, FakeMCP(COFFEE)))
    assert "searched for: cold brew gear" in llm.calls[1]["messages"][1]["content"]


def test_filled_picks_prefer_products_that_match_their_search():
    """AISUM returns its closest items even when nothing fits; a top-up skips those first."""
    off = dict(product("o1", "Oven Cleaning Rack", 55, "kitchen"), score=0.95)
    fits = dict(product("p1", "Glass Cold Brew Pitcher", 55, "kitchen"), score=0.4)
    mcp = BySearch({"cold brew coffee maker": [off, fits]})
    rnd = done(run(drawn_exchange(amount=60), FakeLLM([reply("junk"), reply("junk")]), mcp)).round
    assert [p.p_key for p in rnd.products][:2] == ["p1", "o1"]


def test_slow_picks_still_say_what_they_were_picked_for():
    """The planner names what each search is for; when the picker can't answer in time,
    each pick says that instead of a stock line. A clue with a price or number is dropped."""
    plan = reply({"queries": [{"q": "cold brew gear", "for": "their slow café mornings"},
                              {"q": "coffee mug", "for": "a $20 deal"}]})
    rnd = done(run(drawn_exchange(amount=60), FakeLLM([plan, reply("junk")]), FakeMCP(COFFEE))).round
    assert {p.reason for p in rnd.products} == {"Picked for their slow café mornings."}
    assert gifts.query_clues({"queries": [{"q": "mug", "for": "a $20 deal"}]}, []) == {}


def test_picks_from_the_givers_own_words_say_so():
    store = drawn_exchange(amount=60)
    store.set_runtime({"budget_low": True})
    rnd = done(run(store, FakeLLM([]), FakeMCP(COFFEE), feedback="Something for their cold brew habit.")).round
    assert rnd.products[0].reason == "Picked for what you asked for."


def test_rounds_leave_the_last_model_calls_of_the_day_for_questions_and_cards():
    """Past 20 of the day's 25 model calls, a round still gives ideas from the go-to
    searches, without the model; one more call is still there for a question or card."""
    store, llm = drawn_exchange(amount=60), FakeLLM([])
    for _ in range(ROUND_CALLS_PER_DAY):
        charge_llm(store, "org", clock)
    rnd = done(run(store, llm, FakeMCP(COFFEE))).round
    assert len(rnd.products) == 3 and llm.calls == []
    assert charge_llm(store, "org", clock) == ROUND_CALLS_PER_DAY + 1
