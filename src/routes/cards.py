"""Public Gift Personality cards (K4, K5) and link previews for shared pages.

GET /api/cards/{card_id}   public card data (SharedCardOut), spends nothing
GET /c/{card_id}           the app page with preview tags, so chat apps show the card
invite_page()              the same for /x/{id}: A's page route calls it

The card itself is built by shared_card_out in src/views.py (A), the one home for card responses.
This file replaces A2's stub; main.py already includes `router`.
"""
from __future__ import annotations

import html
import re
from functools import lru_cache

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from .. import config
from ..catalog import occasion_label
from ..errors import NotFound
from ..models import CardDoc
from ..schemas import SharedCardOut
from ..views import shared_card_out

router = APIRouter()

ID_RE = re.compile(r"^[abcdefghjkmnpqrstuvwxyz23456789]{10}$")   # overview 6.1
HEADERS = {"X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-cache"}
PREVIEW_FALLBACK = "/static/img/lofi-happy.jpg"

NOT_FOUND_PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Card not found · Corgift</title>
<link rel="stylesheet" href="/static/css/theme.css">
<link rel="stylesheet" href="/static/css/layout.css">
<link rel="stylesheet" href="/static/css/components.css">
</head>
<body>
<main class="notfound">
<img src="/static/img/lofi-happy.webp" alt="Lofi the corgi" width="200" height="267">
<h1>Lofi can't find that card</h1>
<p>The link may be cut off. Ask your friend to share it again.</p>
<a class="btn btn--primary" href="/new">Start your own gift exchange</a>
</main>
</body>
</html>"""


def _find_card(request: Request, card_id: str) -> CardDoc | None:
    if not ID_RE.match(card_id):
        return None
    return request.app.state.store.get_card(card_id)


def _base_url(request: Request) -> str:
    return (getattr(config, "APP_URL", "") or str(request.base_url)).rstrip("/")


@lru_cache(maxsize=1)
def _index_html() -> str:
    return (config.ROOT / "static" / "index.html").read_text(encoding="utf-8")


def _esc(value: str) -> str:
    return html.escape(value, quote=True)


def page_with_tags(title: str, description: str, image: str, url: str) -> str:
    """index.html with its <title> replaced and link-preview tags added. Every value is escaped."""
    tags = "\n".join([
        f'<meta name="description" content="{_esc(description)}">',
        '<meta name="robots" content="noindex, nofollow">',
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="Corgift">',
        f'<meta property="og:title" content="{_esc(title)}">',
        f'<meta property="og:description" content="{_esc(description)}">',
        f'<meta property="og:image" content="{_esc(image)}">',
        '<meta property="og:image:width" content="900">',
        '<meta property="og:image:height" content="1200">',
        f'<meta property="og:url" content="{_esc(url)}">',
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:title" content="{_esc(title)}">',
        f'<meta name="twitter:description" content="{_esc(description)}">',
        f'<meta name="twitter:image" content="{_esc(image)}">',
    ])
    new_title = f"<title>{_esc(title)}</title>"
    # A function as the replacement, so backslashes in typed text are never read as regex groups.
    page, count = re.subn(r"<title>.*?</title>", lambda _m: new_title, _index_html(),
                          count=1, flags=re.S | re.I)
    if count == 0:
        tags = new_title + "\n" + tags
    return page.replace("</head>", tags + "\n</head>", 1)


@router.get("/api/cards/{card_id}", response_model=SharedCardOut)
def get_card(card_id: str, request: Request) -> SharedCardOut:
    card = _find_card(request, card_id)
    if card is None:
        raise NotFound("We couldn't find that card. The link may be cut off.")
    return shared_card_out(card)


@router.get("/c/{card_id}", response_class=HTMLResponse)
def card_page(card_id: str, request: Request) -> HTMLResponse:
    card = _find_card(request, card_id)
    if card is None:
        return HTMLResponse(NOT_FOUND_PAGE, status_code=404, headers=HEADERS)
    out = shared_card_out(card)
    base = _base_url(request)
    preview = out.image_url.removesuffix(".webp") + ".jpg"
    page = page_with_tags(
        title=f"{out.persona_name} · My Gift Personality on Corgift",
        description=f"“{out.personal_line}” Find your Gift Personality and start a gift "
                    "exchange with Lofi the corgi.",
        image=base + (preview if preview.startswith("/static/img/personas/") else PREVIEW_FALLBACK),
        url=f"{base}/c/{out.card_id}")
    return HTMLResponse(page, headers=HEADERS)


def invite_page(request: Request, exchange_id: str) -> HTMLResponse:
    """The /x/{id} page. Previews show the exchange name and occasion, never member names."""
    exchange = request.app.state.store.get_exchange(exchange_id) if ID_RE.match(exchange_id) else None
    if exchange is None:
        return HTMLResponse(_index_html(), headers=HEADERS)   # the app shows its own "not found"
    base = _base_url(request)
    label = occasion_label(exchange.occasion, exchange.custom_occasion)
    day = f"{exchange.gift_day:%b} {exchange.gift_day.day}"
    page = page_with_tags(
        title=f"Join “{exchange.name}” on Corgift",
        description=f"{label} gift exchange · gift day {day}. Sign in with Google and meet "
                    "Lofi the corgi.",
        image=base + PREVIEW_FALLBACK, url=f"{base}/x/{exchange.id}")
    return HTMLResponse(page, headers=HEADERS)
