# Lucky Draw Chill Minimum Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Lucky Draw always ends in a ticket pile. Chill is the minimum everyone accepts by joining, and the budget vote becomes one "up to" pick.

**Architecture:** The stored vote stays three yes/no ticks, so no data or API shape changes. The server reads each vote as "up to" its wildest tick (no tick counts as Chill) and gives the group the mildest pick, so `choose_ladder` never returns "classic". The vote screen saves a pick as every ladder up to it, through two small helpers in `static/js/lib/ladders.js`. The rest is wording and the PRD.

**Tech Stack:** FastAPI and Pydantic (Python 3.11, pytest); plain-JS Preact pages written with `html` templates; node runs the JS helper checks through `run_js` in `tests/test_frontend.py`.

**Spec:** `docs/superpowers/specs/2026-11-08-lucky-draw-chill-minimum-design.md`

**Changed after the first review:** to match the campfire screens, `BudgetQuestion` uses `OptionCards` from `createfields.js` instead of the `vote.js` code in Task 5. The create step's two help lines were tidied (`createsteps.js`, `createfields.js`), and two CSS rules only the old cards used were dropped from `campfire.css`. The join-page line in Task 6 was cut to its first sentence, so it stays two lines on a phone and the join button doesn't move. The spec describes the final version.

---

## Before you start

- Work in a separate worktree off the latest `main`, never in `code/` itself: other sessions use that checkout.
- A new worktree has no `.venv`. Every command block below sets `PY` to the main checkout's Python, because each shell starts fresh. Don't symlink `.venv` into the worktree: `.gitignore` ignores `.venv/` as a folder only, so a symlink would show up as a new file.
- Owners (AGENTS.md code map): `src/domain/`, `src/routes/exchanges.py`, `tests/test_draw*.py`, `tests/test_exchanges.py` and `static/js/pages/roster.js` are Edoardo's (A). `static/js/pages/vote.js`, `preview.js`, `waiting.js`, `organizer.js`, `createfields.js`, `static/js/lib/` and `tests/test_frontend.py` are C's (yh4699-wq); Task 0 tells C first. `docs/PRODUCT.md` is shared.
- One branch, one PR. Agents never merge or deploy (AGENTS.md); stop after the PR is up.
- Leave `budgetLine` in `static/js/lib/text.js` alone: no page uses it since #75.
- `pytest.ini` already passes `-q`. Don't add it again: a second `-q` hides the "N failed, M passed" line the steps below check.
- Every expected result below was checked by a dry run on `715d2a7`, ending with `scripts/check.sh` passing at 803 tests. Counts may grow if `main` moves.

## Files

| File | Change |
|---|---|
| `src/domain/draw.py` | `choose_ladder` reads votes as "up to" and never returns "classic" |
| `src/domain/draw_plan.py` | Remove the Lucky Draw branch that gave everyone the floor |
| `src/routes/exchanges.py` | The invite message names the Chill range |
| `static/js/lib/ladders.js` | New `pickToVote` and `voteToPick` |
| `static/js/pages/vote.js` | `BudgetQuestion` becomes one pick |
| `static/js/pages/preview.js`, `waiting.js`, `organizer.js`, `createfields.js`, `roster.js`, `static/js/lib/steps.js` | "pick" instead of "ticks" |
| `tests/test_draw.py`, `tests/test_draw_route.py`, `tests/test_exchanges.py`, `tests/test_frontend.py` | Tests |
| `docs/PRODUCT.md` | Key terms, journey 6.2, J1–J3, D3, risk table |
| `docs/superpowers/specs/2026-11-08-lucky-draw-chill-minimum-design.md`, `docs/superpowers/plans/2026-11-08-lucky-draw-chill-minimum.md` | The spec and this plan |

---

### Task 0: Branch, docs, and a heads-up to C

**Files:**
- Create: `docs/superpowers/specs/2026-11-08-lucky-draw-chill-minimum-design.md`
- Create: `docs/superpowers/plans/2026-11-08-lucky-draw-chill-minimum.md`

