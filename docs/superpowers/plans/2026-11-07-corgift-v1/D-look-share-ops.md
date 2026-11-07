# Workstream D: Look, share and ops

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Corgift look like one warm, collectible corgi world (theme, 16 card images, cards, tickets, scratch-off, product cards), make cards easy to save and share (share image, share sheet, public card page with link previews), and keep the live app up (Firestore rules check, deploys, health). In P1: the reveal picture, emails, the hourly tick, the Dec 3 wrap-up mail, funnel events and spend warnings.

**Owns:**
- `static/css/theme.css`, `static/css/components.css`, `static/js/components/*.js`, `static/img/**`, `static/dev.html`
- `src/routes/cards.py`, `src/routes/internal.py`, `src/routes/events.py` (P1), `src/notify/__init__.py`, `src/notify/email.py`, `src/notify/tick.py`, `src/notify/spend.py`
- `scripts/deploy.sh`, `.github/workflows/tick.yml`
- `tests/test_cards.py`, `tests/test_images.py`, `tests/test_frontend_safety.py`, `tests/test_components_index.py`, `tests/test_email.py`, `tests/test_tick.py`, `tests/test_internal.py`, `tests/test_spend.py`, `tests/test_events.py`

**Depends on:**
- **S0** (A1, A2 merged): `src/errors.py`, `src/models.py`, `src/schemas.py`, `src/catalog.py`, `src/store/*`, `tests/conftest.py`, `create_app()` in `src/main.py` with the `CorgiftError` handler, `app.state.store` and `app.state.clock`, and `src/config.py` with `APP_URL`, `TICK_SECRET`, `GMAIL_USER`, `GMAIL_APP_PASSWORD` (optional, empty string when unset).
- **C's first task:** `static/js/ui.js` (section 6.4 of the overview). D2 imports from it.
- **A's `src/views.py`** (A4): D4 imports `shared_card_out` from it, the one home for card responses.
- **A's `src/domain/reveals.py` (A12) and `src/domain/dates.py` (A3):** D8 (P1) sends exactly what `due_name_reveals`, `due_gift_day_reveals` and `due_wrap_up` return, with their outbox keys, and takes `WRAP_UP_AT` from `dates.py` (see Contract additions).
- **S1 (19:30):** C mounts D's components in real pages; D checks them on the vertical slice.
- **S2 (20:30):** D runs the first real deploy (Task D5).
- **S3 (00:00):** P0 freeze; D runs the phone script with the team.

**Contract additions** (each one is small; A reviews the ones that touch A's files):
1. **`src/routes/cards.py` exports `invite_page(request, exchange_id) -> HTMLResponse`**, so A's `/x/{id}` page route gets chat-app link previews (exchange name and occasion only) and a `noindex` header with one line; A adds that one-line swap as a step after D4 merges. Why: the invite link is the join loop, and a generic preview hurts it (edge case mobile-web 11). Cards are built only by A's `src/views.py` (`card_out`, `shared_card_out`, with a fallback for an unknown persona type); D4 imports `shared_card_out` from there and has no builder of its own.
2. **Components, one import, and optional props:** every component is re-exported from `static/js/components/index.js`, and C imports only from there (D2a ships a stub version within ~30 minutes of S0). `PersonaCard({card, persona})` only displays the card; `CardShare({card})` makes the card picture and does save and share, and C renders it under `PersonaCard`. `ProductCard({product, saved, onSave})` calls `onSave(!saved)` with a boolean; no `onSave` means no save button. Optional, additive props: `LadderPicker` takes `floor` (to print "$20–$50"); `ScratchTicket` takes `revealed` (true when the ticket came back from the server after a reload); `ShareButton` takes `filename` and `kind` (`"card"` or `"reveal"`, for M1).
3. **P1, `Store.release_outbox(key: str) -> None`** (A's `base.py`, `memory.py`, `firestore.py`; the code is in A's Task A13, and D8 only calls it). Why: a claimed email whose send failed must be retried by the next tick instead of being lost.
4. **P1, `POST /api/events`, public** (M1). Why: "link opened" happens before sign-in, and `sendBeacon` can't send the sign-in token. It stores nothing and spends nothing; it writes one log line. A adds it to `PUBLIC_API_ROUTES` in `tests/test_smoke.py`, and the overview's privacy rule 7 lists it with the other public endpoints.
5. **P1, the reveal emails come from A's `src/domain/reveals.py` (Task A12):** `due_name_reveals`, `due_gift_day_reveals` and `due_wrap_up` decide what is due and give each email its outbox key (`name:…`, `gift:…`, `sealed:…`); `WRAP_UP_AT` comes from `src/domain/dates.py` (A3). D's tick only writes and sends those emails, and never re-implements a date rule.
6. **P1, extra keys in `config/runtime`:** `mail_day`, `mail_count`, `last_tick_at`. `set_runtime` already merges, so the Store interface does not change.

**Routers in `src/main.py`** (A owns the file and reviews): A2 already includes `cards.router` from its stub `src/routes/cards.py`, which D4 replaces, so P0 needs no new line. In P1, A's Task A15 registers stub `src/routes/internal.py` and `src/routes/events.py` (and makes `/api/events` public), so D8 and D10 only replace those two files.

**The JavaScript syntax check:** A2 owns the change that makes `scripts/check.sh` check every file under `static/js/**` (D reviews it). D's own `node --check` test in `tests/test_frontend_safety.py` stays as an extra.

---

### Task D0: Firestore rules and school-account check (P0, ~15 min)

**Files:** none (a manual check; results go to the team chat).

The live starter app is still deployed. Anonymous reads of Firestore were already refused (HTTP 403). This checks the case that matters more: a person **signed in** on our own site, using the public Firebase config and the Firebase SDK token, reading or writing our database directly.

- [ ] **Step 1: Get a sign-in token on the live app.** Open the live URL (`https://app-506494140320.us-central1.run.app`, or the URL `scripts/deploy.sh` printed) in desktop Chrome. Sign in with your own Google account. Open DevTools → Console.
- [ ] **Step 2: Try to read with that token.** Paste and run:

```js
const t = await window.__auth.token();
for (const path of ['config', 'exchanges', 'cards']) {
  const r = await fetch(
    `https://firestore.googleapis.com/v1/projects/aisum-hackathon-mike/databases/(default)/documents/${path}`,
    { headers: { Authorization: `Bearer ${t}` } });
  console.log(path, r.status, (await r.text()).slice(0, 200));
}
```

Expected: every line shows `403` (`PERMISSION_DENIED`) or `401`. Both are good: our server reads Firestore with its service account, which ignores rules, so the app keeps working.

- [ ] **Step 3: If any line shows `200`,** the rules let any signed-in user read (and probably write) every vote, ticket and assignment. Post in #tech-help, word for word:

> Hi! Team JWM here. Our Firestore in `aisum-hackathon-mike` answers 200 to REST reads with a normal user's Firebase ID token. Our app only reads and writes Firestore from Cloud Run with the service account. Could you set the security rules to deny all client access (`allow read, write: if false;` for every document)? Thank you!

Then tell A in the team chat. Until AISUM confirms, nobody puts real users' data in: test only with team accounts.

- [ ] **Step 4: Test a school account.** In an incognito window on your phone (iPhone Safari if you have one), open the live URL and sign in with an `@nyu.edu` Google account (and `@berkeley.edu` if anyone has one). Write down exactly what happened: signed in / "Access blocked" page / popup closed with no message / error code shown on the page.
- [ ] **Step 5: Report** in the team chat to C, for example: "nyu.edu: signed in fine" or "nyu.edu: Google shows 'Access blocked: admin_policy_enforced'. Please show 'School account not working? Use your personal Gmail' under every sign-in button and after a popup closes without a sign-in." Also write the result into the S2 checklist in Task D5, step 7.

---

### Task D2a: Stub barrel for C (P0, ~20 min, done within ~30 min of S0, before D1)

C imports every component from one file, `static/js/components/index.js` (overview 6.4). This task puts that file on `main` right away, with plain stand-ins that take the agreed props, so C is never blocked. D2 and D3 then swap each stub for the real component without changing any import in C's pages.

**Files:**
- Create: `static/js/components/stubs.js`, `static/js/components/index.js`
- Test: `tests/test_components_index.py`

If C's `static/js/ui.js` isn't on `main` yet, create it locally as shown at the top of Task D2 and **don't commit it** (C commits it).

- [ ] **Step 1: Branch.** `git switch main && git pull && git switch -c <your-name>/component-stubs`

- [ ] **Step 2: Write the failing test** `tests/test_components_index.py`:

```python
"""C imports every component from static/js/components/index.js, so it must export them all."""
import re
from pathlib import Path

COMPONENTS_DIR = Path(__file__).resolve().parents[1] / "static" / "js" / "components"
INDEX = COMPONENTS_DIR / "index.js"
COMPONENTS = {"PersonaImage", "PersonaCard", "PersonaFaceCard", "ProductCard", "LadderPicker",
              "TicketPile", "ScratchTicket", "CardShare", "ShareButton"}


def test_index_exports_every_component():
    text = INDEX.read_text(encoding="utf-8")
    exported = {name.strip() for block in re.findall(r"export\s*\{([^}]*)\}", text)
                for name in block.split(",") if name.strip()}
    missing = COMPONENTS - exported
    assert not missing, f"static/js/components/index.js doesn't export {sorted(missing)}"


def test_index_points_only_at_files_that_exist():
    text = INDEX.read_text(encoding="utf-8")
    missing = [f for f in re.findall(r"from\s+'\./([^']+)'", text)
               if not (COMPONENTS_DIR / f).exists()]
    assert not missing, f"static/js/components/index.js imports missing files {missing}"
```

- [ ] **Step 3: Run it to see it fail.** `.venv/bin/python -m pytest tests/test_components_index.py -q`. Expected: 2 failed with `FileNotFoundError` (no `index.js` yet).

- [ ] **Step 4: Write `static/js/components/stubs.js`.** Plain markup, the agreed props, no styling.

```js
// Plain stand-ins with the agreed props (overview 6.4), so C can build pages before the real
// components land. Tasks D2 and D3 replace them; D3 deletes this file.
import { html, useState } from '../ui.js';

export function PersonaImage({ src, name, className = '' }) {
  return src
    ? html`<img class=${className} src=${src} alt=${name} width="300" height="400" />`
    : html`<div class=${className}>${name}</div>`;
}

export function PersonaCard({ card, persona }) {
  if (!card) return null;
  return html`
    <article>
      <${PersonaImage} src=${card.image_url} name=${card.persona_name} />
      <h2>${card.persona_name}</h2>
      ${persona && persona.vibe ? html`<p>${persona.vibe}</p>` : null}
      <p>${[card.mbti, card.zodiac].filter(Boolean).join(' · ')}</p>
      <p>${card.personal_line}</p>
    </article>`;
}

export function PersonaFaceCard({ persona }) {
  if (!persona) return null;
  return html`
    <article>
      <${PersonaImage} src=${persona.image_url} name=${persona.persona_name} />
      <h2>${persona.persona_name}</h2>
    </article>`;
}

export function ProductCard({ product, saved = false, onSave }) {
  if (!product) return null;
  const buy = /^https?:\/\//.test(product.click_url || '') ? product.click_url : null;  // web links only
  return html`
    <article>
      <h3>${product.name}</h3>
      <p>$${product.price}</p>
      ${buy ? html`<a href=${buy} target="_blank" rel="noopener">Buy</a>` : null}
      ${onSave
        ? html`<button type="button" onClick=${() => onSave(!saved)}>${saved ? 'Saved' : 'Save'}</button>`
        : null}
    </article>`;
}

export function LadderPicker({ ladders, value, onChange, floor }) {
  if (!ladders) return null;
  const vote = { chill: false, spicy: false, wild: false, ...(value || {}) };
  return html`
    <ul>${['chill', 'spicy', 'wild'].map((k) => html`
      <li key=${k}><label>
        <input type="checkbox" checked=${vote[k]} disabled=${!onChange}
          onChange=${() => onChange && onChange({ ...vote, [k]: !vote[k] })} />
        ${k}: up to $${ladders[k]}${floor ? ` (from $${floor})` : ''}
      </label></li>`)}
    </ul>`;
}

export function TicketPile({ tickets, busy, onPick }) {
  return html`
    <div>${(tickets || []).map((t) => html`
      <button type="button" key=${t.index} disabled=${busy || t.taken}
        onClick=${() => onPick(t.index)}>${t.taken ? 'Taken' : `Ticket ${t.index + 1}`}</button>`)}
    </div>`;
}

export function ScratchTicket({ tier, amount, onRevealed, revealed = false }) {
  const [shown, setShown] = useState(revealed);
  function reveal() {
    setShown(true);
    if (onRevealed) onRevealed();
  }
  return shown
    ? html`<p aria-live="polite">${tier ? `${tier} · ` : ''}$${amount}</p>`
    : html`<button type="button" onClick=${reveal}>Tap to reveal</button>`;
}

export function ShareButton({ blob, url, text, filename = 'corgift.jpg', kind = 'card' }) {
  async function onShare() {
    try {
      if (navigator.share) await navigator.share({ text, url });
      else if (url) await navigator.clipboard.writeText(url);
    } catch {
      // a closed share sheet is a quiet cancel
    }
  }
  // The stub shares the link only; the real button (Task D3) also shares `blob` as `filename`
  // and records `kind` (Task D10).
  return html`<button type="button" onClick=${onShare}>${blob ? 'Save or share' : 'Share link'}</button>`;
}

export function CardShare({ card }) {
  if (!card) return null;
  return html`<${ShareButton} blob=${null} url=${`${location.origin}/c/${card.card_id}`}
    text=${`I'm ${card.persona_name} 🐾 What's your Gift Personality?`} />`;
}
```

- [ ] **Step 5: Write `static/js/components/index.js`.**

```js
// Every visual component in one place: C imports them only from here (overview 6.4).
// Stubs for now (Task D2a); Tasks D2 and D3 swap in the real files.
export {
  PersonaImage, PersonaCard, PersonaFaceCard, ProductCard, LadderPicker, TicketPile, ScratchTicket,
  CardShare, ShareButton,
} from './stubs.js';
```

- [ ] **Step 6: Run the tests.** `.venv/bin/python -m pytest tests/test_components_index.py -q`. Expected: `2 passed`. Then `scripts/check.sh` (its JavaScript step, from A2, parses both new files). Expected: `All checks passed.`

- [ ] **Step 7: Commit, then ask a human to merge it straight away.**

```bash
git add static/js/components/stubs.js static/js/components/index.js tests/test_components_index.py
git commit -m "Add the component barrel with plain stubs so pages can import components now"
git push -u origin HEAD
```

- [ ] **Step 8: Tell C** in the team chat: "`static/js/components/index.js` is on `main`. Import every component from `/static/js/components/index.js` (never from the single files). For now they are plain stubs with the agreed props: `PersonaCard({card, persona})` only shows the card; `<${CardShare} card=${card} />` goes under it for save and share; `ProductCard` calls `onSave(!saved)` with a boolean. The real ones replace them in D2 and D3 with the same names and props."

---

### Task D1: Theme and the 16 card images (P0, ~90 min; the art can run in parallel with D2)

**Files:**
- Create: `static/css/theme.css`
- Create: `static/img/personas/<key>.webp` and `<key>.jpg` for all 16 keys, `static/img/lofi-happy.webp`, `static/img/lofi-happy.jpg`, `static/img/lofi-sticker.webp`
- Test: `tests/test_images.py`

- [ ] **Step 1: Branch.** `git switch main && git pull && git switch -c <your-name>/theme-and-art`
- [ ] **Step 2: Write `static/css/theme.css`.** Every color, font and size the app uses lives here. `components.css` (D) and `layout.css` (C) use only these properties.

```css
/* Corgift theme: warm corgi colors, one place for every color, font and size.
   Light only. "only light" also stops Chrome's automatic dark theme. */
:root {
  color-scheme: only light;

  /* colors */
  --bg: #FFF8EE;            /* cream */
  --surface: #FFFFFF;
  --surface-2: #FCEFDD;     /* light biscuit */
  --ink: #3B2A20;           /* cocoa, main text */
  --ink-soft: #6B5646;
  --ink-faint: #7A6555;     /* still 5:1 on --bg */
  --corgi: #E8893A;         /* Lofi's coat */
  --corgi-soft: #F9D9B8;
  --accent: #B4541A;        /* buttons; white text on it passes 4.5:1 */
  --accent-ink: #FFFFFF;
  --teal: #2F7F75;          /* Lofi's bandana */
  --pink: #F4B6A6;
  --line: #EBDCC8;
  --ok: #2F7F75;
  --err: #B3261E;
  --err-bg: #FDECEA;
  --overlay: rgba(59, 42, 32, .55);

  /* ticket tiers */
  --tier-golden-bg: #F6D77A;  --tier-golden-ink: #5A3D00;
  --tier-silver-bg: #DCE3EA;  --tier-silver-ink: #2E3A46;
  --tier-bronze-bg: #E7B58A;  --tier-bronze-ink: #4A2A10;
  --tier-puppy-bg: #F8D3C5;   --tier-puppy-ink: #5A2E22;
  --tier-classic-bg: #F9D9B8; --tier-classic-ink: #3B2A20;

  /* scratch foil (ScratchTicket reads these) */
  --foil-1: #C9C2B8;
  --foil-2: #F1ECE4;
  --foil-ink: #6F655A;

  /* fonts: Fredoka for headings (Google Fonts, see index.html), system font for text */
  --font-display: "Fredoka", ui-rounded, "SF Pro Rounded", system-ui, sans-serif;
  --font-body: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;

  /* sizes */
  --text-sm: 14px;
  --text-md: 16px;
  --text-lg: 20px;
  --text-xl: 28px;
  --text-2xl: 36px;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
  --radius-sm: 10px;
  --radius: 16px;
  --radius-lg: 24px;
  --radius-pill: 999px;
  --tap: 48px;              /* smallest touch target */
  --maxw: 520px;            /* page column on phones and desktop */
  --shadow: 0 2px 10px rgba(59, 42, 32, .10);
  --shadow-lift: 0 8px 24px rgba(59, 42, 32, .16);
}

*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }

html, body {
  margin: 0;
  background: var(--bg);
  color: var(--ink);
}

body {
  font: 400 var(--text-md)/1.5 var(--font-body);
  -webkit-text-size-adjust: 100%;
  overflow-x: hidden;
}

h1, h2, h3 {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 600;
  line-height: 1.2;
}

a { color: var(--accent); }

:focus-visible { outline: 3px solid var(--teal); outline-offset: 2px; }

.sr-only {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
}
```

- [ ] **Step 3: Ask C to add these lines to the `<head>` of `static/index.html`** (C owns it; paste this into the team chat):

```html
<meta name="color-scheme" content="only light">
<meta name="theme-color" content="#FFF8EE">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&display=swap">
<link rel="stylesheet" href="/static/css/theme.css">
<link rel="stylesheet" href="/static/css/components.css">
```

`display=swap` shows text at once in the system font, so the first screen never waits for the font (A5).

- [ ] **Step 4: Write the failing image test** `tests/test_images.py`:

```python
"""The card images: one per Gift Personality type, small enough for a fast first load (A5)."""
from pathlib import Path

from src.catalog import PERSONAS

IMG = Path(__file__).resolve().parents[1] / "static" / "img"
MAX_BYTES = 200 * 1024


def _is_webp(path: Path) -> bool:
    head = path.read_bytes()[:12]
    return head[:4] == b"RIFF" and head[8:12] == b"WEBP"


def _is_jpeg(path: Path) -> bool:
    return path.read_bytes()[:3] == b"\xff\xd8\xff"


def test_every_persona_has_a_small_webp_and_a_jpeg_for_link_previews():
    missing, too_big, wrong_format = [], [], []
    for persona in PERSONAS:
        for ext, check in ((".webp", _is_webp), (".jpg", _is_jpeg)):
            path = IMG / "personas" / f"{persona.key}{ext}"
            if not path.exists():
                missing.append(path.name)
            elif path.stat().st_size > MAX_BYTES:
                too_big.append(path.name)
            elif not check(path):
                wrong_format.append(path.name)
    assert not missing, f"Missing card images: {missing}"
    assert not too_big, f"Over 200 KB: {too_big}"
    assert not wrong_format, f"Not the format their name says: {wrong_format}"


