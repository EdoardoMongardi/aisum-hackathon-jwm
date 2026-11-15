"""Draw the pictures chat apps show for a pasted Corgift link, and the app's icons.

    .venv/bin/python scripts/make_link_previews.py              # all of them
    .venv/bin/python scripts/make_link_previews.py card-gym     # only names that start so

Writes static/img/og/*.jpg (1200 x 630) and static/img/icons/*.png. Each picture is a small
HTML page drawn by headless Chromium through Playwright, with the app's own fonts and art.
Run it again after changing a Gift Personality, the art or the words.

Needs node and Playwright: if node can't `import 'playwright'`, set PLAYWRIGHT to the path of
its index.mjs. The Chinese words use the Mac's Songti SC and PingFang SC, so draw on a Mac.

Chat apps crop: WhatsApp, Telegram and QQ often show a small square from the middle, X and
Facebook show the full 1.91:1. So the art sits in the middle 630 x 630 and the words beside it.
"""
from __future__ import annotations

import json
import os
import random
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

# src/config.py refuses to load without its settings. These stand-ins are never used: this
# script reads the persona names and preview words only, and calls nothing.
for _key in ("MCP_URL", "MCP_API_KEY", "OPENAI_BASE_URL", "OPENAI_API_KEY", "MODEL",
             "FIREBASE_API_KEY", "FIREBASE_AUTH_DOMAIN", "FIREBASE_PROJECT_ID",
             "FIREBASE_STORAGE_BUCKET", "FIREBASE_MESSAGING_SENDER_ID", "FIREBASE_APP_ID"):
    os.environ.setdefault(_key, "unused")

from src.catalog import PERSONA_ZH, PERSONAS  # noqa: E402
from src.routes.cards import OG_MAX_BYTES  # noqa: E402

STATIC = ROOT / "static"
OG_DIR = STATIC / "img" / "og"
ICON_DIR = STATIC / "img" / "icons"
ASSETS = "https://corgift.local/static"       # the pages load art and fonts from here (see RENDER)
# Where `npx playwright` leaves Playwright, if node can't find it on its own.
NPX_PLAYWRIGHT = sorted(Path.home().glob(".npm/_npx/*/node_modules/playwright/index.mjs"))

# The words on the pictures. The link previews' own titles live in src/routes/cards.py.
WORDS = {
    "en": {"app": ("Drop one link.", "Lofi runs the gift swap."),
           "invite": ("Join the campfire", "Lofi runs the gift swap."),
           "im": "I'm", "ask": "What's your Gift Personality?", "label": "Gift Personality"},
    "zh": {"app": ("一个链接，<br>搞定礼物交换", "剩下的，交给柯基 Lofi"),
           "invite": ("来篝火边坐坐", "礼物交换，Lofi 来张罗"),
           "im": "我是", "ask": "你是哪种送礼人格？", "label": "送礼人格"},
}

# ---------------------------------------------------------------------------------------
# The look: Moon & Ember (static/css/theme.css)

FONTS = f"""
@font-face {{ font-family: "Fraunces"; src: url("{ASSETS}/img/fonts/fraunces-latin.woff2") format("woff2");
  font-weight: 300 800; font-style: normal; }}
@font-face {{ font-family: "Fraunces"; src: url("{ASSETS}/img/fonts/fraunces-italic-latin.woff2") format("woff2");
  font-weight: 300 800; font-style: italic; }}
@font-face {{ font-family: "Instrument Sans"; src: url("{ASSETS}/img/fonts/instrument-sans-latin.woff2") format("woff2");
  font-weight: 400 700; }}
"""