- [ ] **Step 1: Create the worktree and branch from the latest `main`**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code"
git fetch origin --prune
git worktree add "../code-chill-minimum" -b edoardo/chill-minimum origin/main
git -C "../code-chill-minimum" log --oneline -1
```

Expected: the newest `origin/main` commit (when this plan was written: `715d2a7 Redesign Corgift as a cozy campfire game (#75)`, or something newer).

- [ ] **Step 2: Copy the spec and this plan into the branch**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
SCRATCH=/private/tmp/claude-501/-Users-edoardomongardi--claude-spares-spare-ChRoC2/74bfef8c-b8c2-48cb-b23b-85e1c8af0add/scratchpad
mkdir -p docs/superpowers/specs docs/superpowers/plans
cp "$SCRATCH/2026-11-08-lucky-draw-chill-minimum-design.md" docs/superpowers/specs/
cp "$SCRATCH/2026-11-08-lucky-draw-chill-minimum.md" docs/superpowers/plans/
```

If the scratchpad folder is gone (it only lasts one Claude session), ask Edoardo for the two files before going on.

- [ ] **Step 3: Check that the starting point is green**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
PYTHON="/Users/edoardomongardi/Desktop/AISUM Hackathon/code/.venv/bin/python" scripts/check.sh
```

Expected: the last line is `All checks passed.`

- [ ] **Step 4: Tell C before touching their pages (Edoardo posts this in the team chat)**

> Heads-up: I'm changing the Lucky Draw budget vote. Chill becomes the minimum, so a Lucky Draw never falls back to Classic, and the vote becomes one pick (Chill, Spicy or Wild, meaning "up to"). The PR touches C's vote.js, preview.js, waiting.js, organizer.js, createfields.js, lib/ladders.js, lib/steps.js and test_frontend.py: mostly wording, plus the one-pick vote. No data or API shape change. yh4699-wq, could you review those parts when the PR is up? Spec: docs/superpowers/specs/2026-11-08-lucky-draw-chill-minimum-design.md

- [ ] **Step 5: Commit the docs**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
git add docs/superpowers/specs/2026-11-08-lucky-draw-chill-minimum-design.md docs/superpowers/plans/2026-11-08-lucky-draw-chill-minimum.md
git commit -m "Add the spec and plan for Chill as the Lucky Draw minimum" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 1: The draw reads each vote as "up to" its wildest tick

**Files:**
- Modify: `src/domain/draw.py:54-65` (`choose_ladder`)
- Test: `tests/test_draw.py:23-33`, `tests/test_draw_route.py:56-62`

- [ ] **Step 1: Write the failing tests**

In `tests/test_draw.py`, replace the whole `test_choose_ladder` block (lines 23–33) with:

```python
@pytest.mark.parametrize("votes, expected", [
    ([{"chill", "spicy", "wild"}] * 5, "wild"),
    ([{"chill", "wild"}, {"wild"}], "wild"),            # ticks needn't be "in order"
    ([{"chill", "spicy", "wild"}, {"chill", "spicy"}], "spicy"),
    ([{"chill", "spicy", "wild"}, {"chill"}], "chill"),
    ([{"chill", "spicy", "wild"}, set()], "chill"),    # no tick counts as Chill
    ([{"wild"}, {"chill"}], "chill"),                   # a vote means "up to" its wildest tick
    ([{"chill", "wild"}, {"spicy"}], "spicy"),
    ([], "chill"),
])
def test_choose_ladder(votes, expected):
    assert choose_ladder([frozenset(v) for v in votes]) == expected
```

In `tests/test_draw_route.py`, replace the whole `test_no_shared_ladder_means_classic_at_the_floor` function (lines 56–62) with:

```python
def test_a_vote_with_no_ticks_counts_as_chill(client, store):
    ex_id = ready_group(client, store, ladders=("wild",))
    vote(client, ex_id, "cal")                       # an old "none" vote: no ticks at all
    view = draw(client, ex_id)
    assert view["ladder"] == "chill" and view["draw_amount"] is None
    assert view["tiers"] == [{"name": "golden", "amount": 50, "count": 1},
                             {"name": "puppy", "amount": 20, "count": 3}]
    assert view["tickets_left"] == 4 and view["me"]["amount"] is None
    assert len(store.list_tickets(ex_id)) == 4
```

- [ ] **Step 2: Run them and watch them fail**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
PY="/Users/edoardomongardi/Desktop/AISUM Hackathon/code/.venv/bin/python"
"$PY" -m pytest tests/test_draw.py::test_choose_ladder "tests/test_draw_route.py::test_a_vote_with_no_ticks_counts_as_chill"
```

Expected: `5 failed, 4 passed`. Four `test_choose_ladder` cases get `'classic'` instead of `'chill'` or `'spicy'`, and the route test gets ladder `'classic'`.

- [ ] **Step 3: Write the rule**

In `src/domain/draw.py`, replace `choose_ladder` (lines 54–65) with:

```python
def choose_ladder(votes: list[frozenset[str]]) -> str:
    """The group's ladder (D3). Each vote means "up to" its wildest tick, and a vote with no
    ticks counts as Chill, the minimum everyone accepts by joining. The group gets the mildest
    of those, so a Lucky Draw always has tickets and never falls back to Classic.

    `votes` has one entry per participant in the draw.
    """
    def up_to(ticks: frozenset[str]) -> int:
        return max((LADDERS.index(name) for name in ticks if name in LADDERS), default=0)

    return LADDERS[min((up_to(v) for v in votes), default=0)]
```

`LADDERS` is already defined at the top of the file as `("chill", "spicy", "wild")`.

- [ ] **Step 4: Run the draw tests and watch them pass**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
PY="/Users/edoardomongardi/Desktop/AISUM Hackathon/code/.venv/bin/python"
"$PY" -m pytest tests/test_draw.py tests/test_draw_route.py tests/test_tickets.py tests/test_tops.py
```

Expected: all pass, no failures.

- [ ] **Step 5: Commit**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
git add src/domain/draw.py tests/test_draw.py tests/test_draw_route.py
git commit -m "Read each budget vote as up to its wildest tick, with Chill as the minimum" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Drop the floor-for-everyone branch from the draw

`choose_ladder` can no longer return "classic", so the Lucky Draw branch that gave everyone the floor is dead code. The tests from Task 1 already cover the behavior; they must stay green.

**Files:**
- Modify: `src/domain/draw_plan.py:49-62`

- [ ] **Step 1: Remove the branch**

In `src/domain/draw_plan.py`, replace lines 49–62:

```python
    tiers: list[TierView] | None = None
    tickets: list[TicketDoc] = []
    amount: int | None = None            # what everyone spends when there are no tickets
    if lucky:
        ladder = choose_ladder([m.vote.ticked() for m in people])
        if ladder == "classic":
            amount = ex.floor            # D3: Classic at the floor everyone accepted
        else:
            built = build_tiers(len(people), ex.floor, ex.tops[ladder])
            tiers = [TierView(name=t.name, amount=t.amount, count=t.count) for t in built]
            tickets = [TicketDoc(index=t.index, tier=t.tier, amount=t.amount)
                       for t in build_pile(built, rng)]
    else:
        ladder, amount = "classic", ex.classic_amount
```

with:

```python
    tiers: list[TierView] | None = None
    tickets: list[TicketDoc] = []
    amount: int | None = None            # Classic only: what everyone spends
    if lucky:
        ladder = choose_ladder([m.vote.ticked() for m in people])   # never Classic (D3)
        built = build_tiers(len(people), ex.floor, ex.tops[ladder])
        tiers = [TierView(name=t.name, amount=t.amount, count=t.count) for t in built]
        tickets = [TicketDoc(index=t.index, tier=t.tier, amount=t.amount)
                   for t in build_pile(built, rng)]
    else:
        ladder, amount = "classic", ex.classic_amount
```

- [ ] **Step 2: Run the draw tests**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
PY="/Users/edoardomongardi/Desktop/AISUM Hackathon/code/.venv/bin/python"
"$PY" -m pytest tests/test_draw.py tests/test_draw_route.py tests/test_tickets.py tests/test_tops.py
```

Expected: all pass, no failures.

- [ ] **Step 3: Commit**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
git add src/domain/draw_plan.py
git commit -m "Drop the draw's floor-for-everyone branch, which can no longer run" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: The invite names the Chill range

**Files:**
- Modify: `src/routes/exchanges.py:93-95` (inside `invite_text`)
- Test: `tests/test_exchanges.py` (`test_create_lucky_exchange`, plus one new test right after it)

- [ ] **Step 1: Write the failing tests**

In `tests/test_exchanges.py`, inside `test_create_lucky_exchange`, replace this line:

```python
    assert "The smallest budget is $20" in answer["invite_text"]
```

with:

```python
    assert ("Everyone draws a gift ticket from $20 to $50, or more if everyone's up for it."
            in answer["invite_text"])
```

Keep the next line (`assert "at least" not in answer["invite_text"]`). Then add this test right after `test_create_lucky_exchange`:

```python
def test_invite_uses_the_organizers_chill_top(client):
    body = create_body(tops={"chill": 40, "spicy": 80, "wild": 200})
    answer = client.post("/api/exchanges", json=body, headers=ORG).json()
    assert "from $20 to $40, or more" in answer["invite_text"]
```

- [ ] **Step 2: Run them and watch them fail**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
PY="/Users/edoardomongardi/Desktop/AISUM Hackathon/code/.venv/bin/python"
"$PY" -m pytest tests/test_exchanges.py::test_create_lucky_exchange tests/test_exchanges.py::test_invite_uses_the_organizers_chill_top
```

Expected: `2 failed`, both because the invite still says "The smallest budget is $20, and we each vote privately on how wild it can get."

- [ ] **Step 3: Change the invite**

In `src/routes/exchanges.py`, inside `invite_text`, replace:

```python
        budget = (f"The smallest budget is ${ex.floor}, and we each vote privately "
                  "on how wild it can get.")
```

with:

```python
        budget = (f"Everyone draws a gift ticket from ${ex.floor} to ${ex.tops['chill']}, "
                  "or more if everyone's up for it.")
```

- [ ] **Step 4: Run the exchange tests and watch them pass**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
PY="/Users/edoardomongardi/Desktop/AISUM Hackathon/code/.venv/bin/python"
"$PY" -m pytest tests/test_exchanges.py tests/test_tops.py
```

Expected: all pass, no failures.

- [ ] **Step 5: Commit**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
git add src/routes/exchanges.py tests/test_exchanges.py
git commit -m "Say the Chill range in the group-chat invite" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Helpers that turn a pick into ticks and back

**Files:**
- Modify: `static/js/lib/ladders.js` (append after `groupResult`, the end of the file)
- Test: `tests/test_frontend.py` (new test right after `test_group_lines`)

- [ ] **Step 1: Write the failing test**

In `tests/test_frontend.py`, add this right after the `test_group_lines` function (before the `# --- the exchange page's steps (C4)` comment):

```python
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
```

- [ ] **Step 2: Run it and watch it fail**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
PY="/Users/edoardomongardi/Desktop/AISUM Hackathon/code/.venv/bin/python"
"$PY" -m pytest tests/test_frontend.py::test_a_budget_pick_means_up_to_that_ladder
```

Expected: `1 failed`, with `TypeError: m.pickToVote is not a function` in the output.

- [ ] **Step 3: Add the helpers**

Append to the end of `static/js/lib/ladders.js`:

```js

// The budget pick (J2): Chill, Spicy or Wild, meaning "up to" that ladder. The server stores
// ticks, so a pick saves every ladder up to it. A saved vote with no ticks reads as Chill.
const PICK_ORDER = ['chill', 'spicy', 'wild'];

export function pickToVote(pick) {
  const upTo = PICK_ORDER.indexOf(pick);
  return { chill: upTo >= 0, spicy: upTo >= 1, wild: upTo >= 2 };
}

export function voteToPick(vote) {
  if (!vote) return null;
  return vote.wild ? 'wild' : vote.spicy ? 'spicy' : 'chill';
}
```

- [ ] **Step 4: Run it and watch it pass**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
PY="/Users/edoardomongardi/Desktop/AISUM Hackathon/code/.venv/bin/python"
"$PY" -m pytest tests/test_frontend.py
```

Expected: all pass, no failures.

- [ ] **Step 5: Commit**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
git add static/js/lib/ladders.js tests/test_frontend.py
git commit -m "Add helpers that save a budget pick as every ladder up to it" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: The budget question becomes one pick

**Files:**
- Modify: `static/js/pages/vote.js` (the whole file, 72 lines today)

- [ ] **Step 1: Replace `static/js/pages/vote.js`**

Replace the file's contents with:

```js
// The private budget pick (J2, J3), asked by Lofi inside the chat: Chill, Spicy or Wild, each
// meaning "up to" that ladder. Everyone's in for Chill. Only this person sees the pick, and it
// can change until the draw.
import { html, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { LADDER_LABELS, pickToVote, voteToPick } from '../lib/ladders.js';
import { Button, ErrorBox } from './shared.js';
import { ChatShell } from './chat.js';

function Tick({ on }) {
  return html`<span class="ladder__tick" aria-hidden="true">${on ? '✓' : ''}</span>`;
}

export function BudgetQuestion({ ex, onSaved, inChat = false }) {
  const [pick, setPick] = useState(voteToPick(ex.me.vote));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const floor = ex.budget.floor;
  const tops = ex.budget.ladders || {};

  async function save() {
    if (busy || !pick) return;
    setBusy(true);
    setError(null);
    try {
      const next = await api.put(`/api/exchanges/${ex.exchange_id}/vote`, pickToVote(pick));
      track('voted', ex.exchange_id);
      onSaved(next);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return html`<div class="chat-q">
      <p class="chat-q__text chat-q__text--long">${inChat ? 'Two little things before I make your card. First, gift budgets! ' : ''}How high are you OK going? Everyone's in for Chill, and I'll go as high as everyone's OK with.</p>
      <p class="chat-q__help">Only you see your pick, and you can change it until the draw.</p>
    </div>
    <div class="ladders" role="radiogroup" aria-label="How high you're OK going">
      ${['chill', 'spicy', 'wild'].filter((k) => tops[k] != null).map((k) => html`<button key=${k} type="button"
        role="radio" class=${`ladder${pick === k ? ' is-on' : ''}`} aria-checked=${pick === k ? 'true' : 'false'}
        onClick=${() => setPick(k)}>
        <span class="ladder__text"><span class="ladder__name">${LADDER_LABELS[k]}</span>
          <span class="ladder__range">Gifts from $${floor} up to $${tops[k]}</span></span>
        <${Tick} on=${pick === k} />
      </button>`)}
    </div>
    <${ErrorBox} error=${error} />
    <${Button} onClick=${save} busy=${busy} busyText="Saving…" disabled=${!pick}>That's my pick</${Button}>`;
}

