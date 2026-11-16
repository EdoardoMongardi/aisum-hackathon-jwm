# Get my card: a Gift Personality card without an exchange

| | |
|---|---|
| Status | Approved by Edoardo, Nov 15, 2026 · server built (PR 1); pages wait for share links (PR 2) |
| Owner | Edoardo builds every part (no split by workstream), in two PRs off `main` (branch `edoardo/get-my-card`) |
| Touches | Models, schemas and both stores; `routes/me.py`, `routes/exchanges.py` and the link preview in `routes/cards.py`; the quiz (`agent/quiz.py`, `agent/questionnaire.py`) and `agent/reuse.py`; `team_stats.py` and `/team`; the pages `cardpage.js`, `lib/steps.js`, a new `lib/cardask.js`, `exchange.js`, a new `solo.js`, `reuse.js` and `cardstep.js`; the Chinese words. Shares the card page with the share-links work; see the last section |

## Problem

Our smallest ask for a stranger is still a big one.

- Someone who opens a shared Gift Personality card (`/c/{id}`) sees one button: **Start your
  own exchange**. Using it means organizing a group.
- Cop or Drop (Team Falcon) asks a friend who opens a shared post for one tap: "Sign in to
  vote and see what we found." The score counts a person the moment they sign in, so the size
  of the ask in front of the sign-in button is what matters.
- The card loop in `docs/PRODUCT.md` ("friends who open it see **Start your own exchange**")
  ends at our biggest ask.

## Decision

- **A card can exist without an exchange, as an on-ramp.** You get your card alone, then bring
  it to an exchange. Every screen after the card leads into an exchange, so the core use case
  (an agent that runs a group gift exchange) stays the product.
- **It lives in a hidden one-person "just me" campfire.** The quiz, Lofi's calls, cards and
  card reuse all work on a campfire member today, so they work here unchanged.
- Not chosen:
  - a quiz stored on the person, outside any campfire: the quiz engine, Lofi's follow-up,
    the card step and the chat page all expect a campfire, so it means rewriting them with
    18 days left;
  - a quick-start campfire with default settings: people would end up hosting a campfire
    they never set up, and it would count toward the 5-a-day limit.

## What visitors see

1. **The shared card page**, signed out. Lofi's panel under the card says:
   - title: "What's your Gift Personality?"
   - line: "Chat with me for a few minutes and get your own card. Bring it to your next gift
     swap."
   - main button: **Get my card**. It opens Google sign-in.
   - a small link under it: "Or start a gift exchange" (today's path).

   A signed-in visitor without a card sees the same panel; the button skips the sign-in. The
   "This card isn't here" page gets the same **Get my card** button.

   **Someone who already has a card** never takes the quiz twice:
   - on their own card's page, Lofi's panel offers **Start a gift exchange with this card**;
   - on someone else's card, it offers **See my card** (their own card's page) and the
     "Or start a gift exchange" link;
   - after signing in from **Get my card**, someone who turns out to have a card goes to
     their own card's page instead of a new chat.
2. **Right after sign-in**, the visitor is in the chat with Lofi. There is no setup and no
   welcome screen: Lofi by the fire with one egg, theirs. The questions are the ones every
   campfire asks, minus the budget vote and the gift-day question, so the count shows "of 14".
3. **When the card is made**, the usual card reveal plays. Then an end screen offers:
   - **Start a gift exchange with this card** (main button): the normal setup at `/new`.
     In their new campfire, Lofi offers this card, so they skip the quiz.
   - **Share my card**: the card's share bar, as a quiet row under the main button (with share
     links: Send link, IG Story, Picture, Copy link). Whoever opens the link, or scans the
     picture's QR code, sees **Get my card**.
4. **Later**, joining a friend's campfire shows the "Use my card" offer that already exists.
   They only confirm the gift day there.
5. **One "just me" campfire per person.** Tapping **Get my card** again (from another shared
   card, say) opens the same one: the chat where they left it, or their card. It never shows
   in Home's campfire list. Their card shows in Home's Gift Personality row, as cards do today.

## How it works

### Data

- `ExchangeDoc.solo: bool = False` and `MembershipDoc.solo: bool = False` (`src/models.py`).
  Stored campfires without the field read as not solo.
- A solo campfire is created with:
  - name "Just me"; occasion `custom` with no custom text;
  - gift day: today in the person's time zone (never used);
  - style `in_person`; budget mode `classic` with no amount, so there is no budget vote;
  - the person as host and only member, with `organizer_participates` true.
- `create_exchange` in both stores copies `solo` onto the host's membership.
- `ExchangeOut` gets `solo: bool`, so the page can choose its screens.
- `MyCardOut` gets `solo: bool` (true when the card came from a solo campfire), so Lofi's reuse
  offer doesn't quote "Just me". The membership's flag fills it in, and lets Home leave the
  campfire out, without opening every campfire.

### New route

`POST /api/me/solo` in `src/routes/me.py`. Signed in only. Body: `{"timezone": "<IANA name>"}`.
Answers `{"exchange_id": "<id>"}`.

