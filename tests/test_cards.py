"""Public card data, the card page's link-preview tags, and the exchange invite preview."""
from datetime import date, datetime, timezone

import pytest
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient

from src import config
from src.errors import CorgiftError
from src.models import CardDoc, ExchangeDoc, MemberDoc
from src.routes import cards
from src.store.memory import MemoryStore

NOW = datetime(2026, 11, 8, 12, tzinfo=timezone.utc)
CARD_ID = "abcdefghjk"
NASTY = 'Lifts <b>heavy</b> & says "hi" </title><script>x()</script>'


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(config, "APP_URL", "https://corgift.test", raising=False)
    store = MemoryStore()
    store.save_card(CardDoc(card_id=CARD_ID, type="gym_rat", mbti="ENFP", zodiac="Leo",
                            personal_line=NASTY, created_at=NOW))
    store.create_exchange(
        ExchangeDoc(id="mnpqrstuvw", name='4th <Floor> "Swap"', occasion="singles_day",
                    gift_day=date(2026, 11, 11), timezone="America/New_York", style="in_person",
                    budget_mode="lucky", floor=20, organizer_uid="u-mia",
                    organizer_first_name="Mia", created_at=NOW),
        MemberDoc(uid="u-mia", first_name="Mia", email="mia@example.com", joined_at=NOW))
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


def test_card_page_has_escaped_preview_tags(client):
    r = client.get(f"/c/{CARD_ID}")
    assert r.status_code == 200
    page = r.text
    assert '<meta property="og:title" content="Gym Rat · My Gift Personality on Corgift">' in page
    assert ('<meta property="og:image" content="https://corgift.test/static/img/personas/gym_rat.jpg">'
            in page)
    assert '<meta property="og:url" content="https://corgift.test/c/abcdefghjk">' in page
    assert '<meta name="twitter:card" content="summary_large_image">' in page
    assert "&lt;script&gt;x()&lt;/script&gt;" in page
    assert "<script>x()" not in page and "<b>heavy</b>" not in page
    assert page.count("<title>") == 1
    assert r.headers["x-robots-tag"] == "noindex, nofollow"


def test_unknown_card_page_is_a_friendly_404(client):
    r = client.get("/c/zzzzzzzzzz")
    assert r.status_code == 404
    assert "Lofi can't find that card" in r.text
    assert r.headers["x-robots-tag"] == "noindex, nofollow"


def test_invite_page_previews_name_and_occasion_only(client):
    r = client.get("/x/mnpqrstuvw")
    assert r.status_code == 200
    page = r.text
    assert 'content="Join “4th &lt;Floor&gt; &quot;Swap&quot;” on Corgift"' in page
    assert "Singles&#x27; Day (11/11)" in page
    assert "Mia" not in page                       # no member names in previews
    assert r.headers["x-robots-tag"] == "noindex, nofollow"


def test_invite_page_for_unknown_exchange_still_serves_the_app(client):
    r = client.get("/x/zzzzzzzzzz")
    assert r.status_code == 200
    assert "og:title" not in r.text
    assert r.headers["x-robots-tag"] == "noindex, nofollow"


def test_routes_are_registered_in_the_real_app():
    from src.main import app
    paths = set(TestClient(app).get("/openapi.json").json()["paths"])
    assert {"/api/cards/{card_id}", "/c/{card_id}"} <= paths
