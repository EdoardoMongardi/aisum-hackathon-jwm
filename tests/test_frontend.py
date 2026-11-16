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


def test_shares_send_a_link_or_a_picture_never_text():
    """WeChat refuses shared text, and apps keep only one part of a picture sent with text, so
    the share menu only ever gets a link alone or a picture alone (lib/clipboard.js)."""
    calls = []
    for f in js_files():
        if "vendor" in f.parts:
            continue
        for m in re.finditer(r"navigator\.share\(([^)]*)\)", f.read_text()):
            calls.append((f.relative_to(JS).as_posix(), " ".join(m.group(1).split())))
    assert sorted(calls) == [("lib/clipboard.js", "{ files: [file] }"), ("lib/clipboard.js", "{ url }")]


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



# --- create form and ladders (C3) -------------------------------------------------------------

FORM = {"name": "4th Floor Weinstein", "occasion": "singles_day", "custom": "", "gift_day": "2026-11-11",
        "style": "in_person", "mode": "lucky", "floor": "20", "classic": "30", "takesPart": True}
LIMITS = {"floorMin": 5, "floorMax": 100, "classicMin": 5, "classicMax": 300}


@needs_node
def test_create_form_rules():
    cases = {
        "ok": FORM,
        "no_name": {**FORM, "name": "  "},
        "today": {**FORM, "gift_day": "2026-11-07"},
        "floor_low": {**FORM, "floor": "4"},
        "floor_cents": {**FORM, "floor": "20.5"},
        "classic_high": {**FORM, "mode": "classic", "classic": "301"},
        "custom_long": {**FORM, "occasion": "custom", "custom": "x" * 41},
    }
    got = run_js("lib/forms.js", f"Object.fromEntries(Object.entries({json.dumps(cases)}).map("
                 f"([k, f]) => [k, Object.keys(m.checkCreate(f, '2026-11-07', {json.dumps(LIMITS)}))]))")
    assert got == {"ok": [], "no_name": ["name"], "today": ["gift_day"], "floor_low": ["floor"],
                   "floor_cents": ["floor"], "classic_high": ["classic"], "custom_long": ["custom"]}


@needs_node
def test_create_body_fits_the_api_model():
    from src.schemas import CreateExchangeIn
    forms = [FORM, {**FORM, "mode": "classic", "occasion": "custom", "custom": "  "}]
    bodies = run_js("lib/forms.js", f"{json.dumps(forms)}.map((f) => m.toCreateBody(f, 'America/Los_Angeles'))")
    lucky, classic = (CreateExchangeIn.model_validate(b) for b in bodies)
    assert (lucky.floor, lucky.classic_amount, lucky.custom_occasion) == (20, None, None)
    assert (classic.floor, classic.classic_amount, classic.custom_occasion) == (None, 30, None)


@needs_node
def test_create_warnings():
    mailing_soon = {**FORM, "style": "mailing", "gift_day": "2026-11-13"}
    after_wrap_up = {**FORM, "gift_day": "2026-12-12"}
    got = run_js("lib/forms.js", f"[m.createWarnings({json.dumps(mailing_soon)}, '2026-11-07'), "
                 f"m.createWarnings({json.dumps(after_wrap_up)}, '2026-11-07'), "
                 f"m.createWarnings({json.dumps(FORM)}, '2026-11-01')]")
    assert got == [["Heads up: online orders may not arrive in time."],
                   ["Corgift wraps up Dec 3: draw by Dec 2 so Lofi can pick gifts."], []]


@needs_node
def test_ladder_preview_matches_the_server():
    from src.domain.draw import LADDER_MULTIPLIERS, ladder_tops
    floors = list(range(5, 101))
    got = run_js("lib/ladders.js", f"{json.dumps(floors)}.map((f) => m.ladderTops(f, {json.dumps(LADDER_MULTIPLIERS)}))")
    assert got == [ladder_tops(f) for f in floors]


@needs_node
def test_group_lines():
    tiers = [{"name": "golden", "amount": 100, "count": 1}, {"name": "silver", "amount": 45, "count": 2},
             {"name": "puppy", "amount": 20, "count": 4}]
    classic = {"ladder": "classic", "draw_amount": 20, "budget": {"mode": "lucky", "floor": 20, "classic_amount": None}}
    got = run_js("lib/ladders.js", f'[m.tiersLine({json.dumps(tiers)}, 3), m.groupResult({{ladder: "spicy"}}), '
                 f'm.groupResult({json.dumps(classic)})]')
    assert got == ["1 × $100 · 2 × $45 · 4 × $20 · 3 tickets left", "Your group went Spicy",
                   "Your group went Classic: everyone gives $20"]


@needs_node
def test_a_budget_pick_means_up_to_that_ladder():
    picks = run_js("lib/ladders.js", '["chill", "spicy", "wild"].map((p) => m.pickToVote(p))')
    assert picks == [{"chill": True, "spicy": False, "wild": False},
                     {"chill": True, "spicy": True, "wild": False},
                     {"chill": True, "spicy": True, "wild": True}]
    saved = [{"chill": True, "spicy": True, "wild": False},
             {"chill": False, "spicy": False, "wild": False},   # an old "none" vote
             {"chill": True, "spicy": False, "wild": True},     # old ticks out of order
             None]                                              # no vote yet
    got = run_js("lib/ladders.js", f"{json.dumps(saved)}.map((v) => m.voteToPick(v))")
    assert got == ["spicy", "chill", "wild", None]



# --- the exchange page's steps (C4) -----------------------------------------------------------

TICKED_NONE = {"chill": False, "spicy": False, "wild": False}


