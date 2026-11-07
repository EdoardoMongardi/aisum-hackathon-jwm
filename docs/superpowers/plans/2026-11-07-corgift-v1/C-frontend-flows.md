# Workstream C: Frontend flows

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the whole single-page app a phone user touches: the shell, Google sign-in with the in-app browser guard and AISUM's notice, the landing page, creating an exchange, the exchange page (preview, join, vote, quiz, card, waiting room, organizer tools, ticket pile, scratch, mystery recipient, gift rounds), and friendly error screens. P0 tonight; the P1 screens (name reveal, gift-day reveal, ask Lofi, favorites, quiz reuse, organizer edits, reminder, wrap-up banner, funnel tracking, editable ladder tops) by Nov 10.

**Owns:**
- `static/index.html`, `static/css/layout.css`
- `static/js/ui.js`, `router.js`, `api.js`, `auth.js`, `inapp.js`, `app.js`
- `static/js/pages/*.js`: `notice`, `hooks`, `shared`, `guard`, `signin`, `landing`, `cardpage`, `create`, `createfields`, `invite`, `quiz`, `quizinputs`, `recipient`, `rounds`, `exchange`, `preview`, `closed`, `vote`, `cardstep`, `waiting`, `organizer`, `drawnight`, `offline`; P1: `namereveal`, `reveal`, `ask`, `reuse`, `edit`, `wrapup`
- `static/js/lib/*.js` (new, C): small pure helpers with no Preact import, so node can test them: `sse`, `dates`, `clipboard`, `occasions`, `forms`, `ladders`, `steps`, `text`; P1: `reminder`
- `tests/test_frontend.py`
- Deletes the starter's `static/auth.js` (A2 deletes `static/app.js` and `static/style.css`).
- The `static/` rows of the AGENTS.md code map.

**Depends on:**
- **S0 (A1, A2), 15:30:** `src/schemas.py`, `src/domain/draw.py` (the ladder test imports `ladder_tops`), the error shape `{"error": {"code", "message"}}`, the public `/api/meta`, `/api/exchanges/{id}/preview` and `/api/cards/{id}`, and page routes that serve `static/index.html` for `/`, `/new` and `/x/{id}`. Until A2 lands, `test_app_paths_serve_the_shell` fails for `/new` and `/x/...`; that's expected.
- **A, for the exchange page:** `ExchangeOut.members` leaves out an organizer who opted out (C6), so nobody waits on them; datetimes such as `RecipientOut.name_reveal_at` are sent with a zone (`...Z`), so the phone shows the right local time.
- **B, for the quiz and rounds:** the quiz contract under **Contract additions** (1, 2); real questions count from 1 (`QuizQuestion.step` is 1 to `total`), and step 0 means "give me the current question"; the rounds stream sends each event as one `data: <json>` line followed by a blank line.
- **D:** `static/js/components/index.js` re-exports every component C uses (the list and props are in **Contract additions** 3), and `theme.css` defines the custom properties in **Contract additions** 4. D ships an early stub barrel (same props, plain markup) within about 30 minutes of S0, then replaces the stubs; if it isn't on `main` when you reach C2, ask D for it; don't write your own copies. Chat-app previews of the invite link come from D's `cards.invite_page`, which A's `/x/{id}` route returns once D4 merges; nothing changes on C's side (the page still loads `index.html`'s app). D serves `/c/{card_id}`; this plan's `CardPage` renders there only if D's HTML loads `/static/js/app.js` (ask D which they chose).
- **Sync points:** S0 15:30 (start); S1 19:30 (C1, C2, C3, C5 done; C6 and C4 in progress: the vertical slice through the browser needs C4, so expect the frontend half of S1 around 21:00 and say so in the team chat); S2 20:30 (first deploy: check C1's guard and sign-in on two real phones); S3 00:00 (P0 freeze: C7 done).

**Contract additions** (each is the smallest thing the screens need; ask before changing):
1. **Loading or resuming the quiz (agreed with B, no new route):** `POST /api/exchanges/{id}/quiz` with `{"step": 0, "answer": null}` returns the current question, or the card when the quiz is done, without saving anything or calling the model. There is no `GET .../quiz`. The page shows `question.step` as it comes ("Question 3 of 8"). Why: after a refresh or app switch the quiz must resume at the server's step without answering anything (edge cases 27, 36).
2. **Answer formats for `QuizAnswerIn.answer`** (no schema change): `single` and `text` send a string; `multi` sends `list[str]` (free text added as one more item); `date` sends `"YYYY-MM-DD"` for an earlier personal date, or `null` to keep the group's gift day; `mbti_zodiac` sends `[mbti, zodiac]` with `""` for one they don't know; Skip sends `null`.
3. **D's components:** C imports all of them from `static/js/components/index.js` only, never from the single component files. The barrel re-exports `PersonaImage`, `PersonaCard`, `PersonaFaceCard`, `ProductCard`, `LadderPicker`, `TicketPile`, `ScratchTicket`, `CardShare`, `ShareButton` (and `RevealComposer` from D's P1 task). D pushes an early stub barrel within about 30 minutes of S0 (same props, plain markup), so C is never blocked; D then swaps in the real components with no change on C's side. `LadderPicker` also takes `floor` (a number, to print "$20 to $50"), `ladders` is `{chill, spicy, wild}` tops, `value` is `{chill, spicy, wild}` booleans, and no `onChange` means read-only. `ProductCard({product, saved, onSave})` calls `onSave(!saved)` with a boolean; no `onSave` means no save button (P0). `PersonaCard({card, persona})` only shows the card (no buttons, no `onShare`); `persona` can be `null` while `/api/meta` loads. `CardShare({card})` makes the card picture and does save and share; C renders it right under `PersonaCard` on the card step and the public card page. `PersonaFaceCard` gets `RecipientOut.persona`. `TicketPile` gets `PileOut.tickets` and calls `onPick(index)`.
4. **CSS custom properties D defines in `theme.css`:** `--color-bg`, `--color-surface`, `--color-text`, `--color-muted`, `--color-border`, `--color-primary`, `--color-primary-text`, `--color-danger`, `--color-danger-bg`, `--color-success`, `--radius`, `--font-body`, `--font-display`. `layout.css` uses them with fallbacks, so pages work before `theme.css` lands.
5. **P1: `GET /api/exchanges/{id}/favorites` → `list[str]` (B).** Why: the rounds page must show which products are already saved after a refresh; `POST .../favorites` only answers after a change.

**Build order:** C1 → C2 → C3 → C5 → C6 → C4 → C7. C5 (quiz) and C6 (recipient and rounds) are components that the exchange page imports, so they come before C4; you click through them in C4's manual check. Rough times: C1 90 min, C2 30, C3 60, C5 50, C6 50, C4 120, C7 40 (about 7.5 hours).

**How to run and check:**
- `STORE=memory .venv/bin/python -m uvicorn src.main:app --reload`, then open **http://localhost:8000** (not 127.0.0.1: sign-in only works on localhost).
- Phone size: Chrome DevTools → device toolbar → iPhone 12 Pro (390 × 844). Every manual check below is at that size.
- In-app browser: DevTools → More tools → Network conditions → untick "Use browser default" → paste a WeChat user agent (the one in `tests/test_frontend.py`), reload.
- `tests/test_frontend.py` runs the pure modules with node (v18 or newer). Those tests skip when node is missing; CI has node.
- Never render text as HTML: htm escapes `${...}` by default. Never use `dangerouslySetInnerHTML` or `innerHTML`; a test fails if anyone does.

---

## P0 (Nov 7, 15:30 to about 00:30)

### Task C1: App shell, sign-in, in-app guard and API client (P0, ~90 min)

**Files:**
- Create: `tests/test_frontend.py`
- Modify (replace): `static/index.html`
- Create: `static/css/layout.css`
- Create: `static/js/ui.js`, `static/js/router.js`, `static/js/inapp.js`, `static/js/auth.js`, `static/js/api.js`, `static/js/app.js`
- Create: `static/js/lib/sse.js`, `static/js/lib/dates.js`, `static/js/lib/clipboard.js`
- Create: `static/js/pages/notice.js`, `static/js/pages/hooks.js`, `static/js/pages/shared.js`, `static/js/pages/guard.js`, `static/js/pages/signin.js`
- Delete: `static/auth.js` (the starter's; replaced by `static/js/auth.js`)
- Modify: `AGENTS.md` (code map rows for `static/`)

- [ ] **Step 1: Write the failing tests.** Create `tests/test_frontend.py`:

```python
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
```

- [ ] **Step 2: Run the tests to see them fail.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q
```

Expected: `test_index_html_is_the_app_shell` fails (`assert 'href="/static/css/theme.css"' in page`: the starter page links `style.css`), and every node test fails with `ERR_MODULE_NOT_FOUND` (for example `Cannot find module '.../static/js/inapp.js'`). `test_app_paths_serve_the_shell[/]` passes already; `/new` and `/x/...` pass once A2's page routes are on `main`.

- [ ] **Step 3: Write the shell.** Replace `static/index.html` with this. The boot block shows the full notice and the sign-in label from the first paint (it also keeps `test_page_shows_sign_in_and_privacy_notice` passing); `app.js` removes it once it runs.

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light only">
<meta name="theme-color" content="#fff8ef">
<title>Corgift: gift exchanges run by Lofi the corgi</title>
<meta name="description" content="Start a gift exchange in one link. Lofi the corgi runs the quiz, the lucky draw and the gift ideas.">
<link rel="stylesheet" href="/static/css/theme.css">
<link rel="stylesheet" href="/static/css/layout.css">
<link rel="stylesheet" href="/static/css/components.css">
<link rel="modulepreload" href="/static/js/app.js">
</head>
<body>
<!-- Shown until the app starts; app.js removes it. Keeps the notice on screen from the first paint. -->
<div id="boot" class="boot">
  <p class="brand">Corgift</p>
  <p class="loading">Lofi is fetching your page…</p>
  <button class="btn btn-primary" disabled>Sign in with Google</button>
  <!-- Required notice: do not remove (AGENTS.md hard rule 5). -->
  <p class="notice-full">
    Built for AISUM Hackathon 2026. Signing in creates an account in a Google Cloud project
    AISUM operates. Your searches are sent to AISUM's services to produce results and are
    logged there against this app, not against your account. The team that built this app
    can see the email you sign in with.
    <a href="https://aisum-hackathon.web.app/privacy">Privacy notice</a>
  </p>
</div>
<div id="app"></div>
<noscript><p class="boot">Corgift needs JavaScript. Open this link in Safari or Chrome.</p></noscript>
<script type="module" src="/static/js/app.js"></script>
</body>
</html>
```

- [ ] **Step 4: Write the page layout.** Create `static/css/layout.css`. It holds the page frame, forms, buttons, chat bubbles and lists; D's `components.css` holds only D's components. Inputs use 16px text so iPhone Safari doesn't zoom in, and the notice text stays at 13px or more.

```css
/* Page frame, forms, buttons, chat and lists (C). Colors, fonts and radius come from
   theme.css (D); the fallbacks keep pages usable until theme.css lands. */
*, *::before, *::after { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0;
  background: var(--color-bg, #fff8ef);
  color: var(--color-text, #2b2118);
  font: 16px/1.5 var(--font-body, system-ui, -apple-system, "Segoe UI", sans-serif);
  overscroll-behavior-y: contain;
}
.page, .boot {
  max-width: 480px;
  margin: 0 auto;
  padding: 0 16px calc(24px + env(safe-area-inset-bottom));
}
.page { min-height: 100vh; display: flex; flex-direction: column; }
main { flex: 1; }
.top { display: flex; align-items: center; justify-content: space-between; padding: 12px 0; }
.brand { font: 700 1.25rem var(--font-display, inherit); color: inherit; text-decoration: none; }
.who { font-size: 14px; color: var(--color-muted, #6b5d50); }
h1 { font-size: 1.6rem; line-height: 1.2; margin: 8px 0; }
h2 { font-size: 1.2rem; line-height: 1.3; margin: 8px 0; }
h3 { font-size: 1.05rem; margin: 8px 0; }
p { margin: 8px 0; }
.stack > * + * { margin-top: 16px; }
.card {
  background: var(--color-surface, #ffffff);
  border: 1px solid var(--color-border, #eadfce);
  border-radius: var(--radius, 16px);
  padding: 16px;
}
.muted, .loading { color: var(--color-muted, #6b5d50); }
.hint { font-size: 14px; color: var(--color-muted, #6b5d50); }
.eyebrow { margin: 0; font-size: 12px; letter-spacing: .06em; text-transform: uppercase;
  color: var(--color-muted, #6b5d50); }
.error { color: var(--color-danger, #b3261e); background: var(--color-danger-bg, #fdecea);
  border-radius: 12px; padding: 8px 12px; }
.ok { color: var(--color-success, #1e6b3a); font-weight: 600; }
.notice-soft { font-size: 14px; color: var(--color-muted, #6b5d50); text-align: center; }

/* Buttons: at least 44px tall for thumbs. */
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-height: 44px; padding: 10px 18px; border-radius: 999px;
  border: 1px solid var(--color-border, #eadfce); background: var(--color-surface, #ffffff);
  color: inherit; font: inherit; font-weight: 600; text-decoration: none; cursor: pointer;
}
.btn-primary { width: 100%; border-color: transparent;
  background: var(--color-primary, #e8743b); color: var(--color-primary-text, #ffffff); }
.btn-quiet { background: transparent; }
.btn:disabled { opacity: .55; cursor: default; }
.btn-link { background: none; border: 0; padding: 4px 0; font: inherit; cursor: pointer;
  color: var(--color-primary, #e8743b); text-decoration: underline; }
.btn-link.danger { color: var(--color-danger, #b3261e); }

/* Forms: 16px text stops iPhone Safari from zooming in. */
input, select, textarea {
  width: 100%; padding: 10px 12px; font: inherit; font-size: 16px; color: inherit;
  background: #ffffff; border: 1px solid var(--color-border, #eadfce); border-radius: 12px;
}
label { display: block; font-weight: 600; }
label > input, label > select, label > textarea { margin-top: 4px; font-weight: 400; }
.field { margin-top: 16px; }
fieldset { min-width: 0; margin: 16px 0 0; padding: 0; border: 0; }
legend { margin-bottom: 8px; padding: 0; font-weight: 600; }
.field-error { margin: 4px 0 0; font-size: 14px; color: var(--color-danger, #b3261e); }
.choices { display: flex; flex-wrap: wrap; gap: 8px; }
.chip {
  position: relative; display: inline-flex; align-items: center; min-height: 40px;
  padding: 8px 14px; border-radius: 999px; border: 1px solid var(--color-border, #eadfce);
  background: var(--color-surface, #ffffff); color: inherit; font: inherit; font-weight: 500;
  cursor: pointer;
}
.chip input { position: absolute; opacity: 0; pointer-events: none; }
.chip-on { background: var(--color-primary, #e8743b); color: var(--color-primary-text, #ffffff);
  border-color: transparent; }
.check { display: flex; gap: 8px; align-items: center; font-weight: 500; }
.check input { width: auto; }
.money { display: flex; align-items: center; gap: 6px; }
.money input { max-width: 120px; }

/* Notices: readable, and inside the same box as the field so the keyboard never hides them. */
.notice-full, .notice-line { font-size: 13px; line-height: 1.45; color: var(--color-muted, #6b5d50); }
.notice-full a, .notice-line a { color: inherit; text-decoration: underline; }
.typing { display: flex; flex-direction: column; gap: 8px; }
.typing-row { display: flex; gap: 8px; }
.typing-row input { flex: 1; }
.typing-row .btn { width: auto; flex: none; }

/* Lofi chat */
.chat { display: flex; flex-direction: column; gap: 8px; }
.bubble { max-width: 85%; margin: 0; padding: 10px 14px; border-radius: 18px;
  white-space: pre-wrap; overflow-wrap: anywhere; }
.bubble-lofi { align-self: flex-start; background: var(--color-surface, #ffffff);
  border: 1px solid var(--color-border, #eadfce); }
.bubble-me { align-self: flex-end; background: var(--color-primary, #e8743b);
  color: var(--color-primary-text, #ffffff); }
.bubble.typing { font-style: italic; color: var(--color-muted, #6b5d50); }
.progress { font-size: 14px; color: var(--color-muted, #6b5d50); }
.step-line { margin: 4px 0; font-size: 14px; color: var(--color-muted, #6b5d50); }

/* Lists */
.list, .members, .hints, .steps, .people { margin: 0; padding: 0; list-style: none; }
.list li + li, .members li + li, .people li + li { border-top: 1px solid var(--color-border, #eadfce); }
.row-link { display: flex; flex-direction: column; padding: 12px 0; color: inherit; text-decoration: none; }
.members li, .people li { display: flex; align-items: center; justify-content: space-between;
  gap: 8px; padding: 8px 0; }
.status { font-size: 13px; color: var(--color-muted, #6b5d50); }
.status.done { color: var(--color-success, #1e6b3a); }
.hints li { position: relative; padding: 2px 0 2px 1.6em; }
.hints li::before { content: "🐾"; position: absolute; left: 0; }
.steps { counter-reset: step; }
.steps li { counter-increment: step; padding: 4px 0; }
.steps li::before { content: counter(step) ". "; font-weight: 700; }
.facts { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 0; }
.facts dt { color: var(--color-muted, #6b5d50); }
.facts dd { margin: 0; font-weight: 600; }
.copybox { display: flex; flex-direction: column; gap: 8px; }
.confirm { border: 2px solid var(--color-primary, #e8743b); border-radius: var(--radius, 16px); padding: 16px; }
.products { display: grid; gap: 12px; }
.screen { text-align: center; }
.foot { padding-top: 24px; }

@media (prefers-reduced-motion: reduce) {
  * { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
}
```

- [ ] **Step 5: Write the one Preact import.** Create `static/js/ui.js`. No other file imports from the CDN.

```js
// The one place Preact and htm come from. Every module imports from here (no build step).
export {
  h, html, render, Component, createContext,
  useState, useReducer, useEffect, useLayoutEffect, useRef,
  useImperativeHandle, useMemo, useCallback, useContext,
} from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
```

- [ ] **Step 6: Write the router.** Create `static/js/router.js`. It has no Preact import, so node can test `matchRoute`. Query strings (tracking parameters from chat apps) are ignored.

```js
// Path routing with history.pushState. No Preact here, so node can test matchRoute.
const ID = '([a-z0-9]{4,40})';
const ROUTES = [
  ['landing', /^\/$/],
  ['create', /^\/new\/?$/],
  ['exchange', new RegExp(`^/x/${ID}/?$`)],
  ['card', new RegExp(`^/c/${ID}/?$`)],
];
const listeners = new Set();

export function matchRoute(path) {
  const clean = (path || '/').split(/[?#]/)[0];
  for (const [name, re] of ROUTES) {
    const found = clean.match(re);
    if (found) return { name, id: found[1] || null };
  }
  return { name: 'not_found', id: null };
}

export function currentPath() {
  return window.location.pathname;
}

export function navigate(path, { replace = false } = {}) {
  if (replace) window.history.replaceState(null, '', path);
  else window.history.pushState(null, '', path);
  window.scrollTo(0, 0);
  listeners.forEach((fn) => fn(currentPath()));
}

// Calls fn(path) on every route change; returns a function that stops listening.
export function onRouteChange(fn) {
  const onPop = () => fn(currentPath());
  listeners.add(fn);
  window.addEventListener('popstate', onPop);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('popstate', onPop);
  };
}
```

- [ ] **Step 7: Write the in-app browser check.** Create `static/js/inapp.js`. App tokens are checked first; then known real browsers (Chrome, Firefox, Edge, Opera on iPhone, DuckDuckGo, Samsung) are let through; only then do generic webviews count (Android `; wv)`, or an iPhone WebKit with no `Safari/`). The guard screen itself is `pages/guard.js` (Step 12) so this file stays testable.

```js
// Spots in-app browsers (WeChat, Instagram, TikTok...) where Google sign-in fails (A3).
// No Preact here, so node can test it. Real Safari and Chrome must never be flagged.
const APPS = [
  ['WeChat', /MicroMessenger/i],
  ['Messenger', /FBAN\/Messenger|FB_IAB\/MESSENGER|MessengerForiOS|\bMessenger\//i],
  ['Instagram', /Instagram/i],
  ['Facebook', /FBAN|FBAV|FB_IAB|FBIOS/i],
  ['LINE', /\bLine\/\d/i],
  ['TikTok', /musical_ly|Bytedance|TikTok|\btrill_|aweme/i],
  ['Snapchat', /Snapchat/i],
  ['Xiaohongshu', /xiaohongshu|xhsdiscover|\bdiscover\/\d/i],
  ['Weibo', /Weibo/i],
  ['QQ', /\sQQ\/\d/i],
  ['KakaoTalk', /KAKAOTALK/i],
];
const REAL_BROWSERS = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|SamsungBrowser|Firefox\//i;

export function platformOf(ua = '') {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

// Returns {app, platform} for an in-app browser (app is null for an unnamed one), else null.
export function detectInApp(ua = '') {
  for (const [app, re] of APPS) if (re.test(ua)) return { app, platform: platformOf(ua) };
  if (REAL_BROWSERS.test(ua)) return null;
  const platform = platformOf(ua);
  if (platform === 'android' && /;\s?wv\)/.test(ua)) return { app: null, platform };
  if (platform === 'ios' && /AppleWebKit/i.test(ua) && !/Safari\//i.test(ua)) return { app: null, platform };
  return null;
}

// The link to copy: this page without tracking parameters.
export function canonicalLink(href) {
  const url = new URL(href);
  return `${url.origin}${url.pathname}`;
}

// Android only: a link that asks the phone to open the page in Chrome.
export function chromeIntent(href) {
  const url = new URL(href);
  return `intent://${url.host}${url.pathname}#Intent;scheme=https;package=com.android.chrome;end`;
}