BASE_CSS = FONTS + """
:root { --midnight: #0D1130; --dusk: #171E4C; --dusk-2: #212A63; --moonlight: #F2F0FA; --haze: #B3B8DE;
  --haze-2: #9097C6; --ember: #FFB547; --ember-hi: #FFCD78; --ember-deep: #F28C27; --paper: #FFFCF6;
  --paper-line: #E6DDCC; --paper-ink: #1D1830; --paper-ink-soft: #5A556E;
  --voice: "Fraunces", "Songti SC", Georgia, serif; --ui: "Instrument Sans", "PingFang SC", Arial, sans-serif; }
* { box-sizing: border-box; margin: 0; }
html, body { width: 1200px; height: 630px; background: var(--midnight); }
body { -webkit-font-smoothing: antialiased; color: var(--moonlight); font-family: var(--ui); }
.og { position: relative; width: 1200px; height: 630px; overflow: hidden; isolation: isolate;
  background: radial-gradient(130% 80% at 50% 115%, #1E2766 0%, rgba(30, 39, 102, 0) 62%),
              linear-gradient(180deg, #090C26 0%, #0D1130 58%, #11173F 100%); }
.stars { position: absolute; left: 0; top: 0; width: 2px; height: 2px; border-radius: 50%; }
/* the wordmark: Corgift, with a small ember flame for the dot on the i */
.brand { display: inline-flex; align-items: baseline; font: 650 34px/1 var(--voice);
  font-variation-settings: "SOFT" 100, "WONK" 1; letter-spacing: -.012em; color: var(--moonlight); }
.brand .i { position: relative; display: inline-block; }
.brand .flame { position: absolute; left: 50%; top: -.06em; width: .2em; height: .2em; margin-left: -.1em;
  border-radius: 50% 0 50% 50%; transform: rotate(-45deg);
  background: radial-gradient(circle at 35% 65%, #FFE6A6, var(--ember) 55%, var(--ember-deep));
  box-shadow: 0 0 .28em rgba(255, 160, 56, .7); }
.ember { position: absolute; width: 5px; height: 5px; border-radius: 50%; background: #FFD08A;
  box-shadow: 0 0 8px 2px rgba(255, 160, 56, .65); }
"""


def brand() -> str:
    return '<p class="brand">Corg<span class="i">ı<span class="flame"></span></span>ft</p>'


def stars(seed: str, count: int = 70, width: int = 1200, height: int = 630) -> str:
    """A sky of small stars: one dot and its box-shadows, the same every run."""
    rng = random.Random(seed)
    shadows = []
    for _ in range(count):
        x, y = rng.randint(4, width - 4), rng.randint(4, height - 4)
        a = rng.choice((.35, .45, .6, .8))
        size = rng.choice((0, 0, 0, .5, 1))
        tint = rng.choice(("255,255,255", "255,240,205", "220,226,255"))
        shadows.append(f"{x}px {y}px 0 {size}px rgba({tint},{a})")
    return f'<i class="stars" style="box-shadow: {", ".join(shadows)}"></i>'


def embers(points: list[tuple[int, int, float]]) -> str:
    return "".join(f'<i class="ember" style="left:{x}px;top:{y}px;opacity:{o}"></i>' for x, y, o in points)


def page(css: str, body: str, lang: str) -> str:
    return (f'<!doctype html><html lang="{"zh-Hans" if lang == "zh" else "en"}"><head><meta charset="utf-8">'
            f"<style>{BASE_CSS}{css}</style></head><body>{body}{FIT_SCRIPT}</body></html>")


# Shrinks a line of words until it fits its box (and its line limit), once the fonts are in.
FIT_SCRIPT = """<script>
document.fonts.ready.then(() => {
  for (const el of document.querySelectorAll('[data-fit]')) {
    const lines = Number(el.dataset.lines || 1);
    let size = parseFloat(getComputedStyle(el).fontSize);
    const lineHeight = () => parseFloat(getComputedStyle(el).lineHeight) || size * 1.05;
    while (size > 12 && (el.scrollWidth > el.clientWidth + 1 || el.offsetHeight > lineHeight() * lines + 2)) {
      size -= 1;
      el.style.fontSize = size + 'px';
    }
  }
  window.__ready = true;
});
</script>"""


