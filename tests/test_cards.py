"""Public card data, and the link previews of shared cards, invites and the app."""
import re
from datetime import date, datetime, timezone
from pathlib import Path

import pytest
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient

from src import config
from src.catalog import PERSONA_ZH, PERSONAS
from src.errors import CorgiftError
from src.models import CardDoc, ExchangeDoc, MemberDoc
from src.routes import cards
from src.store.memory import MemoryStore

NOW = datetime(2026, 11, 8, 12, tzinfo=timezone.utc)
CARD_ID = "abcdefghjk"
EXCHANGE_ID = "mnpqrstuvw"
NASTY = 'Lifts <b>heavy</b> & says "hi" </title><script>x()</script>'
# A campfire name as a user might type it: markup, quotes, a regex group, a line break.
NASTY_NAME = 'Book <club> "swap" </title><script>x()</script> & \\1\nnight'
ROOT = Path(__file__).resolve().parents[1]


def meta(page: str, key: str, attr: str = "") -> str:
    """The content of <meta property="og:..."> or <meta name=...> (or attr=...); exactly one."""
    attr = attr or ("property" if key.startswith("og:") else "name")
    found = re.findall(rf'<meta {attr}="{re.escape(key)}" content="([^"]*)">', page)
    assert len(found) == 1, f"{attr}={key}: {found}"
    return found[0]


@pytest.fixture
def store():
    store = MemoryStore()
    store.save_card(CardDoc(card_id=CARD_ID, type="gym_rat", mbti="ENFP", zodiac="Leo",
                            personal_line=NASTY, created_at=NOW))
    store.create_exchange(
        ExchangeDoc(id=EXCHANGE_ID, name=NASTY_NAME, occasion="singles_day",
                    gift_day=date(2026, 11, 11), timezone="America/New_York", style="in_person",
                    budget_mode="lucky", floor=20, tops={"chill": 50, "spicy": 100, "wild": 300},
                    organizer_uid="u-mia", organizer_first_name="Mia", member_count=1,
                    draw_amount=77, created_at=NOW),
        MemberDoc(uid="u-mia", first_name="Mia", email="mia@example.com", joined_at=NOW))
    store.join(EXCHANGE_ID, MemberDoc(uid="u-zed", first_name="Zed", email="zed@example.com",
                                      joined_at=NOW), max_members=16)
    return store


@pytest.fixture
def client(monkeypatch, store):
    monkeypatch.setattr(config, "APP_URL", "https://corgift.test", raising=False)
    app = FastAPI()
    app.state.store = store

    @app.exception_handler(CorgiftError)
    async def corgift_error(request, e):   # same shape as A's handler in src/main.py
        return JSONResponse({"error": {"code": e.code, "message": e.message}}, status_code=e.status)

    app.include_router(cards.router)

    @app.get("/x/{exchange_id}")
    def exchange_page(exchange_id: str, request: Request):
        return cards.invite_page(request, exchange_id)

    with TestClient(app) as c:
        yield c


# --- the card data ---------------------------------------------------------------------

def test_card_api_returns_only_public_fields(client):
    r = client.get(f"/api/cards/{CARD_ID}")
    assert r.status_code == 200
    assert r.json() == {"card_id": CARD_ID, "type": "gym_rat", "persona_name": "Gym Rat",
                        "image_url": "/static/img/personas/gym_rat.webp", "mbti": "ENFP",
                        "zodiac": "Leo", "personal_line": NASTY}


def test_unknown_or_malformed_card_is_not_found(client):
    for bad in ("zzzzzzzzzz", "short", "abcdefghj1", "abcdefghjkm", "ABCDEFGHJK"):
        r = client.get(f"/api/cards/{bad}")
        assert r.status_code == 404
        assert r.json()["error"]["code"] == "NOT_FOUND"


# --- a shared card ---------------------------------------------------------------------

