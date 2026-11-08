# Corgift v1 Implementation Plan — Overview and Contracts

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Codex and Cursor users: work through your workstream file task by task, in order, the same way.

**Goal:** Ship Corgift v1 (every P0 requirement in [docs/PRODUCT.md](../../../PRODUCT.md), plus the decisions in section 7) live on Cloud Run before the Nov 8, 9:00 AM PT pitch, then the P1 requirements by Nov 10.

**Architecture:** One FastAPI app on Cloud Run serves both the API and a no-build Preact + htm frontend. All data lives in Firestore and is reached only through our API; an in-memory store with the same interface runs tests and local development. Lofi is a server-side agent: `deepseek-v4.1-flash` through AISUM's gateway, searching AISUM's catalog with text search over MCP. Prices, excluded items, privacy and cost limits are enforced in code, not only in prompts.

**Tech Stack:** Python 3.11, FastAPI 0.141.1, Pydantic 2.13.5, google-cloud-firestore 2.34.1, pytest 9.2.0; Preact + htm through `https://unpkg.com/htm@3.1.1/preact/standalone.module.js` (one ES module, no build step); Firebase Auth JS SDK 12.4.0; Gmail SMTP (P1); GitHub Actions (CI and an hourly trigger); Cloud Run (min 1, max 2 instances).

---

## 1. How to use this plan

- **Read this file fully,** then your own workstream file:
  - [A-backend-core.md](A-backend-core.md)
  - [B-lofi-agent.md](B-lofi-agent.md)
  - [C-frontend-flows.md](C-frontend-flows.md)
  - [D-look-share-ops.md](D-look-share-ops.md)
- **The contracts in section 6 are shared.** Task A1 commits them first, as tested code. Anyone who needs to change a contract says so in the team chat before doing it.
- **Branches:** one per task, named `<your-name>/<topic>`. Run `scripts/check.sh` before every push. A human merges (AGENTS.md).
- **Ask, don't invent:** where a task says **ASK**, stop and ask the team. Never invent product behavior that the PRD and section 7 don't state.
- **The LLM budget pays for the app's own model calls,** including your manual tests of Lofi; each real call costs about $0.003. Tests always use the fakes in `tests/fakes.py`. Never point a coding tool at the AISUM gateway (AGENTS.md hard rule 2).

## 2. Who does what

Assign names now: write them into the code map in AGENTS.md in your first PR.

| Workstream | Owns | Best fit |
|---|---|---|
| **A: Backend core** | Data store, exchange lifecycle (create, join, vote, remove, edit, draw), tickets, dates, reveals logic, the API and its privacy rules | The strongest backend person: everyone builds on A's contracts |
| **B: Lofi agent** | Personality quiz, Gift Personality assignment, card reuse, gift rounds, questions to Lofi, safety filters, spending limits | Whoever is most comfortable with prompts and LLM APIs |
| **C: Frontend flows** | The single-page app: routing, sign-in and in-app browser guard, landing, create, join, vote, quiz chat, waiting room, organizer controls, draw night, mystery recipient, gift rounds, reveals | The strongest frontend person |
| **D: Look, share, ops** | The 16 card images, theme, visual components (cards, ticket pile, scratch-off, product cards), sharing and the public card page, deploys, the Firestore rules check. P1: reveal picture, emails, hourly trigger, the Dec 3 wrap-up mail, funnel tracking, spend warnings | Design-minded, comfortable with deploys |

## 3. Timeline (PT) and sync points

Kickoff was 9:00 AM PT on Nov 7; this plan starts about 3:15 PM PT.

**Start right away, before S0.** Each of these depends only on the contract code, which can be copied from A1's branch:
- **A:** A1, then A2.
- **B:** B1–B3 (limits, safety, model calls).
- **C:** C1 (app shell).
- **D:** D0 (rules check), then the art in D1. Right after S0, the stub component file (D2a), so C is never blocked.