// On its own: changing the pick later, or someone who finished the chat without one.
export function VoteStep({ ex, onSaved, onBack }) {
  return html`<${ChatShell} step=${8} total=${8} label="Your budget pick" emote="gift" onBack=${onBack} short=${true} talkKey="vote">
    <${BudgetQuestion} ex=${ex} onSaved=${onSaved} />
  </${ChatShell}>`;
}
```

- [ ] **Step 2: Run the frontend checks (every file parses, pages stay under 200 lines)**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
PY="/Users/edoardomongardi/Desktop/AISUM Hackathon/code/.venv/bin/python"
"$PY" -m pytest tests/test_frontend.py
```

Expected: all pass, no failures.

- [ ] **Step 3: Commit**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
git add static/js/pages/vote.js
git commit -m "Ask for one budget pick instead of ticks, with Chill as the minimum" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 4: Try it in a browser (Edoardo, by hand)**

Google sign-in only works when Edoardo types `http://localhost:8000` into his own browser, so an agent can't do this step. Stop any other server on port 8000 first. `STORE=memory` keeps the run off the real Firestore. The chat makes a couple of real model calls, which is fine for one check.

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
ln -s ../code/.env .env        # .gitignore ignores .env, so the link is never committed
STORE=memory "/Users/edoardomongardi/Desktop/AISUM Hackathon/code/.venv/bin/python" -m uvicorn src.main:app --port 8000
```

Check:
- In a Lucky Draw exchange, the chat's budget question shows three cards and no "None of these".
- Tapping a card selects only that card, and "That's my pick" stays off until one is picked.
- "Change my budget pick" (waiting screen) reopens the question with the saved pick selected.

Stop the server with Ctrl+C when done.

---

### Task 6: Say "pick" everywhere else

**Files:**
- Modify: `static/js/pages/preview.js:54`, `static/js/pages/waiting.js:42`, `static/js/pages/organizer.js:84`, `static/js/pages/createfields.js:93-94`, `static/js/pages/roster.js:43`, `static/js/lib/steps.js:3,26`

- [ ] **Step 1: Join page, `static/js/pages/preview.js`**

Replace:

```js
The smallest budget is $${p.budget.floor}. You'll tick privately how high it can go.
```

with:

```js
Everyone draws a gift ticket from $${p.budget.floor} to $${p.budget.ladders.chill}, or more if everyone's up for it. You'll pick privately how high it can go.
```

The line is inside `p.budget.mode === 'lucky' && …`, and Lucky Draw budgets always carry `ladders`.

- [ ] **Step 2: `static/js/pages/waiting.js` and `static/js/pages/organizer.js`**

In both files, replace `Change my budget ticks` with `Change my budget pick`.

- [ ] **Step 3: Organizer help, `static/js/pages/createfields.js`**

Replace:

```js
    <p class="setup-box__help">Each friend privately ticks the ladders they're OK with, and the group gets the
      wildest one everybody ticked.</p>