def exchange(status="open", mode="lucky", ladder=None, **me):
    """The parts of ExchangeOut that pickStep reads."""
    mine = {"participates": True, "vote": None, "quiz_done": False, "card": None, "in_draw": False,
            "ticket": None, "amount": None}
    mine.update(me)
    return {"status": status, "ladder": ladder, "budget": {"mode": mode, "floor": 20}, "me": mine}


SILVER = {"tier": "silver", "amount": 45}
SEEN = {"revealSeen": True}
STEPS = [
    ("lofi's welcome comes first", exchange(), {}, "intro"),
    ("then the chat", exchange(), {"chatting": True}, "quiz"),
    ("classic starts with the welcome too", exchange(mode="classic"), {}, "intro"),
    ("the budget question lives in the chat", exchange(vote=TICKED_NONE), {}, "intro"),
    ("the card shows right after the quiz", exchange(vote=TICKED_NONE), {"cardJustMade": {"type": "gym_rat"}}, "card"),
    ("waiting room", exchange(vote=TICKED_NONE, quiz_done=True), {}, "waiting"),
    ("finished the chat but never voted", exchange(quiz_done=True), {}, "vote"),
    ("classic needs no vote", exchange(mode="classic", quiz_done=True), {}, "waiting"),
    ("changing the vote", exchange(vote=TICKED_NONE, quiz_done=True), {"changingVote": True}, "vote"),
    ("organizer not taking part", exchange(participates=False), {}, "waiting"),
    ("not in the draw", exchange(status="drawn", ladder="spicy"), {}, "observer"),
    ("everyone hatches first", exchange(status="drawn", ladder="spicy", in_draw=True), {}, "reveal"),
    ("pick a ticket", exchange(status="drawn", ladder="spicy", in_draw=True), SEEN, "pile"),
    ("scratch it", exchange(status="drawn", ladder="spicy", in_draw=True, ticket=SILVER), SEEN, "scratch"),
    ("then the recipient", exchange(status="drawn", ladder="spicy", in_draw=True, ticket=SILVER), {**SEEN, "scratched": True}, "recipient"),
    ("classic skips tickets", exchange(status="drawn", ladder="classic", in_draw=True, amount=20), SEEN, "recipient"),
    ("the back arrow returns to the fire", exchange(status="drawn", ladder="spicy", in_draw=True, ticket=SILVER),
     {**SEEN, "scratched": True, "atFire": True}, "reveal"),
    ("get my card goes straight into the chat", {**exchange(mode="classic"), "solo": True}, {}, "quiz"),
    ("get my card ends on its own screen", {**exchange(mode="classic", quiz_done=True), "solo": True}, {}, "solo"),
    ("right after the chat too", {**exchange(mode="classic"), "solo": True}, {"cardJustMade": {"type": "gym_rat"}}, "solo"),
    ("get my card never asks for a vote", {**exchange(quiz_done=True), "solo": True}, {"changingVote": True}, "solo"),
    ("or shows the waiting room", {**exchange(participates=False), "solo": True}, {}, "quiz"),
    ("or a draw", {**exchange(status="drawn", ladder="spicy", in_draw=True), "solo": True}, SEEN, "quiz"),
]


@needs_node
@pytest.mark.parametrize("name,ex,local,step", STEPS, ids=[s[0] for s in STEPS])
def test_pick_step(name, ex, local, step):
    assert run_js("lib/steps.js", f"m.pickStep({json.dumps(ex)}, {json.dumps(local)})") == step


# --- Get my card ---------------------------------------------------------------------------------

@needs_node
def test_what_lofi_offers_under_a_shared_card():
    cases = [{"signedIn": False, "cardId": "abc"},                         # what the page passes
             {"signedIn": False, "mine": {"card_id": "xyz"}, "cardId": "abc"},  # left from before
             {"signedIn": True, "cardId": "abc"},                          # still asking
             {"signedIn": True, "mine": None, "cardId": "abc"},
             {"signedIn": True, "mine": {"card_id": "abc"}, "cardId": "abc"},
             {"signedIn": True, "mine": {"card_id": "xyz"}, "cardId": "abc"}]
    got = run_js("lib/cardask.js", f"{json.dumps(cases)}.map(m.cardAsk)")
    assert got == ["get", "get", "wait", "get", "start", "see"]


@needs_node
def test_get_my_card_opens_your_card_or_your_chat():
    got = run_js("lib/cardask.js", """await (async () => {
      const calls = [];
      const api = (mine) => ({
        get: async (path) => { calls.push(['get', path]); return mine; },
        post: async (path, body) => { calls.push(['post', path, body]); return {exchange_id: 'solo234567'}; },
      });
      return [await m.myCardPath(api({card: {card_id: 'mine234567'}}), 'Asia/Shanghai'),
              await m.myCardPath(api(null), 'Asia/Shanghai'), calls];
    })()""")
    assert got == ["/c/mine234567", "/x/solo234567",
                   [["get", "/api/me/card"], ["get", "/api/me/card"],
                    ["post", "/api/me/solo", {"timezone": "Asia/Shanghai"}]]]