export function openSteps(found) {
  const browser = found.platform === 'ios' ? 'Safari' : 'Chrome';
  if (found.app === 'WeChat') {
    return ['Tap ··· in the top right corner.',
      found.platform === 'ios' ? 'Choose "Open in Safari".' : 'Choose "Open in Browser".'];
  }
  if (found.app === 'LINE') return ['Tap ··· at the top.', 'Choose "Open in default browser".'];
  const where = found.app ? `in ${found.app}` : 'of this screen';
  return [`Tap ··· or ⋮ at the top ${where}.`, `Choose "Open in ${browser}" or "Open in browser".`];
}
```

- [ ] **Step 8: Write the pure helpers.** Create `static/js/lib/sse.js` (reads the gift-round stream), `static/js/lib/dates.js` (dates stay `YYYY-MM-DD` strings end to end) and `static/js/lib/clipboard.js` (copy with a fallback for WeChat, share sheet with AbortError treated as a quiet cancel).

```js
// Splits a text/event-stream buffer into parsed JSON events. Pure, so node can test it.
// Returns the events and the unfinished tail to keep for the next chunk.
export function parseSse(buffer) {
  const blocks = buffer.replace(/\r\n/g, '\n').split('\n\n');
  const rest = blocks.pop();
  const events = [];
  for (const block of blocks) {
    const data = block.split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).replace(/^ /, ''))
      .join('\n');
    if (!data) continue;
    try {
      events.push(JSON.parse(data));
    } catch {
      // A broken event is skipped; the round's final "done" event still arrives.
    }
  }
  return { events, rest };
}
```
```js
// Dates travel as 'YYYY-MM-DD' strings. Never build a local Date from one:
// new Date('2026-11-11') is midnight UTC, which is still Nov 10 in California.
const DAY_MS = 86400000;

function utcMs(day) {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function toDay(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

export function todayISO(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function addDays(day, n) {
  return toDay(utcMs(day) + n * DAY_MS);
}

export function daysBetween(from, to) {
  return Math.round((utcMs(to) - utcMs(from)) / DAY_MS);
}

export function formatDay(day) {
  return new Date(utcMs(day)).toLocaleDateString('en-US',
    { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
}

// A moment from the server (UTC, with a zone), shown in the phone's own time zone.
export function formatMoment(isoDateTime) {
  return new Date(isoDateTime).toLocaleString('en-US',
    { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function untilText(day, today) {
  const n = daysBetween(today, day);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  return n > 1 ? `in ${n} days` : `${-n} days ago`;
}

// AISUM's keys stop on Dec 3 at 1:00 PM PT (21:00 UTC), A's KEYS_END: Lofi retires then.
export const KEYS_END = '2026-12-03T21:00:00Z';

export function pastKeysEnd(now = new Date()) {
  return now.getTime() >= Date.parse(KEYS_END);
}
```
```js
// Copy and share that work inside in-app browsers too. Call these straight from a tap.

// Returns true only when the copy really worked.
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // WeChat and some webviews refuse; try the old way below.
  }
  try {
    const box = document.createElement('textarea');
    box.value = text;
    box.setAttribute('readonly', '');
    box.style.position = 'fixed';
    box.style.opacity = '0';
    document.body.appendChild(box);
    box.select();
    box.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    box.remove();
    return ok;
  } catch {
    return false;
  }
}

export function canShare() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

// 'shared' | 'cancelled' | 'failed' | 'unsupported'
export async function shareText(text) {
  if (!canShare()) return 'unsupported';
  try {
    await navigator.share({ text });
    return 'shared';
  } catch (e) {
    return e && e.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}
```

- [ ] **Step 9: Write sign-in.** Create `static/js/auth.js` and delete the starter's `static/auth.js` (Step 16). `signIn()` calls `signInWithPopup` synchronously, so a tap handler that calls it first keeps the popup allowed on iPhone. `prompt: 'select_account'` always shows Google's account chooser (school vs personal account). Blocked popups (`auth/popup-blocked` and friends) come back as `kind: 'inapp'`, which shows the open-in-browser guard.

```js
// Google sign-in on AISUM's Firebase project (A1). The config comes from
// /api/firebase-config, never from this file. Pages read the state with useAuth().
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut as firebaseSignOut, onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js';

let auth = null;
let state = { ready: false, user: null, error: null };
const listeners = new Set();

function update(patch) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn(state));
}

function toUser(u) {
  const first = (u.displayName || u.email || '').split(/[\s@]/)[0];
  return { uid: u.uid, email: u.email || '', firstName: first || 'there' };
}

async function start() {
  try {
    const res = await fetch('/api/firebase-config');
    if (!res.ok) throw new Error(`config ${res.status}`);
    auth = getAuth(initializeApp(await res.json()));
    onAuthStateChanged(auth,
      (u) => update({ ready: true, user: u ? toUser(u) : null }),
      () => update({ ready: true, user: null, error: "Sign-in couldn't start. Refresh the page." }));
  } catch (e) {
    console.warn('[auth] start', e);
    update({ ready: true, error: "Sign-in couldn't load. Check your connection and refresh the page." });
  }
}
start();

export function authState() {
  return state;
}

export function onAuth(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function getToken() {
  return auth && auth.currentUser ? auth.currentUser.getIdToken() : null;
}

export class SignInError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;   // inapp | closed | domain | network | not-ready | other
  }
}

const IN_APP_CODES = ['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment',
  'auth/web-storage-unsupported'];
const CLOSED_CODES = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'];

function explain(e) {
  const code = (e && e.code) || '';
  if (IN_APP_CODES.includes(code)) return new SignInError('inapp', 'This browser blocked the Google sign-in window.');
  if (CLOSED_CODES.includes(code)) return new SignInError('closed', 'Sign-in was closed. Tap the button to try again.');
  if (code === 'auth/unauthorized-domain') {
    return new SignInError('domain', `Sign-in isn't allowed on ${window.location.host} yet. Tell the Corgift team.`);
  }
  if (code === 'auth/network-request-failed') return new SignInError('network', 'Sign-in needs a connection. Check it and try again.');
  return new SignInError('other', "Google sign-in didn't finish. Try again.");
}

// Call this as the FIRST thing in a tap handler: iPhone Safari blocks popups opened later.
export function signIn() {
  if (!auth) return Promise.reject(new SignInError('not-ready', 'Sign-in is still loading. Try again in a second.'));
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider).then(
    (result) => toUser(result.user),
    (e) => {
      console.warn('[auth] sign-in', e && e.code);
      throw explain(e);
    });
}

export function signOut() {
  return auth ? firebaseSignOut(auth) : Promise.resolve();
}
```

- [ ] **Step 10: Write the API client.** Create `static/js/api.js`. The token is fetched on every call (`getIdToken()` refreshes it when needed). A `401` calls the sign-in handler that `app.js` installs. `api.stream` reads `text/event-stream` with `fetch`, because `EventSource` can't send the token; an `error` event becomes an `ApiError` with the server's friendly message. When the server answers `BUSY` (503, Firestore had too many people at once; overview 7), a normal call waits about 1 second and tries once more (never Lofi's quiz, question or round calls, which may already have paid for a model call); a second `BUSY` shows the server's message ("Lots of people at once! Try again in a moment."). The stream never retries: a round costs model calls.

```js
// Every call to our API. Adds the sign-in token and turns errors into ApiError
// {status, code, message}; the message is friendly and shown as it is.
import { getToken } from './auth.js';
import { parseSse } from './lib/sse.js';

export const GENERIC = 'Something went wrong on our side. Try again in a moment.';
const OFFLINE = "Can't reach Corgift. Check your connection and try again.";
const STREAM_LOST = 'Lofi lost the connection. Any finished round is saved below.';
const BUSY_WAIT_MS = 1000;   // one quiet retry when the server says BUSY
const LOFI_PATH = /\/(quiz|questions|rounds)(\/|$)/;   // calls that may spend a model call

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let onSignInNeeded = () => {};
export function setSignInHandler(fn) {
  onSignInNeeded = fn;
}

async function headers(extra) {
  const out = { Accept: 'application/json', ...extra };
  const token = await getToken();
  if (token) out.Authorization = `Bearer ${token}`;
  return out;
}

async function toError(res) {
  let body = null;
  try {
    body = await res.json();
  } catch {
    // not JSON: use the status alone
  }
  if (res.status === 401) {
    onSignInNeeded();
    return new ApiError(401, 'SIGN_IN', 'Please sign in to keep going.');
  }
  const e = body && body.error;
  if (e && e.code) return new ApiError(res.status, e.code, e.message || GENERIC);
  if (res.status === 422) return new ApiError(422, 'VALIDATION', 'Something in the form needs another look.');
  return new ApiError(res.status, 'SERVER', GENERIC);
}

async function send(method, path, body, retried = false) {
  const init = { method, headers: await headers(body === undefined ? {} : { 'Content-Type': 'application/json' }) };
  if (body !== undefined) init.body = JSON.stringify(body);
  let res;
  try {
    res = await fetch(path, init);
  } catch {
    throw new ApiError(0, 'NETWORK', OFFLINE);
  }
  if (!res.ok) {
    const err = await toError(res);
    // One quiet retry on BUSY, but never for Lofi's calls: a model call may already be
    // paid for when the save failed, and the person can simply tap again.
    if (err.code === 'BUSY' && !retried && !LOFI_PATH.test(path)) {
      await wait(BUSY_WAIT_MS);
      return send(method, path, body, true);
    }
    throw err;
  }
  if (res.status === 204) return null;
  try {
    return await res.json();
  } catch {
    throw new ApiError(res.status, 'SERVER', GENERIC);
  }
}

// POST that answers with text/event-stream (gift rounds). EventSource can't send the token,
// so this reads the stream with fetch. Calls onEvent for each event; returns the done event's round.
async function stream(path, body, onEvent) {
  let res;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: await headers({ 'Content-Type': 'application/json', Accept: 'text/event-stream' }),
      body: JSON.stringify(body || {}),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', OFFLINE);
  }
  if (!res.ok) throw await toError(res);
  if (!res.body || !res.body.getReader) throw new ApiError(0, 'NETWORK', STREAM_LOST);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    let chunk;
    try {
      chunk = await reader.read();
    } catch {
      throw new ApiError(0, 'NETWORK', STREAM_LOST);
    }
    if (chunk.done) break;
    buffer += decoder.decode(chunk.value, { stream: true });
    const { events, rest } = parseSse(buffer);
    buffer = rest;
    for (const evt of events) {
      if (evt.type === 'error') throw new ApiError(200, evt.code || 'SERVER', evt.message || GENERIC);
      onEvent(evt);
      if (evt.type === 'done') {
        reader.cancel().catch(() => {});
        return evt.round;
      }
    }
  }
  throw new ApiError(0, 'STREAM_ENDED', STREAM_LOST);
}

export const api = {
  get: (path) => send('GET', path),
  post: (path, body) => send('POST', path, body ?? {}),
  put: (path, body) => send('PUT', path, body),
  patch: (path, body) => send('PATCH', path, body),
  del: (path) => send('DELETE', path),
  stream,
};
```

- [ ] **Step 11: Write the notice and the shared pieces.** Create `static/js/pages/notice.js` (AISUM's text, word for word), `static/js/pages/hooks.js` (`useAuth`, `usePolling` with backoff and wake-on-visible, `useMeta`, safe browser storage) and `static/js/pages/shared.js` (`Link`, `Button` that disables while busy, `ErrorBox`, `Screen` with "Start your own exchange", `CopyBox` with a selectable fallback, `ErrorBoundary`).

```js
// AISUM's required notice (A2, AGENTS.md hard rule 5). Do not reword it.
import { html } from '../ui.js';

export const PRIVACY_URL = 'https://aisum-hackathon.web.app/privacy';

// Full text: right under every sign-in button.
export function FullNotice() {
  return html`<p class="notice-full">
    Built for AISUM Hackathon 2026. Signing in creates an account in a Google Cloud project
    AISUM operates. Your searches are sent to AISUM's services to produce results and are
    logged there against this app, not against your account. The team that built this app
    can see the email you sign in with.
    ${' '}<a href=${PRIVACY_URL} target="_blank" rel="noopener">Privacy notice</a>
  </p>`;
}

// Short line: inside the same box as every typing field, so it scrolls into view with the
// field when the phone keyboard opens. Never position: fixed.
export function NoticeLine() {
  return html`<p class="notice-line">
    Your searches are sent to AISUM's services and logged against this app, not against your
    account. The team that built this app can see the email you sign in with.
    ${' '}<a href=${PRIVACY_URL} target="_blank" rel="noopener">Privacy notice</a>
  </p>`;
}
```
```js
// Small hooks shared by the pages.
import { useEffect, useRef, useState } from '../ui.js';
import { api } from '../api.js';
import { authState, onAuth } from '../auth.js';

// {ready, user: {uid, email, firstName} | null, error}
export function useAuth() {
  const [state, setState] = useState(authState());
  useEffect(() => {
    setState(authState());
    return onAuth(setState);
  }, []);
  return state;
}

const MAX_DELAY_MS = 60000;

// Runs load() now, then every `ms` while the page is visible. When load throws, waits twice
// as long each time (up to 60 s). Restarts at once when the page comes back into view.
export function usePolling(load, ms, deps) {
  const latest = useRef(load);
  latest.current = load;
  useEffect(() => {
    let stopped = false;
    let running = false;
    let timer = null;
    let delay = ms;
    const schedule = () => {
      if (!stopped && !timer) timer = setTimeout(tick, delay);
    };
    async function tick() {
      timer = null;
      if (stopped || running || document.visibilityState === 'hidden') return;
      running = true;
      try {
        await latest.current();
        delay = ms;
      } catch {
        delay = Math.min(delay * 2, MAX_DELAY_MS);
      }
      running = false;
      schedule();
    }
    const wake = () => {
      if (document.visibilityState !== 'visible') return;
      clearTimeout(timer);
      timer = null;
      delay = ms;
      tick();
    };
    tick();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('pageshow', wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('pageshow', wake);
    };
  }, deps);
}

let metaRequest = null;

// GET /api/meta once per page load (personas, occasions, limits).
export function useMeta() {
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!metaRequest) {
      metaRequest = api.get('/api/meta').catch((e) => {
        metaRequest = null;
        throw e;
      });
    }
    let live = true;
    metaRequest.then((m) => live && setMeta(m), (e) => live && setError(e));
    return () => {
      live = false;
    };
  }, []);
  return { meta, error };
}

export function personaFor(meta, key) {
  return (meta && meta.personas.find((p) => p.key === key)) || null;
}

// Browser storage can throw in private mode; these never do.
export function readFlag(key) {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function writeFlag(key) {
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // Private mode: the flag lasts until the page closes, which is fine.
  }
}
```
```js
// Small building blocks used on every page.
import { Component, html, useEffect, useRef, useState } from '../ui.js';
import { ApiError, GENERIC } from '../api.js';
import { navigate } from '../router.js';
import { copyText } from '../lib/clipboard.js';
import { pastKeysEnd } from '../lib/dates.js';

export function Link({ href, children, ...rest }) {
  function go(e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(href);
  }
  return html`<a href=${href} onClick=${go} ...${rest}>${children}</a>`;
}

// Disabled while its request runs, so a double tap sends one request.
export function Button({ onClick, busy = false, disabled = false, kind = 'primary', busyText, children }) {
  return html`<button class=${`btn btn-${kind}`} onClick=${onClick}
    disabled=${disabled || busy} aria-busy=${busy ? 'true' : 'false'}>
    ${busy ? (busyText || 'One moment…') : children}
  </button>`;
}

export function Loading({ text = 'Loading…' }) {
  return html`<p class="loading" aria-live="polite">${text}</p>`;
}

export function messageOf(error) {
  return error instanceof ApiError ? error.message : GENERIC;
}

// After AISUM's keys stop (Dec 3, 1:00 PM PT), the server answers LOFI_UNAVAILABLE with
// "Lofi has retired for the season". That's final: show the message, offer no Try again.
export function lofiRetired(error) {
  return Boolean(error) && error.code === 'LOFI_UNAVAILABLE' && pastKeysEnd();
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return html`<div class="error" role="alert">
    <p>${messageOf(error)}</p>
    ${onRetry && html`<button class="btn btn-quiet" onClick=${onRetry}>Try again</button>`}
  </div>`;
}

// A friendly full screen (not found, closed, removed...) that still brings a sign-in.
export function Screen({ title, children, startOwn = true }) {
  return html`<section class="screen card stack">
    <h1>${title}</h1>
    ${children}
    ${startOwn && html`<${Link} href="/new" class="btn btn-primary">Start your own exchange</${Link}>`}
  </section>`;
}

// Copy with a fallback: if the clipboard is blocked (WeChat), the text stays selectable.
export function CopyBox({ text, label = 'Copy', multiline = false }) {
  const [state, setState] = useState('idle');   // idle | copied | manual
  const field = useRef(null);
  async function copy() {
    const ok = await copyText(text);
    setState(ok ? 'copied' : 'manual');
  }
  useEffect(() => {
    if (state === 'manual' && field.current) {
      field.current.focus();
      field.current.select();
    }
  }, [state]);
  const select = (e) => e.target.select();
  return html`<div class="copybox">
    ${multiline
      ? html`<textarea readonly ref=${field} rows="5" value=${text} onFocus=${select} />`
      : html`<input readonly ref=${field} value=${text} onFocus=${select} />`}
    <button class="btn" onClick=${copy}>${state === 'copied' ? 'Copied!' : label}</button>
    ${state === 'manual' && html`<p class="hint">Copy is blocked here. Press and hold the text above, then tap Copy.</p>`}
  </div>`;
}

// Catches a crash in one page so the rest of the app keeps working.
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  componentDidCatch(error) {
    console.error('[page]', error);
    this.setState({ failed: true });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return html`<${Screen} title="Something went wrong" startOwn=${false}>
      <p>Lofi tripped over this page. Refreshing usually fixes it.</p>
      <button class="btn btn-primary" onClick=${() => window.location.reload()}>Refresh</button>
    </${Screen}>`;
  }
}
```

- [ ] **Step 12: Write the guard and the sign-in button.** Create `static/js/pages/guard.js` and `static/js/pages/signin.js`. Every sign-in button in the app is `SignInButton`, so the full notice always sits right under it, and inside an in-app browser it turns into the guard. The guard names what is being opened (`title`), gives app-specific steps, an "Open in Chrome" intent link on Android (not WeChat, which blocks it), copy link with a fallback, and an "I'm already in Safari or Chrome" escape.

```js
// "Open this in Safari or Chrome": shown instead of the sign-in button inside in-app
// browsers (A3), and when a popup gets blocked anyway.
import { html } from '../ui.js';
import { canonicalLink, chromeIntent, openSteps } from '../inapp.js';
import { CopyBox } from './shared.js';

export function InAppGuard({ found, title, onTryAnyway }) {
  const link = canonicalLink(window.location.href);
  const browser = found.platform === 'ios' ? 'Safari' : 'Chrome';
  const appName = found.app || "this app's browser";
  return html`<section class="guard card stack" aria-live="polite">
    <h2>Open this in ${browser}</h2>
    ${title && html`<p>You're opening <strong>${title}</strong>.</p>`}
    <p>Google sign-in doesn't work inside ${appName}. It takes 5 seconds:</p>
    <ol class="steps">${openSteps(found).map((s) => html`<li key=${s}>${s}</li>`)}</ol>
    ${found.platform === 'android' && found.app !== 'WeChat' && html`
      <a class="btn btn-primary" href=${chromeIntent(link)}>Open in Chrome</a>`}
    <p>Or copy the link and paste it into ${browser}:</p>
    <${CopyBox} text=${link} label="Copy link" />
    <button class="btn-link" onClick=${onTryAnyway}>I'm already in Safari or Chrome, try anyway</button>
  </section>`;
}
```
```js
// The sign-in button, always with AISUM's full notice under it (A1, A2).
// Inside an in-app browser it shows the open-in-browser guard instead (A3).
import { html, useState } from '../ui.js';
import { signIn } from '../auth.js';
import { detectInApp, platformOf } from '../inapp.js';
import { useAuth } from './hooks.js';
import { FullNotice } from './notice.js';
import { InAppGuard } from './guard.js';

const DEFAULT_LABEL = 'Sign in with Google';
const FOUND = detectInApp(navigator.userAgent);
let triedAnyway = false;   // "I'm already in Safari" lasts for this page load

export function SignInButton({ label = DEFAULT_LABEL, title = null, onSignedIn }) {
  const { ready } = useAuth();
  const [guard, setGuard] = useState(triedAnyway ? null : FOUND);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  function tap() {
    const pending = signIn();   // first statement: Safari blocks popups opened after an await
    setBusy(true);
    setError(null);
    pending.then(
      (user) => {
        setBusy(false);
        if (onSignedIn) onSignedIn(user);
      },
      (e) => {
        setBusy(false);
        if (e.kind === 'inapp') setGuard({ app: null, platform: platformOf(navigator.userAgent) });
        else setError(e);
      });
  }

  if (guard) {
    const tryAnyway = () => {
      triedAnyway = true;
      setGuard(null);
    };
    return html`<${InAppGuard} found=${guard} title=${title} onTryAnyway=${tryAnyway} />`;
  }
  return html`<div class="signin stack">
    <button class="btn btn-primary" onClick=${tap} disabled=${!ready || busy}>
      ${!ready ? 'Getting ready…' : busy ? 'Signing in…' : label}
    </button>
    ${label !== DEFAULT_LABEL && html`<p class="hint">You'll sign in with Google.</p>`}
    <${FullNotice} />
    ${error && html`<p class="error" role="alert">${error.message}</p>`}
    ${error && error.kind !== 'domain' && html`
      <p class="hint">School account not working? Try your personal Gmail.</p>`}
  </div>`;
}

// "Use another account": opens Google's account chooser straight from the tap.
export function SwitchAccount() {
  const tap = () => {
    signIn().catch(() => {});
  };
  return html`<button class="btn-link" onClick=${tap}>Use another account</button>`;
}
```

- [ ] **Step 13: Write the app.** Create `static/js/app.js`. Pages load on demand with `import()`, so the first screen downloads only what it shows (A5), and a page that isn't built yet shows "This page didn't load" instead of breaking the app. Exchange and card pages get `noindex`.

```js
// Corgift's single-page app: header, the page for the current path, the notice line.
// Pages load on demand, so the first screen only downloads what it shows (A5).
import { html, render, useEffect, useState } from './ui.js';
import { currentPath, matchRoute, onRouteChange } from './router.js';
import { setSignInHandler } from './api.js';
import { signOut } from './auth.js';
import { useAuth } from './pages/hooks.js';
import { ErrorBoundary, Link, Loading, Screen } from './pages/shared.js';
import { SignInButton } from './pages/signin.js';
import { NoticeLine } from './pages/notice.js';

const PAGES = {
  landing: () => import('./pages/landing.js').then((m) => m.LandingPage),
  create: () => import('./pages/create.js').then((m) => m.CreatePage),
  exchange: () => import('./pages/exchange.js').then((m) => m.ExchangePage),
  card: () => import('./pages/cardpage.js').then((m) => m.CardPage),
};

function LazyPage({ route }) {
  const [Page, setPage] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setPage(null);
    setFailed(false);
    const loader = PAGES[route.name];
    if (loader) loader().then((P) => live && setPage(() => P), () => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [route.name]);
  if (!PAGES[route.name]) {
    return html`<${Screen} title="Nothing here"><p>This link doesn't go anywhere.</p></${Screen}>`;
  }
  if (failed) {
    return html`<${Screen} title="This page didn't load" startOwn=${false}>
      <p>Check your connection, then refresh.</p>
      <button class="btn btn-primary" onClick=${() => window.location.reload()}>Refresh</button>
    </${Screen}>`;
  }
  if (!Page) return html`<${Loading} />`;
  return html`<${Page} id=${route.id} />`;
}