| Time | Milestone | Done means |
|---|---|---|
| **15:45** | **S0: contracts merged** (A1 alone) | Everyone pulls `main`; `scripts/check.sh` passes |
| **17:00** | **S0b: app wiring merged** (A2) | `create_app`, sign-in user, test fixtures and stub routers on `main` |
| 17:00–21:00 | Parallel build | Each workstream works through its P0 tasks |
| **21:00** | **S1: vertical slice** | In a browser on localhost with the memory store, one person can create → join with 3 test accounts → vote → quiz → card → draw → pick and scratch → see round 1 gifts |
| **21:30** | **S2: first real deploy** (D5) | The live URL runs on Firestore, warm instance on; the full path works on 2 real phones |
| 21:30–01:00 | Finish P0 | Every P0 requirement has a merged task |
| **01:00** | **S3: feature freeze for P0** | Only fixes after this |
| 01:00–05:00 | Bug bash | Each person runs the phone script (section 8) on iPhone Safari and Android Chrome, plus the WeChat guard. Pairs can take turns resting |
| **06:00** | **Code freeze** | |
| **07:30** | **Final deploy** | Live URL checked end to end |
| **08:30** | **Submission form sent** | Repo link, slides link, live URL |
| **09:00** | **Pitch** | |
| Nov 8–10 | P1 | Section 10 |
| Nov 20–Dec 3 | Wrap-up work | Section 10 |

## 4. Architecture

```text
Phone browser (static/: Preact + htm, no build)
  │  Firebase Google sign-in (AISUM's project). Every /api call carries the ID token.
  ▼
FastAPI on Cloud Run (src/)
  ├─ routes/        exchanges, tickets, me, reveal (A) · agent (B) · cards, internal (D)
  ├─ domain/        draw math, dates (A)          ← pure functions, fully unit-tested
  ├─ agent/         quiz, profile, gifts, questions, safety, prompts (B)
  ├─ limits.py      per-person daily caps, low-budget switch (B)
  ├─ store/         Store interface → FirestoreStore (live) / MemoryStore (tests, local)
  ├─ notify/        emails, hourly tick, Dec 3 wrap-up (D, P1)
  ├─ mcp_client.py  AISUM text search (existing)   ← max 4 calls at once per instance
  └─ llm_client.py  deepseek-v4.1-flash (existing)
Firestore (default database, us-central1): server access only; anonymous reads are refused.
GitHub Actions: CI on every push; hourly POST /internal/tick (P1).
```

**Why these choices:**
- **Server-only data access** means one place enforces privacy, and nothing depends on Firestore security rules, which we can't deploy.
- **No build step** means deploys never compile anything. D5 only adds settings to `scripts/deploy.sh`.
- **Max 2 instances × 4 concurrent searches** stays within AISUM's team limit of 8 text searches at once.

## 5. File map

New and changed files, with their owner. Never edit a file another workstream owns without telling its owner first.

| Path | Owner | Responsibility |
|---|---|---|
| `src/main.py` | A | `create_app()`: routers, error handler, static files, page routes |
| `src/auth.py` | A | `require_user` returns a `User` (uid, email, first name) |
| `src/config.py` | A | Settings: adds `STORE`, `APP_URL`, `TICK_SECRET`, `GMAIL_USER`, `GMAIL_APP_PASSWORD` (the last four optional) |
| `src/errors.py` | A | Domain errors → `{"error": {"code", "message"}}` |
| `src/models.py` | A | Stored documents (Pydantic) |
| `src/schemas.py` | A | API request and response models, `member_ref()` |
| `src/catalog.py` | B (content), A (creates in A1) | The 16 personas and the occasions |
| `src/store/base.py`, `memory.py`, `firestore.py` | A | The `Store` interface and its two implementations |
| `src/domain/draw.py` | A | Ladder choice, tiers, pile, gift loop |
| `src/domain/dates.py` | A | Due dates, reveal times, the Dec 2/Dec 3 wrap-up rules |
| `src/routes/exchanges.py`, `tickets.py`, `me.py`, `reveal.py` | A | Exchange, ticket, "my exchanges" and reveal endpoints |
| `src/limits.py` | B | Per-person daily caps and the low-budget switch |
| `src/agent/*.py`, `src/routes/agent.py` | B | Quiz, profile, card reuse, gift rounds, questions, safety, prompts |
| `src/routes/cards.py` | D | Public card data and the share page with preview tags |
| `src/notify/*.py`, `src/routes/internal.py` | D | P1: emails, hourly tick, wrap-up |
| `static/index.html`, `static/js/app.js`, `router.js`, `api.js`, `auth.js`, `inapp.js`, `ui.js`, `static/js/pages/*.js`, `static/css/layout.css` | C | The app shell and every page |
| `static/js/components/*.js`, `static/css/theme.css`, `static/css/components.css`, `static/img/**` | D | Visual components, theme and images |
| `tests/fakes.py`, `tests/conftest.py` | A | Test users, fake LLM, fake MCP, memory-store app |
| `tests/test_<area>.py` | Owner of the area | One test file per area |
| `scripts/deploy.sh`, `.github/workflows/*.yml` | D | Deploys, CI, the hourly tick |
| `AGENTS.md` code map | Everyone | Update your rows in the same PR as your files |

