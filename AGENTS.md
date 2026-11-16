# AGENTS.md — read this first

The shared brief for every coding agent on this repo: Claude Code, Codex and Cursor all read
this file. Keep it short and true. If something here is wrong or out of date, fix it in the
same change that proves it wrong.

## What this is

Team JWM's entry for the AISUM Hackathon 2026: an AI agent built on AISUM's product-search
tools (over MCP) and AISUM's LLM gateway. A FastAPI backend (`src/`), a plain-JS frontend
(`static/`), Google sign-in through Firebase, hosted on Cloud Run.

- What we're building: [docs/PRODUCT.md](docs/PRODUCT.md), the product requirements (PRD).
- How AISUM's tools behave: [docs/aisum-api.md](docs/aisum-api.md).
- How we win: the number of different Google accounts that sign in between
  **Nov 8, 1:00 PM PT and Dec 3, 1:00 PM PT**. A fast, reliable first visit and an app that
  stays up matter more than extra features.

## Commands

```bash
# install (once)
uv venv --python 3.11 .venv
uv pip install --python .venv/bin/python -r requirements.txt -r requirements-dev.txt
git config core.hooksPath .githooks        # turns on the key-blocking commit hook

# run, then open http://localhost:8000 (not 127.0.0.1: sign-in only works on localhost)
.venv/bin/python -m uvicorn src.main:app --reload

scripts/check.sh                           # run before every push; CI runs the same
scripts/deploy.sh                          # deploy: main only, tell the team first
.venv/bin/python -m src.budget             # LLM budget left (free to run)
```

## Hard rules

Never break these. If a task seems to need it, stop and ask a human.

1. **Keys live only in `.env` and `.claude/settings.local.json`.** Never put a key in a
   tracked file, a log line, an error sent to the browser, a URL or a commit. The commit
   hook and CI block known key formats. Our own `TICK_SECRET` (it only triggers the
   hourly emails) may also live in GitHub Actions encrypted secrets.
2. **Never use the AISUM LLM budget for coding.** Don't set `ANTHROPIC_BASE_URL` or
   `ANTHROPIC_AUTH_TOKEN`, don't use the Claude Code key from the setup email, and don't
   start a coding tool in a terminal that loaded `.env`. The team's $150 budget has to
   pay for the app's model calls until Dec 3.
3. **The app spends LLM money carefully.** Call the model only for a signed-in user's
   action, cap how many tool rounds one request may take, keep prompts lean, never retry
   a `budget_exceeded` error, and never set `max_tokens` below 1024.
4. **Every `/api/*` route that reaches MCP or the LLM requires sign-in**
   (`Depends(require_user)`). A test fails if a new route forgets it.
5. **Keep the user notice and its privacy link** (`https://aisum-hackathon.web.app/privacy`)
   next to the sign-in button and visible wherever users type.
6. **Sign-in stays Google sign-in on AISUM's Firebase project** (the `FIREBASE_*` values).
   It is how the judges count users.
7. **Show products as the tools return them**: names, prices, images, links. Pass
   `click_url` through unchanged (it carries affiliate tracking). Never sweep the catalog
   in bulk or store it as a dataset.
8. **Call AISUM's tools only to serve a real user or a manual check.** No scripts or bots
   that sign in or call tools to raise numbers: it breaks the rules and AISUM reviews logs.
9. **After Nov 8, 1:00 PM PT, keep the core use case shown at the pitch.** Fixes, design
   and new features are fine; a new target user or a different core function is not.
10. **The repo stays private.** Push only to `origin`.

## AISUM platform facts (details in docs/aisum-api.md)

- Tools are called only from the backend (`src/mcp_client.py`); the key never reaches the browser.
- Speed: text search is near-instant; image search and scene match take seconds; a video
  nobody has analysed takes minutes. Videos in [docs/videos.md](docs/videos.md) come back at once.
- Scene and video jobs are two steps: start once, then poll `get_*_result` with the same
  `task_id`. `pending` (or `NOT_FOUND` right after starting) means wait, never start again.
- Limits are per team and shared by all of us, our Claude Code sessions and the live app.
  On `RATE_LIMITED`, wait `retry_after_s` and try once more; if it's limited again, tell the user.
