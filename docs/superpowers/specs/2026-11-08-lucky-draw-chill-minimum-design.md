# Lucky Draw always ends in a ticket pile

| | |
|---|---|
| Status | Approved by Edoardo, Nov 8, 2026 · not built yet |
| Replaces | The Classic fallback in PRD D3. Proposal 2 in [improvements.md](../../improvements.md) (range voting) is not pursued |
| Owner | Edoardo (A), in one PR off `main`. The vote, join, waiting, organizer and create screens are C's in the code map, so C reviews those parts |

## Problem

In a Lucky Draw, the group gets the wildest ladder that everyone ticked. When no ladder was
ticked by everyone, the exchange quietly becomes Classic: everyone gives the floor, with no
tickets and no scratch. That feels wrong. Everyone joined expecting to pick a ticket, and the
create screen told the organizer "Everyone picks a ticket that sets what they spend".

It happens often:

- **One "none for me" vote is enough.** If 1 in 10 people taps it, about 47% of 6-person groups
  and 65% of 10-person groups lose their ticket draw.
- **It also happens by mistake.** The vote says "Tick every ladder you're OK with", which reads
  like a pick-one list. One person ticking only Wild and another ticking only Chill share no
  ladder, so the group goes Classic.

## Decision

1. **Chill is the minimum.** Everyone who joins a Lucky Draw is in for the Chill range: the
   floor up to the Chill top ($20–$50 by default). The group goes higher only if everyone is
   OK with it. A Lucky Draw never falls back to Classic.
2. **The vote is one choice: "How high are you OK going?"** Chill, Spicy or Wild, each meaning
   "up to" its top. The group gets the lowest pick. There is no "none" option.
3. **Groups that want one fixed amount** still choose Classic when they create the exchange.
   Classic exchanges don't change.

What this costs the most cautious person, from the real ticket math (default $20 floor,
Chill top $50):

| Group size | Chill tickets | Chance of paying more than $20 | Average |
|---|---|---|---|
| 3 | 1×$50 · 2×$20 | 33% | $30.0 |
| 4 | 1×$50 · 3×$20 | 25% | $27.5 |
| 6 | 1×$50 · 2×$30 · 3×$20 | 50% | $28.3 |
| 10 | 1×$50 · 2×$35 · 3×$25 · 4×$20 | 60% | $27.5 |
| 16 | 2×$50 · 3×$35 · 5×$25 · 6×$20 | 62% | $28.1 |

Nobody pays more than the Chill top, and the join page shows it before anyone joins. When
the organizer set custom tops, their Chill top is the limit.

## How votes are read

The stored vote stays three yes/no ticks (`chill`, `spicy`, `wild`). No data or API change.

- A person's pick is their highest tick. No tick counts as Chill.
- The group's ladder is the lowest pick among the people taking part in the draw.
- The new vote screen saves a pick as every level up to it: Chill = chill; Spicy = chill and
  spicy; Wild = all three. Old votes are read the same way.
- Every new pick includes Chill, so the new screen alone ends the fallback for new votes. The
  draw-rule change covers votes saved before it, and anything else that sends no ticks.

| Votes | Today | New |
|---|---|---|
| Everyone ticked Chill and Spicy | Spicy | Spicy |
| One person ticked nothing, everyone else Wild | Classic at $20 | Chill |
| One ticked only Wild, another only Chill | Classic at $20 | Chill |
| One ticked Chill and Wild, another only Spicy | Classic at $20 | Spicy |
| Everyone ticked all three | Wild | Wild |

Everything else about the draw stays: the organizer still waits for everyone to vote and
finish the quiz, the pile uses the same tiers (T1, T2), and the group sees only the result
("Your group went Chill").

## Changes

**Backend (Edoardo, A)**