The starter's demo routes (`/api/search/*`, `/api/scene/*`, `/api/video/*`, `/api/llm/check`, `/api/tool-call`) and `static/app.js`, `static/style.css` are removed in Task A2. Left in, they let any Google account spend our budget.

## 6. Contracts

### 6.1 Firestore layout (server only)

| Path | Fields (see `src/models.py`) | Who can see it through the API |
|---|---|---|
| `exchanges/{exchange_id}` | `ExchangeDoc` | Preview fields: anyone with the link. Full view: members |
| `exchanges/{id}/members/{uid}` | `MemberDoc` | The member themself (their own state). Others see only first name, `ref` and progress flags |
| `exchanges/{id}/tickets/{index}` | `TicketDoc` | Pile: index and taken/not taken only. Amount: only the holder |
| `cards/{card_id}` | `CardDoc` | Anyone (public share page, K4, K5) |
| `users/{uid}` | `UserDoc` (daily counters) | Nobody (server only) |
| `users/{uid}/memberships/{exchange_id}` | `MembershipDoc` | That user ("my exchanges") |
| `outbox/{key}` | `OutboxDoc` (P1) | Nobody (server only) |
| `config/runtime` | `{"budget_low": bool}` | Nobody (server only) |

**Hot documents:**
- **Ticket picks never write the exchange document.** "Tickets left" is counted from `tickets` at read time, so 16 people picking at once don't fight over one document.
- **Joins, removals, edits and the draw all go through a transaction on the exchange document.** That's what stops a join from landing in the middle of a draw.

**IDs:** `exchange_id` and `card_id` are 10 characters from `abcdefghjkmnpqrstuvwxyz23456789` (no look-alike characters), from `secrets.choice`.

### 6.2 API

Every `/api/*` route needs sign-in except the ones marked **public**, which spend nothing. All errors use one shape: `{"error": {"code": "...", "message": "..."}}`; the message is friendly and shown as is.

**Non-domain errors** use the same shape:
- `UNAUTHORIZED` (401): no or bad sign-in.
- `NOT_FOUND` (404): unknown path.
- `VALIDATION` (422).
- `BUSY` (503): Firestore was too busy. The page retries once after about 1 second, except for Lofi's quiz, question and round calls, which may already have paid for a model call; there the person taps again.
- `SERVER_ERROR` (500): never with details.

**Route names:** path parameters are always called `{exchange_id}` and `{card_id}`, because the smoke test matches on those names. Routes that only touch the store are plain `def`. `async` routes call the store through `await run_in_threadpool(...)`.

