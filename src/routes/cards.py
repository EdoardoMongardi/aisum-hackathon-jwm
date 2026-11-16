"""Public Gift Personality cards (K4, K5) and the link previews of shared pages.

GET /api/cards/{card_id}   public card data (SharedCardOut), spends nothing
GET /c/{card_id}           the app page with preview tags, so chat apps show the card
invite_page(), app_page()  the same for /x/{id} and "/": A's page routes call them

A preview shows only what its page already makes public. An invite: the campfire name, the
host's first name, the gift day, the budget words and how many are in. A card: its Gift
Personality (name, picture) and the personal line Lofi wrote, which its owner chose to share
(K3, K5); MBTI and zodiac stay on the card page. Never amounts, recipients or answers. A link with ?lang=zh (shared by someone using Chinese) gets Chinese words, the
Chinese picture and <html lang="zh-Hans">. scripts/make_link_previews.py draws the pictures.

The card itself is built by shared_card_out in src/views.py (A), the one home for card responses.
"""
from __future__ import annotations

import html
import re
from dataclasses import dataclass
from datetime import date
from functools import lru_cache
from pathlib import Path

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse

from .. import config
from ..catalog import PERSONA_BY_KEY, PERSONA_ZH
from ..errors import NotFound
from ..models import CardDoc, ExchangeDoc
from ..schemas import SharedCardOut
from ..static_files import fingerprint
from ..views import shared_card_out

router = APIRouter()

ID_RE = re.compile(r"^[abcdefghjkmnpqrstuvwxyz23456789]{10}$")   # overview 6.1
HEADERS = {"X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-cache"}
STATIC = config.ROOT / "static"
OG = "/static/img/og"               # the preview pictures, 1200 x 630
OG_MAX_BYTES = 120 * 1024           # WhatsApp drops big pictures, and small ones load fast
HTML_LANG = {"en": "en", "zh": "zh-Hans"}
OG_LOCALE = {"en": "en_US", "zh": "zh_CN"}

# The Gift Personalities' Chinese names and vibes come from catalog.PERSONA_ZH, one list for
# the server; tests check it matches the page's static/js/i18n/zh-terms.js.
FIND_YOURS = {"en": "Find yours in a quick quiz with Lofi the corgi, then swap gifts with your friends.",
              "zh": "和柯基 Lofi 聊几句，测出你的送礼人格，再和朋友来一场礼物交换。"}
WEEKDAYS_ZH = "一二三四五六日"

NOT_FOUND_PAGE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#0D1130">
<title>Card not found · Corgift</title>
<link rel="icon" href="/static/img/icons/icon-32.png" sizes="32x32" type="image/png">
<link rel="icon" href="/static/img/icons/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/static/img/icons/apple-touch-icon.png">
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


@dataclass(frozen=True)
class Preview:
    """What a chat app shows for a link. Plain text: page_with_tags escapes it."""
    title: str
    description: str
    image: str          # a picture under /static/img/og/
    alt: str
    path: str           # the shared page, e.g. /x/{id}


def link_lang(request: Request) -> str:
    """The language a shared link asks for: ?lang=zh, else English."""
    return "zh" if request.query_params.get("lang") == "zh" else "en"


def app_preview(lang: str) -> Preview:
    if lang == "zh":
        return Preview("Corgift：柯基 Lofi 主持的礼物交换",
                       "一个链接就能发起礼物交换。柯基 Lofi 包办送礼人格测试、抽签和礼物灵感。",
                       f"{OG}/app-zh.jpg", "柯基 Lofi 在篝火边挥手。一个链接，搞定礼物交换。", "/")
    return Preview("Corgift: gift exchanges run by Lofi the corgi",
                   "Start a gift exchange in one link. Lofi the corgi runs the quiz, the lucky draw "
                   "and the gift ideas.",
                   f"{OG}/app-en.jpg", "Lofi the corgi waving by a campfire. Drop one link: Lofi runs "
                   "the gift swap.", "/")


def _plain(text: str) -> str:
    """Typed text on one line: previews have no room for line breaks."""
    return " ".join(text.split())


def _gift_day(day: date, lang: str) -> str:
    if lang == "zh":
        return f"送礼日 {day.month}月{day.day}日 周{WEEKDAYS_ZH[day.weekday()]}"
    return f"Gift day {day:%a, %b} {day.day}"


