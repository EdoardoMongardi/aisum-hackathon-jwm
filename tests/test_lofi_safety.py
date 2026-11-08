import asyncio

import pytest

from src.agent.guard import Busy
from src.agent.safety import (avoid_terms, copies_raw, fmt_money, hits_avoid, identity_words,
                              is_excluded, price_cents, safe_url, scrub, unsafe)

MIA = identity_words("Mia", "mia.chen22@gmail.com")


@pytest.mark.parametrize("name, blocked", [
    ("Red Wine Glass Set", True), ("Disposable Vape Pen", True),
    ("E-Cigarette Starter Kit", True), ("Kitchen Knives Set", True),
    ("Whey Protein Powder", True), ("Vitamin C Gummies", True), ("Adult Party Game", True),
    ("Sleep Aid Pills", True), ("Massage Gun for Sore Muscles", False), ("Hot Glue Gun", False),
    ("Memory Foam Pillow", False), ("Desk Lamp", False),
])
def test_excluded_items(name, blocked):
    assert is_excluded(name) is blocked


def test_food_allergy_rules_out_every_edible_gift():
    terms = avoid_terms(["nuts"])
    assert hits_avoid("Dark Chocolate Gift Box", terms)
    assert hits_avoid("Honey Roasted Peanuts", terms)
    assert not hits_avoid("Ceramic Pour-Over Dripper", terms)


def test_scent_and_named_dislikes_rule_out_products():
    terms = avoid_terms(["scented candles", "wool"])
    assert hits_avoid("Lavender Candle", terms)
    assert hits_avoid("Merino Wool Beanie", terms)
    assert not hits_avoid("Cotton Hoodie", terms)


def test_identity_words_cover_first_name_and_email_name():
    assert {"mia", "chen"} <= set(MIA)


@pytest.mark.parametrize("text, bad", [
    ("Mia would love this", True), ("Perfect for Chen's desk", True),
    ("Miami beach vibes", False), ("Repping NYU every day", True),
    ("Text 555-123-4567", True), ("See www.shop.com", True), ("Follow @lofi", True),
    ("A sure bet for game night", True), ("Loves matcha and lofi beats", False),
])
def test_unsafe_lines(text, bad):
    assert unsafe(text, MIA) is bad


def test_copies_raw_catches_five_words_in_a_row():
    raw = ["my cat mochi is my whole personality honestly"]
    assert copies_raw("They say my cat mochi is my whole world", raw)
    assert not copies_raw("A cat lover through and through", raw)


def test_scrub_hides_names_and_emails():
    out = scrub("I'm Mia, write me at mia.chen22@gmail.com", MIA)
    assert "Mia" not in out and "gmail" not in out and "[name]" in out


def test_money_and_prices():
    assert fmt_money(5100) == "$51" and fmt_money(3150) == "$31.50"
    assert price_cents(19.99) == 1999 and price_cents("12.5") == 1250
    for junk in (None, 0, -3, "free", float("nan"), True, 0.001, 1e308):
        assert price_cents(junk) is None


def test_safe_url():
    assert safe_url("https://shop.example/x?tag=aff")
    for junk in (None, "javascript:alert(1)", "https:///gift", "https://bad host/gift",
                 "https://shop.example@other.example/gift", "https://[broken"):
        assert not safe_url(junk)


def test_busy_blocks_a_second_start_until_done():
    busy = Busy()
    assert busy.try_start(("ex1", "amy"))
    assert not busy.try_start(("ex1", "amy"))
    busy.done(("ex1", "amy"))
    assert busy.try_start(("ex1", "amy"))


def test_busy_mark_expires():
    busy = Busy(ttl_s=0)
    assert busy.try_start(("k",)) and busy.try_start(("k",))


def test_busy_wait_returns_once_done():
    busy = Busy()
    busy.try_start(("k",))

    async def go():
        async def finish():
            await asyncio.sleep(0.05)
            busy.done(("k",))
        task = asyncio.create_task(finish())
        await busy.wait(("k",), timeout_s=2)
        running = busy.running(("k",))
        await task
        return running

    assert asyncio.run(go()) is False