| Method and path | Who | Request → response | Errors | P |
|---|---|---|---|---|
| `GET /api/firebase-config` | **public** | → Firebase web config (exists) | | 0 |
| `GET /api/meta` | **public** | → `MetaOut` | | 0 |
| `GET /api/cards/{card_id}` | **public** | → `SharedCardOut` | `NOT_FOUND` | 0 |
| `GET /api/exchanges/{id}/preview` | **public** (J1: people see the exchange before signing in) | → `PreviewOut` | `NOT_FOUND` | 0 |
| `GET /api/me/exchanges` | signed in | → `list[MyExchangeOut]` | | 0 |
| `GET /api/ladders?floor=N` | signed in | → the three ladder tops for a floor, as the draw will use them (A) | `VALIDATION` | 0 |
| `POST /api/events` | **public** (P1) | `{name}` from an allowlist → 204; stores nothing personal, writes one log line (D10) | `VALIDATION` | 1 |
| `POST /api/exchanges` | signed in | `CreateExchangeIn` → `CreateExchangeOut` | `VALIDATION`, `LIMIT_REACHED`, `TOO_LATE` | 0 |
| `PATCH /api/exchanges/{id}` | organizer | `UpdateExchangeIn` → `ExchangeOut` | `NOT_ORGANIZER`, `EXCHANGE_DRAWN` (name), `TOO_LATE` (earlier gift day after the draw) | 1 |
| `POST /api/exchanges/{id}/join` | signed in | → `ExchangeOut` (idempotent) | `NOT_FOUND`, `REMOVED`, `EXCHANGE_DRAWN`, `EXCHANGE_FULL` | 0 |
| `GET /api/exchanges/{id}` | member | → `ExchangeOut` | `NOT_FOUND`, `NOT_MEMBER` | 0 |
| `PUT /api/exchanges/{id}/vote` | member | `VoteIn` → `ExchangeOut` | `NOT_MEMBER`, `EXCHANGE_DRAWN`, `NOT_LUCKY` | 0 |
| `PUT /api/exchanges/{id}/personal-date` | member, before the draw | `PersonalDateIn` → `ExchangeOut` | `VALIDATION`, `EXCHANGE_DRAWN` | 0 |
| `DELETE /api/exchanges/{id}/members/{ref}` | organizer, before the draw | → `ExchangeOut` | `NOT_ORGANIZER`, `EXCHANGE_DRAWN`, `NOT_MEMBER` | 0 |
| `POST /api/exchanges/{id}/draw` | organizer | → `ExchangeOut` | `NOT_ORGANIZER`, `TOO_FEW_PARTICIPANTS`, `NOT_EVERYONE_FINISHED`, `EXCHANGE_DRAWN`, `TOO_LATE` | 0 |
| `GET /api/exchanges/{id}/pile` | member in draw | → `PileOut` | `NOT_DRAWN`, `NOT_LUCKY` | 0 |
| `POST /api/exchanges/{id}/pile/{index}` | member in draw | → `TicketOut` | `TICKET_TAKEN`, `ALREADY_HAS_TICKET` | 0 |
| `POST /api/exchanges/{id}/quiz` | member | `QuizAnswerIn` → `QuizOut` (B). `{"step": 0, "answer": null}` returns the current question or card without writing anything; it's how the page loads and resumes the quiz. Steps count from 1 | `NOT_MEMBER`, `EXCHANGE_DRAWN`, `LIMIT_REACHED`, `VALIDATION` | 0 |
| `GET /api/me/card` | signed in | → `MyCardOut \| null` (B) | | 1 |
| `POST /api/exchanges/{id}/quiz/reuse` | member | `ReuseCardIn` → `QuizOut` (B) | `NOT_FOUND` | 1 |
| `GET /api/exchanges/{id}/recipient` | member in draw with an amount | → `RecipientOut` | `NOT_DRAWN`, `NO_AMOUNT_YET` | 0 |
| `GET /api/exchanges/{id}/rounds` | member in draw | → `list[RoundOut]` (B) | | 0 |
| `POST /api/exchanges/{id}/rounds` | member in draw | `RoundIn` → event stream ending in `RoundOut` (B). In-stream `ErrorEvent` codes `LOFI_UNAVAILABLE` and `NO_GIFTS_FOUND` don't use up a round | `LIMIT_REACHED`, `NO_AMOUNT_YET`, `ROUND_IN_PROGRESS` | 0 |
| `POST /api/exchanges/{id}/questions` | member in draw | `QuestionIn` → `QuestionOut` (B) | `LIMIT_REACHED`, `QUESTION_IN_PROGRESS` | 1 |
| `GET /api/exchanges/{id}/favorites` | member in draw | → `list[str]` (B) | | 1 |
| `POST /api/exchanges/{id}/favorites` | member in draw | `FavoriteIn` → `list[str]` (B) | | 1 |
| `GET /api/exchanges/{id}/reveal` | member in draw | → `RevealStatusOut` | | 1 |
| `POST /api/exchanges/{id}/reveal` | member in draw, on or after their due date | → `RevealStatusOut` (the tap) | `NOT_YET` | 1 |
| `GET /healthz` | **public**, not under `/api` | → `{"ok": true}` after one Firestore read | 500 | 0 |
| `GET /`, `/new`, `/x/{id}` | page | → `static/index.html` | | 0 |
| `GET /c/{card_id}` | page | → card page HTML with preview tags (D) | 404 page | 0 |
| `POST /internal/tick` | secret header (P1) | → `{"sent": n}` (D) | 403 | 1 |