def test_lofi_images_exist_and_are_small():
    for name in ("lofi-happy.webp", "lofi-happy.jpg", "lofi-sticker.webp"):
        path = IMG / name
        assert path.exists(), f"Missing {name}"
        assert path.stat().st_size <= MAX_BYTES, f"{name} is over 200 KB"
```

- [ ] **Step 5: Run it to see it fail.** `.venv/bin/python -m pytest tests/test_images.py -q`. Expected: 2 failed, `Missing card images: ['golden_retriever.webp', ...]` and `Missing lofi-happy.webp`.

- [ ] **Step 6: Check the image tool's terms before making anything (K1).** We use Nano Banana (Gemini's image model) from a teammate's **own** Google account, in the Gemini app or Google AI Studio. Never through AISUM's gateway: that budget pays only for the app's users. Read the current [Generative AI Prohibited Use Policy](https://policies.google.com/terms/generative-ai/use-policy) and the terms of the product you use (Gemini Apps terms, or the Gemini API Additional Terms for AI Studio). Confirm three things: Google doesn't claim ownership of the output, the output may be used in a public app, and nothing we draw is prohibited. Write the links and today's date in the PR description. If any of the three is unclear, **ASK** in the team chat before shipping the images.

- [ ] **Step 7: Make the character sheet first.** One chat, one sheet, then reuse it as the reference image for every scene, so all 16 cards show the same Lofi. Prompt:

> **Character sheet, Lofi the corgi.** A character turnaround sheet on a plain cream background (#FFF8EE): front view, three-quarter view, side view and back view of the same dog, standing, evenly spaced, full body.
> Lofi is a chubby, chill Pembroke Welsh corgi. Warm apricot-orange coat on the back and head (#E8893A), cream-white muzzle, chest, paws and a white stripe between the eyes. Big upright triangle ears with soft pink insides. Half-closed, relaxed, content eyes and a tiny calm smile. Short legs, a fluffy heart-shaped bottom, a short fluffy tail. Always wears a small teal knitted bandana (#2F7F75) around the neck.
> Style: cozy lo-fi illustration, soft gouache texture with light grain, clean warm brown outlines (#3B2A20), soft flat shading, gentle late-afternoon light. Palette: cream, apricot, terracotta (#B4541A), teal, blush pink (#F4B6A6), cocoa.
> No text, letters, numbers, logos, watermarks or frames. No people.

Save the best sheet as `lofi-sheet.png` (keep it outside the repo, in a shared team folder).

- [ ] **Step 8: Make the 16 scenes.** For each one, start a new message, attach `lofi-sheet.png`, set the aspect ratio to **3:4 portrait**, and send the shared frame below followed by that type's scene line.

Shared frame (paste first, every time):

> Using the attached character sheet as the exact reference for Lofi (same face, coat colors, proportions, teal bandana and art style), draw one vertical 3:4 illustration. Lofi is centered; his head and body sit inside the middle 60% of the picture's height, with calm, simple background at the top and bottom (the app crops it). Cozy lo-fi gouache style with light grain, warm palette, soft light. No text, letters, numbers, logos, brand names, watermarks or frames. No people. Scene:

| Key (file name) | Type | Scene line |
|---|---|---|
| `golden_retriever` | Golden Retriever Energy | Lofi bounding happily across a sunny park picnic blanket, tongue out, with a board game box, a frisbee and a plate of cookies around him; bright warm sunshine. |
| `black_cat` | Black Cat Energy | Lofi lounging on a deep plum velvet armchair at dusk, over-ear headphones resting on his neck, a lit candle and a small black-cat plush beside him; moody blue-violet lamp light; one eyebrow raised, secretly smiling. |
| `certified_chill` | Certified Chill | Lofi sunk into a bean bag in an oversized cream hoodie, fuzzy slippers on his paws, a knitted blanket and a mug of cocoa; rainy window behind; eyes almost shut, perfectly content. |
| `treat_yo_self` | Treat Yo' Self | Lofi in a fluffy pink robe at a little vanity, holding a single macaron, with a small scented candle, tiny unlabeled perfume minis and a pearl hair clip on one ear; sparkly, pampered mood. |
| `main_character` | Main Character | Lofi striking a confident pose on a city crosswalk at golden hour, heart-shaped sunglasses, a chic patterned scarf and a small tote bag, fur blowing in the wind, soft lens glow. |
| `snack_goblin` | Snack Goblin | Lofi peeking out of an open pantry surrounded by unbranded chip bags, a popcorn bucket and gummy bears, crumbs on his muzzle, mischievous grin. |
| `let_them_cook` | Let Them Cook | Lofi in a tiny white chef hat and apron at a stove, flipping a pancake in a pan, steam rising, fresh herbs and a wooden spoon nearby; proud little smirk. |
| `iced_coffee_era` | Iced Coffee Era | Lofi at a café counter hugging a giant clear iced coffee with a straw (no logo), a matcha latte beside it; sleepy eyes but buzzing energy. |
| `gym_rat` | Gym Rat | Lofi in a sweatband and a teal tank top lifting a tiny dumbbell on a gym mat, water bottle beside him; focused, determined face. |
| `gorpcore` | Gorpcore | Lofi on a forest trail in a fleece jacket and beanie, tiny hiking boots, a small backpack with a carabiner; pine trees and soft mountains behind. |
| `ball_knowledge` | Ball Knowledge | Lofi in stadium bleachers wearing a plain jersey with the number 1 (no team names or logos), a foam finger on one paw and a basketball under the other, popcorn beside him; cheering. |
| `final_boss` | Final Boss | Lofi in a gaming chair with a headset, a controller in his paws, teal and pink screen glow on his face; calm victory smile. |
| `gadget_goblin` | Gadget Goblin | Lofi unboxing a plain package surrounded by gadgets: a smartwatch on one paw, earbuds, a tiny hovering drone; wide curious eyes. |
| `academic_weapon` | Academic Weapon | Lofi in round glasses and a cozy cardigan at a library desk with stacked books, a planner, highlighters, a desk lamp and a laptop with no logo; focused. |
| `skincare_era` | Skincare Era | Lofi in a pink headband in a bright bathroom with plants, surrounded by unlabeled dropper bottles and jars, cucumber slices nearby; fur glowing and dewy. |
| `smells_expensive` | Smells Expensive | Lofi in a tailored blazer and silk scarf at a marble table with gold accents, spritzing an unlabeled faceted glass perfume bottle; elegant half smile. |

Two more:

| File | Scene line (same shared frame) |
|---|---|
| `lofi-happy` | Lofi sitting and waving one front paw with a big friendly smile, plain cream background, a few floating paw prints. |
| `lofi-sticker` | Square 1:1 instead of 3:4. Lofi's head and shoulders with a big happy grin, holding a small wrapped gift box with a teal ribbon, thick white sticker outline around him, on a flat solid green background (#00B140) so it is easy to remove. |

Name each saved PNG with its key (`golden_retriever.png`, ..., `lofi-happy.png`, `lofi-sticker.png`) in one folder, for example `~/Downloads/corgift-art/`. Look at all 16 side by side before exporting: same Lofi, same style, no stray text. Redo any that drift.

- [ ] **Step 9: Remove the sticker's background.** On a Mac: open `lofi-sticker.png` in Preview → Tools → **Remove Background** → File → Export as PNG (keep transparency) to `lofi-sticker-cut.png`.

- [ ] **Step 10: Export.** On a Mac (`brew install webp` once, for `cwebp`). From the repo root:

```bash
SRC=~/Downloads/corgift-art
OUT=static/img
mkdir -p "$OUT/personas"
tmp=$(mktemp -d)
crop_3x4() {   # $1 = input png, $2 = output png at exactly 900x1200
  w=$(sips -g pixelWidth "$1" | awk '/pixelWidth/{print $2}')
  h=$(sips -g pixelHeight "$1" | awk '/pixelHeight/{print $2}')
  if [ $((w * 4)) -gt $((h * 3)) ]; then sips --resampleHeight 1200 "$1" --out "$2" >/dev/null
  else sips --resampleWidth 900 "$1" --out "$2" >/dev/null; fi
  sips --cropToHeightWidth 1200 900 "$2" >/dev/null
}
for key in golden_retriever black_cat certified_chill treat_yo_self main_character \
           snack_goblin let_them_cook iced_coffee_era gym_rat gorpcore ball_knowledge \
           final_boss gadget_goblin academic_weapon skincare_era smells_expensive; do
  crop_3x4 "$SRC/$key.png" "$tmp/$key.png"
  cwebp -quiet -q 78 "$tmp/$key.png" -o "$OUT/personas/$key.webp"
  sips -s format jpeg -s formatOptions 72 "$tmp/$key.png" --out "$OUT/personas/$key.jpg" >/dev/null
done
crop_3x4 "$SRC/lofi-happy.png" "$tmp/lofi-happy.png"
cwebp -quiet -q 78 "$tmp/lofi-happy.png" -o "$OUT/lofi-happy.webp"
sips -s format jpeg -s formatOptions 72 "$tmp/lofi-happy.png" --out "$OUT/lofi-happy.jpg" >/dev/null
sips --resampleWidth 600 "$SRC/lofi-sticker-cut.png" --out "$tmp/sticker.png" >/dev/null
cwebp -quiet -q 80 -alpha_q 100 "$tmp/sticker.png" -o "$OUT/lofi-sticker.webp"
rm -rf "$tmp"
ls -l "$OUT" "$OUT/personas"
```

The `.webp` files are what the app shows. The `.jpg` copies are only for chat-app link previews (Task D4), because some preview crawlers still skip WebP. If any file is over 200 KB, rerun its line with `-q 70` (WebP) or `formatOptions 60` (JPEG).

- [ ] **Step 11: Run the image tests.** `.venv/bin/python -m pytest tests/test_images.py -q`. Expected: `2 passed`.

  **If time runs short** (PRD risks table: ship 8 now, the rest by Nov 10): commit what exists, and in the same commit add `@pytest.mark.xfail(reason="8 of 16 images until Nov 10")` above `test_every_persona_has_a_small_webp_and_a_jpeg_for_link_previews`. Missing images show the fallback card from Task D2, so nothing breaks. Remove the mark when the last image lands.

- [ ] **Step 12: Commit.** Add these rows to the code map in `AGENTS.md`: `` | `static/css/theme.css` | Colors, fonts and sizes for every screen | D | `` and `` | `static/img/` | The 16 card images, Lofi images (made with Nano Banana) | D | ``.

```bash
git add static/css/theme.css static/img tests/test_images.py AGENTS.md
git commit -m "Add the Corgift theme and the 16 Gift Personality card images"
```

---

### Task D2: Visual components and the dev gallery (P0, ~150 min)

**Files:**
- Create: `static/js/components/brand.js`, `tiers.js`, `PersonaImage.js`, `PersonaCard.js`, `PersonaFaceCard.js`, `ProductCard.js`, `LadderPicker.js`, `TicketPile.js`, `ScratchTicket.js`
- Modify: `static/js/components/index.js` (from D2a: the real files replace the stubs)
- Create: `static/css/components.css`, `static/dev.html`
- Test: `tests/test_frontend_safety.py`, `tests/test_components_index.py` (from D2a)

The JavaScript syntax step in `scripts/check.sh` is A2's change (it covers every file under `static/js/**`); the `node --check` test below is D's extra guard, which also runs inside pytest.

Every component imports Preact only from `static/js/ui.js` (C). If C's `ui.js` isn't on `main` yet, create it locally with exactly this line and **don't commit it** (C commits it):

```js
export { html, render, useState, useEffect, useRef, useMemo, useCallback } from 'https://unpkg.com/htm@3.1.1/preact/standalone.module.js';
```

- [ ] **Step 1: Branch.** `git switch main && git pull && git switch -c <your-name>/components`

- [ ] **Step 2: Write the failing safety test** `tests/test_frontend_safety.py`. It guards every frontend file, C's too: no raw HTML (XSS through names, quiz text or Lofi's words), every JS file parses, and components only use theme colors.

```python
"""Frontend guards: no raw HTML anywhere, every JS file parses, components use theme colors."""
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
STATIC = ROOT / "static"
RAW_HTML = re.compile(r"innerHTML|outerHTML|insertAdjacentHTML|dangerouslySetInnerHTML|document\.write")
HEX_OR_RGB = re.compile(r"#[0-9a-fA-F]{3,8}\b|rgba?\(")


def js_files():
    return sorted(p for p in STATIC.rglob("*.js") if "node_modules" not in p.parts)


def test_no_raw_html_in_the_frontend():
    offenders = [f"{p.relative_to(ROOT)}:{n}"
                 for p in js_files()
                 for n, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1)
                 if RAW_HTML.search(line)]
    assert not offenders, (
        f"Raw HTML found at {offenders}. Render text with htm (it escapes), never as HTML.")


@pytest.mark.skipif(shutil.which("node") is None, reason="node is not installed")
def test_every_js_file_parses(tmp_path):
    for i, path in enumerate(js_files()):
        copy = tmp_path / f"f{i}.mjs"          # .mjs: node checks `import` syntax properly
        copy.write_text(path.read_text(encoding="utf-8"), encoding="utf-8")
        result = subprocess.run(["node", "--check", str(copy)], capture_output=True, text=True)
        assert result.returncode == 0, f"Syntax error in {path.relative_to(ROOT)}:\n{result.stderr}"


def test_components_css_uses_only_theme_colors():
    css = (STATIC / "css" / "components.css").read_text(encoding="utf-8")
    found = HEX_OR_RGB.findall(css)
    assert not found, f"components.css has raw colors {found}; add them to theme.css and use var(--...)"
```

- [ ] **Step 3: Run it to see it fail.** `.venv/bin/python -m pytest tests/test_frontend_safety.py -q`. Expected: `test_components_css_uses_only_theme_colors` fails with `FileNotFoundError` (no `components.css` yet). If `static/app.js` from the starter is still there and uses `innerHTML`, the raw-HTML test fails too until A2 deletes it.

- [ ] **Step 4: Write `static/js/components/brand.js`.**

```js
// The name and address printed on saved pictures (K3).
export const SITE_NAME = 'Corgift';

// Some apps don't allow links, so pictures print an address people can type.
// DEFAULT (team can override): the live address. Set this to a short forwarding
// domain (e.g. 'corgift.app') once the team has one; sign-in stays on the live address.
export const SHARE_HOST = '';

export function siteHost() {
  return SHARE_HOST || location.host;
}

export function cardShareUrl(card) {
  return `${location.origin}/c/${card.card_id}`;
}
```

- [ ] **Step 5: Write `static/js/components/tiers.js`.** Status words only, never luck or loss words (T6).

```js
export const TIERS = {
  golden: { emoji: '🏆', name: 'Golden Corgi', line: "Someone's getting spoiled" },
  silver: { emoji: '🥈', name: 'Silver Corgi', line: 'Big generous energy' },
  bronze: { emoji: '🥉', name: 'Bronze Corgi', line: 'A thoughtful pick' },
  puppy: { emoji: '🐾', name: 'Puppy', line: 'Small gift, big heart' },
};

export function tierLabel(tier) {
  const t = TIERS[tier];
  return t ? `${t.emoji} ${t.name}` : '';
}

export function money(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '';
  const v = Number(n);
  return `$${Number.isInteger(v) ? v : v.toFixed(2)}`;
}
```

- [ ] **Step 6: Write `static/js/components/PersonaImage.js`** (the fallback when an image is missing or fails).

```js
import { html, useState } from '../ui.js';

// A card image, or a colored block with the type's name if the image is missing.
export function PersonaImage({ src, name, className = '' }) {
  const [failed, setFailed] = useState(!src);
  if (failed) {
    return html`
      <div class=${`persona-img persona-img--fallback ${className}`} role="img" aria-label=${name}>
        <span>${name}</span>
      </div>`;
  }
  return html`
    <img class=${`persona-img ${className}`} src=${src} alt=${name}
      width="900" height="1200" decoding="async" onError=${() => setFailed(true)} />`;
}
```

- [ ] **Step 7: Write `static/js/components/PersonaCard.js`.** `card` is a `SharedCardOut` (or `CardOut`); `persona` is the matching `PersonaOut` from `/api/meta` (optional, adds the vibe line). It shows only the public card fields (K3, K5). It only displays the card: no share button and no `onShare`. Save and share are `CardShare` (Task D3), which C renders under it.

```js
import { html } from '../ui.js';
import { PersonaImage } from './PersonaImage.js';
import { SITE_NAME, siteHost } from './brand.js';

// Display only: saving and sharing live in CardShare, which C renders under the card.
export function PersonaCard({ card, persona }) {
  if (!card) return null;
  const name = card.persona_name || (persona && persona.name) || 'Gift Personality';
  const badges = [card.mbti, card.zodiac].filter(Boolean);
  return html`
    <article class="persona-card" aria-label=${`Gift Personality card: ${name}`}>
      <${PersonaImage} src=${card.image_url} name=${name} />
      <div class="persona-card__body">
        <p class="persona-card__kicker">My Gift Personality</p>
        <h2 class="persona-card__name">${name}</h2>
        ${persona && persona.vibe ? html`<p class="persona-card__vibe">${persona.vibe}</p>` : null}
        ${badges.length
          ? html`<ul class="badges">${badges.map((b) => html`<li class="badge" key=${b}>${b}</li>`)}</ul>`
          : null}
        <p class="persona-card__line">${card.personal_line}</p>
        <p class="persona-card__brand">${SITE_NAME} · ${siteHost()}</p>
      </div>
    </article>`;
}
```

- [ ] **Step 8: Write `static/js/components/PersonaFaceCard.js`.** The giver's view of a mystery recipient: `persona` is a `PersonaFace` (type art and name only). No personal line, badges or card, so a card the recipient shared in the group chat isn't an exact match (overview section 7).

```js
import { html } from '../ui.js';
import { PersonaImage } from './PersonaImage.js';

export function PersonaFaceCard({ persona }) {
  if (!persona) return null;
  return html`
    <article class="persona-card persona-card--face"
      aria-label=${`Your mystery recipient: ${persona.persona_name}`}>
      <${PersonaImage} src=${persona.image_url} name=${persona.persona_name} />
      <div class="persona-card__body">
        <p class="persona-card__kicker">Your mystery recipient is a</p>
        <h2 class="persona-card__name">${persona.persona_name}</h2>
      </div>
    </article>`;
}
```

- [ ] **Step 9: Write `static/js/components/ProductCard.js`.** `product` is a `Product`. The Buy link is `click_url` exactly as AISUM returned it (hard rule 7, G5), opened in a new tab. A link or image that isn't `http(s)` is not shown. The save button calls `onSave(!saved)` with a boolean (the new saved state; C builds the `/favorites` request). No `onSave` means no save button.

```js
import { html } from '../ui.js';
import { money } from './tiers.js';

// The URL unchanged if it is a web link, else null (blocks javascript: and data: links).
function webLink(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

export function ProductCard({ product, saved = false, onSave }) {
  if (!product) return null;
  const buy = webLink(product.click_url);
  const img = webLink(product.image_url);
  return html`
    <article class="product-card">
      ${img
        ? html`<img class="product-card__img" src=${img} alt="" loading="lazy" decoding="async"
            width="160" height="160" onError=${(e) => { e.currentTarget.hidden = true; }} />`
        : null}
      <div class="product-card__body">
        <h3 class="product-card__name">${product.name}</h3>
        ${product.brand ? html`<p class="product-card__brand">${product.brand}</p>` : null}
        <p class="product-card__price">${money(product.price)}</p>
        ${product.reason ? html`<p class="product-card__reason">${product.reason}</p>` : null}
        <div class="product-card__actions">
          ${buy
            ? html`<a class="btn btn--primary" href=${buy} target="_blank" rel="noopener">Buy</a>`
            : null}
          ${onSave
            ? html`<button type="button" class="btn btn--ghost" aria-pressed=${saved ? 'true' : 'false'}
                onClick=${() => onSave(!saved)}>
                ${saved ? '♥ Saved' : '♡ Save'}</button>`
            : null}
        </div>
      </div>
    </article>`;
}
```

- [ ] **Step 10: Write `static/js/components/LadderPicker.js`.** `ladders` is `BudgetOut.ladders` (`{chill, spicy, wild}` tops); `value` is the member's vote (`{chill, spicy, wild}` booleans or null); `onChange(vote)` receives a full `VoteIn` body. Without `onChange` it is read-only (the create preview, the waiting room). `floor` is optional (Contract addition 2).

```js
import { html } from '../ui.js';

const ORDER = ['chill', 'spicy', 'wild'];
const LABEL = { chill: 'Chill', spicy: 'Spicy', wild: 'Wild' };

function asVote(v) {
  const s = v || {};
  return { chill: Boolean(s.chill), spicy: Boolean(s.spicy), wild: Boolean(s.wild) };
}

export function LadderPicker({ ladders, value, onChange, floor }) {
  if (!ladders) return null;
  const readOnly = typeof onChange !== 'function';
  const vote = asVote(value);
  const range = (key) => (floor != null ? `$${floor}–$${ladders[key]}` : `up to $${ladders[key]}`);
  const keys = ORDER.filter((k) => ladders[k] != null);
  return html`
    <div class="ladders" role="group"
      aria-label=${readOnly ? 'The three ladders' : 'Tap every ladder you are OK with'}>
      ${keys.map((k) => {
        const on = vote[k];
        const inner = html`
          <span class="ladder__name">${LABEL[k]}</span>
          <span class="ladder__range">${range(k)}</span>
          ${readOnly ? null : html`<span class="ladder__tick" aria-hidden="true">${on ? '✓' : ''}</span>`}`;
        return readOnly
          ? html`<div key=${k} class=${`ladder ladder--${k}`}>${inner}</div>`
          : html`<button key=${k} type="button" class=${`ladder ladder--${k} ${on ? 'is-on' : ''}`}
              aria-pressed=${on ? 'true' : 'false'} onClick=${() => onChange({ ...vote, [k]: !on })}>
              ${inner}</button>`;
      })}
      ${readOnly ? null : html`<p class="ladders__note">Only you see your taps. Ticking none is fine.</p>`}
    </div>`;
}
```

- [ ] **Step 11: Write `static/js/components/TicketPile.js`.** `tickets` is `PileOut.tickets` (`{index, taken}` only: the pile never carries amounts or holders). While `busy` (a pick is in flight) every ticket is disabled, so a double tap can't send two picks.

```js
import { html } from '../ui.js';

export function TicketPile({ tickets, busy = false, onPick }) {
  const list = tickets || [];
  const left = list.filter((t) => !t.taken).length;
  return html`
    <div class="pile" aria-busy=${busy ? 'true' : 'false'}>
      <p class="pile__count" aria-live="polite">
        ${left} ${left === 1 ? 'ticket' : 'tickets'} left${left ? ' · tap one' : ''}</p>
      <ul class="pile__grid">
        ${list.map((t) => html`
          <li key=${t.index}>
            <button type="button" class=${`ticket-back ${t.taken ? 'is-taken' : ''}`}
              disabled=${busy || t.taken || !onPick}
              aria-label=${t.taken ? `Ticket ${t.index + 1}, taken` : `Pick ticket ${t.index + 1}`}
              onClick=${() => onPick && onPick(t.index)}>
              <span aria-hidden="true">${t.taken ? '✓' : '🐾'}</span>
            </button>
          </li>`)}
      </ul>
    </div>`;
}
```

- [ ] **Step 12: Write `static/js/components/ScratchTicket.js`.** `tier` is a `TierName` (or null in Classic), `amount` the holder's own amount, `onRevealed()` runs once when the amount shows. `revealed` (optional) is true when C got the ticket back from the server after a reload (`me.ticket` or `PileOut.mine`): it then shows the result straight away, and the server keeps T3 (one ticket, no re-draw).

How it behaves on phones (edge case mobile-web 8): Pointer Events with pointer capture; `touch-action: none` only on the canvas, so the rest of the page scrolls; the canvas is sized for the screen's pixel density; progress is counted on a coarse grid (no `getImageData`, so cheap phones don't stutter); the result shows at 60% scratched; "Tap to reveal" is always there; the result is announced to screen readers; if the canvas can't start, a plain cover plus the button replaces it (the PRD's flip fallback).

```js
import { html, useCallback, useEffect, useRef, useState } from '../ui.js';
import { TIERS, money } from './tiers.js';

const BRUSH = 24;            // brush radius, CSS px
const GRID_X = 24;
const GRID_Y = 12;
const DONE_AT = 0.6;         // share of the grid scratched before it reveals itself

function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function paintFoil(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, cssVar('--foil-1', '#C9C2B8'));
  g.addColorStop(0.5, cssVar('--foil-2', '#F1ECE4'));
  g.addColorStop(1, cssVar('--foil-1', '#C9C2B8'));
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = cssVar('--foil-ink', '#6F655A');
  ctx.font = `600 ${Math.round(h * 0.15)}px ${cssVar('--font-display', 'system-ui')}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Scratch me 🐾', w / 2, h / 2);
}

// Marks the grid cells the brush passed over between points a and b.
function markCells(s, a, b) {
  const cw = s.w / GRID_X;
  const ch = s.h / GRID_Y;
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (BRUSH / 2)));
  for (let i = 0; i <= steps; i += 1) {
    const px = a.x + ((b.x - a.x) * i) / steps;
    const py = a.y + ((b.y - a.y) * i) / steps;
    const x0 = Math.max(0, Math.floor((px - BRUSH) / cw));
    const x1 = Math.min(GRID_X - 1, Math.floor((px + BRUSH) / cw));
    const y0 = Math.max(0, Math.floor((py - BRUSH) / ch));
    const y1 = Math.min(GRID_Y - 1, Math.floor((py + BRUSH) / ch));
    for (let cx = x0; cx <= x1; cx += 1) {
      for (let cy = y0; cy <= y1; cy += 1) {
        if (Math.hypot((cx + 0.5) * cw - px, (cy + 0.5) * ch - py) <= BRUSH) s.cells.add(cy * GRID_X + cx);
      }
    }
  }
}

export function ScratchTicket({ tier, amount, onRevealed, revealed: startRevealed = false }) {
  const canvasRef = useRef(null);
  const done = useRef(Boolean(startRevealed));
  const s = useRef({ ctx: null, w: 0, h: 0, down: false, last: null, cells: new Set(), moves: 0 });
  const [revealed, setRevealed] = useState(Boolean(startRevealed));
  const [canvasOk, setCanvasOk] = useState(true);
  const info = TIERS[tier];
  const label = info ? `${info.emoji} ${info.name}` : 'Your amount';

  const reveal = useCallback(() => {
    if (done.current) return;
    done.current = true;
    setRevealed(true);
    if (onRevealed) onRevealed();
  }, [onRevealed]);

  useEffect(() => {
    if (revealed) return;
    const canvas = canvasRef.current;
    const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) { setCanvasOk(false); return; }
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.scale(dpr, dpr);
    Object.assign(s.current, { ctx, w: rect.width, h: rect.height, cells: new Set(), moves: 0 });
    paintFoil(ctx, rect.width, rect.height);
  }, [revealed]);

  function scratchTo(p) {
    const st = s.current;
    if (!st.ctx) return;
    const from = st.last || p;
    st.ctx.globalCompositeOperation = 'destination-out';
    st.ctx.lineWidth = BRUSH * 2;
    st.ctx.lineCap = 'round';
    st.ctx.lineJoin = 'round';
    st.ctx.beginPath();
    st.ctx.moveTo(from.x, from.y);
    st.ctx.lineTo(p.x + 0.01, p.y);
    st.ctx.stroke();
    markCells(st, from, p);
    st.last = p;
    st.moves += 1;
    if (st.moves % 4 === 0 && st.cells.size / (GRID_X * GRID_Y) >= DONE_AT) reveal();
  }

  const point = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onDown = (e) => {
    e.preventDefault();
    s.current.down = true;
    s.current.last = null;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
    scratchTo(point(e));
  };
  const onMove = (e) => {
    if (!s.current.down) return;
    e.preventDefault();
    scratchTo(point(e));
  };
  const onUp = () => {
    s.current.down = false;
    s.current.last = null;
  };

  return html`
    <div class="scratch">
      <div class=${`scratch__ticket tier-${tier || 'classic'} ${revealed ? 'is-revealed' : ''}`}>
        <div class="scratch__face" aria-hidden=${revealed ? 'false' : 'true'}>
          <p class="scratch__tier">${label}</p>
          <p class="scratch__amount">${money(amount)}</p>
          ${info ? html`<p class="scratch__line">${info.line}</p>` : null}
        </div>
        ${!revealed && canvasOk
          ? html`<canvas class="scratch__foil" ref=${canvasRef} aria-hidden="true"
              onPointerDown=${onDown} onPointerMove=${onMove} onPointerUp=${onUp}
              onPointerCancel=${onUp}></canvas>`
          : null}
        ${!revealed && !canvasOk ? html`<div class="scratch__cover" aria-hidden="true">🐾</div>` : null}
      </div>
      <p class="sr-only" aria-live="polite">${revealed ? `You got ${label}: ${money(amount)}` : ''}</p>
      ${revealed
        ? null
        : html`<button type="button" class="btn btn--ghost scratch__tap" onClick=${reveal}>Tap to reveal</button>`}
    </div>`;
}
```

- [ ] **Step 13: Write `static/css/components.css`.** Only `var(--...)` colors (the test checks). Buttons live here so every screen shares them; C's `layout.css` uses the same classes.

```css
/* Corgift components. Colors come only from theme.css. */

