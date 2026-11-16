# Get my card: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Someone who opens a shared Gift Personality card can get their own card from a short chat with Lofi, without starting an exchange, and bring it to their next gift exchange.

**Architecture:** A `solo` flag marks a hidden one-person "just me" campfire, so the quiz, Lofi's calls, cards and card reuse all work as they do. Each person has one, with an id built from their uid. Every route that previews, joins or changes a campfire refuses it, Home leaves it out, and /team counts it on its own row. Its quiz stops before the gift-day question. On the page, a small pure module (`lib/cardask.js`) decides what Lofi offers under a shared card and where **Get my card** leads, and a new end screen (`pages/solo.js`) leads into a real exchange.

**Tech Stack:** FastAPI and Pydantic, the memory and Firestore stores, plain ES modules with Preact + htm (no build step), pytest, node for the page modules (`run_js` in `tests/test_frontend.py`), Playwright for the look in the local stand-in.

**Spec:** [docs/superpowers/specs/2026-11-15-get-my-card-design.md](../specs/2026-11-15-get-my-card-design.md), approved by Edoardo. Read it before Task 1.

---

## Before you start

### Where, and who for

- Repo folder: `/Users/edoardomongardi/Desktop/AISUM Hackathon/code-get-my-card`, a git worktree of the private repo `EdoardoMongardi/aisum-hackathon-jwm`. All commands run from there unless a step says otherwise.
- **Don't work in the main `code` folder.** Other sessions use it.
- **Two PRs, one at a time:**
  - **PR 1, the server (Tasks 1 to 6):** on `edoardo/get-my-card`, which already holds the spec and this plan. If `origin/main` moved past `4975e96`, run `git fetch origin && git rebase origin/main` first.
  - **PR 2, the pages (Tasks 7 to 16):** starts only after PR 1 **and** share links are both merged into `main`, on a new branch `edoardo/get-my-card-pages` from the latest `main` (Task 7).
- You work for Edoardo (team JWM, AISUM Hackathon 2026). Questions go to him.

### Rules to keep

- Read `AGENTS.md` first. Its hard rules apply. Above all: never use the AISUM LLM budget for coding, never put a key in a tracked file, and run `scripts/check.sh` before every push.
- **Never merge, and never deploy.** When a PR is up, stop and ask Edoardo for a review. Start PR 2 only after he has merged PR 1 and share links is on `main`.
- **No split by workstream.** Edoardo builds every part himself, so this plan edits B's quiz files (`quiz.py`, `questionnaire.py`, `reuse.py`) and C's pages. Each PR description says so. Don't touch files this plan doesn't list.
- **Leave share links' files alone:** `roster.js`, `invite.js`, `CardShare.js`, `ShareBar.js`, `lib/clipboard.js`, `brand.js`, the picture files and `src/routes/events.py`. This feature adds no event names.
- Chinese lines follow `docs/i18n.md`. They're written out in Task 13; keep them as they are unless Edoardo changes them.
- Keep comments and docs short and in plain language, like the code around them.
- Commit messages: short and plain, ending with the attribution line your session asks for.

### Python for this folder

This worktree has no `.venv` of its own. Use the main checkout's, which is read-only for you:

- tests: `../code/.venv/bin/python -m pytest ...`
- the full check: `PYTHON=../code/.venv/bin/python scripts/check.sh` (the script takes `PYTHON` from the environment)

### How the tests work

- `scripts/check.sh` runs four checks:
  - ruff with rules `E9` and `F`, so **an unused import fails**: each task adds only the imports it uses;
  - a syntax check of every `static/**/*.js`;
  - `pytest`;
  - the secret scan.
- **Server tests** use the fixtures in `tests/conftest.py` (`client`, `store`, `llm`, `clock`).
  - `tests.fakes.user_headers(uid)` signs a request in as `uid`, with first name `uid.title()`.
  - `tests.helpers` has `create`, `join` and `finish_quiz`.
  - `FakeLLM` raises once it runs out of scripted replies, and Lofi then uses his fixed versions.
- **Page tests** in `tests/test_frontend.py` run a pure module in node with `run_js(module, expr)`, where `m` is the module. Two existing checks bite:
  - every `pages/*.js` file stays under 200 lines;
  - a page that calls `api.*` must render `ErrorBox`.

### Already tried once

Before this plan was written, all of its code ran in a throwaway copy of the branch:

- **Task by task:** applied in order, every task left ruff and `pytest` green; at the end there were 957 tests (28 new) and `scripts/check.sh` passed.
- **By eye:** in the local stand-in, the browser check in Task 14 passed all 20 of its checks:
  - signed out;
  - Get my card;
  - the 14-question chat;
  - the end screen on a phone and a laptop;
  - Home;
  - See my card;
  - your own card;
  - Chinese;
  - a solo campfire's preview refused.

You still run every check yourself. Patches are written for `git apply` from the repo root. If one doesn't apply because `main` moved, make the same change by hand: the `+` and `-` lines are exact.

## File map

| File | Change | What it does |
|---|---|---|
| `src/models.py` | changed | `ExchangeDoc.solo` and `MembershipDoc.solo` |
| `src/schemas.py` | changed | `ExchangeOut.solo`, `MyCardOut.solo`, `SoloIn`, `SoloOut` |
| `src/store/memory.py`, `src/store/firestore.py` | changed | The host's membership copies `solo` |
| `src/views.py` | changed | The campfire view says `solo` |
| `src/routes/common.py` | changed | `solo_id(uid)` and `load_group()` |
| `src/routes/me.py` | changed | `POST /api/me/solo`; Home leaves the solo campfire out |
| `src/routes/cards.py` | changed | The `/x/{id}` link preview treats a solo campfire as unknown (added during review) |
| `src/routes/exchanges.py` | changed | Eight routes load the campfire with `load_group` |
| `src/agent/questionnaire.py`, `src/agent/quiz.py` | changed | `last_step(ex)`: 14 for solo; the gift day is saved by its own step |
| `src/agent/reuse.py` | changed | `MyCardOut.solo`; reusing a card in a solo campfire finishes it |
| `src/team_stats.py`, `static/js/team/main.js`, `static/css/team.css` | changed | Solo campfires on their own row; the "Cards made alone" tile |
| `tests/test_get_my_card.py` | new | The server's tests |
| `tests/test_team_stats.py` | changed | One test |
| `static/js/lib/steps.js` | changed | A solo campfire: the chat, then the `'solo'` step |
| `static/js/lib/cardask.js` | new | `cardAsk()` and `myCardPath()` |
| `static/js/pages/cardpage.js` | changed | Lofi's panel: Get my card, See my card, or Start a gift exchange with this card |
| `static/js/pages/solo.js` | new | The end screen |
| `static/js/pages/exchange.js` | changed | The `'solo'` view; in a solo campfire the chat's back arrow goes Home |
| `static/js/pages/reuse.js`, `static/js/pages/cardstep.js` | changed | "You made your {persona} card with me"; "Friends who open your card can get their own" |
| `static/js/i18n/zh-quiz.js` | changed | The Chinese lines |
| `tests/test_frontend.py` | changed | Steps, `cardAsk`, `myCardPath`, the pages and the Chinese lines |
| `AGENTS.md`, `docs/PRODUCT.md`, both specs | changed | Code map, the card loop, the statuses |
| `redesign-shots/harness/get-my-card.mjs` (outside the repo) | new | The browser check in the local stand-in |

---

# PR 1: the server (Tasks 1 to 6)

### Task 1: One "just me" campfire per person, off Home's list

**Files:**
- Create: `tests/test_get_my_card.py`
- Modify: `src/models.py`, `src/schemas.py`, `src/store/memory.py`, `src/store/firestore.py`, `src/views.py`, `src/routes/common.py`
- Replace: `src/routes/me.py`

- [ ] **Step 1: Write the failing test**

```bash
cat > tests/test_get_my_card.py <<'EOF'
"""Get my card: someone who opens a shared card can get their own, in a hidden one-person
"just me" campfire, and bring it to a real exchange later. Nobody can preview, join, vote in,
edit or draw a solo campfire, and it stays off Home's list."""
from src.domain.dates import DRAW_DEADLINE
from src.routes.common import solo_id
from tests.fakes import user_headers
from tests.helpers import create

TZ = {"timezone": "America/New_York"}


def solo(client, uid: str = "mia") -> str:
    answer = client.post("/api/me/solo", json=TZ, headers=user_headers(uid))
    assert answer.status_code == 200, answer.text
    return answer.json()["exchange_id"]


def code(answer) -> str:
    return answer.json()["error"]["code"]


def test_one_solo_campfire_per_person(client):
    mine = solo(client, "mia")
    assert solo(client, "mia") == mine == solo_id("mia")
    assert solo(client, "ben") != mine
    view = client.get(f"/api/exchanges/{mine}", headers=user_headers("mia")).json()
    assert view["solo"] is True and view["is_organizer"] is True
    assert [m["first_name"] for m in view["members"]] == ["Mia"]
    assert view["budget"]["mode"] == "classic" and view["me"]["quiz_done"] is False


def test_get_my_card_needs_sign_in_and_a_real_time_zone(client):
    assert client.post("/api/me/solo", json=TZ).status_code == 401
    bad = client.post("/api/me/solo", json={"timezone": "Mars/Base"}, headers=user_headers("mia"))
    assert bad.status_code == 422 and code(bad) == "VALIDATION"


def test_get_my_card_is_outside_the_daily_campfire_limit(client):
    for _ in range(5):
        create(client, "mia")
    assert solo(client, "mia") == solo_id("mia")


def test_new_solo_campfires_close_with_the_draws_but_yours_still_opens(client, clock):
    mine = solo(client, "mia")
    clock.set(DRAW_DEADLINE)
    assert solo(client, "mia") == mine
    late = client.post("/api/me/solo", json=TZ, headers=user_headers("ben"))
    assert late.status_code == 409 and code(late) == "TOO_LATE"


def test_home_leaves_the_solo_campfire_out(client):
    group = create(client, "mia")
    solo(client, "mia")
    rows = client.get("/api/me/exchanges", headers=user_headers("mia")).json()
    assert [row["exchange_id"] for row in rows] == [group]
EOF
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `../code/.venv/bin/python -m pytest tests/test_get_my_card.py -q`
Expected: `ERROR tests/test_get_my_card.py` with `ImportError: cannot import name 'solo_id' from 'src.routes.common'`

- [ ] **Step 3: Write the code.** The flag on the campfire and on the host's membership:

```bash
git apply <<'PATCH'
--- a/src/models.py
+++ b/src/models.py
@@ -53,6 +53,7 @@ class ExchangeDoc(BaseModel):
     draw_amount: int | None = None         # after a Classic or fallback draw: what everyone spends
     removed_uids: list[str] = Field(default_factory=list)   # removed before the draw; can't rejoin
     names_revealed_at: datetime | None = None   # the host showed every giver their recipient's name early
+    solo: bool = False                     # "just me": one person's card chat (Get my card)
 
 
 class Vote(BaseModel):
@@ -160,6 +161,7 @@ class MembershipDoc(BaseModel):
     name: str
     role: Literal["organizer", "member"]
     joined_at: datetime
+    solo: bool = False                     # their "just me" campfire: not on Home's list
 
 
 class UserDoc(BaseModel):
PATCH
```

The response shapes: the campfire says `solo`, and the new route's body and answer.

```bash
git apply <<'PATCH'
--- a/src/schemas.py
+++ b/src/schemas.py
@@ -153,6 +153,7 @@ class ExchangeOut(PreviewOut):
     circle: list[PersonaFace] | None
     me: MyState
     names_revealed_early: bool = False   # the host revealed every name before the usual time
+    solo: bool = False                   # a "just me" campfire: the chat, then the card
 
 
 class VoteIn(BaseModel):
@@ -309,3 +310,12 @@ class MyCardOut(BaseModel):
 
 class ReuseCardIn(BaseModel):
     from_exchange_id: str
+
+
+class SoloIn(BaseModel):
+    """Get my card: the browser's time zone, for the solo campfire's dates."""
+    timezone: str = Field(min_length=1, max_length=64)
+
+
+class SoloOut(BaseModel):
+    exchange_id: str
PATCH
```

Both stores copy the flag onto the host's membership:

```bash
git apply <<'PATCH'
--- a/src/store/firestore.py
+++ b/src/store/firestore.py
@@ -84,7 +84,7 @@ class FirestoreStore:
         batch.set(self._members(exchange.id).document(organizer.uid), _dump(organizer))
         batch.set(self._membership(organizer.uid, exchange.id), _dump(MembershipDoc(
             exchange_id=exchange.id, name=exchange.name, role="organizer",
-            joined_at=organizer.joined_at)))
+            joined_at=organizer.joined_at, solo=exchange.solo)))
         batch.commit()
 
     def get_exchange(self, exchange_id: str) -> ExchangeDoc | None:
--- a/src/store/memory.py
+++ b/src/store/memory.py
@@ -43,7 +43,7 @@ class MemoryStore:
             self._members[exchange.id] = {organizer.uid: organizer.model_copy(deep=True)}
             self._add_membership(organizer.uid, MembershipDoc(
                 exchange_id=exchange.id, name=exchange.name, role="organizer",
-                joined_at=organizer.joined_at))
+                joined_at=organizer.joined_at, solo=exchange.solo))
 
     def get_exchange(self, exchange_id: str) -> ExchangeDoc | None:
         with self._lock:
PATCH
```

```bash
git apply <<'PATCH'
--- a/src/views.py
+++ b/src/views.py
@@ -122,7 +122,8 @@ def exchange_out(ex: ExchangeDoc, members: list[MemberDoc], tickets: list[Ticket
         draw_amount=ex.draw_amount,
         circle=circle_out(ex, people),
         me=my_state,
-        names_revealed_early=ex.names_revealed_at is not None)
+        names_revealed_early=ex.names_revealed_at is not None,
+        solo=ex.solo)
 
 
 def exchange_view(st: Store, exchange_id: str, uid: str) -> ExchangeOut:
PATCH
```

`solo_id`: the same id for a person every time, so two taps at once can't make two campfires.

```bash
git apply <<'PATCH'
--- a/src/routes/common.py
+++ b/src/routes/common.py
@@ -1,6 +1,7 @@
 """Small helpers every route uses. B's routes may use them too."""
 from __future__ import annotations
 
+import hashlib
 import random
 import secrets
 from datetime import datetime
@@ -46,3 +47,10 @@ ID_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"   # no look-alike characters
 def new_id() -> str:
     """A 10-character id for an exchange or a card: hard to guess, easy to read."""
     return "".join(secrets.choice(ID_ALPHABET) for _ in range(10))
+
+
+def solo_id(uid: str) -> str:
+    """The id of this person's "just me" campfire. The same every time, so two taps at once
+    can't make two of them."""
+    digest = hashlib.sha256(f"solo:{uid}".encode()).digest()
+    return "".join(ID_ALPHABET[b % len(ID_ALPHABET)] for b in digest[:10])
PATCH
```

Replace `src/routes/me.py`. Home skips the solo campfire, and `POST /api/me/solo` returns it, making it the first time. On Firestore the second of two simultaneous creates fails, because `create` refuses an id that exists. The route then reads back the one the first request made.

```bash
cat > src/routes/me.py <<'EOF'
"""The signed-in person's own list of exchanges (Task A8), and their "just me" campfire for
Get my card."""
from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, Request

from ..auth import User, require_user
from ..catalog import occasion_label
from ..domain.dates import draws_open, local_today, valid_timezone
from ..errors import Invalid, NotFound, TooLate
from ..i18n import get_lang
from ..models import ExchangeDoc, MemberDoc, QuizState
from ..schemas import MyExchangeOut, SoloIn, SoloOut
from .common import now, solo_id, store

router = APIRouter()


@router.get("/api/me/exchanges", response_model=list[MyExchangeOut])
def my_exchanges(request: Request, user: User = Depends(require_user)):
    """Every exchange the caller is in, newest first. Their "just me" campfire isn't one."""
    st = store(request)
    out = []
    for m in st.list_memberships(user.uid):
        if m.solo:
            continue
        ex = st.get_exchange(m.exchange_id)
        if ex is None:
            continue
        out.append(MyExchangeOut(
            exchange_id=ex.id, name=ex.name,
            occasion_label=occasion_label(ex.occasion, ex.custom_occasion),
            gift_day=ex.gift_day, status=ex.status, role=m.role))
    return out


def solo_exchange(exchange_id: str, user: User, tz: str, t: datetime) -> ExchangeDoc:
    """A "just me" campfire: one person and Lofi. No budget vote (Classic, no amount) and no
    gift day to keep (today, never used). Nobody else can see, join or draw it."""
    return ExchangeDoc(
        id=exchange_id, name="Just me", occasion="custom", gift_day=local_today(tz, t),
        timezone=tz, style="in_person", budget_mode="classic", organizer_uid=user.uid,
        organizer_first_name=user.first_name, member_count=1, created_at=t, solo=True)


@router.post("/api/me/solo", response_model=SoloOut)
def my_solo_campfire(body: SoloIn, request: Request, user: User = Depends(require_user)):
    """Get my card: the caller's own "just me" campfire, made the first time. One per person,
    so it isn't part of the 5-a-day campfire limit. Its quiz is the 15-step one, and it ends
    before the gift-day question."""
    st, t = store(request), now(request)
    exchange_id = solo_id(user.uid)
    ex = st.get_exchange(exchange_id)
    if ex is not None:
        if not (ex.solo and ex.organizer_uid == user.uid):
            raise NotFound("We couldn't find your card chat. Try again?")
        return SoloOut(exchange_id=exchange_id)
    if not draws_open(t):
        raise TooLate("Corgift wraps up on Dec 3, so new cards are closed. Thanks for playing!")
    if not valid_timezone(body.timezone):
        raise Invalid("We couldn't read your time zone. Reload the page and try again.")
    host = MemberDoc(uid=user.uid, first_name=user.first_name, email=user.email, joined_at=t,
                     lang=get_lang(request), quiz=QuizState(version=2))
    try:
        st.create_exchange(solo_exchange(exchange_id, user, body.timezone, t), host)
    except Exception:
        # Two taps at once: the other request made it first, and that's the one to open.
        if st.get_exchange(exchange_id) is None:
            raise
    return SoloOut(exchange_id=exchange_id)
EOF
```

- [ ] **Step 4: Run the tests**

Run: `../code/.venv/bin/python -m pytest tests/test_get_my_card.py -q && ../code/.venv/bin/python -m pytest -q`
Expected: `5 passed`, then the whole suite passes.

- [ ] **Step 5: Commit**

```bash
git add src/models.py src/schemas.py src/store/memory.py src/store/firestore.py src/views.py src/routes/common.py src/routes/me.py tests/test_get_my_card.py
git commit -m "Get my card: one \"just me\" campfire per person, off Home's list"
```

### Task 2: Nobody can preview, join, vote in, edit or draw a solo campfire

**Files:**
- Modify: `src/routes/common.py`, `src/routes/exchanges.py`
- Test: `tests/test_get_my_card.py`

- [ ] **Step 1: Write the failing test.** One test per guarded route, for the owner and for someone else:

```bash
git apply <<'PATCH'
--- a/tests/test_get_my_card.py
+++ b/tests/test_get_my_card.py
@@ -1,6 +1,8 @@
 """Get my card: someone who opens a shared card can get their own, in a hidden one-person
 "just me" campfire, and bring it to a real exchange later. Nobody can preview, join, vote in,
 edit or draw a solo campfire, and it stays off Home's list."""
+import pytest
+
 from src.domain.dates import DRAW_DEADLINE
 from src.routes.common import solo_id
 from tests.fakes import user_headers
@@ -54,3 +56,26 @@ def test_home_leaves_the_solo_campfire_out(client):
     solo(client, "mia")
     rows = client.get("/api/me/exchanges", headers=user_headers("mia")).json()
     assert [row["exchange_id"] for row in rows] == [group]
+
+
+GUARDED = [
+    ("get", "/preview", None),
+    ("post", "/join", None),
+    ("put", "/vote", {"chill": True}),
+    ("put", "/personal-date", {"personal_date": None}),
+    ("delete", "/members/someone", None),
+    ("post", "/draw", None),
+    ("post", "/reveal-names", None),
+    ("patch", "", {"name": "Mine now"}),
+]
+
+
+@pytest.mark.parametrize("method,path,body", GUARDED, ids=[m + p for m, p, _ in GUARDED])
+def test_nobody_can_open_join_or_change_a_solo_campfire(client, method, path, body):
+    mine = solo(client, "mia")
+    for uid in ("mia", "ben"):
+        options = {"headers": user_headers(uid)}
+        if body is not None:
+            options["json"] = body
+        out = getattr(client, method)(f"/api/exchanges/{mine}{path}", **options)
+        assert out.status_code == 404 and code(out) == "NOT_FOUND", (uid, out.text)
PATCH
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `../code/.venv/bin/python -m pytest tests/test_get_my_card.py -q -k nobody`
Expected: 8 failed. The owner gets `assert (200 == 404)` on the preview and the other routes answer as they do for any campfire.

- [ ] **Step 3: Write the code.** `load_group` answers like a campfire that doesn't exist:

```bash
git apply <<'PATCH'
--- a/src/routes/common.py
+++ b/src/routes/common.py
@@ -33,6 +33,15 @@ def load_exchange(st: Store, exchange_id: str) -> ExchangeDoc:
     return ex
 
 
+def load_group(st: Store, exchange_id: str) -> ExchangeDoc:
+    """The exchange, unless it's someone's "just me" campfire (Get my card). Nobody may
+    preview, join, vote in, edit or draw one, so it answers like an exchange that doesn't exist."""
+    ex = load_exchange(st, exchange_id)
+    if ex.solo:
+        raise NotFound("We couldn't find that exchange. Check the link?")
+    return ex
+
+
 def load_member(st: Store, exchange_id: str, uid: str) -> MemberDoc:
     """The caller's own member document. Identity comes only from the sign-in token."""
     m = st.get_member(exchange_id, uid)
PATCH
```