**Privacy rules** (A writes `tests/test_privacy.py` to enforce them for every response model):
1. **Votes:** a member sees only their own vote. Others see `voted_count`; nobody sees who ticked what.
2. **Ticket amounts:** only the holder sees theirs (`me.ticket`). The group sees `tiers` (amounts and counts) and `tickets_left`, never who holds what.
3. **Giver to recipient:** a member sees only who *they* give to, and only as `RecipientOut`. That's the persona type, Lofi's `summary`, `hints` and the `avoid` line; `name` stays `null` until the name reveal. Never sent: the recipient's uid, `ref`, personal line, MBTI, zodiac or card id (team decision: a shared card would otherwise be an exact match). Nobody sees who gives to *them* until their gift-day reveal.
4. **Quiz answers:** raw answers are never sent to anyone, not even their own giver (H1, H2).
5. **Emails:** never sent to the browser, except the user's own.
6. **The organizer** sees first names, `ref`s and progress flags, nothing else (PRD section 12).
7. **Public endpoints** (`/preview`, `/cards/{id}`, `/meta`, `/healthz`, and `/api/events` in P1) return exactly the fields in their models. `/api/events` stores nothing personal.
8. **Secrets stay on the server:** they're never sent and then hidden in the browser.

### 6.3 Shared Python, committed in Task A1

These files are committed exactly as written in [A-backend-core.md](A-backend-core.md), Task A1, where the code is shown in full. They were run and tested before going into this plan: 331 tests pass, covering every group size from 3 to 16 and two phones racing for one ticket.

- **`src/errors.py`:**
  - the base class `CorgiftError(message)` with `status` and `code`;
  - subclasses `NotFound`, `NotMember`, `NotOrganizer`, `NotLucky`, `ExchangeDrawn`, `ExchangeFull`, `TooFewParticipants`, `NotDrawn`, `NoAmountYet`, `TicketTaken`, `AlreadyHasTicket`, `QuizNotDone`, `NotYet`, `LimitReached`, `LofiUnavailable`, `NotEveryoneFinished`, `Removed`, `TooLate`.
- **`src/models.py`:**
  - `ExchangeDoc` (with `removed_uids`), `MemberDoc`, `Vote`, `QuizState`, `QuizTurn`, `Profile`, `TicketView`, `TierView`, `TicketDoc`, `Round`, `Product`, `CardDoc`, `MembershipDoc`, `UserDoc`, `OutboxDoc`;
  - the literals `LadderName`, `TierName`, `Style`, `BudgetMode`.
- **`src/schemas.py`:** every model named in the API table, plus:
  - `PersonaFace` and `member_ref(exchange_id, uid)`;
  - the amount limits `FLOOR_MIN, FLOOR_MAX = 5, 100` and `CLASSIC_MIN, CLASSIC_MAX = 5, 300`;
  - the stream events `StepEvent`, `DoneEvent`, `ErrorEvent`.
- **`src/catalog.py`:**
  - `Persona`, `PERSONAS` (16, PRD section 8 order), `PERSONA_BY_KEY` and `BROAD_KEYS`;
  - `Occasion`, `OCCASIONS`, `suggested_gift_day(key, today)` and `occasion_label(key, custom)`.