function Header({ auth }) {
  return html`<header class="top">
    <${Link} href="/" class="brand">Corgift</${Link}>
    ${auth.user && html`<span class="who">${auth.user.firstName}
      ${' '}<button class="btn-link" onClick=${() => signOut()}>Sign out</button></span>`}
  </header>`;
}

// Exchange pages stay out of search results; the landing page doesn't.
function setRobots(hidden) {
  let tag = document.querySelector('meta[name="robots"]');
  if (!tag) {
    tag = document.createElement('meta');
    tag.name = 'robots';
    document.head.appendChild(tag);
  }
  tag.content = hidden ? 'noindex' : 'all';
}

function App() {
  const auth = useAuth();
  const [path, setPath] = useState(currentPath());
  const [needSignIn, setNeedSignIn] = useState(false);
  useEffect(() => onRouteChange(setPath), []);
  useEffect(() => setSignInHandler(() => setNeedSignIn(true)), []);
  useEffect(() => setNeedSignIn(false), [auth.user]);
  const route = matchRoute(path);
  useEffect(() => setRobots(route.name !== 'landing'), [route.name]);
  return html`<div class="page">
    <${Header} auth=${auth} />
    ${auth.error && html`<p class="error" role="alert">${auth.error}</p>`}
    <main>
      <${ErrorBoundary} key=${path}>
        ${needSignIn
          ? html`<${Screen} title="Please sign in" startOwn=${false}>
              <p>Your sign-in ended. Sign in again to keep going.</p><${SignInButton} />
            </${Screen}>`
          : html`<${LazyPage} route=${route} />`}
      </${ErrorBoundary}>
    </main>
    <footer class="foot"><${NoticeLine} /></footer>
  </div>`;
}

render(html`<${App} />`, document.getElementById('app'));
const boot = document.getElementById('boot');
if (boot) boot.remove();
```

- [ ] **Step 14: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py tests/test_smoke.py -q
```

Expected: all pass (the `/new` and `/x/...` cases of `test_app_paths_serve_the_shell` need A2's page routes; if A2 isn't merged yet they fail with 404, and pass once it is).

- [ ] **Step 15: Manual check (iPhone 12 Pro size).**
  - Open http://localhost:8000. Expect "Corgift" in the header, "This page didn't load" in the middle (the landing page comes in C2), and the short notice line with "Privacy notice" at the bottom. No horizontal scrolling.
  - Open http://localhost:8000/nope. Expect "Nothing here" and a "Start your own exchange" button.
  - In DevTools → Network, right-click `app.js` → "Block request URL", then reload: the boot block (disabled "Sign in with Google" plus the full notice) stays on screen. Unblock it afterwards.
  - In the browser console, run `(await import('/static/js/api.js')).api.get('/api/me/exchanges').catch((e) => e)` while signed out. Expect an `ApiError` with `status: 401` and `code: 'SIGN_IN'`, and the page switches to "Please sign in" with the sign-in button and the full notice under it.
  - Sign in from that screen with your Google account. Expect the account chooser, then your first name and "Sign out" in the header.
  - Set the WeChat user agent from `tests/test_frontend.py` (DevTools → Network conditions) and reload http://localhost:8000/nope, then run `(await import('/static/js/api.js')).api.get('/api/me/exchanges')` signed out again. Expect "Open this in Safari" instead of the sign-in button, with steps that mention ···, "Copy link" (tap it: "Copied!"), and "I'm already in Safari or Chrome, try anyway", which brings the real button back. Clear the user agent afterwards.

- [ ] **Step 16: Remove the starter's sign-in file and update the code map.**

```bash
git rm --ignore-unmatch static/auth.js
```

In `AGENTS.md`, replace the `static/` row of the code map (whatever A2 left there) with these rows, owner C:

```markdown
| `static/index.html`, `static/css/layout.css` | The app shell (boot notice, CSS links) and page layout | C |
| `static/js/app.js`, `router.js`, `ui.js` | The single-page app: routes, header, notice line; the one Preact import | C |
| `static/js/auth.js`, `api.js`, `inapp.js` | Google sign-in, API calls with the token, in-app browser check | C |
| `static/js/pages/` | Every screen: landing, create, the exchange page and its steps | C |
| `static/js/lib/` | Pure helpers (dates, steps, forms, ladders, stream parser) that node tests | C |
| `tests/test_frontend.py` | Frontend checks: shell, notice, no HTML from text, pure helpers | C |
```

- [ ] **Step 17: Commit.**

```bash
git add static/index.html static/css/layout.css static/js tests/test_frontend.py AGENTS.md
git commit -m "Add the app shell: sign-in with the in-app browser guard, the notice, routing and the API client"
```

### Task C2: Landing page and public card page (P0, ~30 min)

**Files:**
- Create: `static/js/lib/occasions.js`
- Create: `static/js/pages/landing.js`, `static/js/pages/cardpage.js`
- Test: `tests/test_frontend.py`

- [ ] **Step 1: Write the failing test.** Add to the end of `tests/test_frontend.py`:

```python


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
```

- [ ] **Step 2: Run it to see it fail.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py::test_next_occasion_skips_today_and_custom -q
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `static/js/lib/occasions.js`.

- [ ] **Step 3: Implement.** Create `static/js/lib/occasions.js`. A preset whose date is today is hidden, because a gift day must be tomorrow or later.

```js
// Which occasions to offer. A preset whose date is today can't be a gift day (it must be
// tomorrow or later), so it's hidden. Custom has no date and is always offered.
export function pickableOccasions(occasions, today) {
  return occasions.filter((o) => o.key === 'custom' || (o.suggested_gift_day && o.suggested_gift_day > today));
}

export function nextOccasion(occasions, today) {
  const upcoming = pickableOccasions(occasions, today)
    .filter((o) => o.key !== 'custom')
    .sort((a, b) => (a.suggested_gift_day < b.suggested_gift_day ? -1 : 1));
  return upcoming[0] || null;
}
```

Create `static/js/pages/landing.js`. Signed out, "Start a gift exchange" is a `SignInButton` (sign-in starts straight from the tap, then goes to `/new`); signed in, it's a plain button and "Your exchanges" lists `GET /api/me/exchanges`.

```js
// "/": what Corgift is, the next occasion, Start, and your exchanges.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { navigate } from '../router.js';
import { formatDay, todayISO, untilText } from '../lib/dates.js';
import { nextOccasion } from '../lib/occasions.js';
import { useAuth, useMeta } from './hooks.js';
import { ErrorBox, Link, Loading } from './shared.js';
import { SignInButton } from './signin.js';

function NextOccasion({ meta }) {
  const today = todayISO();
  const next = nextOccasion(meta.occasions, today);
  if (!next) return null;
  return html`<div class="card highlight">
    <p class="eyebrow">Next up</p>
    <h2>${next.label}</h2>
    <p>${formatDay(next.suggested_gift_day)} · ${untilText(next.suggested_gift_day, today)}</p>
    <p class="muted">Set it up now so everyone has time to shop.</p>
  </div>`;
}

function MyExchanges() {
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const load = () => {
    setError(null);
    api.get('/api/me/exchanges').then(setList, setError);
  };
  useEffect(load, []);
  if (error) return html`<${ErrorBox} error=${error} onRetry=${load} />`;
  if (!list) return html`<${Loading} text="Fetching your exchanges…" />`;
  if (!list.length) {
    return html`<p class="muted">No exchanges yet. Start one, or open an invite link from your group chat.</p>`;
  }
  return html`<ul class="list">
    ${list.map((x) => html`<li key=${x.exchange_id}>
      <${Link} href=${`/x/${x.exchange_id}`} class="row-link">
        <strong>${x.name}</strong>
        <span class="muted">${x.occasion_label} · ${formatDay(x.gift_day)}</span>
        <span class="status">${x.status === 'drawn' ? 'Names drawn' : 'Open'}${x.role === 'organizer' ? ' · you organize' : ''}</span>
      </${Link}>
    </li>`)}
  </ul>`;
}

export function LandingPage() {
  const auth = useAuth();
  const { meta } = useMeta();
  const start = () => navigate('/new');
  return html`<div class="stack">
    <section class="hero">
      <img class="hero-img" src="/static/img/personas/golden_retriever.webp" width="240" height="320"
        alt="Lofi the corgi as a Golden Retriever Energy card" />
      <h1>Gift exchanges, run by Lofi the corgi</h1>
      <p>Drop one link in the group chat. Everyone takes a 2-minute quiz, picks a lucky ticket
        that sets what they spend, and Lofi finds real gifts for a mystery friend.</p>
    </section>
    ${meta && html`<${NextOccasion} meta=${meta} />`}
    ${auth.user
      ? html`<button class="btn btn-primary" onClick=${start}>Start a gift exchange</button>`
      : html`<${SignInButton} label="Start a gift exchange" onSignedIn=${start} />`}
    <ol class="steps">
      <li>Start an exchange and paste the link in your group chat.</li>
      <li>Friends join, vote privately on the budget and get a Gift Personality card.</li>
      <li>Draw names, scratch a ticket, and Lofi shops for your mystery recipient.</li>
    </ol>
    ${auth.user && html`<section><h2>Your exchanges</h2><${MyExchanges} /></section>`}
  </div>`;
}
```

Create `static/js/pages/cardpage.js` (K4). The card shows even inside an in-app browser; only the "Start your own exchange" sign-in turns into the guard.

```js
// "/c/{card_id}": a shared Gift Personality card, public, with "Start your own exchange" (K4).
// The card shows even inside in-app browsers; only the sign-in button turns into the guard.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { navigate } from '../router.js';
import { CardShare, PersonaCard } from '../components/index.js';
import { personaFor, useAuth, useMeta } from './hooks.js';
import { ErrorBox, Loading, Screen } from './shared.js';
import { SignInButton } from './signin.js';

export function CardPage({ id }) {
  const auth = useAuth();
  const { meta } = useMeta();
  const [card, setCard] = useState(null);
  const [error, setError] = useState(null);
  const load = () => {
    setError(null);
    api.get(`/api/cards/${id}`).then(setCard, setError);
  };
  useEffect(load, [id]);
  const start = () => navigate('/new');
  if (error && error.code === 'NOT_FOUND') {
    return html`<${Screen} title="This card isn't here"><p>The link may be cut off. Make your own card by starting an exchange.</p></${Screen}>`;
  }
  if (error) return html`<${ErrorBox} error=${error} onRetry=${load} />`;
  if (!card) return html`<${Loading} />`;
  return html`<div class="stack">
    <${PersonaCard} card=${card} persona=${personaFor(meta, card.type)} />
    <${CardShare} card=${card} />
    <h2>Want your own Gift Personality?</h2>
    <p>Start a gift exchange with your friends. Lofi runs the quiz, the draw and the gift ideas.</p>
    ${auth.user
      ? html`<button class="btn btn-primary" onClick=${start}>Start your own exchange</button>`
      : html`<${SignInButton} label="Start your own exchange" onSignedIn=${start} />`}
  </div>`;
}
```

- [ ] **Step 4: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q
```

Expected: all pass.

- [ ] **Step 5: Manual check (iPhone size).**
  - Signed out, open http://localhost:8000. Expect the Lofi image (or its alt text until D's images land), the headline, "Next up: Singles' Day (11/11) · Wed, Nov 11 · in 4 days", "Start a gift exchange" with "You'll sign in with Google." and the full notice right under it.
  - Tap "Start a gift exchange". Expect Google's account chooser, then `/new`.
  - Go back to http://localhost:8000 signed in. Expect "Your exchanges" with "No exchanges yet…" (or your list).
  - Open http://localhost:8000/c/doesnotexist. Expect "This card isn't here" with "Start your own exchange". (D4 serves `index.html` plus preview tags at `/c/{card_id}`, so `CardPage` renders there; before D4 merges, A2's plain shell serves it the same way.)

- [ ] **Step 6: Commit.**

```bash
git add static/js/lib/occasions.js static/js/pages/landing.js static/js/pages/cardpage.js tests/test_frontend.py
git commit -m "Add the landing page with the next occasion and your exchanges, and the public card page"
```

### Task C3: Create an exchange and the invite (P0, ~60 min)

**Files:**
- Create: `static/js/lib/forms.js`, `static/js/lib/ladders.js`
- Create: `static/js/pages/create.js`, `static/js/pages/createfields.js`, `static/js/pages/invite.js`
- Test: `tests/test_frontend.py`

- [ ] **Step 1: Write the failing tests.** Add to the end of `tests/test_frontend.py`:

```python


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
```

- [ ] **Step 2: Run them to see them fail.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q -k "create or ladder or group_lines"
```

Expected: 5 failures with `ERR_MODULE_NOT_FOUND` for `static/js/lib/forms.js` and `static/js/lib/ladders.js`.