Every route that previews, joins or changes a campfire loads it through `load_group` first, so the owner and everyone else get the same 404. (Inside `update_member`, someone who isn't a member would get a 403 before any check ran.)

```bash
git apply <<'PATCH'
--- a/src/routes/exchanges.py
+++ b/src/routes/exchanges.py
@@ -20,7 +20,7 @@ from ..schemas import (CLASSIC_MAX, CLASSIC_MIN, FLOOR_MAX, FLOOR_MIN, CreateExc
                        CreateExchangeOut, ExchangeOut, MetaOut, OccasionOut, PersonalDateIn,
                        PersonaOut, PreviewOut, VoteIn, member_ref)
 from ..views import exchange_view, preview_out
-from .common import load_exchange, new_id, now, store
+from .common import load_group, new_id, now, store
 
 router = APIRouter()
 
@@ -141,7 +141,7 @@ def create_exchange(body: CreateExchangeIn, request: Request,
 def preview(exchange_id: str, request: Request):
     """What anyone with the invite link sees before signing in (J1). Public."""
     st = store(request)
-    return preview_out(load_exchange(st, exchange_id), st.list_members(exchange_id))
+    return preview_out(load_group(st, exchange_id), st.list_members(exchange_id))
 
 
 def name_in_group(user: User, members: list[MemberDoc]) -> str:
@@ -158,6 +158,7 @@ def join(exchange_id: str, request: Request, user: User = Depends(require_user))
     """Join, or come back: joining twice returns the same membership (A6). Either way the
     member's language follows X-Lang, so their emails match how they last used Corgift."""
     st, lang = store(request), get_lang(request)
+    load_group(st, exchange_id)
     name = name_in_group(user, st.list_members(exchange_id))
     member = MemberDoc(uid=user.uid, first_name=name, email=user.email,
                        joined_at=now(request), lang=lang)
@@ -184,6 +185,7 @@ def vote(exchange_id: str, body: VoteIn, request: Request, user: User = Depends(
             raise NotMember("You're not taking part in this exchange.")
         return m.model_copy(update={"vote": Vote(**body.model_dump())})
     st = store(request)
+    load_group(st, exchange_id)
     st.update_member(exchange_id, user.uid, change)
     return exchange_view(st, exchange_id, user.uid)
 
@@ -208,6 +210,7 @@ def personal_date(exchange_id: str, body: PersonalDateIn, request: Request,
                 value = None            # same as the group's day: nothing to store
         return m.model_copy(update={"personal_date": value})
     st = store(request)
+    load_group(st, exchange_id)
     st.update_member(exchange_id, user.uid, change)
     return exchange_view(st, exchange_id, user.uid)
 
@@ -217,7 +220,7 @@ def remove_member(exchange_id: str, ref: str, request: Request,
                   user: User = Depends(require_user)):
     """The organizer removes someone before the draw (D5). They can't rejoin."""
     st = store(request)
-    ex = load_exchange(st, exchange_id)
+    ex = load_group(st, exchange_id)
     if ex.organizer_uid != user.uid:
         raise NotOrganizer("Only the organizer can remove people.")
     target = next((m for m in st.list_members(exchange_id)
@@ -239,6 +242,7 @@ from .common import rng  # noqa: E402
 def draw(exchange_id: str, request: Request, user: User = Depends(require_user)):
     """Lock the group, pick the ladder, build the pile and assign the loop, all at once."""
     st, t, r = store(request), now(request), rng(request)
+    load_group(st, exchange_id)
     try:
         st.draw(exchange_id, lambda ex, members: plan_draw(ex, members, user.uid, t, r))
     except ExchangeDrawn:
@@ -278,6 +282,7 @@ def reveal_names(exchange_id: str, request: Request, user: User = Depends(requir
             return ex
         return ex.model_copy(update={"names_revealed_at": t})
     st = store(request)
+    load_group(st, exchange_id)
     st.update_exchange(exchange_id, change)
     return exchange_view(st, exchange_id, user.uid)
 
@@ -288,6 +293,7 @@ def update_exchange(exchange_id: str, body: UpdateExchangeIn, request: Request,
     """Name and gift day before the draw. After it, only a later gift day, and only
     while no giver knows their recipient's name yet."""
     st, t = store(request), now(request)
+    load_group(st, exchange_id)
     members = st.list_members(exchange_id)
 
     def change(ex: ExchangeDoc) -> ExchangeDoc:
PATCH
```

- [ ] **Step 4: Run the tests**

Run: `../code/.venv/bin/python -m pytest tests/test_get_my_card.py -q && ../code/.venv/bin/python -m pytest -q`
Expected: `13 passed`, then the whole suite passes.

- [ ] **Step 5: Commit**

```bash
git add src/routes/common.py src/routes/exchanges.py tests/test_get_my_card.py
git commit -m "Get my card: nobody can preview, join, vote in, edit or draw a solo campfire"
```

### Task 3: The solo quiz ends before the gift day

**Files:**
- Modify: `src/agent/questionnaire.py`, `src/agent/quiz.py`
- Test: `tests/test_get_my_card.py`

- [ ] **Step 1: Write the failing test.** A solo quiz ends at step 14 with a card and two model calls. A group quiz still ends at 15 and saves the gift day:

```bash
git apply <<'PATCH'
--- a/tests/test_get_my_card.py
+++ b/tests/test_get_my_card.py
@@ -5,8 +5,10 @@ import pytest
 
 from src.domain.dates import DRAW_DEADLINE
 from src.routes.common import solo_id
-from tests.fakes import user_headers
-from tests.helpers import create
+from tests.fakes import reply, user_headers
+from tests.helpers import create, join
+from tests.test_profile import GOOD
+from tests.test_questionnaire import FULL
 
 TZ = {"timezone": "America/New_York"}
 
@@ -79,3 +81,34 @@ def test_nobody_can_open_join_or_change_a_solo_campfire(client, method, path, bo
             options["json"] = body
         out = getattr(client, method)(f"/api/exchanges/{mine}{path}", **options)
         assert out.status_code == 404 and code(out) == "NOT_FOUND", (uid, out.text)
+
+
+def answer(client, exchange_id: str, step: int, value=None, uid: str = "mia") -> dict:
+    out = client.post(f"/api/exchanges/{exchange_id}/quiz",
+                      json={"step": step, "answer": value, "version": 2}, headers=user_headers(uid))
+    assert out.status_code == 200, out.text
+    return out.json()
+
+
+def test_the_solo_quiz_ends_before_the_gift_day_with_a_card(client, store, llm):
+    llm.replies = [reply({"question": "Which materials do you enjoy using?"}), reply(GOOD)]
+    mine = solo(client)
+    first = answer(client, mine, 0)
+    assert first["question"]["step"] == 1 and first["question"]["total"] == 14
+    for step in range(1, 15):
+        out = answer(client, mine, step, FULL[step])
+    assert out["question"] is None and out["card"]
+    assert len(llm.calls) == 2      # the follow-up question and the card
+    mia = store.get_member(mine, "mia")
+    assert mia.quiz.done and mia.card_id == out["card"]["card_id"] and mia.personal_date is None
+    assert answer(client, mine, 0)["card"]["card_id"] == mia.card_id
+
+
+def test_a_group_quiz_still_ends_on_the_gift_day(client, store):
+    group = create(client, "org")
+    join(client, group, "mia")
+    assert answer(client, group, 0)["question"]["total"] == 15
+    for step in range(1, 15):
+        assert answer(client, group, step)["question"]["step"] == step + 1
+    out = answer(client, group, 15, "2026-11-19")
+    assert out["card"] and str(store.get_member(group, "mia").personal_date) == "2026-11-19"
PATCH
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `../code/.venv/bin/python -m pytest tests/test_get_my_card.py -q -k quiz`
Expected: `test_the_solo_quiz_ends_before_the_gift_day_with_a_card` fails with `assert (1 == 1 and 15 == 14)`. The group test passes already; it guards the next step.

- [ ] **Step 3: Write the code.** `last_step(ex)` stops a solo quiz at 14, and the question carries it as `total`:

```bash
git apply <<'PATCH'
--- a/src/agent/questionnaire.py
+++ b/src/agent/questionnaire.py
@@ -189,12 +189,17 @@ PLACEHOLDERS_ZH = {
 }
 
 
+def last_step(ex) -> int:
+    """A "just me" campfire (Get my card) has no gift day, so its quiz ends one step early."""
+    return GIFT_DAY_STEP - 1 if ex.solo else TOTAL
+
+
 def question(step, ex, member, lang=EN):
     zh = lang == ZH
     prompts = PROMPTS_ZH if zh else PROMPTS
     data = dict(
         step=step,
-        total=TOTAL,
+        total=last_step(ex),
         version=VERSION,
         estimated_minutes=5,
         title=(TITLES_ZH if zh else TITLES)[step],
PATCH
```

The quiz finishes at `last_step`. The gift day is saved by **its own step**, not by "the last step". Otherwise a solo quiz would read the avoid list as a date.

```bash
git apply <<'PATCH'
--- a/src/agent/quiz.py
+++ b/src/agent/quiz.py
@@ -15,8 +15,8 @@ from ..schemas import QuizAnswerIn, QuizOut
 from . import llm as lofi_llm
 from . import profile, questionnaire
 from .guard import Busy
-from .quiz_steps import (ADAPTIVE_STEP, FALLBACK_FOLLOW_UP, KEEP, TOTAL, exchange_today,
-                         normalize, question)
+from .quiz_steps import (ADAPTIVE_STEP, FALLBACK_FOLLOW_UP, GIFT_DAY_STEP, KEEP, TOTAL,
+                         exchange_today, normalize, question)
 from .safety import copies_raw, identity_words, scrub_answer, unsafe
 
 FOLLOW_UP_TIMEOUT_S = 10
@@ -61,7 +61,7 @@ async def answer(store, llm, clock, exchange_id: str, uid: str, body: QuizAnswer
         raise ExchangeDrawn("The draw already happened, so the quiz is closed.")
     if body.version == 2 and body.step == 0 and not member.quiz.turns and member.quiz.step <= 1:
         member = await run_in_threadpool(store.update_member, exchange_id, uid, _start_revised)
-    total = questionnaire.TOTAL if member.quiz.version == 2 else TOTAL
+    total = questionnaire.last_step(ex) if member.quiz.version == 2 else TOTAL
     adaptive = questionnaire.ADAPTIVE_STEP if member.quiz.version == 2 else ADAPTIVE_STEP
     current = min(max(member.quiz.step, 1), total)
     if body.step == 0:
@@ -107,9 +107,9 @@ def _save_turn(ex: ExchangeDoc, m: MemberDoc, step: int, asked: str, value, vers
     turns = [t for t in m.quiz.turns if t.step != step]   # one answer per step
     turns.append(QuizTurn(step=step, question=asked, answer=value))
     m.quiz.turns = sorted(turns, key=lambda t: t.step)
-    total = questionnaire.TOTAL if m.quiz.version == 2 else TOTAL
+    total = questionnaire.last_step(ex) if m.quiz.version == 2 else TOTAL
     m.quiz.step = min(max(m.quiz.step, step + 1), total)
-    if step == total:
+    if step == (questionnaire.GIFT_DAY_STEP if m.quiz.version == 2 else GIFT_DAY_STEP):
         m.personal_date = None if value == KEEP else date.fromisoformat(value)
     return m
 
PATCH
```

- [ ] **Step 4: Run the tests**

Run: `../code/.venv/bin/python -m pytest tests/test_get_my_card.py tests/test_quiz.py tests/test_questionnaire.py -q && ../code/.venv/bin/python -m pytest -q`
Expected: all pass, then the whole suite passes.

- [ ] **Step 5: Commit**

```bash
git add src/agent/questionnaire.py src/agent/quiz.py tests/test_get_my_card.py
git commit -m "Get my card: the solo quiz ends before the gift day; the gift day is saved by its own step"
```

### Task 4: A card made alone is offered in the next campfire

**Files:**
- Modify: `src/schemas.py`, `src/agent/reuse.py`
- Test: `tests/test_get_my_card.py`

- [ ] **Step 1: Write the failing test**

```bash
git apply <<'PATCH'
--- a/tests/test_get_my_card.py
+++ b/tests/test_get_my_card.py
@@ -6,7 +6,7 @@ import pytest
 from src.domain.dates import DRAW_DEADLINE
 from src.routes.common import solo_id
 from tests.fakes import reply, user_headers
-from tests.helpers import create, join
+from tests.helpers import create, finish_quiz, join
 from tests.test_profile import GOOD
 from tests.test_questionnaire import FULL
 
@@ -112,3 +112,34 @@ def test_a_group_quiz_still_ends_on_the_gift_day(client, store):
         assert answer(client, group, step)["question"]["step"] == step + 1
     out = answer(client, group, 15, "2026-11-19")
     assert out["card"] and str(store.get_member(group, "mia").personal_date) == "2026-11-19"
+
+
+def test_a_solo_card_is_offered_in_the_next_campfire(client, store):
+    mine = solo(client)
+    finish_quiz(store, mine, "mia")
+    offer = client.get("/api/me/card", headers=user_headers("mia")).json()
+    assert offer["from_exchange_id"] == mine and offer["solo"] is True
+    group = create(client, "org")
+    join(client, group, "mia")
+    out = client.post(f"/api/exchanges/{group}/quiz/reuse", json={"from_exchange_id": mine},
+                      headers=user_headers("mia")).json()
+    assert out["question"]["kind"] == "date"      # the gift day is still theirs to confirm
+    assert store.get_member(group, "mia").card_id == "card-mia"
+
+
+def test_a_group_card_is_not_marked_solo(client, store):
+    group = create(client, "org")
+    join(client, group, "mia")
+    finish_quiz(store, group, "mia")
+    assert client.get("/api/me/card", headers=user_headers("mia")).json()["solo"] is False
+
+
+def test_reusing_a_card_in_the_solo_campfire_finishes_it(client, store):
+    group = create(client, "org")
+    join(client, group, "mia")
+    finish_quiz(store, group, "mia")
+    mine = solo(client)
+    out = client.post(f"/api/exchanges/{mine}/quiz/reuse", json={"from_exchange_id": group},
+                      headers=user_headers("mia")).json()
+    assert out["question"] is None and out["card"]["card_id"] == "card-mia"
+    assert store.get_member(mine, "mia").quiz.done
PATCH
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `../code/.venv/bin/python -m pytest tests/test_get_my_card.py -q -k "card_is_offered or not_marked or reusing"`
Expected: 3 failed: two `KeyError: 'solo'`, and the reuse in a solo campfire still asking step 15 (`{'step': 15, 'total': 14, 'kind': 'date', ...} is None`).

- [ ] **Step 3: Write the code.** `MyCardOut` says whether the card was made alone, so the page can word Lofi's offer:

```bash
git apply <<'PATCH'
--- a/src/schemas.py
+++ b/src/schemas.py
@@ -306,6 +306,7 @@ class MyCardOut(BaseModel):
     exchange_name: str
     from_exchange_id: str
     card: SharedCardOut
+    solo: bool = False                   # made alone with Lofi, in a "just me" campfire
 
 
 class ReuseCardIn(BaseModel):
PATCH
```

`latest_card` fills it in from the membership. Reusing a card inside a solo campfire finishes it at once, since there's no gift day to confirm there:

```bash
git apply <<'PATCH'
--- a/src/agent/reuse.py
+++ b/src/agent/reuse.py
@@ -26,7 +26,7 @@ def latest_card(store: Store, uid: str) -> MyCardOut | None:
             if card:
                 return MyCardOut(exchange_name=membership.name,
                                  from_exchange_id=membership.exchange_id,
-                                 card=card)
+                                 card=card, solo=membership.solo)
     return None
 
 
@@ -48,6 +48,9 @@ def reuse_card(store: Store, exchange_id: str, uid: str, from_exchange_id: str,
             raise ExchangeDrawn("The draw already happened, so the quiz is closed.")
         m.profile, m.card_id = source.profile, source.card_id
         remember(m, lang)   # emails follow the language they last used
+        if e.solo:          # a "just me" campfire has no gift day to confirm
+            m.quiz.done = True
+            return m
         # Reusing a card still needs this exchange's gift-day check.
         m.quiz.step = questionnaire.GIFT_DAY_STEP if m.quiz.version == 2 else GIFT_DAY_STEP
         return m
PATCH
```

- [ ] **Step 4: Run the tests**

Run: `../code/.venv/bin/python -m pytest tests/test_get_my_card.py tests/test_quiz_reuse.py -q && ../code/.venv/bin/python -m pytest -q`
Expected: all pass (`test_get_my_card.py`: 18), then the whole suite passes.

- [ ] **Step 5: Commit**

```bash
git add src/schemas.py src/agent/reuse.py tests/test_get_my_card.py
git commit -m "Get my card: a card made alone is offered in the next campfire"
```

### Task 5: /team counts cards made alone on their own row

**Files:**
- Modify: `src/team_stats.py`, `static/js/team/main.js`, `static/css/team.css`
- Test: `tests/test_team_stats.py`

- [ ] **Step 1: Write the failing test.** Amy joins a campfire, then makes a card alone. Ben makes a card alone, then joins. The campfire counts and the "joined" steps leave the solo campfires out:

```bash
git apply <<'PATCH'
--- a/tests/test_team_stats.py
+++ b/tests/test_team_stats.py
@@ -91,6 +91,24 @@ def test_the_numbers_leave_the_team_out(client, store, live, team):
     assert data["team_accounts"] == 1
 
 
+def test_cards_made_alone_are_counted_on_their_own(client, store, clock, live, team):
+    """A "just me" campfire (Get my card) isn't a campfire: it gets its own row."""
+    group = create(client, "org")
+    join(client, group, "amy")                       # amy: a campfire first, then a card alone
+    clock.set(START + timedelta(hours=1))
+    alone = {"timezone": "America/New_York"}
+    amy = client.post("/api/me/solo", json=alone, headers=user_headers("amy")).json()["exchange_id"]
+    finish_quiz(store, amy, "amy")
+    client.post("/api/me/solo", json=alone, headers=user_headers("ben"))   # ben starts one
+    clock.set(START + timedelta(hours=2))
+    join(client, group, "ben")                       # then joins a campfire
+    data = stats(client)
+    assert data["solo"] == {"started": 2, "finished": 1, "then_campfire": 1}
+    assert data["campfires"]["total"] == 1
+    funnel = {row["step"]: row["count"] for row in data["people"]["funnel"]}
+    assert funnel["joined"] == 2 and funnel["quiz_done"] == 0
+
+
 def test_the_numbers_hold_no_names_or_emails(client, store, live, team):
     campfires_with_outside_people(client, store)
     live.accounts = lambda: [Account("amy", "amy@example.com", at(8, 22), at(8, 22))]
PATCH
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `../code/.venv/bin/python -m pytest tests/test_team_stats.py -q -k alone`
Expected: 1 failed with `KeyError: 'solo'`.

- [ ] **Step 3: Write the code.** Solo campfires come out of every campfire number and get their own counts: started, finished, and how many people then joined or started a real campfire.

```bash
git apply <<'PATCH'
--- a/src/team_stats.py
+++ b/src/team_stats.py
@@ -104,6 +104,18 @@ def build_stats(*, now: datetime, team: frozenset[str], exchanges: list[Exchange
     team_uids = {m.uid for m in members if m.email.lower() in team}
     team_uids |= {a.uid for a in accounts or [] if a.email.lower() in team}
 
+    # "Just me" campfires (Get my card) aren't campfires: they get their own row.
+    solo_ids = {e.id for e in exchanges if e.solo}
+    solos = [m for m in members if m.exchange_id in solo_ids and m.uid not in team_uids]
+    members = [m for m in members if m.exchange_id not in solo_ids]
+    exchanges = [e for e in exchanges if not e.solo]
+    group_joins = defaultdict(list)
+    for m in members:
+        group_joins[m.uid].append(m.joined_at)
+    solo = {"started": len(solos), "finished": sum(1 for m in solos if m.quiz_done),
+            "then_campfire": sum(1 for s in solos
+                                  if any(t >= s.joined_at for t in group_joins[s.uid]))}
+
     # Everyone outside the team who joined a campfire, with the furthest steps they reached.
     people: dict[str, dict] = {}
     for m in members:
@@ -158,6 +170,7 @@ def build_stats(*, now: datetime, team: frozenset[str], exchanges: list[Exchange
             "people": {"joined": sorted(_iso(p["joined"]) for p in people.values()),
                        "funnel": funnel},
             "campfires": campfires,
+            "solo": solo,
             "llm": llm}
 
 
PATCH
```

The team page shows it as a fifth tile spanning the row (the tiles sit two to a row):

```bash
git apply <<'PATCH'
--- a/static/css/team.css
+++ b/static/css/team.css
@@ -54,6 +54,7 @@
 .team .stack { display: grid; gap: 16px; align-content: start; min-width: 0; }
 .team .tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
 .team .tile { padding: 16px; }
+.team .tile--wide { grid-column: 1 / -1; }   /* the odd tile out spans the row */
 .team .card h1 { margin: 0 0 8px; font: 800 var(--text-xl)/1.2 var(--font-display); }
 .team .card h2 { margin: 0 0 8px; font: 800 var(--text-lg)/1.3 var(--font-display); }
 .team .card h3 { margin: 16px 0 4px; font-size: var(--text-sm); color: var(--ink-soft); }
--- a/static/js/team/main.js
+++ b/static/js/team/main.js
@@ -58,8 +58,8 @@ function useStats() {
   return state;
 }
 
-function Tile({ label, value, note }) {
-  return html`<section class="card tile">
+function Tile({ label, value, note, wide = false }) {
+  return html`<section class=${wide ? 'card tile tile--wide' : 'card tile'}>
     <p class="label">${label}</p><p class="tile-value">${value}</p>${note && html`<p class="muted">${note}</p>`}
   </section>`;
 }
@@ -192,6 +192,8 @@ function Dashboard({ data, error, loading, user }) {
           <${Tile} label="People in campfires" value=${count(data.people.funnel[0].count)} note="Outside the team" />
           <${Tile} label="Campfires" value=${count(fires.outside)} note=${`with outside people · ${count(fires.ready_to_draw)} ready to draw`} />
           <${Tile} label="Outside organizers" value=${count(fires.outside_organizers)} note="Started their own campfire" />
+          <${Tile} label="Cards made alone" value=${count(data.solo.finished)} wide=${true}
+            note=${`${count(data.solo.started)} started · ${count(data.solo.then_campfire)} then joined a campfire`} />
         </div>
       </div>
       <${OverTime} days=${days} signed=${signed} joined=${joined} />
PATCH
```

- [ ] **Step 4: Run the tests**

Run: `../code/.venv/bin/python -m pytest tests/test_team_stats.py -q && ../code/.venv/bin/python -m pytest -q`
Expected: all pass, then the whole suite passes.

- [ ] **Step 5: Commit**

```bash
git add src/team_stats.py tests/test_team_stats.py static/js/team/main.js static/css/team.css
git commit -m "Get my card: /team counts cards made alone on their own row"
```

### Task 6: The code map, the check, PR 1, then stop

**Files:**
- Modify: `AGENTS.md`, `docs/superpowers/specs/2026-11-15-get-my-card-design.md`

- [ ] **Step 1: Update the code map and the spec's status**

```bash
git apply <<'PATCH'
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -116,10 +116,10 @@ Owners are assigned at kickoff.
 | `src/agent/llm.py`, `tests/test_lofi_llm.py` | Lofi's budgeted model calls, JSON parsing, and fallback checks | B |
 | `tests/test_lofi_safety.py` | Checks Lofi's safety rules and duplicate-work guard | B |
 | `src/views.py` | Builds every exchange response and every public card (`card_out`, `shared_card_out`); the privacy rules live here | Edoardo (A) |
-| `src/routes/common.py` | Route helpers: store, clock, random, load exchange or member, new ids | Edoardo (A) |
+| `src/routes/common.py` | Route helpers: store, clock, random, load exchange or member, new ids; `load_group` (refuses a "just me" campfire) and `solo_id` | Edoardo (A) |
 | `src/routes/exchanges.py` | Meta, ladders, create, preview, join, view, vote, personal date, remove, draw, organizer edits; custom ladder tops (C4); the host revealing every name early (`reveal-names`, `tests/test_reveal_names.py`) | Edoardo (A) |
 | `src/routes/tickets.py` | Ticket pile, picking a ticket, the mystery recipient | Edoardo (A) |
-| `src/routes/me.py` | `GET /api/me/exchanges`: the caller's exchanges | Edoardo (A) |
+| `src/routes/me.py`, `tests/test_get_my_card.py` | `GET /api/me/exchanges`: the caller's exchanges, without their "just me" campfire; `POST /api/me/solo`: that campfire, for Get my card | Edoardo (A) |
 | `src/routes/reveal.py` | The recipient's gift-day reveal: status and the tap | Edoardo (A) |
 | `src/routes/agent.py`, `tests/test_agent_routes.py` | Lofi's signed-in quiz, card reuse, gift-round, question, and favorites endpoints and route tests | B |
 | `src/routes/cards.py` | Public card data, the card share page, and the link previews (Open Graph and X tags, English or Chinese with `?lang=zh`) for `/`, invites and cards | D |
@@ -142,7 +142,7 @@ Owners are assigned at kickoff.
 | `static/js/lib/sound.js`, `static/js/lib/music.js`, `static/js/pages/soundbtn.js` | Sound, off until someone turns it on (remembered per device): Lofi's campfire music loop and about 25 short effects, all made live with Web Audio (no audio files); it starts only on a tap or key press, rests in a hidden tab, and the music code downloads only once sound is on; the speaker button at the end of each header | Edoardo (A) |
 | `static/css/friend.css`, `static/js/pages/deck.js`, `steer.js`, `saved.js`, `sheet.js`, `friendcard.js`, `revealpic.js` | The mystery friend on one screen: the gift deck (save or pass), the Saved sheet and earlier rounds, one-tap chips for the next round, Ask Lofi as a bottom bar and sheet, the name reveal and the gift-day screen; three columns on a laptop | C |
 | `static/css/laptop.css`, `static/js/lib/pointer.js` | The laptop and desktop layout (900px and wider): the header row, the campfire as a big stage beside Lofi's column, Home and setup in the same frame, hover effects; `MOUSE` switches "tap" and "finger" wording to click and mouse | Edoardo (A) |
-| `src/team_stats.py`, `src/routes/team.py`, `tests/test_team_stats.py` | `GET /api/team/stats` for `TEAM_EMAILS` only (set it in `.env` before deploying, or nobody gets in): sign-ins from the Firebase sign-in list, how far people get, campfires, the LLM budget and its hourly spend notes. Counts and times only, team accounts left out | Edoardo (A) |
+| `src/team_stats.py`, `src/routes/team.py`, `tests/test_team_stats.py` | `GET /api/team/stats` for `TEAM_EMAILS` only (set it in `.env` before deploying, or nobody gets in): sign-ins from the Firebase sign-in list, how far people get, campfires, cards made alone (Get my card), the LLM budget and its hourly spend notes. Counts and times only, team accounts left out | Edoardo (A) |
 | `static/team.html`, `static/js/team/`, `static/css/team.css` | `/team`, the team's stats page: the score, sign-ins over the window, drop-off steps, campfires and the budget; its own page, so the app's router stays as it is | Edoardo (A) |
 | `src/notify/email.py`, `tests/test_email.py` | D7 email templates and lazy Gmail sender | D |
 | `src/routes/internal.py`, `.github/workflows/tick.yml`, `scripts/run_tick.py` | D9 secret-authenticated tick and opt-in hourly scheduler | D |
--- a/docs/superpowers/specs/2026-11-15-get-my-card-design.md
+++ b/docs/superpowers/specs/2026-11-15-get-my-card-design.md
@@ -2,7 +2,7 @@
 
 | | |
 |---|---|
-| Status | Approved by Edoardo, Nov 15, 2026 · not built yet |
+| Status | Approved by Edoardo, Nov 15, 2026 · server built (PR 1); pages wait for share links (PR 2) |
 | Owner | Edoardo builds every part (no split by workstream), in two PRs off `main` (branch `edoardo/get-my-card`) |
 | Touches | Models, schemas and both stores; `routes/me.py` and `routes/exchanges.py`; the quiz (`agent/quiz.py`, `agent/questionnaire.py`) and `agent/reuse.py`; `team_stats.py` and `/team`; the pages `cardpage.js`, `lib/steps.js`, a new `lib/cardask.js`, `exchange.js`, a new `solo.js`, `reuse.js` and `cardstep.js`; the Chinese words. Shares the card page with the share-links work; see the last section |
 
PATCH
```

- [ ] **Step 2: Run everything**

Run: `PYTHON=../code/.venv/bin/python scripts/check.sh`
Expected: `All checks passed.`

- [ ] **Step 3: Read your own diff**

Run: `git diff origin/main --stat && git diff origin/main -- src`
Check that only the files in Tasks 1 to 6 changed, and that no key, email or name appears in a log line.

- [ ] **Step 4: Commit, push, open the PR**

```bash
git add AGENTS.md docs/superpowers/specs/2026-11-15-get-my-card-design.md
git commit -m "Get my card: code map and spec status"
git fetch origin && git rebase origin/main
PYTHON=../code/.venv/bin/python scripts/check.sh
git push -u origin edoardo/get-my-card
gh pr create --base main --head edoardo/get-my-card --title "Get my card, part 1: the server" --body-file - <<'BODY'
Someone who opens a shared Gift Personality card will be able to get their own card in a short chat with Lofi, without starting an exchange. This is the server half; the pages follow in part 2, once share links (#88) is on main. No page links to the new route yet.

- `POST /api/me/solo` makes or returns the caller's "just me" campfire: one per person (its id comes from the uid, so two taps at once can't make two), outside the 5-a-day limit, closed for new ones with the draws on Dec 3.
- Nobody can preview, join, vote in, edit or draw a solo campfire (404 for everyone), its `/x/` link previews as the plain app, and Home leaves it out.
- Its quiz stops at question 14, before the gift day. The gift day is now saved by its own step.
- A card made alone is offered in the next campfire (`/api/me/card` says `solo`).
- /team counts cards made alone on their own row, with team accounts left out.

Edoardo builds every part, so this touches B's quiz files (`quiz.py`, `questionnaire.py`, `reuse.py`) and D's `cards.py` too.

Deploy order: put this PR on live before any build that can make solo campfires runs on app-preview, which shares the live database.

Rolling back: once solo campfires exist on the live app, a revision without this PR would list them on Home as "Just me" and drop the guards. Roll forward instead.

Spec and plan: `docs/superpowers/specs/2026-11-15-get-my-card-design.md`, `docs/superpowers/plans/2026-11-15-get-my-card.md`.

Tested: `scripts/check.sh` (24 new tests); each task was reviewed against the plan and for code quality. Not tested: Firestore itself. The two-taps case relies on Firestore's `create` refusing an id that exists; a test fakes that refusal.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
BODY
```

- [ ] **Step 5: Stop.** Tell Edoardo the PR is up and ask for a review. Don't start PR 2 until he has merged PR 1 **and** share links is on `main`.

### Changed during review (PR 1)

Each task was reviewed against this plan, then for code quality. The reviews added these commits on top of the planned ones. The planned patches for later tasks still applied, because the new tests went in the middle of `tests/test_get_my_card.py`, not at its end.

- **Task 1:**
  - `own_solo()` in `src/routes/me.py` is one ownership check for the normal path and the two-taps fallback.
  - New tests: two taps at once, a failed create that isn't hidden, and someone else's campfire at your id.
  - A check that the server starts the quiz on version 2.
- **Task 2:** `invite_page` in `src/routes/cards.py` gives a solo campfire's `/x/` link the plain app page, not an invitation to "Just me" (one test).
- **Task 5:** a test that a team member's own solo card stays out of /team.
- **Left as is:** once a solo card is finished, or reused into a solo campfire, `quiz.step` keeps a value outside the solo quiz's 14 steps. Nothing reads it once `quiz.done` is true.
- **For PR 2:** Task 13 also adds Chinese for the two new server messages (its Step 5).

After PR 1, `tests/test_get_my_card.py` has 22 tests and `tests/test_team_stats.py` 2 new ones: 24 new tests in all.

---

# PR 2: the pages (Tasks 7 to 16)

### Changed before PR 2 started

Share links merged as #88 (10aca11) and PR 1 as #89 (45a208b), both on Nov 15. Every patch below was checked again on that `main`.

- **Task 13, Step 4:** skipped, because share links already added the shared Chinese line. Its check now looks for that exact line; the old one also matched the longer "I'm {persona} 🐾 What's your Gift Personality?".
- **Task 15:** its patch is redone for the spec's newer top rows. A second step fixes lines that went stale when share links merged: both specs' status and branch lines, the spec's note on what happens if share links slips, and K4 in `docs/PRODUCT.md`.

### Task 7: Start from a `main` that has PR 1 and share links

- [ ] **Step 1: Check both are on `main`**

```bash
git fetch origin --prune
git log --oneline origin/main | head -15
git grep -n "export function CardShare({ card, quiet = false })" origin/main -- static/js/components/CardShare.js
git grep -n "def last_step" origin/main -- src/agent/questionnaire.py
```

Expected: both `git grep` lines print a match. If share links isn't there yet, stop and tell Edoardo. The spec allows PR 2 to go first, but then Task 13b applies and share links has to drop its copy of one Chinese line.

- [ ] **Step 2: Branch from the latest `main` and check it's green**

```bash
git switch -c edoardo/get-my-card-pages origin/main
PYTHON=../code/.venv/bin/python scripts/check.sh
```

Expected: `All checks passed.`

### Task 8: A solo campfire goes straight to the chat, then its own end screen

**Files:**
- Modify: `static/js/lib/steps.js`
- Test: `tests/test_frontend.py`

- [ ] **Step 1: Write the failing test**

```bash
git apply <<'PATCH'
--- a/tests/test_frontend.py
+++ b/tests/test_frontend.py
@@ -323,6 +323,9 @@ STEPS = [
     ("classic skips tickets", exchange(status="drawn", ladder="classic", in_draw=True, amount=20), SEEN, "recipient"),
     ("the back arrow returns to the fire", exchange(status="drawn", ladder="spicy", in_draw=True, ticket=SILVER),
      {**SEEN, "scratched": True, "atFire": True}, "reveal"),
+    ("get my card goes straight into the chat", {**exchange(mode="classic"), "solo": True}, {}, "quiz"),
+    ("get my card ends on its own screen", {**exchange(mode="classic", quiz_done=True), "solo": True}, {}, "solo"),
+    ("right after the chat too", {**exchange(mode="classic"), "solo": True}, {"cardJustMade": {"type": "gym_rat"}}, "solo"),
 ]
 
 
PATCH
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `../code/.venv/bin/python -m pytest tests/test_frontend.py -q -k pick_step`
Expected: 3 failed (`assert 'intro' == 'quiz'`, `assert 'waiting' == 'solo'`, `assert 'card' == 'solo'`).

- [ ] **Step 3: Write the code.** The chat comes first, with no welcome by the fire. After the card, the solo screen shows the card itself, so the group's "your egg hatches at the draw" card step is skipped.

```bash
git apply <<'PATCH'
--- a/static/js/lib/steps.js
+++ b/static/js/lib/steps.js
@@ -6,6 +6,8 @@ import { t } from './i18n.js';
 
 export function pickStep(ex, local = {}) {
   const me = ex.me;
+  // Get my card (a "just me" campfire): straight into the chat, then your card and the way on.
+  if (ex.solo) return me.quiz_done || local.cardJustMade ? 'solo' : 'quiz';
   if (ex.status !== 'drawn') {
     if (!me.participates) return 'waiting';
     if (local.changingVote) return 'vote';
PATCH
```

- [ ] **Step 4: Run the tests**

Run: `../code/.venv/bin/python -m pytest tests/test_frontend.py -q -k pick_step`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add static/js/lib/steps.js tests/test_frontend.py
git commit -m "Get my card: a solo campfire goes straight to the chat, then its own end screen"
```

### Task 9: What Lofi offers under a shared card, and where the tap leads

**Files:**
- Create: `static/js/lib/cardask.js`
- Test: `tests/test_frontend.py`

- [ ] **Step 1: Write the failing test**

```bash
git apply <<'PATCH'
--- a/tests/test_frontend.py
+++ b/tests/test_frontend.py
@@ -335,6 +335,35 @@ def test_pick_step(name, ex, local, step):
     assert run_js("lib/steps.js", f"m.pickStep({json.dumps(ex)}, {json.dumps(local)})") == step
 
 
+# --- Get my card ---------------------------------------------------------------------------------
+
+@needs_node
+def test_what_lofi_offers_under_a_shared_card():
+    cases = [{"signedIn": False, "mine": None, "cardId": "abc"},
+             {"signedIn": True, "cardId": "abc"},                          # still asking
+             {"signedIn": True, "mine": None, "cardId": "abc"},
+             {"signedIn": True, "mine": {"card_id": "abc"}, "cardId": "abc"},
+             {"signedIn": True, "mine": {"card_id": "xyz"}, "cardId": "abc"}]
+    got = run_js("lib/cardask.js", f"{json.dumps(cases)}.map(m.cardAsk)")
+    assert got == ["get", "wait", "get", "start", "see"]
+
+
+@needs_node
+def test_get_my_card_opens_your_card_or_your_chat():
+    got = run_js("lib/cardask.js", """await (async () => {
+      const calls = [];
+      const api = (mine) => ({
+        get: async (path) => { calls.push(['get', path]); return mine; },
+        post: async (path, body) => { calls.push(['post', path, body]); return {exchange_id: 'solo234567'}; },
+      });
+      return [await m.myCardPath(api({card: {card_id: 'mine234567'}}), 'Asia/Shanghai'),
+              await m.myCardPath(api(null), 'Asia/Shanghai'), calls];
+    })()""")
+    assert got == ["/c/mine234567", "/x/solo234567",
+                   [["get", "/api/me/card"], ["get", "/api/me/card"],
+                    ["post", "/api/me/solo", {"timezone": "Asia/Shanghai"}]]]
+
+
 @needs_node
 def test_who_has_finished():
     members = [
PATCH
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `../code/.venv/bin/python -m pytest tests/test_frontend.py -q -k "lofi_offers or opens_your_card"`
Expected: 2 failed with `ERR_MODULE_NOT_FOUND` for `static/js/lib/cardask.js`.

- [ ] **Step 3: Write the code.** No Preact and no page, so node can run it:

```bash
cat > static/js/lib/cardask.js <<'EOF'
// Get my card: what Lofi offers under a shared Gift Personality card, and where the tap leads.
// No Preact and no page, so node can test it (tests/test_frontend.py).

// signedIn: someone is signed in. mine: their newest card (`card` from GET /api/me/card),
// undefined while that's loading, null when they have none. cardId: the card on this page.
// 'get': Get my card. 'see': See my card. 'start': Start a gift exchange with this card.
// 'wait': still finding out.
export function cardAsk({ signedIn, mine, cardId }) {
  if (!signedIn) return 'get';
  if (mine === undefined) return 'wait';
  if (!mine) return 'get';
  return mine.card_id === cardId ? 'start' : 'see';
}

// Where Get my card goes: someone who turns out to have a card already goes to it, so nobody
// takes the quiz twice; anyone else gets their "just me" campfire, where the chat starts.
export async function myCardPath(api, timezone) {
  const mine = await api.get('/api/me/card');
  if (mine) return `/c/${mine.card.card_id}`;
  const solo = await api.post('/api/me/solo', { timezone });
  return `/x/${solo.exchange_id}`;
}
EOF
```

- [ ] **Step 4: Run the tests**

Run: `../code/.venv/bin/python -m pytest tests/test_frontend.py -q -k "lofi_offers or opens_your_card"`
Expected: `2 passed`.

- [ ] **Step 5: Commit**

```bash
git add static/js/lib/cardask.js tests/test_frontend.py
git commit -m "Get my card: what Lofi offers under a shared card, and where the tap leads"
```

### Task 10: The shared card page offers your own card first

**Files:**
- Replace: `static/js/pages/cardpage.js`
- Test: `tests/test_frontend.py`

- [ ] **Step 1: Write the failing test**

```bash
git apply <<'PATCH'
--- a/tests/test_frontend.py
+++ b/tests/test_frontend.py
@@ -364,6 +364,13 @@ def test_get_my_card_opens_your_card_or_your_chat():
                     ["post", "/api/me/solo", {"timezone": "Asia/Shanghai"}]]]
 
 
+def test_the_shared_card_page_offers_get_my_card():
+    page = (JS / "pages" / "cardpage.js").read_text()
+    assert "cardAsk(" in page and "myCardPath(" in page
+    assert 'label="Get my card"' in page           # signed out: Google sign-in, then the chat
+    assert "<${CardShare} card=${card} quiet=${true} />" in page   # Lofi's button is the ember one
+
+
 @needs_node
 def test_who_has_finished():
     members = [
PATCH
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `../code/.venv/bin/python -m pytest tests/test_frontend.py -q -k shared_card_page_offers`
Expected: 1 failed: `assert ('cardAsk(' in ...)`.

- [ ] **Step 3: Write the code.** Replace the file. Share links' one line in it, `<${CardShare} card=${card} quiet=${true} />`, stays as it is.

- Signed out, **Get my card** is the sign-in button, which keeps AISUM's notice under it.
- Signed in, the page asks `/api/me/card` first, so someone with a card never takes the quiz twice.
- The "isn't here" page offers the same button.

```bash
cat > static/js/pages/cardpage.js <<'EOF'
// "/c/{card_id}": a shared Gift Personality card, public (K4). Under it Lofi offers the smallest
// next step, Get my card: your own card from a chat with him, to bring to an exchange later.
// Someone who has a card already is offered theirs, or an exchange with it (lib/cardask.js).
// The card shows even inside in-app browsers; only the sign-in button turns into the guard.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { navigate } from '../router.js';
import { CardShare, PersonaCard } from '../components/index.js';
import { cardAsk, myCardPath } from '../lib/cardask.js';
import { t } from '../lib/i18n.js';
import { personaFor, useAuth, useMeta } from './hooks.js';
import { Button, ErrorBox, Loading, Screen } from './shared.js';
import { SignInButton } from './signin.js';

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles';

// Signed out, the sign-in button does the same once signed in.
function GetMyCard({ signedIn }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function go() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      navigate(await myCardPath(api, zone()));
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  }
  return html`${signedIn
    ? html`<${Button} onClick=${go} busy=${busy} busyText=${t('Lofi is getting ready…')}>${t('Get my card')}</${Button}>`
    : html`<${SignInButton} label="Get my card" onSignedIn=${go} />`}
    <${ErrorBox} error=${error} />`;
}

function OrStart() {
  return html`<p class="voice__detail"><button type="button" class="btn-link" onClick=${() => navigate('/new')}>
    ${t('Or start a gift exchange')}</button></p>`;
}

function LofiAsk({ ask, mine, signedIn }) {
  if (ask === 'wait') return html`<${Loading} />`;
  if (ask === 'start') {
    return html`<h2 class="voice__title">${t('This one is yours!')}</h2>
      <p class="voice__detail">${t("Start a gift exchange and I'll bring this card along, so you skip the questions.")}</p>
      <${Button} onClick=${() => navigate('/new')}>${t('Start a gift exchange with this card')}</${Button}>`;
  }
  if (ask === 'see') {
    return html`<h2 class="voice__title">${t('You have your own card already')}</h2>
      <p class="voice__detail">${t('Open yours, or start a gift exchange and bring it along.')}</p>
      <${Button} onClick=${() => navigate(`/c/${mine.card_id}`)}>${t('See my card')}</${Button}>
      <${OrStart} />`;
  }
  return html`<h2 class="voice__title">${t("What's your Gift Personality?")}</h2>
    <p class="voice__detail">${t('Chat with me for a few minutes and get your own card. Bring it to your next gift swap.')}</p>
    <${GetMyCard} signedIn=${signedIn} />
    <${OrStart} />`;
}

export function CardPage({ id }) {
  const auth = useAuth();
  const signedIn = Boolean(auth.user);
  const { meta } = useMeta();
  const [card, setCard] = useState(null);
  const [error, setError] = useState(null);
  const [mine, setMine] = useState(undefined);   // your newest card: undefined while asking, null if none
  const load = () => {
    setError(null);
    api.get(`/api/cards/${id}`).then(setCard, setError);
  };
  useEffect(load, [id]);
  useEffect(() => {
    setMine(undefined);
    if (signedIn) api.get('/api/me/card').then((out) => setMine(out ? out.card : null), () => setMine(null));
  }, [signedIn, id]);
  if (error && error.code === 'NOT_FOUND') {
    return html`<${Screen} title=${t("This card isn't here")} startOwn=${false}>
      <p>${t('The link may be cut off. Want your own card instead?')}</p>
      <${GetMyCard} signedIn=${signedIn} />
    </${Screen}>`;
  }
  if (error) return html`<${ErrorBox} error=${error} onRetry=${load} />`;
  if (!card) return html`<${Loading} />`;
  return html`<div class="card-page card-page--shared">
    <${PersonaCard} card=${card} persona=${personaFor(meta, card.type)} />
    <${CardShare} card=${card} quiet=${true} />
    <section class="voice voice--own" aria-label=${t('Lofi says')}>
      <div class="speaker"><span class="portrait" aria-hidden="true"><img src="/static/img/campfire/scene-smile.jpg" alt="" /></span>
        <span class="speaker__name">Lofi</span></div>
      <${LofiAsk} ask=${cardAsk({ signedIn, mine, cardId: card.card_id })} mine=${mine} signedIn=${signedIn} />
    </section>
  </div>`;
}
EOF
```

- [ ] **Step 4: Run the tests**

Run: `../code/.venv/bin/python -m pytest tests/test_frontend.py -q`
Expected: all pass, including `test_pages_stay_small` and `test_pages_that_call_the_api_show_errors`.

- [ ] **Step 5: Commit**

```bash
git add static/js/pages/cardpage.js tests/test_frontend.py
git commit -m "Get my card: the shared card page offers your own card first"
```

### Task 11: The end screen, with the way into a gift exchange

**Files:**
- Create: `static/js/pages/solo.js`
- Modify: `static/js/pages/exchange.js`
- Test: `tests/test_frontend.py`

- [ ] **Step 1: Write the failing test**

```bash
git apply <<'PATCH'
--- a/tests/test_frontend.py
+++ b/tests/test_frontend.py
@@ -371,6 +371,13 @@ def test_the_shared_card_page_offers_get_my_card():
     assert "<${CardShare} card=${card} quiet=${true} />" in page   # Lofi's button is the ember one
 
 
+def test_a_solo_campfire_ends_on_its_own_screen():
+    assert "solo: () => html`<${SoloView}" in (JS / "pages" / "exchange.js").read_text()
+    end = (JS / "pages" / "solo.js").read_text()
+    assert "Start a gift exchange with this card" in end
+    assert "<${CardShare} card=${mine} quiet=${true} />" in end
+
+
 @needs_node
 def test_who_has_finished():
     members = [
PATCH
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `../code/.venv/bin/python -m pytest tests/test_frontend.py -q -k ends_on_its_own_screen`
Expected: 1 failed: ``assert 'solo: () => html`<${SoloView}' in ...``.

- [ ] **Step 3: Write the code.**

- **The screen:** the phone header with the Home button (`NightHead`), Lofi's line, the card, **Start a gift exchange with this card** as the one ember button, and the quiet share bar.
- **Reused lines:** "All done, thank you! Here's your Gift Personality." and "Your Gift Personality" already have Chinese.

```bash
cat > static/js/pages/solo.js <<'EOF'
// Get my card, the end of a "just me" campfire: the card you made with Lofi, the way into a
// real gift exchange (Lofi offers this card there, so the questions are skipped), and the
// card's share bar. Starting an exchange is the one ember button, so the share bar is quiet.
import { html } from '../ui.js';
import { navigate } from '../router.js';
import { CardShare, PersonaCard } from '../components/index.js';
import { t } from '../lib/i18n.js';
import { personaFor, useMeta } from './hooks.js';
import { DeskHead, NightHead, Says } from './campfire.js';
import { Button, Loading } from './shared.js';

export function SoloView({ ex, card }) {
  const { meta } = useMeta();
  const mine = card || ex.me.card;
  if (!mine) return html`<${Loading} />`;
  return html`<section class="night-page night-page--glow card-page">
    <${DeskHead} card=${mine} />
    <div class="stars"></div>
    <${NightHead} title=${t('Your Gift Personality')} />
    <${Says} named=${true} detail=${t("Bring it to a gift exchange. I'll remember it, so you skip the questions.")}>
      ${t("All done, thank you! Here's your Gift Personality.")}</${Says}>
    <div class="card-moment">
      <${PersonaCard} card=${mine} persona=${personaFor(meta, mine.type)} />
      <div class="card-moment__tools">
        <${Button} onClick=${() => navigate('/new')}>${t('Start a gift exchange with this card')}</${Button}>
        <${CardShare} card=${mine} quiet=${true} />
      </div>
    </div>
  </section>`;
}
EOF
```

The campfire page adds the view. In a solo campfire, the chat's back arrow goes Home, since there's no fire to go back to.

```bash
git apply <<'PATCH'
--- a/static/js/pages/exchange.js
+++ b/static/js/pages/exchange.js
@@ -4,6 +4,7 @@
 import { html, useCallback, useEffect, useRef, useState } from '../ui.js';
 import { track } from '../components/track.js';
 import { api } from '../api.js';
+import { navigate } from '../router.js';
 import { pickStep } from '../lib/steps.js';
 import { t } from '../lib/i18n.js';
 import { readFlag, useAuth, usePolling, writeFlag } from './hooks.js';
@@ -16,6 +17,7 @@ import { QuizOrReuse } from './reuse.js';
 import { CardView, WaitingView } from './waiting.js';
 import { ObserverView, PileView, RevealView, Scratch } from './drawnight.js';
 import { Recipient } from './recipient.js';
+import { SoloView } from './solo.js';
 
 const POLL_MS = 5000;
 
@@ -116,7 +118,7 @@ export function ExchangePage({ id }) {
   const views = {
     intro: () => html`<${IntroView} ex=${ex} justJoined=${local.justJoined} onEx=${accept}
       onChat=${() => set({ chatting: true })} />`,
-    quiz: () => html`<${QuizOrReuse} ex=${ex} onEx=${accept} onBack=${() => set({ chatting: false })}
+    quiz: () => html`<${QuizOrReuse} ex=${ex} onEx=${accept} onBack=${ex.solo ? () => navigate('/') : () => set({ chatting: false })}
       onDone=${(card) => { set({ cardJustMade: card, chatting: false }); reload().catch(() => {}); }} />`,
     vote: () => html`<${VoteStep} ex=${ex} onBack=${local.changingVote ? () => set({ changingVote: false }) : null}
       onSaved=${(next) => { accept(next); set({ changingVote: false }); }} />`,
@@ -132,6 +134,7 @@ export function ExchangePage({ id }) {
     scratch: () => html`<${Scratch} ex=${ex} onBack=${toFire}
       onDone=${() => { writeFlag(scratchKey); set({ scratched: true }); window.scrollTo(0, 0); }} />`,
     recipient: () => html`<${Recipient} ex=${ex} onEx=${accept} onBack=${toFire} />`,
+    solo: () => html`<${SoloView} ex=${ex} card=${local.cardJustMade} />`,
   };
   return html`<div class="exchange">
     ${error && html`<p class="notice-soft" role="status">${t('Reconnecting…')}</p>`}
PATCH
```

- [ ] **Step 4: Run the tests**

Run: `../code/.venv/bin/python -m pytest tests/test_frontend.py -q`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add static/js/pages/solo.js static/js/pages/exchange.js tests/test_frontend.py
git commit -m "Get my card: the end screen, with the way into a gift exchange"
```

### Task 12: Lofi remembers a card made alone; the card step says friends can get their own

**Files:**
- Modify: `static/js/pages/reuse.js`, `static/js/pages/cardstep.js`
- Test: `tests/test_frontend.py`

- [ ] **Step 1: Write the failing test**

```bash
git apply <<'PATCH'
--- a/tests/test_frontend.py
+++ b/tests/test_frontend.py
@@ -378,6 +378,11 @@ def test_a_solo_campfire_ends_on_its_own_screen():
     assert "<${CardShare} card=${mine} quiet=${true} />" in end
 
 
+def test_lofi_remembers_a_card_made_alone():
+    page = (JS / "pages" / "reuse.js").read_text()
+    assert "offer.solo" in page and "You made your {persona} card with me." in page
+
+
 @needs_node
 def test_who_has_finished():
     members = [
PATCH
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `../code/.venv/bin/python -m pytest tests/test_frontend.py -q -k remembers_a_card_made_alone`
Expected: 1 failed: `assert ('offer.solo' in ...)`.

- [ ] **Step 3: Write the code.** Lofi wouldn't say "from Just me". After a group quiz, the note under the card now matches what friends who open it will see.

```bash
git apply <<'PATCH'
--- a/static/js/pages/cardstep.js
+++ b/static/js/pages/cardstep.js
@@ -30,7 +30,7 @@ export function CardStep({ card, onContinue }) {
     <${PersonaCard} card=${card} persona=${personaFor(meta, card.type)} />
     <div class="card-moment__tools">
       <${CardShare} card=${card} />
-      <p class="card-moment__note">${t('Friends who open your card can start their own exchange. It shows your Gift Personality and my line about you, never your answers.')}</p>
+      <p class="card-moment__note">${t('Friends who open your card can get their own. It shows your Gift Personality and my line about you, never your answers.')}</p>
       <${ErrorBox} error=${error} />
       <${Button} kind="quiet" busy=${busy} busyText=${t('Heading back to the fire…')} onClick=${next}>${t('Back to the fire')}</${Button}>
     </div>
--- a/static/js/pages/reuse.js
+++ b/static/js/pages/reuse.js
@@ -55,7 +55,9 @@ export function QuizOrReuse({ ex, onDone, onEx, onBack }) {
   return html`<${ChatShell} ex=${ex} label=${t('Welcome back to the campfire')} onBack=${onBack} mood=${GLAD}>
     <div class="lc-chat">
       <div class="q">
-        <p class="q__text">${t("I remember you! You're {persona} from {campfire}.", { persona, campfire: offer.exchange_name })}</p>
+        <p class="q__text">${offer.solo
+          ? t('I remember you! You made your {persona} card with me.', { persona })
+          : t("I remember you! You're {persona} from {campfire}.", { persona, campfire: offer.exchange_name })}</p>
         <p class="q__help">${t("Keep that card and skip the questions? You'll just confirm the gift day.")}</p>
       </div>
       <div class="answers">
PATCH
```

- [ ] **Step 4: Run the tests**

Run: `../code/.venv/bin/python -m pytest tests/test_frontend.py -q`
Expected: all pass, including `test_card_continue_waits_for_sync_and_recovers_from_failure`.

- [ ] **Step 5: Commit**

```bash
git add static/js/pages/reuse.js static/js/pages/cardstep.js tests/test_frontend.py
git commit -m "Get my card: Lofi remembers a card made alone; the card step says friends can get their own"
```

### Task 13: The Chinese lines

**Files:**
- Modify: `static/js/i18n/zh-quiz.js`
- Test: `tests/test_frontend.py`

- [ ] **Step 1: Write the failing test.** Every new line has Chinese, and a page really shows it:

```bash
git apply <<'PATCH'
--- a/tests/test_frontend.py
+++ b/tests/test_frontend.py
@@ -383,6 +383,28 @@ def test_lofi_remembers_a_card_made_alone():
     assert "offer.solo" in page and "You made your {persona} card with me." in page
 
 
+GET_MY_CARD_LINES = [
+    "What's your Gift Personality?",
+    "Chat with me for a few minutes and get your own card. Bring it to your next gift swap.",
+    "Get my card", "Or start a gift exchange", "This one is yours!",
+    "Start a gift exchange and I'll bring this card along, so you skip the questions.",
+    "Start a gift exchange with this card", "You have your own card already",
+    "Open yours, or start a gift exchange and bring it along.", "See my card",
+    "The link may be cut off. Want your own card instead?",
+    "Bring it to a gift exchange. I'll remember it, so you skip the questions.",
+    "I remember you! You made your {persona} card with me.",
+    "Friends who open your card can get their own. It shows your Gift Personality and my line about you, never your answers.",
+]
+
+
+@needs_node
+def test_get_my_card_reads_in_chinese():
+    missing = run_js("i18n/zh.js", f"{json.dumps(GET_MY_CARD_LINES)}.filter((k) => typeof m.default[k] !== 'string')")
+    assert missing == []
+    for line in GET_MY_CARD_LINES:
+        assert any(line in f.read_text() for f in (JS / "pages").glob("*.js")), f"no page shows: {line}"
+
+
 @needs_node
 def test_who_has_finished():
     members = [
PATCH
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `../code/.venv/bin/python -m pytest tests/test_frontend.py -q -k reads_in_chinese`
Expected: 1 failed: `Left contains ... more items`. "What's your Gift Personality?" is missing too, unless share links already added it.

- [ ] **Step 3: Add the lines.** They replace the card page's old lines in the middle of `zh-quiz.js`, away from share links' block at the end. "What's your Gift Personality?" isn't here: share links adds it, with the same words, for its card picture.

```bash
git apply <<'PATCH'
--- a/static/js/i18n/zh-quiz.js
+++ b/static/js/i18n/zh-quiz.js
@@ -121,6 +121,7 @@ export default {
   // keeping a card from another campfire
   'Welcome back to the campfire': '欢迎回到篝火边',
   "I remember you! You're {persona} from {campfire}.": '我记得你！你是「{campfire}」里的{persona}。',
+  'I remember you! You made your {persona} card with me.': '我记得你！你的{persona}卡是跟我一起测出来的。',
   "Keep that card and skip the questions? You'll just confirm the gift day.": '要不要直接用这张卡，跳过提问？只要再确认一下送礼日就好。',
   'Use my {persona} card': '就用我的{persona}卡',
   'Take the quiz again': '重新答一遍',
@@ -129,16 +130,27 @@ export default {
   'Gift Personality card: {name}': '送礼人格卡：{name}',
   'Your mystery recipient: {name}': '你的神秘好友：{name}',
   'Your mystery recipient is a': '你的神秘好友是',
-  'Friends who open your card can start their own exchange. It shows your Gift Personality and my line about you, never your answers.':
-    '朋友打开你的卡，也能发起自己的礼物交换。卡上只有你的送礼人格和我写给你的那句话，不会出现你的回答。',
+  'Friends who open your card can get their own. It shows your Gift Personality and my line about you, never your answers.':
+    '朋友打开你的卡，也能测一张自己的。卡上只有你的送礼人格和我写给你的那句话，不会出现你的回答。',
   'Heading back to the fire…': '正在回篝火边…',
   'Back to the fire': '回到篝火边',
   "This card isn't here": '找不到这张卡',
-  'The link may be cut off. Make your own card by starting an exchange.': '链接可能不完整。发起一场礼物交换，就能做一张自己的卡。',
+  'The link may be cut off. Want your own card instead?': '链接可能不完整。要不要测一张你自己的？',
   'Lofi says': 'Lofi 说',
-  'Want your own Gift Personality?': '也想测测你的送礼人格？',
-  'Start a gift exchange with your friends. I run the quiz, the draw and the gift ideas.':
-    '和朋友们来一场礼物交换吧。问答、抽签和礼物灵感，都交给我。',
+  // Get my card: the shared card page and the end of a "just me" chat
+  'Chat with me for a few minutes and get your own card. Bring it to your next gift swap.':
+    '陪我聊几分钟，就能拿到你自己的卡。下次礼物交换直接带上它。',
+  'Get my card': '我也来测测',
+  'Or start a gift exchange': '或者直接办一场礼物交换',
+  'This one is yours!': '这张就是你的！',
+  "Start a gift exchange and I'll bring this card along, so you skip the questions.":
+    '办一场礼物交换吧，我会帮你带上这张卡，问题就不用再答一遍啦。',
+  'Start a gift exchange with this card': '带着这张卡办一场礼物交换',
+  'You have your own card already': '你已经有自己的卡啦',
+  'Open yours, or start a gift exchange and bring it along.': '看看你的那张，或者办一场礼物交换把它带上。',
+  'See my card': '看看我的卡',
+  "Bring it to a gift exchange. I'll remember it, so you skip the questions.":
+    '带它去参加礼物交换吧。我会记得它，你就不用再答一遍问题啦。',
   'Start your own exchange': '自己发起一场',
   // saving and sharing pictures
   "I'm {persona} 🐾 What's your Gift Personality?": '我是{persona} 🐾 你是哪种送礼人格？',
PATCH
```

- [ ] **Step 4 (only if share links isn't on `main`): add the shared line**

Run: `git grep -n "^  \"What's your Gift Personality?\": " -- static/js/i18n`
With share links on `main` it prints `static/js/i18n/zh-quiz.js:174`, so skip this step. If it prints nothing, apply this, and tell Edoardo that share links must drop its own copy when it rebases:

```bash
git apply <<'PATCH'
--- a/static/js/i18n/zh-quiz.js
+++ b/static/js/i18n/zh-quiz.js
@@ -138,6 +138,7 @@ export default {
   'The link may be cut off. Want your own card instead?': '链接可能不完整。要不要测一张你自己的？',
   'Lofi says': 'Lofi 说',
   // Get my card: the shared card page and the end of a "just me" chat
+  "What's your Gift Personality?": '你是哪种送礼人格？',
   'Chat with me for a few minutes and get your own card. Bring it to your next gift swap.':
     '陪我聊几分钟，就能拿到你自己的卡。下次礼物交换直接带上它。',
   'Get my card': '我也来测测',
PATCH
```

- [ ] **Step 5: The two new server messages in Chinese.**

- **The messages:** `POST /api/me/solo` can answer "Corgift wraps up on Dec 3, so new cards are closed. Thanks for playing!" and "We couldn't find your card chat. Try again?".
- **Why both need entries:** a Chinese page shows a server message in Chinese only when `zh-common.js` has its exact English text; otherwise it falls back to a generic line for the error code.
- **What to do:** add both next to the exchanges' wrap-up line, with a test. Without the two lines, the test fails:

```bash
python3 - <<'PYEOF'
from pathlib import Path
def sub(path, old, new):
    p = Path(path); s = p.read_text()
    assert s.count(old) == 1, (path, old[:60], s.count(old))
    p.write_text(s.replace(old, new))
sub("static/js/i18n/zh-common.js",
    "  'Corgift wraps up on Dec 3, so new exchanges are closed. Thanks for playing!': 'Corgift 12月3日就收摊了，不能再发起新的礼物交换。谢谢你来玩！',\n",
    "  'Corgift wraps up on Dec 3, so new exchanges are closed. Thanks for playing!': 'Corgift 12月3日就收摊了，不能再发起新的礼物交换。谢谢你来玩！',\n"
    "  'Corgift wraps up on Dec 3, so new cards are closed. Thanks for playing!': 'Corgift 12月3日就收摊了，不能再测新卡了。谢谢你来玩！',\n"
    "  \"We couldn't find your card chat. Try again?\": '没找到你和 Lofi 的聊天，再试一次？',\n")
sub("tests/test_frontend.py", "@needs_node\ndef test_who_has_finished():\n",
    "@needs_node\n"
    "def test_get_my_card_server_messages_read_in_chinese():\n"
    "    lines = [\"Corgift wraps up on Dec 3, so new cards are closed. Thanks for playing!\",\n"
    "             \"We couldn't find your card chat. Try again?\"]\n"
    "    assert all(line in (ROOT / \"src\" / \"routes\" / \"me.py\").read_text() for line in lines)\n"
    "    missing = run_js(\"i18n/zh.js\", f\"{json.dumps(lines)}.filter((k) => typeof m.default[k] !== 'string')\")\n"
    "    assert missing == []\n\n\n"
    "@needs_node\ndef test_who_has_finished():\n")
print("edits applied")
PYEOF
```

- [ ] **Step 6: Run the tests**

Run: `../code/.venv/bin/python -m pytest tests/test_frontend.py -q -k "reads_in_chinese or server_messages" && ../code/.venv/bin/python -m pytest -q`
Expected: `2 passed`, then the whole suite passes.

- [ ] **Step 7: Commit**

```bash
git add static/js/i18n/zh-quiz.js static/js/i18n/zh-common.js tests/test_frontend.py
git commit -m "Get my card: the Chinese lines"
```

### Task 14: Check it by eye in the local stand-in

The stand-in runs the real app with a memory store, a model that always fails (Lofi uses his fixed lines, so no budget is spent), a fake shop and a fake sign-in (localStorage `dev-user`). It reads its code folder from `CORGIFT_CODE`. Its launch entries live in `~/Desktop/AISUM Hackathon/.claude/launch.json`, which other sessions share: add yours, never replace theirs, and remove it when done.

- [ ] **Step 1: Add a launch entry on port 8825**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon" && python3 - <<'EOF'
import json
from pathlib import Path
p = Path(".claude/launch.json")
data = json.loads(p.read_text())
if "standin-get-my-card" not in [c["name"] for c in data["configurations"]]:
    data["configurations"].append({
        "name": "standin-get-my-card",
        "runtimeExecutable": "/usr/bin/env",
        "runtimeArgs": ["CORGIFT_CODE=/Users/edoardomongardi/Desktop/AISUM Hackathon/code-get-my-card",
                        "/Users/edoardomongardi/Desktop/AISUM Hackathon/code/.venv/bin/python", "-I",
                        "/Users/edoardomongardi/Desktop/AISUM Hackathon/redesign-shots/harness/devserver.py", "8825"],
        "port": 8825})
    p.write_text(json.dumps(data, indent=2) + "\n")
EOF
```

Then start it with the preview tool (`preview_start` with name `standin-get-my-card`). Check it serves this folder: `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8825/static/js/lib/cardask.js` prints `200`.

- [ ] **Step 2: Write the browser check** to `/Users/edoardomongardi/Desktop/AISUM Hackathon/redesign-shots/harness/get-my-card.mjs`. It sits next to `long-clues.mjs`, outside the repo:

```js
// Get my card in the local stand-in: the shared card page, signed out and signed in, the chat,
// the end screen, Home, and the card page again once you have a card. Prints PASS/FAIL lines.
// node get-my-card-check.mjs <port> <outDir>
import { chromium } from '/Users/edoardomongardi/.npm/_npx/9833c18b2d85bc59/node_modules/playwright/index.mjs';
import { mkdirSync } from 'node:fs';

const [port = '8825', out = '.'] = process.argv.slice(2);
const BASE = `http://localhost:${port}`;
mkdirSync(out, { recursive: true });
const ids = await (await fetch(`${BASE}/__dev/ids`)).json();
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const LAPTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const RUN = Date.now().toString(36);   // a new visitor each run: the stand-in remembers people
const ZOE = `zoe${RUN}|Zoe Lin|zoe${RUN}@example.com`;
let bad = 0;
const check = (ok, what) => { if (!ok) bad += 1; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`); };

const browser = await chromium.launch();
async function open(size, { user = null, lang = 'en' } = {}) {
  const context = await browser.newContext({ ...size, locale: lang === 'zh' ? 'zh-CN' : 'en-US' });
  await context.addInitScript(([u, l]) => {
    if (u) localStorage.setItem('dev-user', u);
    localStorage.setItem('corgift:lang', l);
  }, [user, lang]);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return { context, page, errors };
}
const text = (page) => page.evaluate(() => document.body.innerText);

// 1. Signed out, on a friend's card: Lofi asks "What's your Gift Personality?" with Get my card.
{
  const { context, page, errors } = await open(PHONE);
  await page.goto(`${BASE}/c/${ids.card}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const body = await text(page);
  check(body.includes("What's your Gift Personality?") && body.includes('Get my card'), 'signed out: Get my card under a shared card');
  check(body.includes('Or start a gift exchange'), 'signed out: the start-an-exchange link stays');
  check(await page.$('a[href="https://aisum-hackathon.web.app/privacy"]') !== null, 'signed out: the privacy notice is next to the sign-in button');
  check(!errors.length, `signed out: no page errors ${errors.join(' | ')}`);
  await page.screenshot({ path: `${out}/1-signed-out-phone.png`, fullPage: true });
  await context.close();
}

// 1b. Signed out, Get my card is the sign-in. Signing in remounts the page (app.js keys pages by
// who's signed in), and the tap still carries on into the chat.
{
  const { context, page, errors } = await open(PHONE);
  await page.goto(`${BASE}/c/${ids.card}`, { waitUntil: 'networkidle' });
  await page.evaluate((u) => localStorage.setItem('dev-signin-as', u), `rae${RUN}|Rae Kim|rae${RUN}@example.com`);
  await page.getByRole('button', { name: 'Get my card' }).click();
  const chat = await page.waitForURL(/\/x\/[a-z0-9]+$/, { timeout: 8000 }).then(() => true, () => false);
  check(chat, `signing in from a shared card: the chat opens (${page.url()})`);
  check(!errors.length, `signing in from a shared card: no page errors ${errors.join(' | ')}`);
  await context.close();
}

// 1c. The same tap when making the card fails: the page that comes back after sign-in says so.
{
  const { context, page, errors } = await open(PHONE);
  await page.route('**/api/me/solo', (route) => (route.request().method() === 'POST'
    ? route.fulfill({ status: 500, contentType: 'text/plain', body: 'down' })
    : route.continue()));
  await page.goto(`${BASE}/c/${ids.card}`, { waitUntil: 'networkidle' });
  await page.evaluate((u) => localStorage.setItem('dev-signin-as', u), `max${RUN}|Max Wu|max${RUN}@example.com`);
  await page.getByRole('button', { name: 'Get my card' }).click();
  await page.getByText('Something went wrong on our side').waitFor({ timeout: 8000 }).catch(() => {});
  const body = await text(page);
  check(page.url().endsWith(`/c/${ids.card}`) && body.includes('Something went wrong on our side'), 'a failed Get my card: the card page says so');
  check(!errors.length, `a failed Get my card: no page errors ${errors.join(' | ')}`);
  await page.screenshot({ path: `${out}/1c-failed-phone.png`, fullPage: true });
  await context.close();
}

// 2. Zoe (no card yet) taps Get my card: her "just me" chat opens on the first question.
let soloId;
{
  const { context, page, errors } = await open(PHONE, { user: ZOE });
  await page.goto(`${BASE}/c/${ids.card}`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Get my card' }).click();
  await page.waitForURL(/\/x\/[a-z0-9]+$/, { timeout: 8000 });
  soloId = page.url().split('/x/')[1];
  await page.waitForTimeout(1500);
  const body = await text(page);
  check(/1\s*\/\s*14|of 14|14/.test(body), 'chat: the count says 14 questions');
  check(!body.includes('Invite') && !body.includes("Who's here"), 'chat: no invite or who\'s-here tools');
  check(!errors.length, `chat: no page errors ${errors.join(' | ')}`);
  await page.screenshot({ path: `${out}/2-chat-phone.png` });
  // Answer the 14 questions through the API (skips are allowed), as the chat would.
  const auth = { 'Content-Type': 'application/json', Authorization: `Bearer dev:${ZOE}` };
  for (let step = 0; step <= 14; step += 1) {
    const r = await fetch(`${BASE}/api/exchanges/${soloId}/quiz`, { method: 'POST', headers: auth,
      body: JSON.stringify({ step, answer: null, version: 2 }) });
    if (!r.ok) { check(false, `quiz step ${step}: HTTP ${r.status} ${await r.text()}`); break; }
  }
  await page.goto(`${BASE}/x/${soloId}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const end = await text(page);
  check(end.includes('Start a gift exchange with this card'), 'end screen: start an exchange with this card');
  check(end.includes("All done, thank you! Here's your Gift Personality."), 'end screen: Lofi\'s line');
  await page.screenshot({ path: `${out}/3-end-phone.png`, fullPage: true });
  // Home: her card row, and no "Just me" campfire in the list.
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const home = await text(page);
  check(!home.includes('Just me'), 'home: the solo campfire is not in the list');
  check(home.includes('Your Gift Personality'), 'home: her card shows in the Gift Personality row');
  await page.screenshot({ path: `${out}/4-home-phone.png`, fullPage: true });
  // Back on the friend's card: she has a card now, so See my card.
  await page.goto(`${BASE}/c/${ids.card}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const again = await text(page);
  check(again.includes('You have your own card already') && again.includes('See my card'), 'with a card: See my card on a friend\'s card');
  await page.getByRole('button', { name: 'See my card' }).click();
  await page.waitForURL(/\/c\/[a-z0-9]+$/, { timeout: 8000 });
  await page.waitForTimeout(1200);
  const own = await text(page);
  check(own.includes('This one is yours!') && own.includes('Start a gift exchange with this card'), 'own card: start an exchange with it');
  await page.screenshot({ path: `${out}/5-own-card-phone.png`, fullPage: true });
  check(!errors.length, `signed in: no page errors ${errors.join(' | ')}`);
  await context.close();
}

// 3. The end screen on a laptop.
{
  const { context, page, errors } = await open(LAPTOP, { user: ZOE });
  await page.goto(`${BASE}/x/${soloId}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  check((await text(page)).includes('Start a gift exchange with this card'), 'laptop: end screen');
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), 'laptop: no sideways scroll');
  check(!errors.length, `laptop: no page errors ${errors.join(' | ')}`);
  await page.screenshot({ path: `${out}/6-end-laptop.png` });
  await context.close();
}

// 4. Chinese, signed out.
{
  const { context, page, errors } = await open(PHONE, { lang: 'zh' });
  await page.goto(`${BASE}/c/${ids.card}?lang=zh`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const body = await text(page);
  check(body.includes('你是哪种送礼人格？') && body.includes('我也来测测'), 'chinese: the ask reads in Chinese');
  check(!errors.length, `chinese: no page errors ${errors.join(' | ')}`);
  await page.screenshot({ path: `${out}/7-signed-out-zh-phone.png`, fullPage: true });
  await context.close();
}

// 5. Nobody else can open Zoe's solo campfire.
{
  const r = await fetch(`${BASE}/api/exchanges/${soloId}/preview`);
  check(r.status === 404, `someone else: the solo campfire's preview is not found (${r.status})`);
}

await browser.close();
console.log(bad ? `FAIL: ${bad} check(s)` : 'PASS: Get my card works end to end');
process.exit(bad ? 1 : 0);
```

- [ ] **Step 3: Run it and look**

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon/redesign-shots/harness" && node get-my-card.mjs 8825 ../get-my-card
```

Expected: 24 `PASS` lines, then `PASS: Get my card works end to end`. Then open the pictures in `redesign-shots/get-my-card/` and look at them:

- **`1-signed-out-phone.png`:** the card; the share bar with **Send link quiet**; Lofi's "What's your Gift Personality?" with the ember **Get my card** and AISUM's notice under it.
- **`1c-failed-phone.png`:** after sign-in, the card page with "Something went wrong on our side. Try again in a moment." under Get my card.
- **`3-end-phone.png`:** the Home button and the title, Lofi's line, the card, one ember button, the quiet share bar.
- **`5-own-card-phone.png`:** "This one is yours!"
- **`6-end-laptop.png`:** the card beside the buttons, nothing cut off.
- **`7-signed-out-zh-phone.png`:** 你是哪种送礼人格？ and 我也来测测.

- [ ] **Step 4: Clean up.** Stop the server (`preview_stop`), then remove the launch entry:

```bash
cd "/Users/edoardomongardi/Desktop/AISUM Hackathon" && python3 - <<'EOF'
import json
from pathlib import Path
p = Path(".claude/launch.json")
data = json.loads(p.read_text())
data["configurations"] = [c for c in data["configurations"] if c["name"] != "standin-get-my-card"]
p.write_text(json.dumps(data, indent=2) + "\n")
EOF
```

### Task 15: The docs

**Files:**
- Modify: `AGENTS.md`, `docs/PRODUCT.md`, `docs/superpowers/specs/2026-11-15-get-my-card-design.md`, `docs/superpowers/specs/2026-11-15-share-links-design.md`

- [ ] **Step 1: The code map, the card loop and this spec's status**

```bash
git apply <<'PATCH'
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -128,7 +128,7 @@ Owners are assigned at kickoff.
 | `static/index.html`, `static/css/layout.css` | Mobile app shell, first-paint notice and page layout | C |
 | `static/js/ui.js`, `static/js/router.js`, `static/js/app.js` | Shared Preact import, routing and lazy page loading | C |
 | `static/js/auth.js`, `static/js/inapp.js`, `static/js/api.js` | Google sign-in, in-app browser guard and authenticated requests/streams | C |
-| `static/js/pages/`, `static/js/lib/`, `tests/test_frontend.py`, `docs/tasks/C-acceptance.md` | C1–C16 exchange flows, reveals, questions, favorites, reuse, organizer edits, tracking, form rules and acceptance checks | C |
+| `static/js/pages/`, `static/js/lib/`, `tests/test_frontend.py`, `docs/tasks/C-acceptance.md` | C1–C16 exchange flows, reveals, questions, favorites, reuse, organizer edits, tracking, form rules and acceptance checks; Get my card (`cardpage.js` with `lib/cardask.js`, and `solo.js`, the end of a "just me" chat) | C |
 | `tests/` | Quick checks that guard the hard rules | — |
 | `tests/conftest.py` | Stand-in settings; `app`, `client`, `store`, `llm`, `mcp`, `clock` fixtures | Edoardo (A) |
 | `tests/fakes.py` | Test sign-in header, fake LLM, fake MCP | Edoardo (A) |
--- a/docs/PRODUCT.md
+++ b/docs/PRODUCT.md
@@ -408,7 +408,7 @@ arc", "aux cord").
 **Loops**
 1. **Join loop:** one organizer's link brings every participant in to sign in.
 2. **Card loop:** participants share their Gift Personality card; friends who open it see
-   **Start your own exchange**.
+   **Get my card**: their own card from a short chat with Lofi, to bring to their next exchange.
 3. **Organizer loop:** participants start exchanges in their other circles: clubs, family, roommates.
 4. **Reveal loop:** reveal pictures on gift days. Exchanges for occasions before Dec 3
    (Singles' Day, Friendsgiving, Black Friday) bring these inside the window.
--- a/docs/superpowers/specs/2026-11-15-get-my-card-design.md
+++ b/docs/superpowers/specs/2026-11-15-get-my-card-design.md
@@ -2,7 +2,7 @@
 
 | | |
 |---|---|
-| Status | Approved by Edoardo, Nov 15, 2026 · server built (PR 1); pages wait for share links (PR 2) |
+| Status | Approved by Edoardo, Nov 15, 2026 · built: server in PR 1, pages in PR 2 |
 | Owner | Edoardo builds every part (no split by workstream), in two PRs off `main` (branch `edoardo/get-my-card`) |
 | Touches | Models, schemas and both stores; `routes/me.py`, `routes/exchanges.py` and the link preview in `routes/cards.py`; the quiz (`agent/quiz.py`, `agent/questionnaire.py`) and `agent/reuse.py`; `team_stats.py` and `/team`; the pages `cardpage.js`, `lib/steps.js`, a new `lib/cardask.js`, `exchange.js`, a new `solo.js`, `reuse.js` and `cardstep.js`; the Chinese words. Shares the card page with the share-links work; see the last section |
 
PATCH
```

- [ ] **Step 2: Lines that went stale when share links merged.** In the share-links spec: its status, and the card page's ember button. In this spec: its branches, where share links stands, and the plan for share links slipping. In `docs/PRODUCT.md`: K4, which still names the old card page button and the old two ways to share.

```bash
python3 - <<'PYEOF'
from pathlib import Path
def sub(path, old, new):
    p = Path(path); s = p.read_text()
    assert s.count(old) == 1, (path, old[:60], s.count(old))
    p.write_text(s.replace(old, new))
SL = "docs/superpowers/specs/2026-11-15-share-links-design.md"
GM = "docs/superpowers/specs/2026-11-15-get-my-card-design.md"
sub(SL, "· built on `edoardo/share-links`, in review |", "· built, merged as #88 (Nov 15) |")
sub(SL, '  ("Start your own exchange" is that page\'s ember button), and on the screen after lighting a\n',
        "  (Lofi's button, such as Get my card, is that page's ember button), and on the screen after lighting a\n")
sub(GM, "in two PRs off `main` (branch `edoardo/get-my-card`) |",
        "in two PRs off `main` (`edoardo/get-my-card`, then `edoardo/get-my-card-pages`) |")
sub(GM, "branch `edoardo/share-links`) is planned and about to be\nbuilt. It changes",
        "branch `edoardo/share-links`) merged first, as #88. It\nchanges")
sub(GM, "  - If share links slips, PR 2 can go first. Share links then rebases: it keeps its\n"
        "    one-line `cardpage.js` change and drops its own copy of the shared Chinese line.\n", "")
sub("docs/PRODUCT.md",
    "| K4 | Save as an image (3:4) or share a link; the link opens a public card page with **Start your own exchange** | P0 |",
    "| K4 | Share it from the share bar (Send link, IG Story, a 3:4 picture, Copy link); the link opens a public card page where Lofi offers **Get my card** | P0 |")
PYEOF
```

- [ ] **Step 3: Commit**

```bash
git add AGENTS.md docs/PRODUCT.md docs/superpowers/specs/2026-11-15-get-my-card-design.md docs/superpowers/specs/2026-11-15-share-links-design.md
git commit -m "Get my card: code map, the card loop, and both specs"
```

### Task 16: Check, PR 2, then stop

- [ ] **Step 1: Run everything**

Run: `PYTHON=../code/.venv/bin/python scripts/check.sh`
Expected: `All checks passed.`

- [ ] **Step 2: Read your own diff**

Run: `git diff origin/main --stat && git diff origin/main -- static`
Check that only the files in Tasks 8 to 15 changed, and that no share-links file is in the list.

- [ ] **Step 3: Push and open the PR**

```bash
git fetch origin && git rebase origin/main
PYTHON=../code/.venv/bin/python scripts/check.sh
git push -u origin edoardo/get-my-card-pages
gh pr create --base main --head edoardo/get-my-card-pages --title "Get my card, part 2: the pages" --body-file - <<'BODY'
Someone who opens a shared Gift Personality card now sees Lofi ask "What's your Gift Personality?" with **Get my card**. The tap is Google sign-in, then a 14-question chat with Lofi in their own "just me" campfire, then their card, with **Start a gift exchange with this card** as the main button. Share links' QR code on the card picture ("Scan and chat with Lofi to find out") lands here.

- Someone who already has a card never takes the quiz twice: on their own card Lofi offers an exchange with it, and on someone else's card **See my card**.
- In their next campfire Lofi offers the card and they skip the questions.
- Every new line has Chinese, written the way `docs/i18n.md` asks.
- The share bar stays quiet on these screens; Lofi's button is the ember one.

Edoardo builds every part, so this touches C's pages too. Share links' files are untouched apart from two lines in its spec: its status, and the card page's ember button.

Tested: `scripts/check.sh` (10 new tests), and the local stand-in by browser: signed out, Get my card, the chat, the end screen on a phone and a laptop, Home, See my card, your own card, Chinese. Not tested: a real phone, and real Google sign-in.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
BODY
```

- [ ] **Step 4: Stop.** Tell Edoardo the PR is up and ask for a review. Deploying is his call.

### Changed during review (PR 2)

Each task was first checked against this plan mechanically: its own blocks, applied to the commit before it, had to give exactly the files of its commit. Then it was reviewed for code quality. The reviews added these commits:

- **Task 8:** three more `pickStep` rows (a vote, the waiting room, a draw), so a just-me campfire can't reach a group screen.
- **Task 9:** the signed-out cases pass no card at all, as the page really does.
- **Task 10:** Get my card carries on after signing in.
  - Signing in remounts the card page (`app.js` keys pages by who's signed in), so the tap's progress lives outside the page, and the page that comes back shows "Lofi is getting ready…", or why it failed.
  - Lofi's panel stays on Get my card while it runs or after it fails.
  - The "isn't here" view keeps "Or start a gift exchange".
  - The progress belongs to the card it was tapped on. Leave that card and a late answer neither pulls you back nor shows its error under another card; a newer tap on another card wins.
  - The card page test now draws the page for each visitor and walks the sign-in. The browser check (Task 14) has the same path, steps 1b and 1c.
  - The test harness's `reset()` now acts like an unmount: a page that's gone can't write into the next one, so the test can tell the fixed page from the broken one.
- **Task 11:** in a just-me chat, the back arrow is labelled "My campfires", where it goes.
- **Task 12:** the reuse test checks which line goes with `offer.solo`.
- **Task 13:** the Chinese test reads every line the four pages show, and needs real Chinese with each `{placeholder}` kept. Wording: 领新卡, and 发起礼物交换 on both start buttons.
- **Final review, across the whole PR:**
  - The campfire page waits until sign-in is back before it asks anything. Reloading a just-me chat no longer flashes "We can't find this exchange", and a member's reload no longer flashes the invitation.
  - The card page test pins the quiet share bar, and the reuse test pins which way `offer.solo` goes.
  - The create page and Get my card share one time-zone helper, `timeZone()` in `lib/dates.js`.
- **Left as is:**
  - The just-me chat's back arrow goes Home, which doesn't list an unfinished chat. Get my card on any shared card picks it up again.
  - The end screen waits on "Loading…" if a finished chat has no card. That needs a failed write between the two.
  - An older card of yours counts as someone else's on the card page. The server doesn't say whose a card is.

### The Dec 3 wrap-up stays

On Nov 15 Edoardo first asked to drop Corgift's own Dec 3 wrap-up in this PR, then kept it after reading AISUM's rules. The hosting, sign-in and database are for the event and the evaluation period only (section 3), and end-user data may only be used then (section 8). The wrap-up makes sure everyone with a later gift day gets their name and a sealed reveal by email on Dec 3. The removal was undone before this PR opened. Step 1c of the browser check still fails Get my card with a server error, a failure that can happen on any day.