```

with:

```js
    <p class="setup-box__help">Everyone's in for Chill. Each friend privately picks how high they're OK going,
      and the group goes as high as everyone's OK with.</p>
```

- [ ] **Step 4: Member list, `static/js/pages/roster.js`**

Replace `ticked a budget` with `picked a budget`.

- [ ] **Step 5: Comments in `static/js/lib/steps.js`**

Replace `changing the budget ticks` (line 3) with `changing the budget pick`. Replace the line-26 comment:

```js
// The draw waits for everyone: quiz done and, in Lucky Draw, a vote (ticking none counts).
```

with:

```js
// The draw waits for everyone: quiz done and, in Lucky Draw, a budget pick (an old vote with no ticks counts).
```

- [ ] **Step 6: Check that no "ticks" wording is left, then run the frontend tests**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
git grep -n -i -E "tick(s|ed|ing)? " -- static/js | grep -v -E ":[0-9]+:[[:space:]]*//"
PY="/Users/edoardomongardi/Desktop/AISUM Hackathon/code/.venv/bin/python"
"$PY" -m pytest tests/test_frontend.py
```

Expected: the grep skips code comments (two new comments rightly describe the stored ticks) and prints only `static/js/components/LadderPicker.js` ("Ticking none is fine."). That's Wayne's component, which no page uses since #75, so it stays. The tests all pass.