- **`src/domain/draw.py`:** `round_amount`, `ladder_tops`, `choose_ladder`, `tier_counts`, `ladder_amounts`, `build_tiers`, `build_pile`, `assign_loop`, `Tier`, `Ticket`.
- **`src/store/base.py`, `memory.py`, `firestore.py`:** the `Store` protocol and both implementations, including `remove_member`, `update_exchange`, `bump_user_counter` and `set_runtime`.
- **`tests/fakes.py`:** `user_headers(uid, name)`, `reply(...)`, `FakeLLM(replies)`, `product(...)` and `FakeMCP(products)`.

**Contract additions from the workstream files** (each owner wrote these; the others rely on them):
- **A:**
  - `errors.Invalid` (422 `VALIDATION`, added in A2);
  - `src/views.py`, the **only** place response models and public cards are built (`card_out`, `shared_card_out`, with a fallback for an unknown persona type);
  - `src/routes/common.py` (`new_id()`);
  - `src/domain/draw_plan.py` (the draw as one atomic plan);
  - `src/domain/reveals.py` (P1: `due_name_reveals`, `due_gift_day_reveals`, `due_wrap_up`), the **only** source of reveal timing; D's tick consumes it;
  - `tests/helpers.py`;
  - `tzdata==2025.2` in requirements;
  - a handshake fix in `src/mcp_client.py`;
  - P1 changes:
    - `MemberDoc.revealed_at`;
    - `RevealOut.amount` can be `null`;
    - an optional `tops` in `CreateExchangeIn` (C4);
    - `Store.release_outbox(key)` (A13, requested by D);
    - stub routers for D's tick and events (A15);
    - `NameRevealMail.after_wrap_up`.
  - **One P1 change to a tested A1 file:** A14 makes `ladder_amounts` in `src/domain/draw.py` keep middle tiers between the floor and the top. A custom top close to the floor could otherwise make a middle tier cheaper than the floor. Every default draw (floors $5–$100, every ladder, groups of 3–16) comes out exactly as before.
- **B:**
  - the quiz's step-0 read;
  - the error codes `ROUND_IN_PROGRESS` and `QUESTION_IN_PROGRESS`;
  - `GET /api/me/card` lives in `src/routes/agent.py`.
- **C:**
  - `static/js/lib/*.js` (small pure helpers) and `tests/test_frontend.py`.
- **D:**
  - `static/js/components/index.js` (the one import path for components; stub version first, in D2a);
  - `PersonaImage` and `CardShare`;
  - `cards.invite_page(request, exchange_id)`, which A's `/x/{exchange_id}` route returns;
  - extra keys in `config/runtime`: `mail_day`, `mail_count` and `last_tick_at`.

**Interfaces Lofi code relies on** (A wires them in `create_app`):
- `app.state.llm.chat(messages, tools=None) -> dict`, which returns `choices[0]` like `src/llm_client.chat`;
- `app.state.mcp.call(name, arguments) -> dict`;
- `app.state.store`;
- `app.state.clock() -> datetime` (UTC);
- `app.state.rng` (a `random.Random`).

### 6.4 Frontend contract

- **One import for Preact:** every module imports from `static/js/ui.js`, which re-exports `html`, `render`, `useState`, `useEffect`, `useRef`, `useMemo` and `useCallback` from `https://unpkg.com/htm@3.1.1/preact/standalone.module.js`. Never import from the CDN anywhere else.
- **`static/js/api.js` (C):**
  - `api.get(path)`, `api.post(path, body)`, `api.put(path, body)`, `api.patch(path, body)`, `api.del(path)`;
  - `api.stream(path, body, onEvent)`, for gift rounds; it reads `text/event-stream` with `fetch`, because `EventSource` can't send the sign-in token;
  - errors throw `ApiError {status, code, message}`, and a `401` sends the user to sign-in.
- **Routes:**
  - `/` is the landing page;
  - `/new` creates an exchange;
  - `/x/{id}` is everything about one exchange; the page shows the right step for the user's state;
  - `/c/{card_id}` is a public card.

  The server returns `index.html` for each of these paths.