@needs_node
def test_the_shared_card_page_offers_get_my_card():
    """What Lofi offers under a shared card for each visitor, and Get my card carrying on after
    the sign-in remounts the page (app.js keys pages by who's signed in)."""
    program = r"""
import {assert, fixture, content} from './tests/frontend_harness.mjs';
const named = (name) => ({[name]: function () {}})[name];
// The components a template draws, with their props: htm keeps both as template values.
function find(node, name, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (Array.isArray(node)) { node.forEach((n) => find(n, name, out)); return out; }
  (node.values || []).forEach((v, i) => {
    if (typeof v === 'function' && v.name === name && node.strings[i].trimEnd().endsWith('<')) {
      const props = {};
      for (let j = i + 1; j < node.values.length; j++) {
        const m = node.strings[j].match(/(\w+)=\s*$/);
        if (!m) break;
        props[m[1]] = node.values[j];
      }
      out.push({fn: v, props, attrs: node.strings[i + 1]});
    }
    find(v, name, out);
  });
  return out;
}
const f = fixture();
let user = null, meCard = null, lookupFails = false, makeSolo = async () => ({exchange_id: 'solo234567'});
const calls = [], navs = [];
let at = '/c/abc';                                // where the visitor is now
const api = {
  get: async (path) => {
    calls.push(path);
    if (path === '/api/me/card') { if (lookupFails) throw new Error('offline'); return meCard; }
    if (path === '/api/cards/gone') throw Object.assign(new Error('not here'), {code: 'NOT_FOUND'});
    return {card_id: path.split('/').pop(), type: 'gym_rat'};
  },
  post: async (path) => { calls.push(path); return makeSolo(); },
};
const {CardPage} = await f.module('static/js/pages/cardpage.js', {
  '../api.js': {api},
  '../router.js': {navigate: (path, opts = {}) => navs.push([path, Boolean(opts.replace)]), currentPath: () => at},
  '../components/index.js': {CardShare: named('CardShare'), PersonaCard: named('PersonaCard')},
  '../lib/dates.js': {timeZone: () => 'Asia/Shanghai'},
  '../lib/i18n.js': {t: (s) => s},
  './hooks.js': {personaFor: () => null, useAuth: () => ({ready: true, user}), useMeta: () => ({meta: null})},
  './shared.js': {Button: named('Button'), ErrorBox: named('ErrorBox'), Link: named('Link'),
                  Loading: named('Loading'), Screen: named('Screen')},
  './signin.js': {SignInButton: named('SignInButton')},
});
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
// A fresh page (as after a sign-in, which remounts it), once its requests have answered.
async function visit(id = 'abc') {
  f.reset(); calls.length = 0;
  f.render(CardPage, {id}); f.flush(); await tick(); await tick();
  return f.render(CardPage, {id});
}
// Lofi's panel: what he asks, and its buttons (with Get my card drawn too).
function lofi(page) {
  const [ask] = find(page, 'LofiAsk');
  const view = ask.fn(ask.props);
  const [get] = find(view, 'GetMyCard');
  const inner = get ? get.fn(get.props) : null;
  return {ask: ask.props.ask, progress: ask.props.progress, view, inner,
          buttons: [...find(view, 'Button'), ...find(inner, 'Button')], signIn: find(inner, 'SignInButton')};
}

// Signed out: Get my card is the Google sign-in and the one ember button; no "my card" request.
const first = await visit();
assert.equal(find(first, 'CardShare')[0].props.quiet, true);   // the share bar stays quiet
let shown = lofi(first);
assert.equal(shown.ask, 'get');
assert.deepEqual(calls, ['/api/cards/abc']);
assert.equal(shown.buttons.length, 0);
assert.equal(shown.signIn.length, 1);
assert.match(shown.signIn[0].attrs, /label="Get my card"/);

// Signed in with no card yet, with this card, or with another card: one ember button each.
user = {uid: 'u1'};
shown = lofi(await visit());
assert.equal(shown.ask, 'get');
assert.equal(shown.buttons.length, 1);
assert.match(content(shown.inner), /Get my card/);
meCard = {card: {card_id: 'abc'}};
shown = lofi(await visit());
assert.equal(shown.ask, 'start');
assert.equal(shown.buttons.length, 1);
assert.match(content(shown.view), /Start a gift exchange with this card/);
meCard = {card: {card_id: 'xyz'}};
shown = lofi(await visit());
assert.equal(shown.ask, 'see');
assert.equal(shown.buttons.length, 1);
assert.match(content(shown.view), /See my card/);

// A card that isn't here: the same Get my card, and a way into an exchange.
user = null; meCard = null;
const gone = await visit('gone');
assert.equal(find(gone, 'Screen').length, 1);
assert.equal(find(gone, 'Screen')[0].props.startOwn, false);   // its own ember button would be a second one
assert.equal(find(gone, 'GetMyCard').length, 1);
assert.equal(find(gone, 'OrStart').length, 1);

// Signed out, Get my card: the sign-in remounts the page, then the old page's tap carries on.
const onSignedIn = lofi(await visit()).signIn[0].props.onSignedIn;
user = {uid: 'u1'};
let release;
makeSolo = () => new Promise((resolve) => { release = resolve; });
f.reset(); calls.length = 0;
f.render(CardPage, {id: 'abc'});                  // the sign-in remounts the page: the new one draws first,
navs.length = 0;
const carrying = onSignedIn();                    // then the old page's callback runs,
f.flush(); await tick(); await tick();            // then the new page's effects (Preact runs them after paint)
shown = lofi(f.render(CardPage, {id: 'abc'}));
assert.equal(shown.ask, 'get');
assert.equal(shown.progress.busy, true);          // the page that came back shows Lofi getting ready
release({exchange_id: 'solo234567'});
await carrying;
assert.deepEqual(navs, [['/x/solo234567', false]]);

// When making the card fails, the page that came back says why.
await visit();
makeSolo = async () => {
  throw Object.assign(new Error('Lots of people at once! Try again in a moment.'), {code: 'BUSY'});
};
await onSignedIn();
shown = lofi(f.render(CardPage, {id: 'abc'}));
assert.equal(shown.ask, 'get');
assert.equal(shown.progress.busy, false);
assert.match(shown.progress.error.message, /Lots of people at once/);

// It stays on Get my card even when the page knows you have a card, so its error still shows.
meCard = {card: {card_id: 'xyz'}};
await visit();
lookupFails = true;
await onSignedIn();
lookupFails = false;
shown = lofi(f.render(CardPage, {id: 'abc'}));
assert.equal(shown.ask, 'get');
assert.match(shown.progress.error.message, /offline/);
assert.equal(lofi(await visit()).progress.error, null);   // leaving the page drops it

// Signing in from your own card: you stay on it, with no second copy in Back.
meCard = {card: {card_id: 'abc'}};
navs.length = 0;
at = '/c/abc/';                                   // the same card, with a trailing slash
await onSignedIn();
at = '/c/abc';
assert.deepEqual(navs, [['/c/abc', true]]);

// Leaving mid-way: the answer that comes late doesn't pull you back, and no other card shows it.
meCard = null; navs.length = 0;
makeSolo = () => new Promise((resolve) => { release = resolve; });
const tapped = lofi(await visit('abc')).buttons[0].props.onClick();
at = '/c/xyz';
shown = lofi(await visit('xyz'));
assert.equal(shown.progress.busy, false);         // another card's page isn't "getting ready"
release({exchange_id: 'solo234567'});
await tapped;
assert.deepEqual(navs, []);
makeSolo = async () => { throw new Error('offline'); };
at = '/c/abc';
const failing = lofi(await visit('abc')).buttons[0].props.onClick();
at = '/';
f.reset();                                        // you leave for Home before it fails
await failing;
at = '/c/abc';
assert.equal(lofi(await visit('abc')).progress.error, null);   // not under the card you left
at = '/c/xyz';
assert.equal(lofi(await visit('xyz')).progress.error, null);   // nor under another

// A tap on one card, then another on a second card: the older answer, late or failed, can't
// undo the newer one.
for (const late of [(resolve) => resolve({exchange_id: 'solo111111'}), (resolve, reject) => reject(new Error('offline'))]) {
  const waiting = [];
  makeSolo = () => new Promise((resolve, reject) => { waiting.push([resolve, reject]); });
  navs.length = 0;
  at = '/c/abc';
  const older = lofi(await visit('abc')).buttons[0].props.onClick();
  await tick(); await tick();
  at = '/c/xyz';
  const newer = lofi(await visit('xyz')).buttons[0].props.onClick();
  await tick(); await tick();
  late(...waiting[0]);
  await older;
  assert.equal(lofi(f.render(CardPage, {id: 'xyz'})).progress.busy, true);   // still getting ready
  waiting[1][0]({exchange_id: 'solo222222'});
  await newer;
  assert.deepEqual(navs, [['/x/solo222222', false]]);
}
console.log('card page passed');
"""
    out = subprocess.run([NODE, '--experimental-vm-modules', '--input-type=module', '-e', program],
                         cwd=ROOT, capture_output=True, text=True, timeout=15)
    assert out.returncode == 0, out.stderr
    assert 'card page passed' in out.stdout