- [ ] **Step 7: Commit**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
git add static/js/pages/preview.js static/js/pages/waiting.js static/js/pages/organizer.js static/js/pages/createfields.js static/js/pages/roster.js static/js/lib/steps.js
git commit -m "Say budget pick instead of ticks, and name the Chill range on the join page" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Update the PRD

**Files:**
- Modify: `docs/PRODUCT.md` (lines 102–104, 138–146, 231–233, 264, 476)

- [ ] **Step 1: Key terms (lines 102–104)**

Replace:

```markdown
| Floor | The smallest amount in a Lucky Draw exchange, set by the organizer; everyone who joins accepts it |
| Ladder | A range of ticket amounts: **Chill**, **Spicy** or **Wild** |
| Vibe vote | Each participant privately ticks the ladders they're OK with |
```

with:

```markdown
| Floor | The smallest ticket in a Lucky Draw exchange, set by the organizer |
| Ladder | A range of ticket amounts from the floor up: **Chill**, **Spicy** or **Wild**. Everyone who joins is in for Chill |
| Vibe vote | Each participant privately picks how high they're OK going: Chill, Spicy or Wild |
```

- [ ] **Step 2: Journey 6.2, steps 2–3 (lines 138–146)**

Replace:

```markdown
2. Sees the exchange: name, occasion, gift day, who has joined so far, and how the budget
   works ("Everyone gives at least $20. You'll vote privately on how wild it can get").
   Taps **Join** and signs in with Google.
3. **Vibe vote** (Lucky Draw only): privately taps every ladder they're OK with:
   - Chill, $20–$50;
   - Spicy, $20–$100;
   - Wild, $20–$300.

   Nobody else ever sees these taps.
```