- **One per person.** The campfire's id is built from the uid (`solo_id` in
  `routes/common.py`), so the route finds the caller's campfire directly or creates it. Two
  taps at once can't make two: on Firestore, `create` refuses an id that exists, and the route
  then returns the one the other request made.
- **No daily limit.** It doesn't use the 5-a-day campfire limit (`MAX_NEW_EXCHANGES_PER_DAY`).
- **Closes with the draws.** New solo campfires close on Dec 3 (`TOO_LATE`); an existing one
  still opens.
- The host's quiz is created on version 2, the 15-step questionnaire, so a solo campfire never
  runs the older 8-step quiz. (Elsewhere the page opts a new quiz into version 2 at its first
  step; here the server sets it.)

### Guards

These routes answer "not found" for a solo campfire, so an invite link to one leads nowhere
and nobody can join, vote or draw in it:

- `GET /api/exchanges/{id}/preview` and `POST .../join`;
- `PUT .../vote` and `PUT .../personal-date`;
- `DELETE .../members/{ref}`, `POST .../draw`, `POST .../reveal-names`;
- `PATCH /api/exchanges/{id}` (host edits);
- the `/x/{id}` link preview (`invite_page` in `routes/cards.py`): a solo campfire's link opens
  the plain app, never an invitation to "Just me".

The owner can still load their own solo campfire with `GET /api/exchanges/{id}`; anyone else
gets "Join this exchange first" there, as for any campfire they aren't in. The ticket
pile, the recipient, gift rounds, questions, favorites and the gift-day reveal already need a
drawn campfire, and a solo one is never drawn. Emails only go out for drawn campfires
(`list_drawn_exchanges`), so a solo campfire never sends mail.

### Quiz