# ---------------------------------------------------------------------------------------
# The app and invites: Lofi at the campfire, the wordmark and one short line

SCENE_CSS = """
.scene { position: absolute; left: 304px; top: -96px; width: 780px; height: 780px;
  -webkit-mask-image: radial-gradient(54% 50% at 50% 55%, #000 58%, transparent 100%);
          mask-image: radial-gradient(54% 50% at 50% 55%, #000 58%, transparent 100%); }
.scene img { width: 100%; height: 100%; display: block; }
/* the night comes back over the left of the scene, so the words stay clear */
.shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(13, 17, 48, .97) 0%,
  rgba(13, 17, 48, .9) 25%, rgba(13, 17, 48, .55) 35%, rgba(13, 17, 48, 0) 45%); }
.fireglow { position: absolute; left: 442px; top: 170px; width: 520px; height: 420px; border-radius: 50%;
  background: radial-gradient(closest-side, rgba(255, 170, 70, .26), rgba(255, 170, 70, 0)); }
.words { position: absolute; left: 72px; top: 0; bottom: 0; width: 420px; display: flex; flex-direction: column;
  justify-content: center; gap: 0; }
.words .brand { position: absolute; top: 60px; left: 0; font-size: 40px; }
h1 { font: 620 74px/1.02 var(--voice); font-variation-settings: "SOFT" 100, "WONK" 1; letter-spacing: -.02em;
  color: var(--moonlight); text-wrap: balance; }
.sub { margin-top: 22px; font: italic 500 32px/1.2 var(--voice); font-variation-settings: "SOFT" 100, "WONK" 1;
  color: var(--ember-hi); }
:lang(zh-Hans) h1 { font-family: "Songti SC", serif; font-weight: 900; font-size: 68px; line-height: 1.18;
  letter-spacing: .02em; white-space: nowrap; }
:lang(zh-Hans) .sub { font: 600 32px/1.3 "PingFang SC", sans-serif; letter-spacing: .04em; }
"""


def scene_page(kind: str, lang: str) -> str:
    title, sub = WORDS[lang][kind]
    body = f"""<div class="og">
  {stars("scene-" + kind, 80, height=600)}
  <div class="fireglow"></div>
  <div class="scene"><img src="{ASSETS}/img/campfire/scene-wave.jpg" alt=""></div>
  <div class="shade"></div>
  {embers([(570, 222, .9), (612, 176, .7), (538, 150, .55), (674, 120, .4)])}
  <div class="words">
    {brand()}
    <h1 data-fit data-lines="{2 if lang != "zh" or "<br>" in title else 1}">{title}</h1>
    <p class="sub">{sub}</p>
  </div>
</div>"""
    return page(SCENE_CSS, body, lang)


# ---------------------------------------------------------------------------------------
# Shared Gift Personality cards: the card as a paper keepsake, its name, and the question