with:

```markdown
2. Sees the exchange: name, occasion, gift day, who has joined so far, and how the budget
   works ("Everyone draws a gift ticket from $20 to $50, or more if everyone's up for it").
   Taps **Join** and signs in with Google.
3. **Vibe vote** (Lucky Draw only): privately picks how high they're OK going:
   - Chill, up to $50 (everyone is in for at least this);
   - Spicy, up to $100;
   - Wild, up to $300.

   Nobody else ever sees the pick.
```

- [ ] **Step 3: J1–J3 (lines 231–233)**

Replace:

```markdown
| J1 | Before joining, the exchange page shows name, occasion, gift day, first names of those who joined and the budget rules. For Lucky Draw it shows the floor everyone accepts by joining | P0 |
| J2 | Vibe vote: each participant privately ticks any of Chill, Spicy and Wild that they're OK with (ticking none is fine), and can change their ticks until the draw | P0 |
| J3 | Nobody sees anyone else's ticks, not even the organizer | P0 |
```

with:

```markdown
| J1 | Before joining, the exchange page shows name, occasion, gift day, first names of those who joined and the budget rules. For Lucky Draw it shows the Chill range everyone accepts by joining | P0 |
| J2 | Vibe vote: each participant privately picks one of Chill, Spicy and Wild, meaning "up to" that ladder, and can change it until the draw. Everyone is in for Chill | P0 |
| J3 | Nobody sees anyone else's pick, not even the organizer | P0 |
```