def _budget(ex: ExchangeDoc, lang: str) -> str:
    """The invitation's budget words: 'From $20' or '$30 each'."""
    if ex.budget_mode == "lucky" and ex.floor is not None:
        return f"预算 ${ex.floor} 起" if lang == "zh" else f"From ${ex.floor}"
    if ex.budget_mode == "classic" and ex.classic_amount is not None:
        return f"每人 ${ex.classic_amount}" if lang == "zh" else f"${ex.classic_amount} each"
    return ""


def _people(count: int, lang: str) -> str:
    if lang == "zh":
        return f"篝火边已有 {count} 位朋友" if count else "第一个位置留给你"
    if count == 0:
        return "Be the first by the fire"
    return f"{count} friend{'' if count == 1 else 's'} by the fire"


def invite_preview(ex: ExchangeDoc, lang: str) -> Preview:
    """Only what the public invitation shows (views.preview_out): nobody else's name."""
    zh = lang == "zh"
    host = _plain(ex.organizer_first_name) or ("朋友" if zh else "A friend")
    name = _plain(ex.name)
    description = " · ".join(p for p in (_gift_day(ex.gift_day, lang), _budget(ex, lang),
                                         _people(ex.member_count, lang)) if p)
    if zh:
        gap = " " if re.search(r"[0-9A-Za-z.]$", host) else ""   # "Mia 邀请你", "小明邀请你"
        return Preview(f"{host}{gap}邀请你加入「{name}」", description, f"{OG}/invite-zh.jpg",
                       "柯基 Lofi 在篝火边挥手：来篝火边坐坐", f"/x/{ex.id}")
    return Preview(f"{host} invites you to {name}", description, f"{OG}/invite-en.jpg",
                   "Lofi the corgi waving by a campfire: Join the campfire", f"/x/{ex.id}")


def card_preview(card: CardDoc, lang: str) -> Preview:
    """The card's Gift Personality and its personal line, which the owner chose to share.
    MBTI and zodiac stay on the card page."""
    persona, zh = PERSONA_BY_KEY.get(card.type), PERSONA_ZH.get(card.type)
    path = f"/c/{card.card_id}"
    line = card.personal_line.strip()
    if persona is None or zh is None:       # a type no longer in the catalog: the app's picture
        app = app_preview(lang)
        title = "你是哪种送礼人格？" if lang == "zh" else "What's your Gift Personality?"
        return Preview(title, card_words(line, "", lang), app.image, app.alt, path)
    if lang == "zh":
        name, vibe, _lane = zh
        return Preview(f"我是「{name}」，你是哪种送礼人格？", card_words(line, vibe, lang),
                       f"{OG}/card-{card.type}-zh.jpg", f"Corgift 送礼人格卡片：{name}", path)
    return Preview(f"I'm {persona.name}. What's your Gift Personality?",
                   card_words(line, persona.vibe, lang),
                   f"{OG}/card-{card.type}-en.jpg", f"The {persona.name} Gift Personality card on Corgift",
                   path)


def card_words(line: str, vibe: str, lang: str) -> str:
    """The preview text: the card's personal line in quotes (its type's vibe if it has none),
    then the invitation to find yours."""
    if lang == "zh":
        lead = f"“{line}”" if line else (f"{vibe}。" if vibe else "")
        return lead + FIND_YOURS["zh"]
    lead = f"“{line}”" if line else (f"{vibe}." if vibe else "")
    return f"{lead} {FIND_YOURS['en']}".strip()


def _find_card(request: Request, card_id: str) -> CardDoc | None:
    if not ID_RE.match(card_id):
        return None
    return request.app.state.store.get_card(card_id)


def _base_url(request: Request) -> str:
    """APP_URL, so a preview deployment's links point at itself; else this request's address."""
    return (getattr(config, "APP_URL", "") or str(request.base_url)).rstrip("/")


def _index_html() -> str:
    path = STATIC / "index.html"
    return _read(str(path), path.stat().st_mtime_ns)


@lru_cache(maxsize=4)
def _read(path: str, mtime_ns: int) -> str:
    """A file's text, read again only when it changes."""
    return Path(path).read_text(encoding="utf-8")