def test_a_solo_campfire_ends_on_its_own_screen():
    assert "solo: () => html`<${SoloView}" in (JS / "pages" / "exchange.js").read_text()
    end = (JS / "pages" / "solo.js").read_text()
    assert "Start a gift exchange with this card" in end
    assert "<${CardShare} card=${mine} quiet=${true} />" in end


@needs_node
def test_a_campfire_waits_until_it_knows_who_you_are():
    """On a reload, sign-in takes a moment to come back. Until it does, the campfire page asks
    nothing: a member would look like a visitor, and a just-me campfire's invitation is "not
    found", so the page would flash "We can't find this exchange"."""
    program = r"""
import {assert, fixture} from './tests/frontend_harness.mjs';
const named = (name) => ({[name]: function () {}})[name];
const f = fixture();
let auth = {ready: false, user: null};
const asked = [], polls = [];
const {ExchangePage} = await f.module('static/js/pages/exchange.js', {
  '../components/track.js': {track() {}},
  '../api.js': {api: {get: async (path) => { asked.push(path); return {exchange_id: 'abc', name: 'Dorm 4B'}; }}},
  '../router.js': {navigate() {}},
  '../lib/steps.js': {pickStep: () => 'intro'},
  '../lib/i18n.js': {t: (s) => s},
  './hooks.js': {readFlag: () => false, writeFlag() {}, useAuth: () => auth, usePolling: (load) => polls.push(load)},
  './shared.js': {ErrorBox: named('ErrorBox'), Loading: named('Loading')},
  './closed.js': {Closed: named('Closed')},
  './preview.js': {PreviewView: named('PreviewView')},
  './intro.js': {IntroView: named('IntroView')},
  './vote.js': {VoteStep: named('VoteStep')},
  './reuse.js': {QuizOrReuse: named('QuizOrReuse')},
  './waiting.js': {CardView: named('CardView'), WaitingView: named('WaitingView')},
  './drawnight.js': {ObserverView: named('ObserverView'), PileView: named('PileView'),
                     RevealView: named('RevealView'), Scratch: named('Scratch')},
  './recipient.js': {Recipient: named('Recipient')},
  './solo.js': {SoloView: named('SoloView')},
});
f.render(ExchangePage, {id: 'abc'});
await polls.at(-1)();
assert.deepEqual(asked, []);                      // sign-in isn't back yet: nothing asked
auth = {ready: true, user: null};                 // it's back, and nobody is signed in
f.render(ExchangePage, {id: 'abc'});
await polls.at(-1)();
assert.deepEqual(asked, ['/api/exchanges/abc/preview']);
console.log('campfire waits');
"""
    out = subprocess.run([NODE, '--experimental-vm-modules', '--input-type=module', '-e', program],
                         cwd=ROOT, capture_output=True, text=True, timeout=15)
    assert out.returncode == 0, out.stderr
    assert 'campfire waits' in out.stdout