- [ ] **Step 4: D3 (line 264)**

Replace:

```markdown
| D3 | Ladder choice: the wildest ladder that **every** participant ticked. If no ladder was ticked by everyone, the exchange becomes Classic at the floor amount, which everyone accepted by joining. The group sees only the result ("Your group went Spicy" or "Your group went Classic: everyone gives $20") | P0 |
```

with:

```markdown
| D3 | Ladder choice: the mildest pick among the participants, so the group goes only as high as **everyone** is OK with. Chill is the minimum, so a Lucky Draw always has tickets. The group sees only the result ("Your group went Spicy") | P0 |
```

- [ ] **Step 5: Risk table (line 476)**

Replace `| One cautious voter keeps the group at Chill or Classic |` with `| One cautious voter keeps the group at Chill |`. Keep the rest of the row.

- [ ] **Step 6: Check nothing old is left**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
grep -n -E "ticks|ticked|ticking|taps every|went Classic" docs/PRODUCT.md
```

Expected: no output.

- [ ] **Step 7: Commit**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
git add docs/PRODUCT.md
git commit -m "Update the PRD: Chill is the Lucky Draw minimum and the vote is one pick" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Check everything, open the PR, stop for review

- [ ] **Step 1: Run every check**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
git fetch origin && git rebase origin/main
PYTHON="/Users/edoardomongardi/Desktop/AISUM Hackathon/code/.venv/bin/python" scripts/check.sh
```

Expected: the last line is `All checks passed.` If the rebase hits a conflict, fix it only in this plan's files. If it touches another owner's file, stop and ask Edoardo.

- [ ] **Step 2: Read the whole diff once**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
git diff origin/main --stat
git diff origin/main
```

Expected: only the files in this plan's Files table.

- [ ] **Step 3: Push and open the PR**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code-chill-minimum"
git push -u origin edoardo/chill-minimum
gh pr create --base main --title "Make Chill the Lucky Draw minimum and the budget vote one pick" --body-file - <<'EOF'
A Lucky Draw no longer falls back to Classic when the budget votes don't line up. Chill is now the minimum everyone accepts by joining, and the budget question is one pick (Chill, Spicy or Wild) that means "up to". The group still goes only as high as everyone is OK with.

- Votes are still stored as three ticks, so there's no data or API change. A pick saves every ladder up to it, and an old vote with no ticks counts as Chill.
- The invite, join page, chat question, organizer help and member list say "pick" instead of "ticks".
- PRD updated (key terms, journey 6.2, J1–J3, D3, risk table). The spec and plan are in docs/superpowers/.

C's files touched: vote.js, preview.js, waiting.js, organizer.js, createfields.js, lib/ladders.js, lib/steps.js, test_frontend.py.

Checked: scripts/check.sh passes. Browser check: (write "done" or "not done yet" here before posting).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
```

- [ ] **Step 4: Stop for review**

Don't merge or deploy. Ask Edoardo for a quick review. He posts in the team chat:

> PR is up for the Lucky Draw change: Chill is now the minimum, so draws never fall back to Classic, and the vote is one pick. yh4699-wq, could you look at your screens in it? Jack: this replaces proposal 2 (range voting) in docs/improvements.md.

- [ ] **Step 5: After Edoardo merges (cleanup)**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/code"
git worktree remove "../code-chill-minimum"
git branch -D edoardo/chill-minimum
```

`-D` is needed because a squash merge leaves the branch's own commits outside `main`. Deploying stays a human step (`scripts/deploy.sh` from `main`, after telling the team).