- Image search covers fashion only; for other things in a photo use scene match.
- LLM: OpenAI-style `/chat/completions` at `OPENAI_BASE_URL`, model `MODEL`
  (`deepseek-v4.1-flash`, which reasons before answering). After a tool call, send the
  model's own message back unchanged and answer each call with role `tool` and the same
  `tool_call_id`.

## Code map

Update this table in the same change whenever you add, rename or remove a file or route.
Owners are assigned at kickoff.

| Path | What it does | Owner |
|---|---|---|
| `src/main.py` | `create_app()`: app state, routers, the one error shape (busy Firestore is 503 `BUSY`), pages, `/health`, and `NoteSignIns`, which notes each account's first sign-in for `/team` | Edoardo (A) |
| `src/static_files.py`, `tests/test_static_files.py` | `/static` with content fingerprints, so a deploy never leaves browsers on old scripts (the build dates every file 1980) | Edoardo (A) |
| `src/auth.py` | `require_user` returns `User(uid, email, first_name, last_initial)` from the Google sign-in token | Edoardo (A) |
| `src/mcp_client.py` | Talks to AISUM's MCP server (handshake, session, errors) | — |
| `src/llm_client.py` | One `/chat/completions` call to the AISUM gateway | — |
| `src/config.py` | All settings, from `.env` locally or Cloud Run env vars | — |
| `src/budget.py` | `python -m src.budget`: LLM budget left | — |
| `src/limits.py`, `tests/test_limits.py` | Lofi's daily model call limit, low-budget switch, and gift round and question caps | B |
| `src/errors.py`, `src/models.py`, `src/schemas.py` | Error codes, stored documents, API shapes (shared contracts) | Edoardo (A) |
| `src/catalog.py` | The 16 personas and the occasions, and their Chinese words (`PERSONA_ZH`, `AVOID_ZH`) | B (content) |
| `src/i18n.py`, `tests/test_i18n.py` | The caller's language from the `X-Lang` header (English unless `zh`), kept on the member so emails follow it; Chinese dates and `?lang=zh` links. Rules and glossary: `docs/i18n.md` | Edoardo (A) |
| `static/js/lib/i18n.js`, `static/js/i18n/`, `static/js/pages/langswitch.js`, `docs/i18n.md` | The page in English or Simplified Chinese: which language a visitor sees, `t()` keyed by the English text, the Chinese words (downloaded only for Chinese), the 中文/EN switch, and the rules and glossary every Chinese line follows | Edoardo (A) |
| `src/domain/draw.py` | Ladder choice, tiers, ticket pile, gift loop | Edoardo (A) |
| `src/domain/dates.py` | Due dates, name reveal and gift-day reveal times, the Dec 2/Dec 3 wrap-up times | Edoardo (A) |
| `src/domain/draw_plan.py` | The draw as one atomic plan: rules, ladder, tiers, pile, loop | Edoardo (A) |
| `src/domain/reveals.py` | Which name-reveal, gift-day and Dec 3 wrap-up emails are due (D sends them) | Edoardo (A) |
| `src/store/` | `Store` interface; `MemoryStore` (tests, local) and `FirestoreStore` (Cloud Run) | Edoardo (A) |
| `src/agent/__init__.py`, `src/agent/safety.py`, `src/agent/guard.py` | Lofi package, gift and text safety checks, and protection against duplicate work | B |
| `src/agent/questionnaire.py`, `tests/test_questionnaire.py` | Version two question copy, strict scale validation, preferences, migration and privacy regressions | B/D |
| `static/css/quiz.css`, `static/js/pages/quizstage.js`, `quizpicks.js`, `quizscale.js`, `quizdate.js`, `patches.js`, `tests/questionnaire_ui.mjs`, `tests/questionnaire_flow.mjs`, `tests/test_questionnaire_frontend.py` | The chat with Lofi: the campfire stage on a laptop, picture choices with felt patches for the fixed answer lists, the warmth bar for 1 to 10, the gift-day step; retry and budget handoff regressions | C/D |
| `src/agent/quiz_steps.py`, `tests/test_quiz_steps.py`, `tests/lofi_support.py` | Lofi's quiz questions, answer rules, and shared test helpers | B |
| `src/agent/profile.py`, `tests/test_profile.py` | Lofi's Gift Personality card and notes shared with the giver | B |
| `src/agent/quiz.py`, `tests/test_quiz.py` | Lofi's quiz progress, follow-up question, and card completion | B |
| `src/agent/search.py`, `tests/test_gift_search.py` | AISUM gift searches, price windows, and product filtering | B |
| `src/agent/gifts.py`, `tests/test_gift_rounds.py` | Lofi's gift rounds, progress messages, and saved recommendations | B |
| `src/agent/ask.py`, `tests/test_ask_lofi.py` | Questions about the mystery recipient and the per-giver question limit | B |
| `src/agent/favorites.py`, `tests/test_favorites.py` | Save, remove, and list gifts previously shown to a giver | B |
| `src/agent/reuse.py`, `tests/test_quiz_reuse.py` | Reuse a participant's own personality card across exchanges | B |
| `tests/test_lofi_retired.py` | Checks Lofi's seasonal cutoff for model and catalog calls | B |
| `src/agent/llm.py`, `tests/test_lofi_llm.py` | Lofi's budgeted model calls, JSON parsing, and fallback checks | B |
| `tests/test_lofi_safety.py` | Checks Lofi's safety rules and duplicate-work guard | B |
| `src/views.py` | Builds every exchange response and every public card (`card_out`, `shared_card_out`); the privacy rules live here | Edoardo (A) |
| `src/routes/common.py` | Route helpers: store, clock, random, load exchange or member, new ids; `load_group` (refuses a "just me" campfire) and `solo_id` | Edoardo (A) |
| `src/routes/exchanges.py` | Meta, ladders, create, preview, join, view, vote, personal date, remove, draw, organizer edits; custom ladder tops (C4); the host revealing every name early (`reveal-names`, `tests/test_reveal_names.py`) | Edoardo (A) |
| `src/routes/tickets.py` | Ticket pile, picking a ticket, the mystery recipient | Edoardo (A) |
| `src/routes/me.py`, `tests/test_get_my_card.py` | `GET /api/me/exchanges`: the caller's exchanges, without their "just me" campfire; `POST /api/me/solo`: that campfire, for Get my card | Edoardo (A) |
| `src/routes/reveal.py` | The recipient's gift-day reveal: status and the tap | Edoardo (A) |
| `src/routes/agent.py`, `tests/test_agent_routes.py` | Lofi's signed-in quiz, card reuse, gift-round, question, and favorites endpoints and route tests | B |
| `src/routes/cards.py` | Public card data, the card share page, and the link previews (Open Graph and X tags, English or Chinese with `?lang=zh`) for `/`, invites and cards (none for a "just me" campfire) | D |
| `scripts/make_link_previews.py`, `static/img/og/`, `static/img/icons/` | Link-preview pictures (1200×630, English and Chinese) and app icons, drawn with Playwright | D |
| `static/js/components/ShareBar.js`, `CardShare.js`, `InviteShare.js`, `ShareButton.js`, `cardImage.js`, `inviteImage.js`, `shareArt.js`, `qr.js`, `canvasKit.js`, `brand.js`, `static/js/vendor/` (uqr 0.1.3, MIT), `tests/share_behavior.mjs` (run by `tests/test_share_behavior.py`) | Sharing: the share bar for cards and invites (Send link, IG Story, Picture, Copy link; the share menu only ever gets a link alone or a picture alone), the reveal's Share button, and the share pictures drawn in the browser, each with a QR code to its link | D |
| `static/index.html`, `static/css/layout.css` | Mobile app shell, first-paint notice and page layout | C |
| `static/js/ui.js`, `static/js/router.js`, `static/js/app.js` | Shared Preact import, routing and lazy page loading | C |
| `static/js/auth.js`, `static/js/inapp.js`, `static/js/api.js` | Google sign-in, in-app browser guard and authenticated requests/streams | C |
| `static/js/pages/`, `static/js/lib/`, `tests/test_frontend.py`, `docs/tasks/C-acceptance.md` | C1–C16 exchange flows, reveals, questions, favorites, reuse, organizer edits, tracking, form rules and acceptance checks; Get my card (`cardpage.js` with `lib/cardask.js`, and `solo.js`, the end of a "just me" chat) | C |
| `tests/` | Quick checks that guard the hard rules | — |
| `tests/conftest.py` | Stand-in settings; `app`, `client`, `store`, `llm`, `mcp`, `clock` fixtures | Edoardo (A) |
| `tests/fakes.py` | Test sign-in header, fake LLM, fake MCP | Edoardo (A) |
| `tests/helpers.py` | API test shortcuts: create, join, vote, finish_quiz, ready_group, draw | Edoardo (A) |
| `scripts/` | `check.sh`, `scan-secrets.sh`, guarded `deploy.sh`, `deploy_env.py` serializer | Shared; D owns deploy |
| `scripts/smoke_lofi.py` | Manual check of one real personality profile and gift round, requires `--yes` | B |
| `static/css/theme.css`, `static/img/`, `tests/test_images.py` | D1 theme tokens (the Moon & Ember colors, and the older ones the team page still uses), locally served Fraunces, Instrument Sans, Nunito and Inter fonts (with their licenses) and persona/mascot images | D |
| `static/js/components/`, `static/css/components.css`, `static/dev.html`, `scripts/preview_components.py` | D2 visual components and isolated preview (the Gift Personality card that tilts, the ticket fan, the big scratch ticket, `medals.js` for the tier medals); production UI module belongs to C | D |
| `static/css/campfire.css`, `static/img/campfire/`, `static/img/lofi-sitting.jpg`, `static/js/components/CampfireScene.js`, `static/js/lib/campfire.js` | The campfire in the Moon & Ember look: the night scene with 16 grass seats measured to the rings (eggs that crack before the draw, everyone's faces after), Lofi's expressions and moving mouth, embers and the occasion's weather, the Hatch, and the words for each seat | Edoardo (A) |
| `static/js/pages/campfire.js`, `icons.js`, `typer.js`, `progress.js`, `intro.js`, `chat.js`, `roster.js`, `homeart.js`, `createsteps.js` | Campfire pages: the top bar, Lofi's voice panel and portrait, the tool row, the laptop header; line icons; Lofi's line typing out and your egg landing; who just finished (toast and rolling count); the welcome, the face-to-face chat, who's here and invites, Home's rows, the 3 setup steps | Edoardo (A) |
| `static/js/lib/sound.js`, `static/js/lib/music.js`, `static/js/pages/soundbtn.js` | Sound, off until someone turns it on (remembered per device): Lofi's campfire music loop and about 25 short effects, all made live with Web Audio (no audio files); it starts only on a tap or key press, rests in a hidden tab, and the music code downloads only once sound is on; the speaker button at the end of each header | Edoardo (A) |
| `static/css/friend.css`, `static/js/pages/deck.js`, `steer.js`, `saved.js`, `sheet.js`, `friendcard.js`, `revealpic.js` | The mystery friend on one screen: the gift deck (save or pass), the Saved sheet and earlier rounds, one-tap chips for the next round, Ask Lofi as a bottom bar and sheet, the name reveal and the gift-day screen; three columns on a laptop | C |
| `static/css/laptop.css`, `static/js/lib/pointer.js` | The laptop and desktop layout (900px and wider): the header row, the campfire as a big stage beside Lofi's column, Home and setup in the same frame, hover effects; `MOUSE` switches "tap" and "finger" wording to click and mouse | Edoardo (A) |
| `src/team_stats.py`, `src/routes/team.py`, `tests/test_team_stats.py` | `GET /api/team/stats` for `TEAM_EMAILS` only (set it in `.env` before deploying, or nobody gets in): sign-ins from the Firebase sign-in list (or, while it can't be read, the sign-ins the server has noted in `sign_ins`), how far people get, campfires, cards made alone (Get my card), the LLM budget and its hourly spend notes. Counts and times only, team accounts left out | Edoardo (A) |
| `static/team.html`, `static/js/team/`, `static/css/team.css` | `/team`, the team's stats page: the score, sign-ins over the window, drop-off steps, campfires, cards made alone and the budget; its own page, so the app's router stays as it is | Edoardo (A) |
| `src/notify/email.py`, `tests/test_email.py` | D7 email templates and lazy Gmail sender | D |
| `src/routes/internal.py`, `.github/workflows/tick.yml`, `scripts/run_tick.py` | D9 secret-authenticated tick and opt-in hourly scheduler | D |
| `src/notify/tick.py`, `tests/test_tick.py` | D8 reveal-email sweep, atomic daily slots and bounded work; activation pending | D |
| `src/routes/events.py`, `static/js/components/track.js`, `tests/test_events.py` | D10 allowlisted funnel logs and optional browser helper | D |
| `static/js/components/RevealComposer.js`, `static/reveal-dev.html` | D6 local photo composer and fixture page; mobile acceptance pending | D |
| `src/notify/spend.py`, `tests/test_spend.py` | D11 budget warning and low-budget helper; scheduled activation pending | D |
| `docs/` | Product brief, AISUM API notes, the starter kit's guides | — |
| `docs/QUIZ-QUESTIONNAIRE.md` | Approved English questionnaire copy: 15 steps, eight 1–10 scales and three fixed free responses; implemented for new sessions with legacy resume | D (copy); B/C (implementation) |
| `docs/tasks/QUESTIONNAIRE-UI.md` | Questionnaire integration behavior, review boundaries and acceptance checks | D |
| `docs/improvements.md` | Proposed quiz, budget draw, and recommendation improvements | B |

## How we work

### Push small, look before you build

These rules let four people and their agents build at the same time without colliding.

- **Push every small module.** A module is one plan task, or a smaller piece of it: one
  file or function with its tests. As soon as it passes `scripts/check.sh`, commit, push
  and open a pull request (`gh pr create --fill`). Never sit on more than about an hour of
  unpushed work.
- **One branch per task,** named `<your-name>/<topic>`, always started from the latest
  `main`: `git switch main && git pull && git switch -c <your-name>/<topic>`.
- **Merge fast.** A human merges each small pull request as soon as CI is green, so new
  code reaches `main` within minutes. Everyone builds on `main`, never on someone else's
  branch.
- **Look before you build.** Before writing anything another workstream owns (see the code
  map), or anything your plan's "Depends on" section says comes from someone else, check
  whether it already exists:

  ```bash
  git fetch origin --prune
  git grep -n "<name you need>" origin/main -- src static tests   # already on main?
  gh pr list --state open                                         # being built right now?
  ```

  If it's on `main`, pull `main` into your branch and use it.
- **If it isn't there yet, never build your own copy.** Instead, in this order:
  1. Switch to another task in your plan that doesn't need it.
  2. Or keep going against the contract: the shapes in `src/schemas.py`, the fakes in
     `tests/fakes.py` and the placeholder components. Don't write the real version.
  3. Tell the owner in the team chat what you're waiting for. Check again when your
     current task is done.

  You may read an open pull request to learn its interface
  (`git show origin/<branch>:<path>`), but never merge or copy unmerged code into your branch.
- **Stay in your own files.** Never edit a file another workstream owns. If you truly need
  a change there, ask its owner. For an agreed one-line hand-off, say so in the team chat
  and let the owner review it.
- **Before every push, update from `main`** (`git pull --rebase origin main`), rerun
  `scripts/check.sh`, and fix conflicts only in your own files. Never force-push a branch
  someone else has pulled.

### Everything else

- **Shared shapes live in code, not prose.** Request and response models shared between
  frontend and backend go in one module, `src/schemas.py` (from Task A1). Change them only
  with the team's agreement.
- **Agents don't merge to `main` or deploy on their own.** A human does both.
- **A whole task is done when** (its small modules may be pushed earlier):
  - `scripts/check.sh` passes;
  - you ran the app and used the feature in a browser;
  - you read your own diff;
  - the code map is current.

  Say plainly what you did not check.
- New dependencies get an exact version in `requirements.txt` (or `requirements-dev.txt`).
- Keep comments and docs short and in plain language.