def test_share_bars_by_the_fire_are_quiet_only_beside_lofis_button():
    # One ember button per screen. Lofi shows his own in the intro (the chat button) and for a host
    # once everyone's ready (hold to draw), so the Invite and My card panels' share bars are quiet
    # there. A host still waiting, or a guest who's done, has none of his: Send link is the ember one.
    # (tests/share_behavior.mjs checks that GroupTools passes quiet on to both share bars.)
    assert "actions=${{ replay: again }} quiet=${true} />" in (JS / "pages" / "intro.js").read_text()
    assert "actions=${{ budget: onChangeVote }} quiet=${ready} />" in (JS / "pages" / "organizer.js").read_text()
    assert "quiet=" not in (JS / "pages" / "waiting.js").read_text()


def test_the_qr_code_library_loads_only_for_a_picture():
    # Every page loads the components index, so a plain import would fetch the QR code library
    # (27 KB, and too new for iOS 13) on every first visit. It loads with the first picture.
    for f in JS.rglob("*.js"):
        text = f.read_text()
        assert not re.search(r"from\s+['\"][^'\"]*/qr\.js['\"]", text), f"{f.name} imports the QR code library up front"
        if f.name != "qr.js":      # only qr.js, which loads late itself, may import uqr
            assert not re.search(r"from\s+['\"][^'\"]*/uqr\.js['\"]", text), f"{f.name} imports uqr up front"
    assert "import('./qr.js')" in (JS / "components" / "shareArt.js").read_text()


def test_lofi_remembers_a_card_made_alone():
    page = (JS / "pages" / "reuse.js").read_text()
    alone = page.index("offer.solo")
    # A card made alone gets its own line; any other card still names its campfire.
    assert alone < page.index("You made your {persona} card with me.") < page.index("from {campfire}")
    # ...and that line goes with offer.solo being true, not false.
    assert re.search(r"(?<![!\w.])offer\.solo\s*\?\s*t\('I remember you! You made your \{persona\} card with me\.'", page)


GET_MY_CARD_LINES = [
    "What's your Gift Personality?",
    "Chat with me for a few minutes and get your own card. Bring it to your next gift swap.",
    "Get my card", "Or start a gift exchange", "This one is yours!",
    "Start a gift exchange and I'll bring this card along, so you skip the questions.",
    "Start a gift exchange with this card", "You have your own card already",
    "Open yours, or start a gift exchange and bring it along.", "See my card",
    "The link may be cut off. Want your own card instead?",
    "Bring it to a gift exchange. I'll remember it, so you skip the questions.",
    "I remember you! You made your {persona} card with me.",
    "Friends who open your card can get their own. It shows your Gift Personality and my line about you, never your answers.",
]


GET_MY_CARD_PAGES = ["cardpage.js", "solo.js", "reuse.js", "cardstep.js"]
SHOWN = re.compile(r"""\bt\(\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)")|label="([^"]+)(?=")""")


@needs_node
def test_get_my_card_reads_in_chinese():
    # Every line these pages show: in t(...) or a sign-in button's label="...", not just in a comment.
    shown = {next(g for g in m.groups() if g is not None).replace("\\'", "'").replace('\\"', '"')
             for name in GET_MY_CARD_PAGES for m in SHOWN.finditer((JS / "pages" / name).read_text())}
    assert [line for line in GET_MY_CARD_LINES if line not in shown] == []
    # Each one in Chinese: Chinese words (not the English pasted in), with every {placeholder} kept.
    zh = run_js("i18n/zh.js", f"Object.fromEntries({json.dumps(sorted(shown))}.map((k) => [k, m.default[k]]))")
    wrong = [line for line in sorted(shown)
             if not isinstance(zh.get(line), str) or not re.search("[\u4e00-\u9fff]", zh[line])
             or any(p not in zh[line] for p in re.findall(r"\{\w+\}", line))]
    assert wrong == []


@needs_node
def test_get_my_card_server_messages_read_in_chinese():
    lines = ["Corgift wraps up on Dec 3, so new cards are closed. Thanks for playing!",
             "We couldn't find your card chat. Try again?"]
    assert all(line in (ROOT / "src" / "routes" / "me.py").read_text() for line in lines)
    missing = run_js("i18n/zh.js", f"{json.dumps(lines)}.filter((k) => typeof m.default[k] !== 'string')")
    assert missing == []


@needs_node
def test_who_has_finished():
    members = [
        {"ref": "a", "first_name": "Lily", "is_me": True, "is_organizer": True, "voted": True, "quiz_done": True},
        {"ref": "b", "first_name": "Max", "is_me": False, "is_organizer": False, "voted": False, "quiz_done": True},
        {"ref": "c", "first_name": "lily", "is_me": False, "is_organizer": False, "voted": True, "quiz_done": False},
    ]
    ex = {"budget": {"mode": "lucky"}, "members": members, "me": {"participates": True}}
    got = run_js("lib/steps.js", f"(() => {{ const ex = {json.dumps(ex)}; return ["
                 "ex.members.map((x) => m.isFinished(ex, x)), ex.members.map((x) => m.missingText(ex, x)), "
                 "m.duplicateNames(ex.members), "
                 "m.participants({...ex, me: {participates: false}}).map((x) => x.ref)]; })()")
    assert got == [[True, False, False], ["ready", "needs vote", "needs quiz"], ["lily"], ["b", "c"]]