def test_card_page_previews_the_card_and_its_line(client):
    r = client.get(f"/c/{CARD_ID}")
    assert r.status_code == 200
    page = r.text
    assert '<html lang="en" itemscope itemtype="https://schema.org/WebPage">' in page
    title = "I&#x27;m Gym Rat. What&#x27;s your Gift Personality?"
    assert f"<title>{title}</title>" in page and page.count("<title>") == 1
    assert meta(page, "og:title") == meta(page, "twitter:title") == meta(page, "name", "itemprop") == title
    # The personal line its owner chose to share, escaped like any text a person could steer.
    line = ("Lifts &lt;b&gt;heavy&lt;/b&gt; &amp; says &quot;hi&quot; &lt;/title&gt;"
            "&lt;script&gt;x()&lt;/script&gt;")
    description = (f"“{line}” Find yours in a quick quiz with Lofi the corgi, "
                   "then swap gifts with your friends.")
    for key in ("description", "og:description", "twitter:description"):
        assert meta(page, key) == description
    assert meta(page, "description", "itemprop") == description
    image = meta(page, "og:image")
    assert re.fullmatch(r"https://corgift\.test/static/img/og/card-gym_rat-en\.jpg\?v=[0-9a-f]{12}", image)
    assert meta(page, "twitter:image") == meta(page, "image", "itemprop") == image
    assert meta(page, "og:url") == "https://corgift.test/c/abcdefghjk"
    assert meta(page, "og:locale") == "en_US"
    assert meta(page, "og:image:width") == "1200" and meta(page, "og:image:height") == "630"
    assert meta(page, "og:image:alt") == "The Gym Rat Gift Personality card on Corgift"
    assert meta(page, "twitter:card") == "summary_large_image"
    assert meta(page, "theme-color") == "#0D1130"
    assert meta(page, "robots") == "noindex, nofollow"
    assert r.headers["x-robots-tag"] == "noindex, nofollow"
    assert "<script>x()" not in page and "</title><script>" not in page
    # MBTI and zodiac are on the card page, but not in a chat preview.
    for kept_off in ("ENFP", "Leo"):
        assert kept_off not in page


def test_card_page_in_chinese(client):
    page = client.get(f"/c/{CARD_ID}?lang=zh").text
    assert '<html lang="zh-Hans" itemscope' in page
    assert meta(page, "og:title") == "我是「健身狂魔」，你是哪种送礼人格？"
    description = meta(page, "og:description")
    assert description.startswith("“Lifts &lt;b&gt;heavy")
    assert description.endswith("”和柯基 Lofi 聊几句，测出你的送礼人格，再和朋友来一场礼物交换。")
    assert "/static/img/og/card-gym_rat-zh.jpg?v=" in meta(page, "og:image")
    assert meta(page, "og:url") == "https://corgift.test/c/abcdefghjk?lang=zh"
    assert meta(page, "og:locale") == "zh_CN"


def test_other_languages_get_english(client):
    for lang in ("en", "fr", "ZH", ""):
        page = client.get(f"/c/{CARD_ID}?lang={lang}").text
        assert '<html lang="en"' in page and meta(page, "og:locale") == "en_US"


def test_a_card_without_a_line_shows_its_type_vibe(client, store):
    store.save_card(CardDoc(card_id="cdefghjkmn", type="gym_rat", personal_line="  ", created_at=NOW))
    english = meta(client.get("/c/cdefghjkmn").text, "og:description")
    assert english == ("Locked in, never skips leg day. Find yours in a quick quiz with Lofi the corgi, "
                       "then swap gifts with your friends.")
    chinese = meta(client.get("/c/cdefghjkmn?lang=zh").text, "og:description")
    assert chinese == "自律上头，从不翘练腿日。和柯基 Lofi 聊几句，测出你的送礼人格，再和朋友来一场礼物交换。"


def test_a_card_whose_type_left_the_catalog_still_previews(client, store):
    store.save_card(CardDoc(card_id="bcdefghjkm", type="retired_type", personal_line="x", created_at=NOW))
    page = client.get("/c/bcdefghjkm").text
    assert meta(page, "og:title") == "What&#x27;s your Gift Personality?"
    assert "/static/img/og/app-en.jpg?v=" in meta(page, "og:image")


def test_unknown_card_page_is_a_friendly_404(client):
    r = client.get("/c/zzzzzzzzzz")
    assert r.status_code == 404
    assert "Lofi can't find that card" in r.text
    assert 'href="/static/img/icons/favicon.svg"' in r.text
    assert r.headers["x-robots-tag"] == "noindex, nofollow"


# --- an invite -------------------------------------------------------------------------

def test_invite_page_previews_the_invitation_escaped(client):
    r = client.get(f"/x/{EXCHANGE_ID}")
    assert r.status_code == 200
    page = r.text
    title = ("Mia invites you to Book &lt;club&gt; &quot;swap&quot; &lt;/title&gt;&lt;script&gt;"
             "x()&lt;/script&gt; &amp; \\1 night")
    assert f"<title>{title}</title>" in page and page.count("<title>") == 1
    assert meta(page, "og:title") == meta(page, "twitter:title") == meta(page, "name", "itemprop") == title
    for key in ("description", "og:description", "twitter:description"):
        assert meta(page, key) == "Gift day Wed, Nov 11 · From $20 · 2 friends by the fire"
    assert "/static/img/og/invite-en.jpg?v=" in meta(page, "og:image")
    assert meta(page, "og:url") == "https://corgift.test/x/mnpqrstuvw"
    assert "<script>x()" not in page and "</title><script>" not in page
    assert r.headers["x-robots-tag"] == "noindex, nofollow"


