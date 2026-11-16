# C frontend acceptance

C1–C16 are implemented. The pages use D's production component barrel and A/B's API contracts; no alternate visual components were added.

| Scope | Coverage |
|---|---|
| C1–C7 | App shell, sign-in/guard, landing, create/invite, vote, quiz/card, waiting/organizer controls, draw/pile/scratch, recipient/rounds and errors |
| C8–C9 | Account-scoped name moment; explicit gift-day reveal and D's local picture composer |
| C10–C12 | Questions, persisted favorites with failed-write recovery, card reuse with gift-day confirmation |
| C13–C16 | Organizer edits/reminder, funnel events and editable ladder tops (the Dec 1–3 wrap-up banner was removed on Nov 15: Corgift keeps going after Dec 3) |

## Checks performed

- `scripts/check.sh`: Python checks, JavaScript syntax, pytest and secret scanning.
- Chromium and WebKit at 390 × 844 with the actual D modules: three participants, joining/voting, all quiz steps, card generation, readiness polling, draw, concurrent ticket selection, tap-to-reveal, mystery recipient and streamed product cards.
- Chromium downloaded generated card/reveal images. WebKit supplied real generated files to a test replacement for the native share API; its operating-system share sheet was not opened.
- Classic mode skips tickets; three rounds persist after reload without a new round request. Removed members receive the closed screen on the next poll.
- Public cards load signed out. Sign-out clears the prior participant's private screen.
- Questions display text safely and honor limit/retirement responses. Favorites save/reload/unsave through the real memory-store API, with rollback after a simulated network failure.
- Reuse still asks the gift-day question. Organizer edits go through PATCH, and after the draw only a later gift day is offered.
- Browser-only clocks check name/reveal dates and the Nov 30 / Dec 1 / Dec 4 banner boundaries. The machine clock is untouched.
- Custom tops reject invalid ordering, store $50 / $150 / $1,500 through the actual create API, and reset to `tops: null` for defaults.
- Funnel payloads contain only event name and optional exchange id. Auth remounts do not duplicate invite opens; D alone records card/share/buy events.

The isolated browser server used MemoryStore, test identities and FakeLLM/FakeMCP. The API routes, frontend modules and canvas image generation were real. No scripted Google sign-ins, live AISUM calls, emails or deployments were performed.

## Fixes found during integration

- Account switching now uses the full sign-in control, including the required notice and error guidance.
- A delayed exchange refresh could reopen the quiz after Continue. The card now stays visible until a fresh exchange response arrives, suppresses duplicate taps and remains retryable after failure. A held-request browser scenario and an executable hook regression cover it.

## Remaining manual acceptance

Run the overview phone checklist with real accounts on physical iPhone Safari and Android Chrome: Google popups, WeChat open-in-browser/copy, touch scratching, native save/share and a real Lofi/catalog round. Automated browser checks do not establish these external/mobile behaviors.

Production Cloud Run was not deployed by C. Local development uses MemoryStore, so restarting the backend clears local exchanges.