- `src/domain/draw.py`: `choose_ladder` reads votes as above and never returns "classic". With
  no votes at all it returns "chill" (a draw needs 3 people, so this can't happen in use).
  Update its docstring.
- `src/domain/draw_plan.py`: remove the Lucky Draw branch that set everyone to the floor; it
  can no longer run.
- `src/routes/exchanges.py`: the invite message says "Everyone draws a gift ticket from $20 to
  $50, or more if everyone's up for it", using the exchange's floor and Chill top.
- Tests: `tests/test_draw.py` (the three "classic" cases become "chill", plus the cases in the
  table above), `tests/test_draw_route.py` (`test_no_shared_ladder_means_classic_at_the_floor`
  becomes a Chill pile with tickets), `tests/test_exchanges.py` (the invite text).

**Screens (same PR)**

The campfire redesign (#75) moved the vote into Lofi's chat as `BudgetQuestion` in
`static/js/pages/vote.js`. Wayne's `LadderPicker` is no longer used by any page, so it doesn't
change.

- `static/js/pages/vote.js`, `BudgetQuestion`: one choice instead of ticks. Lofi asks "How
  high are you OK going? Everyone's in for Chill, and I'll go as high as everyone's OK with."
  The three choices use the campfire's own one-choice cards, `OptionCards` from
  `createfields.js` (round radio dots, as for Lucky Draw or Classic), not the old cards with
  square ticks, which read as "tick several". The hint says "Tap one." like the chat's other
  one-choice questions. Each card reads "Gifts from $20 up to $50", with the organizer's tops.
  "None of these" goes. "That's my pick" stays off until a card is picked. Someone changing
  their vote sees their current pick; an old vote with no ticks shows as Chill.
- Put the pick-to-ticks mapping in one small helper (for example in `static/js/lib/ladders.js`)
  and check both directions in `tests/test_frontend.py`.
- `static/js/pages/preview.js` (join page): the same line as the invite, from the exchange's
  floor and Chill top: "Everyone draws a gift ticket from $20 to $50, or more if everyone's up
  for it." Nothing more: on a 375 px phone it stays two lines, so "Join with Google" sits
  where it does today. The budget question already says "Only you see your pick".
- Organizer's budget step: above the three ladders, `createsteps.js` says "Friends pick
  privately how high the tickets can go:" (was "vote privately on"). Below them,
  `createfields.js` says "Everyone's in for Chill, and the group goes as high as everyone's OK
  with."
- `static/css/campfire.css`: drop `.ladder__text` and `.chat-col .ladders`, which only the old
  vote cards used.
- `static/js/pages/waiting.js` and `static/js/pages/organizer.js`: "Change my budget ticks"
  becomes "Change my budget pick".
- `static/js/pages/roster.js` (Edoardo's): "N ticked a budget" becomes "N picked a budget".
- `budgetLine` in `static/js/lib/text.js` still has the old wording, but no page uses it since
  #75, so it stays as is.

**Shared docs**

- `docs/PRODUCT.md`: the Floor and Vibe vote key terms, journey 6.2 steps 2–3, J1, J2, D3, and
  the risk line "One cautious voter keeps the group at Chill or Classic".
- Tell Jack that this replaces proposal 2 in `docs/improvements.md`.

## Not changing

- Exchanges already drawn keep their result, including earlier Classic fallbacks. The app
  still shows "Your group went Classic" for them, and gift search keeps their price window
  (the tests in `test_gift_rounds.py` and `test_gift_search.py` stay).
- Classic exchanges.
- The vote shape (`VoteIn`), stored votes, and the draw waiting for every vote.
- The most cautious pick still sets the ladder: Spicy and Wild need everyone.

## Rollout

- Ship before real votes pile up (the scored window opens Nov 8, 1 PM PT). Votes cast under
  the old wording follow the new rule; an old "none" vote becomes Chill, a small overshoot we
  accept.
- No shared-shape change. Tell the team before merging, and ask C to review their screens.
- One PR, so the screens and the draw rule always ship together. Never ship the rule without
  the screens: the old screens promise "everyone simply gives $20".

## Later, if needed

- Show the ticket mix under each choice before the draw ("With 7 people: 1×$100 · 2×$45 ·
  4×$20"). It needs the tier math in the browser, or a small API field.
- Let most people decide the ladder, cutting each ticket down to the person's own top. Only
  if groups ask for more Spicy and Wild draws.