@needs_node
def test_invite_and_draw_by():
    ex = {"name": "4th Floor", "occasion_label": "Singles' Day (11/11)", "gift_day": "2026-12-12", "style": "mailing"}
    got = run_js("lib/text.js", f"(() => {{ const ex = {json.dumps(ex)}; return [m.inviteText(ex, 'https://x.test/x/abc'), "
                 "m.drawByDay(ex), m.drawByDay({...ex, gift_day: '2026-11-11', style: 'in_person'}), "
                 "m.budgetLine({mode: 'lucky', floor: 20}), m.budgetLine({mode: 'classic', classic_amount: 30})]; })()")
    assert "https://x.test/x/abc" in got[0] and "Safari or Chrome" in got[0] and "Sat, Dec 12" in got[0]
    assert got[1:] == ["2026-12-02", "2026-11-08",
                       "The smallest budget is $20. You'll vote privately on how wild it can get.",
                       "Everyone gives $30."]



# --- errors everywhere (C7) -------------------------------------------------------------------

def test_pages_that_call_the_api_show_errors():
    for f in sorted((JS / "pages").glob("*.js")):
        if f.name == "hooks.js":   # hooks hand errors back to the page that uses them
            continue
        text = f.read_text()
        if re.search(r"\bapi\.(get|post|put|patch|del|stream)\(", text):
            assert "ErrorBox" in text, f"{f.name} calls the API but never shows an error"


def test_app_shows_an_offline_banner():
    assert "<${OfflineBanner} />" in (JS / "app.js").read_text()


@needs_node
def test_api_retries_busy_once_but_never_repeats_model_calls():
    source = (JS / 'api.js').read_text().replace(
        "import { getToken } from './auth.js';", "const getToken = async () => 'test-token';"
    ).replace("'./lib/sse.js'", json.dumps((JS / 'lib/sse.js').as_uri()))
    code = f"""
const m = await import('data:text/javascript;base64,' + Buffer.from({json.dumps(source)}).toString('base64'));
let calls = 0;
globalThis.fetch = async (_path, init) => {{
  calls++;
  if (init.headers.Authorization !== 'Bearer test-token') throw Error('missing token');
  return new Response(JSON.stringify({{error: {{code: 'BUSY', message: 'Try later'}}}}), {{status: 503}});
}};
const result = [];
for (const path of ['/api/exchanges/a/draw', '/api/exchanges/a/quiz', '/api/exchanges/a/questions']) {{
  calls = 0;
  try {{ await m.api.post(path, {{}}); }} catch (e) {{ result.push([calls, e.status, e.code]); }}
}}
calls = 0;
try {{ await m.api.stream('/api/exchanges/a/rounds', {{}}, () => {{}}); }} catch (e) {{ result.push([calls, e.status, e.code]); }}
console.log(JSON.stringify(result));
"""
    out = subprocess.run([NODE, '--input-type=module', '-e', code], capture_output=True,
                         text=True, timeout=15)
    assert out.returncode == 0, out.stderr
    assert json.loads(out.stdout) == [[2, 503, 'BUSY'], [1, 503, 'BUSY'],
                                    [1, 503, 'BUSY'], [1, 503, 'BUSY']]


@needs_node
def test_api_stream_reads_fragmented_events_and_preserves_server_errors():
    source = (JS / 'api.js').read_text().replace(
        "import { getToken } from './auth.js';", "const getToken = async () => null;"
    ).replace("'./lib/sse.js'", json.dumps((JS / 'lib/sse.js').as_uri()))
    code = f"""
const m = await import('data:text/javascript;base64,' + Buffer.from({json.dumps(source)}).toString('base64'));
const enc = new TextEncoder();
let calls = 0;
globalThis.fetch = async () => {{
  calls++;
  const data = calls === 1
    ? 'data: {{"type":"step","text":"Finding gifts"}}\\r\\n\\r\\ndata: {{"type":"done","round":{{"number":1}}}}\\n\\n'
    : 'data: {{"type":"error","code":"NO_GIFTS_FOUND","message":"No gifts fit"}}\\n\\n';
  const bytes = enc.encode(data);
  return new Response(new ReadableStream({{start(c) {{
    for (let i = 0; i < bytes.length; i += 3) c.enqueue(bytes.slice(i, i + 3));
    c.close();
  }}}}), {{headers: {{'Content-Type': 'text/event-stream'}}}});
}};
const events = [];
const round = await m.api.stream('/rounds', {{}}, e => events.push(e.type));
let failure;
try {{ await m.api.stream('/rounds', {{}}, () => {{}}); }} catch(e) {{ failure = [e.code, e.message]; }}
console.log(JSON.stringify({{round, events, failure, calls}}));
"""
    out = subprocess.run([NODE, '--input-type=module', '-e', code], capture_output=True,
                         text=True, timeout=15)
    assert out.returncode == 0, out.stderr
    assert json.loads(out.stdout) == {'round': {'number': 1}, 'events': ['step', 'done'],
                                    'failure': ['NO_GIFTS_FOUND', 'No gifts fit'], 'calls': 2}



# --- organizer reminder (C13) ------------------------------------------------------------------

@needs_node
def test_reminder_names_nobody():
    ex = json.dumps({"name": "4th Floor"})
    got = run_js("lib/reminder.js", f"[m.reminderText({ex}, 'https://x.test/x/abc', 2), m.reminderText({ex}, 'L', 0)]")
    assert "2 of us still need" in got[0] and got[0].endswith("https://x.test/x/abc")
    assert got[1].startswith("🐾 Everyone's in")



# --- wrap-up banner (C14) ----------------------------------------------------------------------

