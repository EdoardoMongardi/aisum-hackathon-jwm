"""Checks for the no-build frontend in static/. No keys, no network, no browser.

The pure modules (router.js, inapp.js, lib/*.js) run under node; those tests skip when
node is missing. CI has node.
"""
import json
import os
import re
import shutil
import subprocess
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from src.main import app

ROOT = Path(__file__).resolve().parents[1]
STATIC = ROOT / "static"
JS = STATIC / "js"
PRIVACY_LINK = "https://aisum-hackathon.web.app/privacy"
NODE = shutil.which("node")
needs_node = pytest.mark.skipif(NODE is None, reason="node is not installed (CI has it)")


def js_files():
    return sorted(JS.rglob("*.js"))


def run_js(module: str, expr: str):
    """Import static/js/<module> in node; return JSON.stringify(<expr>). `m` is the module."""
    url = (JS / module).as_uri()
    code = f"const m = await import({json.dumps(url)});\nconsole.log(JSON.stringify({expr}));"
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True,
                         text=True, timeout=30, env={**os.environ, "TZ": "America/Los_Angeles"})
    assert out.returncode == 0, out.stderr
    return json.loads(out.stdout)


# --- the shell -------------------------------------------------------------------------

def test_index_html_is_the_app_shell():
    page = (STATIC / "index.html").read_text()
    assert 'name="viewport"' in page
    assert '<div id="app"></div>' in page
    for css in ("theme.css", "layout.css", "components.css"):
        assert f'href="/static/css/{css}"' in page
    assert 'src="/static/js/app.js"' in page
    assert "Sign in with Google" in page and PRIVACY_LINK in page
    assert "apiKey" not in page, "The Firebase config comes from /api/firebase-config, never the HTML."


@pytest.mark.parametrize("path", ["/", "/new", "/x/abcdefgh23"])
def test_app_paths_serve_the_shell(path):
    with TestClient(app) as client:
        page = client.get(path)
    assert page.status_code == 200
    assert '<div id="app"></div>' in page.text and PRIVACY_LINK in page.text


@needs_node
def test_every_js_file_parses(tmp_path):
    for f in js_files():
        copy = tmp_path / (f.stem + ".mjs")   # .mjs: node checks import syntax too
        copy.write_text(f.read_text())
        out = subprocess.run([NODE, "--check", str(copy)], capture_output=True, text=True)
        assert out.returncode == 0, f"{f.relative_to(ROOT)}: {out.stderr}"


def test_only_ui_js_imports_preact():
    for f in js_files():
        if f == JS / "ui.js":
            continue
        assert "unpkg.com" not in f.read_text(), f"{f.relative_to(ROOT)}: import from ui.js instead"


def test_no_text_is_rendered_as_html():
    banned = re.compile(r"dangerouslySetInnerHTML|innerHTML|outerHTML|insertAdjacentHTML|document\.write")
    for f in js_files():
        assert not banned.search(f.read_text()), f"{f.relative_to(ROOT)} turns text into HTML"


def test_sign_in_uses_the_popup_only():
    for f in js_files():
        assert "signInWithRedirect" not in f.read_text(), f"{f.relative_to(ROOT)}: use signInWithPopup"


TAG = re.compile(r"<(?:input|textarea)\b[^>]*>")
NOT_TYPING = ("readonly", 'type="radio"', 'type="checkbox"')


def test_every_typing_box_shows_the_privacy_line():
    """A2: the notice line sits in the same file (and box) as every field people type in.
    Put `readonly` or `type=` first in a tag: the check reads up to the first '>'."""
    for f in sorted((JS / "pages").glob("*.js")):
        text = f.read_text()
        typing = [t for t in TAG.findall(text) if not any(word in t for word in NOT_TYPING)]
        if typing:
            assert "<${NoticeLine}" in text, f"{f.name} has a typing box without the notice line (A2)"


def test_pages_stay_small():
    for f in sorted((JS / "pages").glob("*.js")):
        assert len(f.read_text().splitlines()) <= 200, f"{f.name}: split it into smaller files"


# --- in-app browsers (A3) -----------------------------------------------------------------

IN_APP = {
    "WeChat": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x18002831) NetType/WIFI Language/zh_CN",
    "Instagram": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 307.0.0.34.111 (iPhone15,3; iOS 17_1; en_US; en; scale=3.00; 1290x2796; 532277534)",
    "Facebook": "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UD1A.230803.041; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/119.0.6045.66 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/440.0.0.31.105;]",
    "Messenger": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/440.0;FBDV/iPhone15,2;FBSN/iOS;FBSV/17.0]",
    "LINE": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/13.16.0",
    "TikTok": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_32.5.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/en Region/US",
    "Snapchat": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Snapchat/12.60.0.40 (like Safari/8617.1.17.10.7, panda)",
    "Xiaohongshu": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 discover/8.32 (iPhone; iOS 17.0; Scale/3.00) Resolution/1170*2532 Version/8.32 Build/8320305 Device/(Apple Inc.;iPhone14,5) NetType/WiFi",
    "Weibo": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Weibo (iPhone14,5__weibo__13.11.1__iphone__os17.0)",
    "QQ": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 QQ/9.0.0.611 V1_IPH_SQ_9.0.0_1_APP_A Pixel/1170 Core/WKWebView NetType/WIFI",
}
REAL_BROWSERS = [
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/119.0.6045.109 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.6045.66 Mobile Safari/537.36",
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/120.0 Mobile/15E148 Safari/605.1.15",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36",
]