def test_invite_preview_shows_nothing_private(client):
    page = client.get(f"/x/{EXCHANGE_ID}").text + client.get(f"/x/{EXCHANGE_ID}?lang=zh").text
    # Other members, emails, ids, the budget ladder's tops and drawn amounts never show.
    for private in ("Zed", "zed@example.com", "mia@example.com", "u-mia", "u-zed",
                    "$50", "$100", "$300", "$77", "Singles"):
        assert private not in page


def test_invite_page_in_chinese(client):
    page = client.get(f"/x/{EXCHANGE_ID}?lang=zh").text
    assert '<html lang="zh-Hans" itemscope' in page
    assert meta(page, "og:title").startswith("Mia 邀请你加入「Book &lt;club&gt;")
    assert meta(page, "og:description") == "送礼日 11月11日 周三 · 预算 $20 起 · 篝火边已有 2 位朋友"
    assert "/static/img/og/invite-zh.jpg?v=" in meta(page, "og:image")
    assert meta(page, "og:url") == "https://corgift.test/x/mnpqrstuvw?lang=zh"


def invite(**change) -> ExchangeDoc:
    base = dict(id=EXCHANGE_ID, name="Book club swap", occasion="custom", gift_day=date(2026, 11, 26),
                timezone="America/New_York", style="in_person", budget_mode="lucky", floor=20,
                organizer_uid="u", organizer_first_name="Mia", member_count=5, created_at=NOW)
    return ExchangeDoc(**{**base, **change})


def test_invite_words_follow_the_invitation():
    p = cards.invite_preview(invite(), "en")
    assert (p.title, p.description) == ("Mia invites you to Book club swap",
                                        "Gift day Thu, Nov 26 · From $20 · 5 friends by the fire")
    classic = invite(budget_mode="classic", floor=None, classic_amount=30, member_count=1)
    assert cards.invite_preview(classic, "en").description == "Gift day Thu, Nov 26 · $30 each · 1 friend by the fire"
    assert cards.invite_preview(classic, "zh").description == "送礼日 11月26日 周四 · 每人 $30 · 篝火边已有 1 位朋友"
    empty = invite(member_count=0)
    assert cards.invite_preview(empty, "en").description.endswith("Be the first by the fire")
    # A Chinese name needs no space before 邀请你.
    assert cards.invite_preview(invite(organizer_first_name="小明"), "zh").title == "小明邀请你加入「Book club swap」"
    assert cards.invite_preview(invite(), "zh").title == "Mia 邀请你加入「Book club swap」"


def test_invite_page_for_unknown_exchange_still_serves_the_app(client):
    r = client.get("/x/zzzzzzzzzz")
    assert r.status_code == 200
    assert "og:title" not in r.text
    assert r.headers["x-robots-tag"] == "noindex, nofollow"


# --- the app itself --------------------------------------------------------------------

def test_app_page_has_its_own_preview_and_may_be_listed(app):
    with TestClient(app) as c:
        r = c.get("/")
        zh = c.get("/?lang=zh").text
    page = r.text
    assert r.status_code == 200 and r.headers["cache-control"] == "no-cache"
    assert "x-robots-tag" not in r.headers and 'name="robots"' not in page
    assert '<div id="app"></div>' in page and "https://aisum-hackathon.web.app/privacy" in page
    assert meta(page, "og:title") == "Corgift: gift exchanges run by Lofi the corgi"
    assert re.fullmatch(r"https://corgift\.test/static/img/og/app-en\.jpg\?v=[0-9a-f]{12}",
                        meta(page, "og:image"))
    assert meta(page, "og:url") == "https://corgift.test/"
    assert '<html lang="zh-Hans" itemscope' in zh
    assert meta(zh, "og:title") == "Corgift：柯基 Lofi 主持的礼物交换"
    assert "/static/img/og/app-zh.jpg?v=" in meta(zh, "og:image")


def test_routes_are_registered_in_the_real_app():
    from src.main import app
    paths = set(TestClient(app).get("/openapi.json").json()["paths"])
    assert {"/api/cards/{card_id}", "/c/{card_id}"} <= paths


# --- the Chinese words -----------------------------------------------------------------

def test_every_persona_has_chinese_words():
    assert set(PERSONA_ZH) == {p.key for p in PERSONAS}
    assert all(name and vibe and lane for name, vibe, lane in PERSONA_ZH.values())


def test_chinese_words_match_the_app():
    terms = ROOT / "static" / "js" / "i18n" / "zh-terms.js"
    if not terms.exists():
        pytest.skip("the app's Chinese terms file isn't there")
    found = dict((k, (n, v)) for k, n, v in re.findall(
        r"(\w+): \{ name: '([^']*)', vibe: '([^']*)' \}", terms.read_text(encoding="utf-8")))
    assert found == {key: (name, vibe) for key, (name, vibe, _lane) in PERSONA_ZH.items()}
