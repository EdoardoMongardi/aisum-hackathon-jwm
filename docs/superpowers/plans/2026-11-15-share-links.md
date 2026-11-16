# Sharing that works in WeChat and Instagram: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every Corgift share carries a working way back to Corgift (a link on its own, or a picture with a QR code), so sharing works in WeChat and Instagram with no copying and pasting.

**Architecture:** A new share bar (Send link · IG Story · Picture · Copy link) for the Gift Personality card and the invite. It sits on two share helpers that hand the phone's share menu either a link alone or a picture alone, never text. Every share picture (card, invite, gift-day reveal) is redrawn on the phone in the Moon & Ember look and ends with a ticket stub that carries its link as a QR code. The QR squares come from uqr, a vendored file. The server only gets seven new event names.

**Tech Stack:** Plain ES modules with Preact + htm (no build step), Canvas 2D, uqr 0.1.3 (MIT), FastAPI, node component tests (`tests/frontend_harness.mjs`), pytest, Playwright and zxing-cpp for the picture checks.

**Spec:** [docs/superpowers/specs/2026-11-15-share-links-design.md](../specs/2026-11-15-share-links-design.md), approved by Edoardo. Read it before Task 1.

---

## Before you start

### Where, and who for

- Repo: `/Users/edoardomongardi/Desktop/AISUM Hackathon/code` (private GitHub `EdoardoMongardi/aisum-hackathon-jwm`). All commands below run from there unless a step says otherwise.
- Branch: `edoardo/share-links`, which already holds the spec. Run `git switch edoardo/share-links && git fetch origin`. If `origin/main` moved past `4975e96`, run `git rebase origin/main` first.
- You work for Edoardo (team JWM, AISUM Hackathon 2026). Questions go to him.

### Rules to keep

- Read `AGENTS.md` first. Its hard rules apply. Above all: never use the AISUM LLM budget for coding, never put a key in a tracked file, and run `scripts/check.sh` before every push.
- **Never merge, and never deploy to the live service `app`.** This is one branch and one PR; when the PR is up, stop and ask Edoardo for a review. Deploying this branch to the separate test service `app-preview` (Task 16) is approved in the spec.
- This change edits other workstreams' files: D's share components and `events.py`, and C's `invite.js`, card pages and `lib/clipboard.js`. Edoardo asked for it, and the PR description gives Wayne (D) and C a heads-up. Don't touch files this plan doesn't list.
- Chinese lines follow `docs/i18n.md`. The lines are written out in Task 12; keep them as they are unless Edoardo changes them.
- Keep comments and docs short and in plain language, like the code around them.
- Downloads: only uqr 0.1.3 in Task 2 (Edoardo approved it), plus `zxing-cpp` and `pillow` into a throwaway venv in Task 15 (for checking only, never added to the repo).

### How the tests work

- `scripts/check.sh` runs ruff, a syntax check of every `static/**/*.js`, `pytest`, and the secret scan.
- Component tests are node scripts (`tests/d2_behavior.mjs`, `d3`, `d6`, and the new `tests/share_behavior.mjs`) run by small pytest wrappers. To run one alone: `node --experimental-vm-modules tests/share_behavior.mjs`. It prints an ExperimentalWarning; exit code 0 means it passed.
- The harness fakes Preact and the page. `html` returns `{strings, values}`. `handlers(node)` lists the `onClick` handlers in template order and `content(node)` gives the text. `f.text` collects every `fillText`, `f.outputs` every canvas size made into a picture, `f.downloads` every download, and `f.events` every tracked event.
- The fake `../ui.js` exports only `html, useState, useRef, useCallback, useMemo, useEffect`. A component the tests load must import nothing else from `../ui.js`.
- Objects made inside the harness fail `assert.deepEqual` against objects made in the test (they come from different realms). Compare keys or fields instead, as the given tests do.
- Other checks in `tests/test_frontend.py` that can bite:
  - a page that calls `api.*` must render `ErrorBox`;
  - pages stay at 200 lines or fewer;
  - no JS file except `ui.js` may contain the text `unpkg.com`, so never write that address in a JS comment;
  - no `innerHTML`;
  - pages never send `card_shared`, `card_saved` or `reveal_picture_saved` (components do).
- The dictionary key `'Story'` already means 全屏 (the reveal's size switch), so the share bar uses `'IG Story'`.

### Already tried once

Before this plan was handed off, all of its code ran in a throwaway copy of the repo:

- Applied task by task to a fresh copy of `main`, every task left `pytest` green, with 931 tests at the end.
- The local stand-in produced all 12 pictures: card, invite and reveal, in 3:4 and 9:16, in English and Chinese.
- All 24 QR reads (full size, and squeezed to 540 px wide) opened the right links.

You still run every check yourself.

## File map

| File | Change | What it does |
|---|---|---|
| `tests/frontend_harness.mjs` | changed | Loads each module once (fixes a link race that the new files make likely); fakes `createRadialGradient` |
| `static/js/vendor/uqr.js`, `LICENSE-uqr.txt`, `README.md` | new | uqr 0.1.3, unchanged, with its MIT licence and where it came from |
| `static/js/components/qr.js` | new | A link as QR squares, painted on a canvas |
| `static/js/components/canvasKit.js` | changed | Moon & Ember colors, Fraunces and Instrument Sans for pictures |
| `static/js/components/brand.js` | changed | The share links (card, invite, home) and `SHARE_HOST` |
| `static/js/components/shareArt.js` | new | Night sky, wordmark, paper, and the ticket stub with the QR code |
| `static/js/components/cardImage.js` | changed | The card picture, 3:4 and 9:16 |
| `static/js/components/inviteImage.js` | new | The invite picture, 3:4 and 9:16 |
| `static/js/components/tiers.js` | changed | `tierText`: a tier's name without its emoji |
| `static/js/components/RevealComposer.js` | changed | The gift-day reveal picture, redrawn |
| `static/js/components/ShareButton.js` | changed | The reveal's Share button: the picture alone |
| `static/js/lib/clipboard.js` | changed | `shareLink`, `shareFile`, `canShareFile`, `readAsDataUrl`; `shareText` goes |
| `static/js/components/ShareBar.js` | new | The share bar, and `usePictures` |
| `static/js/components/CardShare.js`, `InviteShare.js`, `index.js` | changed / new | The card's and the invite's share bars |
| `static/js/pages/invite.js`, `roster.js`, `cardpage.js` | changed | Use the share bar |
| `static/css/components.css` | changed | Share bar styles |
| `static/js/i18n/zh-quiz.js`, `zh-home.js`, `zh-friend.js` | changed | The Chinese lines |
| `src/routes/events.py`, `tests/test_events.py` | changed | Seven new event names |
| `tests/share_behavior.mjs`, `tests/test_share_behavior.py` | new | The share tests |
| `tests/d3_behavior.mjs`, `tests/d6_behavior.mjs`, `tests/test_frontend.py` | changed | Story size, new imports, and "a link or a picture, never text" |
| `AGENTS.md`, the spec | changed | Code map, and the spec's status |

Patches are written for `git apply` from the repo root, as a heredoc. If one doesn't apply because `main` moved, make the same change by hand: the `+` and `-` lines are exact.

Commit messages: short and plain, ending with the attribution line your session asks for.

---

### Task 1: Load each test module once

Later tasks add several modules that import the same `canvasKit.js`. With them in place, `tests/d2_behavior.mjs` failed about one run in four with `request for './canvasKit.js' is from a module not been linked`. The harness loader checks its cache, waits for the file, and only then stores the module, so two importers of one file can each make their own copy. Node links imports by itself, so the fix makes one module per file, made once, and leaves the linking to Node.

**Files:**
- Modify: `tests/frontend_harness.mjs`

- [ ] **Step 1: Apply the patch**

```bash
git apply <<'PATCH'
--- a/tests/frontend_harness.mjs
+++ b/tests/frontend_harness.mjs
@@ -31,6 +31,7 @@
     measureText: value=>({width:Array.from(String(value)).length*10}),
     fillText: value=>text.push(value),
     createLinearGradient: ()=>({addColorStop(){}}),
+    createRadialGradient: ()=>({addColorStop(){}}),
   }, {get:(target,key)=>target[key] || (()=>{})});
   const document = {
     fonts:{load:async()=>[]},
@@ -63,15 +64,19 @@
     },{context,identifier:key});
     cache.set(key,module); return module;
   }
+  // One module per file, made once. Node links the imports itself (with the same linker), so
+  // two modules importing the same file never race to link it twice.
+  function source(absolute) {
+    if(!cache.has(absolute)) cache.set(absolute,readFile(absolute,'utf8')
+      .then(text=>new vm.SourceTextModule(text,{context,identifier:absolute})));
+    return cache.get(absolute);
+  }
   async function load(filename, overrides={}) {
-    const absolute=path.resolve(filename);
-    if(cache.has(absolute)) return cache.get(absolute);
-    const module=new vm.SourceTextModule(await readFile(absolute,'utf8'),{context,identifier:absolute});
-    cache.set(absolute,module);
-    await module.link(async(specifier,parent)=>{
+    const module=await source(path.resolve(filename));
+    if(module.status==='unlinked') await module.link(async(specifier,parent)=>{
       if(specifier==='../ui.js') return synthetic('ui',ui);
       if(overrides[specifier]) return synthetic(specifier,overrides[specifier]);
-      return load(path.resolve(path.dirname(parent.identifier),specifier),overrides);
+      return source(path.resolve(path.dirname(parent.identifier),specifier));
     });
     return module;
   }
PATCH
```

- [ ] **Step 2: Run every harness test, the component ones 10 times**

```bash
for t in d2 d3 d6; do for i in $(seq 1 10); do node --experimental-vm-modules tests/${t}_behavior.mjs >/dev/null 2>&1 || echo "$t failed"; done; done
node --experimental-vm-modules tests/questionnaire_ui.mjs >/dev/null 2>&1 && node --experimental-vm-modules tests/questionnaire_flow.mjs >/dev/null 2>&1 && echo "questionnaire ok"
```

Expected: no `failed` lines, then `questionnaire ok`.

- [ ] **Step 3: Commit**

```bash
git add tests/frontend_harness.mjs
git commit -m "Tests: load each component module once, so imports never race"
```

### Task 2: Bring in the QR library

**Files:**
- Create: `static/js/vendor/uqr.js`, `static/js/vendor/LICENSE-uqr.txt`, `static/js/vendor/README.md`

- [ ] **Step 1: Download uqr 0.1.3 and check it is the expected file**

```bash
mkdir -p static/js/vendor
curl -fsSL https://unpkg.com/uqr@0.1.3/dist/index.mjs -o static/js/vendor/uqr.js
shasum -a 256 static/js/vendor/uqr.js
```

Expected: `7f0e61c2f13bb3724edee7bfb876e13c54ac9ee4fcfa283c9fa93cfb1241c325`. If the hash differs, delete the file and stop: ask Edoardo.

- [ ] **Step 2: Keep its licence**

```bash
curl -fsSL https://unpkg.com/uqr@0.1.3/LICENSE -o static/js/vendor/LICENSE-uqr.txt
head -4 static/js/vendor/LICENSE-uqr.txt
```

Expected: `MIT License`, `Copyright (c) Project Nayuki`, `Copyright (c) 2023 Anthony Fu <https://github.com/antfu>`.

- [ ] **Step 3: Write `static/js/vendor/README.md`**

```markdown
# Vendored files

Copied once, kept unchanged, so the app never depends on another site at run time.

| File | What | From | License |
|---|---|---|---|
| `uqr.js` | uqr 0.1.3: QR codes, a port of Project Nayuki's QR Code generator | `https://unpkg.com/uqr@0.1.3/dist/index.mjs` (sha256 `7f0e61c2f13bb3724edee7bfb876e13c54ac9ee4fcfa283c9fa93cfb1241c325`) | MIT, `LICENSE-uqr.txt` |

`static/js/components/qr.js` is the only file that imports it.
```

- [ ] **Step 4: Check the file passes the frontend rules**

```bash
grep -nE "unpkg\.com|innerHTML|outerHTML|insertAdjacentHTML|document\.write" static/js/vendor/uqr.js || echo "clean"
.venv/bin/python -m pytest tests/test_frontend.py -q
```

Expected: `clean`, then all tests pass.

- [ ] **Step 5: Commit**

```bash
git add static/js/vendor
git commit -m "Vendor uqr 0.1.3 (MIT) for QR codes on share pictures"
```

### Task 3: The QR helper

**Files:**
- Create: `static/js/components/qr.js`
- Test: `tests/share_behavior.mjs`, `tests/test_share_behavior.py`

- [ ] **Step 1: Write the failing test.** Create `tests/share_behavior.mjs` with the shared setup and the QR checks:

```js
// Sharing (K3, C7): the QR code, the share pictures and the share bar, with fake hooks and a fake
// page. No network, no real share menu.
import {assert,fixture,handlers,content} from './frontend_harness.mjs';

const SAFARI='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const WECHAT='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x18002831) NetType/WIFI Language/zh_CN';
const settle=async()=>{for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));};
const names=async f=>Promise.all(f.events.map(async body=>JSON.parse(await body.text()).name));
const copied=[];
const clipboard={writeText:async text=>{copied.push(text);}};

const f=fixture();
f.sandbox.window.isSecureContext=true;
f.sandbox.navigator.clipboard=clipboard;

// --- the QR code: uqr's squares, painted whole-pixel on paper ------------------------------------
const {qrSquares,drawQr}=await f.module('static/js/components/qr.js');
const {encode}=await f.module('static/js/vendor/uqr.js');
const link='https://corgift.test/c/abcdefghjk';
const rows=qrSquares(link);
assert.deepEqual(rows,encode(link,{ecc:'M',border:0}).data);
const rects=[];
f.ctx.fillRect=(...box)=>rects.push(box);
const cell=drawQr(f.ctx,link,10,20,252);
delete f.ctx.fillRect;
assert.equal(cell,Math.floor(252/(rows.length+8)));
assert.deepEqual(rects[0],[10,20,252,252],'the paper comes first');
assert.equal(rects.length-1,rows.flat().filter(Boolean).length,'one square per dark module');
const start=Math.floor((252-cell*(rows.length+8))/2)+cell*4;
assert.ok(rects.slice(1).every(([x,y,w,h])=>w===cell&&h===cell&&x>=10+start&&y>=20+start),'inside the quiet zone');
```

Create `tests/test_share_behavior.py`, which runs it under pytest:

```python
"""Run the share bar, share picture and QR code checks with fake hooks and a fake page."""
from pathlib import Path
import shutil
import subprocess

import pytest


def test_share_javascript_behavior():
    node = shutil.which("node")
    if not node:
        pytest.skip("Node is required for component behavior checks")
    root = Path(__file__).resolve().parents[1]
    out = subprocess.run([node, "--experimental-vm-modules", str(root / "tests/share_behavior.mjs")],
                         cwd=root, capture_output=True, text=True)
    assert out.returncode == 0, out.stderr
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --experimental-vm-modules tests/share_behavior.mjs`
Expected: FAIL with `ENOENT: no such file or directory, open '.../static/js/components/qr.js'`.

- [ ] **Step 3: Write `static/js/components/qr.js`**

```js
// A link as a QR code on a share picture. The squares come from uqr (a copy of Project Nayuki's
// QR Code generator, MIT), kept unchanged in ../vendor/uqr.js.
import { encode } from '../vendor/uqr.js';

// Rows of squares, true where a square is dark. Error correction M: a link stays a small code and
// still reads after a chat app squeezes the picture.
export function qrSquares(text) {
  return encode(text, { ecc: 'M', border: 0 }).data;
}