@needs_node
def test_wrap_up_banner_dates():
    got = run_js("lib/wrapup.js", "['2026-11-30', '2026-12-01', '2026-12-03', '2026-12-04'].map((d) => m.wrapUpNotice(d))")
    assert got == [None, "Corgift wraps up Dec 3: draw by Dec 2.", "Corgift wraps up Dec 3: draw by Dec 2.", None]



# --- funnel events (C15) -----------------------------------------------------------------------

FUNNEL = {
    "signin.js": ["signed_in", "sign_in_closed", "sign_in_error"],
    "exchange.js": ["link_opened"],
    "create.js": ["exchange_created"],
    "vote.js": ["voted"],
    "quiz.js": ["quiz_finished"],
    "organizer.js": ["draw"],
    "drawnight.js": ["ticket_scratched"],
    "rounds.js": ["round_requested"],
    "ask.js": ["question_asked"],
    "reveal.js": ["reveal_opened"],
}


def test_funnel_events_are_sent_from_the_pages():
    """M1: each funnel point calls D's track(). Card shares and saves, buy clicks and reveal
    pictures are sent by D's own components, so the pages never send them again."""
    for name, events in FUNNEL.items():
        text = (JS / "pages" / name).read_text()
        assert "import { track } from '../components/track.js';" in text, f"{name} doesn't import track"
        for event in events:
            assert f"'{event}'" in text, f"{name} never sends {event}"
    for f in sorted((JS / "pages").glob("*.js")):
        for event in ("card_shared", "card_saved", "buy_link_clicked", "reveal_picture_saved"):
            assert event not in f.read_text(), f"{f.name} sends {event}; D's components already do"


@needs_node
def test_card_continue_waits_for_sync_and_recovers_from_failure():
    """An in-flight Continue cannot be sent twice; a failed sync leaves it retryable."""
    program = """
import {assert, fixture, handlers} from './tests/frontend_harness.mjs';
const f = fixture();
const {CardStep} = await f.module('static/js/pages/cardstep.js', {
  '../components/index.js': {PersonaCard() {}, CardShare() {}},
  './hooks.js': {personaFor: () => null, useMeta: () => ({meta: null})},
  './shared.js': {Button() {}, ErrorBox() {}},
});
const prop = (node, name) => node.values[node.strings.findIndex(s => s.trimEnd().endsWith(name + '='))];
let release, calls = 0;
const props = {card: {type: 'golden_retriever'}, onContinue: () => {
  calls++; return new Promise(resolve => {release = resolve;});
}};
let node = f.render(CardStep, props);
const next = handlers(node)[0];
const first = next();
await next();
assert.equal(calls, 1);
assert.equal(prop(f.render(CardStep, props), 'busy'), true);
release(); await first;
assert.equal(prop(f.render(CardStep, props), 'busy'), false);
f.reset();
const failure = new Error('network');
const failedProps = {card: props.card, onContinue: async () => {throw failure;}};
await handlers(f.render(CardStep, failedProps))[0]();
node = f.render(CardStep, failedProps);
assert.equal(prop(node, 'error'), failure);
assert.equal(prop(node, 'busy'), false);
console.log('card sync passed');
"""
    out = subprocess.run([NODE, '--experimental-vm-modules', '--input-type=module', '-e', program],
                         cwd=ROOT, capture_output=True, text=True, timeout=15)
    assert out.returncode == 0, out.stderr
    assert 'card sync passed' in out.stdout



# --- editable ladder tops (C16) ----------------------------------------------------------------

TOPS = {"chill": "60", "spicy": "120", "wild": "400"}


@needs_node
def test_custom_ladder_tops():
    from src.schemas import TOP_MAX, CreateExchangeIn
    cases = {
        "ok": {**FORM, "tops": TOPS},
        "top_max": {**FORM, "tops": {**TOPS, "wild": "1500"}},
        "not_rising": {**FORM, "tops": {**TOPS, "spicy": "60"}},
        "at_floor": {**FORM, "tops": {**TOPS, "chill": "20"}},
        "too_high": {**FORM, "tops": {**TOPS, "wild": "1501"}},
        "cents": {**FORM, "tops": {**TOPS, "wild": "400.5"}},
        "classic": {**FORM, "mode": "classic", "tops": {**TOPS, "spicy": "1"}},
    }
    got = run_js("lib/forms.js", f"[m.TOP_MAX, Object.fromEntries(Object.entries({json.dumps(cases)}).map("
                 f"([k, f]) => [k, Object.keys(m.checkCreate(f, '2026-11-07', {json.dumps(LIMITS)}))])), "
                 f"m.toCreateBody({json.dumps(cases['ok'])}, 'America/Los_Angeles'), "
                 f"m.toCreateBody({json.dumps(FORM)}, 'America/Los_Angeles')]")
    assert got[0] == TOP_MAX == 1500
    assert got[1] == {"ok": [], "top_max": [], "not_rising": ["tops"], "at_floor": ["tops"],
                      "too_high": ["tops"], "cents": ["tops"], "classic": []}
    assert CreateExchangeIn.model_validate(got[2]).tops.model_dump() == {"chill": 60, "spicy": 120, "wild": 400}
    assert CreateExchangeIn.model_validate(got[3]).tops is None



# --- the campfire scene (redesign) --------------------------------------------------------------

def member(ref, name, me=False, voted=False, started=False, done=False):
    return {"ref": ref, "first_name": name, "is_me": me, "is_organizer": False, "voted": voted,
            "quiz_started": started, "quiz_done": done, "in_draw": True}