- **The last step depends on the campfire.** A solo quiz ends at step 14 ("anything to
  avoid?"); every other version-2 quiz still ends at 15, the gift day. The card is made at the
  last step, as now. `QuizQuestion.total` is 14 for solo, so the count shows "of 14".
- **The gift day is saved by its own step.** Today `_save_turn` sets `personal_date` when the
  answer is for the last step. It checks for the gift-day step instead, so a solo quiz never
  reads the avoid list as a date.
- Lofi's follow-up question (step 13) is unchanged.

### Home, reuse and /team

- **Home** (`GET /api/me/exchanges`) skips memberships marked solo.
- **Reuse** needs no change to find the card: `latest_card` already takes the newest finished
  card from any campfire, solo ones included. It fills in `MyCardOut.solo`. Reusing a card
  inside a solo campfire finishes it at once, as there's no gift day to confirm there.
- **/team** leaves solo campfires out of the campfire counts and the "joined a campfire" steps.
  It adds one row: solo cards started, finished, and how many of those people then started or
  joined a real campfire. Counts only, team accounts left out, as on the rest of the page.

### Pages

- **`cardpage.js`:** the new title, line, **Get my card** button and "Or start a gift
  exchange" link. Signed in, the page asks `GET /api/me/card` whether the visitor has a card
  and picks the panel from "What visitors see". The button posts to `/api/me/solo` with the
  browser's time zone, then opens `/x/{id}`. Signed out, it is a `SignInButton`: once signed
  in, it asks `GET /api/me/card` first and opens the visitor's own card if there is one. The
  "isn't here" page gets the button too.
- **`lib/steps.js` (`pickStep`):** a solo campfire goes straight to `'quiz'` while the quiz
  isn't done, then to a new `'solo'` step. That screen shows the card itself, so the group's
  card step ("everyone's eggs hatch together at the draw") is skipped. In a solo campfire, the
  chat's back arrow goes Home.
- **The end screen (`'solo'` step)** lives in its own new file, `pages/solo.js`, because every
  page file must stay under 200 lines (`exchange.js` only adds the view). It shows the phone
  header with its Home button, the card, **Start a gift exchange with this card** (to `/new`)
  as the one ember button, and the card's share bar as `<CardShare card quiet />`, so Send link
  is a quiet button.
- **The campfire scene for solo:** Lofi and one egg, since the scene draws one seat per member.
  The invite and "who's here" buttons come from `GroupTools` in `roster.js`, which only the
  welcome and waiting screens show. A solo campfire skips both, so neither file changes.
- **`reuse.js`:** Lofi says "I remember you! You made your {persona} card with me." when `solo`
  is true, instead of naming a campfire.
- **`cardstep.js`:** the note under a new card says "Friends who open your card can get their
  own…", since that's what they now see.
- **Words:** every new line in English and in Chinese, written the way `docs/i18n.md` asks.
  The card page's lines sit next to its current ones in `zh-quiz.js`. The new title is the
  same English line as the share picture's stub, so both use one entry:
  "What's your Gift Personality?" → 你是哪种送礼人格？.
- **Page rules from `tests/test_frontend.py` and the test harness:** a page that calls `api.*`
  renders `ErrorBox` when the call fails, and a component the node tests load imports only
  `html`, `useState`, `useRef`, `useCallback`, `useMemo` and `useEffect` from `../ui.js`.

## Tests

- `POST /api/me/solo` creates one campfire per person and returns the same id the second time.
  Two people get two campfires. Signed out, it is refused; a made-up time zone too. It ignores
  the daily campfire limit, and new ones close with the draws.
- Each guarded route answers "not found" for a solo campfire.
- A solo quiz ends at step 14 with a card, never touching `personal_date`. A normal version-2
  quiz still ends at 15 and saves the gift day.
- Home leaves solo campfires out. `latest_card` returns a solo card with `solo` true, and
  reusing it in a real campfire copies it. Reusing a card in a solo campfire finishes it.
- `/team` counts solo campfires in their own row only.
- `pickStep` sends a solo campfire to `'quiz'`, then `'solo'`. The card page
  shows **Get my card** to a visitor without a card, **See my card** to one with a card, and
  **Start a gift exchange with this card** on the visitor's own card. Every new line has a
  Chinese version.

## Rollout

- **Two PRs, reviewed one at a time.**
  1. Backend: the flag, the route, the guards, the quiz change, Home, reuse, `/team` (the
     numbers and the row on the team's page) and their tests. Safe alone, because no page
     links to the route yet.
  2. Pages: the card page, the solo screens, the reuse wording and the words.
- **Deploy order: PR 1 on live first.** `app-preview` uses the live Firestore database. A build
  there that makes solo campfires (PR 2's phone test, or a call to `/api/me/solo` by hand)
  puts them in live data. A live app without PR 1 would list them on Home as "Just me",
  preview their links as invitations, let anyone join and count them on /team.
- **Effort:** about 1.5 to 2 days. Shipping by Nov 18 catches Thanksgiving and Black Friday
  sharing.
- **Measuring:** sign-ins on `/team` before and after, and the new solo row. The funnel events
  only reach Cloud Run's logs, which our accounts can't read, so the stored counts are the measure.
- **Cost:** two Lofi calls per card (the follow-up question and the card), within the $0.02 per
  person in `docs/PRODUCT.md`. A thousand solo cards would cost about $20; $149.62 is left on
  Nov 15. The 25-calls-a-day limit and the low-budget switch still apply.
- **Risks:**
  - **The rules.** A card alone must stay an on-ramp, so the end screen always leads to an
    exchange.
  - **A solo campfire reaching a flow meant for groups.** Each guard has its own test.
  - **People stopping after their card.** They already count as sign-ins, and the end screen
    nudges them toward an exchange.
- **Docs when built:** the code map in `AGENTS.md` (the route and the flag) and the card loop in
  `docs/PRODUCT.md`.

## Working alongside share links

The share-links work (spec `2026-11-15-share-links-design.md`, plan
`plans/2026-11-15-share-links.md`, branch `edoardo/share-links`) is planned and about to be
built. It changes what a shared card leads to, and both changes meet on the card page.

- **It sends more people to the card page.** Its card picture ends with a QR code that opens
  `/c/{id}` under "What's your Gift Personality? / Scan and chat with Lofi to find out".
  **Get my card** is what makes that line true: one tap from the scan to the chat.
- **Merge order: share links first.**
  - PR 1 (backend) shares no code with share links, only a few rows of the code map in
    `AGENTS.md`, which merge cleanly. So it can go up and merge any time.
  - PR 2 (pages) starts after share links is on `main` and builds on it. Everyone builds on
    `main`, never on someone else's branch.
  - If share links slips, PR 2 can go first. Share links then rebases: it keeps its
    one-line `cardpage.js` change and drops its own copy of the shared Chinese line.
- **The card page.** Share links changes one line there, `<CardShare card quiet />`, so that
  Send link is quiet and Lofi's panel holds the page's ember button. That ember button is
  now **Get my card**, **See my card** or **Start a gift exchange with this card**. The panel
  belongs to this spec, the share bar to share links.
- **Their spec's wording.** It still names "Start your own exchange" as the card page's ember
  button. PR 2 updates that line.
- **Files both touch:** `cardpage.js`, `zh-quiz.js` (the shared line above; our other lines
  sit next to the card page's, away from their block at the end of the file) and the code map
  in `AGENTS.md`.
- **Files to leave to share links:** `roster.js`, `invite.js`, `CardShare.js`, `ShareBar.js`,
  `clipboard.js`, `brand.js`, the picture files and `src/routes/events.py`. This feature adds
  no event names.
- **`app-preview` is one service.** Share links goes there first for Edoardo's phone test. Get
  my card is checked in the local stand-in (`redesign-shots/harness`) and only goes to
  `app-preview` once that phone test is done.

## Not in this change

- A **Get my card** button on the home page. That page is mainly for people setting up an
  exchange; we can add it after seeing whether the card page converts.
- A shorter quiz for solo cards. The full answers keep the gift ideas good when the card is
  reused.
- Comparing two people's cards, or one-tap votes on a friend's card.