def _version(path: str) -> str:
    """?v= and the picture's fingerprint: chat apps keep a picture for days, so a redrawn one
    needs a new address to show up."""
    file = STATIC / path.removeprefix("/static/")
    try:
        stat = file.stat()
    except OSError:
        return ""
    return "?v=" + fingerprint(str(file), stat.st_size, stat.st_mtime_ns).strip('"')[:12]


def _esc(value: str) -> str:
    return html.escape(value, quote=True)


def _html_start(tag: str, lang: str) -> str:
    """<html> in the page's language, as one schema.org page (QQ reads its itemprop tags)."""
    others = re.sub(r'\s(?:lang|itemscope|itemtype)(?:="[^"]*")?', "", tag[len("<html"):-1])
    return f'<html lang="{HTML_LANG[lang]}"{others} itemscope itemtype="https://schema.org/WebPage">'


def page_with_tags(preview: Preview, lang: str, base: str, *, noindex: bool = True) -> str:
    """index.html with the preview's title, description, link-preview tags and language.
    Every value is escaped: campfire names come from users."""
    image = _esc(base + preview.image + _version(preview.image))
    url = _esc(base + preview.path + ("?lang=zh" if lang == "zh" else ""))
    title, description, alt = _esc(preview.title), _esc(preview.description), _esc(preview.alt)
    tags = "\n".join(t for t in (
        '<meta name="robots" content="noindex, nofollow">' if noindex else "",
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="Corgift">',
        f'<meta property="og:locale" content="{OG_LOCALE[lang]}">',
        f'<meta property="og:title" content="{title}">',
        f'<meta property="og:description" content="{description}">',
        f'<meta property="og:url" content="{url}">',
        f'<meta property="og:image" content="{image}">',
        '<meta property="og:image:type" content="image/jpeg">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        f'<meta property="og:image:alt" content="{alt}">',
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:title" content="{title}">',
        f'<meta name="twitter:description" content="{description}">',
        f'<meta name="twitter:image" content="{image}">',
        f'<meta name="twitter:image:alt" content="{alt}">',
        # Microdata: QQ reads these, and WeChat may fall back to them.
        f'<meta itemprop="name" content="{title}">',
        f'<meta itemprop="description" content="{description}">',
        f'<meta itemprop="image" content="{image}">',
    ) if t)
    # Functions as replacements, so backslashes in typed text are never read as regex groups.
    page = re.sub(r"<html\b[^>]*>", lambda m: _html_start(m.group(0), lang), _index_html(),
                  count=1, flags=re.I)
    new_title = f"<title>{title}</title>"
    page, titled = re.subn(r"<title>.*?</title>", lambda _m: new_title, page, count=1, flags=re.S | re.I)
    new_description = f'<meta name="description" content="{description}">'
    page, described = re.subn(r'<meta\s+name="description"[^>]*>', lambda _m: new_description, page,
                              count=1, flags=re.I)
    head = ("" if titled else new_title + "\n") + ("" if described else new_description + "\n") + tags
    return page.replace("</head>", head + "\n</head>", 1)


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
    lang = link_lang(request)
    return HTMLResponse(page_with_tags(card_preview(card, lang), lang, _base_url(request)),
                        headers=HEADERS)


def invite_page(request: Request, exchange_id: str) -> HTMLResponse:
    """The /x/{id} page: the app, with a preview of the invitation."""
    exchange = request.app.state.store.get_exchange(exchange_id) if ID_RE.match(exchange_id) else None
    if exchange is None or exchange.solo:   # a "just me" campfire isn't an invitation either
        return HTMLResponse(_index_html(), headers=HEADERS)   # the app shows its own "not found"
    lang = link_lang(request)
    return HTMLResponse(page_with_tags(invite_preview(exchange, lang), lang, _base_url(request)),
                        headers=HEADERS)


def app_page(request: Request) -> HTMLResponse:
    """The "/" page: the app with its own preview. Search engines may list it, unlike shared links."""
    lang = link_lang(request)
    return HTMLResponse(page_with_tags(app_preview(lang), lang, _base_url(request), noindex=False),
                        headers={"Cache-Control": "no-cache"})