CIRCLE_MEMBERS = [member("a", "Mia", voted=True, started=True, done=True),
                  member("b", "Sam", started=True),
                  member("c", "Ben"),
                  member("d", "Edo", me=True, voted=True, started=True, done=True),
                  member("e", "Ana", voted=True, started=True)]


@needs_node
def test_eggs_show_progress_from_the_member_list_only():
    ex = {"budget": {"mode": "lucky"}, "members": CIRCLE_MEMBERS, "me": {"participates": True}}
    got = run_js("lib/campfire.js", f"(() => {{ const ex = {json.dumps(ex)}; return ["
                 "ex.members.map((x) => m.eggState(ex, x)), m.eggSeats(ex, {justJoined: true}), m.stillGoing(ex), "
                 "m.eggState({budget: {mode: 'classic'}}, {quiz_started: true, voted: false, quiz_done: false})]; })()")
    states, seats, still, classic = got
    assert states == ["ready", "hairline", "intact", "ready", "partial"]
    eggs = {i: s for i, s in enumerate(seats) if s}
    assert sorted(eggs) == sorted([9, 1, 13, 4, 11])            # join order fills EGG_SEATS
    assert eggs[4] == {"kind": "egg", "state": "ready", "mine": True, "fresh": True}
    assert still == "Sam and Ana are still chatting with me, and Ben hasn't started yet."
    assert classic == "hairline"


@needs_node
def test_the_invitation_shows_one_plain_egg_per_member():
    seats = run_js("lib/campfire.js", "m.previewSeats(3)")
    assert [i for i, s in enumerate(seats) if s] == [1, 9, 13]
    assert {s["state"] for s in seats if s} == {"intact"}


@needs_node
def test_faces_after_the_draw_never_follow_the_member_list():
    """Others' faces take seats from the sorted circle alone: reordering the members (or
    who joined when) moves nobody else's face, so no face can be matched to a name."""
    circle = [{"type": t, "persona_name": t, "image_url": f"/static/img/personas/{t}.webp"}
              for t in ("black_cat", "black_cat", "gym_rat", "snack_goblin", "treat_yo_self")]
    me = {"participates": True, "in_draw": True, "card": {"type": "gym_rat"}}
    ex = {"budget": {"mode": "lucky"}, "members": CIRCLE_MEMBERS, "circle": circle, "me": me}
    shuffled = {**ex, "members": [CIRCLE_MEMBERS[3], *CIRCLE_MEMBERS[:3], CIRCLE_MEMBERS[4]]}
    got = run_js("lib/campfire.js", f"[m.figureSeats({json.dumps(ex)}), m.figureSeats({json.dumps(shuffled)})]")
    first, second = got
    mine = [i for i, s in enumerate(first) if s and s["mine"]]
    assert mine == [4] and first[4]["name"] == "gym_rat"           # my face stays where my egg sat
    others = lambda seats: [(i, s["name"]) for i, s in enumerate(seats) if s and not s["mine"]]
    assert others(first) == [(0, "black_cat"), (6, "black_cat"), (10, "snack_goblin"), (12, "treat_yo_self")]
    assert others(second) == others(first)                        # same seats, whoever joined when
    assert [i for i, s in enumerate(second) if s and s["mine"]] == [9]   # only my own face moved


@needs_node
def test_lofi_welcome_matches_the_exchange():
    base = {"is_organizer": False, "organizer_first_name": "Mia", "gift_day": "2026-11-26",
            "style": "in_person", "budget": {"mode": "lucky", "floor": 20}}
    got = run_js("lib/campfire.js", f"(() => {{ const ex = {json.dumps(base)}; return ["
                 "m.introLines(ex), m.introLines({...ex, is_organizer: true, style: 'mailing'}), "
                 "m.introLines({...ex, budget: {mode: 'classic', classic_amount: 30}, gift_day: '2026-12-19'}), "
                 "m.INTRO_FACES.length]; })()")
    member_lines, host_lines, classic_lines, faces = got
    assert len(member_lines) == faces == 6
    assert "Mia starts the draw" in member_lines[2] and "gift tickets" in member_lines[3]
    assert "until the morning of the gift day" in member_lines[4]
    assert "you start the draw" in host_lines[2] and "a week before the gift day" in host_lines[4]
    assert "$30" in classic_lines[3] and "until Dec 3" in classic_lines[4]


@needs_node
def test_draw_night_words_show_totals_only():
    """The group's result and Lofi's ticket lines never say who drew what (T5)."""
    spicy = {"ladder": "spicy", "budget": {"mode": "lucky", "floor": 20}, "tickets_left": 2,
             "tiers": [{"name": "golden", "amount": 100, "count": 1}, {"name": "puppy", "amount": 20, "count": 3}]}
    classic = {"ladder": "classic", "budget": {"mode": "classic", "classic_amount": 30}, "draw_amount": 30, "tiers": None}
    got = run_js("lib/campfire.js", f"[m.drawLine({json.dumps(spicy)}), m.groupNote({json.dumps(spicy)}), "
                 f"m.drawLine({json.dumps(classic)}), m.groupNote({{...{json.dumps(spicy)}, ladder: null}}), "
                 "m.scratchLine({tier: 'silver', amount: 45}, false), m.scratchLine({tier: 'silver', amount: 45}, true), "
                 "m.scratchLine({tier: 'classic', amount: 30}, true)]")
    line, note, classic_line, before_draw, hidden, silver, flat = got
    assert line == "Your group went Spicy: gifts from $20 up to $100"
    assert note == "Your group went Spicy · 1 × $100 · 3 × $20 · 2 tickets left"
    assert classic_line == "Your group went Classic: everyone gives $30"
    assert before_draw == ""
    assert "$45" not in hidden and "Silver Corgi" in silver and "$30" in flat