CARD_CSS = """
.glow { position: absolute; left: 470px; top: 40px; width: 640px; height: 560px; border-radius: 50%;
  background: radial-gradient(closest-side, rgba(255, 170, 70, .22), rgba(255, 170, 70, 0)); }
.words { position: absolute; left: 72px; top: 0; bottom: 0; width: 404px; }
.words .brand { position: absolute; top: 60px; left: 0; font-size: 34px; }
.who { position: absolute; left: 0; right: 0; top: 50%; transform: translateY(-56%); }
.im { font: italic 400 36px/1 var(--voice); font-variation-settings: "SOFT" 100, "WONK" 1; color: var(--haze);
  margin-bottom: 14px; }
.name { font: 640 74px/1.02 var(--voice); font-variation-settings: "SOFT" 100, "WONK" 1; letter-spacing: -.02em;
  color: var(--moonlight); text-wrap: balance; }
.en-name { margin-top: 12px; font: italic 450 28px/1.15 var(--voice); font-variation-settings: "SOFT" 100, "WONK" 1;
  color: var(--haze); }
.ask { position: absolute; left: 0; right: 0; bottom: 62px; font: italic 560 34px/1.15 var(--voice);
  font-variation-settings: "SOFT" 100, "WONK" 1; color: var(--ember-hi); text-wrap: balance; }
:lang(zh-Hans) .im { font: 700 34px/1 "Songti SC", serif; letter-spacing: .06em; }
:lang(zh-Hans) .name { font: 900 80px/1.12 "Songti SC", serif; letter-spacing: .02em; }
:lang(zh-Hans) .ask { font: 700 37px/1.3 "Songti SC", serif; letter-spacing: .04em; }

.keepsake, .back { position: absolute; width: 318px; height: 452px; border-radius: 20px; }
.keepsake { left: 532px; top: 92px; padding: 12px 12px 0; background: var(--paper); transform: rotate(-4deg);
  box-shadow: inset 0 0 0 1px rgba(230, 221, 204, .9), 0 44px 70px -26px rgba(0, 0, 0, .8), 0 0 90px -20px rgba(255, 170, 70, .45); }
.art { position: relative; height: 368px; border-radius: 12px; overflow: hidden; background: #EEE6D8; }
.art img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 40%; display: block; }
.art::after { content: ""; position: absolute; inset: 0;
  background: linear-gradient(115deg, rgba(255,255,255,0) 30%, rgba(255,255,255,.22) 45%, rgba(255,255,255,0) 60%); }
.foot { display: flex; align-items: center; justify-content: space-between; height: 72px; padding: 0 6px; }
.foot .brand { font-size: 23px; color: var(--paper-ink); }
.foot .brand .flame { box-shadow: none; }
.label { font: 600 12px/1 var(--ui); letter-spacing: .16em; text-transform: uppercase; color: var(--paper-ink-soft); }
:lang(zh-Hans) .label { font: 600 15px/1 "PingFang SC", sans-serif; letter-spacing: .3em; }

.back { left: 752px; top: 74px; transform: rotate(9deg) scale(.96); padding: 12px; background: var(--paper);
  box-shadow: inset 0 0 0 1px rgba(230, 221, 204, .9), 0 30px 60px -24px rgba(0, 0, 0, .8); }
.back .face { position: relative; height: 100%; border-radius: 12px; overflow: hidden;
  background: radial-gradient(circle at 50% 42%, rgba(255, 181, 71, .30), rgba(255, 181, 71, 0) 46%),
              linear-gradient(165deg, #27317C 0%, #171E4C 70%);
  box-shadow: inset 0 0 0 1px rgba(255, 205, 140, .25); }
.back .q { position: absolute; left: 96px; right: 0; top: 50%; transform: translateY(-58%); text-align: center;
  font: italic 600 170px/1 var(--voice); font-variation-settings: "SOFT" 100, "WONK" 1; color: var(--ember);
  text-shadow: 0 0 40px rgba(255, 160, 56, .55); }
"""


def card_page(key: str, lang: str) -> str:
    persona = next(p for p in PERSONAS if p.key == key)
    w = WORDS[lang]
    if lang == "zh":
        name = f'<h1 class="name" data-fit data-lines="1">{PERSONA_ZH[key][0]}</h1>' \
               f'<p class="en-name">{persona.name}</p>'
    else:
        name = f'<h1 class="name" data-fit data-lines="3">{persona.name}</h1>'
    body = f"""<div class="og">
  {stars("card-" + key, 70)}
  <div class="glow"></div>
  <div class="back"><div class="face">{stars("back-" + key, 16, 294, 428)}<p class="q">?</p></div></div>
  <article class="keepsake">
    <div class="art"><img src="{ASSETS}/img/personas/{key}.jpg" alt=""></div>
    <div class="foot">{brand()}<span class="label">{w["label"]}</span></div>
  </article>
  {embers([(900, 96, .8), (946, 150, .5), (500, 520, .45), (980, 470, .5)])}
  <div class="words">
    {brand()}
    <div class="who"><p class="im">{w["im"]}</p>{name}</div>
    <p class="ask" data-fit data-lines="2">{w["ask"]}</p>
  </div>
</div>"""
    return page(CARD_CSS, body, lang)