- **Components (D) and their props (C passes these).** Always import them from `/static/js/components/index.js`:
  - `PersonaCard({card, persona})`, display only;
  - `CardShare({card})`, which makes the card picture and does save and share;
  - `PersonaFaceCard({persona})`, the giver's view of a recipient;
  - `PersonaImage`;
  - `TicketPile({tickets, busy, onPick})`;
  - `ScratchTicket({tier, amount, revealed, onRevealed})`, which includes a "Tap to reveal" button for people who can't scratch;
  - `ProductCard({product, saved, onSave})`, which calls `onSave(!saved)` with a boolean; with no `onSave` there's no save button;
  - `LadderPicker({ladders, floor, value, onChange})`, read-only with no `onChange`;
  - `ShareButton({blob, url, text})`;
  - `RevealComposer({card, reveal})` (P1).
- **CSS:** `theme.css` (D) defines the colors, fonts and spacing as custom properties, and sets `color-scheme: light`. `layout.css` (C) and `components.css` (D) use only those properties.
- **The required notice:**
  - The full AISUM notice text sits right under every sign-in button.
  - The short line with the privacy link stays visible on every screen with an input (setup, quiz, questions to Lofi), even with the phone keyboard open.
  - C owns `static/js/pages/notice.js`, and test `test_page_shows_sign_in_and_privacy_notice` keeps passing.
- **Never render typed text as HTML:** htm escapes text by default. Never use `dangerouslySetInnerHTML`, and show Lofi's text as plain text.

## 7. Confirmed decisions (beyond the PRD)

**Technical:**

| Topic | Decision |
|---|---|
| Frontend | Preact + htm through one ES module, no build step |
| Data | Firestore, server-only access; memory store for tests and local runs (`STORE=memory` locally, `STORE=firestore` on Cloud Run) |
| Emails (P1) | A team Gmail account with an app password, sent with Python's `smtplib`; about 500 a day |
| Scheduled work (P1) | GitHub Actions calls `POST /internal/tick` hourly; the app also checks dates whenever someone opens it |
| Cold starts | Cloud Run `--min-instances 1 --max-instances 2` |
| Time zone | Each exchange stores the organizer's time zone; "the morning of" a date means 8:00 AM there |
| Randomness | `random.SystemRandom()` in production; seeded `random.Random` in tests |

**Product** (team answers to questions the PRD left open):

| Topic | Decision |
|---|---|
| Unfinished members | **The draw waits for everyone.** It needs every participant to have finished the quiz, and in Lucky Draw also voted (ticking nothing counts as voting). The organizer can remove people before the draw, so the **remove** part of S2 moves to **P0** |
| Removed people | Can't rejoin with the same Google account |
| Gift-day reveal (V1) | On or after their due date, the recipient taps **"I got my gift, reveal!"**; nothing opens by itself |
| Gift days after Dec 3 | Allowed. **Draws close at the end of Dec 2 (PT).** On Dec 3 at 8:00 AM PT, givers whose name reveal is later get the name early, and recipients whose gift day is later get a "don't open until your gift day" reveal email. Lofi stops when AISUM's keys expire, Dec 3 at 1:00 PM PT |
| Dropouts after the draw | No changes after the draw in v1; data-deletion requests go to the team by email |
| What a giver sees | The recipient's persona type (image and name), Lofi's summary, hints and **avoid** line. Never their personal line, MBTI, zodiac or card |
| Minimum group size | 3, as in the PRD: givers don't know their recipient until the name reveal, so nobody can work out their own giver before then |
| Allergies and dislikes | Lofi filters suggestions **and** the giver sees an "avoid" line |
| Organizer edits | Budget and style lock at creation. Name and gift day can change before the draw. After the draw, only the gift day, and only to a later date |
| Quiz reuse (P1) | Someone with a card from another exchange is offered to reuse it, skipping the quiz; they still confirm the gift day |
| Spending limits | Per person: 25 model calls a day (gift rounds stop at 20, keeping 5 for questions and new cards), 5 new exchanges a day. When spend passes 85% of the budget, Lofi switches to the fixed quiz and fixed searches (Q7, G12) |
| Amount limits | Floor $5–$100 (Wild tops out at $1,500); Classic $5–$300 |
| Lucky Draw prices | In any Lucky Draw exchange (including one whose draw fell back to Classic), gifts are 85–100% of the amount and widening (G10) never goes below 85% of the floor. Exchanges created as Classic keep 70–100% and widen down to 50%. Invite and vote copy says **"The smallest budget is $20"**, never "everyone gives at least" |
| Round 1 | Starts by itself right after the scratch (PRD G1); in Classic, on first opening the recipient page. Rounds 2–3 need a tap |
| Same first names | When two members share a first name, the later one shows with their last initial ("Sam R.") |
| Busy database | Firestore conflicts that outlast its retries return `BUSY`, and the page retries once |
| Tick secret | Our own `TICK_SECRET` may live in GitHub Actions' encrypted secrets, as the one exception to AGENTS.md hard rule 1 (D9 updates the rule's wording) |
| Live address | `APP_URL` is pinned to `https://app-506494140320.us-central1.run.app`, which is approved for sign-in |
| After AISUM's keys end | From Dec 3, 1:00 PM PT, Lofi uses the fixed quiz and says it has "retired for the season" |