/* Buttons: at least 48 px tall, easy to hit with a thumb */
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2);
  min-height: var(--tap); padding: 0 var(--space-5);
  border: 2px solid transparent; border-radius: var(--radius-pill);
  font: 600 var(--text-md)/1 var(--font-display);
  text-decoration: none; cursor: pointer; user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.btn:disabled { opacity: .5; cursor: default; }
.btn--primary { background: var(--accent); color: var(--accent-ink); }
.btn--ghost { background: var(--surface); color: var(--ink); border-color: var(--line); }
.btn--ghost[aria-pressed="true"] { border-color: var(--accent); color: var(--accent); }

/* Card images and their fallback */
.persona-img {
  display: block; width: 100%; height: auto; aspect-ratio: 3 / 4; object-fit: cover;
  border-radius: var(--radius-lg); background: var(--corgi-soft);
}
.persona-img--fallback {
  display: flex; align-items: center; justify-content: center; padding: var(--space-5);
  background: var(--corgi-soft); color: var(--ink); text-align: center;
  font: 600 var(--text-xl)/1.2 var(--font-display);
}

/* Gift Personality card */
.persona-card {
  max-width: 360px; margin: 0 auto; padding: var(--space-3);
  background: var(--surface); border-radius: calc(var(--radius-lg) + var(--space-3));
  box-shadow: var(--shadow-lift); text-align: center;
}
.persona-card__body { padding: var(--space-4) var(--space-3) var(--space-2); }
.persona-card__kicker {
  margin: 0; color: var(--ink-soft); font-size: var(--text-sm);
  letter-spacing: .08em; text-transform: uppercase;
}
.persona-card__name { margin-top: var(--space-1); font-size: var(--text-xl); }
.persona-card__vibe { margin: var(--space-1) 0 0; color: var(--ink-soft); }
.persona-card__line { margin: var(--space-3) 0 0; font-size: var(--text-lg); }
.persona-card__brand { margin: var(--space-4) 0 0; color: var(--accent); font: 600 var(--text-sm)/1 var(--font-display); }
.persona-card--face .persona-img { max-height: 60vh; }
.badges { display: flex; justify-content: center; flex-wrap: wrap; gap: var(--space-2); margin: var(--space-3) 0 0; padding: 0; list-style: none; }
.badge {
  padding: var(--space-1) var(--space-3); border-radius: var(--radius-pill);
  background: var(--corgi-soft); font: 600 var(--text-sm)/1.4 var(--font-display);
}

/* Product card */
.product-card {
  display: flex; gap: var(--space-3); padding: var(--space-3);
  background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius);
}
.product-card__img {
  flex: 0 0 auto; width: 104px; height: 104px; object-fit: cover;
  border-radius: var(--radius-sm); background: var(--surface-2);
}
.product-card__body { flex: 1 1 auto; min-width: 0; }
.product-card__name { font-size: var(--text-md); overflow-wrap: anywhere; }
.product-card__brand { margin: 2px 0 0; color: var(--ink-soft); font-size: var(--text-sm); }
.product-card__price { margin: var(--space-1) 0 0; font: 700 var(--text-lg)/1.2 var(--font-display); }
.product-card__reason { margin: var(--space-1) 0 0; color: var(--ink-soft); font-size: var(--text-sm); }
.product-card__actions { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-3); }

/* Ladders (vibe vote) */
.ladders { display: grid; gap: var(--space-2); }
.ladder {
  display: flex; align-items: center; gap: var(--space-3); width: 100%;
  min-height: 56px; padding: var(--space-3) var(--space-4);
  background: var(--surface); color: var(--ink); text-align: left;
  border: 2px solid var(--line); border-radius: var(--radius); font: inherit;
}
button.ladder { cursor: pointer; }
.ladder.is-on { border-color: var(--accent); background: var(--surface-2); }
.ladder__name { font: 600 var(--text-lg)/1 var(--font-display); }
.ladder__range { color: var(--ink-soft); }
.ladder__tick {
  margin-left: auto; width: 28px; height: 28px; border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  border: 2px solid var(--line); color: var(--accent-ink); font-weight: 700;
}
.ladder.is-on .ladder__tick { background: var(--accent); border-color: var(--accent); }
.ladders__note { margin: var(--space-1) 0 0; color: var(--ink-faint); font-size: var(--text-sm); }

/* Ticket pile */
.pile__count { margin: 0 0 var(--space-3); text-align: center; color: var(--ink-soft); }
.pile__grid {
  display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-2);
  margin: 0; padding: 0; list-style: none;
}
.ticket-back {
  width: 100%; aspect-ratio: 3 / 4; min-height: var(--tap);
  border: 2px dashed var(--corgi); border-radius: var(--radius-sm);
  background: var(--corgi-soft); color: var(--ink); font-size: var(--text-xl); cursor: pointer;
}
.ticket-back:not(:disabled):active { transform: scale(.96); }
.ticket-back.is-taken { background: var(--surface-2); border-color: var(--line); color: var(--ink-faint); cursor: default; }
.pile[aria-busy="true"] .ticket-back:not(.is-taken) { opacity: .6; }