# ---------------------------------------------------------------------------------------
# Icons: the wordmark's ember flame over the stem of the i, on midnight

FLAME = ('<path d="M32 5.5c5 5.6 9.2 10.2 9.2 15.4a9.2 9.2 0 0 1-18.4 0C22.8 15.7 27 11.1 32 5.5z" '
         'fill="url(#flame)"/>')
STEM = '<rect x="27" y="33" width="10" height="23" rx="5" fill="#F2F0FA"/>'
DEFS = """<defs>
  <radialGradient id="flame" cx="40%" cy="66%" r="70%">
    <stop offset="0" stop-color="#FFE6A6"/><stop offset=".55" stop-color="#FFB547"/><stop offset="1" stop-color="#F28C27"/>
  </radialGradient>
  <radialGradient id="glow" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="#FFA038" stop-opacity=".55"/><stop offset="1" stop-color="#FFA038" stop-opacity="0"/>
  </radialGradient>
</defs>"""


def favicon_svg() -> str:
    """The browser-tab icon: small and plain, so it stays sharp at 16 px."""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{DEFS}'
            '<rect width="64" height="64" rx="15" fill="#0D1130"/>'
            f'<circle cx="32" cy="21" r="15" fill="url(#glow)"/>{FLAME}{STEM}</svg>\n')


def touch_icon_svg() -> str:
    """Home-screen and app icons: the same mark, full bleed (phones round the corners), with stars."""
    rng = random.Random("icon")
    dots = "".join(f'<circle cx="{rng.uniform(4, 60):.1f}" cy="{rng.uniform(4, 60):.1f}" '
                   f'r="{rng.choice((.35, .45, .6))}" fill="#fff" opacity="{rng.choice((.3, .45, .6))}"/>'
                   for _ in range(16))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{DEFS}'
            '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#090C26"/>'
            '<stop offset="1" stop-color="#171E4C"/></linearGradient>'
            f'<rect width="64" height="64" fill="url(#sky)"/>{dots}'
            '<g transform="translate(32 32) scale(.78) translate(-32 -32)">'
            f'<circle cx="32" cy="21" r="17" fill="url(#glow)"/>{FLAME}{STEM}</g></svg>')


def icon_page(svg: str, size: int) -> str:
    return (f'<!doctype html><html><head><style>html,body{{margin:0;width:{size}px;height:{size}px}}'
            f'svg{{display:block;width:{size}px;height:{size}px}}</style></head><body>{svg}'
            '<script>window.__ready = true</script></body></html>')


MANIFEST = {
    "name": "Corgift", "short_name": "Corgift",
    "description": "Gift exchanges run by Lofi the corgi",
    # "browser", not "standalone": Google sign-in needs the real browser.
    "start_url": "/", "scope": "/", "display": "browser",
    "background_color": "#0D1130", "theme_color": "#0D1130",
    "icons": [{"src": "/static/img/icons/icon-192.png", "sizes": "192x192", "type": "image/png"},
              {"src": "/static/img/icons/icon-512.png", "sizes": "512x512", "type": "image/png"},
              {"src": "/static/img/icons/icon-512.png", "sizes": "512x512", "type": "image/png",
               "purpose": "maskable"}],
}


# ---------------------------------------------------------------------------------------
# Drawing: node runs Playwright, and serves the pages' art and fonts from static/