- [ ] **Step 3: Implement the rules.** Create `static/js/lib/forms.js` (the same limits the server checks; warnings never block) and `static/js/lib/ladders.js` (the preview must match `src/domain/draw.py` for every floor, which the test proves; after creation every screen shows the server's stored numbers).

```js
// Rules for the create form. The server checks the same ones (src/schemas.py); these give
// instant feedback. Limits come from GET /api/meta.
import { addDays, daysBetween } from './dates.js';

export const WRAP_UP_DAY = '2026-12-03';

export function limitsFrom(meta) {
  return { floorMin: meta.floor_min, floorMax: meta.floor_max,
    classicMin: meta.classic_min, classicMax: meta.classic_max };
}

function wholeIn(value, min, max) {
  const text = String(value).trim();
  return /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max;
}

// Returns {field: message} for each problem; empty when the form is fine.
export function checkCreate(f, today, limits) {
  const errors = {};
  const name = f.name.trim();
  if (!name) errors.name = 'Give your exchange a name.';
  else if (name.length > 60) errors.name = 'Keep the name to 60 characters.';
  if (!f.occasion) errors.occasion = 'Pick an occasion.';
  if (f.occasion === 'custom' && f.custom.trim().length > 40) errors.custom = 'Keep it to 40 characters.';
  if (!f.gift_day) errors.gift_day = 'Pick a gift day.';
  else if (f.gift_day < addDays(today, 1)) errors.gift_day = 'Pick a gift day from tomorrow on.';
  if (f.mode === 'lucky' && !wholeIn(f.floor, limits.floorMin, limits.floorMax)) {
    errors.floor = `Pick a whole-dollar floor from $${limits.floorMin} to $${limits.floorMax}.`;
  }
  if (f.mode === 'classic' && !wholeIn(f.classic, limits.classicMin, limits.classicMax)) {
    errors.classic = `Pick a whole-dollar amount from $${limits.classicMin} to $${limits.classicMax}.`;
  }
  return errors;
}

// Gentle warnings that never block creating.
export function createWarnings(f, today) {
  const out = [];
  if (!f.gift_day || f.gift_day <= today) return out;
  const days = daysBetween(today, f.gift_day);
  if (days < (f.style === 'mailing' ? 10 : 5)) out.push('Heads up: online orders may not arrive in time.');
  if (f.gift_day > WRAP_UP_DAY) out.push('Corgift wraps up Dec 3: draw by Dec 2 so Lofi can pick gifts.');
  return out;
}

// The body for POST /api/exchanges (CreateExchangeIn).
export function toCreateBody(f, timezone) {
  const lucky = f.mode === 'lucky';
  return {
    name: f.name.trim(),
    occasion: f.occasion,
    custom_occasion: f.occasion === 'custom' ? (f.custom.trim() || null) : null,
    gift_day: f.gift_day,
    timezone,
    style: f.style,
    budget_mode: f.mode,
    floor: lucky ? Number(f.floor) : null,
    classic_amount: lucky ? null : Number(f.classic),
    organizer_participates: f.takesPart,
  };
}
```
```js
// Ladder numbers and the group's draw result, worded for people.
// roundAmount/ladderTops must match src/domain/draw.py: tests/test_frontend.py checks every floor.
export const LADDER_LABELS = { chill: 'Chill', spicy: 'Spicy', wild: 'Wild', classic: 'Classic' };

export function roundAmount(x) {
  const step = x < 50 ? 5 : x < 200 ? 10 : 50;
  return Math.max(step, Math.floor(x / step + 0.5) * step);
}

export function ladderTops(floor, multipliers) {
  const tops = {};
  for (const name of ['chill', 'spicy', 'wild']) tops[name] = roundAmount(floor * multipliers[name]);
  return tops;
}

// "1 × $100 · 2 × $45 · 4 × $20 · 3 tickets left": totals only, never who drew what (T5).
export function tiersLine(tiers, ticketsLeft) {
  const mix = tiers.map((t) => `${t.count} × $${t.amount}`).join(' · ');
  if (ticketsLeft == null) return mix;
  return `${mix} · ${ticketsLeft} ${ticketsLeft === 1 ? 'ticket' : 'tickets'} left`;
}

export function groupResult(ex) {
  if (!ex.ladder) return null;
  if (ex.ladder === 'classic') {
    const amount = ex.draw_amount ?? ex.budget.classic_amount ?? ex.budget.floor;
    return `Your group went Classic: everyone gives $${amount}`;
  }
  return `Your group went ${LADDER_LABELS[ex.ladder]}`;
}
```

- [ ] **Step 4: Implement the form.** Create `static/js/pages/createfields.js` (the tap-only parts: occasion chips, budget mode, style, and the read-only ladder preview through D's `LadderPicker`). Create `static/js/pages/create.js`: every typing field lives here, with the notice line above the first field and again right above the submit button (A2). Lucky Draw is the default with a $20 floor; the organizer takes part by default; the time zone comes from the browser.

```js
// The tap-only parts of the create form: occasion, budget mode, style, ladder preview.
import { html } from '../ui.js';
import { formatDay } from '../lib/dates.js';
import { ladderTops } from '../lib/ladders.js';
import { pickableOccasions } from '../lib/occasions.js';
import { LadderPicker } from '../components/index.js';

function RadioChips({ name, value, options, onChange }) {
  return html`<div class="choices" role="radiogroup">
    ${options.map(([key, label]) => html`<label key=${key} class=${value === key ? 'chip chip-on' : 'chip'}>
      <input type="radio" name=${name} value=${key} checked=${value === key} onChange=${() => onChange(key)} />
      ${label}
    </label>`)}
  </div>`;
}

export function OccasionPicker({ occasions, value, today, onPick }) {
  const options = pickableOccasions(occasions, today).map((o) =>
    [o.key, o.suggested_gift_day ? `${o.label} · ${formatDay(o.suggested_gift_day)}` : o.label]);
  const pick = (key) => onPick(occasions.find((o) => o.key === key));
  return html`<fieldset class="field">
    <legend>Occasion</legend>
    <${RadioChips} name="occasion" value=${value} options=${options} onChange=${pick} />
  </fieldset>`;
}

export function ModePicker({ value, onChange }) {
  const options = [['lucky', 'Lucky Draw'], ['classic', 'Classic']];
  return html`<fieldset class="field">
    <legend>Budget</legend>
    <${RadioChips} name="mode" value=${value} options=${options} onChange=${onChange} />
    <p class="hint">${value === 'lucky'
      ? 'Everyone picks a ticket that sets what they spend, from the floor up.'
      : 'Everyone spends the same amount.'}</p>
  </fieldset>`;
}

export function StylePicker({ value, onChange }) {
  const options = [['in_person', 'In person'], ['mailing', 'By mail']];
  return html`<fieldset class="field">
    <legend>How gifts change hands</legend>
    <${RadioChips} name="style" value=${value} options=${options} onChange=${onChange} />
  </fieldset>`;
}

// The three ladders this floor makes, read-only (C3). After creation, screens show the
// server's stored numbers instead.
export function LadderPreview({ floor, meta }) {
  const n = Number(floor);
  if (!Number.isInteger(n) || n < meta.floor_min || n > meta.floor_max) return null;
  const none = { chill: false, spicy: false, wild: false };
  return html`<div class="field">
    <p class="hint">The smallest budget is $${n}. Each person privately ticks the ladders they're
      OK with, and the group gets the wildest one everybody ticked.</p>
    <${LadderPicker} ladders=${ladderTops(n, meta.ladder_multipliers)} floor=${n} value=${none} />
  </div>`;
}
```
```js
// "/new": the organizer sets up an exchange (C1-C6 in the PRD), then gets the invite (C7).
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { addDays, todayISO } from '../lib/dates.js';
import { checkCreate, createWarnings, limitsFrom, toCreateBody } from '../lib/forms.js';
import { nextOccasion } from '../lib/occasions.js';
import { useAuth, useMeta } from './hooks.js';
import { Button, ErrorBox, Loading, Screen } from './shared.js';
import { NoticeLine } from './notice.js';
import { SignInButton } from './signin.js';
import { LadderPreview, ModePicker, OccasionPicker, StylePicker } from './createfields.js';
import { InviteScreen } from './invite.js';

function zone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles';
  } catch {
    return 'America/Los_Angeles';
  }
}

function Field({ label, error, children }) {
  return html`<div class="field">
    <label>${label}${children}</label>
    ${error && html`<p class="field-error">${error}</p>`}
  </div>`;
}

const START = { name: '', occasion: '', custom: '', gift_day: '', style: 'in_person', mode: 'lucky',
  floor: '20', classic: '30', takesPart: true };

export function CreatePage() {
  const auth = useAuth();
  const { meta, error: metaError } = useMeta();
  const today = todayISO();
  const [f, setF] = useState(START);
  const [checked, setChecked] = useState(false);   // show field errors after the first try
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [created, setCreated] = useState(null);
  const set = (patch) => setF((old) => ({ ...old, ...patch }));

  useEffect(() => {
    if (!meta || f.occasion) return;
    const next = nextOccasion(meta.occasions, today);
    if (next) set({ occasion: next.key, gift_day: next.suggested_gift_day });
  }, [meta]);

  if (!auth.ready) return html`<${Loading} />`;
  if (!auth.user) {
    return html`<${Screen} title="Start a gift exchange" startOwn=${false}>
      <p>Sign in first, so Lofi knows who's organizing.</p><${SignInButton} />
    </${Screen}>`;
  }
  if (created) return html`<${InviteScreen} created=${created} takesPart=${f.takesPart} />`;
  if (metaError) return html`<${ErrorBox} error=${metaError} onRetry=${() => window.location.reload()} />`;
  if (!meta) return html`<${Loading} />`;

  const limits = limitsFrom(meta);
  const errors = checkCreate(f, today, limits);
  const show = (key) => (checked ? errors[key] : null);
  const pickOccasion = (o) => set({ occasion: o.key, gift_day: o.suggested_gift_day || f.gift_day });
  const value = (key) => (e) => set({ [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setChecked(true);
    if (busy || Object.keys(errors).length) return;
    setBusy(true);
    setError(null);
    try {
      setCreated(await api.post('/api/exchanges', toCreateBody(f, zone())));
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return html`<form class="stack create" onSubmit=${submit} novalidate>
    <h1>Start a gift exchange</h1>
    <${NoticeLine} />
    <${Field} label="Name" error=${show('name')}>
      <input type="text" maxlength="60" placeholder="4th Floor Weinstein" value=${f.name} onInput=${value('name')} />
    </${Field}>
    <${OccasionPicker} occasions=${meta.occasions} value=${f.occasion} today=${today} onPick=${pickOccasion} />
    ${show('occasion') && html`<p class="field-error">${show('occasion')}</p>`}
    ${f.occasion === 'custom' && html`<${Field} label="Occasion name (optional)" error=${show('custom')}>
      <input type="text" maxlength="40" placeholder="Mia's farewell" value=${f.custom} onInput=${value('custom')} />
    </${Field}>`}
    <${Field} label="Gift day" error=${show('gift_day')}>
      <input type="date" min=${addDays(today, 1)} value=${f.gift_day} onInput=${value('gift_day')} />
    </${Field}>
    ${createWarnings(f, today).map((w) => html`<p key=${w} class="hint">${w}</p>`)}
    <${ModePicker} value=${f.mode} onChange=${(mode) => set({ mode })} />
    ${f.mode === 'lucky'
      ? html`<${Field} label="Floor: the least anyone gives" error=${show('floor')}>
          <span class="money">$<input type="number" inputmode="numeric" step="1" min=${limits.floorMin}
            max=${limits.floorMax} value=${f.floor} onInput=${value('floor')} />USD</span>
        </${Field}>
        <${LadderPreview} floor=${f.floor} meta=${meta} />`
      : html`<${Field} label="Everyone gives" error=${show('classic')}>
          <span class="money">$<input type="number" inputmode="numeric" step="1" min=${limits.classicMin}
            max=${limits.classicMax} value=${f.classic} onInput=${value('classic')} />USD</span>
        </${Field}>`}
    <${StylePicker} value=${f.style} onChange=${(style) => set({ style })} />
    <label class="check">
      <input type="checkbox" checked=${f.takesPart} onChange=${(e) => set({ takesPart: e.target.checked })} />
      I'm taking part too
    </label>
    <p class="hint">Dates use your time zone: ${zone()}.</p>
    <${ErrorBox} error=${error} />
    <${NoticeLine} />
    <${Button} busy=${busy} busyText="Creating…">Create exchange</${Button}>
  </form>`;
}
```

- [ ] **Step 5: Implement the invite screen.** Create `static/js/pages/invite.js`. It shows the server's `invite_text` (which tells people to open the link in Safari or Chrome), copy with a fallback, the phone's share sheet where there is one, and the link alone. The organizer goes straight on to their own vote and quiz (edge case 6).

```js
// After creating: the ready-made invite to paste in the group chat (C7).
import { html } from '../ui.js';
import { navigate } from '../router.js';
import { canShare, shareText } from '../lib/clipboard.js';
import { CopyBox } from './shared.js';

export function InviteScreen({ created, takesPart }) {
  const go = () => navigate(`/x/${created.exchange_id}`);
  const share = () => {
    shareText(created.invite_text);
  };
  return html`<section class="stack">
    <h1>Your exchange is ready 🎉</h1>
    <p>Paste this in the group chat. It reminds people to open the link in Safari or Chrome.</p>
    <${CopyBox} text=${created.invite_text} label="Copy invite" multiline=${true} />
    ${canShare() && html`<button class="btn" onClick=${share}>Share…</button>`}
    <p class="hint">Just the link:</p>
    <${CopyBox} text=${created.invite_url} label="Copy link" />
    <button class="btn btn-primary" onClick=${go}>
      ${takesPart ? 'Next: join in yourself' : 'Go to your exchange'}
    </button>
  </section>`;
}
```

- [ ] **Step 6: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q
```

Expected: all pass.

- [ ] **Step 7: Manual check (iPhone size, signed in).**
  - Open http://localhost:8000/new. Expect the notice line at the top, Singles' Day picked with the gift day filled in, Lucky Draw picked, floor 20 and D's ladder preview showing $50 / $100 / $300, "I'm taking part too" ticked, and your time zone named.
  - Change the floor to 4 and tap "Create exchange". Expect "Pick a whole-dollar floor from $5 to $100." under the field and no request in the Network tab.
  - Pick Custom, type 41 characters: the field stops at 40. Pick a gift day 3 days out: expect "Heads up: online orders may not arrive in time." Pick Dec 12: expect the Dec 3 wrap-up line.
  - Switch to Classic: the floor and ladders go, "Everyone gives $30" shows.
  - Tap the phone keyboard into the Name field: the notice line above it stays visible.
  - Fill it in and double-tap "Create exchange". Expect one `POST /api/exchanges` in the Network tab and the invite screen. "Copy invite" says "Copied!"; "Next: join in yourself" opens `/x/{id}` (the exchange page comes in C4).

- [ ] **Step 8: Commit.**

```bash
git add static/js/lib/forms.js static/js/lib/ladders.js static/js/pages/create.js static/js/pages/createfields.js static/js/pages/invite.js tests/test_frontend.py
git commit -m "Add the create page with occasions, budget, ladder preview and the invite screen"
```

### Task C5: Quiz chat (P0, ~50 min)

Built before C4 because the exchange page imports it. The click-through check is in Task C4, Step 9.

**Files:**
- Create: `static/js/pages/quiz.js`, `static/js/pages/quizinputs.js`
- Test: `tests/test_frontend.py` (the existing parse, notice-line and page-size checks cover these files)

- [ ] **Step 1: Write the answer controls.** Create `static/js/pages/quizinputs.js`. One control per `QuizQuestion.kind`; Skip on every step (on the date step, "Keep {gift day}" is the skip); every typing box has the notice line inside its own box, so it stays in view when the keyboard opens. The date step (Q6) is a date picker limited to tomorrow through the day before the gift day, never free text (edge case 52). Answer formats are in **Contract additions** 2.

```js
// The answer controls for one quiz question, by kind (Q1). Every step can be skipped (Q5);
// skipping sends answer null. Typing boxes carry the notice line (A2).
import { html, useState } from '../ui.js';
import { addDays, formatDay, todayISO } from '../lib/dates.js';
import { NoticeLine } from './notice.js';

const MBTI = ['INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP',
  'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP'];
const ZODIAC = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio',
  'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];

function TextBox({ busy, onSend, placeholder = 'Type your answer' }) {
  const [text, setText] = useState('');
  const send = (e) => {
    e.preventDefault();
    if (text.trim()) onSend(text.trim());
  };
  return html`<form class="typing" onSubmit=${send}>
    <${NoticeLine} />
    <div class="typing-row">
      <input type="text" maxlength="200" enterkeyhint="send" placeholder=${placeholder} value=${text}
        disabled=${busy} onInput=${(e) => setText(e.target.value)} />
      <button class="btn btn-primary" type="submit" disabled=${busy || !text.trim()}>Send</button>
    </div>
  </form>`;
}

function Single({ q, busy, onAnswer }) {
  return html`<div class="stack">
    <div class="choices">
      ${q.choices.map((c) => html`<button key=${c} class="chip" disabled=${busy} onClick=${() => onAnswer(c, c)}>${c}</button>`)}
    </div>
    ${q.allow_free_text && html`<${TextBox} busy=${busy} placeholder="Or say it your way" onSend=${(t) => onAnswer(t, t)} />`}
  </div>`;
}

function Multi({ q, busy, onAnswer }) {
  const [picked, setPicked] = useState([]);
  const [extra, setExtra] = useState('');
  const toggle = (c) => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  const all = extra.trim() ? [...picked, extra.trim()] : picked;
  return html`<div class="stack">
    <div class="choices">
      ${q.choices.map((c) => html`<button key=${c} class=${picked.includes(c) ? 'chip chip-on' : 'chip'}
        aria-pressed=${picked.includes(c) ? 'true' : 'false'} disabled=${busy} onClick=${() => toggle(c)}>${c}</button>`)}
    </div>
    ${q.allow_free_text && html`<div class="typing">
      <${NoticeLine} />
      <input type="text" maxlength="200" placeholder="Anything else?" value=${extra} disabled=${busy}
        onInput=${(e) => setExtra(e.target.value)} />
    </div>`}
    <button class="btn btn-primary" disabled=${busy || !all.length} onClick=${() => onAnswer(all, all.join(', '))}>Done</button>
  </div>`;
}

// Q6: keep the group's gift day (answer null) or pick an earlier personal date.
function DateStep({ ex, busy, onAnswer }) {
  const tomorrow = addDays(todayISO(), 1);
  const latest = addDays(ex.gift_day, -1);
  const [sooner, setSooner] = useState(false);
  const [day, setDay] = useState('');
  const ok = day && day >= tomorrow && day <= latest;
  const keep = `Keep ${formatDay(ex.gift_day)}`;
  return html`<div class="stack">
    <div class="choices">
      <button class="chip" disabled=${busy} onClick=${() => onAnswer(null, keep)}>${keep}</button>
      ${latest >= tomorrow && html`<button class=${sooner ? 'chip chip-on' : 'chip'} disabled=${busy}
        onClick=${() => setSooner(true)}>I need it sooner</button>`}
    </div>
    ${sooner && html`<div class="typing">
      <${NoticeLine} />
      <label>My gift day
        <input type="date" min=${tomorrow} max=${latest} value=${day} disabled=${busy}
          onInput=${(e) => setDay(e.target.value)} />
      </label>
      <p class="hint">Your giver will see this date, not why.</p>
      <button class="btn btn-primary" disabled=${busy || !ok} onClick=${() => onAnswer(day, formatDay(day))}>
        ${ok ? `Use ${formatDay(day)}` : 'Pick a date'}
      </button>
    </div>`}
  </div>`;
}

// Sends [mbti, zodiac]; "" for one they don't know.
function MbtiZodiac({ busy, onAnswer }) {
  const [mbti, setMbti] = useState('');
  const [sign, setSign] = useState('');
  const shown = [mbti, sign].filter(Boolean).join(' · ');
  return html`<div class="stack">
    <label>MBTI
      <select value=${mbti} disabled=${busy} onChange=${(e) => setMbti(e.target.value)}>
        <option value="">Not sure</option>
        ${MBTI.map((m) => html`<option key=${m} value=${m}>${m}</option>`)}
      </select>
    </label>
    <label>Zodiac sign
      <select value=${sign} disabled=${busy} onChange=${(e) => setSign(e.target.value)}>
        <option value="">Not sure</option>
        ${ZODIAC.map((z) => html`<option key=${z} value=${z}>${z}</option>`)}
      </select>
    </label>
    <button class="btn btn-primary" disabled=${busy || !shown} onClick=${() => onAnswer([mbti, sign], shown)}>Done</button>
  </div>`;
}

export function QuizInput({ q, ex, busy, onAnswer }) {
  let body;
  if (q.kind === 'single') body = html`<${Single} q=${q} busy=${busy} onAnswer=${onAnswer} />`;
  else if (q.kind === 'multi') body = html`<${Multi} q=${q} busy=${busy} onAnswer=${onAnswer} />`;
  else if (q.kind === 'date') body = html`<${DateStep} ex=${ex} busy=${busy} onAnswer=${onAnswer} />`;
  else if (q.kind === 'mbti_zodiac') body = html`<${MbtiZodiac} busy=${busy} onAnswer=${onAnswer} />`;
  else body = html`<${TextBox} busy=${busy} onSend=${(t) => onAnswer(t, t)} />`;
  return html`<div class="quiz-input stack">
    ${body}
    ${q.kind !== 'date' && html`<button class="btn btn-quiet" disabled=${busy} onClick=${() => onAnswer(null, 'Skip')}>Skip</button>`}
  </div>`;
}
```

- [ ] **Step 2: Write the chat.** Create `static/js/pages/quiz.js`. It loads or resumes with `POST .../quiz` and `{step: 0, answer: null}` (**Contract additions** 1: step 0 means "give me the current question"; real questions count from 1), so a refresh or the Back button resumes at the server's step. The progress line shows `question.step` as is. After Dec 3, 1:00 PM PT the quiz simply carries on as the fixed quiz (B16), so it needs no "retired" handling; that message only appears in rounds and questions. Each answer carries its `step`; while it's in flight the controls are disabled (no double sends), and on an error the question comes back so they can answer again. Lofi's text is shown as plain text.

```js
// Lofi's personality quiz, chat style, one question at a time (Q1). The server keeps every
// answer, so a refresh resumes at the server's current step without a new model call.
// Step 0 means "give me the current question"; real questions count from 1.
import { html, useEffect, useRef, useState } from '../ui.js';
import { api } from '../api.js';
import { ErrorBox, Loading } from './shared.js';
import { QuizInput } from './quizinputs.js';

export function Quiz({ ex, onDone }) {
  const path = `/api/exchanges/${ex.exchange_id}/quiz`;
  const [question, setQuestion] = useState(null);
  const [chat, setChat] = useState([]);   // this visit's bubbles; the server has the real record
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const bottom = useRef(null);

  function apply(out) {
    if (out.card) onDone(out.card);
    else setQuestion(out.question);
  }

  function load() {
    setError(null);
    api.post(path, { step: 0, answer: null }).then(apply, setError);
  }
  useEffect(load, [path]);

  useEffect(() => {
    if (bottom.current) bottom.current.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [chat.length, question, busy]);

  async function answer(value, shown) {
    if (busy || !question) return;
    const asked = question;
    setBusy(true);
    setError(null);
    setChat((c) => [...c, { who: 'lofi', text: asked.text }, { who: 'me', text: shown }]);
    setQuestion(null);
    try {
      apply(await api.post(path, { step: asked.step, answer: value }));
    } catch (e) {
      setChat((c) => c.slice(0, -2));   // put the question back so they can answer again
      setQuestion(asked);
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  if (!question && !busy && !error) return html`<${Loading} text="Lofi is getting ready…" />`;
  return html`<section class="quiz stack">
    ${question && html`<p class="progress">Question ${question.step} of ${question.total} · about 2 minutes</p>`}
    <div class="chat" aria-live="polite">
      ${chat.map((m, i) => html`<p key=${i} class=${`bubble bubble-${m.who}`}>${m.text}</p>`)}
      ${question && html`<p class="bubble bubble-lofi">${question.text}</p>`}
      ${busy && html`<p class="bubble bubble-lofi typing">Lofi is thinking…</p>`}
    </div>
    <${ErrorBox} error=${error} onRetry=${question ? null : load} />
    ${question && html`<${QuizInput} key=${question.step} q=${question} ex=${ex} busy=${busy} onAnswer=${answer} />`}
    <div ref=${bottom}></div>
  </section>`;
}
```

- [ ] **Step 3: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q
```

Expected: all pass. `test_every_typing_box_shows_the_privacy_line` now also checks `quizinputs.js`.

- [ ] **Step 4: Commit.**

```bash
git add static/js/pages/quiz.js static/js/pages/quizinputs.js
git commit -m "Add Lofi's quiz chat with skip on every step and a resumable current question"
```

### Task C6: Mystery recipient and gift rounds (P0, ~50 min)

Built before C4 because the exchange page imports it. The click-through check is in Task C4, Step 9.

**Files:**
- Create: `static/js/pages/recipient.js`, `static/js/pages/rounds.js`
- Test: `tests/test_frontend.py` (`test_event_stream_parser_keeps_the_unfinished_tail` from C1 covers the stream reading; the parse and notice checks cover these files)

- [ ] **Step 1: Write the recipient view.** Create `static/js/pages/recipient.js` (H1, H2). It shows only what `RecipientOut` carries: D's `PersonaFaceCard` (type only, never the personal line, MBTI or zodiac), Lofi's summary, three hints, the avoid line, the amount, the due date and the exchange style. The name shows only when the server sends it (H4); before that, the time it will appear. It refetches when the page comes back into view, so a name reveal shows without a reload (N1).

```js
// The giver's mystery recipient (H1): persona type only, Lofi's summary, hints and avoid
// line, the amount and due date. The name appears only once the server sends it (H4).
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { formatDay, formatMoment } from '../lib/dates.js';
import { PersonaFaceCard } from '../components/index.js';
import { ErrorBox, Loading } from './shared.js';
import { Rounds } from './rounds.js';

export function Recipient({ ex }) {
  const id = ex.exchange_id;
  const [r, setR] = useState(null);
  const [error, setError] = useState(null);
  const load = () => {
    setError(null);
    api.get(`/api/exchanges/${id}/recipient`).then(setR, setError);
  };
  useEffect(() => {
    load();
    const wake = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', wake);
    return () => document.removeEventListener('visibilitychange', wake);
  }, [id]);

  if (error && !r) return html`<${ErrorBox} error=${error} onRetry=${load} />`;
  if (!r) return html`<${Loading} text="Lofi is fetching your mystery recipient…" />`;
  return html`<section class="recipient stack">
    <h1>${r.name ? `You're giving to ${r.name}` : 'Meet your mystery recipient'}</h1>
    <${PersonaFaceCard} persona=${r.persona} />
    <div class="card">
      <p class="eyebrow">Lofi's take</p>
      <p>${r.summary}</p>
      <ul class="hints">${r.hints.map((hint, i) => html`<li key=${i}>${hint}</li>`)}</ul>
      ${r.avoid.length > 0 && html`<p class="avoid"><strong>Avoid:</strong> ${r.avoid.join(', ')}</p>`}
    </div>
    <dl class="facts">
      <dt>Spend</dt><dd>$${r.amount}</dd>
      <dt>Gift due</dt><dd>${formatDay(r.due_date)} · ${r.style === 'mailing' ? 'mail it' : 'hand it over in person'}</dd>
      <dt>Their name</dt><dd>${r.name || `You'll find out ${formatMoment(r.name_reveal_at)}`}</dd>
    </dl>
    <${Rounds} ex=${ex} />
  </section>`;
}
```

- [ ] **Step 2: Write the rounds.** Create `static/js/pages/rounds.js` (G1, G2, G8). Round 1 starts by itself, with no tap, the first time the recipient page opens with no rounds yet (PRD G1): in Lucky Draw that's right after the scratch ("Meet your mystery recipient"), in Classic it's the first visit after the draw. It streams Lofi's steps in plain words, then shows 3 of D's `ProductCard`s. Rounds 2 and 3 need a tap: after a round, a feedback box (200 characters, with the notice line, optional) and "Different ideas (N rounds left)". The button is disabled while a round runs, and nothing is ever retried by itself (each round costs model calls): if the automatic round 1 fails, the error shows with a "Show me ideas" button to try again by hand. After Dec 3, 1:00 PM PT nothing starts by itself, and a `LOFI_UNAVAILABLE` answer ("Lofi has retired for the season") shows with no button. When the stream breaks or the giver comes back later, saved rounds come from `GET .../rounds`. Stream errors show the server's friendly message.

```js
// Gift rounds (G1, G2, G8): round 1 starts by itself the first time this page opens with no
// rounds; rounds 2 and 3 need a tap. Each streams Lofi's steps, then shows 3 products.
// Never retried automatically: each round costs model calls. Saved rounds come from the server.
import { html, useEffect, useRef, useState } from '../ui.js';
import { api } from '../api.js';
import { pastKeysEnd } from '../lib/dates.js';
import { ProductCard } from '../components/index.js';
import { NoticeLine } from './notice.js';
import { Button, ErrorBox, Loading, lofiRetired } from './shared.js';

const MAX_ROUNDS = 3;

export function Rounds({ ex }) {
  const path = `/api/exchanges/${ex.exchange_id}/rounds`;
  const [rounds, setRounds] = useState(null);
  const [steps, setSteps] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState('');
  const load = () => api.get(path).then((list) => {
    setRounds(list);
    setError(null);
  }, setError);
  useEffect(() => {
    load();
  }, [path]);

  async function ask() {
    if (busy) return;
    setBusy(true);
    setError(null);
    setSteps([]);
    try {
      const round = await api.stream(path, { feedback: feedback.trim() || null }, (evt) => {
        if (evt.type === 'step') setSteps((s) => [...s, evt.text]);
      });
      setRounds((list) => [...(list || []).filter((x) => x.number !== round.number), round]);
      setFeedback('');
    } catch (e) {
      setError(e);
      load();   // a round the server finished still shows up
    } finally {
      setBusy(false);
    }
  }

  // Round 1 starts by itself (G1), once per visit, and only when the server has no rounds yet.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (rounds && rounds.length === 0 && !autoStarted.current && !pastKeysEnd()) {
      autoStarted.current = true;
      ask();
    }
  }, [rounds]);

  if (!rounds && !error) return html`<${Loading} text="Checking for saved gift ideas…" />`;
  const list = rounds || [];
  const last = list[list.length - 1];
  const left = last ? last.rounds_left : MAX_ROUNDS;
  const retired = lofiRetired(error);
  return html`<section class="rounds stack">
    <h2>Gift ideas</h2>
    ${busy && html`<div class="chat" aria-live="polite">
      <p class="bubble bubble-lofi typing">Lofi is sniffing out gifts…</p>
      ${steps.map((s, i) => html`<p key=${i} class="step-line">${s}</p>`)}
    </div>`}
    <${ErrorBox} error=${error} onRetry=${rounds || retired ? null : load} />
    ${!busy && !retired && rounds && list.length === 0 && html`<${Button} onClick=${ask}>Show me ideas</${Button}>`}
    ${!busy && !retired && list.length > 0 && left > 0 && html`<div class="typing">
      <${NoticeLine} />
      <label for="feedback">What missed? (optional)</label>
      <textarea id="feedback" rows="2" maxlength="200" value=${feedback}
        placeholder="Too practical, more fun, something for their desk…"
        onInput=${(e) => setFeedback(e.target.value)} />
      <${Button} onClick=${ask}>Different ideas (${left} ${left === 1 ? 'round' : 'rounds'} left)</${Button}>
    </div>`}
    ${list.length > 0 && left === 0 && html`<p class="muted">That's all ${MAX_ROUNDS} rounds. Pick your favorite below.</p>`}
    ${[...list].reverse().map((r) => html`<div key=${r.number} class="round stack">
      <h3>Round ${r.number}</h3>
      ${r.changed && html`<p class="muted">${r.changed}</p>`}
      ${r.products.length === 0 && html`<p class="muted">Lofi couldn't find gifts that fit this time.</p>`}
      <div class="products">
        ${r.products.map((p) => html`<${ProductCard} key=${p.p_key} product=${p} saved=${false} />`)}
      </div>
    </div>`)}
  </section>`;
}
```

- [ ] **Step 3: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q
```

Expected: all pass.

- [ ] **Step 4: Commit.**

```bash
git add static/js/pages/recipient.js static/js/pages/rounds.js
git commit -m "Add the mystery recipient view and streamed gift rounds with feedback"
```

### Task C4: The exchange page, from preview to gift rounds (P0, ~120 min)

One page, `/x/{id}`, shows the right step for the person's state: preview (public) → sign in → join → vote → quiz → card → waiting room (with organizer tools) → after the draw: ticket pile → scratch → mystery recipient and gift rounds. The step always comes from the server's `ExchangeOut`; the page polls it every 5 s while visible (backing off on errors), so a refresh, the Back button or another phone lands on the right step.

**Files:**
- Create: `static/js/lib/steps.js`, `static/js/lib/text.js`
- Create: `static/js/pages/exchange.js`, `preview.js`, `closed.js`, `vote.js`, `cardstep.js`, `waiting.js`, `organizer.js`, `drawnight.js` (all in `static/js/pages/`)
- Test: `tests/test_frontend.py`

- [ ] **Step 1: Write the failing tests.** Add to the end of `tests/test_frontend.py`:

```python


# --- the exchange page's steps (C4) -----------------------------------------------------------

TICKED_NONE = {"chill": False, "spicy": False, "wild": False}


def exchange(status="open", mode="lucky", ladder=None, **me):
    """The parts of ExchangeOut that pickStep reads."""
    mine = {"participates": True, "vote": None, "quiz_done": False, "card": None, "in_draw": False,
            "ticket": None, "amount": None}
    mine.update(me)
    return {"status": status, "ladder": ladder, "budget": {"mode": mode, "floor": 20}, "me": mine}


SILVER = {"tier": "silver", "amount": 45}
STEPS = [
    ("vote comes first", exchange(), {}, "vote"),
    ("ticking none counts as a vote", exchange(vote=TICKED_NONE), {}, "quiz"),
    ("classic has no vote", exchange(mode="classic"), {}, "quiz"),
    ("the card shows right after the quiz", exchange(vote=TICKED_NONE), {"cardJustMade": {"type": "gym_rat"}}, "card"),
    ("waiting room", exchange(vote=TICKED_NONE, quiz_done=True), {}, "waiting"),
    ("changing the vote", exchange(vote=TICKED_NONE, quiz_done=True), {"changingVote": True}, "vote"),
    ("organizer not taking part", exchange(participates=False), {}, "waiting"),
    ("not in the draw", exchange(status="drawn", ladder="spicy"), {}, "observer"),
    ("pick a ticket", exchange(status="drawn", ladder="spicy", in_draw=True), {}, "pile"),
    ("scratch it", exchange(status="drawn", ladder="spicy", in_draw=True, ticket=SILVER), {}, "scratch"),
    ("then the recipient", exchange(status="drawn", ladder="spicy", in_draw=True, ticket=SILVER), {"scratched": True}, "recipient"),
    ("classic skips tickets", exchange(status="drawn", ladder="classic", in_draw=True, amount=20), {}, "recipient"),
]


@needs_node
@pytest.mark.parametrize("name,ex,local,step", STEPS, ids=[s[0] for s in STEPS])
def test_pick_step(name, ex, local, step):
    assert run_js("lib/steps.js", f"m.pickStep({json.dumps(ex)}, {json.dumps(local)})") == step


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
```

- [ ] **Step 2: Run them to see them fail.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q -k "pick_step or finished or draw_by"
```

Expected: 14 failures with `ERR_MODULE_NOT_FOUND` for `static/js/lib/steps.js` and `static/js/lib/text.js`.

- [ ] **Step 3: Implement the step logic and the sentences.** Create `static/js/lib/steps.js` and `static/js/lib/text.js`. `pickStep` reads only the server's state, plus two things the server doesn't track: the card that was just made, and whether this phone already scratched its ticket (a reload shows the same ticket under a fresh scratch layer, edge case 39). "Ticking none" is a vote (`vote` is a dict, not `null`).

```js
// Which screen a member sees on /x/{id}, and who has finished. The server's state decides;
// `local` holds only what the server doesn't track (a card just made, a ticket scratched).
export function pickStep(ex, local = {}) {
  const me = ex.me;
  if (ex.status !== 'drawn') {
    if (!me.participates) return 'waiting';
    if (ex.budget.mode === 'lucky' && (me.vote == null || local.changingVote)) return 'vote';
    if (local.cardJustMade) return 'card';
    if (!me.quiz_done) return 'quiz';
    return 'waiting';
  }
  if (!me.in_draw) return 'observer';
  const tickets = ex.ladder != null && ex.ladder !== 'classic';
  if (tickets && !me.ticket) return 'pile';
  if (tickets && !local.scratched) return 'scratch';
  return 'recipient';
}

// The draw waits for everyone: quiz done and, in Lucky Draw, a vote (ticking none counts).
export function isFinished(ex, m) {
  return Boolean(m.quiz_done && (ex.budget.mode !== 'lucky' || m.voted));
}

export function missingText(ex, m) {
  const parts = [];
  if (ex.budget.mode === 'lucky' && !m.voted) parts.push('vote');
  if (!m.quiz_done) parts.push('quiz');
  return parts.length ? `needs ${parts.join(' and ')}` : 'ready';
}

// Members taking part in the draw. An organizer who opted out is left out.
export function participants(ex) {
  return ex.members.filter((m) => !(m.is_me && !ex.me.participates));
}

// First names that appear twice: maybe one person on two Google accounts.
export function duplicateNames(members) {
  const seen = new Set();
  const dupes = new Set();
  for (const m of members) {
    const key = m.first_name.trim().toLowerCase();
    if (seen.has(key)) dupes.add(m.first_name);
    seen.add(key);
  }
  return [...dupes];
}
```
```js
// Sentences built from exchange data: budget rules, the invite, the draw-by date.
import { addDays, formatDay } from './dates.js';

export const LAST_DRAW_DAY = '2026-12-02';   // draws close at the end of Dec 2 PT

export function budgetLine(budget) {
  if (budget.mode === 'classic') return `Everyone gives $${budget.classic_amount}.`;
  return `The smallest budget is $${budget.floor}. You'll vote privately on how wild it can get.`;
}

export function inviteText(ex, link) {
  return `🎁 Join "${ex.name}" on Corgift (${ex.occasion_label}, gift day ${formatDay(ex.gift_day)})! ` +
    "Lofi the corgi runs a 2-minute quiz and finds gift ideas for whoever you draw.\n" +
    `Open this link in Safari or Chrome, not inside WeChat or Instagram:\n${link}`;
}

// Draw 3 days before the gift day (10 when mailing), and never after Dec 2.
export function drawByDay(ex) {
  const byGift = addDays(ex.gift_day, ex.style === 'mailing' ? -10 : -3);
  return byGift < LAST_DRAW_DAY ? byGift : LAST_DRAW_DAY;
}
```

- [ ] **Step 4: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q -k "pick_step or finished or draw_by"
```

Expected: 14 passed.

- [ ] **Step 5: Write the preview and the dead ends.** Create `static/js/pages/closed.js` (not found, drawn, full, removed; each with "Start your own exchange", so the visit still brings a sign-in) and `static/js/pages/preview.js` (J1). Signed out, "Join with Google" signs in and joins in the same tap. Signed in, it shows "Joining as you@gmail.com · Use another account", and warns when someone with their first name is already in (edge case 35). Join errors `REMOVED`, `EXCHANGE_DRAWN`, `EXCHANGE_FULL` and `NOT_FOUND` go to the matching friendly screen. A member opening a drawn exchange on a new device gets "Already in this exchange? Sign in".

```js
// Friendly dead ends, each with "Start your own exchange" so the visit still counts.
import { html } from '../ui.js';
import { Screen } from './shared.js';

const TEXT = {
  not_found: ["We can't find this exchange",
    'The link may be cut off or mistyped. Ask for it again, or start your own.'],
  drawn: ['Names are already drawn',
    'This exchange has drawn names, so nobody else can join. Start your own in a minute.'],
  full: ['This exchange is full',
    'It already has 16 people, the most an exchange can have. Start one for your own group!'],
  removed: ["You're not in this exchange",
    "The organizer took you off this exchange. If that's a mistake, ask them. Or start your own."],
};

export function Closed({ why, name, children }) {
  const [title, body] = TEXT[why] || TEXT.not_found;
  return html`<${Screen} title=${title}>
    ${name && html`<p class="muted">${name}</p>`}
    <p>${body}</p>
    ${children}
  </${Screen}>`;
}
```
```js
// What someone sees before joining (J1): name, occasion, gift day, who joined, the budget
// rules. Join signs them in first when needed, then joins in the same tap.
import { html, useState } from '../ui.js';
import { api } from '../api.js';
import { formatDay } from '../lib/dates.js';
import { budgetLine } from '../lib/text.js';
import { Button, ErrorBox } from './shared.js';
import { SignInButton, SwitchAccount } from './signin.js';
import { Closed } from './closed.js';

const CLOSED_BY_CODE = { REMOVED: 'removed', EXCHANGE_DRAWN: 'drawn', EXCHANGE_FULL: 'full', NOT_FOUND: 'not_found' };

export function PreviewView({ preview, user, onJoined, onClosed }) {
  const p = preview;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function join() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      onJoined(await api.post(`/api/exchanges/${p.exchange_id}/join`));
    } catch (e) {
      if (CLOSED_BY_CODE[e.code]) onClosed(CLOSED_BY_CODE[e.code]);
      else setError(e);
    } finally {
      setBusy(false);
    }
  }

  if (p.status !== 'open') {
    return html`<${Closed} why=${p.status} name=${p.name}>
      ${!user && html`<p>Already in this exchange? Sign in to see your part.</p><${SignInButton} title=${p.name} />`}
    </${Closed}>`;
  }
  const sameName = user && p.member_first_names.some((n) => n.toLowerCase() === user.firstName.toLowerCase());
  return html`<section class="stack">
    <p class="eyebrow">${p.organizer_first_name} invited you to</p>
    <h1>${p.name}</h1>
    <p>${p.occasion_label} · gift day ${formatDay(p.gift_day)} · ${p.style === 'mailing' ? 'gifts by mail' : 'gifts in person'}</p>
    <div class="card">
      <p>${budgetLine(p.budget)}</p>
      <p class="muted">Lofi the corgi runs a 2-minute quiz, then finds real gifts for whoever you draw.</p>
    </div>
    <div>
      <h2>${p.member_count} of ${p.max_members} joined</h2>
      <p>${p.member_first_names.length ? p.member_first_names.join(', ') : 'Be the first!'}</p>
    </div>
    ${user
      ? html`
        ${sameName && html`<p class="hint">${user.firstName} is already in. Is that you on another Google account?</p>`}
        <${Button} onClick=${join} busy=${busy} busyText="Joining…">Join</${Button}>
        <p class="hint">Joining as ${user.email} · <${SwitchAccount} /></p>`
      : html`<${SignInButton} label="Join with Google" title=${p.name} onSignedIn=${join} />`}
    <${ErrorBox} error=${error} />
  </section>`;
}
```

- [ ] **Step 6: Write the vote and card steps.** Create `static/js/pages/vote.js` (J2, J3: D's `LadderPicker` in edit mode; ticking none is allowed and labeled) and `static/js/pages/cardstep.js` (the new card right after the quiz: D's `PersonaCard` shows it, and D's `CardShare` right under it makes the picture and does save and share).

```js
// The private vibe vote (J2, J3): tick any ladders, or none. Only this person sees it.
import { html, useState } from '../ui.js';
import { api } from '../api.js';
import { LadderPicker } from '../components/index.js';
import { Button, ErrorBox } from './shared.js';

export function VoteStep({ ex, onSaved }) {
  const [value, setValue] = useState(ex.me.vote || { chill: false, spicy: false, wild: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const none = !value.chill && !value.spicy && !value.wild;

  async function save() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      onSaved(await api.put(`/api/exchanges/${ex.exchange_id}/vote`, value));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return html`<section class="stack">
    <h2>How wild can the budget get?</h2>
    <p>Tick every ladder you're OK with. Nobody sees your ticks, not even the organizer, and you
      can change them until the draw.</p>
    <${LadderPicker} ladders=${ex.budget.ladders} floor=${ex.budget.floor} value=${value} onChange=${setValue} />
    <p class="hint">The smallest budget is $${ex.budget.floor}. The group gets the wildest ladder
      everyone ticked. If nobody's ticks line up, everyone gives $${ex.budget.floor}.</p>
    <${ErrorBox} error=${error} />
    <${Button} onClick=${save} busy=${busy} busyText="Saving…">${none ? 'Save: none for me' : 'Save my vote'}</${Button}>
  </section>`;
}
```
```js
// Right after the quiz: the new Gift Personality card, to save or share (K3, K4).
// PersonaCard only shows it; CardShare (right under it) makes the picture and saves or shares.
import { html } from '../ui.js';
import { CardShare, PersonaCard } from '../components/index.js';
import { personaFor, useMeta } from './hooks.js';

export function CardStep({ card, onContinue }) {
  const { meta } = useMeta();
  return html`<section class="stack">
    <h2>Lofi says you're…</h2>
    <${PersonaCard} card=${card} persona=${personaFor(meta, card.type)} />
    <${CardShare} card=${card} />
    <p class="hint">Friends who open your card can start their own exchange.</p>
    <p class="hint">Your card shows only your type, MBTI, zodiac and Lofi's line. Your answers stay private.</p>
    <button class="btn btn-primary" onClick=${onContinue}>Continue</button>
  </section>`;
}
```

- [ ] **Step 7: Write the waiting room and organizer tools.** Create `static/js/pages/organizer.js` and `static/js/pages/waiting.js` (S1: who joined, who is ready, how many voted, never how). The organizer sees who isn't ready and what they still need, a Remove button for each other person (with a confirm; removed people can't rejoin), a duplicate-name hint, the draw-by date, and "Draw names", which stays off until at least 3 people are in and everyone is ready. Tapping it shows the D2 notice "After the draw, nobody else can join." with who's in, the 3-person note and the mailing note, then "Draw now".

```js
// Organizer tools before the draw: who isn't ready, remove someone (D5), and Draw (D1, D2).
// The draw waits for everyone (team decision); the server checks it again.
import { html, useState } from '../ui.js';
import { api } from '../api.js';
import { daysBetween, formatDay, todayISO } from '../lib/dates.js';
import { duplicateNames, isFinished, missingText, participants } from '../lib/steps.js';
import { drawByDay } from '../lib/text.js';
import { Button, ErrorBox } from './shared.js';

export function OrganizerPanel({ ex, onEx }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(null);   // 'draw' or the ref being removed
  const [error, setError] = useState(null);
  const people = participants(ex);
  const waiting = people.filter((m) => !isFinished(ex, m));
  const tooFew = people.length < 3;
  const dupes = duplicateNames(people);
  const today = todayISO();
  const drawBy = drawByDay(ex);

  async function run(key, request) {
    if (busy) return;
    setBusy(key);
    setError(null);
    try {
      onEx(await request());
      setConfirming(false);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }
  const remove = (m) => {
    if (!window.confirm(`Remove ${m.first_name}? They can't rejoin with this Google account.`)) return;
    run(m.ref, () => api.del(`/api/exchanges/${ex.exchange_id}/members/${m.ref}`));
  };
  const draw = () => run('draw', () => api.post(`/api/exchanges/${ex.exchange_id}/draw`));

  return html`<div class="card stack organizer">
    <h2>Organizer tools</h2>
    <ul class="people">
      ${people.filter((m) => !m.is_me).map((m) => html`<li key=${m.ref}>
        <span>${m.first_name} <span class=${isFinished(ex, m) ? 'status done' : 'status'}>${missingText(ex, m)}</span></span>
        <button class="btn-link danger" disabled=${Boolean(busy)} onClick=${() => remove(m)}>
          ${busy === m.ref ? 'Removing…' : 'Remove'}</button>
      </li>`)}
    </ul>
    ${dupes.length > 0 && html`<p class="hint">Two people are called ${dupes.join(', ')}. Check it isn't one person on two Google accounts.</p>`}
    ${tooFew && html`<p class="hint">You need at least 3 people to draw (now ${people.length}).</p>`}
    ${!tooFew && waiting.length > 0 && html`<p class="hint">Draw opens when everyone is ready. Waiting on ${waiting.map((m) => m.first_name).join(', ')}.</p>`}
    <p class="hint">${drawBy > today ? `Draw by ${formatDay(drawBy)} so everyone has time to shop.` : 'Draw as soon as everyone is ready.'}</p>
    ${!confirming && html`<${Button} disabled=${tooFew || waiting.length > 0} onClick=${() => setConfirming(true)}>Draw names</${Button}>`}
    ${confirming && html`<div class="confirm stack" role="alertdialog" aria-label="Confirm the draw">
      <p><strong>After the draw, nobody else can join.</strong></p>
      <p>${people.length} people are in: ${people.map((m) => m.first_name).join(', ')}.</p>
      ${people.length === 3 && html`<p class="hint">With 3 people, you might guess who's giving to you. That's part of the fun.</p>`}
      ${ex.style === 'mailing' && daysBetween(today, ex.gift_day) < 7 && html`
        <p class="hint">Mailing gifts: names show 7 days before the gift day, so everyone sees their recipient's name right away.</p>`}
      <${Button} onClick=${draw} busy=${busy === 'draw'} busyText="Drawing…">Draw now</${Button}>
      <button class="btn btn-quiet" disabled=${busy === 'draw'} onClick=${() => setConfirming(false)}>Not yet</button>
    </div>`}
    <${ErrorBox} error=${error} />
  </div>`;
}
```
```js
// The waiting room (journey 6.2 step 6, S1): who joined, who is ready, invite more, your card.
// The organizer also gets their tools here.
import { html } from '../ui.js';
import { formatDay } from '../lib/dates.js';
import { isFinished } from '../lib/steps.js';
import { inviteText } from '../lib/text.js';
import { PersonaCard } from '../components/index.js';
import { personaFor, useMeta } from './hooks.js';
import { CopyBox } from './shared.js';
import { OrganizerPanel } from './organizer.js';

export function Waiting({ ex, onEx, onChangeVote }) {
  const { meta } = useMeta();
  const me = ex.me;
  const link = `${window.location.origin}/x/${ex.exchange_id}`;
  const lucky = ex.budget.mode === 'lucky';
  return html`<section class="stack">
    ${me.participates && html`<p class="ok">You're all set! ${ex.is_organizer
      ? 'Draw names once everyone is ready.'
      : `${ex.organizer_first_name} will draw names once everyone is ready.`}</p>`}
    ${me.personal_date && html`<p class="hint">You asked for your gift by ${formatDay(me.personal_date)}.</p>`}
    <div class="card">
      <h2>${ex.member_count} of ${ex.max_members} joined</h2>
      <ul class="members">
        ${ex.members.map((m) => html`<li key=${m.ref}>
          <span>${m.first_name}${m.is_me ? ' (you)' : ''}${m.is_organizer ? ' · organizer' : ''}</span>
          <span class=${isFinished(ex, m) ? 'status done' : 'status'}>${isFinished(ex, m) ? 'ready' : 'still joining'}</span>
        </li>`)}
      </ul>
      <p class="hint">${lucky ? `${ex.voted_count} voted · ` : ''}${ex.quiz_done_count} finished the quiz</p>
    </div>
    ${ex.is_organizer && html`<${OrganizerPanel} ex=${ex} onEx=${onEx} />`}
    <div class="card stack">
      <h2>Invite more</h2>
      <${CopyBox} text=${inviteText(ex, link)} label="Copy invite" multiline=${true} />
    </div>
    ${me.card && html`<div class="stack">
      <h2>Your card</h2>
      <${PersonaCard} card=${me.card} persona=${personaFor(meta, me.card.type)} />
    </div>`}
    ${me.participates && lucky && html`<button class="btn-link" onClick=${onChangeVote}>Change my budget vote</button>`}
  </section>`;
}
```

- [ ] **Step 8: Write draw night and the page itself.** Create `static/js/pages/drawnight.js` (the group's result line and tier totals only, the pile with D's `TicketPile`, the scratch with D's `ScratchTicket`) and `static/js/pages/exchange.js`. In `exchange.js`, `seq` makes sure a poll that started before an action (join, vote, remove, draw) can't overwrite that action's fresher answer, and a member who suddenly gets `NOT_MEMBER` sees "You're not in this exchange" (they were removed).

```js
// Draw night: the group's result (D3, T5), the ticket pile (T3) and the scratch (T4).
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { groupResult, tiersLine } from '../lib/ladders.js';
import { ScratchTicket, TicketPile } from '../components/index.js';
import { ErrorBox, Loading } from './shared.js';

// Totals only: never who drew what.
export function GroupResult({ ex }) {
  const line = groupResult(ex);
  if (!line) return null;
  return html`<div class="card result">
    <h2>${line}</h2>
    ${ex.tiers && html`<p>${tiersLine(ex.tiers, ex.tickets_left)}</p>`}
  </div>`;
}

export function Pile({ ex, reload }) {
  const path = `/api/exchanges/${ex.exchange_id}/pile`;
  const [pile, setPile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const [error, setError] = useState(null);
  const load = () => api.get(path).then(setPile, setError);
  useEffect(() => {
    load();
  }, [path, ex.tickets_left]);

  async function pick(index) {
    if (busy) return;
    setBusy(true);
    setNote(null);
    setError(null);
    try {
      await api.post(`${path}/${index}`);
      await reload();
    } catch (e) {
      if (e.code === 'TICKET_TAKEN') {
        setNote('Someone grabbed that one a second before you. Pick another!');
        load();
      } else if (e.code === 'ALREADY_HAS_TICKET') {
        reload().catch(() => {});
      } else {
        setError(e);
      }
    } finally {
      setBusy(false);
    }
  }

  return html`<section class="stack">
    <${GroupResult} ex=${ex} />
    <h2>Pick a ticket</h2>
    <p>Your ticket sets how much you'll spend. Tap one: it's yours, no swaps.</p>
    ${note && html`<p class="hint" role="status">${note}</p>`}
    <${ErrorBox} error=${error} onRetry=${load} />
    ${pile ? html`<${TicketPile} tickets=${pile.tickets} busy=${busy} onPick=${pick} />` : html`<${Loading} />`}
  </section>`;
}

export function Scratch({ ex, onDone }) {
  const [revealed, setRevealed] = useState(false);
  const ticket = ex.me.ticket;
  return html`<section class="stack">
    <h2>Scratch your ticket</h2>
    <${ScratchTicket} tier=${ticket.tier} amount=${ticket.amount} onRevealed=${() => setRevealed(true)} />
    ${revealed && html`<button class="btn btn-primary" onClick=${onDone}>Meet your mystery recipient</button>`}
  </section>`;
}

// After the draw, for an organizer who isn't taking part.
export function Observer({ ex }) {
  return html`<section class="stack">
    <${GroupResult} ex=${ex} />
    <p>${ex.is_organizer ? "You're organizing this one without taking part." : "You're not in this draw."}
      ${' '}Everyone else is picking tickets and shopping now.</p>
  </section>`;
}
```
```js
// "/x/{id}": one page for everything about an exchange. The server's state picks the step
// (lib/steps.js); the page polls it every 5 s while visible, so a refresh, the Back button or
// another phone always lands on the right step.
import { html, useCallback, useEffect, useRef, useState } from '../ui.js';
import { api } from '../api.js';
import { formatDay } from '../lib/dates.js';
import { pickStep } from '../lib/steps.js';
import { readFlag, useAuth, usePolling, writeFlag } from './hooks.js';
import { ErrorBox, Loading } from './shared.js';
import { Closed } from './closed.js';
import { PreviewView } from './preview.js';
import { VoteStep } from './vote.js';
import { Quiz } from './quiz.js';
import { CardStep } from './cardstep.js';
import { Waiting } from './waiting.js';
import { GroupResult, Observer, Pile, Scratch } from './drawnight.js';
import { Recipient } from './recipient.js';

const POLL_MS = 5000;

function Head({ ex }) {
  return html`<header class="ex-head">
    <h1>${ex.name}</h1>
    <p class="muted">${ex.occasion_label} · gift day ${formatDay(ex.gift_day)}</p>
  </header>`;
}

export function ExchangePage({ id }) {
  const auth = useAuth();
  const uid = auth.user ? auth.user.uid : null;
  const scratchKey = `corgift:scratched:${id}`;
  const [ex, setEx] = useState(null);
  const [preview, setPreview] = useState(null);
  const [closed, setClosed] = useState(null);   // not_found | removed | drawn | full
  const [error, setError] = useState(null);
  const [local, setLocal] = useState({ changingVote: false, cardJustMade: null, scratched: readFlag(scratchKey) });
  const wasMember = useRef(false);
  const seq = useRef(0);   // newer answers win over older polls
  const set = (patch) => setLocal((old) => ({ ...old, ...patch }));

  useEffect(() => {
    wasMember.current = false;
  }, [uid]);

  // A fresh ExchangeOut from an action (join, vote, remove, draw) beats any poll in flight.
  const accept = (next) => {
    seq.current += 1;
    wasMember.current = true;
    setEx(next);
  };

  const load = useCallback(async () => {
    if (closed) return;
    const mine = ++seq.current;
    const knewMember = wasMember.current;
    try {
      if (uid) {
        try {
          const full = await api.get(`/api/exchanges/${id}`);
          if (mine === seq.current) {
            wasMember.current = true;
            setEx(full);
            setError(null);
          }
          return;
        } catch (e) {
          if (e.code !== 'NOT_MEMBER') throw e;
          if (knewMember) {
            if (mine === seq.current) setClosed('removed');
            return;
          }
        }
      }
      const pre = await api.get(`/api/exchanges/${id}/preview`);
      if (mine === seq.current) {
        setEx(null);
        setPreview(pre);
        setError(null);
      }
    } catch (e) {
      if (mine !== seq.current) return;
      if (e.code === 'NOT_FOUND') {
        setClosed('not_found');
        return;
      }
      setError(e);
      throw e;   // usePolling backs off
    }
  }, [id, uid, closed]);
  usePolling(load, POLL_MS, [load]);
  const reload = () => load();

  if (closed) return html`<${Closed} why=${closed} />`;
  if (!ex && !preview) {
    return error
      ? html`<${ErrorBox} error=${error} onRetry=${() => reload().catch(() => {})} />`
      : html`<${Loading} />`;
  }
  if (!ex) {
    return html`<${PreviewView} preview=${preview} user=${auth.user} onJoined=${accept} onClosed=${setClosed} />`;
  }

  const step = pickStep(ex, local);
  const views = {
    vote: () => html`<${VoteStep} ex=${ex} onSaved=${(next) => { accept(next); set({ changingVote: false }); }} />`,
    quiz: () => html`<${Quiz} ex=${ex} onDone=${(card) => { set({ cardJustMade: card }); reload().catch(() => {}); }} />`,
    card: () => html`<${CardStep} card=${local.cardJustMade} onContinue=${() => set({ cardJustMade: null })} />`,
    waiting: () => html`<${Waiting} ex=${ex} onEx=${accept} onChangeVote=${() => set({ changingVote: true })} />`,
    observer: () => html`<${Observer} ex=${ex} />`,
    pile: () => html`<${Pile} ex=${ex} reload=${reload} />`,
    scratch: () => html`<${Scratch} ex=${ex} onDone=${() => { writeFlag(scratchKey); set({ scratched: true }); }} />`,
    recipient: () => html`<div class="stack"><${GroupResult} ex=${ex} /><${Recipient} ex=${ex} /></div>`,
  };
  return html`<div class="stack">
    <${Head} ex=${ex} />
    ${error && html`<p class="notice-soft" role="status">Reconnecting…</p>`}
    ${views[step]()}
  </div>`;
}
```

- [ ] **Step 9: Run all the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py tests/test_smoke.py -q
```

Expected: all pass.

- [ ] **Step 10: Manual check: the full path (iPhone size, memory store).** Use three Google accounts: the organizer in a normal window (A), and two friends in two other Chrome profiles (B, C). Keep the Network tab open in each.
  - **Preview (J1):** in B, signed out, open the exchange link from C3. Expect the organizer's name, the exchange name, occasion, gift day, "The smallest budget is $20. You'll vote privately on how wild it can get.", who has joined, and "Join with Google" with the full notice under it.
  - **Join:** tap "Join with Google". Expect the account chooser, then straight to the vote step (one tap did both). Refresh: still on the vote step.
  - **Vote (J2):** tick nothing. Expect "Save: none for me"; save, and the quiz starts. Tap the browser's Back button and forward again: still the quiz.
  - **Quiz (C5's check):** answer a single-choice question, skip one, type a free-text answer (the notice line stays visible above the box while the keyboard is up), pick MBTI only on the MBTI/zodiac step. Refresh mid-quiz: expect the same question again, with no new `POST .../quiz` until you answer. On the date step, "I need it sooner" opens a date picker that won't go past the day before the gift day.
  - **Card:** expect D's card and "Continue", then the waiting room: "3 of 16 joined" style count, each person "ready" or "still joining", "Invite more" with copy.
  - **Organizer (A):** finish A's own vote and quiz. In A's waiting room expect "Organizer tools", C listed with "needs vote and quiz", and "Draw names" disabled with "Draw opens when everyone is ready. Waiting on C". Within 5 s of C finishing on their phone, the button turns on with no refresh.
  - **Remove (D5):** add a fourth account D, join, then in A tap Remove next to D and confirm. Within 5 s D's page shows "You're not in this exchange" with "Start your own exchange". D opens the link again and taps Join: same screen.
  - **Draw (D1, D2):** in A tap "Draw names". Expect "After the draw, nobody else can join.", the names, and the 3-person note. Tap "Draw now" twice fast: one `POST .../draw` in the Network tab. Expect A's page to move to the pile.
  - **Closed link:** in a fifth, signed-out window open the link. Expect "Names are already drawn" and "Already in this exchange? Sign in".
  - **Pile and scratch (T3, T4, T5):** in B and C at the same moment, tap the same ticket. One gets the ticket; the other sees "Someone grabbed that one a second before you. Pick another!" and the pile refreshes. The group line shows only totals ("Your group went Classic: everyone gives $20" here, because B ticked none). For a Lucky result, repeat with everyone ticking Spicy: "Your group went Spicy" and "1 × $100 · … · N tickets left". Scratch (or tap D's reveal button); "Meet your mystery recipient" appears. Refresh before tapping it: the same ticket comes back under a fresh layer.
  - **Recipient and rounds (C6's check):** expect the persona type image and name only, Lofi's summary, three hints, an "Avoid:" line if they mentioned one, the amount, the due date, and "You'll find out {date}" for the name. Without any tap, round 1 starts as soon as the page opens: Lofi's steps appear one by one, then 3 products. Refresh: round 1 shows again from the server and no new round starts. Type feedback, tap "Different ideas (2 rounds left)". Leave the page during a round and come back: saved rounds show.
  - **DevTools privacy spot check:** in B's Network tab, open `GET /api/exchanges/{id}` and `GET .../recipient`: no other person's vote, ticket amount, uid, email, personal line or quiz answers.

- [ ] **Step 11: Commit.**

```bash
git add static/js/lib/steps.js static/js/lib/text.js static/js/pages/exchange.js static/js/pages/preview.js static/js/pages/closed.js static/js/pages/vote.js static/js/pages/cardstep.js static/js/pages/waiting.js static/js/pages/organizer.js static/js/pages/drawnight.js tests/test_frontend.py
git commit -m "Add the exchange page: preview, join, vote, quiz, card, waiting room, organizer tools and draw night"
```

### Task C7: Error and empty states everywhere (P0, ~40 min)

**Files:**
- Create: `static/js/pages/offline.js`
- Modify: `static/js/app.js` (two lines), `static/css/layout.css` (append)
- Test: `tests/test_frontend.py`

- [ ] **Step 1: Write the failing test.** Add to the end of `tests/test_frontend.py`:

```python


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
```

- [ ] **Step 2: Run it to see it fail.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q -k "show_errors or offline"
```

Expected: `test_pages_that_call_the_api_show_errors` passes (every page from C2 to C4 already shows errors), and `test_app_shows_an_offline_banner` fails with `AssertionError`.

- [ ] **Step 3: Implement.** Create `static/js/pages/offline.js`:

```js
// A thin banner while the phone is offline, so failed taps make sense.
import { html, useEffect, useState } from '../ui.js';

export function OfflineBanner() {
  const [offline, setOffline] = useState(navigator.onLine === false);
  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  if (!offline) return null;
  return html`<p class="offline" role="status">You're offline. Corgift catches up when you're back.</p>`;
}
```

In `static/js/app.js`, add the import after the `NoticeLine` import:

```js
import { NoticeLine } from './pages/notice.js';
import { OfflineBanner } from './pages/offline.js';
```

and the banner right under the header, replacing the line `    <${Header} auth=${auth} />` with:

```js
    <${Header} auth=${auth} />
    <${OfflineBanner} />
```

Append to `static/css/layout.css`:

```css

/* Offline banner (C7) */
.offline {
  position: sticky; top: 0; z-index: 5; margin: 0 -16px; padding: 8px 16px;
  background: var(--color-text, #2b2118); color: var(--color-bg, #fff8ef);
  font-size: 14px; text-align: center;
}
```

- [ ] **Step 4: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py tests/test_smoke.py -q && scripts/check.sh
```

Expected: all pass, then "All checks passed."

- [ ] **Step 5: Manual check of every error and empty state (iPhone size).**
  - DevTools → Offline on the exchange page: the dark "You're offline…" bar shows, the page says "Reconnecting…" and keeps the last state; back online, both go within about 5 s and the poll resumes.
  - Offline, tap "Join", "Save my vote", a quiz answer, and open a recipient page with no rounds yet (round 1 starts by itself, then "Show me ideas" appears): each shows "Can't reach Corgift. Check your connection and try again." and the button comes back.
  - http://localhost:8000/x/zzzzzzzzzz: "We can't find this exchange" with "Start your own exchange".
  - A 17th person joining a full exchange (or `EXCHANGE_FULL` from the server): "This exchange is full".
  - Landing with no exchanges: "No exchanges yet…". A round with zero products: "Lofi couldn't find gifts that fit this time."
  - Type `<b>hi</b>` as an exchange name and as a quiz answer: both show the tags as plain text, never bold.
  - Run the overview's phone script steps 1, 2 and 4 on a real iPhone and Android phone after S2.

- [ ] **Step 6: Commit.**

```bash
git add static/js/pages/offline.js static/js/app.js static/css/layout.css tests/test_frontend.py
git commit -m "Show an offline banner and check every page that calls the API shows its errors"
```

---

## P1 (Nov 8-10)

Each P1 task needs its backend part on `main` first (A-P1 or B-P1, as named). Until then, the screen shows the server's error message, which is fine.

### Task C8: Name reveal moment (P1, ~20 min)

Needs A-P1 (H4: `RecipientOut.name` filled from `name_reveal_at`). P0 already prints the name in the heading; this adds the one-time reveal moment.

**Files:**
- Create: `static/js/pages/namereveal.js`
- Modify: `static/js/pages/recipient.js` (two places)

- [ ] **Step 1: Implement.** Create `static/js/pages/namereveal.js`:

```js
// The name-reveal moment (H4): shown once, the first time the server sends the name.
import { html, useState } from '../ui.js';
import { readFlag, writeFlag } from './hooks.js';

export function NameReveal({ exchangeId, name }) {
  const key = `corgift:named:${exchangeId}`;
  const [seen, setSeen] = useState(readFlag(key));
  if (!name || seen) return null;
  const close = () => {
    writeFlag(key);
    setSeen(true);
  };
  return html`<div class="card reveal-moment stack" role="status">
    <p class="eyebrow">Name reveal</p>
    <h2>Your mystery recipient is ${name}!</h2>
    <p>Lofi kept the secret until now. Time to get that gift ready.</p>
    <button class="btn btn-primary" onClick=${close}>Got it</button>
  </div>`;
}
```

In `static/js/pages/recipient.js`, replace `import { Rounds } from './rounds.js';` with:

```js
import { Rounds } from './rounds.js';
import { NameReveal } from './namereveal.js';
```

and replace this line:

```js
  return html`<section class="recipient stack">
```

with:

```js
  return html`<section class="recipient stack">
    <${NameReveal} exchangeId=${id} name=${r.name} />
```

- [ ] **Step 2: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q
```

Expected: all pass.

- [ ] **Step 3: Manual check.** With the memory store, set a giver's name reveal time in the past (A's test helper, or a gift day today for an in-person exchange), open `/x/{id}` as that giver: expect "Name reveal · Your mystery recipient is {name}!" above the card. Tap "Got it", refresh: the moment doesn't come back, the heading still says "You're giving to {name}".

- [ ] **Step 4: Commit.**

```bash
git add static/js/pages/namereveal.js static/js/pages/recipient.js
git commit -m "Show a one-time name reveal moment to givers"
```

### Task C9: Gift-day reveal with the reveal picture (P1, ~40 min)

Needs A-P1 (`GET`/`POST /api/exchanges/{id}/reveal`, V1) and D-P1 (`RevealComposer`, V2).

**Files:**
- Create: `static/js/pages/reveal.js`
- Modify: `static/js/pages/exchange.js` (two places)

- [ ] **Step 1: Implement.** Create `static/js/pages/reveal.js`. Nothing opens by itself (team decision): from the due date on, the recipient taps "I got my gift, reveal!". It works whether or not they picked or scratched a ticket (edge case 58). `RevealOut.amount` is `null` when their giver never picked a ticket: the screen then skips the amount (and the tier, which is null too), and D's `RevealComposer` skips it in the picture.

```js
// The gift-day reveal (V1): on or after their due date, the recipient taps to see who gave,
// then makes the reveal picture with D's RevealComposer (V2). Nothing opens by itself.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { formatDay, todayISO } from '../lib/dates.js';
import { RevealComposer } from '../components/index.js';
import { Button, ErrorBox } from './shared.js';

const TIER_NAMES = { golden: '🏆 Golden Corgi', silver: '🥈 Silver Corgi', bronze: '🥉 Bronze Corgi', puppy: '🐾 Puppy' };

export function GiftDayReveal({ ex }) {
  const path = `/api/exchanges/${ex.exchange_id}/reveal`;
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    api.get(path).then(setStatus, setError);
  }, [path]);

  async function open() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      setStatus(await api.post(path));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  if (!status) return error ? html`<${ErrorBox} error=${error} />` : null;
  if (status.revealed && status.reveal) {
    const r = status.reveal;
    // amount is null when their giver never picked a ticket: skip that part.
    const ticket = [r.tier && TIER_NAMES[r.tier], r.amount != null && `$${r.amount}`].filter(Boolean).join(' · ');
    return html`<section class="card stack">
      <p class="eyebrow">Gift-day reveal</p>
      <h2>${r.giver_first_name} was your giver!</h2>
      ${ticket && html`<p>${r.giver_first_name} · ${ticket}</p>`}
      <${RevealComposer} card=${r.card} reveal=${r} />
    </section>`;
  }
  if (todayISO() < status.available_from) {
    return html`<p class="hint">Your gift-day reveal opens ${formatDay(status.available_from)}.</p>`;
  }
  return html`<section class="card stack">
    <h2>Got your gift?</h2>
    <p>Tap to find out who gave it to you.</p>
    <${Button} onClick=${open} busy=${busy} busyText="Revealing…">I got my gift, reveal!</${Button}>
    <${ErrorBox} error=${error} />
  </section>`;
}
```

In `static/js/pages/exchange.js`, replace `import { Recipient } from './recipient.js';` with:

```js
import { Recipient } from './recipient.js';
import { GiftDayReveal } from './reveal.js';
```

and replace these two lines at the end of `ExchangePage`:

```js
    ${views[step]()}
  </div>`;
```

with:

```js
    ${ex.status === 'drawn' && ex.me.in_draw && html`<${GiftDayReveal} ex=${ex} />`}
    ${views[step]()}
  </div>`;
```

- [ ] **Step 2: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q
```

Expected: all pass.

- [ ] **Step 3: Manual check.** Before the due date: "Your gift-day reveal opens {date}." On or after it: "Got your gift?" and the button; double-tap it: one `POST .../reveal`; then "{name} was your giver!", the tier and amount (Lucky Draw) and D's composer. For a giver who never picked a ticket (amount `null`), the tier-and-amount line is left out. Refresh: the reveal stays open. If the server answers `NOT_YET`, its message shows under the button.

- [ ] **Step 4: Commit.**

```bash
git add static/js/pages/reveal.js static/js/pages/exchange.js
git commit -m "Add the tap-to-reveal gift-day screen with the reveal picture"
```

### Task C10: Ask Lofi about the recipient (P1, ~30 min)

Needs B-P1 (`POST /api/exchanges/{id}/questions`, H3).

**Files:**
- Create: `static/js/pages/ask.js`
- Modify: `static/js/pages/recipient.js` (two places)

- [ ] **Step 1: Implement.** Create `static/js/pages/ask.js`. The question box carries the notice line (A2); answers are plain text; after 5 questions (or `LIMIT_REACHED`) the box goes away. After Dec 3, 1:00 PM PT a `LOFI_UNAVAILABLE` answer shows its message ("Lofi has retired for the season") and the box goes away too.

```js
// Ask Lofi about the mystery recipient (H3): up to 5 questions. Lofi's answers are plain text.
import { html, useState } from '../ui.js';
import { api } from '../api.js';
import { NoticeLine } from './notice.js';
import { ErrorBox, lofiRetired } from './shared.js';

export function AskLofi({ ex }) {
  const [text, setText] = useState('');
  const [answers, setAnswers] = useState([]);   // this visit only
  const [left, setLeft] = useState(null);       // unknown until the first answer
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function ask(e) {
    e.preventDefault();
    const question = text.trim();
    if (!question || busy) return;
    setBusy(true);
    setError(null);
    try {
      const out = await api.post(`/api/exchanges/${ex.exchange_id}/questions`, { question });
      setAnswers((list) => [...list, { question, answer: out.answer }]);
      setLeft(out.remaining);
      setText('');
    } catch (err) {
      setError(err);
      if (err.code === 'LIMIT_REACHED') setLeft(0);
    } finally {
      setBusy(false);
    }
  }

  const count = left == null ? 'Up to 5 questions.' : `${left} ${left === 1 ? 'question' : 'questions'} left.`;
  return html`<section class="card stack ask">
    <h2>Ask Lofi about them</h2>
    <p class="hint">Lofi answers from what it knows, without giving away who it is. ${count}</p>
    <div class="chat">
      ${answers.map((a, i) => html`<div key=${i} class="chat">
        <p class="bubble bubble-me">${a.question}</p>
        <p class="bubble bubble-lofi">${a.answer}</p>
      </div>`)}
      ${busy && html`<p class="bubble bubble-lofi typing">Lofi is thinking…</p>`}
    </div>
    <${ErrorBox} error=${error} />
    ${left !== 0 && !lofiRetired(error) && html`<form class="typing" onSubmit=${ask}>
      <${NoticeLine} />
      <div class="typing-row">
        <input type="text" maxlength="200" placeholder="Would they like something for their desk?"
          value=${text} disabled=${busy} onInput=${(e) => setText(e.target.value)} />
        <button class="btn btn-primary" type="submit" disabled=${busy || !text.trim()}>Ask</button>
      </div>
    </form>`}
  </section>`;
}
```

In `static/js/pages/recipient.js`, replace `import { Rounds } from './rounds.js';` with:

```js
import { Rounds } from './rounds.js';
import { AskLofi } from './ask.js';
```

and replace the line `    <${Rounds} ex=${ex} />` with:

```js
    <${Rounds} ex=${ex} />
    <${AskLofi} ex=${ex} />
```

- [ ] **Step 2: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q
```

Expected: all pass (`ask.js` has a typing box and the notice line).

- [ ] **Step 3: Manual check.** Ask "Would they like something for their desk?": the answer shows as a Lofi bubble and "4 questions left." Ask until 0: the box disappears. Ask "What's their name?": Lofi declines (B's job); the page just shows the answer. With the keyboard open, the notice line stays above the box.

- [ ] **Step 4: Commit.**

```bash
git add static/js/pages/ask.js static/js/pages/recipient.js
git commit -m "Let givers ask Lofi up to 5 questions about their recipient"
```

### Task C11: Favorites across rounds (P1, ~35 min)

Needs B-P1 (`POST /api/exchanges/{id}/favorites`, G11) and **Contract additions** 5 (`GET .../favorites`). D's `ProductCard` calls `onSave(!saved)` with a plain boolean, which goes straight to `toggleFavorite`.

**Files:**
- Modify: `static/js/pages/rounds.js` (four places)

- [ ] **Step 1: Implement.** In `static/js/pages/rounds.js`, replace `const MAX_ROUNDS = 3;` with:

```js
const MAX_ROUNDS = 3;

// Favorites across all rounds, each product once (G11).
function savedProducts(rounds, favorites) {
  const found = new Map();
  for (const r of rounds) {
    for (const p of r.products) if (favorites.includes(p.p_key) && !found.has(p.p_key)) found.set(p.p_key, p);
  }
  return [...found.values()];
}
```

Replace `  const [feedback, setFeedback] = useState('');` with:

```js
  const [feedback, setFeedback] = useState('');
  const [favorites, setFavorites] = useState([]);
  const favoritesPath = `/api/exchanges/${ex.exchange_id}/favorites`;
  useEffect(() => {
    api.get(favoritesPath).then(setFavorites, () => {});
  }, [favoritesPath]);

  async function toggleFavorite(product, saved) {
    const before = favorites;
    setFavorites(saved ? [...before, product.p_key] : before.filter((k) => k !== product.p_key));
    try {
      setFavorites(await api.post(favoritesPath, { p_key: product.p_key, saved }));
    } catch (e) {
      setFavorites(before);
      setError(e);
    }
  }
```

Replace this line:

```js
        ${r.products.map((p) => html`<${ProductCard} key=${p.p_key} product=${p} saved=${false} />`)}
```

with:

```js
        ${r.products.map((p) => html`<${ProductCard} key=${p.p_key} product=${p}
          saved=${favorites.includes(p.p_key)} onSave=${(saved) => toggleFavorite(p, saved)} />`)}
```

And replace this line:

```js
    ${[...list].reverse().map((r) => html`<div key=${r.number} class="round stack">
```

with:

```js
    ${savedProducts(list, favorites).length > 0 && html`<div class="saved stack">
      <h3>Saved ⭐</h3>
      <div class="products">
        ${savedProducts(list, favorites).map((p) => html`<${ProductCard} key=${p.p_key} product=${p}
          saved=${true} onSave=${(saved) => toggleFavorite(p, saved)} />`)}
      </div>
    </div>`}
    ${[...list].reverse().map((r) => html`<div key=${r.number} class="round stack">
```

- [ ] **Step 2: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q
```

Expected: all pass (`rounds.js` stays under 200 lines).

- [ ] **Step 3: Manual check.** Save one product in round 1 and one in round 2: a "Saved ⭐" group shows both at the top. Refresh: they stay saved. Unsave one in "Saved": it leaves the group and its round card shows unsaved. Offline, tap save: it flips back and the error shows.

- [ ] **Step 4: Commit.**

```bash
git add static/js/pages/rounds.js
git commit -m "Let givers save favorite gift ideas across rounds"
```

### Task C12: Offer to reuse a card from another exchange (P1, ~30 min)

Needs B-P1 (`GET /api/me/card`, `POST /api/exchanges/{id}/quiz/reuse`).

**Files:**
- Create: `static/js/pages/reuse.js`
- Modify: `static/js/pages/exchange.js` (two places)

- [ ] **Step 1: Implement.** Create `static/js/pages/reuse.js`. After a reuse, the server asks the gift-day question next (team decision: they still confirm the gift day), so the normal quiz takes over at that step.

```js
// Quiz reuse (P1): someone with a card from another exchange can keep it and skip the quiz.
// They still confirm the gift day, which the quiz endpoint asks next.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { Button, ErrorBox, Loading } from './shared.js';
import { Quiz } from './quiz.js';

export function QuizOrReuse({ ex, onDone }) {
  const id = ex.exchange_id;
  const [offer, setOffer] = useState(undefined);   // undefined: loading; null: nothing to reuse
  const [takeQuiz, setTakeQuiz] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    api.get('/api/me/card').then(
      (mine) => setOffer(mine && mine.from_exchange_id !== id ? mine : null),
      () => setOffer(null));
  }, [id]);

  async function reuse() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const out = await api.post(`/api/exchanges/${id}/quiz/reuse`, { from_exchange_id: offer.from_exchange_id });
      if (out.card) onDone(out.card);
      else setTakeQuiz(true);   // the quiz resumes at the gift-day check
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  if (takeQuiz || offer === null) return html`<${Quiz} ex=${ex} onDone=${onDone} />`;
  if (offer === undefined) return html`<${Loading} />`;
  return html`<section class="card stack">
    <h2>Use your card from ${offer.exchange_name}?</h2>
    <p>You're ${offer.card.persona_name}. Keep it and skip the quiz; you'll just confirm the gift day.</p>
    <${ErrorBox} error=${error} />
    <${Button} onClick=${reuse} busy=${busy}>Use my ${offer.card.persona_name} card</${Button}>
    <button class="btn btn-quiet" disabled=${busy} onClick=${() => setTakeQuiz(true)}>Take the quiz again</button>
  </section>`;
}
```

In `static/js/pages/exchange.js`, replace `import { Quiz } from './quiz.js';` with:

```js
import { QuizOrReuse } from './reuse.js';
```

and in the `views` object replace this line:

```js
    quiz: () => html`<${Quiz} ex=${ex} onDone=${(card) => { set({ cardJustMade: card }); reload().catch(() => {}); }} />`,
```

with:

```js
    quiz: () => html`<${QuizOrReuse} ex=${ex} onDone=${(card) => { set({ cardJustMade: card }); reload().catch(() => {}); }} />`,
```

- [ ] **Step 2: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q
```

Expected: all pass.

- [ ] **Step 3: Manual check.** With an account that finished the quiz in exchange 1, join exchange 2. Expect "Use your card from {exchange 1}?". Tap "Use my … card": the gift-day question comes next; keep the date; the card step shows the same card. With a fresh account: no offer, the quiz starts. "Take the quiz again" starts the quiz.

- [ ] **Step 4: Commit.**

```bash
git add static/js/pages/reuse.js static/js/pages/exchange.js
git commit -m "Offer people their card from another exchange instead of the quiz"
```

### Task C13: Organizer edits and the reminder message (P1, ~40 min)

Needs A-P1 (`PATCH /api/exchanges/{id}`). The reminder (S2) needs nothing new.

**Files:**
- Create: `static/js/lib/reminder.js`, `static/js/pages/edit.js`
- Modify: `static/js/pages/exchange.js` (two places), `static/js/pages/organizer.js` (two places)
- Test: `tests/test_frontend.py`

- [ ] **Step 1: Write the failing test.** Add to the end of `tests/test_frontend.py`:

```python


# --- organizer reminder (C13) ------------------------------------------------------------------

@needs_node
def test_reminder_names_nobody():
    ex = json.dumps({"name": "4th Floor"})
    got = run_js("lib/reminder.js", f"[m.reminderText({ex}, 'https://x.test/x/abc', 2), m.reminderText({ex}, 'L', 0)]")
    assert "2 of us still need" in got[0] and got[0].endswith("https://x.test/x/abc")
    assert got[1].startswith("🐾 Everyone's in")
```

- [ ] **Step 2: Run it to see it fail.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py::test_reminder_names_nobody -q
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `static/js/lib/reminder.js`.

- [ ] **Step 3: Implement.** Create `static/js/lib/reminder.js`:

```js
// The organizer's reminder message for the group chat (S2). No names: nobody gets called out.
export function reminderText(ex, link, waitingCount) {
  if (waitingCount === 0) return `🐾 Everyone's in for "${ex.name}"! Names get drawn soon.\n${link}`;
  const who = waitingCount === 1 ? '1 of us still needs' : `${waitingCount} of us still need`;
  return `🐾 Corgift reminder for "${ex.name}": ${who} to finish joining (about 2 minutes) ` +
    `before we can draw names. Open in Safari or Chrome:\n${link}`;
}
```

Create `static/js/pages/edit.js`. Before the draw: name and gift day (from tomorrow). After the draw: only a later gift day. Budget and style never change (team decision).

```js
// Organizer edits (P1): name and gift day before the draw; after it, only a later gift day.
// Budget and style are fixed at creation (team decision).
import { html, useState } from '../ui.js';
import { api } from '../api.js';
import { addDays, todayISO } from '../lib/dates.js';
import { NoticeLine } from './notice.js';
import { Button, ErrorBox } from './shared.js';

export function EditExchange({ ex, onEx }) {
  const drawn = ex.status === 'drawn';
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(ex.name);
  const [day, setDay] = useState(ex.gift_day);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const earliest = drawn ? addDays(ex.gift_day, 1) : addDays(todayISO(), 1);

  const start = () => {
    setName(ex.name);
    setDay(ex.gift_day);
    setError(null);
    setOpen(true);
  };

  async function save(e) {
    e.preventDefault();
    if (busy) return;
    const body = {};
    if (!drawn && name.trim() && name.trim() !== ex.name) body.name = name.trim();
    if (day && day !== ex.gift_day) body.gift_day = day;
    if (!Object.keys(body).length) {
      setOpen(false);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onEx(await api.patch(`/api/exchanges/${ex.exchange_id}`, body));
      setOpen(false);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return html`<button class="btn-link" onClick=${start}>${drawn ? 'Move the gift day later' : 'Edit name or gift day'}</button>`;
  }
  return html`<form class="card typing" onSubmit=${save}>
    <h2>Edit exchange</h2>
    <${NoticeLine} />
    ${!drawn && html`<label>Name
      <input type="text" maxlength="60" value=${name} onInput=${(e) => setName(e.target.value)} />
    </label>`}
    <label>Gift day
      <input type="date" min=${earliest} value=${day} onInput=${(e) => setDay(e.target.value)} />
    </label>
    <p class="hint">${drawn
      ? 'After the draw the gift day can only move later. Everyone sees the new date when they open Corgift.'
      : 'Budget and style stay as they are.'}</p>
    <${ErrorBox} error=${error} />
    <div class="typing-row">
      <${Button} busy=${busy} busyText="Saving…">Save</${Button}>
      <button type="button" class="btn btn-quiet" onClick=${() => setOpen(false)}>Cancel</button>
    </div>
  </form>`;
}
```

In `static/js/pages/exchange.js`, replace `import { Recipient } from './recipient.js';` with:

```js
import { Recipient } from './recipient.js';
import { EditExchange } from './edit.js';
```

and replace these two lines at the end of `ExchangePage` (after C9 they are preceded by the `GiftDayReveal` line, which stays):

```js
    ${views[step]()}
  </div>`;
```

with:

```js
    ${views[step]()}
    ${ex.is_organizer && html`<${EditExchange} ex=${ex} onEx=${accept} />`}
  </div>`;
```

In `static/js/pages/organizer.js`, replace these two import lines:

```js
import { drawByDay } from '../lib/text.js';
import { Button, ErrorBox } from './shared.js';
```

with:

```js
import { drawByDay } from '../lib/text.js';
import { reminderText } from '../lib/reminder.js';
import { Button, CopyBox, ErrorBox } from './shared.js';
```

and replace this line:

```js
    ${!confirming && html`<${Button} disabled=${tooFew || waiting.length > 0} onClick=${() => setConfirming(true)}>Draw names</${Button}>`}
```

with:

```js
    <${CopyBox} text=${reminderText(ex, `${window.location.origin}/x/${ex.exchange_id}`, waiting.length)}
      label="Copy a reminder" multiline=${true} />
    ${!confirming && html`<${Button} disabled=${tooFew || waiting.length > 0} onClick=${() => setConfirming(true)}>Draw names</${Button}>`}
```

- [ ] **Step 4: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q
```

Expected: all pass.

- [ ] **Step 5: Manual check.** As organizer before the draw: "Edit name or gift day" opens a form with the notice line; change both and save: the header updates and other phones see it within 5 s. "Copy a reminder" copies a message with no names and the link. After the draw: the button reads "Move the gift day later", the name field is gone, and the date picker starts the day after the current gift day; an earlier date typed by hand gets the server's `TOO_LATE` message.

- [ ] **Step 6: Commit.**

```bash
git add static/js/lib/reminder.js static/js/pages/edit.js static/js/pages/exchange.js static/js/pages/organizer.js tests/test_frontend.py
git commit -m "Add organizer edits for name and gift day, and a reminder message to copy"
```

### Task C14: Dec 1 wrap-up banner (P1, ~15 min)

**Files:**
- Create: `static/js/lib/wrapup.js`, `static/js/pages/wrapup.js`
- Modify: `static/js/app.js` (two places), `static/css/layout.css` (append)
- Test: `tests/test_frontend.py`

- [ ] **Step 1: Write the failing test.** Add to the end of `tests/test_frontend.py`:

```python


# --- wrap-up banner (C14) ----------------------------------------------------------------------

@needs_node
def test_wrap_up_banner_dates():
    got = run_js("lib/wrapup.js", "['2026-11-30', '2026-12-01', '2026-12-03', '2026-12-04'].map((d) => m.wrapUpNotice(d))")
    assert got == [None, "Corgift wraps up Dec 3: draw by Dec 2.", "Corgift wraps up Dec 3: draw by Dec 2.", None]
```

- [ ] **Step 2: Run it to see it fail.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py::test_wrap_up_banner_dates -q
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `static/js/lib/wrapup.js`.

- [ ] **Step 3: Implement.** Create `static/js/lib/wrapup.js` and `static/js/pages/wrapup.js`:

```js
// The wrap-up line, shown from Dec 1 to Dec 3 (team decision): draws close at the end of
// Dec 2 PT, and Lofi stops on Dec 3.
export function wrapUpNotice(today) {
  return today >= '2026-12-01' && today <= '2026-12-03' ? 'Corgift wraps up Dec 3: draw by Dec 2.' : null;
}
```
```js
// The Dec 1-3 wrap-up banner on every page.
import { html } from '../ui.js';
import { todayISO } from '../lib/dates.js';
import { wrapUpNotice } from '../lib/wrapup.js';

export function WrapUpBanner() {
  const text = wrapUpNotice(todayISO());
  if (!text) return null;
  return html`<p class="wrapup" role="status">${text}</p>`;
}
```

In `static/js/app.js`, replace `import { OfflineBanner } from './pages/offline.js';` with:

```js
import { OfflineBanner } from './pages/offline.js';
import { WrapUpBanner } from './pages/wrapup.js';
```

and replace the line `    <${OfflineBanner} />` with:

```js
    <${OfflineBanner} />
    <${WrapUpBanner} />
```

Append to `static/css/layout.css`:

```css

/* Wrap-up banner (C14) */
.wrapup {
  margin: 0 0 8px; padding: 8px 12px; border-radius: 12px; font-size: 14px; text-align: center;
  background: var(--color-surface, #ffffff); border: 1px solid var(--color-primary, #e8743b);
}
```

- [ ] **Step 4: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q && scripts/check.sh
```

Expected: all pass, then "All checks passed."

- [ ] **Step 5: Manual check.** Temporarily set the laptop's date to Dec 1, 2026, reload any page, and expect "Corgift wraps up Dec 3: draw by Dec 2." under the header. Set the date back.

- [ ] **Step 6: Commit.**

```bash
git add static/js/lib/wrapup.js static/js/pages/wrapup.js static/js/app.js static/css/layout.css tests/test_frontend.py
git commit -m "Show the Dec 1-3 wrap-up banner on every page"
```

### Task C15: Funnel tracking from the pages (P1, ~30 min)

Needs D-P1 (Task D10 in [D-look-share-ops.md](D-look-share-ops.md): `POST /api/events` and `static/js/components/track.js`, which exports `track(name, exchangeId)`). M1: each funnel point calls `track` once, with the exchange id where there is one. It never sends anything personal and never breaks the page (D's `track` swallows its own errors). Card shared and saved, buy link clicked, and reveal picture saved and shared are sent by D's own components (`CardShare` and `RevealComposer` through `ShareButton`, and `ProductCard`'s Buy link), so the pages never send those again.

| Funnel point | Event | Where |
|---|---|---|
| Link opened | `link_opened` | `exchange.js`, once per `/x/{id}` page load |
| Signed in (or not) | `signed_in`, `sign_in_closed`, `sign_in_error` | `signin.js` (every sign-in button) |
| Exchange created | `exchange_created` | `create.js` |
| Voted | `voted` | `vote.js`, after the server saved the vote |
| Quiz finished | `quiz_finished` | `quiz.js`, when the answer comes back with the card |
| Draw | `draw` | `organizer.js`, after the server drew |
| Ticket scratched | `ticket_scratched` | `drawnight.js`, `ScratchTicket`'s `onRevealed` |
| Round requested | `round_requested` | `rounds.js`, every round, including the automatic round 1 |
| Question asked | `question_asked` | `ask.js`, after Lofi answered |
| Reveal opened | `reveal_opened` | `reveal.js`, after the tap opened it |
| Card shared, buy link clicked, reveal picture saved | `card_shared`, `card_saved`, `buy_link_clicked`, `reveal_picture_saved`, `reveal_picture_shared` | D's components (D10, Step 8), not the pages |

**Files:**
- Modify: `static/js/pages/signin.js`, `exchange.js`, `create.js`, `vote.js`, `quiz.js`, `organizer.js`, `drawnight.js`, `rounds.js`, `ask.js`, `reveal.js`
- Test: `tests/test_frontend.py`

- [ ] **Step 1: Write the failing test.** Add to the end of `tests/test_frontend.py`:

```python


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
```

- [ ] **Step 2: Run it to see it fail.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q -k funnel
```

Expected: FAIL with `AssertionError: signin.js doesn't import track`.

- [ ] **Step 3: Send the events.** In each file, add the import under the line named, then make the replacement.

  **`static/js/pages/signin.js`:** under `import { signIn } from '../auth.js';` add `import { track } from '../components/track.js';`, then replace

```js
      (user) => {
        setBusy(false);
        if (onSignedIn) onSignedIn(user);
      },
      (e) => {
        setBusy(false);
```

  with

```js
      (user) => {
        setBusy(false);
        track('signed_in');
        if (onSignedIn) onSignedIn(user);
      },
      (e) => {
        setBusy(false);
        track(e.kind === 'closed' ? 'sign_in_closed' : 'sign_in_error');
```

  **`static/js/pages/exchange.js`:** under `import { api } from '../api.js';` add `import { track } from '../components/track.js';`, then replace

```js
  const set = (patch) => setLocal((old) => ({ ...old, ...patch }));
```

  with

```js
  const set = (patch) => setLocal((old) => ({ ...old, ...patch }));

  useEffect(() => {
    track('link_opened', id);
  }, [id]);
```

  **`static/js/pages/create.js`:** under `import { api } from '../api.js';` add `import { track } from '../components/track.js';`, then replace

```js
      setCreated(await api.post('/api/exchanges', toCreateBody(f, zone())));
```

  with

```js
      const out = await api.post('/api/exchanges', toCreateBody(f, zone()));
      track('exchange_created', out.exchange_id);
      setCreated(out);
```

  **`static/js/pages/vote.js`:** under `import { api } from '../api.js';` add `import { track } from '../components/track.js';`, then replace

```js
      onSaved(await api.put(`/api/exchanges/${ex.exchange_id}/vote`, value));
```

  with

```js
      const next = await api.put(`/api/exchanges/${ex.exchange_id}/vote`, value);
      track('voted', ex.exchange_id);
      onSaved(next);
```

  **`static/js/pages/quiz.js`:** under `import { api } from '../api.js';` add `import { track } from '../components/track.js';`, then replace

```js
      apply(await api.post(path, { step: asked.step, answer: value }));
```

  with

```js
      const out = await api.post(path, { step: asked.step, answer: value });
      if (out.card) track('quiz_finished', ex.exchange_id);
      apply(out);
```

  **`static/js/pages/organizer.js`:** under `import { api } from '../api.js';` add `import { track } from '../components/track.js';`, then replace

```js
  const draw = () => run('draw', () => api.post(`/api/exchanges/${ex.exchange_id}/draw`));
```

  with

```js
  const draw = () => run('draw', async () => {
    const next = await api.post(`/api/exchanges/${ex.exchange_id}/draw`);
    track('draw', ex.exchange_id);
    return next;
  });
```

  **`static/js/pages/drawnight.js`:** under `import { api } from '../api.js';` add `import { track } from '../components/track.js';`, then replace

```js
    <${ScratchTicket} tier=${ticket.tier} amount=${ticket.amount} onRevealed=${() => setRevealed(true)} />
```

  with

```js
    <${ScratchTicket} tier=${ticket.tier} amount=${ticket.amount} onRevealed=${() => {
      setRevealed(true);
      track('ticket_scratched', ex.exchange_id);
    }} />
```

  **`static/js/pages/rounds.js`:** under `import { api } from '../api.js';` add `import { track } from '../components/track.js';`, then replace

```js
    setSteps([]);
    try {
      const round = await api.stream(path, { feedback: feedback.trim() || null }, (evt) => {
```

  with

```js
    setSteps([]);
    track('round_requested', ex.exchange_id);
    try {
      const round = await api.stream(path, { feedback: feedback.trim() || null }, (evt) => {
```

  **`static/js/pages/ask.js`:** under `import { api } from '../api.js';` add `import { track } from '../components/track.js';`, then replace

```js
      setAnswers((list) => [...list, { question, answer: out.answer }]);
```

  with

```js
      track('question_asked', ex.exchange_id);
      setAnswers((list) => [...list, { question, answer: out.answer }]);
```

  **`static/js/pages/reveal.js`:** under `import { api } from '../api.js';` add `import { track } from '../components/track.js';`, then replace

```js
      setStatus(await api.post(path));
```

  with

```js
      const next = await api.post(path);
      track('reveal_opened', ex.exchange_id);
      setStatus(next);
```

- [ ] **Step 4: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q && scripts/check.sh
```

Expected: all pass, then "All checks passed." (`test_pages_stay_small` still holds: the biggest page grows by 5 lines.)

- [ ] **Step 5: Manual check** (memory store, D10 merged, the uvicorn terminal in view). Open an exchange link signed out: one `{"severity": "INFO", "message": "event link_opened", ...}` line. Sign in (`signed_in`), close the popup once without signing in (`sign_in_closed`), vote, finish the quiz, draw, scratch, let round 1 start by itself, ask Lofi a question, tap the reveal: one line each, carrying the exchange id and nothing else. Share the card: one `card_shared` line from D's `ShareButton`, not two.

- [ ] **Step 6: Commit.**

```bash
git add static/js/pages/signin.js static/js/pages/exchange.js static/js/pages/create.js static/js/pages/vote.js static/js/pages/quiz.js static/js/pages/organizer.js static/js/pages/drawnight.js static/js/pages/rounds.js static/js/pages/ask.js static/js/pages/reveal.js tests/test_frontend.py
git commit -m "Send funnel events from every step of the exchange"
```

### Task C16: Editable ladder tops on the create page (P1, ~40 min)

Needs A-P1 (A's task for custom ladder tops: `CreateExchangeIn.tops: TopsIn | None` with `chill`, `spicy`, `wild` whole dollars, and `TOP_MAX = 1500` in `src/schemas.py`; the server checks floor < chill < spicy < wild <= 1500 again and stores the tops). PRD C4: the organizer can change the three suggested tops. The ladder preview stays D's read-only `LadderPicker` (its edit mode is for vote ticks), and "Change the ladder tops" opens three whole-dollar boxes under it, prefilled with the suggested tops. "Use the suggested tops" goes back to sending `tops: null`, which means the server's `ladder_tops(floor)`.

**Files:**
- Modify: `static/js/lib/forms.js`, `static/js/pages/createfields.js`, `static/js/pages/create.js`
- Test: `tests/test_frontend.py`

- [ ] **Step 1: Write the failing test.** Add to the end of `tests/test_frontend.py`:

```python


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
```

- [ ] **Step 2: Run it to see it fail.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q -k custom_ladder_tops
```

Expected: FAIL: `assert None == 1500` (`m.TOP_MAX` doesn't exist yet, so it comes back as `null`). If it fails with `ImportError: cannot import name 'TOP_MAX'`, A's tops task hasn't merged yet: wait for it.

- [ ] **Step 3: Check the tops in the form rules.** In `static/js/lib/forms.js`, replace

```js
export const WRAP_UP_DAY = '2026-12-03';
```

  with

```js
export const WRAP_UP_DAY = '2026-12-03';
export const TOP_MAX = 1500;   // the highest ladder top, the same as TOP_MAX in src/schemas.py
const LADDERS = ['chill', 'spicy', 'wild'];
```

  Replace

```js
// Returns {field: message} for each problem; empty when the form is fine.
```

  with

```js
// The organizer's own ladder tops (PRD C4): whole dollars, floor < chill < spicy < wild <= TOP_MAX.
export function checkTops(floor, tops) {
  let below = Number(floor);
  for (const name of LADDERS) {
    const text = String(tops[name] ?? '').trim();
    if (!/^\d+$/.test(text) || Number(text) <= below || Number(text) > TOP_MAX) {
      return `Each top is a whole-dollar amount above the one before it (the floor is $${floor}), up to $${TOP_MAX}.`;
    }
    below = Number(text);
  }
  return null;
}

// Returns {field: message} for each problem; empty when the form is fine.
```

  Replace

```js
    errors.floor = `Pick a whole-dollar floor from $${limits.floorMin} to $${limits.floorMax}.`;
  }
```

  with

```js
    errors.floor = `Pick a whole-dollar floor from $${limits.floorMin} to $${limits.floorMax}.`;
  }
  if (f.mode === 'lucky' && f.tops && !errors.floor) {
    const problem = checkTops(f.floor, f.tops);
    if (problem) errors.tops = problem;
  }
```

  And replace

```js
    classic_amount: lucky ? null : Number(f.classic),
```

  with

```js
    classic_amount: lucky ? null : Number(f.classic),
    // null: the suggested tops for this floor, worked out by the server
    tops: lucky && f.tops ? Object.fromEntries(LADDERS.map((k) => [k, Number(f.tops[k])])) : null,
```

- [ ] **Step 4: Run the test.** `.venv/bin/python -m pytest tests/test_frontend.py -q -k "custom_ladder_tops or create"`. Expected: all pass (the P0 create tests still pass: a form without `tops` sends `tops: null`).

- [ ] **Step 5: Add the tops boxes to the form.** The three boxes are typing boxes, so `createfields.js` now carries the notice line too (A2; `test_every_typing_box_shows_the_privacy_line` checks it). In `static/js/pages/createfields.js`, replace

```js
// The tap-only parts of the create form: occasion, budget mode, style, ladder preview.
```

  with

```js
// The create form's pickers: occasion, budget mode, style, the ladder preview and its tops.
```

  replace `import { ladderTops } from '../lib/ladders.js';` with

```js
import { TOP_MAX } from '../lib/forms.js';
import { LADDER_LABELS, ladderTops } from '../lib/ladders.js';
```

  under `import { LadderPicker } from '../components/index.js';` add `import { NoticeLine } from './notice.js';`, and replace the whole `LadderPreview` function, from its comment to the end of the file:

```js
// The three ladders this floor makes, read-only (C3). After creation, screens show the
// server's stored numbers instead.
export function LadderPreview({ floor, meta }) {
```

  (and the rest of that function) with

```js
// The organizer's own tops (PRD C4): three whole-dollar boxes, each above the one before.
function TopsEditor({ tops, error, onTops }) {
  const change = (name) => (e) => onTops({ ...tops, [name]: e.target.value });
  return html`<div class="stack tops">
    <${NoticeLine} />
    ${['chill', 'spicy', 'wild'].map((name) => html`<label key=${name}>${LADDER_LABELS[name]} top
      <span class="money">$<input type="number" inputmode="numeric" step="1" min="1" max=${TOP_MAX}
        value=${tops[name]} onInput=${change(name)} />USD</span>
    </label>`)}
    ${error && html`<p class="field-error">${error}</p>`}
    <button type="button" class="btn-link" onClick=${() => onTops(null)}>Use the suggested tops</button>
  </div>`;
}

// The three ladders this floor makes (C3), with the suggested tops unless the organizer
// changes them (C4). After creation, screens show the server's stored numbers instead.
export function LadderPreview({ floor, meta, tops, error, onTops }) {
  const n = Number(floor);
  if (!Number.isInteger(n) || n < meta.floor_min || n > meta.floor_max) return null;
  const none = { chill: false, spicy: false, wild: false };
  const suggested = ladderTops(n, meta.ladder_multipliers);
  const shown = tops && !error ? Object.fromEntries(Object.keys(tops).map((k) => [k, Number(tops[k])])) : suggested;
  const edit = () => onTops(Object.fromEntries(Object.keys(suggested).map((k) => [k, String(suggested[k])])));
  return html`<div class="field">
    <p class="hint">The smallest budget is $${n}. Each person privately ticks the ladders they're
      OK with, and the group gets the wildest one everybody ticked.</p>
    <${LadderPicker} ladders=${shown} floor=${n} value=${none} />
    ${tops
      ? html`<${TopsEditor} tops=${tops} error=${error} onTops=${onTops} />`
      : html`<button type="button" class="btn-link" onClick=${edit}>Change the ladder tops</button>`}
  </div>`;
}
```

  The preview shows the organizer's tops once they are valid, and the suggested ones while a box is wrong. Both buttons are `type="button"`, so they never submit the form.

  In `static/js/pages/create.js`, replace

```js
  floor: '20', classic: '30', takesPart: true };
```

  with

```js
  floor: '20', classic: '30', takesPart: true, tops: null };   // tops null: the suggested ones
```

  and replace

```js
        <${LadderPreview} floor=${f.floor} meta=${meta} />`
```

  with

```js
        <${LadderPreview} floor=${f.floor} meta=${meta} tops=${f.tops} error=${errors.tops}
          onTops=${(tops) => set({ tops })} />`
```

  The tops error shows right away (not only after the first submit), because the organizer chose to edit them; the submit still stops while it's there.

- [ ] **Step 6: Run the tests.**

```bash
.venv/bin/python -m pytest tests/test_frontend.py -q && scripts/check.sh
```

Expected: all pass, then "All checks passed."

- [ ] **Step 7: Manual check (iPhone size, signed in, A's tops task merged).** On `/new`, Lucky Draw, floor $20: the preview shows $50 / $100 / $300 and "Change the ladder tops". Tap it: three boxes with 50, 100 and 300, and the notice line above them. Type Spicy 40: "Each top is a whole-dollar amount above the one before it…" and Create stays blocked. Type Spicy 150 and Wild 1500: the preview updates; create; on the vote step the ladders read $50, $150 and $1500. Tap "Use the suggested tops" on a new form: the boxes close and the request carries `"tops": null` (Network tab). Switch to Classic: no tops are sent.

- [ ] **Step 8: Commit.**

```bash
git add static/js/lib/forms.js static/js/pages/createfields.js static/js/pages/create.js tests/test_frontend.py
git commit -m "Let organizers change the three ladder tops when creating an exchange"
```

---

## Edge cases

Numbers refer to the raw edge-case list (ask Edoardo for it). Server-side guards belong to A and B; this table covers what the screens do.

| Edge case | Handling | Task |
|---|---|---|
| 2, 21: double taps and two phones on one ticket | Every action button disables while its request runs (`Button busy`, pile `busy`, draw `busy`); `TICKET_TAKEN` shows "Someone grabbed that one… Pick another!" and reloads the pile; `ALREADY_HAS_TICKET` reloads the page state. The server stays the real guard | C1, C4 |
| 5: "ticked none" looks like "hasn't voted" | `me.vote` is `null` before voting and a dict after, even all false; the button reads "Save: none for me"; others only see "ready" and the voted count | C4 |
| 6, 19, 57: members who never vote or finish | The organizer goes to their own vote right after creating; the organizer panel lists who still needs the vote or quiz; Draw stays off until everyone is ready (team decision); the server's `NOT_EVERYONE_FINISHED` message shows if anything slips | C3, C4 |
| 8: limits on the floor and amount | Whole dollars, "$ … USD", $5–$100 floor and $5–$300 Classic from `/api/meta`; the server checks again and its `VALIDATION` message shows | C3 |
| 10: ladder numbers before and after creation differ | The preview uses the same rounding as `draw.py` (a test compares every floor from 5 to 100); after creation every screen shows the server's stored ladders | C3 |
| 14: Classic fallback amount downstream | The group line reads `draw_amount`; a Classic result skips the pile and scratch | C4 |
| 15: "everyone gives at least $20" wording | Never "at least" (team decision): `budgetLine()` on the preview and the create form say "The smallest budget is $20"; the vote hint says "everyone gives $20" only for the all-Classic fallback, where it is exact | C4 |
| 20, 35: one person on two Google accounts | Google's account chooser every time (`prompt: select_account`); "Joining as you@… · Use another account"; a same-first-name hint on the preview; a duplicate-name hint in the organizer panel | C1, C4 |
| 24, 36, 78: repeated or abandoned gift rounds | Round 1 starts by itself once per visit, only when the server has no rounds (G1); "Show me ideas" and "Different ideas" disable while a round streams; nothing is retried by itself; after a broken stream or coming back later, saved rounds load from `GET .../rounds` (the server's round lease is B's) | C6 |
| 27: quiz answers resent, Back button | The quiz loads the server's current step (**Contract additions** 1); each answer carries its `step`; controls disable while it's sent | C5 |
| 29, 99: removed member comes back; strangers join | Organizer Remove with a confirm; a member who gets `NOT_MEMBER` sees "You're not in this exchange"; join's `REMOVED` shows the same screen | C4 |
| 30: exchange created twice | "Create exchange" disables while the request runs | C3 |
| 31: in-app browser missed, or a real browser blocked | App tokens first (WeChat, Instagram, Facebook, Messenger, LINE, TikTok, Snapchat, Xiaohongshu, Weibo, QQ, KakaoTalk), then a real-browser allowlist, then generic webviews; a blocked popup at runtime shows the same guard; "I'm already in Safari or Chrome, try anyway". Tests cover 10 apps, 2 unnamed webviews and 7 real browsers. **DEFAULT (team can override):** no user-agent logging in P0; D's M1 can record "guard shown" | C1 |
| 32: copy link fails in WeChat | Clipboard API, then `execCommand('copy')`, then the link stays selected with "Press and hold…"; "Copied!" only after a real success; the copied link drops query strings; app-specific steps; "Open in Chrome" on Android (not WeChat). LINE's `openExternalBrowser=1` isn't used (unverified) | C1 |
| 33: popup blocked on iPhone, slow first load | `signInWithPopup` is the first statement of every sign-in tap; buttons read "Getting ready…" until Firebase answers; a closed popup says "Sign-in was closed. Tap the button to try again."; redirect sign-in is banned by a test | C1 |
| 34: school accounts refused | After any failed or closed sign-in: "School account not working? Try your personal Gmail." **DEFAULT (team can override):** shown only after a failure, not always | C1 |
| 36: switching apps mid-flow | Polling stops while the page is hidden and runs at once on `visibilitychange` and `pageshow`; the quiz and rounds resume from the server | C1, C5, C6 |
| 37, 97: notice hidden by the keyboard, or missing | The full notice is part of `SignInButton`; the short line sits inside the same box as every typing field (quiz, feedback, create form, ask Lofi, edit), never `position: fixed`; a test fails if a page has a typing box without it | C1, C3, C5, C6, C10, C13 |
| 38: invite opened after the draw, when full, or on a new device | One page that adapts: closed screens for drawn, full, removed and not found, each with "Start your own exchange"; a member on a new device signs in from the closed screen and lands on their step | C4 |
| 39: scratch on reload | The same ticket comes back under a fresh layer (this phone remembers only "scratched"); D's component handles touch details and the tap-to-reveal button | C4 |
| 40: saving and sharing differ by phone | D's `CardShare` (under `PersonaCard`) owns save and share; C's invite share uses `navigator.share` and treats AbortError as a quiet cancel | C3, C4 |
| 42: blank first open | The boot block paints the notice and the sign-in label at once; pages load on demand; the exchange preview loads before sign-in is ready. Chat-app previews of the invite link (name and occasion only, `noindex`) come from D's `cards.invite_page`, which A's `/x/{id}` route returns after D4; it serves the same `index.html`, so nothing changes on C's side | C1, C4 |
| 43, 68: the recipient's card gives them away | The giver sees only `PersonaFaceCard` (type image and name) per the team decision | C6 |
| 44: the run.app address | Copy uses the address the page is on; the short domain is still open (PRD question 5) | C1 |
| 45: forced dark mode | `<meta name="color-scheme" content="light only">` and a light `theme-color`; D sets `color-scheme` in `theme.css` | C1 |
| 47: personal earlier date | The Q6 picker allows tomorrow to the day before the gift day; "Your giver will see this date, not why"; the waiting room shows it back | C5, C4 |
| 48: gift day changed after the draw | After the draw only a later gift day (picker starts the day after); other phones pick it up within 5 s | C13 |
| 49: dropping out after the draw | No leave button (team decision: no changes after the draw); Remove exists only before it | C4 |
| 51, 95: gift days after Dec 3 | Create warns "draw by Dec 2"; the organizer's draw-by date is never after Dec 2; the Dec 1–3 banner | C3, C4, C14 |
| 52: Q6 read by the model | A fixed date picker, never free text | C5 |
| 53: dates shift a day | `lib/dates.js` never builds a local `Date` from `YYYY-MM-DD`; tested under a Los Angeles time zone | C1 |
| 54, 67: reveals released early | Names and reveals show only when the server sends them; times come from the server and are formatted in the phone's zone | C6, C9 |
| 55: mailing drawn less than 7 days out | The draw confirm says names show right away | C4 |
| 56: gift day reached without a draw | The organizer panel shows a draw-by date (3 days before, 10 for mailing, never after Dec 2) | C4 |
| 58: giver never scratches | The gift-day reveal shows for every member in the draw, whatever step they're on | C9 |
| 59: signed out on reveal day | A drawn exchange shows "Already in this exchange? Sign in" | C4 |
| 60: preset dates already past | Presets dated today or earlier are hidden; the gift day starts tomorrow; short-lead warnings at 5 days (in person) and 10 (mailing) | C2, C3 |
| 62, 66: responses or counts leak | The page shows only what the server sends: the group line is the fixed tier mix plus one "tickets left" total; the C4 check reads responses in DevTools | C4 |
| 65, 86: Lofi's text | Steps, summaries, hints and answers are plain text (`white-space: pre-wrap`), never HTML | C5, C6, C10 |
| 69, 92: typed text turns into code | htm escapes every `${…}`; a test bans `innerHTML` and friends in every file; C7 checks `<b>hi</b>` shows as text | C1, C7 |
| 72: public pages indexed | `noindex` on every route but the landing page | C1 |
| 74: allergies | The avoid line shows exactly what Lofi wrote | C6 |
| 75: 3-person groups | The draw confirm says you might guess your giver, and that it's part of the fun | C4 |
| 79: model fails mid-quiz or mid-round | The server's friendly message shows; the quiz question comes back to answer again; rounds keep what was saved | C5, C6 |
| 100: under-18 participants | **DEFAULT (team can override):** no age question in the app; AISUM's notice sits under every sign-in button and only signed-in people can join | C1 |

## Done checklist

| PRD ID | Delivered by |
|---|---|
| A1 Google sign-in is the only way in | C1 (`SignInButton`), C2, C4 |
| A2 notice by every sign-in button and typing box | C1 (+ C3, C5, C6, C10, C13, enforced by a test) |
| A3 in-app browser guard with copy link | C1 |
| A4 English interface | all tasks |
| A5 mobile first, fast first screen | C1 (boot block, pages on demand), C7 |
| A6 one membership per account | C4 (join is idempotent; "Joining as…") |
| C1 name, occasion, budget, gift day, style | C3 |
| C2, C2a occasions and Custom | C2, C3 |
| C3 Lucky Draw floor and ladder preview | C3 |
| C4 organizer can change the ladder tops (P1) | C16 |
| C5 Classic amount | C3 |
| C6 organizer takes part by default | C3 |
| C7 invite message and share sheet | C3, C4 (invite more) |
| C8 up to 16 | C4 ("N of 16 joined", full screen) |
| J1 preview before joining | C4 |
| J2, J3 private vote, none allowed, changeable | C4 |
| J4 joining closes at the draw | C4 |
| Q1, Q5 chat quiz, skip on every step | C5 |
| Q6 gift-day check | C5 |
| Q7 fixed quiz when Lofi is down | C5 (shows whatever question the server sends) |
| K3, K4, K5 card on screen, share, public page | C2, C4 (D's `PersonaCard` shows it, D's `CardShare` under it saves and shares) |
| D1, D2 organizer draw with the notice | C4 |
| D3 group result line | C4 |
| D5 remove before the draw | C4 |
| T3, T4, T5, T7 pile, scratch, totals only, own amount only | C4 |
| T6 no gambling words | all copy |
| H1, H2 mystery recipient | C6 |
| G1, G2, G5, G8 rounds (round 1 starts by itself), feedback, product cards, Lofi's steps | C6 |
| S1 exchange status | C4 |
| N1 reveals and deadlines on open | C4 (polling), C6, C9 |
| H3 ask Lofi (P1) | C10 |
| H4 name reveal (P1) | C8 |
| V1, V2 gift-day reveal and picture (P1) | C9 |
| G11 favorites (P1) | C11 |
| Quiz reuse (P1, team decision) | C12 |
| S2 remove (P0) and reminder (P1) | C4, C13 |
| Organizer edits (P1, team decision) | C13 |
| Dec 1 wrap-up banner | C14 |
| M1 funnel tracking from the pages (P1) | C15 (D10 sends the share, save and buy events) |
| Lofi retired after Dec 3, 1:00 PM PT (`LOFI_UNAVAILABLE`) | C5, C6, C10 |