/* Scratch ticket: away from the screen edges so iOS swipe-back doesn't fire */
.scratch { padding: 0 var(--space-5); text-align: center; overscroll-behavior: contain; }
.scratch__ticket {
  position: relative; width: 100%; max-width: 340px; aspect-ratio: 16 / 9; margin: 0 auto;
  border-radius: var(--radius); overflow: hidden; box-shadow: var(--shadow-lift);
}
.scratch__face {
  position: absolute; inset: 0; display: flex; flex-direction: column;
  align-items: center; justify-content: center; padding: var(--space-3);
}
.scratch__tier { margin: 0; font: 600 var(--text-lg)/1.2 var(--font-display); }
.scratch__amount { margin: var(--space-1) 0 0; font: 700 var(--text-2xl)/1 var(--font-display); }
.scratch__line { margin: var(--space-2) 0 0; font-size: var(--text-sm); }
.scratch__foil { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; cursor: grab; }
.scratch__cover {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  background: var(--foil-1); font-size: var(--text-2xl);
}
.scratch__tap { margin-top: var(--space-3); }
.scratch__ticket.is-revealed .scratch__face { animation: scratch-pop .35s ease-out; }
@keyframes scratch-pop { from { transform: scale(.92); opacity: .4; } to { transform: none; opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .scratch__ticket.is-revealed .scratch__face { animation: none; }
  .ticket-back:not(:disabled):active { transform: none; }
}

/* Tier colors (T4) */
.tier-golden .scratch__face { background: var(--tier-golden-bg); color: var(--tier-golden-ink); }
.tier-silver .scratch__face { background: var(--tier-silver-bg); color: var(--tier-silver-ink); }
.tier-bronze .scratch__face { background: var(--tier-bronze-bg); color: var(--tier-bronze-ink); }
.tier-puppy .scratch__face { background: var(--tier-puppy-bg); color: var(--tier-puppy-ink); }
.tier-classic .scratch__face { background: var(--tier-classic-bg); color: var(--tier-classic-ink); }
.tier-chip { display: inline-block; padding: var(--space-1) var(--space-3); border-radius: var(--radius-pill); font: 600 var(--text-sm)/1.4 var(--font-display); }
.tier-chip.tier-golden { background: var(--tier-golden-bg); color: var(--tier-golden-ink); }
.tier-chip.tier-silver { background: var(--tier-silver-bg); color: var(--tier-silver-ink); }
.tier-chip.tier-bronze { background: var(--tier-bronze-bg); color: var(--tier-bronze-ink); }
.tier-chip.tier-puppy { background: var(--tier-puppy-bg); color: var(--tier-puppy-ink); }

/* Share (Task D3) */
.share { display: grid; gap: var(--space-2); justify-items: center; }
.share .btn { width: 100%; max-width: 360px; }
.share__msg { margin: 0; min-height: 1.5em; color: var(--ink-soft); font-size: var(--text-sm); text-align: center; }
.share__preview { margin: var(--space-2) 0 0; text-align: center; }
.share__preview img { display: block; width: 100%; max-width: 320px; height: auto; margin: 0 auto; border-radius: var(--radius); box-shadow: var(--shadow); }
.share__preview figcaption { margin-top: var(--space-2); color: var(--ink-faint); font-size: var(--text-sm); }

/* Card-not-found page (Task D4) */
.notfound { max-width: var(--maxw); margin: 0 auto; padding: var(--space-6) var(--space-4); text-align: center; }
.notfound img { width: 200px; height: auto; border-radius: var(--radius-lg); }
.notfound h1 { margin: var(--space-4) 0 var(--space-2); }

/* Reveal picture (Task D6) */
.composer { display: grid; gap: var(--space-3); }
.composer__note { margin: 0; color: var(--ink-soft); }
.composer__actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.composer__error { margin: 0; padding: var(--space-3); border-radius: var(--radius-sm); background: var(--err-bg); color: var(--err); }
.composer__outputs { display: grid; gap: var(--space-5); }
.composer__output h3 { margin-bottom: var(--space-2); text-align: center; }
```

- [ ] **Step 14: Write the dev gallery `static/dev.html`.** It renders every component with sample data, no sign-in and no API calls. It is served at `/static/dev.html` (A's `/static` mount) and is marked `noindex`.

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="only light">
<title>Corgift components</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&display=swap">
<link rel="stylesheet" href="/static/css/theme.css">
<link rel="stylesheet" href="/static/css/components.css">
<style>
  .dev { max-width: var(--maxw); margin: 0 auto; padding: var(--space-5) var(--space-4) var(--space-6); }
  .dev section { margin: 0 0 var(--space-6); }
  .dev h2 { margin: 0 0 var(--space-3); font-size: var(--text-lg); color: var(--ink-soft); }
  .dev .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-2); }
  .dev .grid p { margin: var(--space-1) 0 0; font-size: 11px; text-align: center; }
  .dev .stack { display: grid; gap: var(--space-3); }
</style>
</head>
<body>
<div id="root" class="dev"></div>
<script type="module">
import { html, render, useState } from '/static/js/ui.js';
import { PersonaImage } from '/static/js/components/PersonaImage.js';
import { PersonaCard } from '/static/js/components/PersonaCard.js';
import { PersonaFaceCard } from '/static/js/components/PersonaFaceCard.js';
import { ProductCard } from '/static/js/components/ProductCard.js';
import { LadderPicker } from '/static/js/components/LadderPicker.js';
import { TicketPile } from '/static/js/components/TicketPile.js';
import { ScratchTicket } from '/static/js/components/ScratchTicket.js';

const KEYS = ['golden_retriever', 'black_cat', 'certified_chill', 'treat_yo_self', 'main_character',
  'snack_goblin', 'let_them_cook', 'iced_coffee_era', 'gym_rat', 'gorpcore', 'ball_knowledge',
  'final_boss', 'gadget_goblin', 'academic_weapon', 'skincare_era', 'smells_expensive'];
const card = { card_id: 'abcdefghjk', type: 'gym_rat', persona_name: 'Gym Rat',
  image_url: '/static/img/personas/gym_rat.webp', mbti: 'ENFP', zodiac: 'Leo',
  personal_line: 'Hits PRs before breakfast and still remembers your birthday.' };
const persona = { key: 'gym_rat', name: 'Gym Rat', vibe: 'Locked in, never skips leg day' };
const product = { p_key: 'p1', name: 'Insulated Water Bottle, 32 oz, Matte Teal', brand: 'Brand X',
  price: 38.5, image_url: 'https://placehold.co/300x300.png', click_url: 'https://example.com/p1?tag=aff',
  reason: 'Stays cold through a long leg day.' };
const badProduct = { ...product, p_key: 'p2', name: 'A product with a bad link', click_url: 'javascript:alert(1)' };

function Gallery() {
  const [vote, setVote] = useState({ chill: true, spicy: false, wild: false });
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tickets, setTickets] = useState(Array.from({ length: 10 }, (_, i) => ({ index: i, taken: i % 3 === 0 })));
  const pick = (i) => { setBusy(true); setTimeout(() => { setTickets((t) => t.map((x) => (x.index === i ? { ...x, taken: true } : x))); setBusy(false); }, 800); };
  return html`
    <h1>Corgift components</h1>
    <section><h2>All 16 card images (missing ones show the fallback)</h2>
      <div class="grid">${KEYS.map((k) => html`<div key=${k}><${PersonaImage} src=${`/static/img/personas/${k}.webp`} name=${k} /><p>${k}</p></div>`)}
        <div><${PersonaImage} src="/static/img/personas/missing.webp" name="Missing image" /><p>fallback</p></div></div></section>
    <section><h2>PersonaCard</h2><${PersonaCard} card=${card} persona=${persona} /></section>
    <section><h2>PersonaCard, no badges, long line</h2><${PersonaCard} card=${{ ...card, mbti: null, zodiac: null, personal_line: 'A very long personal line that goes on and on to test wrapping on a small phone screen.' }} /></section>
    <section><h2>PersonaFaceCard</h2><${PersonaFaceCard} persona=${{ type: 'black_cat', persona_name: 'Black Cat Energy', image_url: '/static/img/personas/black_cat.webp' }} /></section>
    <section><h2>ProductCard</h2><div class="stack">
      <${ProductCard} product=${product} saved=${saved} onSave=${setSaved} />
      <${ProductCard} product=${badProduct} /></div></section>
    <section><h2>LadderPicker (vote: ${JSON.stringify(vote)})</h2><${LadderPicker} ladders=${{ chill: 50, spicy: 100, wild: 300 }} floor=${20} value=${vote} onChange=${setVote} /></section>
    <section><h2>LadderPicker, read-only</h2><${LadderPicker} ladders=${{ chill: 50, spicy: 100, wild: 300 }} floor=${20} /></section>
    <section><h2>TicketPile${busy ? ' (busy)' : ''}</h2><${TicketPile} tickets=${tickets} busy=${busy} onPick=${pick} /></section>
    ${['golden', 'silver', 'bronze', 'puppy', null].map((t) => html`
      <section key=${String(t)}><h2>ScratchTicket: ${t || 'classic'}</h2>
        <${ScratchTicket} tier=${t} amount=${{ golden: 300, silver: 120, bronze: 50, puppy: 20 }[t] || 25} onRevealed=${() => console.log('revealed', t)} /></section>`)}
    <section><h2>ScratchTicket after a reload (revealed)</h2><${ScratchTicket} tier="silver" amount=${45} revealed=${true} /></section>
    <p style="height: 600px">Scroll space: the page must still scroll when your finger starts outside a scratch card.</p>`;
}
render(html`<${Gallery} />`, document.getElementById('root'));
</script>
</body>
</html>
```

- [ ] **Step 15: Point the barrel at the real components, then run the tests.** Replace `static/js/components/index.js` (from D2a) with the version below. `CardShare` and `ShareButton` stay stubs until Task D3; C's imports don't change.

```js
// Every visual component in one place: C imports them only from here (overview 6.4).
export { PersonaImage } from './PersonaImage.js';
export { PersonaCard } from './PersonaCard.js';
export { PersonaFaceCard } from './PersonaFaceCard.js';
export { ProductCard } from './ProductCard.js';
export { LadderPicker } from './LadderPicker.js';
export { TicketPile } from './TicketPile.js';
export { ScratchTicket } from './ScratchTicket.js';
// Stubs until Task D3 lands the real ones.
export { CardShare, ShareButton } from './stubs.js';
```

  Run `.venv/bin/python -m pytest tests/test_frontend_safety.py tests/test_components_index.py -q`. Expected: `5 passed` (or 4 passed, 1 skipped where node isn't installed; CI has node on `ubuntu-latest`).

- [ ] **Step 16: Check it by hand.** Run `.venv/bin/python -m uvicorn src.main:app --reload` and open `http://localhost:8000/static/dev.html`:
  - desktop: every section renders; the "missing image" tile shows a biscuit-colored block with its name; the bad-link product has no Buy button; Save toggles; the vote line updates; tapping a ticket greys all tickets for a moment, then marks one taken;
  - Chrome DevTools → device toolbar → iPhone 12: scratch a ticket with the mouse; it reveals itself at about 60%; "Tap to reveal" works on another; the console prints `revealed` once per ticket;
  - on a real phone (`http://<your-laptop-ip>:8000/static/dev.html` works for this page; sign-in isn't needed): scratching doesn't scroll the page, scrolling outside the ticket works, pulling down on the ticket doesn't reload, nothing is blurry;
  - macOS Settings → Accessibility → Display → Reduce motion on: the reveal shows without the pop animation;
  - VoiceOver (or TalkBack): "Tap to reveal" is read and the amount is announced after it.

- [ ] **Step 17: Commit.** Add the code map row `` | `static/js/components/`, `static/css/components.css`, `static/dev.html` | Visual components and the dev gallery | D | `` to `AGENTS.md`.

```bash
git add static/js/components static/css/components.css static/dev.html tests/test_frontend_safety.py AGENTS.md
git commit -m "Add card, product, ladder, ticket pile and scratch-off components with a dev gallery"
```

- [ ] **Step 18: Tell C** in the team chat: "The real components are on `main` behind the same barrel: keep importing everything from `/static/js/components/index.js`, never from the single files. Props as in overview 6.4, plus: `LadderPicker` takes `floor`; `ScratchTicket` takes `revealed` (pass `true` when the ticket came back from `me.ticket` or `PileOut.mine` on load); `PersonaCard({card, persona})` only displays the card; `ProductCard` calls `onSave(!saved)` with a boolean, and you build the `/favorites` request from it (no `onSave` means no save button). `CardShare` and `ShareButton` are still stubs until D3. Use `.btn .btn--primary` / `.btn--ghost` for buttons."

---

### Task D3: Card image and sharing (P0, ~60 min)

**Files:**
- Create: `static/js/components/canvasKit.js`, `static/js/components/cardImage.js`, `static/js/components/ShareButton.js`, `static/js/components/CardShare.js`
- Modify: `static/dev.html`, `static/js/components/index.js` (the last two stubs become real)
- Delete: `static/js/components/stubs.js`
- Test: `tests/test_frontend_safety.py` (already covers the new files), `tests/test_components_index.py`

How it works on phones (edge case mobile-web 9): the picture is made **as soon as the card shows**, after the font loads, so the tap calls `navigator.share` straight away (iOS refuses a share that starts after slow work). The share sheet comes first on phones ("Save Image" is in it); a download is the fallback where file sharing isn't supported (desktop). The picture also always shows as a real `<img>` with "press and hold to save", which is the only thing that works inside WeChat or Instagram. The canvas draws only our own files, so it stays exportable, and uses fixed colors, so the picture looks the same in dark mode. A closed share sheet is a quiet cancel, not an error.

- [ ] **Step 1: Branch.** `git switch main && git pull && git switch -c <your-name>/card-share`

- [ ] **Step 2: Write `static/js/components/canvasKit.js`** (shared by the card picture and the reveal picture).

```js
// Fixed colors for saved pictures (the same as theme.css), so a picture looks
// the same on every phone, dark mode or not.
export const COLORS = {
  bg: '#FFF8EE', surface: '#FFFFFF', ink: '#3B2A20', inkSoft: '#6B5646',
  accent: '#B4541A', corgiSoft: '#F9D9B8', line: '#EBDCC8',
};
export const FONT = '"Fredoka", ui-rounded, system-ui, sans-serif';

// Waits for the heading font (at most 1.5 s), so pictures don't use a fallback font.
export async function fontsReady() {
  if (!document.fonts || !document.fonts.load) return;
  const load = Promise.all([document.fonts.load('700 64px Fredoka'), document.fonts.load('600 36px Fredoka')]);
  await Promise.race([load, new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
}

// Loads one of our own images. Images from other sites would block saving the picture.
export async function loadImage(src) {
  if (!src || !src.startsWith('/') || src.startsWith('//')) return null;
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  try {
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

// Draws an image to fill the box, cropping the edges (like CSS object-fit: cover).
export function coverDraw(ctx, img, x, y, w, h) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draws text in lines that fit maxWidth, at most maxLines (the last one ends with …).
// Returns the baseline of the last line drawn.
export function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, maxLines);
  if (lines.length > maxLines) shown[maxLines - 1] = `${shown[maxLines - 1].replace(/\s+\S*$/, '')}…`;
  shown.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
  return y + (Math.max(shown.length, 1) - 1) * lineHeight;
}

export function canvasToBlob(canvas, type = 'image/jpeg', quality = 0.9) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), type, quality);
  });
}

// Frees a canvas's memory right away (phones have little).
export function freeCanvas(canvas) {
  canvas.width = 0;
  canvas.height = 0;
}
```

- [ ] **Step 3: Write `static/js/components/cardImage.js`** (the 3:4 card picture, 1080×1440: image, type name, badges, personal line, name and address; K3, K4).

```js
import { useEffect, useState } from '../ui.js';
import {
  COLORS, FONT, canvasToBlob, coverDraw, fontsReady, freeCanvas, loadImage, roundRect, wrapText,
} from './canvasKit.js';
import { SITE_NAME, siteHost } from './brand.js';

const W = 1080;
const H = 1440;
const PAD = 56;
const ART_H = 800;

function drawBadges(ctx, badges, cx, y) {
  ctx.font = `600 32px ${FONT}`;
  const padX = 24;
  const gap = 16;
  const h = 52;
  const widths = badges.map((b) => ctx.measureText(b).width + padX * 2);
  let x = cx - (widths.reduce((a, b) => a + b, 0) + gap * (badges.length - 1)) / 2;
  badges.forEach((b, i) => {
    ctx.fillStyle = COLORS.corgiSoft;
    roundRect(ctx, x, y - 38, widths[i], h, h / 2);
    ctx.fill();
    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = 'center';
    ctx.fillText(b, x + widths[i] / 2, y);
    x += widths[i] + gap;
  });
}

// The card as a JPEG Blob. `card` is a SharedCardOut or CardOut.
export async function renderCardImage(card) {
  await fontsReady();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);

  const art = await loadImage(card.image_url);
  ctx.save();
  roundRect(ctx, PAD, PAD, W - 2 * PAD, ART_H, 44);
  ctx.clip();
  if (art) {
    coverDraw(ctx, art, PAD, PAD, W - 2 * PAD, ART_H);
  } else {
    ctx.fillStyle = COLORS.corgiSoft;
    ctx.fillRect(PAD, PAD, W - 2 * PAD, ART_H);
  }
  ctx.restore();

  const cx = W / 2;
  ctx.textAlign = 'center';
  let y = PAD + ART_H + 64;
  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = `600 32px ${FONT}`;
  ctx.fillText('MY GIFT PERSONALITY', cx, y);
  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 68px ${FONT}`;
  y = wrapText(ctx, card.persona_name, cx, y + 80, W - 2 * PAD, 76, 2);
  const badges = [card.mbti, card.zodiac].filter(Boolean);
  if (badges.length) {
    y += 70;
    drawBadges(ctx, badges, cx, y);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.font = `500 38px ${FONT}`;
  wrapText(ctx, `“${card.personal_line}”`, cx, y + 80, W - 2 * PAD - 40, 50, 3);
  ctx.fillStyle = COLORS.accent;
  ctx.font = `700 34px ${FONT}`;
  ctx.fillText(`${SITE_NAME} · ${siteHost()}`, cx, H - PAD);

  const blob = await canvasToBlob(canvas);
  freeCanvas(canvas);
  return blob;
}

// Makes the card picture once the card shows; null until it is ready.
export function useCardBlob(card) {
  const [blob, setBlob] = useState(null);
  const key = card ? `${card.card_id}|${card.type}|${card.personal_line}` : '';
  useEffect(() => {
    let live = true;
    setBlob(null);
    if (card) {
      renderCardImage(card).then((b) => { if (live) setBlob(b); }).catch(() => {});
    }
    return () => { live = false; };
  }, [key]);
  return blob;
}
```

- [ ] **Step 4: Write `static/js/components/ShareButton.js`.** `blob` is the picture (null while it is being made), `url` the link to share or copy (optional), `text` the message. Optional `filename` and `kind` (Contract addition 2; `kind` is used by M1 in Task D10).

```js
import { html, useEffect, useMemo, useState } from '../ui.js';

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Some in-app browsers block the clipboard API; the old way still works there.
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    area.remove();
    return ok;
  }
}

function download(href, filename) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function ShareButton({ blob, url, text, filename = 'corgift.jpg' }) {
  const [msg, setMsg] = useState('');
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!blob) { setPreview(null); return undefined; }
    const href = URL.createObjectURL(blob);
    setPreview(href);
    return () => URL.revokeObjectURL(href);
  }, [blob]);

  const file = useMemo(
    () => (blob ? new File([blob], filename, { type: blob.type || 'image/jpeg' }) : null),
    [blob, filename]);

  // Runs straight from the tap: no slow work before navigator.share (iOS needs that).
  async function onShare() {
    setMsg('');
    const message = url ? `${text} ${url}` : text;
    try {
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: message });
        setMsg('Shared!');
        return;
      }
      download(preview, filename);
      setMsg('Saved to your downloads.');
    } catch (e) {
      if (e && e.name === 'AbortError') return;   // they closed the share sheet
      setMsg('Sharing didn’t work here. Press and hold the picture below to save it.');
    }
  }

  async function onCopy() {
    setMsg((await copyText(url)) ? 'Link copied.' : `Copy this link: ${url}`);
  }

  return html`
    <div class="share">
      <button type="button" class="btn btn--primary" disabled=${!blob} onClick=${onShare}>
        ${blob ? 'Save or share' : 'Getting your picture ready…'}</button>
      ${url ? html`<button type="button" class="btn btn--ghost" onClick=${onCopy}>Copy link</button>` : null}
      <p class="share__msg" aria-live="polite">${msg}</p>
      ${preview
        ? html`<figure class="share__preview">
            <img src=${preview} alt="Your picture, ready to save" />
            <figcaption>Or press and hold the picture to save it.</figcaption>
          </figure>`
        : null}
    </div>`;
}
```

- [ ] **Step 5: Write `static/js/components/CardShare.js`** (one line for C: it makes the card's picture and does save and share, with the card's link). `PersonaCard` only displays the card; C renders `CardShare` under it on the card step and on the public card page.

```js
import { html } from '../ui.js';
import { useCardBlob } from './cardImage.js';
import { ShareButton } from './ShareButton.js';
import { cardShareUrl } from './brand.js';

export function CardShare({ card }) {
  const blob = useCardBlob(card);
  if (!card) return null;
  return html`<${ShareButton} blob=${blob} url=${cardShareUrl(card)}
    text=${`I'm ${card.persona_name} 🐾 What's your Gift Personality?`}
    filename="corgift-card.jpg" kind="card" />`;
}
```

- [ ] **Step 6: Add CardShare to the dev gallery.** In `static/dev.html`, after the line `import { ScratchTicket } from '/static/js/components/ScratchTicket.js';` add:

```js
import { CardShare } from '/static/js/components/CardShare.js';
```

and after the `<section><h2>PersonaCard</h2>...</section>` line add:

```js
    <section><h2>CardShare (makes the 3:4 picture)</h2><${CardShare} card=${card} /></section>