## 8. Phone test script (S2 and the bug bash)

Use 4 Google accounts (team accounts are fine for testing; they don't count toward the score).

1. **Guard:** in WeChat (or Instagram), open the live URL. You see the "open in browser" screen, and copy link works.
2. **School accounts:** sign in with an `@nyu.edu` account. If it's refused, the page suggests a personal Gmail.
3. **Create:** in iPhone Safari, sign in and create a Lucky Draw exchange (floor $20, gift day in 10 days). Copy the invite.
4. **Join:** on 3 other phones or browsers, open the invite, sign in, vote (tick different ladders), take the quiz, and share one card. One person stops before finishing: the organizer's Draw stays off and names them, and the organizer removes them.
5. **Draw:** as organizer, draw. The ladder matches the votes, and the tiers show.
6. **Tickets:** two people pick at the same moment; one gets `TICKET_TAKEN` and picks again. Each scratches and sees only their own amount.
7. **Gifts:** each sees a mystery persona (no name, no personal line), the avoid line, and round 1 gifts within 85–100% of their amount. Ask for round 2 with feedback.
8. **Privacy:** check in DevTools that no response contains another person's amount, vote, raw answers, personal line, uid or recipient.
9. **Public card:** open a shared card link while signed out. Preview tags work in iMessage and WhatsApp.
10. **Classic:** a classic exchange skips tickets; gifts are 70–100% of the amount.

## 9. Edge cases

A 7-angle review produced 100 raw edge cases; each workstream file ends with **Edge cases** for its area, mapped to tasks. The raw list is kept outside the repo; ask Edoardo if you need it.

## 10. After the pitch

**P1, Nov 8–10 (before the first Singles' Day gift days):**

| Item | Owner | Task |
|---|---|---|
| H3: questions to Lofi | B | B-P1 |
| H4: name reveal | A (logic), C (screen) | A-P1, C-P1 |
| V1, V2: tap-to-reveal and the reveal picture | A (endpoint), D (picture), C (screen) | A-P1, D-P1, C-P1 |
| G11: favorites | B (API), C (screen) | B-P1, C-P1 |
| G12: fallback rounds | B | B-P1 |
| Quiz reuse | B (API), C (screen) | B-P1, C-P1 |
| Organizer edits (PATCH), reminder message | A (API), C (screen) | A-P1, C-P1 |
| N2: emails, hourly tick | D | D-P1 |
| M1, M2: funnel tracking, spend warnings and the 85% switch | D (backend, `track.js`), C (tracking calls in pages) | D-P1, C-P1 |
| C4: organizer adjusts the three ladder tops | A (API), C (create page) | A-P1, C-P1 |
| Lofi after AISUM's keys end (Dec 3, 1:00 PM PT) | B (check), C (message) | B-P1, C-P1 |

**Wrap-up, Nov 20–Dec 3:**
- **Banner from Dec 1** (C): "Corgift wraps up Dec 3: draw by Dec 2."
- **Draws close at the end of Dec 2 PT** (A, already in P0 as `TOO_LATE`).
- **Dec 3, 8:00 AM PT** (D): early name reveals and sealed reveal emails.
- **Data** is used only to run the app until Dec 3, per the hackathon rules.