RENDER = r"""
const [jobsFile, staticDir, assets] = process.argv.slice(1);
const fs = await import('node:fs');
let chromium;
try { ({ chromium } = await import(process.env.PLAYWRIGHT || 'playwright')); }
catch (e) { console.error('Playwright not found: set PLAYWRIGHT to its index.mjs.\n' + e.message); process.exit(2); }
const jobs = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
const browser = await chromium.launch();
const results = [];
try {
  for (const job of jobs) {
    const page = await browser.newPage({ viewport: { width: job.width, height: job.height }, deviceScaleFactor: 1 });
    await page.route(assets + '/**', (route) => {
      const path = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\/static/, '');
      return route.fulfill({ path: staticDir + path });
    });
    await page.setContent(job.html, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__ready === true);
    let bytes, quality = null;
    if (job.type === 'png') {
      bytes = await page.screenshot({ type: 'png', omitBackground: true });   // see-through corners
    } else {
      for (quality = 85; ; quality -= 3) {
        bytes = await page.screenshot({ type: 'jpeg', quality });
        if (bytes.length <= job.maxBytes || quality <= 55) break;
      }
    }
    fs.writeFileSync(job.out, bytes);
    results.push({ name: job.name, bytes: bytes.length, quality });
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify(results));
"""


def jobs() -> list[dict]:
    out = []
    for lang in ("en", "zh"):
        for kind in ("app", "invite"):
            out.append(dict(name=f"{kind}-{lang}", html=scene_page(kind, lang)))
        for persona in PERSONAS:
            out.append(dict(name=f"card-{persona.key}-{lang}", html=card_page(persona.key, lang)))
    for job in out:
        job.update(width=1200, height=630, type="jpeg", maxBytes=OG_MAX_BYTES,
                   out=str(OG_DIR / f"{job['name']}.jpg"))
    for name, size, svg in (("icon-32", 32, favicon_svg()), ("apple-touch-icon", 180, touch_icon_svg()),
                            ("icon-192", 192, touch_icon_svg()), ("icon-512", 512, touch_icon_svg())):
        out.append(dict(name=name, html=icon_page(svg, size), width=size, height=size, type="png",
                        out=str(ICON_DIR / f"{name}.png")))
    return out


def main(prefixes: list[str]) -> None:
    OG_DIR.mkdir(parents=True, exist_ok=True)
    ICON_DIR.mkdir(parents=True, exist_ok=True)
    (ICON_DIR / "favicon.svg").write_text(favicon_svg(), encoding="utf-8")
    (ICON_DIR / "site.webmanifest").write_text(json.dumps(MANIFEST, indent=2) + "\n", encoding="utf-8")
    todo = [j for j in jobs() if not prefixes or any(j["name"].startswith(p) for p in prefixes)]
    env = dict(os.environ)
    if "PLAYWRIGHT" not in env and NPX_PLAYWRIGHT:
        env["PLAYWRIGHT"] = str(NPX_PLAYWRIGHT[-1])
    with tempfile.TemporaryDirectory() as tmp:
        jobs_file = Path(tmp) / "jobs.json"
        jobs_file.write_text(json.dumps(todo), encoding="utf-8")
        done = subprocess.run(["node", "--input-type=module", "-e", RENDER, str(jobs_file), str(STATIC), ASSETS],
                              capture_output=True, text=True, env=env, check=False)
    if done.returncode != 0:
        sys.exit(done.stderr or "node failed")
    results = json.loads(done.stdout.strip().splitlines()[-1])
    for r in results:
        q = f"  quality {r['quality']}" if r["quality"] else ""
        print(f"{r['name']:<34} {r['bytes'] / 1024:6.1f} KB{q}")
    total = sum(p.stat().st_size for p in OG_DIR.glob("*.jpg"))
    print(f"\nstatic/img/og: {len(list(OG_DIR.glob('*.jpg')))} pictures, {total / 1024:.0f} KB in all")


if __name__ == "__main__":
    main(sys.argv[1:])