// Paints the code on paper in a size x size box at (x, y), with the quiet zone of 4 squares that
// scanners need. Squares are whole pixels, so the code stays sharp. Returns one square's side.
export function drawQr(ctx, text, x, y, size, { ink = '#1D1830', paper = '#FFFCF6' } = {}) {
  const rows = qrSquares(text);
  const cell = Math.max(1, Math.floor(size / (rows.length + 8)));
  const start = Math.floor((size - cell * (rows.length + 8)) / 2) + cell * 4;
  ctx.fillStyle = paper;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = ink;
  rows.forEach((row, r) => row.forEach((dark, c) => {
    if (dark) ctx.fillRect(x + start + c * cell, y + start + r * cell, cell, cell);
  }));
  return cell;
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `node --experimental-vm-modules tests/share_behavior.mjs && .venv/bin/python -m pytest tests/test_share_behavior.py -q`
Expected: exit code 0, then `1 passed`.

- [ ] **Step 5: Commit**

```bash
git add static/js/components/qr.js tests/share_behavior.mjs tests/test_share_behavior.py
git commit -m "QR codes for share pictures, tested against uqr"
```

### Task 4: The picture kit

The colors and fonts for pictures (`canvasKit.js`), the links pictures carry (`brand.js`), and the pieces every picture shares (`shareArt.js`). `brand.js` keeps `SITE_NAME` and `siteHost` for now, because the old pictures still print them; Task 10 removes them.

**Files:**
- Modify: `static/js/components/canvasKit.js`, `static/js/components/brand.js`
- Create: `static/js/components/shareArt.js`

- [ ] **Step 1: New colors and fonts in `canvasKit.js`**

```bash
git apply <<'PATCH'
--- a/static/js/components/canvasKit.js
+++ b/static/js/components/canvasKit.js
@@ -1,16 +1,24 @@
-// Fixed colors for saved pictures (the same as theme.css), so a picture looks
-// the same on every phone, dark mode or not.
+// The drawing kit for share pictures. Colors and fonts are fixed, so a picture looks the same on
+// every phone, dark mode or not: the Moon & Ember colors of static/css/theme.css.
 export const COLORS = {
-  bg: '#FAF8F5', surface: '#FFFFFF', ink: '#242423', inkSoft: '#5F5E59',
-  accent: '#B94735', corgiSoft: '#F9D9B8', line: '#E5E2DC',
+  midnight: '#0D1130', dusk: '#171E4C', moonlight: '#F2F0FA', haze: '#B3B8DE',
+  ember: '#FFB547', ribbon: '#E5545B', ribbonDeep: '#B8323C',
+  paper: '#FFFCF6', paperLine: '#E6DDCC', paperInk: '#1D1830', paperInkSoft: '#5A556E',
 };
 // Chinese letters come from the Chinese fonts after the Latin ones; English text never reaches them.
-export const FONT = '"Inter", ui-rounded, system-ui, "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif';
+const CJK_FONTS = '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei"';
+export const FONT = `"Instrument Sans", ${CJK_FONTS}, system-ui, sans-serif`;   // the interface
+export const VOICE = `"Fraunces", ${CJK_FONTS}, Georgia, serif`;               // names, titles, Lofi
 
-// Waits for the heading font (at most 1.5 s), so pictures don't use a fallback font.
+// Waits for the picture fonts (at most 1.5 s), so pictures don't use a fallback font.
 export async function fontsReady() {
   if (!document.fonts || !document.fonts.load) return;
-  const load = Promise.all([document.fonts.load('700 64px Inter'), document.fonts.load('600 36px Inter')]);
+  const load = Promise.all([
+    document.fonts.load('600 64px Fraunces'),
+    document.fonts.load('italic 500 36px Fraunces'),
+    document.fonts.load('500 30px "Instrument Sans"'),
+    document.fonts.load('600 30px "Instrument Sans"'),
+  ]);
   let timer;
   await Promise.race([load, new Promise((r) => { timer = setTimeout(r, 1500); })])
     .catch(() => {}).finally(() => clearTimeout(timer));
PATCH
```

- [ ] **Step 2: Replace `static/js/components/brand.js` with**

```js
// The links that shares send and that the share pictures carry as QR codes (K3).
import { withLang } from '../lib/i18n.js';

// DEFAULT (team can override): empty. Once the team has a short address people can type (for
// example 'corgift.app'), set it here and every share picture prints it under its QR code.
export const SHARE_HOST = '';

// The old pictures still print these; Task 10 removes them once nothing does.
export const SITE_NAME = 'Corgift';
export function siteHost() {
  return SHARE_HOST || location.host;
}

// Shared from Chinese, a link carries ?lang=zh, so the friends who open it start in Chinese.
export function cardShareUrl(card) {
  return withLang(`${location.origin}/c/${card.card_id}`);
}

export function inviteShareUrl(exchangeId) {
  return withLang(`${location.origin}/x/${exchangeId}`);
}

// The reveal picture's QR code opens the home page: nothing about the person who shared it.
export function homeShareUrl() {
  return withLang(`${location.origin}/`);
}
```

- [ ] **Step 3: Create `static/js/components/shareArt.js`**

```js
// What every share picture has in common, in the Moon & Ember look of the link previews
// (static/img/og): the night sky, the Corgift wordmark, paper keepsakes, and the ticket stub that
// carries the picture's link as a QR code.
// Sizes: 'post' is 3:4 (the Picture button), 'story' is 9:16 (IG Story). A story keeps its top
// 250 px and bottom 270 px free of words: Instagram draws its own bars there.
import { COLORS, FONT, VOICE, roundRect, wrapText } from './canvasKit.js';
import { SHARE_HOST } from './brand.js';
import { drawQr } from './qr.js';

export const SIZES = { post: [1080, 1440], story: [1080, 1920] };

// The same stars on every picture: [x, y, radius, opacity], with x and y from 0 to 1.
const STARS = (() => {
  let seed = 7;
  const next = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  return Array.from({ length: 70 }, () => [next(), next() * 0.8, 0.8 + next() * 1.8, 0.25 + next() * 0.55]);
})();

export function paintSky(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, COLORS.midnight);
  sky.addColorStop(1, COLORS.dusk);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = COLORS.moonlight;
  for (const [x, y, r, a] of STARS) {
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(x * w, y * h, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const glow = ctx.createRadialGradient(w / 2, h * 1.05, 0, w / 2, h * 1.05, w * 0.85);   // the fire's warmth
  glow.addColorStop(0, 'rgba(255, 160, 56, 0.30)');
  glow.addColorStop(1, 'rgba(255, 160, 56, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
}

// "Corgift" with an ember for the dot of its i, like the app's header. y is the baseline.
export function drawWordmark(ctx, x, y, size, align = 'left', color = COLORS.moonlight) {
  const word = 'Corgıft';                     // a dotless ı: the ember is its dot
  ctx.font = `600 ${size}px ${VOICE}`;
  const left = align === 'center' ? x - ctx.measureText(word).width / 2 : x;
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  ctx.fillText(word, left, y);
  const dotX = left + ctx.measureText('Corg').width + ctx.measureText('ı').width / 2;
  ctx.fillStyle = COLORS.ember;
  ctx.beginPath();
  ctx.arc(dotX, y - size * 0.74, size * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

// Italic for Latin words only: Chinese has no italic, and a slanted fallback font looks broken.
export const italicFor = (text) => (/[\u3400-\u9fff]/.test(String(text || '')) ? '' : 'italic ');

// A paper keepsake: cream, rounded, with a soft shadow on the sky.
export function paper(ctx, x, y, w, h, r) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 24;
  ctx.fillStyle = COLORS.paper;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.restore();
}

// How many lines text takes in the current font (at most maxLines), without drawing it.
export function lineCount(ctx, text, maxWidth, maxLines) {
  const dry = { measureText: (s) => ctx.measureText(s), fillText() {} };
  return wrapText(dry, text, 0, 0, maxWidth, 1, maxLines) + 1;
}

// The ticket stub at the foot of every picture: paper with a notch in each side, the link as a QR
// code on the left, and on the right a line in Fraunces with a smaller line under it.
export function ticketStub(ctx, { x, y, w, h, url, title, sub }) {
  paper(ctx, x, y, w, h, 28);
  ctx.save();                                 // a notch bitten out of each side, inside the paper only
  roundRect(ctx, x, y, w, h, 28);
  ctx.clip();
  ctx.fillStyle = COLORS.dusk;
  for (const nx of [x, x + w]) {
    ctx.beginPath();
    ctx.arc(nx, y + h / 2, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const pad = 20;
  const code = h - pad * 2;
  drawQr(ctx, url, x + pad, y + pad, code, { ink: COLORS.paperInk, paper: COLORS.paper });
  const tx = x + pad + code + 40;
  ctx.strokeStyle = COLORS.paperLine;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(tx - 20, y + 28);
  ctx.lineTo(tx - 20, y + h - 28);
  ctx.stroke();
  ctx.setLineDash([]);
  const width = x + w - 36 - tx;
  ctx.font = `600 44px ${VOICE}`;
  const titleLines = lineCount(ctx, title, width, 2);
  ctx.font = `500 28px ${FONT}`;
  const subLines = lineCount(ctx, sub, width, 2);
  // From the top of the title to the bottom of the last line: ascent, lines, gaps, descent.
  const block = 38 + (titleLines - 1) * 52 + 46 + (subLines - 1) * 36 + 8 + (SHARE_HOST ? 42 : 0);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.paperInk;
  ctx.font = `600 44px ${VOICE}`;
  let base = wrapText(ctx, title, tx, y + (h - block) / 2 + 38, width, 52, 2);
  ctx.fillStyle = COLORS.paperInkSoft;
  ctx.font = `500 28px ${FONT}`;
  base = wrapText(ctx, sub, tx, base + 46, width, 36, 2);
  if (SHARE_HOST) {                            // a short address people can type (brand.js)
    ctx.fillStyle = COLORS.paperInk;
    ctx.font = `600 28px ${FONT}`;
    ctx.fillText(SHARE_HOST, tx, base + 42);
  }
}
```

- [ ] **Step 4: Run the tests.** No new test here: Tasks 5 to 7 draw with these pieces and test them.

Run: `.venv/bin/python -m pytest -q`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add static/js/components/canvasKit.js static/js/components/brand.js static/js/components/shareArt.js
git commit -m "Share pictures: Moon & Ember kit, share links and the QR ticket stub"
```

### Task 5: The card picture

**Files:**
- Modify: `static/js/components/cardImage.js`
- Test: `tests/share_behavior.mjs`, `tests/d3_behavior.mjs`

- [ ] **Step 1: Write the failing test.** Replace `tests/share_behavior.mjs` with this version, which adds the card picture checks:

```js
// Sharing (K3, C7): the QR code, the share pictures and the share bar, with fake hooks and a fake
// page. No network, no real share menu.
import {assert,fixture,handlers,content} from './frontend_harness.mjs';

const SAFARI='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const WECHAT='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x18002831) NetType/WIFI Language/zh_CN';
const settle=async()=>{for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));};
const names=async f=>Promise.all(f.events.map(async body=>JSON.parse(await body.text()).name));
const copied=[];
const clipboard={writeText:async text=>{copied.push(text);}};

const f=fixture();
f.sandbox.window.isSecureContext=true;
f.sandbox.navigator.clipboard=clipboard;

// --- the QR code: uqr's squares, painted whole-pixel on paper ------------------------------------
const {qrSquares,drawQr}=await f.module('static/js/components/qr.js');
const {encode}=await f.module('static/js/vendor/uqr.js');
const link='https://corgift.test/c/abcdefghjk';
const rows=qrSquares(link);
assert.deepEqual(rows,encode(link,{ecc:'M',border:0}).data);
const rects=[];
f.ctx.fillRect=(...box)=>rects.push(box);
const cell=drawQr(f.ctx,link,10,20,252);
delete f.ctx.fillRect;
assert.equal(cell,Math.floor(252/(rows.length+8)));
assert.deepEqual(rects[0],[10,20,252,252],'the paper comes first');
assert.equal(rects.length-1,rows.flat().filter(Boolean).length,'one square per dark module');
const start=Math.floor((252-cell*(rows.length+8))/2)+cell*4;
assert.ok(rects.slice(1).every(([x,y,w,h])=>w===cell&&h===cell&&x>=10+start&&y>=20+start),'inside the quiet zone');

// --- the card picture: both sizes, the name, Lofi's line and the stub -------------------------------
const card={card_id:'abcdefghjk',type:'academic_weapon',persona_name:'Academic Weapon',
  image_url:'/static/img/personas/academic_weapon.webp',personal_line:'One chapter ahead',mbti:'INTJ',zodiac:'Leo'};
const {renderCardImage}=await f.module('static/js/components/cardImage.js');
f.text.length=0;
assert.equal((await renderCardImage(card,'post')).type,'image/jpeg');
assert.equal((await renderCardImage(card,'story')).type,'image/jpeg');
assert.deepEqual(f.outputs.slice(-2),[[1080,1440],[1080,1920]]);
assert.ok(f.canvases.every(canvas=>canvas.width===0&&canvas.height===0),'every canvas is freed');
assert.ok(f.text.includes('Academic Weapon'));
assert.ok(f.text.some(line=>line.startsWith('“One chapter ahead')));
assert.ok(f.text.includes("What's your Gift Personality?"));
assert.ok(f.text.includes('MY GIFT PERSONALITY'),'the story has its kicker');
```

Add the story size to `tests/d3_behavior.mjs`:

```bash
git apply <<'PATCH'
--- a/tests/d3_behavior.mjs
+++ b/tests/d3_behavior.mjs
@@ -11,6 +11,8 @@
 const card={card_id:'abcdefghjk',persona_name:'Academic Weapon',image_url:'/static/img/personas/academic_weapon.webp',personal_line:'One chapter ahead',mbti:'INTJ'};
 assert.equal((await renderCardImage(card)).type,'image/jpeg');
 assert.deepEqual(f.outputs.at(-1),[1080,1440]);