@needs_node
def test_in_app_browsers_are_spotted():
    found = run_js("inapp.js", f"Object.entries({json.dumps(IN_APP)}).map(([k, ua]) => [k, m.detectInApp(ua)])")
    for name, result in found:
        assert result is not None and result["app"] == name, name


@needs_node
def test_real_browsers_are_never_flagged():
    got = run_js("inapp.js", f"{json.dumps(REAL_BROWSERS)}.map((ua) => m.detectInApp(ua))")
    assert got == [None] * len(REAL_BROWSERS)


@needs_node
def test_unnamed_webviews_are_spotted():
    uas = ["Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UD1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/119.0 Mobile Safari/537.36",
           "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148"]
    assert run_js("inapp.js", f"{json.dumps(uas)}.map((ua) => m.detectInApp(ua))") == [
        {"app": None, "platform": "android"}, {"app": None, "platform": "ios"}]


@needs_node
def test_copied_link_drops_tracking():
    got = run_js("inapp.js", 'm.canonicalLink("https://corgift.run.app/x/abcdefgh23?utm_source=wechat#top")')
    assert got == "https://corgift.run.app/x/abcdefgh23"


# --- routes, streams, dates -----------------------------------------------------------------

@needs_node
def test_routes():
    paths = ["/", "/new", "/x/abcdefgh23", "/x/abcdefgh23/?utm=1", "/c/k2m3n4p5q6", "/x/", "/nope"]
    assert run_js("router.js", f"{json.dumps(paths)}.map((p) => m.matchRoute(p))") == [
        {"name": "landing", "id": None}, {"name": "create", "id": None},
        {"name": "exchange", "id": "abcdefgh23"}, {"name": "exchange", "id": "abcdefgh23"},
        {"name": "card", "id": "k2m3n4p5q6"}, {"name": "not_found", "id": None},
        {"name": "not_found", "id": None}]


@needs_node
def test_event_stream_parser_keeps_the_unfinished_tail():
    buf = ('data: {"type":"step","text":"Looking for desk gear under $60"}\n\n'
           ': keep-alive\n\n'
           'data: {"type":"done","round":{"number":1}}\r\n\r\n'
           'data: {"type":"st')
    assert run_js("lib/sse.js", f"m.parseSse({json.dumps(buf)})") == {
        "events": [{"type": "step", "text": "Looking for desk gear under $60"},
                   {"type": "done", "round": {"number": 1}}],
        "rest": 'data: {"type":"st'}


@needs_node
def test_dates_never_shift_a_day():
    got = run_js("lib/dates.js", '[m.formatDay("2026-11-11"), m.addDays("2026-12-31", 1), '
                 'm.daysBetween("2026-11-07", "2026-12-12"), m.untilText("2026-11-08", "2026-11-07"), '
                 'm.todayISO(new Date(2026, 10, 7, 23, 30)), '
                 'm.pastKeysEnd(new Date("2026-12-03T20:59:59Z")), m.pastKeysEnd(new Date("2026-12-03T21:00:00Z"))]')
    assert got == ["Wed, Nov 11", "2027-01-01", 35, "tomorrow", "2026-11-07", False, True]



# --- occasions (C2) -------------------------------------------------------------------------

OCCASIONS = [
    {"key": "singles_day", "label": "Singles' Day (11/11)", "suggested_gift_day": "2026-11-11"},
    {"key": "friendsgiving", "label": "Friendsgiving / Thanksgiving", "suggested_gift_day": "2026-11-26"},
    {"key": "christmas", "label": "Christmas", "suggested_gift_day": "2026-12-25"},
    {"key": "custom", "label": "Custom", "suggested_gift_day": None},
]


@needs_node
def test_next_occasion_skips_today_and_custom():
    occ = json.dumps(OCCASIONS)
    got = run_js("lib/occasions.js", f"[m.nextOccasion({occ}, '2026-11-07').key, "
                 f"m.nextOccasion({occ}, '2026-11-11').key, "
                 f"m.pickableOccasions({occ}, '2026-11-11').map((o) => o.key)]")
    assert got == ["singles_day", "friendsgiving", ["friendsgiving", "christmas", "custom"]]