```

- [ ] **Step 7: Swap the last stubs and run the tests.** In `static/js/components/index.js`, replace the two lines

```js
// Stubs until Task D3 lands the real ones.
export { CardShare, ShareButton } from './stubs.js';
```

  with

```js
export { CardShare } from './CardShare.js';
export { ShareButton } from './ShareButton.js';
```

  then `git rm static/js/components/stubs.js` (nothing imports it any more). Run `.venv/bin/python -m pytest tests/test_frontend_safety.py tests/test_components_index.py -q`. Expected: all pass.

- [ ] **Step 8: Check it by hand.** Open `http://localhost:8000/static/dev.html`:
  - the CardShare section shows "Getting your picture ready…" for a moment, then a 3:4 picture: Lofi art, "MY GIFT PERSONALITY", "Gym Rat", the ENFP and Leo badges, the line in quotes, and "Corgift · localhost:8000" at the bottom, in the Fredoka font;
  - desktop Chrome: "Save or share" downloads `corgift-card.jpg`; "Copy link" copies `http://localhost:8000/c/abcdefghjk`;
  - iPhone Safari and Android Chrome (deployed preview or a laptop on the same Wi-Fi): "Save or share" opens the share sheet with the picture; "Save Image" puts it in Photos; closing the sheet shows no error;
  - inside WeChat or Instagram (after D5's deploy): pressing and holding the preview picture offers to save it;
  - a phone in dark mode: the picture's colors are the same as in light mode.

- [ ] **Step 9: Commit.**

```bash
git add static/js/components static/dev.html
git commit -m "Add the shareable card picture, share button and copy link"
```

- [ ] **Step 10: Tell C:** "`CardShare` and `ShareButton` are real now (same barrel, `/static/js/components/index.js`). For the card step (K4) and the public card page: `<${PersonaCard} card=${card} persona=${persona} />` then `<${CardShare} card=${card} />`. `PersonaCard` has no share button; `CardShare` makes the picture and does save and share. Render it as soon as the card shows, so the picture is ready before the tap."

---

### Task D4: Public card page and link previews (P0, ~45 min)

**Files:**
- Replace: `src/routes/cards.py` (A2's stub; `create_app()` already includes its `router`, so `src/main.py` needs no new `include_router`)
- Uses (A owns, unchanged): `shared_card_out` from `src/views.py`
- Test: `tests/test_cards.py`

After D4 merges, A swaps the `/x/{exchange_id}` page route to return `cards.invite_page(request, exchange_id)` (one line, a step in A's plan).

Chat apps build link previews from the raw HTML without running JavaScript, so `/c/{card_id}` returns `index.html` with Open Graph tags written in on the server. Every value is HTML-escaped (the personal line and exchange names are typed text). Card pages and exchange pages get `noindex`. The card page carries only the card's public fields and its own random id, never anything that leads to the exchange (K5, edge case abuse 7).

- [ ] **Step 1: Branch.** `git switch main && git pull && git switch -c <your-name>/public-card`

- [ ] **Step 2: Write the failing tests** `tests/test_cards.py`:

```python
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
    paths = {route.path for route in app.routes}
    assert {"/api/cards/{card_id}", "/c/{card_id}"} <= paths
```

- [ ] **Step 3: Run them to see them fail.** `.venv/bin/python -m pytest tests/test_cards.py -q`. Expected: failures, because A2's stub `cards.py` has no routes and no `invite_page` (for example `AttributeError: module 'src.routes.cards' has no attribute 'invite_page'` and `404 != 200`).

- [ ] **Step 4: Replace A2's stub `src/routes/cards.py` with:**

```python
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
```

- [ ] **Step 5: Nothing to wire.** A2's `create_app()` already includes `cards.router`, and A2 already lists `"/api/cards/{card_id}"` in `PUBLIC_API_ROUTES` in `tests/test_smoke.py`. Don't ask for another `include_router`. After this task merges, tell A in the team chat: "D4 is on `main`: `cards.invite_page(request, exchange_id)` is ready for your `/x/{exchange_id}` page route swap." A's swap makes the route:

```python
@app.get("/x/{exchange_id}", include_in_schema=False)
def exchange_page(exchange_id: str, request: Request):
    return cards.invite_page(request, exchange_id)
```

- [ ] **Step 6: Run the tests.** `.venv/bin/python -m pytest tests/test_cards.py tests/test_smoke.py -q`. Expected: all pass, `test_routes_are_registered_in_the_real_app` included (the real app already includes the router).

- [ ] **Step 7: Check it by hand.** Locally (memory store), finish a quiz to get a card, then:
  - `curl -s http://localhost:8000/c/<card_id> | grep -E 'og:|<title>'` shows the tags with your card's line;
  - open `http://localhost:8000/c/<card_id>` signed out: C's public card page shows the card and **Start your own exchange**;
  - `http://localhost:8000/c/zzzzzzzzzz` shows the "Lofi can't find that card" page;
  - after D5's deploy: paste a live card link and a live invite link into iMessage and WhatsApp (send to yourself): the preview shows the title, the line (or the exchange name) and the image.

- [ ] **Step 8: Commit.** Add the code map row `` | `src/routes/cards.py` | Public card data, card page and invite link previews | D | `` to `AGENTS.md`.

```bash
git add src/routes/cards.py tests/test_cards.py AGENTS.md
git commit -m "Add the public card page and chat-app link previews for cards and invites"
```

---

### Task D5: Deploy settings, first real deploy at S2 and the phone run (P0, ~45 min, starting 20:00)

**Files:**
- Modify: `scripts/deploy.sh`

What changes: the live app always runs on Firestore (`STORE=firestore`) and knows its own address (`APP_URL`, pinned to `https://app-506494140320.us-central1.run.app`, which is already approved for Google sign-in), whatever the deployer's `.env` says; one instance stays warm so the first open of an invite isn't a cold start (A5); at most 2 instances × 4 searches stay inside AISUM's team limit of 8 text searches at once; and the script checks `/healthz` after the deploy. The main-only and checks guards stay.

- [ ] **Step 1: Branch.** `git switch main && git pull && git switch -c <your-name>/deploy-settings`

- [ ] **Step 2: Ask once in #tech-help** (the warm instance is billed to AISUM's project):

> Hi! Team JWM here. We'd like to run our Cloud Run service `app` with `--min-instances 1 --max-instances 2` so invite links don't hit a cold start. Is one always-on instance OK on your side? Thanks!

  Go on with step 3 meanwhile. If they say no, change `--min-instances 1` to `--min-instances 0` in step 3 and tell the team that first opens may take a few seconds.

- [ ] **Step 3: Replace `scripts/deploy.sh` with:**

```bash
#!/usr/bin/env bash
# The only way we deploy. Tell the team first: the last deploy wins.
#
# Always the same Cloud Run service and region, so the URL and its approval for Google
# sign-in never change. Deploys exactly what is on origin/main, after the checks pass.
set -euo pipefail
cd "$(dirname "$0")/.."

SERVICE=app
REGION=us-central1
PROJECT=aisum-hackathon-mike

GCLOUD=$(command -v gcloud || echo "$HOME/google-cloud-sdk/bin/gcloud")
[ -x "$GCLOUD" ] || { echo "gcloud not found. Install it: docs/deploy.md" >&2; exit 1; }
[ -f .env ] || { echo ".env is missing: the deploy reads its settings from it." >&2; exit 1; }

branch=$(git rev-parse --abbrev-ref HEAD)
[ "$branch" = main ] || { echo "Deploy from main only (you are on $branch)." >&2; exit 1; }
[ -z "$(git status --porcelain)" ] || {
  echo "Commit or remove your local changes first: the deploy uploads this folder as it is." >&2
  exit 1; }
git fetch -q origin main
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || {
  echo "Your main differs from origin/main. Pull (and push) first." >&2; exit 1; }

scripts/check.sh

# The live address, pinned: it is already approved for Google sign-in (as is the other
# run.app address of the same service). It stays the same because the service never moves.
APP_URL=https://app-506494140320.us-central1.run.app

# Cloud Run reads settings from env.yaml (ignored by git, never uploaded with the code).
# STORE and APP_URL are set here for the live app, whatever the local .env says.
command grep -E '^[A-Z_]+=' .env | command grep -vE '^(STORE|APP_URL)=' \
  | sed -E 's/^([A-Z_]+)=(.*)$/\1: "\2"/' > env.yaml
printf 'STORE: "firestore"\nAPP_URL: "%s"\n' "$APP_URL" >> env.yaml

# One warm instance (no cold start on an invite), at most 2 (2 x 4 searches = AISUM's 8).
"$GCLOUD" run deploy "$SERVICE" --source . --region "$REGION" --project "$PROJECT" \
  --allow-unauthenticated --env-vars-file env.yaml --quiet \
  --min-instances 1 --max-instances 2 --concurrency 40 --cpu-boost

# /healthz reads Firestore once, so this also proves the service can reach the database.
if curl -fsS --retry 3 --retry-delay 5 "$APP_URL/healthz"; then
  echo
else
  echo "Health check failed: $APP_URL/healthz. See Task D5, step 6, in the plan." >&2
  exit 1
fi

echo "Deployed $(git rev-parse --short HEAD) to $APP_URL. Open it, sign in, and try the main flow."
```

- [ ] **Step 4: Check the script.** `bash -n scripts/deploy.sh && echo ok`. Expected: `ok`. Then `scripts/check.sh`. Expected: `All checks passed.`

- [ ] **Step 5: Commit.**

```bash
git add scripts/deploy.sh
git commit -m "Deploy on Firestore with one warm instance, max two, and a health check"
```

  A human merges it to `main`.

- [ ] **Step 6: First real deploy at S2 (20:30).** Announce "deploying now" in the team chat. On `main`, run `scripts/deploy.sh`. Expected at the end: `{"ok":true}` then `Deployed <sha> to https://...run.app`.

  If the health check fails: open Cloud Run → `app` → Logs and look for the `/healthz` error.
  - `403` / `PermissionDenied` / `Missing or insufficient permissions` from Firestore means the service's account can't use the database. Find the account: `gcloud run services describe app --region us-central1 --project aisum-hackathon-mike --format='value(spec.template.spec.serviceAccountName)'` (empty means the default compute account, `<project-number>-compute@developer.gserviceaccount.com`). Post in #tech-help: "Hi! Team JWM here. Our Cloud Run service `app` gets PERMISSION_DENIED from Firestore. Could you grant `roles/datastore.user` on `aisum-hackathon-mike` to `<that account>`? Thank you!" Until then, nobody else deploys, and the team keeps testing on localhost.
  - `NotFound` / `database (default) does not exist`: post the same kind of message asking AISUM to create the default Firestore database in `us-central1`.
  - Anything else: read the traceback, tell A (who owns `/healthz` and the store).

- [ ] **Step 7: Check the live app** (phone script, overview section 8, with the team). First `APP_URL=https://app-506494140320.us-central1.run.app` in your shell, then:
  - `curl -s -o /dev/null -w '%{http_code}\n' -X POST "$APP_URL/api/llm/check"` prints `404` (the starter's demo routes are gone, A2);
  - `curl -sI "$APP_URL/" | grep -i x-robots` prints nothing (the landing page may be indexed); `curl -sI "$APP_URL/x/abcdefghjk" | grep -i x-robots` prints `noindex, nofollow`;
  - open the live URL on a phone on mobile data after 30 minutes of no use: the first screen shows in under 2 seconds (A5, warm instance);
  - run steps 1–10 of the phone script on iPhone Safari and Android Chrome with 4 Google accounts. D owns steps 6 (scratch), 9 (public card previews in iMessage and WhatsApp) and the D0 results: write them here, e.g. "nyu.edu: signed in fine / blocked";
  - in DevTools (step 8 of the script), check that `/api/cards/<id>` returns only the 7 public card fields.

- [ ] **Step 8: Report** in the team chat: the live URL, the commit deployed, `healthz` OK, and every phone-script step that failed with who owns it. Deploy again at 07:30 (final deploy, overview section 3), and after any fix a human merges; always announce first.

---

## P1 (Nov 8-10)

### Task D6: Reveal picture composer (P1, ~90 min)

**Files:**
- Create: `static/js/components/RevealComposer.js`
- Modify: `static/dev.html`, `static/js/components/index.js` (add `RevealComposer` to the barrel)
- Test: `tests/test_frontend_safety.py` (already covers the new file), `tests/test_components_index.py`

`RevealComposer({card, reveal})`: `card` is the recipient's own `CardOut` and `reveal` is `RevealOut` (`giver_first_name`, `tier`, `amount`). `amount` can be `null` (a Lucky Draw giver who never picked a ticket): the result line and the picture then leave the amount out. The recipient may add a photo with their gift (optional). The phone combines it with their card art, the Lofi sticker and the result line ("Lily · 🥈 Silver Corgi · $45") into a 9:16 and a 3:4 picture (V2). **The photo is never uploaded:** nothing in this file calls the network, and the only images drawn are the photo and our own `/static` files (edge case mobile-web 10). HEIC: decoded through `createImageBitmap` where the browser can; otherwise the person is asked for a JPEG or PNG. The photo is shrunk to 1600 px on its longer side once, and the two pictures are made one at a time, so big phone photos don't run out of memory.

- [ ] **Step 1: Branch.** `git switch main && git pull && git switch -c <your-name>/reveal-picture`

- [ ] **Step 2: Write `static/js/components/RevealComposer.js`.**

```js
import { html, useEffect, useState } from '../ui.js';
import {
  COLORS, FONT, canvasToBlob, coverDraw, fontsReady, freeCanvas, loadImage, roundRect, wrapText,
} from './canvasKit.js';
import { SITE_NAME, siteHost } from './brand.js';
import { money, tierLabel } from './tiers.js';
import { ShareButton } from './ShareButton.js';

const MAX_SIDE = 1600;
const SIZES = { story: [1080, 1920], post: [1080, 1440] };
const PAD = 60;

export function resultLine(reveal) {
  const parts = [reveal.giver_first_name];
  if (reveal.tier) parts.push(tierLabel(reveal.tier));
  // A giver who never picked a ticket has no amount (null): leave that part out.
  if (reveal.amount !== null && reveal.amount !== undefined) parts.push(money(reveal.amount));
  return parts.join(' · ');
}

// The photo as a canvas at most 1600 px on its longer side, or null if this browser can't read it.
async function decodePhoto(file) {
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
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  cleanup();
  return canvas;
}

async function compose(kind, photo, card, reveal) {
  await fontsReady();
  const [W, H] = SIZES[kind];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);

  const art = await loadImage(card.image_url);
  const sticker = await loadImage('/static/img/lofi-sticker.webp');
  const boxW = W - 2 * PAD;
  const boxH = kind === 'story' ? 1180 : 860;

  // Top: the photo, or the card art when there is no photo.
  ctx.save();
  roundRect(ctx, PAD, PAD, boxW, boxH, 40);
  ctx.clip();
  if (photo) coverDraw(ctx, photo, PAD, PAD, boxW, boxH);
  else if (art) coverDraw(ctx, art, PAD, PAD, boxW, boxH);
  else { ctx.fillStyle = COLORS.corgiSoft; ctx.fillRect(PAD, PAD, boxW, boxH); }
  ctx.restore();

  let y = PAD + boxH + 70;
  // With a photo, the card art sits as a small card on the photo's bottom-left corner.
  if (photo && art) {
    const tw = 240;
    const th = 320;
    const tx = PAD + 30;
    const ty = PAD + boxH - th + 60;
    ctx.fillStyle = COLORS.surface;
    roundRect(ctx, tx - 8, ty - 8, tw + 16, th + 16, 24);
    ctx.fill();
    ctx.save();
    roundRect(ctx, tx, ty, tw, th, 18);
    ctx.clip();
    coverDraw(ctx, art, tx, ty, tw, th);
    ctx.restore();
    y += 60;
  }
  if (sticker) ctx.drawImage(sticker, W - PAD - 260, PAD + boxH - 200, 260, 260);

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = `600 36px ${FONT}`;
  ctx.fillText('My Corgift reveal', PAD, y);
  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 64px ${FONT}`;
  y = wrapText(ctx, resultLine(reveal), PAD, y + 80, boxW, 76, 2);
  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = `600 40px ${FONT}`;
  wrapText(ctx, card.persona_name, PAD, y + 60, boxW, 50, 1);
  ctx.fillStyle = COLORS.accent;
  ctx.font = `700 34px ${FONT}`;
  ctx.fillText(`${SITE_NAME} · ${siteHost()}`, PAD, H - PAD);

  const blob = await canvasToBlob(canvas);
  freeCanvas(canvas);
  return blob;
}

export function RevealComposer({ card, reveal }) {
  const [photo, setPhoto] = useState(null);     // a small canvas that stays on the phone
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [blobs, setBlobs] = useState({ story: null, post: null });
  const line = reveal ? resultLine(reveal) : '';

  useEffect(() => {
    if (!card || !reveal) return undefined;
    let live = true;
    setBlobs({ story: null, post: null });
    (async () => {
      const story = await compose('story', photo, card, reveal);   // one at a time
      if (!live) return;
      setBlobs((b) => ({ ...b, story }));
      const post = await compose('post', photo, card, reveal);
      if (live) setBlobs((b) => ({ ...b, post }));
    })().catch(() => { if (live) setError('We couldn’t make the picture. Try again, or skip the photo.'); });
    return () => { live = false; };
  }, [photo, card && card.image_url, line]);

  async function onFile(e) {
    const input = e.currentTarget;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    setError('');
    setBusy(true);
    const canvas = await decodePhoto(file);
    setBusy(false);
    if (!canvas) {
      setError("This photo type doesn't work in this browser. Pick a JPEG or PNG, or take a new photo.");
      return;
    }
    if (photo) freeCanvas(photo);
    setPhoto(canvas);
  }

  function skipPhoto() {
    if (photo) freeCanvas(photo);
    setPhoto(null);
  }

  if (!card || !reveal) return null;
  const text = `My Corgift reveal: ${line} 🐾`;
  return html`
    <section class="composer">
      <h2>Make your reveal picture</h2>
      <p class="composer__note">Add a photo with your gift if you like. It stays on your phone and is never uploaded.</p>
      <div class="composer__actions">
        <label class="btn btn--primary">
          ${photo ? 'Change photo' : 'Add a photo'}
          <input type="file" accept="image/*" class="sr-only" onChange=${onFile} />
        </label>
        ${photo ? html`<button type="button" class="btn btn--ghost" onClick=${skipPhoto}>Skip photo</button>` : null}
      </div>
      ${busy ? html`<p class="composer__note" aria-live="polite">Reading your photo…</p>` : null}
      ${error ? html`<p class="composer__error" role="alert">${error}</p>` : null}
      <div class="composer__outputs">
        <div class="composer__output">
          <h3>Story (9:16)</h3>
          <${ShareButton} blob=${blobs.story} text=${text} filename="corgift-reveal-story.jpg" kind="reveal" />
        </div>
        <div class="composer__output">
          <h3>Post (3:4)</h3>
          <${ShareButton} blob=${blobs.post} text=${text} filename="corgift-reveal-post.jpg" kind="reveal" />
        </div>
      </div>
    </section>`;
}
```

- [ ] **Step 3: Add it to the dev gallery.** In `static/dev.html`, after the `import { CardShare } ...` line add:

```js
import { RevealComposer } from '/static/js/components/RevealComposer.js';
```

and before the closing `<p style="height: 600px">` line add:

```js
    <section><h2>RevealComposer</h2><${RevealComposer} card=${card} reveal=${{ giver_first_name: 'Lily', tier: 'silver', amount: 45 }} /></section>
    <section><h2>RevealComposer, giver never picked a ticket</h2><${RevealComposer} card=${card} reveal=${{ giver_first_name: 'Sam', tier: null, amount: null }} /></section>
```

- [ ] **Step 4: Add it to the barrel and run the tests.** In `static/js/components/index.js`, after the line `export { ShareButton } from './ShareButton.js';` add:

```js
export { RevealComposer } from './RevealComposer.js';
```

  In `tests/test_components_index.py`, add `"RevealComposer"` to the `COMPONENTS` set. Run `.venv/bin/python -m pytest tests/test_frontend_safety.py tests/test_components_index.py -q`. Expected: all pass.

- [ ] **Step 5: Check it by hand** at `http://localhost:8000/static/dev.html` and on phones (after a deploy):
  - without a photo: two pictures appear (tall and 3:4) with the card art, the sticker, "Lily · 🥈 Silver Corgi · $45", "Gym Rat" and the address; the second example shows just "Sam", with no tier and no "$";
  - add a big iPhone photo (HEIC, 12–48 MP) in iPhone Safari: it works and the tab doesn't reload; in Android Chrome, a HEIC file shows the "doesn't work in this browser" message and "Skip photo" still gives pictures;
  - DevTools → Network while adding a photo: **no request** carries the photo;
  - "Save or share" on each picture opens the share sheet on phones and downloads on desktop.

- [ ] **Step 6: Commit and tell C.**

```bash
git add static/js/components/RevealComposer.js static/js/components/index.js static/dev.html tests/test_components_index.py
git commit -m "Add the reveal picture maker: photo, card, sticker and result line, made on the phone"
```

  Message to C: "Reveal screen (V2): `RevealComposer` is in the barrel (`/static/js/components/index.js`). After `POST /reveal` returns `reveal`, render `<${RevealComposer} card=${reveal.card} reveal=${reveal} />`. `reveal.amount` can be `null` (the giver never picked a ticket); the component leaves the amount out, so show the rest of your reveal screen without it too."

---

### Task D7: Email sender (P1, ~30 min)

**Files:**
- Create: `src/notify/__init__.py` (empty), `src/notify/email.py`
- Test: `tests/test_email.py`

Gmail SMTP over SSL with the team's Gmail account and an app password (`GMAIL_USER`, `GMAIL_APP_PASSWORD` in `.env` and on Cloud Run; A's `src/config.py` reads them as optional). Every email has a plain-text part and a simple HTML part; every value in the HTML is escaped (typed exchange and first names). One message per person, one address in `To`. Logs never hold addresses, names or bodies.

- [ ] **Step 1: Branch.** `git switch main && git pull && git switch -c <your-name>/email`

- [ ] **Step 2: Write the failing tests** `tests/test_email.py`:

```python
"""Email building and sending, with a fake SMTP server (no network)."""
import pytest

from src import config
from src.notify import email


def test_render_escapes_typed_text_in_html_and_keeps_plain_text():
    text, page = email.render(['Your exchange: 4th <a href="x">Floor</a>'],
                              link="https://corgift.test/x/abcdefghjk")
    assert '4th <a href="x">Floor</a>' in text
    assert "https://corgift.test/x/abcdefghjk" in text
    assert "&lt;a href=&quot;x&quot;&gt;" in page
    assert '<a href="x">' not in page


def test_sealed_lines_come_after_spoiler_space():
    text, page = email.render(["Hi Ana,"], sealed=["Your giver was Ben."])
    assert text.index("Spoiler space") < text.index("Your giver was Ben.")
    assert page.index("Spoiler space") < page.index("Your giver was Ben.")


class FakeSMTP:
    instances = []

    def __init__(self, host, port, context=None, timeout=None):
        self.host, self.port, self.sent, self.logins = host, port, [], []
        FakeSMTP.instances.append(self)

    def login(self, user, password):
        self.logins.append(user)

    def send_message(self, msg):
        self.sent.append(msg)

    def quit(self):
        pass


@pytest.fixture
def gmail(monkeypatch):
    FakeSMTP.instances = []
    monkeypatch.setattr(config, "GMAIL_USER", "team@gmail.com", raising=False)
    monkeypatch.setattr(config, "GMAIL_APP_PASSWORD", "app-password", raising=False)
    monkeypatch.setattr(email.smtplib, "SMTP_SSL", FakeSMTP)


def mail(to="ana@example.com"):
    text, page = email.render(["Hello"])
    return email.Mail(key="k1", to=to, kind="gift", subject="Your Corgift reveal is ready 🎁",
                      text=text, html=page)


def test_sender_logs_in_once_and_sends_one_message_per_person(gmail):
    with email.GmailSender() as sender:
        sender.send(mail("ana@example.com"))
        sender.send(mail("ben@example.com"))
    [smtp] = FakeSMTP.instances
    assert (smtp.host, smtp.port) == ("smtp.gmail.com", 465)
    assert smtp.logins == ["team@gmail.com"]
    assert [m["To"] for m in smtp.sent] == ["ana@example.com", "ben@example.com"]
    first = smtp.sent[0]
    assert first["Subject"] == "Your Corgift reveal is ready 🎁"
    assert "team@gmail.com" in first["From"]
    assert {p.get_content_type() for p in first.iter_parts()} == {"text/plain", "text/html"}


def test_sender_does_not_connect_when_nothing_is_sent(gmail):
    with email.GmailSender():
        pass
    assert FakeSMTP.instances == []


def test_not_configured_without_both_settings(monkeypatch):
    monkeypatch.setattr(config, "GMAIL_USER", "team@gmail.com", raising=False)
    monkeypatch.setattr(config, "GMAIL_APP_PASSWORD", "", raising=False)
    assert email.is_configured() is False
```

- [ ] **Step 3: Run them to see them fail.** `.venv/bin/python -m pytest tests/test_email.py -q`. Expected: collection error `ModuleNotFoundError: No module named 'src.notify'`.

- [ ] **Step 4: Create `src/notify/__init__.py`** (empty file) **and write `src/notify/email.py`:**

```python
"""Email through the team's Gmail account (N2). Needs GMAIL_USER and GMAIL_APP_PASSWORD
(a Google app password, not the account password). Gmail allows about 500 emails a day."""
from __future__ import annotations

import html as html_lib
import smtplib
import ssl
from dataclasses import dataclass
from email.message import EmailMessage
from email.utils import formataddr

import certifi

from .. import config

FOOTER = ("You get this because you joined a gift exchange on Corgift. To have your data "
          "deleted, reply to this email.")


@dataclass(frozen=True)
class Mail:
    key: str          # the outbox key: one email per key, ever
    to: str
    kind: str         # "name", "gift", "sealed" or "budget" (A12's kinds, plus D11's budget mail)
    subject: str      # never a name or an amount (lock screens show subjects)
    text: str
    html: str


def is_configured() -> bool:
    return bool(getattr(config, "GMAIL_USER", "") and getattr(config, "GMAIL_APP_PASSWORD", ""))


def render(lines: list[str], link: str | None = None, link_label: str = "Open Corgift",
           sealed: list[str] | None = None) -> tuple[str, str]:
    """Plain text and simple HTML for the same message. Every value is escaped in the HTML."""
    esc = html_lib.escape
    text = list(lines)
    body = [f'<p style="margin:0 0 14px">{esc(line)}</p>' for line in lines]
    if link:
        text += ["", f"{link_label}: {link}"]
        body.append(f'<p style="margin:20px 0"><a href="{esc(link, quote=True)}" '
                    'style="background:#B4541A;color:#FFFFFF;padding:12px 20px;border-radius:999px;'
                    f'text-decoration:none;font-weight:600">{esc(link_label)}</a></p>')
    if sealed:
        text += ["", "Spoiler space below. Scroll down only on your gift day."] + [""] * 30 + sealed
        body.append('<p style="margin:0 0 1400px">Spoiler space below. Scroll down only on your '
                    'gift day.</p>')
        body += [f'<p style="margin:0 0 14px"><strong>{esc(line)}</strong></p>' for line in sealed]
    text += ["", "-- Lofi 🐾", FOOTER]
    body.append(f'<p style="margin:28px 0 0;color:#7A6555;font-size:13px">{esc(FOOTER)}</p>')
    page = ('<!doctype html><html><body style="margin:0;padding:24px;background:#FFF8EE;'
            'color:#3B2A20;font:16px/1.5 -apple-system,Segoe UI,Roboto,Arial,sans-serif">'
            + "".join(body) + "</body></html>")
    return "\n".join(text), page


def build_message(mail: Mail) -> EmailMessage:
    msg = EmailMessage()
    msg["From"] = formataddr(("Lofi from Corgift", config.GMAIL_USER))
    msg["To"] = mail.to
    msg["Subject"] = mail.subject
    msg.set_content(mail.text)
    msg.add_alternative(mail.html, subtype="html")
    return msg


class GmailSender:
    """One SMTP connection for a whole tick, opened only when the first email goes out."""

    def __init__(self) -> None:
        self._smtp: smtplib.SMTP_SSL | None = None

    def __enter__(self) -> "GmailSender":
        return self

    def __exit__(self, *exc) -> None:
        if self._smtp is not None:
            try:
                self._smtp.quit()
            except (smtplib.SMTPException, OSError):
                pass
            self._smtp = None

    def _connect(self) -> smtplib.SMTP_SSL:
        context = ssl.create_default_context(cafile=certifi.where())
        smtp = smtplib.SMTP_SSL("smtp.gmail.com", 465, context=context, timeout=20)
        smtp.login(config.GMAIL_USER, config.GMAIL_APP_PASSWORD)
        return smtp

    def send(self, mail: Mail) -> None:
        if not is_configured():
            raise RuntimeError("Email is not set up (GMAIL_USER, GMAIL_APP_PASSWORD).")
        message = build_message(mail)
        if self._smtp is None:
            self._smtp = self._connect()
        try:
            self._smtp.send_message(message)
        except smtplib.SMTPServerDisconnected:
            self._smtp = self._connect()
            self._smtp.send_message(message)
```

- [ ] **Step 5: Run the tests.** `.venv/bin/python -m pytest tests/test_email.py -q`. Expected: `5 passed`.

- [ ] **Step 6: Set up the account (a human, once).** Create or pick the team Gmail account, turn on 2-step verification, create an app password (Google Account → Security → App passwords), and put `GMAIL_USER=<address>` and `GMAIL_APP_PASSWORD=<16 letters, no spaces>` in each deployer's `.env` (never in a tracked file; share it the way the team shares other keys).

- [ ] **Step 7: Commit.** Add the code map row `` | `src/notify/` | Emails, the hourly tick, the Dec 3 wrap-up, spend warnings | D | `` to `AGENTS.md`.

```bash
git add src/notify/__init__.py src/notify/email.py tests/test_email.py AGENTS.md
git commit -m "Add the Gmail email sender with plain-text and escaped HTML parts"
```


---

### Task D8: Hourly tick: name reveals, "reveal ready" and the Dec 3 wrap-up (P1, ~120 min)

**Files:**
- Create: `src/notify/tick.py`
- Replace: `src/routes/internal.py` (A15's stub)
- Uses after A13 and A15 merge (A owns, unchanged by D): `src/store/*` (`release_outbox`, Task A13); `src/main.py` (A registers `internal.router` in Task A15)
- Uses (A owns, unchanged): `src/domain/reveals.py` (Task A12), `src/domain/dates.py` (Task A3)
- Test: `tests/test_tick.py`, `tests/test_internal.py`

**One source of truth for timing.** What is due, and when, is decided only by A's `src/domain/reveals.py` (Task A12), built on `src/domain/dates.py` (A3). The tick calls the three lists on every run, in A's order, and sends exactly what they return, using each item's `key` as the outbox key. It has no date rules of its own. If D thinks an email should go at another time, that's a change to A's lists, not to `tick.py`.
- **name** (`due_name_reveals`, key `name:{exchange}:{giver}`): to each giver once their recipient's name reveal has passed (in person: 8:00 AM on the due date; by mail: 7 days before; capped at Dec 3, 8:00 AM PT, so the Dec 3 early names come from this same list). The body has the recipient's first name, the giver's amount (left out when `None`, a giver who never picked a ticket) and the due date, because a signed-out giver must be able to act on the email alone (edge case dates 13).
- **gift**, the "reveal ready" email (`due_gift_day_reveals`, key `gift:{exchange}:{recipient}`): to each recipient whose due date is Dec 3 or earlier, from 8:00 AM on that day: "your reveal is ready" with a link only. No giver name, tier or amount.
- **sealed** (`due_wrap_up`, key `sealed:{exchange}:{recipient}`): from Dec 3, 8:00 AM PT (`WRAP_UP_AT`), to each recipient whose due date is later: the reveal (giver's first name, tier, amount) below a long spoiler space, subject "Don't open until <date>".
- **Never twice:** each email is claimed with `store.claim_outbox` under A's key before sending; a failed send releases the claim so the next run retries. Items stay due after their time, so a late or missed tick still sends them. Keys don't contain dates, so a gift day moved after the draw never sends a second name email.
- **Sending limits (D's, not timing rules):** at most 450 emails a day (Gmail allows about 500), 100 per run, names first; after 3 failures in a row the run stops.
- **Privacy:** subjects never hold names or amounts; one person per message; logs hold only the email kind and the error type; the endpoint answers counts only. Opening the app never sends mail.

- [ ] **Step 1: Branch.** `git switch main && git pull && git switch -c <your-name>/tick`

- [ ] **Step 2: Check that A13 and A15 are on `main`.** D8 calls `store.release_outbox(key)`, which A adds in Task A13 (the code is in A's file), and A registers `internal.router` in Task A15. Run `.venv/bin/python -c "from src.store.memory import MemoryStore; MemoryStore().release_outbox('k')"`: no error means A13 is in. If it isn't merged yet, tell A; don't add store code in D's branch.

- [ ] **Step 3: Write the failing tests** `tests/test_tick.py`. No stand-ins: every test runs `run_tick` on a `MemoryStore` with A's real `src/domain/dates.py` and `src/domain/reveals.py`, so the tick can't drift from A's rules. The first test checks that the tick sends exactly the items A's three lists return, under their keys:

```python
"""The hourly email sweep: who gets what, when, and never twice.

No stand-ins: every test runs run_tick on a MemoryStore with A's real rules
(src/domain/dates.py and src/domain/reveals.py), so the tick can't drift from them.
"""
from datetime import date, datetime, timedelta, timezone

from src.domain.dates import WRAP_UP_AT, at_local
from src.domain.reveals import due_gift_day_reveals, due_name_reveals, due_wrap_up
from src.models import ExchangeDoc, MemberDoc, TicketView
from src.notify import tick
from src.notify.tick import run_tick
from src.store.base import DrawResult
from src.store.memory import MemoryStore

T0 = datetime(2026, 11, 8, 12, tzinfo=timezone.utc)
TZ = "America/New_York"
LOOP = {"ana": "ben", "ben": "cy", "cy": "ana"}       # giver -> recipient


def morning(day: date) -> datetime:
    return at_local(day, 8, TZ)


def make_store(gift_day=date(2026, 11, 20), style="in_person", no_ticket=()):
    store = MemoryStore()
    ex = ExchangeDoc(id="abcdefghjk", name="4th <b>Floor</b>", occasion="custom",
                     custom_occasion="Mia's farewell", gift_day=gift_day, timezone=TZ, style=style,
                     budget_mode="lucky", floor=20, organizer_uid="ana",
                     organizer_first_name="Ana", created_at=T0)
    store.create_exchange(ex, MemberDoc(uid="ana", first_name="Ana", email="ana@example.com",
                                        joined_at=T0))
    for uid in ("ben", "cy"):
        store.join(ex.id, MemberDoc(uid=uid, first_name=uid.title(), email=f"{uid}@example.com",
                                    joined_at=T0), 16)

    def plan(exchange, members):
        drawn = exchange.model_copy(update={"status": "drawn", "drawn_at": T0, "ladder": "spicy"})
        return DrawResult(exchange=drawn, members=[
            m.model_copy(update={"in_draw": True, "recipient_uid": LOOP[m.uid]} | (
                {"amount": None, "ticket": None} if m.uid in no_ticket
                else {"amount": 45, "ticket": TicketView(tier="silver", amount=45)}))
            for m in members])

    store.draw(ex.id, plan)
    return store


class Outbox:
    def __init__(self, fail_first: int = 0):
        self.sent, self.fail_first = [], fail_first

    def __call__(self, mail):
        if self.fail_first:
            self.fail_first -= 1
            raise OSError("smtp down")
        self.sent.append(mail)


def tick_at(store, now, outbox):
    return run_tick(store, now, outbox, app_url="https://corgift.test")


def test_sends_exactly_what_the_reveal_lists_say_with_their_keys():
    store, out = make_store(), Outbox()
    now = morning(date(2026, 11, 20)) + timedelta(minutes=17)
    expected = ([m.key for m in due_name_reveals(store, now)]
                + [m.key for m in due_gift_day_reveals(store, now)]
                + [m.key for m in due_wrap_up(store, now)])
    assert len(expected) == 6
    tick_at(store, now, out)
    assert [m.key for m in out.sent] == expected
    assert {m.key for m in out.sent} == ({f"name:abcdefghjk:{u}" for u in LOOP}
                                         | {f"gift:abcdefghjk:{u}" for u in LOOP})


def test_in_person_names_and_ready_emails_go_out_on_the_morning_once():
    store, out = make_store(), Outbox()
    now = morning(date(2026, 11, 20)) + timedelta(minutes=17)
    assert tick_at(store, now, out) == {"sent": 6, "failed": 0, "capped": False}
    assert [m.kind for m in out.sent] == ["name"] * 3 + ["gift"] * 3
    to_ana = next(m for m in out.sent if m.kind == "name" and m.to == "ana@example.com")
    assert "is Ben." in to_ana.text and "$45" in to_ana.text
    assert "Ben" not in to_ana.subject and "45" not in to_ana.subject
    assert "&lt;b&gt;Floor&lt;/b&gt;" in to_ana.html and "<b>Floor</b>" not in to_ana.html
    assert tick_at(store, now + timedelta(hours=1), out)["sent"] == 0      # never twice
    assert store.get_runtime()["mail_count"] == 6


def test_nothing_is_sent_before_its_time():
    store, out = make_store(), Outbox()
    assert tick_at(store, morning(date(2026, 11, 20)) - timedelta(minutes=1), out)["sent"] == 0
    assert out.sent == []


def test_a_late_tick_still_sends():
    store, out = make_store(), Outbox()
    assert tick_at(store, morning(date(2026, 11, 20)) + timedelta(days=3), out)["sent"] == 6


def test_ready_email_carries_no_secrets():
    store, out = make_store(), Outbox()
    tick_at(store, morning(date(2026, 11, 20)), out)
    ready_for_ben = next(m for m in out.sent if m.kind == "gift" and m.to == "ben@example.com")
    for secret in ("Ana", "45", "Silver"):
        assert secret not in ready_for_ben.text and secret not in ready_for_ben.subject
    assert "https://corgift.test/x/abcdefghjk" in ready_for_ben.text


def test_mailing_exchange_sends_names_a_week_early():
    store, out = make_store(style="mailing"), Outbox()
    tick_at(store, morning(date(2026, 11, 13)) + timedelta(minutes=5), out)
    assert [m.kind for m in out.sent] == ["name"] * 3


def test_giver_without_a_ticket_gets_no_amount_line():
    store, out = make_store(no_ticket=("ana",)), Outbox()
    tick_at(store, morning(date(2026, 11, 20)), out)
    to_ana = next(m for m in out.sent if m.kind == "name" and m.to == "ana@example.com")
    assert "is Ben." in to_ana.text and "gift amount" not in to_ana.text


def test_a_failed_send_is_retried_by_the_next_run():
    store, out = make_store(), Outbox(fail_first=1)
    now = morning(date(2026, 11, 20))
    assert tick_at(store, now, out) == {"sent": 5, "failed": 1, "capped": False}
    assert tick_at(store, now + timedelta(hours=1), out)["sent"] == 1
    assert len({m.key for m in out.sent}) == 6


def test_daily_cap_stops_sending_and_keeps_the_rest_for_later(monkeypatch):
    monkeypatch.setattr(tick, "DAILY_CAP", 2)
    store, out = make_store(), Outbox()
    now = morning(date(2026, 11, 20))
    assert tick_at(store, now, out) == {"sent": 2, "failed": 0, "capped": True}
    assert [m.kind for m in out.sent] == ["name", "name"]          # names first
    assert tick_at(store, now + timedelta(hours=1), out)["sent"] == 0
    assert tick_at(store, now + timedelta(days=1), out)["sent"] == 2


def test_wrap_up_sends_early_names_and_sealed_reveals_for_later_gift_days():
    store, out = make_store(gift_day=date(2026, 12, 25), no_ticket=("cy",)), Outbox()
    assert tick_at(store, WRAP_UP_AT - timedelta(minutes=1), out)["sent"] == 0
    tick_at(store, WRAP_UP_AT + timedelta(minutes=17), out)
    assert [m.kind for m in out.sent] == ["name"] * 3 + ["sealed"] * 3
    sealed_for_ben = next(m for m in out.sent if m.kind == "sealed" and m.to == "ben@example.com")
    assert sealed_for_ben.subject == "Don't open until Dec 25 🎁 Your Corgift reveal"
    assert sealed_for_ben.text.index("Spoiler space") < sealed_for_ben.text.index("giver was Ana")
    assert "🥈 Silver Corgi · $45" in sealed_for_ben.text
    sealed_for_ana = next(m for m in out.sent if m.kind == "sealed" and m.to == "ana@example.com")
    assert "giver was Cy." in sealed_for_ana.text and "$" not in sealed_for_ana.text  # never picked
    name_for_ana = next(m for m in out.sent if m.kind == "name" and m.to == "ana@example.com")
    assert "wraps up on Dec 3" in name_for_ana.text
    out.sent.clear()
    tick_at(store, morning(date(2026, 12, 25)), out)
    assert out.sent == []                    # no second name and no "ready" after a sealed one
```

  and `tests/test_internal.py`:

```python
"""The hourly tick endpoint: refused without the secret, counts only with it."""
from datetime import datetime, timezone

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from src import config
from src.routes import internal
from src.store.memory import MemoryStore

NOW = datetime(2026, 11, 20, 13, 17, tzinfo=timezone.utc)


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(config, "TICK_SECRET", "s3cret-for-tests", raising=False)
    monkeypatch.setattr(config, "GMAIL_USER", "", raising=False)
    monkeypatch.setattr(config, "GMAIL_APP_PASSWORD", "", raising=False)
    app = FastAPI()
    app.state.store = MemoryStore()
    app.state.clock = lambda: NOW
    app.include_router(internal.router)
    with TestClient(app) as c:
        c.store = app.state.store
        yield c


def test_tick_is_refused_without_the_right_secret(client):
    assert client.post("/internal/tick").status_code == 403
    assert client.post("/internal/tick", headers={"X-Tick-Secret": "wrong"}).status_code == 403


def test_tick_is_refused_when_no_secret_is_set(client, monkeypatch):
    monkeypatch.setattr(config, "TICK_SECRET", "", raising=False)
    assert client.post("/internal/tick", headers={"X-Tick-Secret": ""}).status_code == 403


def test_tick_with_the_secret_answers_counts_only(client):
    r = client.post("/internal/tick", headers={"X-Tick-Secret": "s3cret-for-tests"})
    assert r.status_code == 200
    assert r.json() == {"sent": 0, "failed": 0, "capped": False, "email": False}
    assert client.store.get_runtime()["last_tick_at"] == NOW.isoformat()
```

- [ ] **Step 4: Run them to see them fail.** `.venv/bin/python -m pytest tests/test_tick.py tests/test_internal.py -q`. Expected: collection errors `ModuleNotFoundError: No module named 'src.notify.tick'` and `ImportError: cannot import name 'internal' from 'src.routes'`. (If instead it says `No module named 'src.domain.reveals'`, A12 isn't on `main` yet: pull once it merges; don't write your own copy.)

- [ ] **Step 5: Write `src/notify/tick.py`:**

```python
"""The hourly sweep (P1): sends the emails that are due, each one at most once.

GitHub Actions calls POST /internal/tick every hour (src/routes/internal.py). Opening the app
never sends mail. Which emails are due, and when, is decided only by A's src/domain/reveals.py
(Task A12); this file only writes and sends them, in this order:
  name    due_name_reveals: to a giver, their recipient's first name, amount and due date (H4).
          Also the Dec 3 early names, because A caps the name reveal at the wrap-up.
  ready   due_gift_day_reveals: to a recipient on their due date, "your reveal is ready" (V1)
  sealed  due_wrap_up: Dec 3, to recipients whose due date is later, the reveal below spoiler space
Each email uses the outbox key A's item carries, so it goes out once even when runs overlap.
"""
from __future__ import annotations

import logging
from datetime import date, datetime
from typing import Callable

from ..domain.reveals import (GiftDayMail, NameRevealMail, SealedRevealMail,
                              due_gift_day_reveals, due_name_reveals, due_wrap_up)
from ..models import OutboxDoc
from .email import Mail, render

log = logging.getLogger("corgift.tick")

DAILY_CAP = 450              # Gmail allows about 500 a day; the rest is for the team
PER_RUN_CAP = 100            # keeps one run well inside Cloud Run's request time limit
MAX_FAILURES_IN_A_ROW = 3    # Gmail is down or refusing: stop, the next run tries again
TIER_LABELS = {"golden": "🏆 Golden Corgi", "silver": "🥈 Silver Corgi",
               "bronze": "🥉 Bronze Corgi", "puppy": "🐾 Puppy"}


def _day(d: date) -> str:
    return f"{d:%A, %B} {d.day}"


def _link(app_url: str, exchange_id: str) -> str:
    return f"{app_url}/x/{exchange_id}"


def name_mail(item: NameRevealMail, app_url: str) -> Mail:
    lines = [f"Hi {item.giver_first_name},",
             f"Your mystery recipient in “{item.exchange_name}” is {item.recipient_first_name}."]
    if item.amount is not None:
        lines.append(f"Your gift amount: ${item.amount}.")
    lines.append(f"Their gift is due {_day(item.due_date)}.")
    if item.after_wrap_up:        # A12 decides this; the tick has no date rules of its own
        lines.append("Corgift wraps up on Dec 3, so this is Lofi's last email about it.")
    lines.append("Keep it secret until the gift day!")
    text, page = render(lines, _link(app_url, item.exchange_id))
    return Mail(key=item.key, to=item.to, kind="name",
                subject="Lofi has your mystery recipient's name 🐾", text=text, html=page)


def ready_mail(item: GiftDayMail, app_url: str) -> Mail:
    lines = [f"Hi {item.first_name},",
             f"It's gift day for “{item.exchange_name}”.",
             "Open Corgift and tap “I got my gift, reveal!” to see who gave to you."]
    text, page = render(lines, _link(app_url, item.exchange_id), link_label="Open my reveal")
    return Mail(key=item.key, to=item.to, kind=item.kind,
                subject="Your Corgift reveal is ready 🎁", text=text, html=page)


def sealed_mail(item: SealedRevealMail, app_url: str) -> Mail:
    due = item.due_date
    lines = [f"Hi {item.first_name},",
             "Corgift wraps up on Dec 3, so Lofi is sending your gift-day reveal for "
             f"“{item.exchange_name}” now, sealed.",
             f"Please don't scroll down until {_day(due)}."]
    sealed = [f"Your giver was {item.giver_first_name}."]
    if item.tier and item.amount is not None:
        sealed.append(f"They drew {TIER_LABELS.get(item.tier, '')} · ${item.amount}.")
    elif item.amount is not None:
        sealed.append(f"Their gift amount was ${item.amount}.")
    text, page = render(lines, _link(app_url, item.exchange_id), sealed=sealed)
    return Mail(key=item.key, to=item.to, kind="sealed",
                subject=f"Don't open until {due:%b} {due.day} 🎁 Your Corgift reveal",
                text=text, html=page)


def due_mails(store, now: datetime, app_url: str) -> list[Mail]:
    """Every email A's lists say is due now, names first. The outbox skips ones already sent."""
    return ([name_mail(i, app_url) for i in due_name_reveals(store, now)]
            + [ready_mail(i, app_url) for i in due_gift_day_reveals(store, now)]
            + [sealed_mail(i, app_url) for i in due_wrap_up(store, now)])


def run_tick(store, now: datetime, send: Callable[[Mail], None], *, app_url: str) -> dict:
    """Sends what is due, claiming each email in the outbox first so it goes out once."""
    runtime = store.get_runtime()
    today = now.date().isoformat()
    count = runtime.get("mail_count", 0) if runtime.get("mail_day") == today else 0
    sent = failed = in_a_row = 0
    capped = False
    for mail in due_mails(store, now, app_url):
        if count >= DAILY_CAP or sent >= PER_RUN_CAP:
            capped = True
            break
        if not store.claim_outbox(OutboxDoc(key=mail.key, to=mail.to, kind=mail.kind, sent_at=now)):
            continue                      # sent before (or another run is sending it)
        try:
            send(mail)
        except Exception as e:            # any failure: give it back, the next run retries
            store.release_outbox(mail.key)
            log.warning("email %s not sent: %s", mail.kind, type(e).__name__)
            failed += 1
            in_a_row += 1
            if in_a_row >= MAX_FAILURES_IN_A_ROW:
                break
            continue
        sent += 1
        count += 1
        in_a_row = 0
    store.set_runtime({"mail_day": today, "mail_count": count, "last_tick_at": now.isoformat()})
    return {"sent": sent, "failed": failed, "capped": capped}
```

- [ ] **Step 6: Write `src/routes/internal.py`:**

```python
"""POST /internal/tick: the hourly job (GitHub Actions) asks the app to send due emails.

Outside /api/ on purpose: no sign-in, a shared secret in the X-Tick-Secret header instead.
The answer holds counts only, so the Actions log never shows names or addresses.
"""
from __future__ import annotations

import hmac

from fastapi import APIRouter, Header, Request
from fastapi.responses import JSONResponse

from .. import config
from ..notify import email
from ..notify.tick import run_tick

router = APIRouter()


def _allowed(given: str) -> bool:
    secret = getattr(config, "TICK_SECRET", "") or ""
    return bool(secret) and hmac.compare_digest(given.encode(), secret.encode())


@router.post("/internal/tick")
def internal_tick(request: Request, x_tick_secret: str = Header(default="")):
    if not _allowed(x_tick_secret):
        return JSONResponse({"error": {"code": "FORBIDDEN", "message": "Not allowed."}},
                            status_code=403)
    state = request.app.state
    now = state.clock()
    app_url = (getattr(config, "APP_URL", "") or str(request.base_url)).rstrip("/")
    result = {"sent": 0, "failed": 0, "capped": False, "email": email.is_configured()}
    if email.is_configured():
        with email.GmailSender() as sender:
            result.update(run_tick(state.store, now, sender.send, app_url=app_url))
    else:
        state.store.set_runtime({"last_tick_at": now.isoformat()})
    return result
```

- [ ] **Step 7: Nothing to wire.** A's Task A15 already registers `src/routes/internal.py` (a stub you just replaced) in `create_app()`. The route is outside `/api/`, so `tests/test_smoke.py` needs no change.

- [ ] **Step 8: Run the tests.** `.venv/bin/python -m pytest tests/test_tick.py tests/test_internal.py tests/test_store_memory.py tests/test_reveals_due.py -q`. Expected: all pass (`test_tick.py`: 10 passed). Then `scripts/check.sh`. Expected: `All checks passed.`

- [ ] **Step 9: Check it by hand, locally, with your own address only.** In `.env` set `TICK_SECRET=<any long random string>` (make one with `python3 -c "import secrets; print(secrets.token_urlsafe(32))"`) and the Gmail settings from Task D7. Run the app with the memory store, create an exchange with gift day **tomorrow** (the earliest A's `check_gift_day` allows), join with 3 test accounts whose emails you own, draw, and leave the app running (the memory store forgets everything on restart). Before 8:00 AM tomorrow the curl below answers `"sent":0`. After 8:00 AM tomorrow in the exchange's time zone, run:

```bash
curl -s -X POST -H "X-Tick-Secret: $(grep ^TICK_SECRET= .env | cut -d= -f2-)" http://localhost:8000/internal/tick
```

  Expected after 8:00 AM in the exchange's time zone: `{"sent":6,"failed":0,"capped":false,"email":true}`, and each inbox has one name email and one "reveal ready" email, with no names or amounts in subjects. Run the same curl again: `"sent":0`.

- [ ] **Step 10: Commit.**

```bash
git add src/notify/tick.py src/routes/internal.py tests/test_tick.py tests/test_internal.py
git commit -m "Send name-reveal, reveal-ready and Dec 3 wrap-up emails from an hourly tick, each once"
```

---

### Task D9: The hourly GitHub Actions trigger (P1, ~30 min)

**Files:**
- Create: `.github/workflows/tick.yml`
- Modify: `scripts/deploy.sh` (refuse to deploy without the email and tick settings), `AGENTS.md` (one sentence in hard rule 1)

**Decided by the team:** `TICK_SECRET` is our own random string, not an AISUM key, and it may live as a GitHub Actions encrypted secret, so the hourly job can call the app. It only lets a caller trigger emails that are already due. Step 2 records that in hard rule 1.

- [ ] **Step 1: Branch.** `git switch main && git pull && git switch -c <your-name>/tick-workflow`

- [ ] **Step 2: Add one sentence to hard rule 1 in `AGENTS.md`.** Right after the sentence "Keys live only in `.env` and `.claude/settings.local.json`." (inside rule 1, before "Never put a key in a tracked file"), add:

```markdown
Our own `TICK_SECRET` (it only triggers the hourly emails) may also live in GitHub Actions secrets.
```

  Every other key still lives only in `.env` and `.claude/settings.local.json`.

- [ ] **Step 3: Write `.github/workflows/tick.yml`.** Minute 17, not 0 (GitHub delays runs at the top of the hour). `concurrency` stops two runs overlapping. The secret goes only into a header; `curl` prints the response body, which holds counts only.

```yaml
name: tick

# Every hour, asks the live app to send the emails that are due and to check LLM spend
# (POST /internal/tick, src/notify/tick.py). Scheduled runs use the workflow on main only.
on:
  schedule:
    - cron: "17 * * * *"
  workflow_dispatch:

concurrency:
  group: tick
  cancel-in-progress: false

permissions: {}

jobs:
  tick:
    runs-on: ubuntu-latest
    timeout-minutes: 8
    steps:
      - name: Call /internal/tick
        env:
          APP_URL: ${{ vars.APP_URL }}
          TICK_SECRET: ${{ secrets.TICK_SECRET }}
        run: |
          set -eu
          code=$(curl -sS -o body.json -w '%{http_code}' --max-time 290 -X POST \
            -H "X-Tick-Secret: ${TICK_SECRET}" "${APP_URL}/internal/tick")
          cat body.json
          echo
          [ "$code" = 200 ] || { echo "tick answered HTTP $code" >&2; exit 1; }
```

- [ ] **Step 4: Make deploys refuse a `.env` without the email settings.** Otherwise a teammate whose `.env` lacks them ships a revision that silently stops sending. In `scripts/deploy.sh`, right after the line `[ -f .env ] || { echo ".env is missing: the deploy reads its settings from it." >&2; exit 1; }`, add:

```bash
for key in TICK_SECRET GMAIL_USER GMAIL_APP_PASSWORD; do
  command grep -qE "^$key=.+" .env || {
    echo "$key is missing from .env: the live app would stop sending emails. Ask the team for it." >&2
    exit 1; }
done
```

- [ ] **Step 5: Check the script.** `bash -n scripts/deploy.sh && echo ok`. Expected: `ok`.

- [ ] **Step 6: Commit.** Add the code map row `` | `.github/workflows/tick.yml` | Hourly call to /internal/tick (emails, spend check) | D | `` to `AGENTS.md`.

```bash
git add .github/workflows/tick.yml scripts/deploy.sh AGENTS.md
git commit -m "Call the tick hourly from GitHub Actions; refuse deploys without email settings; allow TICK_SECRET in Actions secrets"
```

- [ ] **Step 7: Set it up (a human with repo admin rights).** GitHub → the repo → Settings → Secrets and variables → Actions (`TICK_SECRET` goes in as an encrypted Actions secret, never in a tracked file):
  - **Variables** → New: `APP_URL` = `https://app-506494140320.us-central1.run.app` (the pinned live URL, no trailing slash);
  - **Secrets** → New: `TICK_SECRET` = the same value as `TICK_SECRET` in the deployers' `.env`.

  Then deploy (Task D5, step 6) so the live app has `TICK_SECRET` and the Gmail settings.

- [ ] **Step 8: Try it once by hand.** GitHub → Actions → tick → Run workflow (on `main`, after the merge). Expected: a green run whose log shows `{"sent":0,...}` (or a count) and never the secret. Hourly runs use about 744 of the 2,000 free Actions minutes a month for a private repo; don't schedule more often.

---

### Task D10: Funnel events (P1, ~40 min)

**Files:**
- Replace: `src/routes/events.py` (A15's stub; A15 already registered it and made `/api/events` public)
- Create: `static/js/components/track.js`
- Modify: `static/js/components/ProductCard.js`, `static/js/components/ShareButton.js`
- Test: `tests/test_events.py`

M1's funnel without storing anything: the page sends an event name (and the exchange id, if any) to a public endpoint, which writes one structured log line. No uids, emails, votes, amounts or product details, ever. Counting happens in Cloud Logging. Public because "link opened" happens before sign-in and `sendBeacon` can't carry a token; it spends nothing (Contract addition 4). A adds `/api/events` to `PUBLIC_API_ROUTES` in `tests/test_smoke.py`, and the overview's privacy rule 7 lists it with the other public endpoints (it returns no fields at all: `204`, empty body).

- [ ] **Step 1: Branch.** `git switch main && git pull && git switch -c <your-name>/funnel-events`

- [ ] **Step 2: Write the failing tests** `tests/test_events.py`:

```python
"""Funnel events: allowlisted names only, one log line, nothing personal."""
import json

from fastapi import FastAPI
from fastapi.testclient import TestClient

from src.routes import events


def client():
    app = FastAPI()
    app.include_router(events.router)
    return TestClient(app)


def logged(capsys):
    return [json.loads(line) for line in capsys.readouterr().out.splitlines() if line.startswith("{")]


def test_known_event_is_logged_with_name_and_exchange_only(capsys):
    r = client().post("/api/events", json={"name": "quiz_finished", "exchange_id": "abcdefghjk"})
    assert r.status_code == 204
    assert logged(capsys) == [{"severity": "INFO", "message": "event quiz_finished",
                               "event": "quiz_finished", "exchange_id": "abcdefghjk"}]


def test_unknown_event_or_odd_id_logs_nothing_personal(capsys):
    c = client()
    assert c.post("/api/events", json={"name": "my_email_is_ana@example.com"}).status_code == 204
    assert c.post("/api/events", json={"name": "voted", "exchange_id": "<script>"}).status_code == 204
    assert logged(capsys) == [{"severity": "INFO", "message": "event voted", "event": "voted",
                               "exchange_id": None}]


def test_overlong_fields_are_refused():
    assert client().post("/api/events", json={"name": "x" * 41}).status_code == 422


def test_event_route_is_public_and_registered():
    from src.main import app
    from tests.test_smoke import PUBLIC_API_ROUTES
    assert "/api/events" in {route.path for route in app.routes}
    assert "/api/events" in PUBLIC_API_ROUTES
```

- [ ] **Step 3: Run them to see them fail.** `.venv/bin/python -m pytest tests/test_events.py -q`. Expected: collection error `ImportError: cannot import name 'events' from 'src.routes'`.

- [ ] **Step 4: Write `src/routes/events.py`:**

```python
"""POST /api/events: funnel events (M1). Public and free: it stores nothing and writes one
log line with the event name and, when given, the exchange id. Never personal data."""
from __future__ import annotations

import json
import re

from fastapi import APIRouter, Response
from pydantic import BaseModel, Field

router = APIRouter()

EVENTS = frozenset({
    "link_opened", "signed_in", "sign_in_closed", "sign_in_error", "exchange_created", "voted",
    "quiz_finished", "card_saved", "card_shared", "draw", "ticket_scratched", "round_requested",
    "question_asked", "buy_link_clicked", "reveal_opened", "reveal_picture_saved",
    "reveal_picture_shared",
})
ID_RE = re.compile(r"^[abcdefghjkmnpqrstuvwxyz23456789]{10}$")


class EventIn(BaseModel):
    name: str = Field(max_length=40)
    exchange_id: str | None = Field(default=None, max_length=10)


@router.post("/api/events", status_code=204)
def record_event(event: EventIn) -> Response:
    if event.name in EVENTS:
        exchange_id = event.exchange_id if event.exchange_id and ID_RE.match(event.exchange_id) else None
        # Cloud Logging reads one JSON object per line as a structured entry.
        print(json.dumps({"severity": "INFO", "message": f"event {event.name}",
                          "event": event.name, "exchange_id": exchange_id}), flush=True)
    return Response(status_code=204)
```

- [ ] **Step 5: Nothing to wire.** A's Task A15 registered `src/routes/events.py` and added `"/api/events"` to `PUBLIC_API_ROUTES` in `tests/test_smoke.py` (public on purpose; the overview's privacy rule 7 lists it). Check that A15 is on `main` before running the tests.

- [ ] **Step 6: Run the tests.** `.venv/bin/python -m pytest tests/test_events.py tests/test_smoke.py -q`. Expected: all pass.

- [ ] **Step 7: Write `static/js/components/track.js`:**

```js
// Funnel events (M1): an event name and, if any, the exchange id. Never anything personal.
// Uses sendBeacon so it still arrives when the page is closing. Never breaks the page.
export function track(name, exchangeId) {
  try {
    const body = JSON.stringify(exchangeId ? { name, exchange_id: exchangeId } : { name });
    const blob = new Blob([body], { type: 'application/json' });
    if (navigator.sendBeacon && navigator.sendBeacon('/api/events', blob)) return;
    fetch('/api/events', {
      method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' },
    }).catch(() => {});
  } catch {
    // tracking is optional
  }
}
```

- [ ] **Step 8: Track buy clicks and shares in D's components.**

  In `static/js/components/ProductCard.js`, add `import { track } from './track.js';` under the other imports, and replace the Buy link line

```js
            ? html`<a class="btn btn--primary" href=${buy} target="_blank" rel="noopener">Buy</a>`
```

  with

```js
            ? html`<a class="btn btn--primary" href=${buy} target="_blank" rel="noopener"
                onClick=${() => track('buy_link_clicked')}>Buy</a>`
```

  In `static/js/components/ShareButton.js`, add `import { track } from './track.js';` under the other imports, change the signature line to

```js
export function ShareButton({ blob, url, text, filename = 'corgift.jpg', kind = 'card' }) {
```

  and in `onShare`, after `setMsg('Shared!');` add `track(kind === 'reveal' ? 'reveal_picture_shared' : 'card_shared');`, and after `setMsg('Saved to your downloads.');` add `track(kind === 'reveal' ? 'reveal_picture_saved' : 'card_saved');`. A cancelled share sheet records nothing.

- [ ] **Step 9: Tell C** which events to send from the pages, with `import { track } from '/static/js/components/track.js'` and the exchange id where there is one: `link_opened` (an `/x/{id}` page loads), `signed_in`, `sign_in_closed` (popup closed without sign-in), `sign_in_error`, `exchange_created`, `voted`, `quiz_finished`, `draw`, `ticket_scratched` (in `ScratchTicket`'s `onRevealed`), `round_requested`, `question_asked`, `reveal_opened`.

- [ ] **Step 10: Commit.** Add the code map row `` | `src/routes/events.py` | POST /api/events: funnel events as log lines (M1) | D | `` to `AGENTS.md`.

```bash
git add src/routes/events.py static/js/components/track.js static/js/components/ProductCard.js static/js/components/ShareButton.js tests/test_events.py AGENTS.md
git commit -m "Record funnel events as log lines with no personal data"
```

- [ ] **Step 11: Read the funnel** (any time after a deploy):

```bash
gcloud logging read 'resource.type="cloud_run_revision" AND jsonPayload.event:*' \
  --project aisum-hackathon-mike --freshness=1d --limit=50000 \
  --format='value(jsonPayload.event)' | sort | uniq -c | sort -rn
```

  Expected: one line per event with its count for the last day, e.g. `42 link_opened`.


---

### Task D11: Spend warnings and the 85% switch (P1, ~40 min)

**Files:**
- Create: `src/notify/spend.py`
- Modify: `src/routes/internal.py`
- Test: `tests/test_spend.py`, `tests/test_internal.py`

Every tick (hourly, which covers M2's "daily") reads the team's LLM budget and spend from the gateway, with the same two free lookups as `python -m src.budget`. At 50% and 80% it emails the team inbox (`GMAIL_USER`) once per level. At 85% it sets `budget_low` in `config/runtime`, which B's `src/limits.py` reads to switch Lofi to the fixed quiz and fixed searches (Q7, G12), and emails the team. It never switches `budget_low` back off: if AISUM raises the budget, a human resets it (DEFAULT, team can override). A failed lookup changes nothing and never stops the reveal emails.

- [ ] **Step 1: Branch.** `git switch main && git pull && git switch -c <your-name>/spend-check`

- [ ] **Step 2: Write the failing tests** `tests/test_spend.py`:

```python
"""Spend warnings (M2): team emails at 50% and 80%, budget_low at 85%, each once."""
from datetime import datetime, timezone

import pytest

from src import config
from src.notify.spend import check_spend
from src.store.memory import MemoryStore

NOW = datetime(2026, 11, 20, 13, tzinfo=timezone.utc)


@pytest.fixture(autouse=True)
def team_inbox(monkeypatch):
    monkeypatch.setattr(config, "GMAIL_USER", "team@gmail.com", raising=False)


def run(store, spent, sent):
    return check_spend(store, NOW, fetch=lambda: (150.0, spent), notify=sent.append)


def test_under_half_does_nothing():
    store, sent = MemoryStore(), []
    assert run(store, 60.0, sent) == {"checked": True, "percent": 40.0}
    assert sent == [] and store.get_runtime()["budget_low"] is False


def test_warnings_go_out_once_per_level():
    store, sent = MemoryStore(), []
    run(store, 80.0, sent)                               # 53.3%
    run(store, 81.0, sent)
    assert [m.subject for m in sent] == ["Corgift: LLM spend passed 50%"]
    run(store, 125.0, sent)                              # 83.3%
    assert [m.key for m in sent] == ["budget_50", "budget_80"]
    assert all(m.to == "team@gmail.com" for m in sent)
    assert store.get_runtime()["budget_low"] is False


def test_85_percent_switches_lofi_to_the_fixed_versions():
    store, sent = MemoryStore(), []
    assert run(store, 130.0, sent)["percent"] == 86.7
    assert store.get_runtime()["budget_low"] is True
    assert [m.key for m in sent] == ["budget_50", "budget_80", "budget_85"]


def test_a_failed_lookup_changes_nothing():
    store, sent = MemoryStore(), []

    def broken():
        raise OSError("gateway down")

    assert check_spend(store, NOW, fetch=broken, notify=sent.append) == {"checked": False}
    assert sent == [] and store.get_runtime()["budget_low"] is False


def test_budget_low_is_set_even_without_email():
    store = MemoryStore()
    check_spend(store, NOW, fetch=lambda: (150.0, 140.0), notify=None)
    assert store.get_runtime()["budget_low"] is True
```

  and replace `tests/test_internal.py` with (the tick now also reports the spend check; the lookup is replaced so tests never reach the network):

```python
"""The hourly tick endpoint: refused without the secret, counts only with it."""
from datetime import datetime, timezone

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from src import config
from src.notify import spend
from src.routes import internal
from src.store.memory import MemoryStore

NOW = datetime(2026, 11, 20, 13, 17, tzinfo=timezone.utc)


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(config, "TICK_SECRET", "s3cret-for-tests", raising=False)
    monkeypatch.setattr(config, "GMAIL_USER", "", raising=False)
    monkeypatch.setattr(config, "GMAIL_APP_PASSWORD", "", raising=False)
    monkeypatch.setattr(spend, "fetch_spend", lambda: (150.0, 30.0))   # no network in tests
    app = FastAPI()
    app.state.store = MemoryStore()
    app.state.clock = lambda: NOW
    app.include_router(internal.router)
    with TestClient(app) as c:
        c.store = app.state.store
        yield c


def test_tick_is_refused_without_the_right_secret(client):
    assert client.post("/internal/tick").status_code == 403
    assert client.post("/internal/tick", headers={"X-Tick-Secret": "wrong"}).status_code == 403


def test_tick_is_refused_when_no_secret_is_set(client, monkeypatch):
    monkeypatch.setattr(config, "TICK_SECRET", "", raising=False)
    assert client.post("/internal/tick", headers={"X-Tick-Secret": ""}).status_code == 403


def test_tick_with_the_secret_answers_counts_only(client):
    r = client.post("/internal/tick", headers={"X-Tick-Secret": "s3cret-for-tests"})
    assert r.status_code == 200
    assert r.json() == {"sent": 0, "failed": 0, "capped": False, "email": False,
                        "spend": {"checked": True, "percent": 20.0}}
    assert client.store.get_runtime()["last_tick_at"] == NOW.isoformat()
```

- [ ] **Step 3: Run them to see them fail.** `.venv/bin/python -m pytest tests/test_spend.py tests/test_internal.py -q`. Expected: `ModuleNotFoundError: No module named 'src.notify.spend'`.

- [ ] **Step 4: Write `src/notify/spend.py`:**

```python
"""LLM spend check (M2), run by the hourly tick. Reads the gateway's budget numbers (the
same free lookups as `python -m src.budget`), warns the team by email at 50% and 80%, and at
85% sets config/runtime budget_low, which switches Lofi to the fixed quiz and searches."""
from __future__ import annotations

import logging
from datetime import datetime
from typing import Callable

import httpx

from .. import config
from ..models import OutboxDoc
from .email import Mail, render

log = logging.getLogger("corgift.spend")

WARN_AT = (50, 80)
LOW_AT = 85


def fetch_spend() -> tuple[float | None, float]:
    """(budget, spent) in dollars for the team's LLM key. Budget is None if none is set."""
    gateway = config.OPENAI_BASE_URL.rstrip("/").removesuffix("/v1")
    headers = {"Authorization": f"Bearer {config.OPENAI_API_KEY}"}
    with httpx.Client(base_url=gateway, headers=headers, timeout=15) as gw:
        key = gw.get("/key/info")
        key.raise_for_status()
        team_id = key.json()["info"].get("team_id")
        team = gw.get("/team/info", params={"team_id": team_id})
        team.raise_for_status()
        info = team.json()["team_info"]
    return info.get("max_budget"), float(info.get("spend") or 0.0)


def _team_mail(level: int, percent: float, spent: float, budget: float) -> Mail:
    lines = [f"Corgift's LLM spend has passed {level}% of the budget: ${spent:.2f} of ${budget:.2f} "
             f"({percent}%)."]
    if level >= LOW_AT:
        lines.append("Lofi has switched to the fixed quiz and fixed gift searches (budget_low).")
    lines.append("Check with `.venv/bin/python -m src.budget`, and tell AISUM early if we need more.")
    text, page = render(lines)
    return Mail(key=f"budget_{level}", to=config.GMAIL_USER, kind="budget",
                subject=f"Corgift: LLM spend passed {level}%", text=text, html=page)


def check_spend(store, now: datetime, fetch: Callable[[], tuple[float | None, float]],
                notify: Callable[[Mail], None] | None) -> dict:
    """Never raises: a failed check must not stop the reveal emails."""
    try:
        budget, spent = fetch()
    except Exception as e:            # network or gateway trouble: try again next hour
        log.warning("spend check failed: %s", type(e).__name__)
        return {"checked": False}
    if not budget:
        return {"checked": True, "percent": None}
    percent = round(100 * spent / budget, 1)
    if percent >= LOW_AT and not store.get_runtime().get("budget_low"):
        store.set_runtime({"budget_low": True})
        log.warning("budget_low switched on at %s%%", percent)
    team = getattr(config, "GMAIL_USER", "")
    for level in (*WARN_AT, LOW_AT):
        if percent < level or notify is None or not team:
            continue
        mail = _team_mail(level, percent, spent, budget)
        if store.claim_outbox(OutboxDoc(key=mail.key, to=team, kind="budget", sent_at=now)):
            try:
                notify(mail)
            except Exception as e:    # give the claim back; the next run tries again
                store.release_outbox(mail.key)
                log.warning("budget email not sent: %s", type(e).__name__)
    return {"checked": True, "percent": percent}
```

- [ ] **Step 5: Replace `src/routes/internal.py` with:**

```python
"""POST /internal/tick: the hourly job (GitHub Actions) asks the app to send due emails
and to check the LLM spend.

Outside /api/ on purpose: no sign-in, a shared secret in the X-Tick-Secret header instead.
The answer holds counts only, so the Actions log never shows names or addresses.
"""
from __future__ import annotations

import hmac

from fastapi import APIRouter, Header, Request
from fastapi.responses import JSONResponse

from .. import config
from ..notify import email, spend
from ..notify.tick import run_tick

router = APIRouter()


def _allowed(given: str) -> bool:
    secret = getattr(config, "TICK_SECRET", "") or ""
    return bool(secret) and hmac.compare_digest(given.encode(), secret.encode())


@router.post("/internal/tick")
def internal_tick(request: Request, x_tick_secret: str = Header(default="")):
    if not _allowed(x_tick_secret):
        return JSONResponse({"error": {"code": "FORBIDDEN", "message": "Not allowed."}},
                            status_code=403)
    state = request.app.state
    now = state.clock()
    app_url = (getattr(config, "APP_URL", "") or str(request.base_url)).rstrip("/")
    result = {"sent": 0, "failed": 0, "capped": False, "email": email.is_configured()}
    with email.GmailSender() as sender:
        notify = sender.send if email.is_configured() else None
        if notify:
            result.update(run_tick(state.store, now, notify, app_url=app_url))
        else:
            state.store.set_runtime({"last_tick_at": now.isoformat()})
        result["spend"] = spend.check_spend(state.store, now, spend.fetch_spend, notify)
    return result
```

- [ ] **Step 6: Run the tests.** `.venv/bin/python -m pytest tests/test_spend.py tests/test_internal.py tests/test_tick.py -q`. Expected: all pass. Then `scripts/check.sh`. Expected: `All checks passed.`

- [ ] **Step 7: Check it by hand** (free: only budget lookups, no model call). Locally with a real `.env`, run the curl from Task D8, step 9. Expected: the answer ends with `"spend":{"checked":true,"percent":<a number>}`, matching `.venv/bin/python -m src.budget`.

- [ ] **Step 8: Commit and tell B.**

```bash
git add src/notify/spend.py src/routes/internal.py tests/test_spend.py tests/test_internal.py
git commit -m "Warn the team at 50% and 80% of the LLM budget and switch Lofi to fixed mode at 85%"
```

  Message to B: "The hourly tick sets `config/runtime` `budget_low: true` at 85% spend. `src/limits.py` reads it with `store.get_runtime()`."

---

## Edge cases

From the 7-angle review, every item that touches D's area. "DEFAULT (team can override)" marks a choice the PRD and overview section 7 don't make.

| Edge case | Handling | Task |
|---|---|---|
| Firestore readable or writable with the public Firebase config by any signed-in user (privacy 2) | Console check with a real user token; 403/401 is good; 200 → #tech-help asks AISUM to deny all client access; only team test data until fixed | D0 |
| NYU or Berkeley school accounts refused at sign-in (mobile-web 3) | Real `@nyu.edu` (and `@berkeley.edu`) sign-in on the live URL; result goes to C, who shows "Use your personal Gmail" if blocked; popup outcomes are M1 events `sign_in_closed` / `sign_in_error` | D0, D10 |
| Forced dark mode spoils the foil, card art and notice (mobile-web 14) | `color-scheme: only light` and `<meta name="color-scheme" content="only light">`; opaque art backgrounds; saved pictures use fixed colors. Light-only is a DEFAULT (team can override) | D1, D3 |
| Slow first open: heavy images, cold start (mobile-web 11, A5) | WebP under 200 KB (tested); fonts with `display=swap`; `--min-instances 1 --cpu-boost` | D1, D5 |
| A card image is missing (8-of-16 cut plan) | `PersonaImage` falls back to a colored block with the type name; the image test can be marked xfail until Nov 10 | D1, D2 |
| Image tool terms (K1) | Read and record Google's generative AI terms before shipping; ASK if unclear; never generated per user; never through AISUM's gateway | D1 |
| Typed text runs as code: names, quiz text, Lofi's words, catalog fields (privacy 8, abuse 1) | htm escapes text; a test fails on `innerHTML` and friends in any frontend file; `click_url` and `image_url` shown only if `http(s)`; server-written tags and emails escape every value; regex replacement can't be hijacked by backslashes | D2, D4, D7 |
| Scratch fights scrolling, pull-to-refresh, swipe-back; stutter; blur; people who can't scratch (mobile-web 8) | Pointer capture, `touch-action: none` on the canvas only, side padding, coarse-grid progress, DPR-sized canvas, auto-reveal at 60%, "Tap to reveal", `aria-live` result, reduced motion, cover fallback if no canvas | D2 |
| Reload after picking a ticket (T3, mobile-web 8) | Server keeps the ticket; C passes `revealed` from `me.ticket` / `PileOut.mine`, so the result shows again and no second pile appears | D2 |
| Pile shows who drew what, or amounts in the network tab (draw-math 3, privacy 5) | `TicketPile` gets only `{index, taken}`; no names, no amounts, no animation tied to a person | D2 |
| Two quick taps send two picks (concurrency 5) | All tickets disabled while `busy`; the server still rejects with `TICKET_TAKEN` / `ALREADY_HAS_TICKET` | D2 |
| Gambling words or "bad luck" framing (T6) | Tier lines are status only ("Someone's getting spoiled", "Small gift, big heart"); no "bet" or "gamble" anywhere | D2 |
| A shared card unmasks the mystery recipient (mobile-web 12, privacy 7) | Overview 7: the giver sees type art and name only; `PersonaFaceCard` has no line, badges or card id; static type art, not a per-member image | D2 |
| Save/share differs by phone; share refused after slow work; downloads land in Files; in-app browsers block both; cancelled shares (mobile-web 9) | Picture made before the tap; share sheet first, download fallback; always a long-press `<img>`; `AbortError` is a quiet cancel; M1 counts only resolved shares | D3, D10 |
| Canvas tainted by images from other sites (mobile-web 10) | `loadImage` draws only same-origin `/static` files; product images never go into pictures | D3, D6 |
| The run.app address printed on cards can't be typed (mobile-web 13) | `SHARE_HOST` in `brand.js`: the live host now, a short forwarding domain later with a one-line change. DEFAULT (team can override) | D3 |
| Public pages: guessable links, indexing, names leaking (privacy 11) | Card pages use the card's own random id (no exchange link); `X-Robots-Tag: noindex, nofollow` and a robots meta tag on `/c/` and `/x/`; invite previews show exchange name, occasion and gift day only, never member names | D4 |
| Public card page carries injected text (abuse 7) | Only stored card fields, escaped; B checks the personal line when the card is made | D4 |
| A stored card has an unknown persona type | Built only by A's `shared_card_out` in `src/views.py`, which falls back to "Gift Personality" and the golden retriever image; D4 has no builder of its own | D4 |
| C blocked waiting for components | D2a puts a stub barrel (`static/js/components/index.js`) with the agreed props on `main` within ~30 min of S0; D2 and D3 swap in the real files behind it | D2a, D2, D3 |
| Malformed ids on public routes | Ids must match the 10-character alphabet before any store read; otherwise 404 | D4 |
| Starter demo routes left live (agent-llm 0, abuse 0) | After deploy, `POST /api/llm/check` must answer 404 | D5 |
| Draw-night burst over AISUM's 8-search team limit (concurrency 10) | `--max-instances 2` (2 × 4 searches); `--concurrency 40` | D5 |
| Cloud Run can't reach Firestore | `/healthz` checked by `deploy.sh`; #tech-help message ready with the service account and the role | D5 |
| A teammate's `.env` ships a revision that stops sending (dates 4) | `deploy.sh` refuses without `TICK_SECRET`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`; `STORE` and `APP_URL` always forced | D5, D9 |
| HEIC, huge photos, memory limits; photo must never be uploaded (mobile-web 10, V2) | `createImageBitmap` then `<img>` decode; clear message and "Skip photo" if both fail; shrink to 1600 px once; one picture at a time; canvases freed; no network call with the photo | D6 |
| Reveal emails to the wrong person or saying too much (privacy 9) | One message per person to the address from their sign-in; no names or amounts in subjects; "ready" email has a link only; email links are the exchange page, which needs sign-in | D7, D8 |
| Emails sent twice or never: late or overlapping cron runs, failed sends, Gmail's cap (dates 4, concurrency 12) | A's fixed key per email (A12) claimed in the outbox; items stay due, so a late or missed run still sends; failed sends released and retried; `concurrency: tick`; sweep runs inside the request; 450/day and 100/run caps, names first; minute 17; `workflow_dispatch` for tests | D8, D9 |
| Gift day moved after the draw sends a second name email (dates 2) | Outbox keys have no date, so each kind goes once | D8 |
| Gift days after Dec 3 (dates 5, abuse 4) | Dec 3 8:00 AM PT (`WRAP_UP_AT`): early names to givers and sealed reveal emails to recipients, from A's `due_name_reveals` and `due_wrap_up`; no later "ready" email (A's `due_gift_day_reveals` stops at Dec 3) | D8 |
| Tick and app disagree on when something is due | One source of truth: the tick sends only what A's `src/domain/reveals.py` returns, with A's keys; `tests/test_tick.py` runs `run_tick` with A's real functions, no stand-ins | D8 |
| Signed out by reveal day; in-app browser dead end (dates 13) | The name email carries the name, amount and due date in the body; the sealed email carries the reveal. The "ready" email carries only a link, as the team asked; the app's own page shows the reveal after sign-in. DEFAULT (team can override) | D8 |
| Giver never scratched (dates 12) | Name email leaves out the amount; sealed email leaves out tier and amount when the amount is `None`; the reveal picture's result line skips a `null` amount | D6, D8 |
| Unknown time zone | A checks the zone at creation (`valid_timezone`) and owns every time rule in `dates.py`; the tick has no time code of its own | D8 |
| Secrets in logs (privacy 12) | Tick and spend logs hold only email kind and error type; `/internal/tick` and the Actions log show counts only; events log only a name and an exchange id | D8, D10, D11 |
| `TICK_SECRET` in GitHub Actions secrets vs hard rule 1 | Decided by the team: allowed as an encrypted Actions secret; D9 adds one sentence saying so to hard rule 1 in `AGENTS.md`; constant-time compare; refused when the secret is unset | D8, D9 |
| Spend runs ahead of budget (agent-llm 5) | Team emails at 50% and 80%, `budget_low` at 85%, each once; failed lookups change nothing | D11 |

## Done checklist

| PRD ID | What D delivers | Task |
|---|---|---|
| A1 (support) | School-account sign-in tested and reported | D0 |
| A5 | Small images, `display=swap` fonts, warm instance, 48 px touch targets | D1, D2, D5 |
| K1 | 16 pre-made card images of Lofi in one style, terms checked | D1 |
| K3 | Card: mostly image, type name, MBTI/zodiac badges, personal line, Corgift name and address | D2, D3 |
| K4 | Save the card as a 3:4 image or share a link; public card page with preview tags | D3, D4 |
| K5 | Public card shows only type, MBTI, zodiac and the personal line | D4 |
| C3 (display) | `LadderPicker` read-only view of the three ladders | D2 |
| J2 (UI) | `LadderPicker` vote control with private ticks | D2 |
| T4 | Scratch-off with tier and amount, four tier styles | D2 |
| T6 | Status-only tier wording | D2 |
| G5 | `ProductCard`: image, name, brand, price, reason, `click_url` unchanged in a new tab | D2 |
| H1 (giver view) | `PersonaFaceCard`: recipient's type art and name only | D2 |
| Overview S2 | First real deploy on Firestore, health check, phone script | D5 |
| V2 | Reveal picture, 9:16 and 3:4, made on the phone, photo never uploaded | D6 |
| N2 | Name-reveal and gift-day emails from the Google sign-in address | D7, D8, D9 |
| H4 (email) | Name reveal emailed at the name reveal time | D8 |
| Overview 7 (Dec 3) | Early names and sealed reveal emails at 8:00 AM PT on Dec 3 | D8 |
| M1 | Funnel events as log lines, no personal data | D10 |
| M2 | Spend warnings at 50% and 80%; 85% switch to fixed mode | D11 |