+assert.equal((await renderCardImage(card,'story')).type,'image/jpeg');
+assert.deepEqual(f.outputs.at(-1),[1080,1920]);
 assert.ok(f.canvases.every(canvas=>canvas.width===0&&canvas.height===0));
 const original=f.sandbox.document.createElement;
 f.sandbox.document.createElement=kind=>{
PATCH
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --experimental-vm-modules tests/share_behavior.mjs`
Expected: FAIL with an `AssertionError` on the picture sizes. The old picture ignores `'story'` and draws 1080×1440 twice.

- [ ] **Step 3: Replace `static/js/components/cardImage.js` with this.** It keeps the old `useCardImage` hook at the bottom, because the old `CardShare` still uses it; Task 9 removes it.

```js
// The Gift Personality card as a picture (K3): the paper card on the night sky, and a ticket stub
// whose QR code opens the card's page. 'post' is 3:4 (Picture), 'story' is 9:16 (IG Story).
import { useEffect, useState } from '../ui.js';
import { personaName, t, zodiacName } from '../lib/i18n.js';
import {
  COLORS, FONT, VOICE, canvasToBlob, coverDraw, fontsReady, freeCanvas, loadImage, roundRect, wrapText,
} from './canvasKit.js';
import { SIZES, drawWordmark, italicFor, paintSky, paper, ticketStub } from './shareArt.js';
import { cardShareUrl } from './brand.js';

// Where things sit: the wordmark [x, baseline, align], a kicker's baseline (story only), the card
// [centre x, top, width, height] and the stub [x, y, width, height].
const LAYOUT = {
  post: { mark: [72, 112, 'left'], card: [540, 150, 680, 880], stub: [64, 1080, 952, 292] },
  story: { mark: [540, 300, 'center'], kicker: 360, card: [540, 400, 700, 900], stub: [88, 1340, 904, 292] },
};
const TILT = -2.5 * Math.PI / 180;

// MBTI and star sign as outlined pills, left to right. Returns the pills' bottom edge.
function drawBadges(ctx, badges, left, top, s) {
  ctx.font = `600 ${19 * s}px ${FONT}`;
  const h = 38 * s;
  let x = left;
  ctx.textAlign = 'center';
  for (const badge of badges) {
    const text = String(badge).toUpperCase();
    const w = ctx.measureText(text).width + 30 * s;
    ctx.strokeStyle = COLORS.paperLine;
    ctx.lineWidth = 2 * s;
    roundRect(ctx, x, top, w, h, h / 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.paperInkSoft;
    ctx.fillText(text, x + w / 2, top + h * 0.66);
    x += w + 10 * s;
  }
  ctx.textAlign = 'left';
  return top + h;
}

// The paper card, drawn around its centre and tilted a little, like the card on screen: the art,
// the name (a Chinese card keeps the English name small under it), the badges, Lofi's line, and
// the foot with the wordmark.
function drawCard(ctx, card, art, [cx, top, w, h]) {
  const s = w / 680;
  const x = -w / 2;
  const y = -h / 2;
  const pad = 22 * s;
  const artH = 420 * s;
  ctx.save();
  ctx.translate(cx, top + h / 2);
  ctx.rotate(TILT);
  paper(ctx, x, y, w, h, 34 * s);
  ctx.save();
  roundRect(ctx, x + pad, y + pad, w - 2 * pad, artH, 24 * s);
  ctx.clip();
  if (art) coverDraw(ctx, art, x + pad, y + pad, w - 2 * pad, artH);
  else { ctx.fillStyle = COLORS.haze; ctx.fillRect(x + pad, y + pad, w - 2 * pad, artH); }
  ctx.restore();

  const left = x + pad + 10 * s;
  const width = w - 2 * pad - 20 * s;
  const en = card.persona_name || t('Gift Personality');
  const name = personaName(card.type, en);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.paperInk;
  ctx.font = `600 ${54 * s}px ${VOICE}`;
  let cursor = wrapText(ctx, name, left, y + pad + artH + 64 * s, width, 60 * s, 2);
  if (name !== en) {
    ctx.fillStyle = COLORS.paperInkSoft;
    ctx.font = `600 ${20 * s}px ${FONT}`;
    cursor = wrapText(ctx, en.toUpperCase(), left, cursor + 34 * s, width, 26 * s, 1);
  }
  const badges = [card.mbti, card.zodiac && zodiacName(card.zodiac)].filter(Boolean);
  if (badges.length) cursor = drawBadges(ctx, badges, left, cursor + 30 * s, s);
  const footTop = y + h - 74 * s;
  if (card.personal_line) {
    const first = cursor + 58 * s;
    const room = Math.floor((footTop - 18 * s - first) / (42 * s)) + 1;   // lines that fit above the foot
    if (room > 0) {
      ctx.fillStyle = COLORS.paperInk;
      ctx.font = `${italicFor(card.personal_line)}500 ${32 * s}px ${VOICE}`;
      wrapText(ctx, `“${card.personal_line}”`, left, first, width, 42 * s, Math.min(3, room));
    }
  }
  ctx.strokeStyle = COLORS.paperLine;
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(x + pad, footTop);
  ctx.lineTo(x + w - pad, footTop);
  ctx.stroke();
  drawWordmark(ctx, left, y + h - 30 * s, 28 * s, 'left', COLORS.paperInk);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.paperInkSoft;
  ctx.font = `600 ${17 * s}px ${FONT}`;
  ctx.fillText(t('GIFT PERSONALITY'), x + w - pad - 10 * s, y + h - 34 * s);
  ctx.restore();
}

// The card as a JPEG Blob. `card` is a SharedCardOut or CardOut.
export async function renderCardImage(card, kind = 'post') {
  await fontsReady();
  const [W, H] = SIZES[kind];
  const L = LAYOUT[kind];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) { freeCanvas(canvas); throw new Error('Canvas is unavailable'); }
  try {
    paintSky(ctx, W, H);
    drawWordmark(ctx, L.mark[0], L.mark[1], kind === 'story' ? 58 : 50, L.mark[2]);
    if (L.kicker) {
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.haze;
      ctx.font = `600 26px ${FONT}`;
      ctx.fillText(t('MY GIFT PERSONALITY'), W / 2, L.kicker);
    }
    drawCard(ctx, card, await loadImage(card.image_url), L.card);
    const [x, y, w, h] = L.stub;
    ticketStub(ctx, { x, y, w, h, url: cardShareUrl(card),
      title: t("What's your Gift Personality?"), sub: t('Scan and chat with Lofi to find out') });
    return await canvasToBlob(canvas);
  } finally {
    freeCanvas(canvas);
  }
}

// The old CardShare still uses this hook; Task 9 removes it with the old CardShare.
// Prepare before a share tap, with an explicit failure state and retry action.
export function useCardImage(card) {
  const [state, setState] = useState({ blob: null, error: '' });
  const [attempt, setAttempt] = useState(0);
  const key = card ? JSON.stringify([card.card_id, card.type, card.image_url,
    card.persona_name, card.personal_line, card.mbti, card.zodiac]) : '';
  useEffect(() => {
    let live = true;
    setState({ blob: null, error: '', key });
    if (card) {
      renderCardImage(card).then((blob) => {
        if (live) setState({ blob, error: '', key });
      }).catch(() => {
        if (live) setState({ blob: null, error: t('We couldn’t prepare your picture. Try again, or copy the link.'), key });
      });
    }
    return () => { live = false; };
  }, [key, attempt]);
  return { ...state, blob: state.key === key ? state.blob : null, retry: () => setAttempt((n) => n + 1) };
}

export function useCardBlob(card) {
  return useCardImage(card).blob;
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `node --experimental-vm-modules tests/share_behavior.mjs && node --experimental-vm-modules tests/d3_behavior.mjs && echo ok`
Expected: `ok`.

- [ ] **Step 5: Commit**

```bash
git add static/js/components/cardImage.js tests/share_behavior.mjs tests/d3_behavior.mjs
git commit -m "Card picture in the Moon & Ember look, 3:4 and 9:16, with a QR code"
```

### Task 6: The invite picture

**Files:**
- Create: `static/js/components/inviteImage.js`
- Test: `tests/share_behavior.mjs`

- [ ] **Step 1: Write the failing test.** Replace `tests/share_behavior.mjs` with this version, which adds the invite checks, including that the picture never names a guest:

```js
// Sharing (K3, C7): the QR code, the share pictures and the share bar, with fake hooks and a fake
// page. No network, no real share menu.
import {assert,fixture,handlers,content} from './frontend_harness.mjs';

const SAFARI='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const WECHAT='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x18002831) NetType/WIFI Language/zh_CN';
const settle=async()=>{for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));};
const names=async f=>Promise.all(f.events.map(async body=>JSON.parse(await body.text()).name));
const copied=[];
const clipboard={writeText:async text=>{copied.push(text);}};

const f=fixture();
f.sandbox.window.isSecureContext=true;
f.sandbox.navigator.clipboard=clipboard;

// --- the QR code: uqr's squares, painted whole-pixel on paper ------------------------------------
const {qrSquares,drawQr}=await f.module('static/js/components/qr.js');
const {encode}=await f.module('static/js/vendor/uqr.js');
const link='https://corgift.test/c/abcdefghjk';
const rows=qrSquares(link);
assert.deepEqual(rows,encode(link,{ecc:'M',border:0}).data);
const rects=[];
f.ctx.fillRect=(...box)=>rects.push(box);
const cell=drawQr(f.ctx,link,10,20,252);
delete f.ctx.fillRect;
assert.equal(cell,Math.floor(252/(rows.length+8)));
assert.deepEqual(rects[0],[10,20,252,252],'the paper comes first');
assert.equal(rects.length-1,rows.flat().filter(Boolean).length,'one square per dark module');
const start=Math.floor((252-cell*(rows.length+8))/2)+cell*4;
assert.ok(rects.slice(1).every(([x,y,w,h])=>w===cell&&h===cell&&x>=10+start&&y>=20+start),'inside the quiet zone');

// --- the card picture: both sizes, the name, Lofi's line and the stub -------------------------------
const card={card_id:'abcdefghjk',type:'academic_weapon',persona_name:'Academic Weapon',
  image_url:'/static/img/personas/academic_weapon.webp',personal_line:'One chapter ahead',mbti:'INTJ',zodiac:'Leo'};
const {renderCardImage}=await f.module('static/js/components/cardImage.js');
f.text.length=0;
assert.equal((await renderCardImage(card,'post')).type,'image/jpeg');
assert.equal((await renderCardImage(card,'story')).type,'image/jpeg');
assert.deepEqual(f.outputs.slice(-2),[[1080,1440],[1080,1920]]);
assert.ok(f.canvases.every(canvas=>canvas.width===0&&canvas.height===0),'every canvas is freed');
assert.ok(f.text.includes('Academic Weapon'));
assert.ok(f.text.some(line=>line.startsWith('“One chapter ahead')));
assert.ok(f.text.includes("What's your Gift Personality?"));
assert.ok(f.text.includes('MY GIFT PERSONALITY'),'the story has its kicker');

// --- the invite picture: only what the public invitation shows ---------------------------------
const {renderInviteImage,budgetWords,inviteFacts}=await f.module('static/js/components/inviteImage.js');
const invite={exchange_id:'mnpqrstuvw',name:'Dorm 7 Secret Santa',organizer_first_name:'Mia',occasion_label:'Christmas',
  gift_day:'2026-12-12',budget:{mode:'lucky',floor:20,ladders:null,classic_amount:null},
  member_first_names:['Mia','SECRETNAME'],member_count:3};
f.text.length=0;
await renderInviteImage(invite,'post');
await renderInviteImage(invite,'story');
assert.deepEqual(f.outputs.slice(-2),[[1080,1440],[1080,1920]]);
assert.ok(f.canvases.every(canvas=>canvas.width===0&&canvas.height===0));
assert.ok(f.text.includes('Mia invites you to'));
assert.ok(f.text.includes('Dorm 7 Secret Santa'));
assert.ok(f.text.includes('From $20'));
assert.ok(f.text.includes('3 friends by the fire'));
assert.ok(f.text.includes('Scan to join the campfire'));
assert.ok(!f.text.some(line=>line.includes('SECRETNAME')),'never anyone but the host');
assert.equal(budgetWords({mode:'classic',classic_amount:30}),'$30 each');
assert.equal(inviteFacts({...invite,member_count:0}).at(-1),'Be the first by the fire');
assert.equal(inviteFacts({...invite,member_count:1}).at(-1),'1 friend by the fire');
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --experimental-vm-modules tests/share_behavior.mjs`
Expected: FAIL with `ENOENT ... static/js/components/inviteImage.js`.

- [ ] **Step 3: Create `static/js/components/inviteImage.js`**

```js
// The invite as a picture (C7): the campfire with Lofi, a paper invitation with a wax seal, and a
// ticket stub whose QR code opens the invite. 'post' is 3:4 (Picture), 'story' is 9:16 (IG Story).
// It shows only what the public invitation shows (src/routes/cards.py invite_preview): the host's
// first name and never anyone else's, even though the invite data lists the other first names.
import { isZh, t, tn } from '../lib/i18n.js';
import { formatDay } from '../lib/dates.js';
import { occasionShort } from '../lib/occasions.js';
import {
  COLORS, FONT, VOICE, canvasToBlob, coverDraw, fontsReady, freeCanvas, loadImage, roundRect, wrapText,
} from './canvasKit.js';
import { SIZES, drawWordmark, paintSky, paper, ticketStub } from './shareArt.js';
import { inviteShareUrl } from './brand.js';

const SCENE = '/static/img/campfire/scene-wave.jpg';   // Lofi waving by the fire
// Where things sit: the wordmark [x, baseline, align], the art, the invitation and the stub
// as [x, y, width, height].
const LAYOUT = {
  post: { mark: [72, 112, 'left'], art: [64, 150, 952, 430], card: [64, 550, 952, 480], stub: [64, 1080, 952, 292] },
  story: { mark: [540, 300, 'center'], art: [88, 350, 904, 470], card: [88, 780, 904, 510], stub: [88, 1340, 904, 292] },
};

// The invitation's budget words: "From $20" or "$30 each" (as the link preview says them).
export function budgetWords(budget) {
  if (!budget) return '';
  if (budget.mode === 'lucky' && budget.floor !== null && budget.floor !== undefined) {
    return t('From ${floor}', { floor: budget.floor });
  }
  if (budget.mode === 'classic' && budget.classic_amount !== null && budget.classic_amount !== undefined) {
    return t('${amount} each', { amount: budget.classic_amount });
  }
  return '';
}

// One line each: the occasion and gift day, the budget, and how many are in.
export function inviteFacts(invite) {
  const day = t('Gift day {day}', { day: formatDay(invite.gift_day) });
  const people = invite.member_count
    ? tn(invite.member_count, '{n} friend by the fire', '{n} friends by the fire')
    : t('Be the first by the fire');
  return [`${occasionShort(invite.occasion_label)} · ${day}`, budgetWords(invite.budget), people].filter(Boolean);
}

// The wax seal on the invitation, with a paw pressed into it.
function drawSeal(ctx, cx, cy, r) {
  ctx.save();
  ctx.fillStyle = COLORS.ribbonDeep;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.ribbon;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.ribbonDeep;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.16, r * 0.24, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [dx, dy] of [[-0.3, -0.12], [-0.11, -0.3], [0.11, -0.3], [0.3, -0.12]]) {
    ctx.beginPath();
    ctx.arc(cx + dx * r, cy + dy * r, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// invite: the public invitation (PreviewOut or ExchangeOut). Returns a JPEG Blob.
export async function renderInviteImage(invite, kind = 'post') {
  await fontsReady();
  const [W, H] = SIZES[kind];
  const L = LAYOUT[kind];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) { freeCanvas(canvas); throw new Error('Canvas is unavailable'); }
  try {
    paintSky(ctx, W, H);
    drawWordmark(ctx, L.mark[0], L.mark[1], kind === 'story' ? 58 : 50, L.mark[2]);
    const [ax, ay, aw, ah] = L.art;
    const scene = await loadImage(SCENE);
    ctx.save();
    roundRect(ctx, ax, ay, aw, ah, 36);
    ctx.clip();
    if (scene) coverDraw(ctx, scene, ax, ay, aw, ah);
    else { ctx.fillStyle = COLORS.dusk; ctx.fillRect(ax, ay, aw, ah); }
    ctx.restore();

    const [px, py, pw, ph] = L.card;
    paper(ctx, px, py, pw, ph, 32);
    const left = px + 48;
    const host = (invite.organizer_first_name || '').trim() || t('A friend');
    // In Chinese a Latin name keeps a space before 邀请 ("Mia 邀请你加入"); a Chinese one doesn't.
    const spaced = isZh() && /[0-9A-Za-z.]$/.test(host) ? `${host} ` : host;
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.paperInkSoft;
    ctx.font = `500 32px ${FONT}`;
    wrapText(ctx, t('{host} invites you to', { host: spaced }), left, py + 76, pw - 96, 40, 1);
    ctx.fillStyle = COLORS.paperInk;
    ctx.font = `600 70px ${VOICE}`;
    let cursor = wrapText(ctx, invite.name, left, py + 160, pw - 96, 78, 2) + 24;
    ctx.font = `500 32px ${FONT}`;
    for (const fact of inviteFacts(invite)) {
      cursor += 52;
      ctx.fillStyle = COLORS.ember;
      ctx.beginPath();
      ctx.arc(left + 7, cursor - 11, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.paperInk;
      wrapText(ctx, fact, left + 28, cursor, pw - 96 - 28 - 110, 40, 1);   // clear of the seal
    }
    drawSeal(ctx, px + pw - 96, py + ph - 92, 58);

    const [x, y, w, h] = L.stub;
    ticketStub(ctx, { x, y, w, h, url: inviteShareUrl(invite.exchange_id),
      title: t('Scan to join the campfire'), sub: t('Lofi runs the gift swap') });
    return await canvasToBlob(canvas);
  } finally {
    freeCanvas(canvas);
  }
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `node --experimental-vm-modules tests/share_behavior.mjs && echo ok`
Expected: `ok`.

- [ ] **Step 5: Commit**

```bash
git add static/js/components/inviteImage.js tests/share_behavior.mjs
git commit -m "Invite picture: campfire, paper invitation and a QR code to join"
```

### Task 7: Share helpers and the reveal picture

The share helpers hand the share menu a link alone or a picture alone. `shareText` stays until Task 10, because the old invite screens still use it. The reveal's Share button now shares the picture alone, and the reveal picture is redrawn.

**Files:**
- Modify: `static/js/lib/clipboard.js`, `static/js/components/tiers.js`, `static/js/components/RevealComposer.js`, `static/js/components/ShareButton.js`
- Test: `tests/d6_behavior.mjs`

- [ ] **Step 1: Write the failing test.** The reveal test's stand-ins now offer what the new reveal imports:

```bash
git apply <<'PATCH'
--- a/tests/d6_behavior.mjs
+++ b/tests/d6_behavior.mjs
@@ -10,13 +10,13 @@
 let closed=0;
 f.sandbox.createImageBitmap=async()=>({width:6400,height:4800,close(){closed++;}});
 f.sandbox.window.createImageBitmap=f.sandbox.createImageBitmap;
-const kit={COLORS:{},FONT:'Inter',fontsReady:async()=>{},loadImage:async()=>({width:900,height:1200}),
+const kit={COLORS:{},FONT:'Inter',VOICE:'Fraunces',fontsReady:async()=>{},loadImage:async()=>({width:900,height:1200}),
   freeCanvas:canvas=>{canvas.width=0;canvas.height=0;},roundRect(){},coverDraw(){},
   wrapText:(_ctx,_text,_x,y)=>y,
   canvasToBlob:async canvas=>{f.outputs.push([canvas.width,canvas.height]);return new Blob(['picture'],{type:'image/jpeg'});}};
 const overrides={
-  './canvasKit.js':kit,'./brand.js':{SITE_NAME:'Corgift',siteHost:()=> 'corgift.test'},
-  './tiers.js':{money:amount=>'$'+amount,tierLabel:tier=>tier},
+  './canvasKit.js':kit,'./brand.js':{SHARE_HOST:'',homeShareUrl:()=>'https://corgift.test/'},
+  './tiers.js':{money:amount=>'$'+amount,tierLabel:tier=>tier,tierText:tier=>tier},
   './ShareButton.js':{ShareButton:()=>null},
 };
 const {resultLine,decodePhoto,composeReveal,RevealComposer}=await f.module('static/js/components/RevealComposer.js',overrides);
PATCH
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --experimental-vm-modules tests/d6_behavior.mjs`
Expected: FAIL with `SyntaxError: The requested module './brand.js' does not provide an export named 'SITE_NAME'` (the old reveal still imports it).

- [ ] **Step 3: Write the code.** Replace `static/js/lib/clipboard.js` with:

```js
// Copy and share that work inside in-app browsers too. Call these straight from a tap.
// The phone's share menu only ever gets a link alone or a picture alone: WeChat refuses shared
// text, and apps keep only one part when they get a picture and text together.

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

// The old invite screens still share text this way; Task 10 removes it with them.
export async function shareText(text) {
  if (!canShare()) return 'unsupported';
  try {
    await navigator.share({ text });
    return 'shared';
  } catch (e) {
    return e && e.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

// The share menu with only a link. Chat apps show the page's preview card for it.
// 'shared' | 'cancelled' | 'failed' | 'unsupported'
export async function shareLink(url) {
  if (!canShare()) return 'unsupported';
  try {
    await navigator.share({ url });
    return 'shared';
  } catch (e) {
    return e && e.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

export function canShareFile(file) {
  try {
    return canShare() && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

// The share menu with only a picture. 'shared' | 'cancelled' | 'failed' | 'unsupported'
export async function shareFile(file) {
  if (!canShareFile(file)) return 'unsupported';
  try {
    await navigator.share({ files: [file] });
    return 'shared';
  } catch (e) {
    return e && e.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

// A picture as a data: address. WeChat's own browser saves a data: picture on a long press; a
// blob: one may not work there.
export function readAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('The picture could not be read'));
    reader.readAsDataURL(blob);
  });
}
```

Add `tierText` to `static/js/components/tiers.js`:

```bash
git apply <<'PATCH'
--- a/static/js/components/tiers.js
+++ b/static/js/components/tiers.js
@@ -13,6 +13,12 @@
   return t ? `${t.emoji} ${tierName(tier, t.name)}` : '';
 }
 
+// The tier's name without its emoji, in the page's language ("Silver Corgi", 银柯基).
+export function tierText(tier) {
+  const x = TIERS[tier];
+  return x ? tierName(tier, x.name) : '';
+}
+
 export function money(n) {
   if (n === null || n === undefined || Number.isNaN(Number(n))) return '';
   const v = Number(n);
PATCH
```

Replace `static/js/components/RevealComposer.js` with:

```js
// The gift-day reveal picture (V2): the photo with the gift (it never leaves the phone) or the
// card art, who the giver was and their ticket, and a ticket stub whose QR code opens Corgift's
// home page. 'story' is 9:16, 'post' is 3:4.
import { html, useEffect, useMemo, useRef, useState } from '../ui.js';
import {
  COLORS, FONT, VOICE, canvasToBlob, coverDraw, fontsReady, freeCanvas, loadImage, roundRect, wrapText,
} from './canvasKit.js';
import { SIZES, drawWordmark, italicFor, paintSky, paper, ticketStub } from './shareArt.js';
import { homeShareUrl } from './brand.js';
import { money, tierLabel, tierText } from './tiers.js';
import { ShareButton } from './ShareButton.js';
import { personaName, t } from '../lib/i18n.js';

const MAX_SIDE = 1600;
// Where things sit: the wordmark [x, baseline, align], the polaroid [centre x, top, width, height],
// the first line of words, and the stub [x, y, width, height].
const LAYOUT = {
  post: { mark: [72, 112, 'left'], frame: [540, 150, 700, 720], words: 940, stub: [64, 1150, 952, 250] },
  story: { mark: [540, 300, 'center'], frame: [540, 340, 700, 740], words: 1150, stub: [88, 1360, 904, 250] },
};
const TILT = 2 * Math.PI / 180;

export function resultLine(reveal) {
  const parts = [reveal.giver_first_name];
  if (reveal.tier) parts.push(tierLabel(reveal.tier));   // "🥈 Silver Corgi", or "🥈 银柯基" in Chinese
  // A giver who never picked a ticket has no amount (null): leave that part out.
  if (reveal.amount !== null && reveal.amount !== undefined) parts.push(money(reveal.amount));
  return parts.join(' · ');
}

// The ticket line on the picture: "Silver Corgi · $45", without the emoji.
export function ticketLine(reveal) {
  const parts = [];
  if (reveal.tier) parts.push(tierText(reveal.tier));
  if (reveal.amount !== null && reveal.amount !== undefined) parts.push(money(reveal.amount));
  return parts.filter(Boolean).join(' · ');
}

// The photo as a canvas at most 1600 px on its longer side, or null if this browser can't read it.
export async function decodePhoto(file) {
  let source = null;
  let cleanup = () => {};
  if (window.createImageBitmap) {
    try {
      const bitmap = await createImageBitmap(file);
      source = bitmap;
      cleanup = () => bitmap.close();
    } catch {
      source = null;
    }
  }
  if (!source) {
    const href = URL.createObjectURL(file);
    const img = new Image();
    img.src = href;
    try {
      await img.decode();
      source = img;
    } catch {
      source = null;
    }
    cleanup = () => URL.revokeObjectURL(href);
  }
  if (!source) {
    cleanup();
    return null;
  }
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  try {
    const context = canvas.getContext('2d');
    if (!context || !w || !h) throw new Error('This browser could not read the photo');
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  } catch (error) {
    freeCanvas(canvas);
    throw error;
  } finally {
    cleanup();
  }
}

// The polaroid: the photo (or, without one, the card art captioned with the Gift Personality) on
// paper, tilted a little. With a photo, the card art sits as a small card on its corner.
function drawPolaroid(ctx, photo, art, card, [cx, top, w, h]) {
  const inset = 28;
  const pw = w - inset * 2;
  const ph = h - inset - 104;
  const picture = photo || art;
  ctx.save();
  ctx.translate(cx, top + h / 2);
  ctx.rotate(TILT);
  paper(ctx, -w / 2, -h / 2, w, h, 14);
  ctx.save();
  roundRect(ctx, -w / 2 + inset, -h / 2 + inset, pw, ph, 6);
  ctx.clip();
  if (picture) coverDraw(ctx, picture, -w / 2 + inset, -h / 2 + inset, pw, ph);
  else { ctx.fillStyle = COLORS.haze; ctx.fillRect(-w / 2 + inset, -h / 2 + inset, pw, ph); }
  ctx.restore();
  if (!photo) {
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.paperInkSoft;
    const caption = personaName(card.type, card.persona_name);
    ctx.font = `${italicFor(caption)}500 36px ${VOICE}`;
    wrapText(ctx, caption, 0, h / 2 - 40, w - 80, 40, 1);
  }
  ctx.restore();
  if (photo && art) {
    const mw = 180;
    const mh = 240;
    ctx.save();
    ctx.translate(cx - w / 2 + 70, top + h - 120);
    ctx.rotate(-6 * Math.PI / 180);
    paper(ctx, -mw / 2 - 8, -mh / 2 - 8, mw + 16, mh + 16, 18);
    ctx.save();
    roundRect(ctx, -mw / 2, -mh / 2, mw, mh, 12);
    ctx.clip();
    coverDraw(ctx, art, -mw / 2, -mh / 2, mw, mh);
    ctx.restore();
    ctx.restore();
  }
}

export async function composeReveal(kind, photo, card, reveal) {
  await fontsReady();
  const [W, H] = SIZES[kind];
  const L = LAYOUT[kind];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) { freeCanvas(canvas); throw new Error('Canvas is unavailable'); }
  try {
    paintSky(ctx, W, H);
    drawWordmark(ctx, L.mark[0], L.mark[1], kind === 'story' ? 58 : 50, L.mark[2]);
    const art = await loadImage(card.image_url);
    const sticker = await loadImage('/static/img/lofi-sticker.webp');
    drawPolaroid(ctx, photo, art, card, L.frame);
    const [cx, top, w, h] = L.frame;
    if (sticker) ctx.drawImage(sticker, cx + w / 2 - 150, top + h - 250, 220, 220);

    const x = L.stub[0];
    const width = W - x * 2;
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.haze;
    ctx.font = `500 30px ${FONT}`;
    ctx.fillText(t('Lofi kept the secret until now'), x, L.words);
    ctx.fillStyle = COLORS.moonlight;
    ctx.font = `600 58px ${VOICE}`;
    const last = wrapText(ctx, t('{name} was my giver', { name: reveal.giver_first_name }), x, L.words + 70, width, 64, 2);
    const ticket = ticketLine(reveal);
    if (ticket) {
      ctx.fillStyle = COLORS.ember;
      ctx.font = `600 34px ${FONT}`;
      wrapText(ctx, ticket, x, last + 56, width, 40, 1);
    }
    const [sx, sy, sw, sh] = L.stub;
    ticketStub(ctx, { x: sx, y: sy, w: sw, h: sh, url: homeShareUrl(),
      title: t('Start your own gift exchange'), sub: t('Scan to light a campfire with Lofi') });
    return await canvasToBlob(canvas);
  } finally {
    freeCanvas(canvas);
  }
}

export function RevealComposer({ card, reveal }) {
  const photoRef = useRef(null);
  const uploadRef = useRef(0);
  const [photo, setPhoto] = useState(null);     // a small canvas that stays on the phone
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [blobs, setBlobs] = useState({ key: null, story: null, post: null });
  const line = reveal ? resultLine(reveal) : '';
  const generation = useMemo(() => ({}), [photo, card && card.image_url, card && card.persona_name, line]);
  const outputs = blobs.key === generation ? blobs : { story: null, post: null };
  useEffect(() => () => { uploadRef.current += 1; if (photoRef.current) freeCanvas(photoRef.current); }, []);

  useEffect(() => {
    if (!card || !reveal) return undefined;
    let live = true;
    setError('');
    const snapshot = photo ? document.createElement('canvas') : null;

    setBlobs({ key: generation, story: null, post: null });
    (async () => {
      if (snapshot) {
        snapshot.width = photo.width; snapshot.height = photo.height;
        const context = snapshot.getContext('2d');
        if (!context) throw new Error('Canvas is unavailable');
        context.drawImage(photo, 0, 0);
      }
      const story = await composeReveal('story', snapshot, card, reveal);   // one at a time
      if (!live) return;
      setBlobs((b) => ({ ...b, key: generation, story }));
      const post = await composeReveal('post', snapshot, card, reveal);
      if (live) setBlobs((b) => ({ ...b, key: generation, post }));
    })().catch(() => { if (live) setError(t('We couldn’t make the picture. Try again, or skip the photo.')); }).finally(() => { if (snapshot) freeCanvas(snapshot); });
    return () => { live = false; };
  }, [generation]);

  async function onFile(e) {
    const input = e.currentTarget;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    const revision = ++uploadRef.current;
    setError('');
    setBusy(true);
    try {
      if (file.size > 32 * 1024 * 1024) throw new Error('Photo is too large. Choose a photo under 32 MB, or skip it.');
      const canvas = await decodePhoto(file);
      if (revision !== uploadRef.current) { if (canvas) freeCanvas(canvas); return; }
      if (!canvas) throw new Error('This photo type does not work here. Pick a JPEG or PNG, or skip the photo.');
      if (photoRef.current) freeCanvas(photoRef.current);
      photoRef.current = canvas;
      setPhoto(canvas);
    } catch (e) {
      if (revision === uploadRef.current) setError(t(e.message || 'We could not read that photo. Try another, or skip it.'));
    } finally {
      if (revision === uploadRef.current) setBusy(false);
    }
  }

  function skipPhoto() {
    uploadRef.current += 1;
    if (photoRef.current) freeCanvas(photoRef.current);
    photoRef.current = null;
    setPhoto(null);
    setError('');
    setBusy(false);
  }

  if (!card || !reveal) return null;
  return html`
    <section class="composer">
      <h2>${t('Make your reveal picture')}</h2>
      <p class="composer__note">${t('Add a photo with your gift if you like. It stays on your phone and is never uploaded.')}</p>
      <div class="composer__actions">
        <label class="btn btn--primary">
          ${photo ? t('Change photo') : t('Add a photo')}
          <input type="file" accept="image/*" class="sr-only" onChange=${onFile} />
        </label>
        ${photo || error ? html`<button type="button" class="btn btn--ghost" onClick=${skipPhoto}>${t('Skip photo')}</button>` : null}
      </div>
      ${busy ? html`<p class="composer__note" aria-live="polite">${t('Reading your photo…')}</p>` : null}
      ${error ? html`<p class="composer__error" role="alert">${error}</p>` : null}
      <div class="composer__outputs">
        <div class="composer__output">
          <h3>${t('Story (9:16)')}</h3>
          <${ShareButton} blob=${outputs.story} filename="corgift-reveal-story.jpg" kind="reveal" />
        </div>
        <div class="composer__output">
          <h3>${t('Post (3:4)')}</h3>
          <${ShareButton} blob=${outputs.post} filename="corgift-reveal-post.jpg" kind="reveal" />
        </div>
      </div>
    </section>`;
}
```

Replace `static/js/components/ShareButton.js` with:

```js
// The reveal picture's Share button (V2). It shares the picture alone (apps keep only one part
// when they get a picture and text together), or saves it where the phone has no share menu. The
// picture's QR code is its link. The card and the invite use ShareBar.js instead.
import { html, useEffect, useMemo, useState } from '../ui.js';
import { track } from './track.js';
import { MOUSE } from '../lib/pointer.js';
import { t } from '../lib/i18n.js';
import { shareFile } from '../lib/clipboard.js';

function download(href, filename) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function ShareButton({ blob, filename = 'corgift.jpg', kind = 'card' }) {
  const [msg, setMsg] = useState('');
  const [previewState, setPreview] = useState(null);
  const preview = previewState && previewState.blob === blob ? previewState.href : null;

  useEffect(() => {
    if (!blob) { setPreview(null); return undefined; }
    const href = URL.createObjectURL(blob);
    setPreview({ blob, href });
    return () => URL.revokeObjectURL(href);
  }, [blob]);

  const file = useMemo(
    () => (blob ? new File([blob], filename, { type: blob.type || 'image/jpeg' }) : null),
    [blob, filename]);

  // Runs straight from the tap: nothing slow before the share menu opens (iPhones need that).
  async function onShare() {
    setMsg('');
    const result = file ? await shareFile(file) : 'unsupported';
    if (result === 'cancelled') return;      // they closed the share menu
    if (result === 'shared') {
      setMsg(t('Shared!'));
      track(kind === 'reveal' ? 'reveal_picture_shared' : 'card_shared');
      return;
    }
    if (result === 'unsupported' && preview) {
      download(preview, filename);
      setMsg(t('Saved to your downloads.'));
      track(kind === 'reveal' ? 'reveal_picture_saved' : 'card_saved');
      return;
    }
    setMsg(MOUSE ? t('Sharing didn’t work here. Right-click the picture below to save it.')
      : t('Sharing didn’t work here. Press and hold the picture below to save it.'));
  }

  return html`
    <div class="share">
      <button type="button" class="btn btn--primary" disabled=${!blob} onClick=${onShare}>
        ${blob ? t('Save or share') : t('Getting your picture ready…')}</button>
      <p class="share__msg" aria-live="polite">${msg}</p>
      ${preview
        ? html`<figure class="share__preview">
            <img src=${preview} alt=${t('Your picture, ready to save')} />
            <figcaption>${MOUSE ? t('Or right-click the picture to save it.') : t('Or press and hold the picture to save it.')}</figcaption>
          </figure>`
        : null}
    </div>`;
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `for t in d3 d6 share; do node --experimental-vm-modules tests/${t}_behavior.mjs >/dev/null 2>&1 && echo "$t ok" || echo "$t FAIL"; done; .venv/bin/python -m pytest -q`
Expected: `d3 ok`, `d6 ok`, `share ok`, then all pass.

- [ ] **Step 5: Commit**

```bash
git add static/js/lib/clipboard.js static/js/components/tiers.js static/js/components/RevealComposer.js static/js/components/ShareButton.js tests/d6_behavior.mjs
git commit -m "Share a link alone or a picture alone; redraw the reveal picture with a QR code"
```

### Task 8: The share bar

**Files:**
- Create: `static/js/components/ShareBar.js`
- Test: `tests/share_behavior.mjs`

- [ ] **Step 1: Write the failing test.** Replace `tests/share_behavior.mjs` with this version. It adds the share bar on a phone (iPhone Safari, no share menu, blocked copy, inside WeChat) and on a laptop:

```js
// Sharing (K3, C7): the QR code, the share pictures and the share bar, with fake hooks and a fake
// page. No network, no real share menu.
import {assert,fixture,handlers,content} from './frontend_harness.mjs';

const SAFARI='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const WECHAT='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x18002831) NetType/WIFI Language/zh_CN';
const settle=async()=>{for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));};
const names=async f=>Promise.all(f.events.map(async body=>JSON.parse(await body.text()).name));
const copied=[];
const clipboard={writeText:async text=>{copied.push(text);}};

const f=fixture();
f.sandbox.window.isSecureContext=true;
f.sandbox.navigator.clipboard=clipboard;

// --- the QR code: uqr's squares, painted whole-pixel on paper ------------------------------------
const {qrSquares,drawQr}=await f.module('static/js/components/qr.js');
const {encode}=await f.module('static/js/vendor/uqr.js');
const link='https://corgift.test/c/abcdefghjk';
const rows=qrSquares(link);
assert.deepEqual(rows,encode(link,{ecc:'M',border:0}).data);
const rects=[];
f.ctx.fillRect=(...box)=>rects.push(box);
const cell=drawQr(f.ctx,link,10,20,252);
delete f.ctx.fillRect;
assert.equal(cell,Math.floor(252/(rows.length+8)));
assert.deepEqual(rects[0],[10,20,252,252],'the paper comes first');
assert.equal(rects.length-1,rows.flat().filter(Boolean).length,'one square per dark module');
const start=Math.floor((252-cell*(rows.length+8))/2)+cell*4;
assert.ok(rects.slice(1).every(([x,y,w,h])=>w===cell&&h===cell&&x>=10+start&&y>=20+start),'inside the quiet zone');

// --- the card picture: both sizes, the name, Lofi's line and the stub -------------------------------
const card={card_id:'abcdefghjk',type:'academic_weapon',persona_name:'Academic Weapon',
  image_url:'/static/img/personas/academic_weapon.webp',personal_line:'One chapter ahead',mbti:'INTJ',zodiac:'Leo'};
const {renderCardImage}=await f.module('static/js/components/cardImage.js');
f.text.length=0;
assert.equal((await renderCardImage(card,'post')).type,'image/jpeg');
assert.equal((await renderCardImage(card,'story')).type,'image/jpeg');
assert.deepEqual(f.outputs.slice(-2),[[1080,1440],[1080,1920]]);
assert.ok(f.canvases.every(canvas=>canvas.width===0&&canvas.height===0),'every canvas is freed');
assert.ok(f.text.includes('Academic Weapon'));
assert.ok(f.text.some(line=>line.startsWith('“One chapter ahead')));
assert.ok(f.text.includes("What's your Gift Personality?"));
assert.ok(f.text.includes('MY GIFT PERSONALITY'),'the story has its kicker');

// --- the invite picture: only what the public invitation shows ---------------------------------
const {renderInviteImage,budgetWords,inviteFacts}=await f.module('static/js/components/inviteImage.js');
const invite={exchange_id:'mnpqrstuvw',name:'Dorm 7 Secret Santa',organizer_first_name:'Mia',occasion_label:'Christmas',
  gift_day:'2026-12-12',budget:{mode:'lucky',floor:20,ladders:null,classic_amount:null},
  member_first_names:['Mia','SECRETNAME'],member_count:3};
f.text.length=0;
await renderInviteImage(invite,'post');
await renderInviteImage(invite,'story');
assert.deepEqual(f.outputs.slice(-2),[[1080,1440],[1080,1920]]);
assert.ok(f.canvases.every(canvas=>canvas.width===0&&canvas.height===0));
assert.ok(f.text.includes('Mia invites you to'));
assert.ok(f.text.includes('Dorm 7 Secret Santa'));
assert.ok(f.text.includes('From $20'));
assert.ok(f.text.includes('3 friends by the fire'));
assert.ok(f.text.includes('Scan to join the campfire'));
assert.ok(!f.text.some(line=>line.includes('SECRETNAME')),'never anyone but the host');
assert.equal(budgetWords({mode:'classic',classic_amount:30}),'$30 each');
assert.equal(inviteFacts({...invite,member_count:0}).at(-1),'Be the first by the fire');
assert.equal(inviteFacts({...invite,member_count:1}).at(-1),'1 friend by the fire');

// --- the share bar on a phone (iPhone Safari) ----------------------------------------------------
const {ShareBar}=await f.module('static/js/components/ShareBar.js');
const post=new Blob(['post'],{type:'image/jpeg'});
const story=new Blob(['story'],{type:'image/jpeg'});
const url='https://corgift.test/c/abcdefghjk';
const bar=(props={})=>f.render(ShareBar,{kind:'card',url,pictures:{post,story},...props});
const SEND=0,STORY=1,PICTURE=2,COPY=3;
const shared=[];
f.sandbox.navigator.userAgent=SAFARI;
f.sandbox.navigator.canShare=()=>true;
f.sandbox.navigator.share=async data=>{shared.push(data);};

await handlers(bar())[SEND]();
assert.deepEqual(Object.keys(shared.at(-1)),['url'],'Send link shares the link alone');
assert.equal(shared.at(-1).url,url);

await handlers(bar())[PICTURE]();
assert.deepEqual(Object.keys(shared.at(-1)),['files'],'Picture shares the picture alone');
assert.equal(shared.at(-1).files[0].name,'corgift-card.jpg');

await handlers(bar())[STORY]();
assert.equal(copied.at(-1),url,'IG Story copies the link for the Link sticker');
assert.deepEqual(Object.keys(shared.at(-1)),['files']);
assert.equal(shared.at(-1).files[0].name,'corgift-card-story.jpg');
assert.match(content(bar()),/add a Link sticker and paste it/);
assert.deepEqual(await names(f),['card_link_shared','card_shared','card_story_shared']);

f.sandbox.navigator.share=async()=>{const e=new Error('closed');e.name='AbortError';throw e;};
const quiet=f.events.length;
await handlers(bar())[SEND]();
assert.equal(f.events.length,quiet,'closing the share menu says and sends nothing');
assert.equal(content(bar()).includes('Link copied'),false);

// No share menu on this phone: Send link copies, Picture shows full size to press and hold.
delete f.sandbox.navigator.share;
await handlers(bar())[SEND]();
assert.equal(copied.at(-1),url);
assert.match(content(bar()),/Link copied. Paste it in any chat./);
await handlers(bar())[PICTURE]();
assert.match(content(bar()),/Press and hold the picture to save or send it./);

// Copy blocked: the link shows, to copy by hand.
f.sandbox.navigator.clipboard={writeText:async()=>{throw new Error('blocked');}};
await handlers(bar())[COPY]();
assert.match(content(bar()),/Copy is blocked here/);
f.sandbox.navigator.clipboard=clipboard;

// Inside WeChat: never the share menu; the link is copied with WeChat's own way to send a page.
f.sandbox.navigator.userAgent=WECHAT;
f.sandbox.navigator.share=async data=>{shared.push(data);};
const before=shared.length;
await handlers(bar())[SEND]();
assert.equal(shared.length,before);
assert.match(content(bar()),/tap ··· at the top right/);
f.sandbox.navigator.userAgent=SAFARI;

// Still drawing, then a failed drawing with Try again.
assert.match(content(bar({pictures:{post:null,story:null}})),/Getting your pictures ready/);
let retried=0;
const failed=bar({pictures:{post:null,story:null},error:'We couldn’t make the picture.',onRetry:()=>{retried++;}});
handlers(failed)[COPY+1]();
assert.equal(retried,1);

// --- the share bar on a laptop: pictures download --------------------------------------------------
const g=fixture();
g.sandbox.window.isSecureContext=true;
g.sandbox.navigator.clipboard=clipboard;
const {ShareBar:Desk}=await g.module('static/js/components/ShareBar.js',{'../lib/pointer.js':{MOUSE:true}});
const desk=(props={})=>g.render(Desk,{kind:'invite',url,pictures:{post,story},message:'Join us!',...props});
await handlers(desk())[PICTURE]();
assert.equal(g.downloads.length,1);
await handlers(desk())[STORY]();
assert.equal(g.downloads.length,2);
assert.match(content(desk()),/add a Link sticker/);
await handlers(desk())[COPY+1]();
assert.equal(copied.at(-1),'Join us!');
assert.match(content(desk()),/Invite message copied./);
assert.deepEqual(await names(g),['invite_picture_saved']);
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --experimental-vm-modules tests/share_behavior.mjs`
Expected: FAIL with `ENOENT ... static/js/components/ShareBar.js`.

- [ ] **Step 3: Create `static/js/components/ShareBar.js`**

```js
// The share bar under a Gift Personality card or an invite (K3, C7): Send link, IG Story, Picture
// and Copy link, each acting on the first tap. A link goes out alone, as a link (WeChat refuses
// text); a picture goes out alone too and carries its link as a QR code. Sharing starts straight
// from the tap, as iPhones require.
import { html, useEffect, useState } from '../ui.js';
import { t } from '../lib/i18n.js';
import { MOUSE } from '../lib/pointer.js';
import { detectInApp } from '../inapp.js';
import { copyText, readAsDataUrl, shareFile, shareLink } from '../lib/clipboard.js';
import { track } from './track.js';

const icon = (paths) => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const SendIcon = () => icon(html`<path d="M20.5 3.5 10.2 13.8"></path><path d="M20.5 3.5 14 20.5l-3.8-6.7L3.5 10z"></path>`);
const StoryIcon = () => icon(html`<rect x="6.5" y="3" width="11" height="18" rx="3"></rect><circle cx="12" cy="11" r="2.8"></circle><path d="M10 17.5h4"></path>`);
const QrIcon = () => icon(html`<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"></rect><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"></rect><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"></rect><path d="M13.5 13.5h2.5v2.5h-2.5zM17.5 17.5H20V20h-2.5z"></path>`);
const CopyIcon = () => icon(html`<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"></rect><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"></path>`);
const WECHAT = /MicroMessenger/i;

// Draws a share's two pictures one after the other (phones have little memory): 'post' (3:4) for
// Picture, then 'story' (9:16) for IG Story. key changes whenever a picture would; '' draws nothing.
export function usePictures(draw, key) {
  const [state, setState] = useState({ key: '', post: null, story: null, error: '' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setState({ key, post: null, story: null, error: '' });
    if (key) {
      (async () => {
        const post = await draw('post');
        if (!live) return;
        setState((s) => ({ ...s, post }));
        const story = await draw('story');
        if (live) setState((s) => ({ ...s, story }));
      })().catch(() => {
        if (live) setState((s) => ({ ...s, error: t('We couldn’t make the picture.') }));
      });
    }
    return () => { live = false; };
  }, [key, attempt]);
  const mine = state.key === key ? state : { post: null, story: null, error: '' };
  return { post: mine.post, story: mine.story, error: mine.error, retry: () => setAttempt((n) => n + 1) };
}

function saveFile(blob, filename) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

// kind: 'card' or 'invite' (file and event names). url: the link. pictures: { post, story } Blobs,
// null while they draw. error and onRetry: when drawing failed. message: the invite's long text.
// quiet: Send link as a quiet button, where the page's ember button is something else.
export function ShareBar({ kind, url, pictures, error = '', onRetry, message = '', quiet = false }) {
  const [note, setNote] = useState('');
  const [manual, setManual] = useState('');   // text to copy by hand when copying is blocked
  const [shown, setShown] = useState(null);   // { src }: a picture shown full size, to save by hand
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  const inApp = Boolean(detectInApp(ua));     // WeChat's or Instagram's own browser: no share menu
  const name = (size) => `corgift-${kind}${size === 'story' ? '-story' : ''}.jpg`;
  const asFile = (blob, size) => new File([blob], name(size), { type: blob.type || 'image/jpeg' });
  const tip = t('Link copied. In Instagram, add a Link sticker and paste it.');

  function clear() {
    setNote('');
    setManual('');
    setShown(null);
  }

  async function copied(text) {
    const ok = await copyText(text);
    if (!ok) setManual(text);
    return ok;
  }

  async function show(blob) {
    let src;
    try {
      src = await readAsDataUrl(blob);
    } catch {
      src = URL.createObjectURL(blob);
    }
    setShown({ src });
  }

  async function sendLink() {
    clear();
    if (!inApp) {
      const result = await shareLink(url);
      if (result === 'shared') { track(`${kind}_link_shared`); return; }
      if (result === 'cancelled') return;
    }
    if (await copied(url)) {
      track('share_link_copied');
      setNote(WECHAT.test(ua)
        ? t('Link copied. Paste it in a chat, or tap ··· at the top right and send this page to a friend.')
        : t('Link copied. Paste it in any chat.'));
    }
  }

  async function story() {
    clear();
    if (!pictures.story) return;
    const copying = copied(url);              // starts in this tap; the share menu doesn't wait for it
    if (!inApp) {
      const result = await shareFile(asFile(pictures.story, 'story'));
      if (result === 'cancelled') return;
      if (result === 'shared') {
        track(`${kind}_story_shared`);
        if (await copying) setNote(tip);
        return;
      }
    }
    if (MOUSE && !inApp) saveFile(pictures.story, name('story'));
    else await show(pictures.story);
    if (await copying) setNote(tip);
  }

  async function picture() {
    clear();
    if (!pictures.post) return;
    if (!inApp) {
      const result = await shareFile(asFile(pictures.post, 'post'));
      if (result === 'cancelled') return;
      if (result === 'shared') { track(kind === 'card' ? 'card_shared' : `${kind}_picture_shared`); return; }
    }
    if (MOUSE && !inApp) {
      saveFile(pictures.post, name('post'));
      track(kind === 'card' ? 'card_saved' : `${kind}_picture_saved`);
      setNote(t('Saved to your downloads.'));
    } else {
      await show(pictures.post);
    }
  }

  async function copyLink() {
    clear();
    if (await copied(url)) {
      track('share_link_copied');
      setNote(t('Link copied.'));
    }
  }

  async function copyMessage() {
    clear();
    if (await copied(message)) setNote(t('Invite message copied.'));
  }

  const ready = pictures.post && pictures.story;
  const hint = error ? '' : ready ? t('Send link works in WeChat, Messages, WhatsApp and Instagram DMs.')
    : t('Getting your pictures ready…');
  return html`<div class="sharebar">
    <button type="button" class=${quiet ? 'btn btn--ghost sharebar__main' : 'btn btn--primary sharebar__main'}
      onClick=${sendLink}><${SendIcon} />${t('Send link')}</button>
    <div class="sharebar__row">
      <button type="button" class="sharebar__tool" disabled=${!pictures.story} onClick=${story}><${StoryIcon} /><span>${t('IG Story')}</span></button>
      <button type="button" class="sharebar__tool" disabled=${!pictures.post} onClick=${picture}><${QrIcon} /><span>${t('Picture')}</span></button>
      <button type="button" class="sharebar__tool" onClick=${copyLink}><${CopyIcon} /><span>${t('Copy link')}</span></button>
    </div>
    ${hint ? html`<p class="sharebar__hint">${hint}</p>` : null}
    ${error ? html`<p class="sharebar__error" role="alert">${error}
      <button type="button" class="btn-link" onClick=${onRetry}>${t('Try again')}</button></p>` : null}
    ${message ? html`<button type="button" class="btn-link sharebar__more" onClick=${copyMessage}>${t('Copy the full invite message')}</button>` : null}
    <p class="sharebar__note" aria-live="polite">${note}</p>
    ${manual ? html`<div class="sharebar__manual">
      <textarea readonly rows=${manual.includes('\n') ? 5 : 2} value=${manual} onFocus=${(e) => e.target.select()}></textarea>
      <p>${t('Copy is blocked here. Press and hold the text above, then tap Copy.')}</p>
    </div>` : null}
    ${shown ? html`<figure class="sharebar__shown">
      <img src=${shown.src} alt=${t('Your picture, ready to save')} />
      <figcaption>${MOUSE ? t('Right-click the picture to save it.') : t('Press and hold the picture to save or send it.')}</figcaption>
    </figure>` : null}
  </div>`;
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `node --experimental-vm-modules tests/share_behavior.mjs && echo ok`
Expected: `ok`.

- [ ] **Step 5: Commit**

```bash
git add static/js/components/ShareBar.js tests/share_behavior.mjs
git commit -m "Share bar: Send link, IG Story, Picture and Copy link"
```

### Task 9: The card's and the invite's share bars

**Files:**
- Modify: `static/js/components/CardShare.js`, `static/js/components/index.js`, `static/js/components/cardImage.js`
- Create: `static/js/components/InviteShare.js`
- Test: `tests/share_behavior.mjs`

- [ ] **Step 1: Write the failing test.** Replace `tests/share_behavior.mjs` with its final version, which checks that the card's bar draws both pictures, Picture first:

```js
// Sharing (K3, C7): the QR code, the share pictures and the share bar, with fake hooks and a fake
// page. No network, no real share menu.
import {assert,fixture,handlers,content} from './frontend_harness.mjs';

const SAFARI='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const WECHAT='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x18002831) NetType/WIFI Language/zh_CN';
const settle=async()=>{for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));};
const names=async f=>Promise.all(f.events.map(async body=>JSON.parse(await body.text()).name));
const copied=[];
const clipboard={writeText:async text=>{copied.push(text);}};

const f=fixture();
f.sandbox.window.isSecureContext=true;
f.sandbox.navigator.clipboard=clipboard;

// --- the QR code: uqr's squares, painted whole-pixel on paper ------------------------------------
const {qrSquares,drawQr}=await f.module('static/js/components/qr.js');
const {encode}=await f.module('static/js/vendor/uqr.js');
const link='https://corgift.test/c/abcdefghjk';
const rows=qrSquares(link);
assert.deepEqual(rows,encode(link,{ecc:'M',border:0}).data);
const rects=[];
f.ctx.fillRect=(...box)=>rects.push(box);
const cell=drawQr(f.ctx,link,10,20,252);
delete f.ctx.fillRect;
assert.equal(cell,Math.floor(252/(rows.length+8)));
assert.deepEqual(rects[0],[10,20,252,252],'the paper comes first');
assert.equal(rects.length-1,rows.flat().filter(Boolean).length,'one square per dark module');
const start=Math.floor((252-cell*(rows.length+8))/2)+cell*4;
assert.ok(rects.slice(1).every(([x,y,w,h])=>w===cell&&h===cell&&x>=10+start&&y>=20+start),'inside the quiet zone');

// --- the card picture: both sizes, the name, Lofi's line and the stub -------------------------------
const card={card_id:'abcdefghjk',type:'academic_weapon',persona_name:'Academic Weapon',
  image_url:'/static/img/personas/academic_weapon.webp',personal_line:'One chapter ahead',mbti:'INTJ',zodiac:'Leo'};
const {renderCardImage}=await f.module('static/js/components/cardImage.js');
f.text.length=0;
assert.equal((await renderCardImage(card,'post')).type,'image/jpeg');
assert.equal((await renderCardImage(card,'story')).type,'image/jpeg');
assert.deepEqual(f.outputs.slice(-2),[[1080,1440],[1080,1920]]);
assert.ok(f.canvases.every(canvas=>canvas.width===0&&canvas.height===0),'every canvas is freed');
assert.ok(f.text.includes('Academic Weapon'));
assert.ok(f.text.some(line=>line.startsWith('“One chapter ahead')));
assert.ok(f.text.includes("What's your Gift Personality?"));
assert.ok(f.text.includes('MY GIFT PERSONALITY'),'the story has its kicker');

// --- the invite picture: only what the public invitation shows ---------------------------------
const {renderInviteImage,budgetWords,inviteFacts}=await f.module('static/js/components/inviteImage.js');
const invite={exchange_id:'mnpqrstuvw',name:'Dorm 7 Secret Santa',organizer_first_name:'Mia',occasion_label:'Christmas',
  gift_day:'2026-12-12',budget:{mode:'lucky',floor:20,ladders:null,classic_amount:null},
  member_first_names:['Mia','SECRETNAME'],member_count:3};
f.text.length=0;
await renderInviteImage(invite,'post');
await renderInviteImage(invite,'story');
assert.deepEqual(f.outputs.slice(-2),[[1080,1440],[1080,1920]]);
assert.ok(f.canvases.every(canvas=>canvas.width===0&&canvas.height===0));
assert.ok(f.text.includes('Mia invites you to'));
assert.ok(f.text.includes('Dorm 7 Secret Santa'));
assert.ok(f.text.includes('From $20'));
assert.ok(f.text.includes('3 friends by the fire'));
assert.ok(f.text.includes('Scan to join the campfire'));
assert.ok(!f.text.some(line=>line.includes('SECRETNAME')),'never anyone but the host');
assert.equal(budgetWords({mode:'classic',classic_amount:30}),'$30 each');
assert.equal(inviteFacts({...invite,member_count:0}).at(-1),'Be the first by the fire');
assert.equal(inviteFacts({...invite,member_count:1}).at(-1),'1 friend by the fire');

// --- the share bar on a phone (iPhone Safari) ----------------------------------------------------
const {ShareBar}=await f.module('static/js/components/ShareBar.js');
const post=new Blob(['post'],{type:'image/jpeg'});
const story=new Blob(['story'],{type:'image/jpeg'});
const url='https://corgift.test/c/abcdefghjk';
const bar=(props={})=>f.render(ShareBar,{kind:'card',url,pictures:{post,story},...props});
const SEND=0,STORY=1,PICTURE=2,COPY=3;
const shared=[];
f.sandbox.navigator.userAgent=SAFARI;
f.sandbox.navigator.canShare=()=>true;
f.sandbox.navigator.share=async data=>{shared.push(data);};

await handlers(bar())[SEND]();
assert.deepEqual(Object.keys(shared.at(-1)),['url'],'Send link shares the link alone');
assert.equal(shared.at(-1).url,url);

await handlers(bar())[PICTURE]();
assert.deepEqual(Object.keys(shared.at(-1)),['files'],'Picture shares the picture alone');
assert.equal(shared.at(-1).files[0].name,'corgift-card.jpg');

await handlers(bar())[STORY]();
assert.equal(copied.at(-1),url,'IG Story copies the link for the Link sticker');
assert.deepEqual(Object.keys(shared.at(-1)),['files']);
assert.equal(shared.at(-1).files[0].name,'corgift-card-story.jpg');
assert.match(content(bar()),/add a Link sticker and paste it/);
assert.deepEqual(await names(f),['card_link_shared','card_shared','card_story_shared']);

f.sandbox.navigator.share=async()=>{const e=new Error('closed');e.name='AbortError';throw e;};
const quiet=f.events.length;
await handlers(bar())[SEND]();
assert.equal(f.events.length,quiet,'closing the share menu says and sends nothing');
assert.equal(content(bar()).includes('Link copied'),false);

// No share menu on this phone: Send link copies, Picture shows full size to press and hold.
delete f.sandbox.navigator.share;
await handlers(bar())[SEND]();
assert.equal(copied.at(-1),url);
assert.match(content(bar()),/Link copied. Paste it in any chat./);
await handlers(bar())[PICTURE]();
assert.match(content(bar()),/Press and hold the picture to save or send it./);

// Copy blocked: the link shows, to copy by hand.
f.sandbox.navigator.clipboard={writeText:async()=>{throw new Error('blocked');}};
await handlers(bar())[COPY]();
assert.match(content(bar()),/Copy is blocked here/);
f.sandbox.navigator.clipboard=clipboard;

// Inside WeChat: never the share menu; the link is copied with WeChat's own way to send a page.
f.sandbox.navigator.userAgent=WECHAT;
f.sandbox.navigator.share=async data=>{shared.push(data);};
const before=shared.length;
await handlers(bar())[SEND]();
assert.equal(shared.length,before);
assert.match(content(bar()),/tap ··· at the top right/);
f.sandbox.navigator.userAgent=SAFARI;

// Still drawing, then a failed drawing with Try again.
assert.match(content(bar({pictures:{post:null,story:null}})),/Getting your pictures ready/);
let retried=0;
const failed=bar({pictures:{post:null,story:null},error:'We couldn’t make the picture.',onRetry:()=>{retried++;}});
handlers(failed)[COPY+1]();
assert.equal(retried,1);

// --- the share bar on a laptop: pictures download --------------------------------------------------
const g=fixture();
g.sandbox.window.isSecureContext=true;
g.sandbox.navigator.clipboard=clipboard;
const {ShareBar:Desk}=await g.module('static/js/components/ShareBar.js',{'../lib/pointer.js':{MOUSE:true}});
const desk=(props={})=>g.render(Desk,{kind:'invite',url,pictures:{post,story},message:'Join us!',...props});
await handlers(desk())[PICTURE]();
assert.equal(g.downloads.length,1);
await handlers(desk())[STORY]();
assert.equal(g.downloads.length,2);
assert.match(content(desk()),/add a Link sticker/);
await handlers(desk())[COPY+1]();
assert.equal(copied.at(-1),'Join us!');
assert.match(content(desk()),/Invite message copied./);
assert.deepEqual(await names(g),['invite_picture_saved']);

// --- the card's share bar draws both pictures, one after the other ---------------------------------
const h=fixture();
const {CardShare}=await h.module('static/js/components/CardShare.js');
h.render(CardShare,{card});h.flush();await settle();
const drawn=h.render(CardShare,{card});
const pictures=drawn.values.find(value=>value&&typeof value==='object'&&'post' in value&&'story' in value);
assert.ok(pictures.post instanceof Blob&&pictures.story instanceof Blob);
assert.deepEqual(h.outputs,[[1080,1440],[1080,1920]],'Picture first, then the story');
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --experimental-vm-modules tests/share_behavior.mjs`
Expected: FAIL with `TypeError: Cannot read properties of undefined (reading 'post')`. The old `CardShare` has no `pictures`.

- [ ] **Step 3: Write the code.** Replace `static/js/components/CardShare.js` with:

```js
// The Gift Personality card's share bar (K3, K4): the card's link, and its pictures with the QR
// code. quiet: where the page's ember button is something else (the shared card page).
import { html } from '../ui.js';
import { renderCardImage } from './cardImage.js';
import { ShareBar, usePictures } from './ShareBar.js';
import { cardShareUrl } from './brand.js';

export function CardShare({ card, quiet = false }) {
  const key = card ? JSON.stringify([card.card_id, card.type, card.image_url, card.persona_name,
    card.personal_line, card.mbti, card.zodiac]) : '';
  const pictures = usePictures((size) => renderCardImage(card, size), key);
  if (!card) return null;
  return html`<${ShareBar} kind="card" url=${cardShareUrl(card)} pictures=${pictures}
    error=${pictures.error} onRetry=${pictures.retry} quiet=${quiet} />`;
}
```

Create `static/js/components/InviteShare.js`:

```js
// The invite's share bar (C7): the invite link, the invite pictures with their QR code, and the
// long invite text for anyone who wants it. invite: the public invitation (PreviewOut, or the
// ExchangeOut that contains it); null while it loads, and the pictures wait for it.
import { html } from '../ui.js';
import { renderInviteImage } from './inviteImage.js';
import { ShareBar, usePictures } from './ShareBar.js';
import { inviteShareUrl } from './brand.js';

export function InviteShare({ exchangeId, invite = null, message = '' }) {
  const key = invite ? JSON.stringify([invite.exchange_id, invite.name, invite.organizer_first_name,
    invite.occasion_label, invite.gift_day, invite.budget, invite.member_count]) : '';
  const pictures = usePictures((size) => renderInviteImage(invite, size), key);
  return html`<${ShareBar} kind="invite" url=${inviteShareUrl(exchangeId)} pictures=${pictures}
    error=${pictures.error} onRetry=${pictures.retry} message=${message} />`;
}
```

Export both share bars from the barrel:

```bash
git apply <<'PATCH'
--- a/static/js/components/index.js
+++ b/static/js/components/index.js
@@ -8,6 +8,8 @@
 export { ScratchTicket } from './ScratchTicket.js';
 export { CardShare } from './CardShare.js';
 export { ShareButton } from './ShareButton.js';
+export { ShareBar } from './ShareBar.js';
+export { InviteShare } from './InviteShare.js';
 export { RevealComposer } from './RevealComposer.js';
 export { CampfireScene, SceneEmote, Sparks, weatherFor } from './CampfireScene.js';
 export { TIERS } from './tiers.js';
PATCH
```

Remove the old hook from `cardImage.js`, since nothing uses it now:

```bash
git apply <<'PATCH'
--- a/static/js/components/cardImage.js
+++ b/static/js/components/cardImage.js
@@ -1,6 +1,5 @@
 // The Gift Personality card as a picture (K3): the paper card on the night sky, and a ticket stub
 // whose QR code opens the card's page. 'post' is 3:4 (Picture), 'story' is 9:16 (IG Story).
-import { useEffect, useState } from '../ui.js';
 import { personaName, t, zodiacName } from '../lib/i18n.js';
 import {
   COLORS, FONT, VOICE, canvasToBlob, coverDraw, fontsReady, freeCanvas, loadImage, roundRect, wrapText,
@@ -124,29 +123,3 @@
     freeCanvas(canvas);
   }
 }
-
-// The old CardShare still uses this hook; Task 9 removes it with the old CardShare.
-// Prepare before a share tap, with an explicit failure state and retry action.
-export function useCardImage(card) {
-  const [state, setState] = useState({ blob: null, error: '' });
-  const [attempt, setAttempt] = useState(0);
-  const key = card ? JSON.stringify([card.card_id, card.type, card.image_url,
-    card.persona_name, card.personal_line, card.mbti, card.zodiac]) : '';
-  useEffect(() => {
-    let live = true;
-    setState({ blob: null, error: '', key });
-    if (card) {
-      renderCardImage(card).then((blob) => {
-        if (live) setState({ blob, error: '', key });
-      }).catch(() => {
-        if (live) setState({ blob: null, error: t('We couldn’t prepare your picture. Try again, or copy the link.'), key });
-      });
-    }
-    return () => { live = false; };
-  }, [key, attempt]);
-  return { ...state, blob: state.key === key ? state.blob : null, retry: () => setAttempt((n) => n + 1) };
-}
-
-export function useCardBlob(card) {
-  return useCardImage(card).blob;
-}
PATCH
```

- [ ] **Step 4: Run them to see them pass**

Run: `for t in d2 d3 d6 share; do node --experimental-vm-modules tests/${t}_behavior.mjs >/dev/null 2>&1 && echo "$t ok" || echo "$t FAIL"; done`
Expected: four `ok` lines.

- [ ] **Step 5: Commit**

```bash
git add static/js/components/CardShare.js static/js/components/InviteShare.js static/js/components/index.js static/js/components/cardImage.js tests/share_behavior.mjs
git commit -m "Card and invite share bars"
```

### Task 10: The pages

The screen after lighting a campfire and the Invite panel by the fire now use the invite's share bar. The shared card page gets a quiet Send link, because "Start your own exchange" is that page's ember button. The old text share goes.

**Files:**
- Modify: `static/js/pages/invite.js`, `static/js/pages/roster.js`, `static/js/pages/cardpage.js`, `static/js/lib/clipboard.js`, `static/js/components/brand.js`
- Test: `tests/test_frontend.py`

- [ ] **Step 1: Write the failing test.** The share menu only ever gets a link alone or a picture alone:

```bash
git apply <<'PATCH'
--- a/tests/test_frontend.py
+++ b/tests/test_frontend.py
@@ -102,6 +102,18 @@
 def test_pages_stay_small():
     for f in sorted((JS / "pages").glob("*.js")):
         assert len(f.read_text().splitlines()) <= 200, f"{f.name}: split it into smaller files"
+
+
+def test_shares_send_a_link_or_a_picture_never_text():
+    """WeChat refuses shared text, and apps keep only one part of a picture sent with text, so
+    the share menu only ever gets a link alone or a picture alone (lib/clipboard.js)."""
+    calls = []
+    for f in js_files():
+        if "vendor" in f.parts:
+            continue
+        for m in re.finditer(r"navigator\.share\(([^)]*)\)", f.read_text()):
+            calls.append((f.relative_to(JS).as_posix(), " ".join(m.group(1).split())))
+    assert sorted(calls) == [("lib/clipboard.js", "{ files: [file] }"), ("lib/clipboard.js", "{ url }")]
 
 
 # --- in-app browsers (A3) -----------------------------------------------------------------
PATCH
```

- [ ] **Step 2: Run it to see it fail**

Run: `.venv/bin/python -m pytest tests/test_frontend.py -q -k never_text`
Expected: FAIL. The calls include `('lib/clipboard.js', '{ text }')`.

- [ ] **Step 3: Write the code.** Replace `static/js/pages/invite.js` with this. It fetches the public invitation for the pictures and shows `ErrorBox` with Try again if that fails. "Next" becomes a quiet button, because Send link is now this screen's ember button:

```js
// After lighting a campfire: the invite's share bar (C7). Send link for the group chat, the invite
// pictures with their QR code, and the long invite text for anyone who wants it.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { navigate } from '../router.js';
import { t } from '../lib/i18n.js';
import { InviteShare } from '../components/index.js';
import { ErrorBox } from './shared.js';
import { DeskHead, NightHead, Says } from './campfire.js';

// The invite text comes from the server in the page's language (with ?lang=zh on a Chinese link).
// No language switch here: switching reloads the page, and this screen can't come back.
export function InviteScreen({ created, takesPart }) {
  const [invite, setInvite] = useState(null);   // the public invitation, for the pictures
  const [error, setError] = useState(null);
  const load = () => {
    setError(null);
    api.get(`/api/exchanges/${created.exchange_id}/preview`).then(setInvite, setError);
  };
  useEffect(load, [created.exchange_id]);
  const go = () => navigate(`/x/${created.exchange_id}`);
  return html`<section class="night-page night-page--glow lit-page">
    <${DeskHead} lang=${false} />
    <div class="stars"></div>
    <${NightHead} title=${t('Your campfire is lit!')} />
    <${Says} named=${true}>${t("Yay, the fire's going! Send the link to your group chat, or post the picture. Its QR code opens the campfire.")}</${Says}>
    <div class="setup-box">
      <${InviteShare} exchangeId=${created.exchange_id} invite=${invite} message=${created.invite_text} />
      <${ErrorBox} error=${error} onRetry=${load} />
    </div>
    <button type="button" class="btn btn--ghost" onClick=${go}>
      ${takesPart ? t('Next: join in yourself') : t('Go to your campfire')}
    </button>
  </section>`;
}
```

The Invite panel by the fire:

```bash
git apply <<'PATCH'
--- a/static/js/pages/roster.js
+++ b/static/js/pages/roster.js
@@ -6,14 +6,13 @@
 import { eggState, listOf } from '../lib/campfire.js';
 import { isFinished } from '../lib/steps.js';
 import { inviteText } from '../lib/text.js';
-import { canShare, shareText } from '../lib/clipboard.js';
 import { personaName, t } from '../lib/i18n.js';
-import { CardShare, PersonaCard, PersonaMini } from '../components/index.js';
+import { CardShare, InviteShare, PersonaCard, PersonaMini } from '../components/index.js';
 import { personaFor, useMeta } from './hooks.js';
-import { CopyBox, ErrorBox } from './shared.js';
+import { ErrorBox } from './shared.js';
 import { Tools } from './campfire.js';
 import { EditExchange, RevealNamesNow } from './edit.js';
-import { BudgetIcon, CardIcon, ChevronIcon, EditIcon, InviteIcon, ReplayIcon, ShareIcon, WhoIcon } from './icons.js';
+import { BudgetIcon, CardIcon, ChevronIcon, EditIcon, InviteIcon, ReplayIcon, WhoIcon } from './icons.js';
 
 const EGGS = '/static/img/campfire/';
 const STATUS = { ready: 'Ready', partial: 'Almost done chatting', hairline: 'Chatting with Lofi', intact: 'Not started yet' };
@@ -61,12 +60,11 @@
   </div>`;
 }
 
+// The invite's share bar: the link, the invite pictures, and the long invite text.
 function InviteMore({ ex }) {
   const text = inviteText(ex, `${window.location.origin}/x/${ex.exchange_id}`);
   return html`<div class="tool-panel">
-    <p class="hint">${t('Paste this in the group chat. It reminds people to open the link in Safari or Chrome.')}</p>
-    <${CopyBox} text=${text} label="Copy invite" multiline=${true} />
-    ${canShare() && html`<button type="button" class="btn" onClick=${() => shareText(text)}><${ShareIcon} />${t('Share…')}</button>`}
+    <${InviteShare} exchangeId=${ex.exchange_id} invite=${ex} message=${text} />
   </div>`;
 }
PATCH
```

The shared card page:

```bash
git apply <<'PATCH'
--- a/static/js/pages/cardpage.js
+++ b/static/js/pages/cardpage.js
@@ -27,7 +27,7 @@
   if (!card) return html`<${Loading} />`;
   return html`<div class="card-page card-page--shared">
     <${PersonaCard} card=${card} persona=${personaFor(meta, card.type)} />
-    <${CardShare} card=${card} />
+    <${CardShare} card=${card} quiet=${true} />
     <section class="voice voice--own" aria-label=${t('Lofi says')}>
       <div class="speaker"><span class="portrait" aria-hidden="true"><img src="/static/img/campfire/scene-smile.jpg" alt="" /></span>
         <span class="speaker__name">Lofi</span></div>
PATCH
```

Remove `shareText`, which nothing uses now:

```bash
git apply <<'PATCH'
--- a/static/js/lib/clipboard.js
+++ b/static/js/lib/clipboard.js
@@ -31,17 +31,6 @@
 
 export function canShare() {
   return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
-}
-
-// The old invite screens still share text this way; Task 10 removes it with them.
-export async function shareText(text) {
-  if (!canShare()) return 'unsupported';
-  try {
-    await navigator.share({ text });
-    return 'shared';
-  } catch (e) {
-    return e && e.name === 'AbortError' ? 'cancelled' : 'failed';
-  }
 }
 
 // The share menu with only a link. Chat apps show the page's preview card for it.
PATCH
```

Remove `SITE_NAME` and `siteHost`, which nothing prints now:

```bash
git apply <<'PATCH'
--- a/static/js/components/brand.js
+++ b/static/js/components/brand.js
@@ -4,12 +4,6 @@
 // DEFAULT (team can override): empty. Once the team has a short address people can type (for
 // example 'corgift.app'), set it here and every share picture prints it under its QR code.
 export const SHARE_HOST = '';
-
-// The old pictures still print these; Task 10 removes them once nothing does.
-export const SITE_NAME = 'Corgift';
-export function siteHost() {
-  return SHARE_HOST || location.host;
-}
 
 // Shared from Chinese, a link carries ?lang=zh, so the friends who open it start in Chinese.
 export function cardShareUrl(card) {
PATCH
```

- [ ] **Step 4: Run the tests**

Run: `.venv/bin/python -m pytest -q && wc -l static/js/pages/invite.js static/js/pages/roster.js && grep -rn "shareText\|siteHost\|SITE_NAME\|useCardImage" static/js || echo "nothing left"`
Expected: all pass; both pages under 200 lines; `nothing left`.

- [ ] **Step 5: Commit**

```bash
git add static/js/pages/invite.js static/js/pages/roster.js static/js/pages/cardpage.js static/js/lib/clipboard.js static/js/components/brand.js tests/test_frontend.py
git commit -m "Invite screens and the shared card page use the share bar; no more text shares"
```

### Task 11: Share bar styles

**Files:**
- Modify: `static/css/components.css`

- [ ] **Step 1: Add the styles**

```bash
git apply <<'PATCH'
--- a/static/css/components.css
+++ b/static/css/components.css
@@ -160,3 +160,27 @@
   .holo *, .holo, .ticket-wrap, .ticket__fall, .bigticket * { animation: none !important; transition: none !important; }
   .ticket-wrap.is-torn .ticket__fall { display: none; }
 }
+
+/* the share bar (ShareBar.js): Send link, then IG Story, Picture and Copy link, then notes */
+.sharebar { display: grid; gap: 10px; }
+.sharebar__row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
+.sharebar__tool { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
+  min-height: 66px; padding: 8px 6px; border: 0; border-radius: 18px; background: rgba(255, 255, 255, .06);
+  box-shadow: inset 0 0 0 1px var(--hairline-2); color: var(--moonlight); font: 600 13px/1.2 var(--ui);
+  text-align: center; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: transform .12s ease; }
+.sharebar__tool svg { width: 22px; height: 22px; flex: none; }
+.sharebar__tool:disabled { opacity: .45; cursor: progress; }
+.sharebar__tool:active:not(:disabled) { transform: scale(.96); }
+.sharebar__hint, .sharebar__note { margin: 0; font: 500 13px/1.45 var(--ui); color: var(--haze); text-align: center; }
+.sharebar__note { color: var(--moonlight); }
+.sharebar__note:empty { display: none; }
+.sharebar__error { margin: 0; font: 550 13px/1.4 var(--ui); color: var(--ribbon-soft); text-align: center; }
+.sharebar__more { justify-self: center; color: var(--haze); }
+.sharebar__manual textarea { width: 100%; padding: 12px; border: 0; border-radius: 14px; background: rgba(255, 255, 255, .08);
+  box-shadow: inset 0 0 0 1px var(--hairline-2); color: var(--moonlight); font: 500 14px/1.4 var(--ui); resize: none; }
+.sharebar__manual p { margin: 6px 0 0; font: 500 12.5px/1.4 var(--ui); color: var(--haze); }
+.sharebar__shown { margin: 4px 0 0; text-align: center; }
+.sharebar__shown img { display: block; width: 100%; max-width: 300px; height: auto; margin: 0 auto; border-radius: 18px;
+  box-shadow: 0 24px 50px -20px rgba(0, 0, 0, .8); -webkit-touch-callout: default; }
+.sharebar__shown figcaption { margin-top: 8px; font: 500 12.5px/1.4 var(--ui); color: var(--haze); }
+@media (hover: hover) and (pointer: fine) { .sharebar__tool:hover:not(:disabled) { background: rgba(255, 255, 255, .1); } }
PATCH
```

- [ ] **Step 2: Check the tokens it uses exist**

Run: `grep -nE "^\s*--(hairline-2|haze|moonlight|ribbon-soft|ui):" static/css/theme.css`
Expected: five lines.

- [ ] **Step 3: Commit**

```bash
git add static/css/components.css
git commit -m "Share bar styles"
```

### Task 12: The Chinese lines

**Files:**
- Modify: `static/js/i18n/zh-quiz.js`, `static/js/i18n/zh-home.js`, `static/js/i18n/zh-friend.js`

- [ ] **Step 1: Add the lines**

```bash
git apply <<'PATCH'
--- a/static/js/i18n/zh-quiz.js
+++ b/static/js/i18n/zh-quiz.js
@@ -157,4 +157,20 @@
   'Your picture, ready to save': '你的图片，可以保存啦',
   'Or right-click the picture to save it.': '也可以右键点击图片保存。',
   'Or press and hold the picture to save it.': '也可以长按图片保存。',
+  // the share bar and the share pictures (ShareBar.js, cardImage.js)
+  'Send link': '发链接',
+  'IG Story': 'IG 快拍',
+  'Picture': '图片',
+  'Send link works in WeChat, Messages, WhatsApp and Instagram DMs.': '发链接，微信、iMessage、WhatsApp 和 IG 私信都能直接发。',
+  'Getting your pictures ready…': '图片准备中…',
+  'We couldn’t make the picture.': '图片没做出来。',
+  'Link copied. Paste it in any chat.': '链接已复制，粘贴到聊天里就行。',
+  'Link copied. Paste it in a chat, or tap ··· at the top right and send this page to a friend.':
+    '链接已复制，粘贴到聊天里就行。也可以点右上角 ···，把这个页面发给朋友。',
+  'Link copied. In Instagram, add a Link sticker and paste it.': '链接已复制。在 IG 里加一个「链接」贴纸，粘贴进去就行。',
+  'Right-click the picture to save it.': '右键点击图片就能保存。',
+  'Press and hold the picture to save or send it.': '长按图片就能保存或发送。',
+  'GIFT PERSONALITY': '送礼人格',
+  "What's your Gift Personality?": '你是哪种送礼人格？',
+  'Scan and chat with Lofi to find out': '扫码和 Lofi 聊几句就知道',
 };
PATCH
```

```bash
git apply <<'PATCH'
--- a/static/js/i18n/zh-home.js
+++ b/static/js/i18n/zh-home.js
@@ -87,4 +87,19 @@
   'Just the link:': '只要链接的话：',
   'Next: join in yourself': '下一步：你也加入吧',
   'Go to your campfire': '去你的篝火',
+  // the invite's share bar and picture (invite.js, InviteShare.js, inviteImage.js)
+  "Yay, the fire's going! Send the link to your group chat, or post the picture. Its QR code opens the campfire.":
+    '耶，火生起来啦！把链接发到群里，或者发张图片，扫图上的二维码就能来篝火边。',
+  'Copy the full invite message': '复制完整的邀请文字',
+  'Invite message copied.': '邀请文字已复制。',
+  '{host} invites you to': '{host}邀请你加入',
+  'A friend': '朋友',
+  'Gift day {day}': '送礼日 {day}',
+  'From ${floor}': '预算 ${floor} 起',
+  '${amount} each': '每人 ${amount}',
+  'Be the first by the fire': '第一个位置留给你',
+  '{n} friend by the fire': '篝火边已有 {n} 位朋友',
+  '{n} friends by the fire': '篝火边已有 {n} 位朋友',
+  'Scan to join the campfire': '扫码加入篝火',
+  'Lofi runs the gift swap': '礼物交换，Lofi 来张罗',
 };
PATCH
```

```bash
git apply <<'PATCH'
--- a/static/js/i18n/zh-friend.js
+++ b/static/js/i18n/zh-friend.js
@@ -165,4 +165,8 @@
   'This photo type does not work here. Pick a JPEG or PNG, or skip the photo.': '这种格式的照片用不了。换一张 JPEG 或 PNG，或者不加照片。',
   'This browser could not read the photo': '这个浏览器读不了这张照片。',
   'We could not read that photo. Try another, or skip it.': '这张照片读不出来。换一张，或者不加照片。',
+  // the reveal picture (RevealComposer.js)
+  '{name} was my giver': '送我礼物的是{name}',
+  'Start your own gift exchange': '你也来办一场礼物交换',
+  'Scan to light a campfire with Lofi': '扫码，和 Lofi 一起点燃篝火',
 };
PATCH
```

- [ ] **Step 2: Check every line the new code shows has its Chinese**

```bash
node --input-type=module <<'EOF'
import zh from './static/js/i18n/zh.js';
const keys = ['Send link', 'IG Story', 'Picture', 'Copy link', 'Link copied.', 'Try again',
  'Send link works in WeChat, Messages, WhatsApp and Instagram DMs.', 'Getting your pictures ready…',
  'We couldn’t make the picture.', 'Link copied. Paste it in any chat.',
  'Link copied. Paste it in a chat, or tap ··· at the top right and send this page to a friend.',
  'Link copied. In Instagram, add a Link sticker and paste it.', 'Right-click the picture to save it.',
  'Press and hold the picture to save or send it.', 'Saved to your downloads.', 'Your picture, ready to save',
  'Copy is blocked here. Press and hold the text above, then tap Copy.', 'GIFT PERSONALITY', 'MY GIFT PERSONALITY',
  "What's your Gift Personality?", 'Scan and chat with Lofi to find out',
  "Yay, the fire's going! Send the link to your group chat, or post the picture. Its QR code opens the campfire.",
  'Copy the full invite message', 'Invite message copied.', '{host} invites you to', 'A friend', 'Gift day {day}',
  'From ${floor}', '${amount} each', 'Be the first by the fire', '{n} friend by the fire', '{n} friends by the fire',
  'Scan to join the campfire', 'Lofi runs the gift swap', 'Lofi kept the secret until now', '{name} was my giver',
  'Start your own gift exchange', 'Scan to light a campfire with Lofi'];
const missing = keys.filter((key) => typeof zh[key] !== 'string');
console.log(missing.length ? `MISSING: ${missing.join(' | ')}` : `all ${keys.length} lines have Chinese`);
EOF
```

Expected: `all 38 lines have Chinese`.

- [ ] **Step 3: Commit**

```bash
git add static/js/i18n/zh-quiz.js static/js/i18n/zh-home.js static/js/i18n/zh-friend.js
git commit -m "Chinese lines for the share bar and the share pictures"
```

### Task 13: The new event names

The server logs only the event names it knows (`src/routes/events.py`).

**Files:**
- Modify: `src/routes/events.py`
- Test: `tests/test_events.py`

- [ ] **Step 1: Write the failing test**

```bash
git apply <<'PATCH'
--- a/tests/test_events.py
+++ b/tests/test_events.py
@@ -49,3 +49,10 @@
     assert response.status_code == 204
     assert logged(capsys) == [{"severity": "INFO", "message": "event signed_in",
                                "event": "signed_in", "exchange_id": None}]
+
+
+def test_the_share_bar_events_are_allowed():
+    for name in ("card_link_shared", "card_story_shared", "invite_link_shared", "invite_story_shared",
+                 "invite_picture_shared", "invite_picture_saved", "share_link_copied"):
+        assert name in events.EVENTS
+        assert len(name) <= 40
PATCH
```

- [ ] **Step 2: Run it to see it fail**

Run: `.venv/bin/python -m pytest tests/test_events.py -q`
Expected: FAIL on `card_link_shared`.

- [ ] **Step 3: Add the names**

```bash
git apply <<'PATCH'
--- a/src/routes/events.py
+++ b/src/routes/events.py
@@ -15,6 +15,9 @@
     "quiz_finished", "card_saved", "card_shared", "draw", "ticket_scratched", "round_requested",
     "question_asked", "buy_link_clicked", "reveal_opened", "reveal_picture_saved",
     "reveal_picture_shared",
+    # the share bar (static/js/components/ShareBar.js)
+    "card_link_shared", "card_story_shared", "invite_link_shared", "invite_story_shared",
+    "invite_picture_shared", "invite_picture_saved", "share_link_copied",
 })
 ID_RE = re.compile(r"^[abcdefghjkmnpqrstuvwxyz23456789]{10}$")
PATCH
```

- [ ] **Step 4: Run it to see it pass**

Run: `.venv/bin/python -m pytest tests/test_events.py -q`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/routes/events.py tests/test_events.py
git commit -m "Log the share bar's events"
```

### Task 14: The code map and the spec's status

**Files:**
- Modify: `AGENTS.md`, `docs/superpowers/specs/2026-11-15-share-links-design.md`

- [ ] **Step 1: Update the code map row for sharing**

```bash
git apply <<'PATCH'
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -124,7 +124,7 @@
 | `src/routes/agent.py`, `tests/test_agent_routes.py` | Lofi's signed-in quiz, card reuse, gift-round, question, and favorites endpoints and route tests | B |
 | `src/routes/cards.py` | Public card data, the card share page, and the link previews (Open Graph and X tags, English or Chinese with `?lang=zh`) for `/`, invites and cards | D |
 | `scripts/make_link_previews.py`, `static/img/og/`, `static/img/icons/` | Link-preview pictures (1200×630, English and Chinese) and app icons, drawn with Playwright | D |
-| `static/js/components/cardImage.js`, `canvasKit.js`, `brand.js`, `CardShare.js`, `ShareButton.js` | D3 browser-only image rendering and sharing; integrated through the shared component barrel | D |
+| `static/js/components/ShareBar.js`, `CardShare.js`, `InviteShare.js`, `ShareButton.js`, `cardImage.js`, `inviteImage.js`, `shareArt.js`, `qr.js`, `canvasKit.js`, `brand.js`, `static/js/vendor/` (uqr 0.1.3, MIT), `tests/share_behavior.mjs` | Sharing: the share bar for cards and invites (Send link, IG Story, Picture, Copy link; the share menu only ever gets a link alone or a picture alone), the reveal's Share button, and the share pictures drawn in the browser, each with a QR code to its link | D |
 | `static/index.html`, `static/css/layout.css` | Mobile app shell, first-paint notice and page layout | C |
 | `static/js/ui.js`, `static/js/router.js`, `static/js/app.js` | Shared Preact import, routing and lazy page loading | C |
 | `static/js/auth.js`, `static/js/inapp.js`, `static/js/api.js` | Google sign-in, in-app browser guard and authenticated requests/streams | C |
PATCH
```

- [ ] **Step 2: Mark the spec as built**

```bash
git apply <<'PATCH'
--- a/docs/superpowers/specs/2026-11-15-share-links-design.md
+++ b/docs/superpowers/specs/2026-11-15-share-links-design.md
@@ -2,7 +2,7 @@
 
 | | |
 |---|---|
-| Status | Approved by Edoardo, Nov 15, 2026 · not built yet |
+| Status | Approved by Edoardo, Nov 15, 2026 · built on `edoardo/share-links`, in review |
 | Owner | Edoardo, in one PR off `main` (branch `edoardo/share-links`) |
 | Touches | D's share components, picture drawing and event list; C's invite screen, card pages, reveal picture page and `lib/clipboard.js`; A's `roster.js` and the Chinese words. The PR description gives Wayne (D) and C a heads-up, as #87 did |
PATCH
```

- [ ] **Step 3: Commit**

```bash
git add AGENTS.md docs/superpowers/specs/2026-11-15-share-links-design.md
git commit -m "Code map and spec status for sharing"
```

### Task 15: Check everything, by tests and by eye

Nothing here changes the repo unless you find a problem. If you do, fix it in the right task's file, rerun the checks, and commit.

- [ ] **Step 1: The full check**

Run: `scripts/check.sh`
Expected: ends with `All checks passed.`

- [ ] **Step 2: Start the local stand-in.** It is the real app with a memory store, fake sign-in, a fake shop and no model calls (it spends nothing). It lives outside the repo in `~/Desktop/AISUM Hackathon/redesign-shots/harness/`. Start the `standin-en-laptop` entry with your preview tool; it is in `~/Desktop/AISUM Hackathon/.claude/launch.json` (port 8824). Other sessions share that file, so add, never replace. If you have no preview tool, run `.venv/bin/python -I "../redesign-shots/harness/devserver.py" 8824` in the background. Check it: `curl -s http://localhost:8824/__dev/ids` prints a JSON list of campfire ids and a card id.

- [ ] **Step 3: Save the two check scripts** next to the harness (outside the repo).

`~/Desktop/AISUM Hackathon/redesign-shots/harness/share-pics.mjs` downloads every share picture:

```js
// Downloads every share picture from the local stand-in, for a look and a QR check.
// node share-pics.mjs <port> <outDir> [lang: en|zh]
import { chromium } from '/Users/edoardomongardi/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';
import { mkdirSync } from 'node:fs';

const [port = '8831', out = '.', lang = 'en'] = process.argv.slice(2);
const BASE = `http://localhost:${port}`;
const ids = await (await fetch(`${BASE}/__dev/ids`)).json();
const RAE = 'rae|Rae Kim|rae@example.com';
const CODE = process.env.CORGIFT_CODE || '/Users/edoardomongardi/Desktop/AISUM Hackathon/code';
const ZH = lang === 'zh' ? (await import(`${CODE}/static/js/i18n/zh.js`)).default : {};
const say = (s) => (typeof ZH[s] === 'string' ? ZH[s] : s.split('|')[0]);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
async function open(user, path, flags = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  await context.addInitScript(([u, f, l]) => {
    // No share menu here, so Picture and IG Story download their files.
    try { delete Navigator.prototype.share; delete Navigator.prototype.canShare; } catch { /* fine */ }
    if (u) localStorage.setItem('dev-user', u);
    localStorage.setItem('corgift:lang', l);
    for (const [k, v] of Object.entries(f)) localStorage.setItem(k, v);
  }, [user, flags, lang]);
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await page.goto(`${BASE}${path}`);
  return page;
}
async function grab(page, scope, label, name) {
  const tool = page.locator(`${scope} .sharebar__tool`, { hasText: say(label) }).first();
  await tool.waitFor({ timeout: 20000 });
  await page.waitForFunction((el) => !el.disabled, await tool.elementHandle(), { timeout: 20000 });
  const [download] = await Promise.all([page.waitForEvent('download'), tool.click()]);
  await download.saveAs(`${out}/${name}-${lang}.jpg`);
  console.log('saved', `${name}-${lang}.jpg`);
}

let page = await open(null, `/c/${ids.card}`);
await grab(page, '', 'Picture', 'card-post');
await grab(page, '', 'IG Story', 'card-story');

page = await open(RAE, `/x/${ids.waiting}`);
await page.waitForTimeout(1500);
await page.getByRole('button', { name: say('Invite') }).first().click();
await grab(page, '.tool-panel', 'Picture', 'invite-post');
await grab(page, '.tool-panel', 'IG Story', 'invite-story');

const flags = { [`corgift:hatched:${ids.giftday}:rae`]: '1', [`corgift:scratched:${ids.giftday}:rae`]: '1',
  [`corgift:named:${ids.giftday}:rae`]: '1' };
page = await open(RAE, `/x/${ids.giftday}`, flags);
await page.waitForTimeout(3200);
await page.locator('.mf-gdrow').first().click();   // the gift-day row by the fire
await page.waitForTimeout(1200);
const reveal = page.getByText(say('I got my gift, reveal!')).first();
if (await reveal.count()) {                         // not revealed yet on this stand-in run
  await reveal.click();
  await page.waitForTimeout(3000);
}
for (const [size, label] of [['story', 'Story'], ['post', 'Post']]) {
  await page.getByRole('radio', { name: say(label) }).click();
  const button = page.locator('.composer__output:visible .share > .btn').first();
  await page.waitForFunction((el) => !el.disabled, await button.elementHandle(), { timeout: 20000 });
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  await download.saveAs(`${out}/reveal-${size}-${lang}.jpg`);
  console.log('saved', `reveal-${size}-${lang}.jpg`);
}
await browser.close();
```

`~/Desktop/AISUM Hackathon/redesign-shots/harness/decode-qr.py` reads every QR code back:

```python
"""Reads the QR code in every downloaded share picture and checks it opens the right link,
at full size and squeezed to 540 px wide (as a chat app might send it).

    <venv>/bin/python -I decode-qr.py <picturesDir> <port>
"""
import json
import pathlib
import sys
import urllib.request

import zxingcpp
from PIL import Image

pictures, port = pathlib.Path(sys.argv[1]), sys.argv[2]
base = f"http://localhost:{port}"
ids = json.load(urllib.request.urlopen(f"{base}/__dev/ids"))
links = {"card": f"{base}/c/{ids['card']}", "invite": f"{base}/x/{ids['waiting']}", "reveal": f"{base}/"}
bad = 0
for path in sorted(pictures.glob("*.jpg")):
    kind, lang = path.stem.split("-")[0], path.stem.rsplit("-", 1)[1]
    want = links[kind] + ("?lang=zh" if lang == "zh" else "")
    image = Image.open(path).convert("RGB")
    small = image.resize((540, round(540 * image.height / image.width)))
    for label, picture in (("full", image), ("540px", small)):
        got = [r.text for r in zxingcpp.read_barcodes(picture)]
        ok = got == [want]
        bad += not ok
        print("ok " if ok else "BAD", path.name, label, got)
sys.exit(1 if bad else 0)
```

- [ ] **Step 4: Download the 12 pictures.** Use a folder in your scratchpad (call it `$OUT`):

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/redesign-shots/harness"
node share-pics.mjs 8824 "$OUT" en && node share-pics.mjs 8824 "$OUT" zh && ls "$OUT" | wc -l
```

Expected: twelve `saved ...` lines and then `12`. A `PAGE ERROR` line is a bug: fix it.

- [ ] **Step 5: Read every QR code back.** Make a throwaway venv in your scratchpad (`$SCRATCH`), never in the repo:

```bash
uv venv "$SCRATCH/qr-venv" --python 3.11
uv pip install --python "$SCRATCH/qr-venv/bin/python" zxing-cpp==3.1.1 pillow==13.0.0
"$SCRATCH/qr-venv/bin/python" -I decode-qr.py "$OUT" 8824
```

Expected: 24 lines starting with `ok`, and exit code 0.

- [ ] **Step 6: Look at all 12 pictures.** Open each one and check:
  - nothing overlaps or runs off the paper;
  - each 9:16 picture keeps its top 250 px and bottom 270 px free of words;
  - Chinese text uses a Chinese font and is never slanted;
  - the invite shows the host's first name and no guest's name;
  - every QR code sits on the stub, with a white border around it.

- [ ] **Step 7: Look at the share bar at phone size (375×812), in English and in Chinese.**
  - `http://localhost:8824/c/<card id>`: a quiet Send link, then IG Story, Picture and Copy link. Tap Picture: the picture opens full size with "Press and hold the picture to save or send it." (this browser has no share menu).
  - `http://localhost:8824/__dev`: pick Rae, open the `waiting` campfire, tap Invite. You see the share bar, with "Copy the full invite message" under it.
  - `/new` as Rae: light a campfire. The screen after it shows the share bar, its pictures get ready, and "Next" is the quiet button. The stand-in lets each person light 5 campfires a day; if Rae hits the limit, pick another person.
  - Laptop width (1280): the same pages; Picture downloads the picture.

  `http://localhost:8824/static/share-dev.html` and `/static/reveal-dev.html` show the card's bar and the reveal composer without signing in.

- [ ] **Step 8: Stop the stand-in.**

### Task 16: Put the branch on app-preview, then Edoardo tries it on his phone

`app-preview` is a separate Cloud Run service for testing. It shares the live Firestore and the LLM budget, so keep your own clicking there light.

- [ ] **Step 1: Deploy the committed branch**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code"
git status --porcelain            # must print nothing: only committed work goes up
scripts/check.sh
tmp=$(mktemp -d)
.venv/bin/python scripts/deploy_env.py .env "$tmp/env.yaml"
.venv/bin/python - "$tmp/env.yaml" <<'EOF'
import json, sys
path = sys.argv[1]
settings = json.load(open(path))
settings["APP_URL"] = "https://app-preview-506494140320.us-central1.run.app"   # its links stay on the preview
json.dump(settings, open(path, "w"), indent=2)
EOF
~/google-cloud-sdk/bin/gcloud run deploy app-preview --source . --region us-central1 --project aisum-hackathon-mike \
  --allow-unauthenticated --env-vars-file "$tmp/env.yaml" --quiet \
  --min-instances 0 --max-instances 2 --concurrency 40 --cpu-boost
rm -rf "$tmp"
curl -fsS -o /dev/null -w "%{http_code}\n" https://app-preview-506494140320.us-central1.run.app/health
```

Expected: the deploy finishes, then `200`. The env file holds keys: it lives only in the temp folder and is deleted. `.gcloudignore` keeps `.env` out of the upload.

- [ ] **Step 2: Send Edoardo this checklist, then wait for his results.** Nobody else can run WeChat and Instagram here.

```text
The sharing fix is on app-preview: https://app-preview-506494140320.us-central1.run.app
On your iPhone, in Safari:

1. Open a campfire, tap Invite, tap Send link, pick WeChat. Is the 不支持的分享类型 error gone? What does the message look like in the chat?
2. In that WeChat chat, tap the link. Does it open, or does WeChat show a warning or a "copy this link" page?
3. Tap Picture, send it to a WeChat chat, then long-press it there and pick 识别图中二维码. Does it open the invite? Then try it in Moments.
4. Tap IG Story, pick Instagram, post it as a Story, and add a Link sticker (the link is already copied). From another account, does tapping the sticker open the invite?
5. Tap Send link: is Instagram in the share menu? If it isn't, tap Copy link and paste it into an Instagram DM. Does a preview card show?
6. Switch to 中文 and repeat 1 and 4.
7. Your card ("My card" by the fire): try Send link, IG Story and Picture.
Tell me what you see for each one, with screenshots if you can.
```

- [ ] **Step 3: Fix what he finds.** For example, if Instagram never shows up for links, change the hint line. Commit, rerun Task 15, redeploy app-preview, and ask him again. If nothing needs fixing, go on to Task 17.

### Task 17: Push and open the PR, then stop

- [ ] **Step 1: Push**

```bash
git fetch origin && git rebase origin/main && scripts/check.sh
git push -u origin edoardo/share-links
```

- [ ] **Step 2: Open the PR.** Fill in the two result lines from Tasks 15 and 16. Names stay without `@`; Edoardo decides whom to tag.

```bash
gh pr create --base main --head edoardo/share-links --title "Sharing that works in WeChat and Instagram" --body-file - <<'EOF'
Sharing now works in WeChat and Instagram, and every share brings friends back to Corgift.

What changes for people:
- The Gift Personality card and the invite get a share bar: Send link, IG Story, Picture, Copy link.
- Send link shares only the link, so WeChat takes it (it refused the old text share) and chat apps show our preview card.
- IG Story copies the link, then shares a 9:16 picture; people paste the link into Instagram's Link sticker.
- Every share picture (card, invite, gift-day reveal) is redrawn in the Moon & Ember look with a QR code to its link. In WeChat, friends long-press the picture and pick 识别图中二维码.
- The invite gets its own picture. It shows only what the public invite shows: the host's first name, never a guest's.

Heads-up for the team:
- D (Wayne): ShareBar.js, CardShare.js, InviteShare.js, ShareButton.js, cardImage.js, inviteImage.js, shareArt.js, qr.js, RevealComposer.js, brand.js, canvasKit.js; seven new event names in events.py; tests/frontend_harness.mjs now loads each module once (it fixes a link race).
- C: invite.js, cardpage.js and lib/clipboard.js (shareText is gone; shareLink and shareFile replace it).
- New: static/js/vendor/uqr.js, uqr 0.1.3 (MIT), unchanged, with its licence.

Checked:
- scripts/check.sh is green.
- Local stand-in: 12 pictures (card, invite, reveal; 3:4 and 9:16; English and Chinese); all 24 QR reads open the right links.
- On Edoardo's iPhone through app-preview: <his results>.
Not checked: <anything not tried>.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
```

If your session asks for a different attribution line, use that one in place of the last line.

- [ ] **Step 3: Stop.** Send Edoardo the PR link and a short summary. Don't merge, and don't deploy to `app`.
