# Workstream A: Backend core

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give everyone a tested backend to build on: the shared contracts (A1), the app wiring and test fixtures (A2), then the exchange lifecycle (create, join, vote, personal date, remove, draw), tickets, the mystery recipient and "my exchanges", with the privacy rules enforced by tests. P1 adds organizer edits, the gift-day reveal, the reveal lists D's hourly tick emails, the store's `release_outbox` for D's tick, and custom ladder tops (C4).

**Owns:**
- `src/main.py`, `src/auth.py`, `src/config.py`, `src/errors.py`, `src/models.py`, `src/schemas.py`, `src/catalog.py` (A creates it, B owns the content)
- `src/views.py`, `src/routes/common.py`, `src/routes/exchanges.py`, `src/routes/tickets.py`, `src/routes/me.py`, `src/routes/reveal.py`, `src/routes/__init__.py`
- `src/store/__init__.py`, `src/store/base.py`, `src/store/memory.py`, `src/store/firestore.py`
- `src/domain/__init__.py`, `src/domain/draw.py`, `src/domain/dates.py`, `src/domain/draw_plan.py`, `src/domain/reveals.py`
- `tests/fakes.py`, `tests/conftest.py`, `tests/helpers.py`, and the test files named in each task
- Stubs only, handed over at S0: `src/routes/agent.py` (B), `src/routes/cards.py` (D)

**Touches files owned by others (the owner reviews the PR):**
- `static/index.html` (C): Task A2 deletes 2 lines that load the removed starter files.
- `src/mcp_client.py` (starter file, used by B): Task A2 fixes the handshake race.
- `scripts/check.sh` (D reviews): Task A2 makes the JavaScript check cover `static/js/**`.
- `tests/test_smoke.py` (shared): Task A2 lists the 4 public routes.
- `requirements.txt`: Task A1 adds `google-cloud-firestore==2.34.1`, Task A3 adds `tzdata==2025.2`.

**Depends on:**
- Nothing for A1 and A2. They are **S0** (target merged by 15:30) and everyone pulls them.
- B's quiz (B tasks) sets `MemberDoc.quiz.done`, `profile` and `card_id` through `store.update_member`. A5 (the draw) and A7 (the recipient) read them. Until B lands, tests use `tests/helpers.finish_quiz()`.
- D: the persona images at `/static/img/personas/{key}.webp` (only paths are used here); D's deploy sets `STORE=firestore` and `APP_URL=https://app-506494140320.us-central1.run.app` on Cloud Run (S2, 20:30); D4's `cards.invite_page` (Task A9b swaps the `/x/{exchange_id}` page route to it once D4 merges); D's tick (P1) calls Task A12's functions and Task A13's `release_outbox`.
- **Reveal timing has one source of truth:** `src/domain/dates.py` (A3: `name_reveal_at`, `gift_day_reveal_at`, `WRAP_UP_AT`, `KEYS_END`, ...) and `src/domain/reveals.py` (A12). D's tick only sends what A12's functions return, under their outbox keys; it never re-derives who is due or when. What D8 consumes is listed in Task A12.
- **S1 (19:30):** A4–A7 merged, so the vertical slice runs on the memory store.
- **S2 (20:30):** after D's first deploy, A runs the phone script steps 3–6 on the live URL to check the Firestore transactions.
- **S3 (00:00):** A8 and A9 merged.

**Contract additions** (each one small; the overview does not define them):
1. **`Invalid`** in `src/errors.py` (422, code `VALIDATION`), added by Task A2. The API table uses `VALIDATION`, but the tested `errors.py` has no class for it. FastAPI's own body errors map to the same code. B raises `Invalid` for a bad quiz answer instead of a private error class.
2. **`GET /api/ladders?floor=N`** (signed in) → `{"chill": 50, "spicy": 100, "wild": 300}`. The create form shows exactly the numbers the draw will use; no ladder math lives in `static/` (edge case: JavaScript rounding differs from Python's). It always returns the defaults, also after Task A14 adds custom tops.
3. **`src/views.py`**: the one module that turns documents into responses (`exchange_view`, `preview_out`, `card_out`, `shared_card_out`, `persona_face`, `recipient_out`, P1 `reveal_status_out`). **It is the only place public cards are built:** `card_out(card: CardDoc) -> CardOut` and `shared_card_out(card: CardDoc) -> SharedCardOut`. A card whose type isn't in the catalog still shows, as "Gift Personality" with the broad Golden Retriever image. B (`QuizOut.card`, `MyCardOut`) and D (`GET /api/cards/{card_id}`, `/c/{card_id}`) import them from `src.views`; B's `profile.card_out` and D's `cards.shared_card_out` are not written.
4. **`src/routes/common.py`**: `store(request)`, `now(request)`, `rng(request)`, `load_exchange`, `load_member`, `new_id()`. B uses `new_id()` for card ids.
5. **`tests/helpers.py`**: `create`, `join`, `vote`, `finish_quiz`, `ready_group`, `draw` for API tests (B and D may use them).
6. **Error shape for non-domain errors:** a missing sign-in is `{"error": {"code": "UNAUTHORIZED", ...}}` (401), an unknown path `NOT_FOUND`, a crash `SERVER_ERROR` (500, no details). **Firestore busy:** `google.api_core.exceptions.Aborted` (too many people writing the same documents at once, also when Firestore wraps it in a `ValueError` after its last retry) is 503 `{"error": {"code": "BUSY", "message": "Lots of people at once! Try again in a moment."}}`. Nothing was saved, so C's `api.js` retries a `BUSY` once after about 1 second.
7. **Clarification:** `MyState.due_date` is the member's own effective gift day (their earlier personal date, or the group's day).
8. **P1:** `MemberDoc.revealed_at: datetime | None` (the reveal tap has to be stored); `RevealOut.amount: int | None` (a Lucky Draw giver may never pick a ticket; the reveal screen and picture then skip the amount); `src/domain/reveals.py` with `due_name_reveals`, `due_gift_day_reveals`, `due_wrap_up` for D's tick (exact contract in Task A12).
9. **`User.last_initial: str = ""`** (Task A2): the first letter of the last word of the Google name ("R" for "Sam Rivera"). At join, someone whose first name is already used in that exchange is stored as "Sam R." (Task A4). The default keeps `User(uid, email, first_name)` working everywhere.
10. **P1, `Store.release_outbox(key: str) -> None`** (Task A13): asked for by D's tick (D8), so an email whose send failed is retried by the next tick. A owns and reviews the store files and ships the code.
11. **P1, `CreateExchangeIn.tops: TopsIn | None`** and `schemas.TOP_MAX = 1500` (Task A14, PRD C4): the organizer's own ladder tops, whole dollars, `floor < chill < spicy < wild <= 1500`; left out, the defaults `ladder_tops(floor)` are stored as before.

**Rules for B and D routes (from A2):**
- Path parameters are named `{exchange_id}` and `{card_id}`: `tests/test_smoke.py` matches on these names.
- A's route functions are plain `def`, so FastAPI runs them in its thread pool and the blocking Firestore client never stalls the event loop. A route that awaits nothing stays plain `def`. In an `async def` route, and in async agent code, call the store with `await run_in_threadpool(st.update_member, ...)` (from `starlette.concurrency`).
- Sign-in: `user: User = Depends(require_user)`; `User` has `uid`, `email`, `first_name` and `last_initial`. Never take a uid from the path, query or body.

**Test totals:** the "Expected: N passed" totals for `scripts/check.sh` count A's tests and the starter's smoke tests. Once B's and D's work is on `main`, the real total is higher by their tests; what matters is that nothing fails.

**Branches:** one per task, for example `<your-name>/a1-contracts`. Run `scripts/check.sh` before every push. A human merges.

---

### Task A1: Commit the tested contracts (P0, ~20 min)

These files ran together before going into this plan: 331 tests pass, covering every group size from 3 to 16 and two phones racing for one ticket. Copy them **exactly**. Don't reformat or "improve" them: everyone codes against these names.

**Files:**
- Create: `src/errors.py`, `src/models.py`, `src/schemas.py`, `src/catalog.py`, `src/domain/__init__.py` (empty), `src/domain/draw.py`, `src/store/__init__.py`, `src/store/base.py`, `src/store/memory.py`, `src/store/firestore.py`
- Create: `tests/fakes.py`, `tests/test_draw.py`, `tests/test_store_memory.py`, `tests/test_store_factory.py`
- Modify: `requirements.txt`

- [ ] **Step 1: Branch and add the Firestore client**

```bash
git checkout main && git pull && git checkout -b <your-name>/a1-contracts
```

Add this line to the end of `requirements.txt`:

```text
google-cloud-firestore==2.34.1
```

Then install:

```bash
uv pip install --python .venv/bin/python -r requirements.txt -r requirements-dev.txt
```

- [ ] **Step 2: Create `src/errors.py`**

```python
"""Errors the API turns into {"error": {"code": ..., "message": ...}} with an HTTP status.

Raise these from routes, the store and Lofi; src/main.py has the one handler. Messages are
shown to users as they are, so write them in plain, friendly words.
"""


class CorgiftError(Exception):
    status = 400
    code = "BAD_REQUEST"

    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class NotFound(CorgiftError):
    status, code = 404, "NOT_FOUND"


class NotMember(CorgiftError):
    status, code = 403, "NOT_MEMBER"


class NotOrganizer(CorgiftError):
    status, code = 403, "NOT_ORGANIZER"


class NotLucky(CorgiftError):
    status, code = 409, "NOT_LUCKY"


class ExchangeDrawn(CorgiftError):
    status, code = 409, "EXCHANGE_DRAWN"


class ExchangeFull(CorgiftError):
    status, code = 409, "EXCHANGE_FULL"


class TooFewParticipants(CorgiftError):
    status, code = 409, "TOO_FEW_PARTICIPANTS"


class NotDrawn(CorgiftError):
    status, code = 409, "NOT_DRAWN"


class NoAmountYet(CorgiftError):
    status, code = 409, "NO_AMOUNT_YET"


class TicketTaken(CorgiftError):
    status, code = 409, "TICKET_TAKEN"


class AlreadyHasTicket(CorgiftError):
    status, code = 409, "ALREADY_HAS_TICKET"


class QuizNotDone(CorgiftError):
    status, code = 409, "QUIZ_NOT_DONE"


class NotYet(CorgiftError):
    status, code = 409, "NOT_YET"


class LimitReached(CorgiftError):
    status, code = 429, "LIMIT_REACHED"


class LofiUnavailable(CorgiftError):
    status, code = 503, "LOFI_UNAVAILABLE"


class NotEveryoneFinished(CorgiftError):
    status, code = 409, "NOT_EVERYONE_FINISHED"


class Removed(CorgiftError):
    status, code = 403, "REMOVED"


class TooLate(CorgiftError):
    status, code = 409, "TOO_LATE"
```

- [ ] **Step 3: Create `src/models.py`**

```python
"""What Corgift stores: one Pydantic model per stored document.

Both stores save `model_dump(mode="json")` and load with `Model.model_validate(...)`.
Private fields stay here; src/schemas.py decides what the API may show.
"""
from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field

LadderName = Literal["chill", "spicy", "wild", "classic"]
TierName = Literal["golden", "silver", "bronze", "puppy"]
Style = Literal["in_person", "mailing"]
BudgetMode = Literal["lucky", "classic"]
ExchangeStatus = Literal["open", "drawn"]


class TierView(BaseModel):
    name: TierName
    amount: int
    count: int


class TicketView(BaseModel):
    tier: TierName
    amount: int


class ExchangeDoc(BaseModel):
    id: str
    name: str
    occasion: str                          # an Occasion key (src/catalog.py)
    custom_occasion: str | None = None     # C2a; blank means no theme
    gift_day: date
    timezone: str                          # IANA name from the organizer's browser
    style: Style
    budget_mode: BudgetMode
    floor: int | None = None               # Lucky Draw (C3)
    tops: dict[str, int] | None = None     # {"chill": 50, "spicy": 100, "wild": 300}
    classic_amount: int | None = None      # Classic (C5)
    organizer_uid: str
    organizer_first_name: str
    organizer_participates: bool = True
    status: ExchangeStatus = "open"
    member_count: int = 0                  # participating members; kept by join
    created_at: datetime
    drawn_at: datetime | None = None
    ladder: LadderName | None = None       # after the draw (D3)
    tiers: list[TierView] | None = None    # after a Lucky Draw draw (T1)
    draw_amount: int | None = None         # after a Classic or fallback draw: what everyone spends
    removed_uids: list[str] = Field(default_factory=list)   # removed before the draw; can't rejoin


class Vote(BaseModel):
    chill: bool = False
    spicy: bool = False
    wild: bool = False

    def ticked(self) -> frozenset[str]:
        return frozenset(k for k in ("chill", "spicy", "wild") if getattr(self, k))


class QuizTurn(BaseModel):
    step: int
    question: str
    answer: str | list[str] | None = None   # None = skipped (Q5)


class QuizState(BaseModel):
    step: int = 0                           # the next step to show
    turns: list[QuizTurn] = Field(default_factory=list)
    follow_up: str | None = None            # Lofi's adaptive question (Q4)
    done: bool = False


class Profile(BaseModel):
    """Written once by Lofi when the quiz ends. Private; the card fields are copied to CardDoc."""
    type: str                               # a Persona key
    mbti: str | None = None
    zodiac: str | None = None
    personal_line: str                      # on the card, at most 15 words (K2)
    summary: str                            # for their giver (H1)
    hints: list[str]                        # exactly 3, for their giver (H1)
    traits: list[str]                       # non-identifying interests, for gift search
    avoid: list[str]                        # things they can't stand or are allergic to (G6)


class Product(BaseModel):
    p_key: str
    name: str
    brand: str | None = None
    price: float
    image_url: str
    click_url: str                          # exactly as AISUM returned it (G5)
    reason: str


class Round(BaseModel):
    number: int                             # 1..3
    feedback: str | None = None
    products: list[Product]
    changed: str | None = None              # what Lofi widened (G10)
    created_at: datetime


class MemberDoc(BaseModel):
    uid: str
    first_name: str
    email: str
    participates: bool = True               # False only for an organizer who opted out (C6)
    joined_at: datetime
    vote: Vote | None = None
    quiz: QuizState = Field(default_factory=QuizState)
    profile: Profile | None = None
    card_id: str | None = None
    personal_date: date | None = None       # Q6: an earlier date this person needs their gift
    in_draw: bool = False
    recipient_uid: str | None = None
    ticket: TicketView | None = None        # Lucky Draw, after the pick
    amount: int | None = None               # what this member spends
    rounds: list[Round] = Field(default_factory=list)
    favorites: list[str] = Field(default_factory=list)   # p_keys (G11)
    questions_used: int = 0                 # H3, at most 5
    llm_day: str | None = None              # YYYY-MM-DD in UTC, for the daily limit
    llm_calls: int = 0
    emails_sent: dict[str, datetime] = Field(default_factory=dict)   # P1


class TicketDoc(BaseModel):
    index: int
    tier: TierName
    amount: int
    holder_uid: str | None = None
    picked_at: datetime | None = None


class CardDoc(BaseModel):
    card_id: str
    type: str
    mbti: str | None = None
    zodiac: str | None = None
    personal_line: str
    created_at: datetime


class MembershipDoc(BaseModel):
    exchange_id: str
    name: str
    role: Literal["organizer", "member"]
    joined_at: datetime


class UserDoc(BaseModel):
    """users/{uid}: per-person daily counters for the spending limits."""
    uid: str
    counters: dict[str, int] = Field(default_factory=dict)   # e.g. {"llm:2026-11-08": 7}


class OutboxDoc(BaseModel):
    key: str
    to: str
    kind: str
    sent_at: datetime
```

- [ ] **Step 4: Create `src/schemas.py`**

(The import order looks odd, with `import hashlib` and `member_ref` above the other imports. Keep it: this is the tested file, and ruff here checks only real bugs, so it passes.)

```python
"""API request and response models.

Responses carry only what the privacy rules allow (plan overview, section 6.2);
tests/test_privacy.py fails if a response model gains a field on its forbidden list.
"""
from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field

import hashlib


def member_ref(exchange_id: str, uid: str) -> str:
    """A short id the organizer can use to remove someone, without exposing their uid."""
    return hashlib.sha256(f"{exchange_id}:{uid}".encode()).hexdigest()[:12]

from .models import BudgetMode, LadderName, Product, Style, TicketView, TierName, TierView

FLOOR_MIN, FLOOR_MAX = 5, 100            # Lucky Draw floor, whole dollars
CLASSIC_MIN, CLASSIC_MAX = 5, 300        # Classic amount, whole dollars


class PersonaOut(BaseModel):
    key: str
    name: str
    vibe: str
    gift_category: str
    image_url: str
    broad: bool


class OccasionOut(BaseModel):
    key: str
    label: str
    suggested_gift_day: date | None


class MetaOut(BaseModel):
    personas: list[PersonaOut]
    occasions: list[OccasionOut]
    ladder_multipliers: dict[str, float]
    min_participants: int
    max_participants: int
    floor_min: int = FLOOR_MIN
    floor_max: int = FLOOR_MAX
    classic_min: int = CLASSIC_MIN
    classic_max: int = CLASSIC_MAX


class CreateExchangeIn(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    occasion: str
    custom_occasion: str | None = Field(default=None, max_length=40)
    gift_day: date
    timezone: str = Field(min_length=1, max_length=64)
    style: Style
    budget_mode: BudgetMode
    floor: int | None = None
    classic_amount: int | None = None
    organizer_participates: bool = True


class CreateExchangeOut(BaseModel):
    exchange_id: str
    invite_url: str
    invite_text: str


class BudgetOut(BaseModel):
    mode: BudgetMode
    floor: int | None
    ladders: dict[str, int] | None
    classic_amount: int | None


class CardOut(BaseModel):
    """A Gift Personality card: only the public fields (K5)."""
    type: str
    persona_name: str
    image_url: str
    mbti: str | None
    zodiac: str | None
    personal_line: str


class SharedCardOut(CardOut):
    card_id: str


class PreviewOut(BaseModel):
    exchange_id: str
    name: str
    occasion_label: str
    gift_day: date
    style: Style
    budget: BudgetOut
    organizer_first_name: str
    member_first_names: list[str]
    member_count: int
    max_members: int
    status: Literal["open", "drawn", "full"]


class MemberSummary(BaseModel):
    ref: str                                 # member_ref(): opaque, per exchange, never the uid
    first_name: str
    is_me: bool
    is_organizer: bool
    voted: bool
    quiz_done: bool
    in_draw: bool


class MyState(BaseModel):
    participates: bool
    vote: dict[str, bool] | None
    quiz_done: bool
    card: SharedCardOut | None
    personal_date: date | None
    in_draw: bool
    ticket: TicketView | None
    amount: int | None
    due_date: date | None


class ExchangeOut(PreviewOut):
    is_organizer: bool
    members: list[MemberSummary]
    voted_count: int
    quiz_done_count: int
    ladder: LadderName | None
    tiers: list[TierView] | None
    tickets_left: int | None
    draw_amount: int | None
    me: MyState


class VoteIn(BaseModel):
    chill: bool = False
    spicy: bool = False
    wild: bool = False


class PersonalDateIn(BaseModel):
    personal_date: date | None


class PileTicket(BaseModel):
    index: int
    taken: bool


class PileOut(BaseModel):
    tickets: list[PileTicket]
    mine: TicketView | None


class TicketOut(TicketView):
    pass


class QuizQuestion(BaseModel):
    step: int
    total: int
    kind: Literal["single", "multi", "text", "date", "mbti_zodiac"]
    text: str
    choices: list[str] = Field(default_factory=list)
    allow_free_text: bool = False
    optional: bool = True


class QuizAnswerIn(BaseModel):
    step: int
    answer: str | list[str] | None = None   # None = skip (Q5)


class QuizOut(BaseModel):
    question: QuizQuestion | None            # None when the quiz is done
    card: SharedCardOut | None               # set when the quiz is done


class PersonaFace(BaseModel):
    """The recipient's type only: no personal line, MBTI or zodiac, so a card they shared
    in the group chat isn't an exact match (team decision)."""
    type: str
    persona_name: str
    image_url: str


class RecipientOut(BaseModel):
    """The giver's view of their mystery recipient (H1, H2)."""
    persona: PersonaFace
    summary: str
    hints: list[str]
    avoid: list[str]                         # allergies and dislikes, shown to the giver
    amount: int
    due_date: date
    style: Style
    name: str | None                         # None until the name reveal (H4)
    name_reveal_at: datetime


class RoundIn(BaseModel):
    feedback: str | None = Field(default=None, max_length=200)


class RoundOut(BaseModel):
    number: int
    products: list[Product]
    changed: str | None
    rounds_left: int


class StepEvent(BaseModel):
    type: Literal["step"] = "step"
    text: str


class DoneEvent(BaseModel):
    type: Literal["done"] = "done"
    round: RoundOut


class ErrorEvent(BaseModel):
    type: Literal["error"] = "error"
    code: str
    message: str


class QuestionIn(BaseModel):
    question: str = Field(min_length=1, max_length=200)


class QuestionOut(BaseModel):
    answer: str
    remaining: int


class FavoriteIn(BaseModel):
    p_key: str
    saved: bool


class RevealOut(BaseModel):
    giver_first_name: str
    tier: TierName | None
    amount: int
    card: CardOut


class MyExchangeOut(BaseModel):
    exchange_id: str
    name: str
    occasion_label: str
    gift_day: date
    status: Literal["open", "drawn"]
    role: Literal["organizer", "member"]


class UpdateExchangeIn(BaseModel):
    """Organizer edits: name and gift day before the draw; after it, only a later gift day."""
    name: str | None = Field(default=None, min_length=1, max_length=60)
    gift_day: date | None = None


class RevealStatusOut(BaseModel):
    """The recipient's gift-day reveal: they tap to open it on or after their due date (V1)."""
    available_from: date
    revealed: bool
    reveal: RevealOut | None


class MyCardOut(BaseModel):
    """A card from another exchange that a new member can reuse instead of the quiz."""
    exchange_name: str
    from_exchange_id: str
    card: SharedCardOut


class ReuseCardIn(BaseModel):
    from_exchange_id: str
```

- [ ] **Step 5: Create `src/catalog.py`**

A creates this file; B owns its content from now on (persona wording, occasions).

```python
"""The 16 Gift Personality types (PRD section 8) and the occasions (C2, C2a).

Shared by Lofi, the API (GET /api/meta) and the page. Keys never change once shipped:
they are stored in Firestore and used as image file names.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta


@dataclass(frozen=True)
class Persona:
    key: str
    name: str
    vibe: str
    gift_category: str
    domains: tuple[str, ...]   # AISUM `domain` values Lofi leans on
    broad: bool                # fits almost anyone; used when answers point nowhere specific

    @property
    def image_url(self) -> str:
        return f"/static/img/personas/{self.key}.webp"


PERSONAS: tuple[Persona, ...] = (
    Persona("golden_retriever", "Golden Retriever Energy", "Sunny, social, down for anything",
            "Crowd-pleasers: games, cozy goods, treats", ("toys", "home_living", "kitchen"), True),
    Persona("black_cat", "Black Cat Energy", "Low-key, selective, secretly sweet",
            "Moody-cozy: candles, decor, headphones", ("home_living", "electronics"), True),
    Persona("certified_chill", "Certified Chill", "Unbothered, comfort first",
            "Comfy upgrades: hoodies, slippers, blankets", ("fashion", "home_living"), True),
    Persona("treat_yo_self", "Treat Yo' Self", "Lives for little luxuries",
            "Small indulgences: minis, candles, cute accessories",
            ("beauty", "home_living", "jewelry_bags"), True),
    Persona("main_character", "Main Character", "Made for the moment",
            "Statement pieces: fashion and accessories", ("fashion", "jewelry_bags"), True),
    Persona("snack_goblin", "Snack Goblin", "Always has snacks",
            "Snacks and treat gadgets", ("kitchen",), False),
    Persona("let_them_cook", "Let Them Cook", "Cooking, in every sense",
            "Cooking gadgets and cookware", ("kitchen",), False),
    Persona("iced_coffee_era", "Iced Coffee Era", "Runs on caffeine (or matcha)",
            "Coffee, tea and drinkware", ("kitchen",), False),
    Persona("gym_rat", "Gym Rat", "Locked in, never skips leg day",
            "Training gear", ("sports",), False),
    Persona("gorpcore", "Gorpcore", "Dresses for a hike, even to class",
            "Outdoor gear and fleece", ("sports", "fashion", "tools"), False),
    Persona("ball_knowledge", "Ball Knowledge", "Knows every stat and every score",
            "Sports and game-day gear", ("sports", "fashion"), False),
    Persona("final_boss", "Final Boss", "Undefeated in every game",
            "Gaming gear", ("electronics", "toys"), False),
    Persona("gadget_goblin", "Gadget Goblin", "First to try every gadget",
            "Tech gadgets and accessories", ("electronics",), False),
    Persona("academic_weapon", "Academic Weapon", "Library regular, top of the curve",
            "Study gear: desk setup, planners, books", ("office", "electronics"), False),
    Persona("skincare_era", "Skincare Era", "Glowing, ten-step routine",
            "Skincare and beauty", ("beauty",), False),
    Persona("smells_expensive", "Smells Expensive", "Effortlessly put-together",
            "Fragrance, grooming and accessories", ("beauty", "fashion", "jewelry_bags"), False),
)
PERSONA_BY_KEY = {p.key: p for p in PERSONAS}
BROAD_KEYS = tuple(p.key for p in PERSONAS if p.broad)


@dataclass(frozen=True)
class Occasion:
    key: str
    label: str


OCCASIONS: tuple[Occasion, ...] = (
    Occasion("singles_day", "Singles' Day (11/11)"),
    Occasion("friendsgiving", "Friendsgiving / Thanksgiving"),
    Occasion("black_friday", "Black Friday"),
    Occasion("christmas", "Christmas"),
    Occasion("hanukkah", "Hanukkah"),
    Occasion("new_year", "New Year"),
    Occasion("custom", "Custom"),
)
OCCASION_BY_KEY = {o.key: o for o in OCCASIONS}

# The evening Hanukkah begins. Extend the table each year.
_HANUKKAH = {2026: date(2026, 12, 4), 2027: date(2027, 12, 24), 2028: date(2028, 12, 12)}


def _thanksgiving(year: int) -> date:
    """The fourth Thursday of November."""
    first = date(year, 11, 1)
    first_thursday = first + timedelta(days=(3 - first.weekday()) % 7)
    return first_thursday + timedelta(weeks=3)


def _on(key: str, year: int) -> date | None:
    if key == "singles_day":
        return date(year, 11, 11)
    if key == "friendsgiving":
        return _thanksgiving(year)
    if key == "black_friday":
        return _thanksgiving(year) + timedelta(days=1)
    if key == "christmas":
        return date(year, 12, 25)
    if key == "hanukkah":
        return _HANUKKAH.get(year)
    if key == "new_year":
        return date(year, 12, 31)
    return None   # custom: the organizer picks any date


def suggested_gift_day(key: str, today: date) -> date | None:
    """The next date of an occasion, today or later (C2). None for custom."""
    for year in (today.year, today.year + 1):
        day = _on(key, year)
        if day and day >= today:
            return day
    return None


def occasion_label(key: str, custom_name: str | None) -> str:
    if key == "custom":
        return custom_name.strip() if custom_name and custom_name.strip() else "Gift exchange"
    return OCCASION_BY_KEY[key].label
```

- [ ] **Step 6: Create the draw math**

Create `src/domain/__init__.py` as an empty file:

```bash
mkdir -p src/domain src/store && : > src/domain/__init__.py
```

Create `src/domain/draw.py`:

```python
"""Lucky Draw math: which ladder a group gets, the ticket amounts and counts, the shuffled
pile, and who gives to whom.

Pure functions. Randomness always comes from a passed-in random generator, so tests can pin
every outcome; production passes random.SystemRandom().
"""
from __future__ import annotations

import math
import random
from dataclasses import dataclass

MIN_PARTICIPANTS = 3
MAX_PARTICIPANTS = 16

# Mildest first. A ladder's top is the floor times its multiplier, rounded (C3).
LADDERS = ("chill", "spicy", "wild")
LADDER_MULTIPLIERS = {"chill": 2.5, "spicy": 5.0, "wild": 15.0}

# Tier names by how many tiers a pile has, most expensive first (T4).
TIER_NAMES = {
    1: ("puppy",),
    2: ("golden", "puppy"),
    3: ("golden", "silver", "puppy"),
    4: ("golden", "silver", "bronze", "puppy"),
}


@dataclass(frozen=True)
class Tier:
    name: str
    amount: int
    count: int


@dataclass(frozen=True)
class Ticket:
    index: int
    tier: str
    amount: int


def round_amount(x: float) -> int:
    """An amount people would pick: $5 steps under $50, $10 under $200, $50 from there up."""
    step = 5 if x < 50 else 10 if x < 200 else 50
    return max(step, math.floor(x / step + 0.5) * step)


def ladder_tops(floor: int) -> dict[str, int]:
    """The default top of each ladder for a floor, e.g. $20 -> chill $50, spicy $100, wild $300."""
    return {name: round_amount(floor * LADDER_MULTIPLIERS[name]) for name in LADDERS}


def choose_ladder(votes: list[frozenset[str]]) -> str:
    """The wildest ladder every participant ticked, or "classic" if none was (D3).

    `votes` has one entry per participant in the draw; someone who ticked nothing has an
    empty set.
    """
    if not votes:
        return "classic"
    for name in reversed(LADDERS):
        if all(name in v for v in votes):
            return name
    return "classic"


def _half_up(x: float) -> int:
    return math.floor(x + 0.5)


def tier_counts(n: int) -> list[int]:
    """Tickets per tier, most expensive first, shaped like a pyramid (T1)."""
    if not MIN_PARTICIPANTS <= n <= MAX_PARTICIPANTS:
        raise ValueError(f"a draw needs {MIN_PARTICIPANTS}-{MAX_PARTICIPANTS} people, got {n}")
    if n <= 4:
        return [1, n - 1]
    if n <= 7:
        return [1, 2, n - 3]
    top = max(1, _half_up(0.1 * n))
    second = _half_up(0.2 * n)
    third = _half_up(0.3 * n)
    return [top, second, third, n - top - second - third]


def ladder_amounts(floor: int, top: int, tiers: int) -> list[int]:
    """Ticket amounts, most expensive first. Each tier is about the same multiple of the one
    below, rounded (T2). The bottom is exactly the floor and the top exactly the ladder top.
    """
    if top <= floor or tiers < 2:
        return [floor]
    ratio = (top / floor) ** (1 / (tiers - 1))
    middle = [round_amount(floor * ratio**i) for i in range(1, tiers - 1)]
    return [top, *reversed(middle), floor]


def build_tiers(n: int, floor: int, top: int) -> list[Tier]:
    """The tiers for a draw of n people. If rounding makes two tiers the same amount, they
    merge (counts add up), and the tier names follow the final number of tiers."""
    counts = tier_counts(n)
    amounts = ladder_amounts(floor, top, len(counts))
    if len(amounts) == 1:
        counts = [n]
    merged: dict[int, int] = {}
    for amount, count in zip(amounts, counts):
        merged[amount] = merged.get(amount, 0) + count
    ordered = sorted(merged.items(), reverse=True)
    names = TIER_NAMES[len(ordered)]
    return [Tier(name, amount, count) for name, (amount, count) in zip(names, ordered)]


def build_pile(tiers: list[Tier], rng: random.Random) -> list[Ticket]:
    """The face-down pile: one ticket per participant, shuffled once (T3)."""
    flat = [(t.name, t.amount) for t in tiers for _ in range(t.count)]
    rng.shuffle(flat)
    return [Ticket(index=i, tier=name, amount=amount) for i, (name, amount) in enumerate(flat)]


def assign_loop(uids: list[str], rng: random.Random) -> dict[str, str]:
    """Giver -> recipient as one single loop: nobody gets themselves and, with 3 or more
    people, no two people get each other (D4)."""
    if len(uids) < MIN_PARTICIPANTS:
        raise ValueError(f"a draw needs at least {MIN_PARTICIPANTS} people")
    if len(set(uids)) != len(uids):
        raise ValueError("duplicate participant")
    order = list(uids)
    rng.shuffle(order)
    return {order[i]: order[(i + 1) % len(order)] for i in range(len(order))}
```

- [ ] **Step 7: Create the store interface, `src/store/base.py`**

```python
"""The one interface every part of Corgift uses to read and write data.

Two implementations: FirestoreStore (live) and MemoryStore (tests, local runs). Every method
that checks something and then writes does both atomically, so two phones acting at the
same moment can't both win (joins vs the draw, two picks of one ticket).
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Callable, Protocol

from ..models import (CardDoc, ExchangeDoc, MemberDoc, MembershipDoc, OutboxDoc, TicketDoc)


@dataclass
class DrawResult:
    """What a draw writes, all at once."""
    exchange: ExchangeDoc
    members: list[MemberDoc]                      # every member, updated
    tickets: list[TicketDoc] = field(default_factory=list)


MemberChange = Callable[[ExchangeDoc, MemberDoc], MemberDoc]
ExchangeChange = Callable[[ExchangeDoc], ExchangeDoc]
DrawPlan = Callable[[ExchangeDoc, list[MemberDoc]], DrawResult]


class Store(Protocol):
    # Exchanges and members
    def create_exchange(self, exchange: ExchangeDoc, organizer: MemberDoc) -> None:
        """Save a new exchange, its organizer's member document and their membership."""

    def get_exchange(self, exchange_id: str) -> ExchangeDoc | None: ...

    def list_members(self, exchange_id: str) -> list[MemberDoc]: ...

    def get_member(self, exchange_id: str, uid: str) -> MemberDoc | None: ...

    def join(self, exchange_id: str, member: MemberDoc, max_members: int) -> tuple[ExchangeDoc, MemberDoc]:
        """Add a member, atomically. Returns the existing member if already joined.
        Raises NotFound, Removed, ExchangeDrawn or ExchangeFull."""

    def update_member(self, exchange_id: str, uid: str, change: MemberChange) -> MemberDoc:
        """Read-modify-write one member atomically. `change` gets the current exchange and
        member, returns the new member, and may raise a CorgiftError to cancel.
        Raises NotFound or NotMember."""

    def remove_member(self, exchange_id: str, uid: str) -> ExchangeDoc:
        """Remove a member before the draw, atomically, and stop them rejoining.
        Raises NotFound, NotMember or ExchangeDrawn."""

    def update_exchange(self, exchange_id: str, change: ExchangeChange) -> ExchangeDoc:
        """Read-modify-write the exchange atomically (organizer edits). `change` may raise."""

    def draw(self, exchange_id: str, plan: DrawPlan) -> DrawResult:
        """Run `plan` on the current exchange and members and save what it returns, atomically.
        `plan` raises ExchangeDrawn when the draw already happened."""

    # Tickets
    def list_tickets(self, exchange_id: str) -> list[TicketDoc]: ...

    def pick_ticket(self, exchange_id: str, uid: str, index: int, now: datetime) -> TicketDoc:
        """Give ticket `index` to `uid`, atomically. Raises NotFound, NotMember, NotDrawn,
        NotLucky, TicketTaken or AlreadyHasTicket."""

    # Cards and memberships
    def save_card(self, card: CardDoc) -> None: ...

    def get_card(self, card_id: str) -> CardDoc | None: ...

    def list_memberships(self, uid: str) -> list[MembershipDoc]: ...

    # Background work (P1) and switches
    def list_drawn_exchanges(self) -> list[ExchangeDoc]: ...

    def claim_outbox(self, doc: OutboxDoc) -> bool:
        """Record an email as sent. False if this key was already claimed (never send twice)."""

    def get_runtime(self) -> dict:
        """The `config/runtime` switches, e.g. {"budget_low": False}."""

    def set_runtime(self, patch: dict) -> None: ...

    # Spending limits
    def bump_user_counter(self, uid: str, key: str, limit: int) -> int:
        """Add 1 to a per-person counter such as "llm:2026-11-08", atomically. Raises
        LimitReached instead of going past `limit`. Returns the new count."""
```

- [ ] **Step 8: Create `src/store/memory.py`**

```python
"""In-memory Store for tests and local runs (STORE=memory). Same behavior as Firestore:
every check-then-write runs under one lock, and callers always get copies, never the
stored objects themselves."""
from __future__ import annotations

import threading
from datetime import datetime

from ..errors import (AlreadyHasTicket, ExchangeDrawn, ExchangeFull, LimitReached, NotDrawn,
                      NotFound, NotLucky, NotMember, Removed, TicketTaken)
from ..models import (CardDoc, ExchangeDoc, MemberDoc, MembershipDoc, OutboxDoc, TicketDoc,
                      TicketView)
from .base import DrawPlan, DrawResult, ExchangeChange, MemberChange


class MemoryStore:
    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._exchanges: dict[str, ExchangeDoc] = {}
        self._members: dict[str, dict[str, MemberDoc]] = {}
        self._tickets: dict[str, dict[int, TicketDoc]] = {}
        self._cards: dict[str, CardDoc] = {}
        self._memberships: dict[str, dict[str, MembershipDoc]] = {}
        self._outbox: dict[str, OutboxDoc] = {}
        self.runtime: dict = {"budget_low": False}
        self._counters: dict[str, dict[str, int]] = {}

    # helpers
    def _exchange(self, exchange_id: str) -> ExchangeDoc:
        ex = self._exchanges.get(exchange_id)
        if ex is None:
            raise NotFound("We couldn't find that exchange. Check the link?")
        return ex

    def _add_membership(self, uid: str, m: MembershipDoc) -> None:
        self._memberships.setdefault(uid, {})[m.exchange_id] = m.model_copy(deep=True)

    # exchanges and members
    def create_exchange(self, exchange: ExchangeDoc, organizer: MemberDoc) -> None:
        with self._lock:
            self._exchanges[exchange.id] = exchange.model_copy(deep=True)
            self._members[exchange.id] = {organizer.uid: organizer.model_copy(deep=True)}
            self._add_membership(organizer.uid, MembershipDoc(
                exchange_id=exchange.id, name=exchange.name, role="organizer",
                joined_at=organizer.joined_at))

    def get_exchange(self, exchange_id: str) -> ExchangeDoc | None:
        with self._lock:
            ex = self._exchanges.get(exchange_id)
            return ex.model_copy(deep=True) if ex else None

    def list_members(self, exchange_id: str) -> list[MemberDoc]:
        with self._lock:
            members = self._members.get(exchange_id, {}).values()
            return sorted((m.model_copy(deep=True) for m in members), key=lambda m: m.joined_at)

    def get_member(self, exchange_id: str, uid: str) -> MemberDoc | None:
        with self._lock:
            m = self._members.get(exchange_id, {}).get(uid)
            return m.model_copy(deep=True) if m else None

    def join(self, exchange_id: str, member: MemberDoc, max_members: int) -> tuple[ExchangeDoc, MemberDoc]:
        with self._lock:
            ex = self._exchange(exchange_id)
            existing = self._members[exchange_id].get(member.uid)
            if existing:
                return ex.model_copy(deep=True), existing.model_copy(deep=True)
            if member.uid in ex.removed_uids:
                raise Removed("The organizer removed you from this exchange.")
            if ex.status == "drawn":
                raise ExchangeDrawn("The draw already happened, so this exchange is closed.")
            if member.participates and ex.member_count >= max_members:
                raise ExchangeFull(f"This exchange is full ({max_members} people).")
            self._members[exchange_id][member.uid] = member.model_copy(deep=True)
            if member.participates:
                ex.member_count += 1
            self._add_membership(member.uid, MembershipDoc(
                exchange_id=exchange_id, name=ex.name, role="member", joined_at=member.joined_at))
            return ex.model_copy(deep=True), member.model_copy(deep=True)

    def update_member(self, exchange_id: str, uid: str, change: MemberChange) -> MemberDoc:
        with self._lock:
            ex = self._exchange(exchange_id)
            current = self._members[exchange_id].get(uid)
            if current is None:
                raise NotMember("Join this exchange first.")
            updated = change(ex.model_copy(deep=True), current.model_copy(deep=True))
            self._members[exchange_id][uid] = updated.model_copy(deep=True)
            return updated.model_copy(deep=True)

    def remove_member(self, exchange_id: str, uid: str) -> ExchangeDoc:
        with self._lock:
            ex = self._exchange(exchange_id)
            if ex.status == "drawn":
                raise ExchangeDrawn("After the draw, nobody can be removed.")
            member = self._members[exchange_id].pop(uid, None)
            if member is None:
                raise NotMember("That person isn't in this exchange.")
            if member.participates:
                ex.member_count -= 1
            ex.removed_uids.append(uid)
            self._memberships.get(uid, {}).pop(exchange_id, None)
            return ex.model_copy(deep=True)

    def update_exchange(self, exchange_id: str, change: ExchangeChange) -> ExchangeDoc:
        with self._lock:
            ex = self._exchange(exchange_id)
            updated = change(ex.model_copy(deep=True))
            self._exchanges[exchange_id] = updated.model_copy(deep=True)
            return updated.model_copy(deep=True)

    def draw(self, exchange_id: str, plan: DrawPlan) -> DrawResult:
        with self._lock:
            ex = self._exchange(exchange_id)
            members = [m.model_copy(deep=True) for m in self._members[exchange_id].values()]
            result = plan(ex.model_copy(deep=True), members)
            self._exchanges[exchange_id] = result.exchange.model_copy(deep=True)
            for m in result.members:
                self._members[exchange_id][m.uid] = m.model_copy(deep=True)
            self._tickets[exchange_id] = {t.index: t.model_copy(deep=True) for t in result.tickets}
            return result

    # tickets
    def list_tickets(self, exchange_id: str) -> list[TicketDoc]:
        with self._lock:
            tickets = self._tickets.get(exchange_id, {}).values()
            return sorted((t.model_copy(deep=True) for t in tickets), key=lambda t: t.index)

    def pick_ticket(self, exchange_id: str, uid: str, index: int, now: datetime) -> TicketDoc:
        with self._lock:
            ex = self._exchange(exchange_id)
            if ex.status != "drawn":
                raise NotDrawn("The organizer hasn't drawn yet.")
            if ex.ladder == "classic" or not ex.tiers:
                raise NotLucky("This exchange has no tickets.")
            member = self._members[exchange_id].get(uid)
            if member is None or not member.in_draw:
                raise NotMember("You're not in this draw.")
            if member.ticket is not None:
                raise AlreadyHasTicket("You already have your ticket.")
            ticket = self._tickets[exchange_id].get(index)
            if ticket is None:
                raise NotFound("That ticket doesn't exist.")
            if ticket.holder_uid is not None:
                raise TicketTaken("Someone just took that ticket. Pick another one!")
            ticket.holder_uid, ticket.picked_at = uid, now
            self._members[exchange_id][uid] = member.model_copy(update={
                "ticket": TicketView(tier=ticket.tier, amount=ticket.amount),
                "amount": ticket.amount,
            })
            return ticket.model_copy(deep=True)

    # cards and memberships
    def save_card(self, card: CardDoc) -> None:
        with self._lock:
            self._cards[card.card_id] = card.model_copy(deep=True)

    def get_card(self, card_id: str) -> CardDoc | None:
        with self._lock:
            c = self._cards.get(card_id)
            return c.model_copy(deep=True) if c else None

    def list_memberships(self, uid: str) -> list[MembershipDoc]:
        with self._lock:
            items = self._memberships.get(uid, {}).values()
            return sorted((m.model_copy(deep=True) for m in items), key=lambda m: m.joined_at,
                          reverse=True)

    # background work and switches
    def list_drawn_exchanges(self) -> list[ExchangeDoc]:
        with self._lock:
            return [e.model_copy(deep=True) for e in self._exchanges.values() if e.status == "drawn"]

    def claim_outbox(self, doc: OutboxDoc) -> bool:
        with self._lock:
            if doc.key in self._outbox:
                return False
            self._outbox[doc.key] = doc.model_copy(deep=True)
            return True

    def get_runtime(self) -> dict:
        with self._lock:
            return dict(self.runtime)

    def set_runtime(self, patch: dict) -> None:
        with self._lock:
            self.runtime.update(patch)

    def bump_user_counter(self, uid: str, key: str, limit: int) -> int:
        with self._lock:
            counters = self._counters.setdefault(uid, {})
            if counters.get(key, 0) >= limit:
                raise LimitReached("You've hit today's limit. Try again tomorrow!")
            counters[key] = counters.get(key, 0) + 1
            return counters[key]
```

- [ ] **Step 9: Create `src/store/firestore.py`**

Used only on Cloud Run (`STORE=firestore`). Tests never import it.

```python
"""Firestore Store (STORE=firestore). Same behavior as MemoryStore: every check-then-write
runs in one Firestore transaction, so it retries on conflict instead of double-writing.

Layout (plan overview, section 6.1):
  exchanges/{id}, exchanges/{id}/members/{uid}, exchanges/{id}/tickets/{index},
  cards/{card_id}, users/{uid}/memberships/{exchange_id}, outbox/{key}, config/runtime
"""
from __future__ import annotations

from datetime import datetime

from google.api_core.exceptions import AlreadyExists
from google.cloud import firestore
from google.cloud.firestore_v1.base_query import FieldFilter

from ..errors import (AlreadyHasTicket, ExchangeDrawn, ExchangeFull, LimitReached, NotDrawn,
                      NotFound, NotLucky, NotMember, Removed, TicketTaken)
from ..models import (CardDoc, ExchangeDoc, MemberDoc, MembershipDoc, OutboxDoc, TicketDoc,
                      TicketView, UserDoc)
from .base import DrawPlan, DrawResult, ExchangeChange, MemberChange


def _dump(model) -> dict:
    return model.model_dump(mode="json")


class FirestoreStore:
    def __init__(self, client: firestore.Client | None = None) -> None:
        self.db = client or firestore.Client()

    # references
    def _ex(self, exchange_id: str):
        return self.db.collection("exchanges").document(exchange_id)

    def _members(self, exchange_id: str):
        return self._ex(exchange_id).collection("members")

    def _tickets(self, exchange_id: str):
        return self._ex(exchange_id).collection("tickets")

    def _membership(self, uid: str, exchange_id: str):
        return self.db.collection("users").document(uid).collection("memberships").document(exchange_id)

    @staticmethod
    def _exchange_from(snap) -> ExchangeDoc:
        if not snap.exists:
            raise NotFound("We couldn't find that exchange. Check the link?")
        return ExchangeDoc.model_validate(snap.to_dict())

    # exchanges and members
    def create_exchange(self, exchange: ExchangeDoc, organizer: MemberDoc) -> None:
        batch = self.db.batch()
        batch.create(self._ex(exchange.id), _dump(exchange))
        batch.set(self._members(exchange.id).document(organizer.uid), _dump(organizer))
        batch.set(self._membership(organizer.uid, exchange.id), _dump(MembershipDoc(
            exchange_id=exchange.id, name=exchange.name, role="organizer",
            joined_at=organizer.joined_at)))
        batch.commit()

    def get_exchange(self, exchange_id: str) -> ExchangeDoc | None:
        snap = self._ex(exchange_id).get()
        return ExchangeDoc.model_validate(snap.to_dict()) if snap.exists else None

    def list_members(self, exchange_id: str) -> list[MemberDoc]:
        members = [MemberDoc.model_validate(s.to_dict()) for s in self._members(exchange_id).stream()]
        return sorted(members, key=lambda m: m.joined_at)

    def get_member(self, exchange_id: str, uid: str) -> MemberDoc | None:
        snap = self._members(exchange_id).document(uid).get()
        return MemberDoc.model_validate(snap.to_dict()) if snap.exists else None

    def join(self, exchange_id: str, member: MemberDoc, max_members: int) -> tuple[ExchangeDoc, MemberDoc]:
        @firestore.transactional
        def run(tx):
            ex = self._exchange_from(self._ex(exchange_id).get(transaction=tx))
            mine = self._members(exchange_id).document(member.uid).get(transaction=tx)
            if mine.exists:
                return ex, MemberDoc.model_validate(mine.to_dict())
            if member.uid in ex.removed_uids:
                raise Removed("The organizer removed you from this exchange.")
            if ex.status == "drawn":
                raise ExchangeDrawn("The draw already happened, so this exchange is closed.")
            if member.participates and ex.member_count >= max_members:
                raise ExchangeFull(f"This exchange is full ({max_members} people).")
            tx.set(self._members(exchange_id).document(member.uid), _dump(member))
            if member.participates:
                ex.member_count += 1
                tx.update(self._ex(exchange_id), {"member_count": ex.member_count})
            tx.set(self._membership(member.uid, exchange_id), _dump(MembershipDoc(
                exchange_id=exchange_id, name=ex.name, role="member", joined_at=member.joined_at)))
            return ex, member
        return run(self.db.transaction())

    def update_member(self, exchange_id: str, uid: str, change: MemberChange) -> MemberDoc:
        @firestore.transactional
        def run(tx):
            ex = self._exchange_from(self._ex(exchange_id).get(transaction=tx))
            ref = self._members(exchange_id).document(uid)
            snap = ref.get(transaction=tx)
            if not snap.exists:
                raise NotMember("Join this exchange first.")
            updated = change(ex, MemberDoc.model_validate(snap.to_dict()))
            tx.set(ref, _dump(updated))
            return updated
        return run(self.db.transaction())

    def remove_member(self, exchange_id: str, uid: str) -> ExchangeDoc:
        @firestore.transactional
        def run(tx):
            ex = self._exchange_from(self._ex(exchange_id).get(transaction=tx))
            if ex.status == "drawn":
                raise ExchangeDrawn("After the draw, nobody can be removed.")
            ref = self._members(exchange_id).document(uid)
            snap = ref.get(transaction=tx)
            if not snap.exists:
                raise NotMember("That person isn't in this exchange.")
            if MemberDoc.model_validate(snap.to_dict()).participates:
                ex.member_count -= 1
            ex.removed_uids.append(uid)
            tx.delete(ref)
            tx.delete(self._membership(uid, exchange_id))
            tx.set(self._ex(exchange_id), _dump(ex))
            return ex
        return run(self.db.transaction())

    def update_exchange(self, exchange_id: str, change: ExchangeChange) -> ExchangeDoc:
        @firestore.transactional
        def run(tx):
            ex = self._exchange_from(self._ex(exchange_id).get(transaction=tx))
            updated = change(ex)
            tx.set(self._ex(exchange_id), _dump(updated))
            return updated
        return run(self.db.transaction())

    def draw(self, exchange_id: str, plan: DrawPlan) -> DrawResult:
        @firestore.transactional
        def run(tx):
            ex = self._exchange_from(self._ex(exchange_id).get(transaction=tx))
            members = [MemberDoc.model_validate(s.to_dict())
                       for s in self._members(exchange_id).stream(transaction=tx)]
            result = plan(ex, members)
            tx.set(self._ex(exchange_id), _dump(result.exchange))
            for m in result.members:
                tx.set(self._members(exchange_id).document(m.uid), _dump(m))
            for t in result.tickets:
                tx.set(self._tickets(exchange_id).document(str(t.index)), _dump(t))
            return result
        return run(self.db.transaction())

    # tickets
    def list_tickets(self, exchange_id: str) -> list[TicketDoc]:
        tickets = [TicketDoc.model_validate(s.to_dict()) for s in self._tickets(exchange_id).stream()]
        return sorted(tickets, key=lambda t: t.index)

    def pick_ticket(self, exchange_id: str, uid: str, index: int, now: datetime) -> TicketDoc:
        @firestore.transactional
        def run(tx):
            ex = self._exchange_from(self._ex(exchange_id).get(transaction=tx))
            if ex.status != "drawn":
                raise NotDrawn("The organizer hasn't drawn yet.")
            if ex.ladder == "classic" or not ex.tiers:
                raise NotLucky("This exchange has no tickets.")
            m_ref = self._members(exchange_id).document(uid)
            m_snap = m_ref.get(transaction=tx)
            if not m_snap.exists:
                raise NotMember("You're not in this draw.")
            member = MemberDoc.model_validate(m_snap.to_dict())
            if not member.in_draw:
                raise NotMember("You're not in this draw.")
            if member.ticket is not None:
                raise AlreadyHasTicket("You already have your ticket.")
            t_ref = self._tickets(exchange_id).document(str(index))
            t_snap = t_ref.get(transaction=tx)
            if not t_snap.exists:
                raise NotFound("That ticket doesn't exist.")
            ticket = TicketDoc.model_validate(t_snap.to_dict())
            if ticket.holder_uid is not None:
                raise TicketTaken("Someone just took that ticket. Pick another one!")
            ticket = ticket.model_copy(update={"holder_uid": uid, "picked_at": now})
            member = member.model_copy(update={
                "ticket": TicketView(tier=ticket.tier, amount=ticket.amount),
                "amount": ticket.amount})
            tx.set(t_ref, _dump(ticket))
            tx.set(m_ref, _dump(member))
            return ticket
        return run(self.db.transaction())

    # cards and memberships
    def save_card(self, card: CardDoc) -> None:
        self.db.collection("cards").document(card.card_id).set(_dump(card))

    def get_card(self, card_id: str) -> CardDoc | None:
        snap = self.db.collection("cards").document(card_id).get()
        return CardDoc.model_validate(snap.to_dict()) if snap.exists else None

    def list_memberships(self, uid: str) -> list[MembershipDoc]:
        ref = self.db.collection("users").document(uid).collection("memberships")
        items = [MembershipDoc.model_validate(s.to_dict()) for s in ref.stream()]
        return sorted(items, key=lambda m: m.joined_at, reverse=True)

    # background work and switches
    def list_drawn_exchanges(self) -> list[ExchangeDoc]:
        query = self.db.collection("exchanges").where(filter=FieldFilter("status", "==", "drawn"))
        return [ExchangeDoc.model_validate(s.to_dict()) for s in query.stream()]

    def claim_outbox(self, doc: OutboxDoc) -> bool:
        try:
            self.db.collection("outbox").document(doc.key).create(_dump(doc))
            return True
        except AlreadyExists:
            return False

    def get_runtime(self) -> dict:
        snap = self.db.collection("config").document("runtime").get()
        return snap.to_dict() if snap.exists else {"budget_low": False}

    def set_runtime(self, patch: dict) -> None:
        self.db.collection("config").document("runtime").set(patch, merge=True)

    def bump_user_counter(self, uid: str, key: str, limit: int) -> int:
        ref = self.db.collection("users").document(uid)

        @firestore.transactional
        def run(tx):
            snap = ref.get(transaction=tx)
            user = UserDoc.model_validate(snap.to_dict()) if snap.exists else UserDoc(uid=uid)
            if user.counters.get(key, 0) >= limit:
                raise LimitReached("You've hit today's limit. Try again tomorrow!")
            # keep only today's counters so the document stays small
            day = key.split(":", 1)[-1]
            user.counters = {k: v for k, v in user.counters.items() if k.endswith(day)}
            user.counters[key] = user.counters.get(key, 0) + 1
            tx.set(ref, _dump(user))
            return user.counters[key]
        return run(self.db.transaction())
```

- [ ] **Step 10: Create `src/store/__init__.py`, the store factory**

`src/main.py` (Task A2) calls `get_store(STORE)`. The Firestore module is imported only when asked for, so tests and local runs never need Google credentials.

```python
"""Pick the store: MemoryStore for tests and local runs, FirestoreStore on Cloud Run."""
from __future__ import annotations

from .base import Store


def get_store(kind: str) -> Store:
    """`kind` is the STORE setting: "memory" or "firestore"."""
    if kind == "memory":
        from .memory import MemoryStore
        return MemoryStore()
    if kind == "firestore":
        from .firestore import FirestoreStore   # imported only here: it needs credentials
        return FirestoreStore()
    raise ValueError(f"STORE must be 'memory' or 'firestore', not {kind!r}")
```

- [ ] **Step 11: Create the test fakes, `tests/fakes.py`**

Every test signs in with `user_headers(uid, name, email)` and uses `FakeLLM` and `FakeMCP`, never the real services.

```python
"""Stand-ins for the outside world, so tests never sign in for real, never call AISUM and
never spend the LLM budget.

- FakeLLM: returns scripted model replies in order and records every request.
- FakeMCP: answers search_products_by_text from a fixed product list, honoring prices.
- user_headers(): the header that signs a test request in as someone.
"""
from __future__ import annotations

import json
from typing import Any, Callable

TEST_USER_HEADER = "X-Test-User"


def user_headers(uid: str, name: str | None = None, email: str | None = None) -> dict[str, str]:
    """Headers that make a test request come from `uid` (see test_user() below)."""
    name = name or uid.title()
    email = email or f"{uid}@example.com"
    return {TEST_USER_HEADER: f"{uid}|{name}|{email}"}


def reply(content: str | dict | None = None, tool_calls: list[dict] | None = None,
          finish_reason: str | None = None) -> dict:
    """One model reply in the shape llm_client.chat returns (choices[0]).
    A dict `content` is sent as JSON text, the way Lofi asks the model to answer."""
    text = json.dumps(content) if isinstance(content, dict) else content
    message: dict[str, Any] = {"role": "assistant", "content": text}
    if tool_calls:
        message["tool_calls"] = tool_calls
    return {"message": message,
            "finish_reason": finish_reason or ("tool_calls" if tool_calls else "stop")}


class FakeLLM:
    """Scripted replies, in order. Each item is a reply dict or a function of the messages."""

    def __init__(self, replies: list[dict | Callable[[list[dict]], dict]] | None = None):
        self.replies = list(replies or [])
        self.calls: list[dict] = []

    async def chat(self, messages: list[dict], tools: list[dict] | None = None) -> dict:
        self.calls.append({"messages": messages, "tools": tools})
        if not self.replies:
            raise AssertionError("FakeLLM ran out of scripted replies")
        nxt = self.replies.pop(0)
        return nxt(messages) if callable(nxt) else nxt


def product(p_key: str, name: str, price: float | None, domain: str = "home_living") -> dict:
    return {"p_key": p_key, "product_name": name, "brand": None, "product_price": price,
            "img_url": f"https://img.example/{p_key}.jpg",
            "click_url": f"https://shop.example/{p_key}?tag=aff", "score": 0.8,
            "_domain": domain}


class FakeMCP:
    """search_products_by_text over a fixed list: filters by min/max price and domain, like
    AISUM does, and records every call."""

    def __init__(self, products: list[dict], fail_with: Exception | None = None):
        self.products = products
        self.fail_with = fail_with
        self.calls: list[tuple[str, dict]] = []

    async def call(self, name: str, arguments: dict) -> dict:
        self.calls.append((name, arguments))
        if self.fail_with:
            raise self.fail_with
        assert name == "search_products_by_text", f"unexpected tool {name}"
        lo, hi = arguments.get("min_price"), arguments.get("max_price")
        domains = arguments.get("domain")
        domains = [domains] if isinstance(domains, str) else domains
        out = []
        for p in self.products:
            price = p["product_price"]
            if lo is not None and (price is None or price < lo):
                continue
            if hi is not None and (price is None or price > hi):
                continue
            if domains and p["_domain"] not in domains:
                continue
            out.append({k: v for k, v in p.items() if not k.startswith("_")})
        top_k = arguments.get("top_k", 10)
        return {"results": out[:top_k], "applied_filters": {}, "ignored_filters": []}

    call_waiting_once = call
```

- [ ] **Step 12: Create the tests: `tests/test_draw.py`**

```python
import random

import pytest

from src.domain.draw import (
    MAX_PARTICIPANTS, MIN_PARTICIPANTS, Tier, assign_loop, build_pile, build_tiers,
    choose_ladder, ladder_amounts, ladder_tops, round_amount, tier_counts)

SIZES = range(MIN_PARTICIPANTS, MAX_PARTICIPANTS + 1)


@pytest.mark.parametrize("x, expected", [(12.5, 15), (49.3, 50), (44.7, 45), (121.6, 120),
                                         (25, 25), (300, 300), (1, 5), (199, 200), (240, 250)])
def test_round_amount(x, expected):
    assert round_amount(x) == expected


def test_ladder_tops_match_the_prd_example():
    assert ladder_tops(20) == {"chill": 50, "spicy": 100, "wild": 300}
    assert ladder_tops(10) == {"chill": 25, "spicy": 50, "wild": 150}


@pytest.mark.parametrize("votes, expected", [
    ([{"chill", "spicy", "wild"}] * 5, "wild"),
    ([{"chill", "wild"}, {"wild"}], "wild"),            # ticks needn't be "in order"
    ([{"chill", "spicy", "wild"}, {"chill", "spicy"}], "spicy"),
    ([{"chill", "spicy", "wild"}, {"chill"}], "chill"),
    ([{"chill", "spicy", "wild"}, set()], "classic"),  # someone ticked nothing
    ([{"wild"}, {"chill"}], "classic"),                 # no ladder shared by everyone
    ([], "classic"),
])
def test_choose_ladder(votes, expected):
    assert choose_ladder([frozenset(v) for v in votes]) == expected


@pytest.mark.parametrize("n", SIZES)
def test_tier_counts_sum_to_group_size_as_a_pyramid(n):
    counts = tier_counts(n)
    assert sum(counts) == n
    assert counts[0] >= 1
    assert counts == sorted(counts)  # never more expensive tickets than cheaper ones


def test_tier_counts_examples():
    assert tier_counts(3) == [1, 2]
    assert tier_counts(7) == [1, 2, 4]
    assert tier_counts(10) == [1, 2, 3, 4]   # the PRD's 10-person example
    assert tier_counts(16) == [2, 3, 5, 6]


@pytest.mark.parametrize("n", [2, 17])
def test_tier_counts_rejects_out_of_range(n):
    with pytest.raises(ValueError):
        tier_counts(n)


def test_ladder_amounts_match_the_prd_examples():
    assert ladder_amounts(20, 300, 4) == [300, 120, 50, 20]   # Wild, 10 people (T1)
    assert ladder_amounts(20, 100, 3) == [100, 45, 20]        # Spicy, 7 people (journey 6.3)
    assert ladder_amounts(20, 50, 2) == [50, 20]


def test_classic_like_ladder_is_one_amount():
    assert ladder_amounts(20, 20, 4) == [20]


@pytest.mark.parametrize("n", SIZES)
@pytest.mark.parametrize("floor", [5, 7, 13, 20, 35, 100])
@pytest.mark.parametrize("ladder", ["chill", "spicy", "wild"])
def test_build_tiers_always_covers_everyone(n, floor, ladder):
    top = ladder_tops(floor)[ladder]
    tiers = build_tiers(n, floor, top)
    assert sum(t.count for t in tiers) == n
    amounts = [t.amount for t in tiers]
    assert amounts == sorted(set(amounts), reverse=True)     # distinct, most expensive first
    assert tiers[-1].amount == floor and tiers[0].amount == max(top, floor)
    assert tiers[-1].name == "puppy"
    if len(tiers) > 1:
        assert tiers[0].name == "golden"


def test_build_tiers_merges_tiers_that_round_to_the_same_amount():
    tiers = build_tiers(16, 5, 15)    # 4 tiers wanted, but $5 -> $15 can't hold 4 round amounts
    assert sum(t.count for t in tiers) == 16
    assert len({t.amount for t in tiers}) == len(tiers)


@pytest.mark.parametrize("n", SIZES)
def test_build_pile_has_one_ticket_per_person(n):
    tiers = build_tiers(n, 20, 300)
    pile = build_pile(tiers, random.Random(1))
    assert len(pile) == n
    assert [t.index for t in pile] == list(range(n))
    for tier in tiers:
        assert sum(1 for t in pile if t.tier == tier.name and t.amount == tier.amount) == tier.count


def test_build_pile_is_shuffled_and_repeatable():
    tiers = [Tier("golden", 300, 1), Tier("puppy", 20, 9)]
    a = build_pile(tiers, random.Random(42))
    b = build_pile(tiers, random.Random(42))
    assert a == b
    assert {t.amount for t in a} == {300, 20}


@pytest.mark.parametrize("n", SIZES)
def test_assign_loop_is_one_cycle_without_pairs(n):
    uids = [f"u{i}" for i in range(n)]
    loop = assign_loop(uids, random.Random(n))
    assert sorted(loop) == sorted(uids) and sorted(loop.values()) == sorted(uids)
    assert all(giver != recipient for giver, recipient in loop.items())
    assert all(loop[loop[u]] != u for u in uids)          # nobody gets each other
    seen, u = set(), uids[0]
    while u not in seen:                                   # one single loop
        seen.add(u)
        u = loop[u]
    assert len(seen) == n


def test_assign_loop_rejects_bad_input():
    with pytest.raises(ValueError):
        assign_loop(["a", "b"], random.Random(0))
    with pytest.raises(ValueError):
        assign_loop(["a", "a", "b"], random.Random(0))
```

- [ ] **Step 13: Create `tests/test_store_memory.py`**

```python
import threading
from datetime import date, datetime, timezone

import pytest

from src.errors import (AlreadyHasTicket, ExchangeDrawn, ExchangeFull, NotDrawn, NotMember,
                        TicketTaken)
from src.models import ExchangeDoc, MemberDoc, TicketDoc, TierView
from src.store.base import DrawResult
from src.store.memory import MemoryStore

NOW = datetime(2026, 11, 7, 20, 0, tzinfo=timezone.utc)


def exchange(**kw) -> ExchangeDoc:
    base = dict(id="ex1", name="4th Floor", occasion="christmas", gift_day=date(2026, 12, 12),
                timezone="America/New_York", style="in_person", budget_mode="lucky", floor=20,
                tops={"chill": 50, "spicy": 100, "wild": 300}, organizer_uid="org",
                organizer_first_name="Lily", member_count=1, created_at=NOW)
    base.update(kw)
    return ExchangeDoc(**base)


def member(uid: str, **kw) -> MemberDoc:
    return MemberDoc(uid=uid, first_name=uid.title(), email=f"{uid}@x.com", joined_at=NOW, **kw)


@pytest.fixture
def store():
    s = MemoryStore()
    s.create_exchange(exchange(), member("org"))
    return s


def test_join_is_idempotent_and_counts_participants(store):
    store.join("ex1", member("amy"), 16)
    ex, again = store.join("ex1", member("amy"), 16)
    assert ex.member_count == 2 and again.uid == "amy"
    assert [m.uid for m in store.list_members("ex1")] == ["org", "amy"]
    assert [m.exchange_id for m in store.list_memberships("amy")] == ["ex1"]


def test_join_refuses_when_full(store):
    for i in range(15):
        store.join("ex1", member(f"u{i}"), 16)
    with pytest.raises(ExchangeFull):
        store.join("ex1", member("late"), 16)


def test_join_refuses_after_the_draw(store):
    store.draw("ex1", lambda ex, ms: DrawResult(ex.model_copy(update={"status": "drawn"}), ms))
    with pytest.raises(ExchangeDrawn):
        store.join("ex1", member("late"), 16)


def test_update_member_requires_membership_and_can_cancel(store):
    with pytest.raises(NotMember):
        store.update_member("ex1", "stranger", lambda ex, m: m)

    def refuse(ex, m):
        raise ExchangeDrawn("closed")
    with pytest.raises(ExchangeDrawn):
        store.update_member("ex1", "org", refuse)
    assert store.get_member("ex1", "org").personal_date is None


def test_callers_get_copies_not_the_stored_objects(store):
    m = store.get_member("ex1", "org")
    m.first_name = "Changed"
    assert store.get_member("ex1", "org").first_name == "Org"


def drawn_store(n_tickets: int = 2) -> MemoryStore:
    s = MemoryStore()
    s.create_exchange(exchange(), member("org"))
    s.join("ex1", member("amy"), 16)
    tickets = [TicketDoc(index=i, tier="puppy", amount=20) for i in range(n_tickets)]

    def plan(ex, ms):
        ex = ex.model_copy(update={"status": "drawn", "ladder": "chill",
                                   "tiers": [TierView(name="puppy", amount=20, count=n_tickets)]})
        ms = [m.model_copy(update={"in_draw": True}) for m in ms]
        return DrawResult(ex, ms, tickets)
    s.draw("ex1", plan)
    return s


def test_pick_ticket_rules():
    s = drawn_store()
    t = s.pick_ticket("ex1", "amy", 0, NOW)
    assert t.holder_uid == "amy"
    assert s.get_member("ex1", "amy").amount == 20
    with pytest.raises(AlreadyHasTicket):
        s.pick_ticket("ex1", "amy", 1, NOW)
    with pytest.raises(TicketTaken):
        s.pick_ticket("ex1", "org", 0, NOW)
    with pytest.raises(NotMember):
        s.pick_ticket("ex1", "stranger", 1, NOW)


def test_pick_before_draw_is_refused(store):
    store.join("ex1", member("amy"), 16)
    with pytest.raises(NotDrawn):
        store.pick_ticket("ex1", "amy", 0, NOW)


def test_two_people_picking_the_same_ticket_at_once():
    s = drawn_store()
    outcomes = []

    def pick(uid):
        try:
            s.pick_ticket("ex1", uid, 0, NOW)
            outcomes.append("won")
        except TicketTaken:
            outcomes.append("taken")
    threads = [threading.Thread(target=pick, args=(u,)) for u in ("org", "amy")]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert sorted(outcomes) == ["taken", "won"]


def test_remove_member_before_the_draw_blocks_rejoining(store):
    from src.errors import Removed
    store.join("ex1", member("amy"), 16)
    ex = store.remove_member("ex1", "amy")
    assert ex.member_count == 1 and ex.removed_uids == ["amy"]
    assert store.get_member("ex1", "amy") is None
    assert store.list_memberships("amy") == []
    with pytest.raises(Removed):
        store.join("ex1", member("amy"), 16)


def test_remove_member_after_the_draw_is_refused():
    s = drawn_store()
    with pytest.raises(ExchangeDrawn):
        s.remove_member("ex1", "amy")


def test_update_exchange_is_atomic_and_can_cancel(store):
    ex = store.update_exchange("ex1", lambda e: e.model_copy(update={"name": "New name"}))
    assert ex.name == "New name" and store.get_exchange("ex1").name == "New name"

    def refuse(e):
        raise ExchangeDrawn("closed")
    with pytest.raises(ExchangeDrawn):
        store.update_exchange("ex1", refuse)
    assert store.get_exchange("ex1").name == "New name"


def test_user_counter_stops_at_the_limit():
    from src.errors import LimitReached
    s = MemoryStore()
    assert [s.bump_user_counter("amy", "llm:2026-11-08", 3) for _ in range(3)] == [1, 2, 3]
    with pytest.raises(LimitReached):
        s.bump_user_counter("amy", "llm:2026-11-08", 3)
    assert s.bump_user_counter("amy", "llm:2026-11-09", 3) == 1      # a new day starts over
    assert s.bump_user_counter("bob", "llm:2026-11-08", 3) == 1      # per person
```

- [ ] **Step 14: Create `tests/test_store_factory.py`**

```python
import pytest

from src.store import get_store
from src.store.memory import MemoryStore


def test_memory_store_is_the_local_default():
    assert isinstance(get_store("memory"), MemoryStore)


def test_unknown_store_is_refused():
    with pytest.raises(ValueError):
        get_store("postgres")
```

- [ ] **Step 15: Run the tests**

```bash
.venv/bin/python -m pytest tests/test_draw.py tests/test_store_memory.py tests/test_store_factory.py -q
```

Expected: `333 passed` (331 tested contract checks plus the 2 factory tests). Then run everything:

```bash
scripts/check.sh
```

Expected: `339 passed` (the 6 starter smoke tests still pass; `src/main.py` is unchanged until A2) and `All checks passed.`

- [ ] **Step 16: Update the code map and commit**

In `AGENTS.md`, add these rows to the code map table (put your name in the owner column):

```markdown
| `src/errors.py`, `src/models.py`, `src/schemas.py` | Error codes, stored documents, API shapes (shared contracts) | A |
| `src/catalog.py` | The 16 personas and the occasions | B (content) |
| `src/domain/draw.py` | Ladder choice, tiers, ticket pile, gift loop | A |
| `src/store/` | `Store` interface; `MemoryStore` (tests, local) and `FirestoreStore` (Cloud Run) | A |
| `tests/fakes.py` | Test sign-in header, fake LLM, fake MCP | A |
```

```bash
git add requirements.txt AGENTS.md src/errors.py src/models.py src/schemas.py src/catalog.py \
  src/domain/__init__.py src/domain/draw.py src/store/ tests/fakes.py tests/test_draw.py \
  tests/test_store_memory.py tests/test_store_factory.py
git commit -m "Add the shared contracts: errors, stored documents, API shapes, draw math and the store"
git push -u origin HEAD
```

Ask a human to merge it right away: everyone needs it at S0.

---

### Task A2: App wiring, sign-in user, one error shape and test fixtures (P0, ~60 min)

After this task, `create_app()` builds the app with a store, the model and search clients, a clock and a random generator; tests swap in fakes. The starter's demo routes are gone, because they let any Google account spend our budget.

**Files:**
- Modify: `src/main.py` (rewritten), `src/auth.py` (rewritten), `src/config.py` (5 lines added), `src/errors.py` (1 class added), `src/mcp_client.py` (handshake lock; B reviews)
- Create: `src/routes/__init__.py` (empty), `src/routes/common.py`, stubs `src/routes/exchanges.py`, `src/routes/tickets.py`, `src/routes/me.py`, `src/routes/agent.py` (B), `src/routes/cards.py` (D)
- Delete: `static/app.js`, `static/style.css`
- Modify: `static/index.html` (2 lines removed; C reviews), `scripts/check.sh` (D reviews), `tests/test_smoke.py`, `tests/conftest.py`
- Test: `tests/test_app.py`

- [ ] **Step 1: Write the failing test, `tests/test_app.py`**

```python
"""The app's wiring: state, pages, one error shape, removed demo routes, sign-in, MCP limits."""
import asyncio
import json

import pytest
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient
from google.api_core.exceptions import Aborted
from pydantic import BaseModel

from src import auth
from src.errors import NotFound
from src.main import LimitedMcp, create_app
from src.mcp_client import McpClient
from src.store.memory import MemoryStore
from tests.fakes import user_headers


def test_state_is_wired_from_the_fixtures(app, store, llm, mcp, clock):
    assert app.state.store is store and app.state.llm is llm and app.state.mcp is mcp
    assert app.state.clock() == clock.now
    assert hasattr(app.state.rng, "shuffle")


def test_healthz_reads_the_store(client):
    assert client.get("/healthz").json() == {"ok": True}


def test_pages_serve_the_app_shell(client):
    for path in ("/", "/new", "/x/abc123defg"):
        page = client.get(path)
        assert page.status_code == 200 and "text/html" in page.headers["content-type"]
        assert "Sign in with Google" in page.text
    assert client.get("/x/abc123defg").headers["x-robots-tag"] == "noindex"


def test_starter_demo_routes_are_gone(app):
    paths = {r.path for r in app.routes if isinstance(r, APIRoute)}
    for gone in ("/api/search/text", "/api/search/image", "/api/scene/start",
                 "/api/video/start", "/api/llm/check", "/api/tool-call"):
        assert gone not in paths


def test_corgift_errors_use_one_shape(app):
    @app.get("/api/test-not-found")
    def boom():
        raise NotFound("We couldn't find that.")
    with TestClient(app) as c:
        answer = c.get("/api/test-not-found")
    assert answer.status_code == 404
    assert answer.json() == {"error": {"code": "NOT_FOUND", "message": "We couldn't find that."}}


def test_bad_input_and_missing_sign_in_use_the_same_shape(app):
    class Body(BaseModel):
        amount: int

    @app.post("/api/test-body")
    def body(b: Body):
        return {}
    with TestClient(app) as c:
        bad = c.post("/api/test-body", json={"amount": "lots"}, headers=user_headers("amy"))
        assert bad.status_code == 422
        assert bad.json()["error"]["code"] == "VALIDATION"
        assert "amount" in bad.json()["error"]["message"]
        assert "lots" not in bad.text                  # never echo what was typed
        unknown = c.get("/api/nothing-here")
        assert unknown.json()["error"]["code"] == "NOT_FOUND"


def gave_up() -> ValueError:
    """What Firestore raises once a transaction ran out of retries."""
    try:
        raise ValueError("Failed to commit transaction in 5 attempts.") from Aborted("contention")
    except ValueError as wrapped:
        return wrapped


@pytest.mark.parametrize("error", [Aborted("Too much contention on these documents."),
                                   gave_up()])
def test_a_busy_database_asks_to_try_again(llm, mcp, clock, error):
    class BusyStore(MemoryStore):
        def get_exchange(self, exchange_id):
            raise error
    busy_app = create_app(store=BusyStore(), llm=llm, mcp=mcp, clock=clock)

    @busy_app.get("/api/test-busy")
    def read():
        return busy_app.state.store.get_exchange("abc")
    with TestClient(busy_app) as c:
        answer = c.get("/api/test-busy")
    assert answer.status_code == 503
    assert answer.json() == {"error": {"code": "BUSY",
                                       "message": "Lots of people at once! Try again in a moment."}}


def test_first_name_from_google_profile():
    assert auth.first_name_from("Lily Chen", "lily@nyu.edu") == "Lily"
    assert auth.first_name_from(None, "mia.w@nyu.edu") == "mia.w"
    assert auth.first_name_from("", "") == "Friend"
    assert len(auth.first_name_from("A" * 50, None)) == 20
    assert auth.last_initial_from("Sam van Rivera") == "R"
    assert auth.last_initial_from("Sam") == auth.last_initial_from(None) == ""


def test_only_google_sign_in_is_accepted(monkeypatch):
    class Key:
        key = "k"
    monkeypatch.setattr(auth._KEYS, "get_signing_key_from_jwt", lambda token: Key())
    claims = {"sub": "u1", "email": "lily@nyu.edu", "name": "Lily Chen",
              "firebase": {"sign_in_provider": "google.com"}}
    monkeypatch.setattr(auth.jwt, "decode", lambda *a, **k: dict(claims))
    assert auth.require_user("Bearer t") == auth.User("u1", "lily@nyu.edu", "Lily", "C")
    claims["firebase"] = {"sign_in_provider": "anonymous"}
    try:
        auth.require_user("Bearer t")
        raise AssertionError("an anonymous account got in")
    except auth.HTTPException as refused:
        assert refused.status_code == 401


def test_mcp_calls_wait_for_one_of_four_slots():
    class SlowSearch:
        running = peak = 0

        async def call(self, name, arguments):
            SlowSearch.running += 1
            SlowSearch.peak = max(SlowSearch.peak, SlowSearch.running)
            await asyncio.sleep(0.01)
            SlowSearch.running -= 1
            return {"results": []}

    async def burst():
        limited = LimitedMcp(SlowSearch(), slots=4)
        await asyncio.gather(*(limited.call("search_products_by_text", {"query": "x"})
                               for _ in range(12)))
    asyncio.run(burst())
    assert SlowSearch.peak == 4


class _Answer:
    def __init__(self, status=200, headers=None, body=None):
        self.status_code = status
        self.is_success = 200 <= status < 300
        self.headers = headers or {}
        self.text = json.dumps(body) if body is not None else ""


class _FakeServer:
    """Answers MCP like AISUM: a session works only after its initialized notification."""

    def __init__(self):
        self.handshakes = 0
        self.ready: set[str] = set()

    async def post(self, url, headers, json):
        if json["method"] == "initialize":
            self.handshakes += 1
            await asyncio.sleep(0.01)
            return _Answer(headers={"mcp-session-id": f"s{self.handshakes}"}, body={})
        if json["method"] == "notifications/initialized":
            await asyncio.sleep(0.01)
            self.ready.add(headers["mcp-session-id"])
            return _Answer(status=202)
        assert headers.get("mcp-session-id") in self.ready, "call sent before the handshake ended"
        return _Answer(body={"jsonrpc": "2.0", "id": json["id"], "result": {"tools": []}})


def test_parallel_first_calls_share_one_mcp_handshake():
    async def burst():
        client = McpClient(url="https://mcp.invalid/mcp", api_key="test")
        server = _FakeServer()
        client._client = server
        await asyncio.gather(*(client.list_tools() for _ in range(6)))
        return server.handshakes
    assert asyncio.run(burst()) == 1


def test_production_app_builds_without_fakes():
    real = create_app()
    assert type(real.state.llm).__name__ == "GatewayLLM"
```

- [ ] **Step 2: Run it to see it fail**

```bash
git checkout main && git pull && git checkout -b <your-name>/a2-app-wiring
.venv/bin/python -m pytest tests/test_app.py -q
```

Expected: collection error, `ImportError: cannot import name 'LimitedMcp' from 'src.main'`.

- [ ] **Step 3: Add the settings to `src/config.py`**

Append to the end of `src/config.py`, after one blank line:

```python
# Corgift settings. Only STORE matters for local runs; the rest are for Cloud Run and P1.
STORE = os.environ.get("STORE", "memory")              # "memory" locally, "firestore" on Cloud Run
APP_URL = os.environ.get("APP_URL", "").rstrip("/")    # public address; empty: use the request's
TICK_SECRET = os.environ.get("TICK_SECRET", "")        # P1: header secret for /internal/tick
GMAIL_USER = os.environ.get("GMAIL_USER", "")          # P1: the team Gmail that sends reveals
GMAIL_APP_PASSWORD = os.environ.get("GMAIL_APP_PASSWORD", "")
```

- [ ] **Step 4: Add the `VALIDATION` error to `src/errors.py`**

Append to the end of `src/errors.py` (contract addition 1; tell B, who raises it for a bad quiz answer instead of a private error class):

```python


class Invalid(CorgiftError):
    """Bad input the form should have caught: a past gift day, an amount out of range."""
    status, code = 422, "VALIDATION"
```

- [ ] **Step 5: Rewrite `src/auth.py`**

`require_user` now returns a `User`. It keeps the certifi fix, keeps `authorization` as its first argument (the smoke test calls it directly), and accepts only Google sign-in tokens. `User.last_initial` (contract addition 9) lets Task A4 tell two Sams apart.

```python
"""Who is calling. Every /api/* route except the public ones needs a signed-in user.

The browser sends the Firebase ID token it got at sign-in; this checks Google's signature
on it with Google's public keys. No Firebase Admin credentials are involved, so it
behaves the same on a laptop and on Cloud Run.
"""
import ssl
from dataclasses import dataclass

import certifi
import jwt
from fastapi import Header, HTTPException

from .config import FIREBASE_PROJECT_ID

# Fetched once, then cached and refreshed by PyJWKClient.
# The download uses certifi's list of trusted certificates, the same list httpx uses for
# the MCP and LLM calls. Some Python installs (python.org's on macOS, for one) have no
# list of their own, and then every signed-in request failed with a 401.
_KEYS = jwt.PyJWKClient(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
    ssl_context=ssl.create_default_context(cafile=certifi.where()))


@dataclass(frozen=True)
class User:
    uid: str
    email: str
    first_name: str
    last_initial: str = ""     # "R" for "Sam Rivera"; tells two Sams apart in one exchange


def first_name_from(name: str | None, email: str | None) -> str:
    """The first word of the Google name, else the start of the email, at most 20 characters."""
    words = (name or "").split()
    first = words[0] if words else (email or "").split("@")[0]
    return (first or "Friend")[:20]


def last_initial_from(name: str | None) -> str:
    """The first letter of the last word of a Google name with two or more words, else ""."""
    words = (name or "").split()
    letter = words[-1][0] if len(words) > 1 else ""
    return letter.upper() if letter.isalpha() else ""


def require_user(authorization: str = Header(default="")) -> User:
    """The signed-in Google user, or 401 with the reason."""
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "Sign in first — no Firebase ID token in Authorization")
    token = authorization.removeprefix("Bearer ")
    try:
        claims = jwt.decode(
            token, _KEYS.get_signing_key_from_jwt(token).key, algorithms=["RS256"],
            audience=FIREBASE_PROJECT_ID,
            issuer=f"https://securetoken.google.com/{FIREBASE_PROJECT_ID}")
    except jwt.PyJWTError as e:
        # Wrong audience/issuer means the token is from a different Firebase project
        # than FIREBASE_PROJECT_ID — the usual cause after switching projects.
        raise HTTPException(401, f"Firebase ID token rejected: {e}")
    # Google sign-in is the only way in (PRD A1); other providers would make free accounts.
    if (claims.get("firebase") or {}).get("sign_in_provider") != "google.com":
        raise HTTPException(401, "Please sign in with Google.")
    return User(uid=claims["sub"], email=claims.get("email", ""),
                first_name=first_name_from(claims.get("name"), claims.get("email")),
                last_initial=last_initial_from(claims.get("name")))
```

- [ ] **Step 6: Fix the MCP handshake race in `src/mcp_client.py` (B reviews)**

On draw night many rounds start at once. Today each first call sends its own `initialize`, and a call can use a session before its `initialized` notification went out, which the server rejects. Three edits:

In `McpClient.__init__`, after `self._session_id: str | None = None`, add:

```python
        self._session_lock = asyncio.Lock()   # one handshake at a time (draw-night bursts)
```

Replace the whole `_ensure_session` method with:

```python
    async def _ensure_session(self) -> None:
        if self._session_id:
            return
        async with self._session_lock:
            if self._session_id:        # another call finished the handshake while we waited
                return
            r = await self._client.post(
                self._url,
                headers=self._headers(),
                json={
                    "jsonrpc": "2.0",
                    "id": 0,
                    "method": "initialize",
                    "params": {
                        "protocolVersion": _PROTOCOL_VERSION,
                        "capabilities": {},
                        "clientInfo": {"name": "aisum-hackathon-starter", "version": "1.0"},
                    },
                },
            )
            _check_http(r)
            session_id = r.headers["mcp-session-id"]
            # The server rejects tools/call until this notification has been sent, so the
            # session is shared with other calls only after it went out.
            await self._client.post(
                self._url,
                headers={**self._headers(), "mcp-session-id": session_id},
                json={"jsonrpc": "2.0", "method": "notifications/initialized"},
            )
            self._session_id = session_id
```

Replace the `_rpc` and `_post` methods (everything from `async def _rpc` down to the blank lines before `def _unwrap`) with:

```python
    async def _rpc(self, method: str, params: dict) -> dict:
        r, used = await self._post(method, params)
        if r.status_code == 404 and used:
            # The server forgot our session — it was restarted or redeployed. The MCP
            # spec answers 404 for an unknown session id; the fix is a new handshake.
            # Forget it only if no other call has already replaced it.
            if self._session_id == used:
                self._session_id = None
            r, _ = await self._post(method, params)
        _check_http(r)
        msg = _parse_body(r.text)
        if "error" in msg:
            raise McpError(msg["error"].get("message", "MCP transport error"),
                           code="RPC_ERROR", raw=msg["error"])
        return msg["result"]

    async def _post(self, method: str, params: dict) -> tuple[httpx.Response, str | None]:
        await self._ensure_session()
        used = self._session_id
        self._next_id += 1
        r = await self._client.post(
            self._url,
            headers=self._headers(),
            json={"jsonrpc": "2.0", "id": self._next_id, "method": method,
                  "params": params},
        )
        return r, used
```

- [ ] **Step 7: Create the route helpers and the router stubs**

```bash
mkdir -p src/routes && : > src/routes/__init__.py
```

Create `src/routes/common.py` (contract addition 4):

```python
"""Small helpers every route uses. B's routes may use them too."""
from __future__ import annotations

import random
import secrets
from datetime import datetime

from fastapi import Request

from ..errors import NotFound, NotMember
from ..models import ExchangeDoc, MemberDoc
from ..store.base import Store


def store(request: Request) -> Store:
    return request.app.state.store


def now(request: Request) -> datetime:
    """The server's clock, in UTC. Never trust a time sent by the browser."""
    return request.app.state.clock()


def rng(request: Request) -> random.Random:
    return request.app.state.rng


def load_exchange(st: Store, exchange_id: str) -> ExchangeDoc:
    ex = st.get_exchange(exchange_id)
    if ex is None:
        raise NotFound("We couldn't find that exchange. Check the link?")
    return ex


def load_member(st: Store, exchange_id: str, uid: str) -> MemberDoc:
    """The caller's own member document. Identity comes only from the sign-in token."""
    m = st.get_member(exchange_id, uid)
    if m is None:
        raise NotMember("Join this exchange first.")
    return m


ID_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"   # no look-alike characters


def new_id() -> str:
    """A 10-character id for an exchange or a card: hard to guess, easy to read."""
    return "".join(secrets.choice(ID_ALPHABET) for _ in range(10))
```

Create `src/routes/exchanges.py` (filled in by A4 and A5):

```python
"""Exchange endpoints: create, preview, join, view, vote, personal date, remove, draw.

Filled in by Tasks A4 and A5.
"""
from fastapi import APIRouter

router = APIRouter()
```

Create `src/routes/tickets.py` (filled in by A6 and A7):

```python
"""Draw-night endpoints: the ticket pile, picking a ticket, the mystery recipient.

Filled in by Tasks A6 and A7.
"""
from fastapi import APIRouter

router = APIRouter()
```

Create `src/routes/me.py` (filled in by A8):

```python
"""The signed-in person's own lists. Filled in by Task A8."""
from fastapi import APIRouter

router = APIRouter()
```

Create `src/routes/agent.py`, then hand it to B:

```python
"""Lofi's endpoints: quiz, gift rounds, questions, favorites (workstream B).

main.py already includes `router`; B adds routes here.
"""
from fastapi import APIRouter

router = APIRouter()
```

Create `src/routes/cards.py`, then hand it to D:

```python
"""Public card data and the card share page (workstream D).

main.py already includes `router`; D adds routes here.
"""
from fastapi import APIRouter

router = APIRouter()
```

- [ ] **Step 8: Rewrite `src/main.py`**

This replaces the whole starter file, including its demo routes (`/api/search/*`, `/api/scene/*`, `/api/video/*`, `/api/llm/check`, `/api/tool-call`).

```python
"""Corgift's web app. Run:  .venv/bin/python -m uvicorn src.main:app --reload  → http://localhost:8000

create_app() wires the store, Lofi's model and search clients, the routers and the pages.
Tests call create_app() with fakes; the module-level `app` is the real one.

The browser talks only to this server, never to MCP or the gateway: the keys stay here.
"""
import asyncio
import random
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from google.api_core.exceptions import Aborted
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import llm_client
from .config import (FIREBASE_API_KEY, FIREBASE_APP_ID, FIREBASE_AUTH_DOMAIN,
                     FIREBASE_MESSAGING_SENDER_ID, FIREBASE_PROJECT_ID,
                     FIREBASE_STORAGE_BUCKET, ROOT, STORE)
from .errors import CorgiftError
from .mcp_client import McpClient
from .routes import agent, cards, exchanges, me, tickets
from .store import get_store

STATIC = ROOT / "static"
INDEX = STATIC / "index.html"

# Text searches at once per instance. Cloud Run runs at most 2 instances, and
# AISUM allows our team 8 at once: 2 x 4 = 8.
MCP_SLOTS = 4

_HTTP_CODES = {401: "UNAUTHORIZED", 403: "FORBIDDEN", 404: "NOT_FOUND",
               405: "METHOD_NOT_ALLOWED"}

# Firestore gave up on a transaction because too many people changed the same documents
# at once (draw night). Nothing was saved, so trying again is safe; C's api.js retries once.
BUSY_MESSAGE = "Lots of people at once! Try again in a moment."


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class GatewayLLM:
    """app.state.llm in production: one call to AISUM's gateway. Tests pass FakeLLM."""

    async def chat(self, messages: list[dict], tools: list[dict] | None = None) -> dict:
        return await llm_client.chat(messages, tools)


class LimitedMcp:
    """app.state.mcp in production: McpClient, but at most `slots` calls at once.
    Extra calls wait for a free slot instead of failing."""

    def __init__(self, client, slots: int = MCP_SLOTS):
        self._client = client
        self._slots = asyncio.Semaphore(slots)

    async def call(self, name: str, arguments: dict) -> dict:
        async with self._slots:
            return await self._client.call(name, arguments)

    async def call_waiting_once(self, name: str, arguments: dict) -> dict:
        async with self._slots:
            return await self._client.call_waiting_once(name, arguments)

    async def aclose(self) -> None:
        await self._client.aclose()


def _error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status_code=status)


def _validation_message(exc: RequestValidationError) -> str:
    fields = sorted({str(e["loc"][-1]) for e in exc.errors() if e.get("loc")})
    return f"Please check: {', '.join(fields)}." if fields else "Please check the form."


def create_app(store=None, llm=None, mcp=None, clock=None, rng=None) -> FastAPI:
    """The app. Pass fakes in tests; leave them out in production."""
    own_mcp = mcp is None

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if own_mcp:
            app.state.mcp = LimitedMcp(McpClient())
        yield
        if own_mcp:
            await app.state.mcp.aclose()

    app = FastAPI(title="Corgift", lifespan=lifespan)
    app.state.store = store if store is not None else get_store(STORE)
    app.state.llm = llm if llm is not None else GatewayLLM()
    if mcp is not None:
        app.state.mcp = mcp
    app.state.clock = clock or utc_now
    app.state.rng = rng or random.SystemRandom()

    # One error shape for everything: {"error": {"code", "message"}}.
    @app.exception_handler(CorgiftError)
    async def corgift_error(request: Request, exc: CorgiftError):
        return _error(exc.status, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        return _error(422, "VALIDATION", _validation_message(exc))

    @app.exception_handler(Aborted)
    async def busy(request: Request, exc: Aborted):
        return _error(503, "BUSY", BUSY_MESSAGE)

    @app.exception_handler(ValueError)
    async def busy_after_retries(request: Request, exc: ValueError):
        # After its last retry, Firestore wraps the Aborted error in a ValueError.
        if isinstance(exc.__cause__, Aborted):
            return _error(503, "BUSY", BUSY_MESSAGE)
        raise exc       # any other ValueError is a bug: the 500 handler below answers it

    @app.exception_handler(StarletteHTTPException)
    async def http_error(request: Request, exc: StarletteHTTPException):
        return _error(exc.status_code, _HTTP_CODES.get(exc.status_code, "HTTP_ERROR"),
                      str(exc.detail))

    @app.exception_handler(Exception)
    async def server_error(request: Request, exc: Exception):
        # Never send internal details to the browser; the traceback goes to the logs.
        return _error(500, "SERVER_ERROR", "Something went wrong on our side. Try again soon.")

    for module in (exchanges, tickets, me, agent, cards):
        app.include_router(module.router)

    @app.get("/api/firebase-config")
    def firebase_config():
        """Which Firebase project the browser signs in with. Public: it grants nothing."""
        return {
            "apiKey": FIREBASE_API_KEY,
            "authDomain": FIREBASE_AUTH_DOMAIN,
            "projectId": FIREBASE_PROJECT_ID,
            "storageBucket": FIREBASE_STORAGE_BUCKET,
            "messagingSenderId": FIREBASE_MESSAGING_SENDER_ID,
            "appId": FIREBASE_APP_ID,
        }

    @app.get("/healthz")
    def healthz():
        app.state.store.get_runtime()     # one real read: fails if the database is down
        return {"ok": True}

    # Pages: the browser app decides what to show from the path.
    def shell(noindex: bool = False) -> FileResponse:
        headers = {"Cache-Control": "no-cache"}
        if noindex:
            headers["X-Robots-Tag"] = "noindex"
        return FileResponse(INDEX, headers=headers)

    @app.get("/", include_in_schema=False)
    def landing_page():
        return shell()

    @app.get("/new", include_in_schema=False)
    def new_page():
        return shell()

    @app.get("/x/{exchange_id}", include_in_schema=False)
    def exchange_page(exchange_id: str):
        # The plain shell until D4 merges; Task A9b then adds chat-app link previews.
        return shell(noindex=True)

    app.mount("/static", StaticFiles(directory=STATIC), name="static")
    return app


app = create_app()
```

- [ ] **Step 9: Rewrite `tests/conftest.py`**

It keeps the stand-in settings (now with `STORE` and `APP_URL`) and adds the shared fixtures: `store` (a `MemoryStore`), `llm` (`FakeLLM`), `mcp` (`FakeMCP`), `clock` (a `FakeClock` starting Nov 8, 12:00 PT), `app` and `client`. The `app` fixture replaces `require_user` with `header_user`, which reads the `X-Test-User` header from `tests.fakes.user_headers()`. The starter's module-level `app` (used by `tests/test_smoke.py`) keeps the real sign-in check.

```python
"""Stand-in settings and shared fixtures for tests.

The app refuses to start without its settings. Tests get harmless fake values, set
before the app is imported, so they never use a real key and never reach AISUM's
services, on a laptop or in CI. (src/config.py only fills in values that are missing.)
"""
import os

STAND_INS = {
    "MCP_URL": "https://mcp.invalid/mcp",
    "MCP_API_KEY": "test-mcp-key",
    "OPENAI_BASE_URL": "https://llm.invalid/v1",
    "OPENAI_API_KEY": "test-llm-key",
    "MODEL": "test-model",
    "FIREBASE_API_KEY": "test-firebase-api-key",
    "FIREBASE_AUTH_DOMAIN": "test-project.firebaseapp.com",
    "FIREBASE_PROJECT_ID": "test-project",
    "FIREBASE_STORAGE_BUCKET": "test-project.firebasestorage.app",
    "FIREBASE_MESSAGING_SENDER_ID": "0",
    "FIREBASE_APP_ID": "test-app-id",
    "STORE": "memory",
    "APP_URL": "https://corgift.test",
}
os.environ.update(STAND_INS)

# Imported after the settings above, on purpose.
import random  # noqa: E402
from datetime import datetime, timezone  # noqa: E402

import pytest  # noqa: E402
from fastapi import Header, HTTPException  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from src.auth import User, last_initial_from, require_user  # noqa: E402
from src.main import create_app  # noqa: E402
from src.store.memory import MemoryStore  # noqa: E402
from tests.fakes import FakeLLM, FakeMCP  # noqa: E402

# Nov 8, 2026, 12:00 PT (20:00 UTC). Tests move it with clock.set(...).
START = datetime(2026, 11, 8, 20, 0, tzinfo=timezone.utc)


class FakeClock:
    """app.state.clock for tests: returns a time the test controls (always UTC)."""

    def __init__(self, now: datetime = START):
        self.now = now

    def __call__(self) -> datetime:
        return self.now

    def set(self, now: datetime) -> None:
        self.now = now


def header_user(x_test_user: str = Header(default="")) -> User:
    """Stands in for require_user: reads tests.fakes.user_headers() instead of a token."""
    if not x_test_user:
        raise HTTPException(401, "Sign in first")
    uid, name, email = x_test_user.split("|")
    return User(uid=uid, email=email, first_name=name.split()[0],
                last_initial=last_initial_from(name))


@pytest.fixture
def clock() -> FakeClock:
    return FakeClock()


@pytest.fixture
def store() -> MemoryStore:
    return MemoryStore()


@pytest.fixture
def llm() -> FakeLLM:
    return FakeLLM()


@pytest.fixture
def mcp() -> FakeMCP:
    return FakeMCP([])


@pytest.fixture
def app(store, llm, mcp, clock):
    a = create_app(store=store, llm=llm, mcp=mcp, clock=clock, rng=random.Random(7))
    a.dependency_overrides[require_user] = header_user
    return a


@pytest.fixture
def client(app):
    with TestClient(app) as c:
        yield c
```

- [ ] **Step 10: List the public routes in `tests/test_smoke.py`**

Replace the `PUBLIC_API_ROUTES` line and its comment with:

```python
# The only /api/ routes anyone may call without signing in. Every other /api/ route can
# spend the team's MCP or LLM quota, so it must require sign-in (hard rule 4).
# These four spend nothing and show only the fields in their response models.
PUBLIC_API_ROUTES = {
    "/api/firebase-config",
    "/api/meta",
    "/api/cards/{card_id}",
    "/api/exchanges/{exchange_id}/preview",
}
```

In `test_every_api_route_requires_sign_in`, change the hint text from ``"Add `uid: str = Depends(require_user)`, or list the route in PUBLIC_API_ROUTES "`` to:

```python
        "Add `user: User = Depends(require_user)`, or list the route in PUBLIC_API_ROUTES "
```

- [ ] **Step 11: Remove the starter page logic**

```bash
git rm static/app.js static/style.css
```

In `static/index.html` (C's file; C reviews), delete exactly these two lines:

```html
<link rel="stylesheet" href="/static/style.css">
<script type="module" src="/static/app.js"></script>
```

The page still shows "Sign in with Google" and the privacy notice, so `test_page_shows_sign_in_and_privacy_notice` passes. Sign-in buttons do nothing until C's app shell lands (C's first task).

- [ ] **Step 12: Check every JavaScript file in `scripts/check.sh` (D reviews)**

C and D put their modules in `static/js/`; the starter loop only looked at `static/*.js`. Replace the whole `step "JavaScript: syntax"` block, down to its `fi`, with:

```bash
step "JavaScript: syntax"
if command -v node >/dev/null; then
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  # Every .js file under static/, including static/js/**. Checked as .mjs: for a .js file
  # that uses `import`, node --check misses syntax errors.
  for f in $(find static -name '*.js' | sort); do
    m="$tmp/$(printf '%s' "$f" | tr '/' '_').mjs"
    cp "$f" "$m"
    node --check "$m" || { echo "Syntax error in $f" >&2; exit 1; }
  done
  echo "ok"
else
  echo "skipped: node is not installed (CI still checks)"
fi
```

- [ ] **Step 13: Run the tests**

```bash
.venv/bin/python -m pytest tests/test_app.py -q
scripts/check.sh
```

Expected: `13 passed` for `test_app.py`, then `352 passed` and `All checks passed.`

- [ ] **Step 14: Check it by hand**

```bash
.venv/bin/python -m uvicorn src.main:app --reload
```

- open http://localhost:8000/healthz: expect `{"ok":true}`;
- open http://localhost:8000/x/abc: expect the page (the starter notice and sign-in button);
- open http://localhost:8000/api/me/exchanges: expect `{"error":{"code":"UNAUTHORIZED","message":"Sign in first — no Firebase ID token in Authorization"}}`;
- open http://localhost:8000/api/llm/check: expect `{"error":{"code":"NOT_FOUND",...}}`.

- [ ] **Step 15: Update the code map and commit**

In `AGENTS.md`, change the `src/main.py`, `src/auth.py` and `static/` rows and add the new ones:

```markdown
| `src/main.py` | `create_app()`: app state, routers, the one error shape (busy Firestore is 503 `BUSY`), pages, `/healthz` | A |
| `src/auth.py` | `require_user` returns `User(uid, email, first_name, last_initial)` from the Google sign-in token | A |
| `src/routes/common.py` | Route helpers: store, clock, random, load exchange or member, new ids | A |
| `src/routes/agent.py` | Lofi's endpoints | B |
| `src/routes/cards.py` | Public card data and the card share page | D |
| `tests/conftest.py` | Stand-in settings; `app`, `client`, `store`, `llm`, `mcp`, `clock` fixtures | A |
| `static/` | The page (`index.html`), sign-in (`auth.js`); the app shell arrives with C | C |
```

```bash
git add src/main.py src/auth.py src/config.py src/errors.py src/mcp_client.py src/routes/ \
  static/index.html scripts/check.sh tests/conftest.py tests/test_smoke.py tests/test_app.py AGENTS.md
git commit -m "Wire the app: create_app with fakes for tests, signed-in User, one error shape, starter demo routes removed"
git push -u origin HEAD
```

Ask a human to merge it right away: it completes **S0**.

---

### Task A3: Dates and reveal times (P0, ~30 min)

Gift days and personal dates are plain dates. Each exchange stores the organizer's IANA time zone, and "the morning of" means 8:00 AM there. These pure functions are the only place that decides when names and reveals open; the API, the in-app checks and D's emails all call them.

**DEFAULT (team can override):** the gift-day reveal opens at **8:00 AM** on the recipient's due date, not at midnight. Section 7 says "on or after their due date"; 8:00 matches the in-person name reveal, so a recipient never learns their giver before the giver learns their name.

**Files:**
- Create: `src/domain/dates.py`
- Modify: `requirements.txt` (`tzdata==2025.2`, so Cloud Run always has the zone database)
- Test: `tests/test_dates.py`

- [ ] **Step 1: Write the failing test, `tests/test_dates.py`**

```python
from datetime import date, datetime, timezone

import pytest

from src.domain.dates import (DRAW_DEADLINE, KEYS_END, WRAP_UP_AT, check_gift_day, due_date,
                              gift_day_reveal_at, local_today, name_reveal_at, reveal_available,
                              valid_timezone)
from src.errors import Invalid

NY, SH, LA = "America/New_York", "Asia/Shanghai", "America/Los_Angeles"
EARLY = datetime(2026, 11, 8, 20, 0, tzinfo=timezone.utc)      # a draw long before gift day


def utc(*args) -> datetime:
    return datetime(*args, tzinfo=timezone.utc)


def test_wrap_up_times_are_in_pacific_time():
    assert DRAW_DEADLINE == utc(2026, 12, 3, 8, 0)     # end of Dec 2 PT
    assert WRAP_UP_AT == utc(2026, 12, 3, 16, 0)       # Dec 3, 8:00 AM PT
    assert KEYS_END == utc(2026, 12, 3, 21, 0)         # Dec 3, 1:00 PM PT


@pytest.mark.parametrize("gift_day, personal, expected", [
    (date(2026, 12, 12), None, date(2026, 12, 12)),
    (date(2026, 12, 12), date(2026, 12, 5), date(2026, 12, 5)),     # earlier personal date wins
    (date(2026, 12, 12), date(2026, 12, 12), date(2026, 12, 12)),
    (date(2026, 12, 12), date(2026, 12, 20), date(2026, 12, 12)),   # a later one is ignored
])
def test_due_date(gift_day, personal, expected):
    assert due_date(gift_day, personal) == expected


def test_name_reveal_is_8am_on_the_day_in_person():
    assert name_reveal_at(date(2026, 11, 20), "in_person", NY, EARLY) == utc(2026, 11, 20, 13, 0)
    assert name_reveal_at(date(2026, 11, 11), "in_person", SH, EARLY) == utc(2026, 11, 11, 0, 0)


def test_name_reveal_is_7_days_earlier_for_mailing():
    assert name_reveal_at(date(2026, 11, 20), "mailing", NY, EARLY) == utc(2026, 11, 13, 13, 0)


def test_name_reveal_never_comes_before_the_draw():
    drawn = utc(2026, 11, 18, 20, 0)
    assert name_reveal_at(date(2026, 11, 20), "mailing", NY, drawn) == drawn


def test_name_reveal_comes_by_the_dec_3_wrap_up_at_the_latest():
    assert name_reveal_at(date(2026, 12, 25), "in_person", NY, EARLY) == WRAP_UP_AT
    assert name_reveal_at(date(2026, 12, 9), "mailing", NY, EARLY) == utc(2026, 12, 2, 13, 0)


def test_daylight_saving_keeps_8am_local():
    assert gift_day_reveal_at(date(2027, 3, 14), NY) == utc(2027, 3, 14, 12, 0)   # EDT
    assert gift_day_reveal_at(date(2026, 11, 20), NY) == utc(2026, 11, 20, 13, 0)  # EST


def test_gift_day_reveal_opens_at_8am_on_the_due_date():
    due = date(2026, 11, 20)
    assert not reveal_available(due, NY, utc(2026, 11, 20, 5, 0))     # midnight in New York
    assert not reveal_available(due, NY, utc(2026, 11, 20, 12, 59))
    assert reveal_available(due, NY, utc(2026, 11, 20, 13, 0))
    assert reveal_available(due, NY, utc(2026, 11, 25, 0, 0))         # any time after


def test_local_today_uses_the_exchange_zone_not_utc():
    now = utc(2026, 11, 8, 5, 0)          # Nov 7, 9 PM in LA; Nov 8, 1 PM in Shanghai
    assert local_today(LA, now) == date(2026, 11, 7)
    assert local_today(SH, now) == date(2026, 11, 8)


def test_gift_day_must_be_tomorrow_or_later_in_the_exchange_zone():
    now = utc(2026, 11, 8, 5, 0)
    check_gift_day(date(2026, 11, 8), LA, now)            # tomorrow in LA: fine
    with pytest.raises(Invalid):
        check_gift_day(date(2026, 11, 8), SH, now)        # today in Shanghai: too soon
    with pytest.raises(Invalid):
        check_gift_day(date(2027, 11, 9), LA, now)        # more than a year away


@pytest.mark.parametrize("name, ok", [
    ("America/New_York", True), ("Asia/Shanghai", True), ("UTC", True),
    ("Mars/Base", False), ("", False), ("../../etc/passwd", False), ("America", False),
])
def test_valid_timezone(name, ok):
    assert valid_timezone(name) is ok
```

- [ ] **Step 2: Run it to see it fail**

```bash
git checkout main && git pull && git checkout -b <your-name>/a3-dates
.venv/bin/python -m pytest tests/test_dates.py -q
```

Expected: collection error, `ModuleNotFoundError: No module named 'src.domain.dates'`.

- [ ] **Step 3: Add the zone database**

Add this line to the end of `requirements.txt`, then install:

```text
tzdata==2025.2
```

```bash
uv pip install --python .venv/bin/python -r requirements.txt
```

- [ ] **Step 4: Implement `src/domain/dates.py`**

```python
"""Dates and times: due dates, name reveals, gift-day reveals and the Dec 2/Dec 3 wrap-up.

Gift days and personal dates are plain dates, never times, so a phone in another zone
never shows a different day. Each exchange stores the organizer's IANA time zone, and
"the morning of" a date means 8:00 AM there. `now` always comes from the server clock (UTC).
"""
from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from ..errors import Invalid

# Loaded at import, so a missing zone database fails the deploy, not a user's request.
PT = ZoneInfo("America/Los_Angeles")

REVEAL_HOUR = 8               # "the morning of": 8:00 AM in the exchange's zone
MAILING_LEAD_DAYS = 7         # mailing givers learn the name 7 days before (H4)
MAX_DAYS_AHEAD = 365          # a gift day at most a year away

DRAW_DEADLINE = datetime(2026, 12, 3, 0, 0, tzinfo=PT)   # draws close at the end of Dec 2 PT
WRAP_UP_AT = datetime(2026, 12, 3, 8, 0, tzinfo=PT)      # early names and sealed reveal emails
KEYS_END = datetime(2026, 12, 3, 13, 0, tzinfo=PT)       # AISUM's keys stop: Lofi stops


def valid_timezone(name: str) -> bool:
    """True for a real IANA zone name such as "America/New_York"."""
    try:
        ZoneInfo(name)
        return True
    except (KeyError, ValueError, OSError):
        return False


def local_today(tz: str, now: datetime) -> date:
    """Today's date in the exchange's zone."""
    return now.astimezone(ZoneInfo(tz)).date()


def at_local(day: date, hour: int, tz: str) -> datetime:
    """`hour`:00 on `day` in zone `tz`, as a UTC time."""
    return datetime.combine(day, time(hour), tzinfo=ZoneInfo(tz)).astimezone(timezone.utc)


def check_gift_day(day: date, tz: str, now: datetime) -> None:
    """A gift day (or personal date) must be tomorrow or later in the exchange's zone."""
    today = local_today(tz, now)
    if day <= today:
        raise Invalid("Pick a date from tomorrow on.")
    if day > today + timedelta(days=MAX_DAYS_AHEAD):
        raise Invalid("Pick a date within the next year.")


def due_date(gift_day: date, personal_date: date | None) -> date:
    """When a person's gift is due: their earlier personal date if they set one (Q6)."""
    if personal_date is not None and personal_date < gift_day:
        return personal_date
    return gift_day


def name_reveal_at(due: date, style: str, tz: str, drawn_at: datetime) -> datetime:
    """When a giver learns their recipient's name (H4), in UTC.

    8:00 AM on the due date (in person) or 7 days before it (mailing), in the exchange's
    zone. Never before the draw, and never after the Dec 3 wrap-up, when Corgift stops.
    """
    day = due - timedelta(days=MAILING_LEAD_DAYS) if style == "mailing" else due
    at = min(at_local(day, REVEAL_HOUR, tz), WRAP_UP_AT.astimezone(timezone.utc))
    return max(at, drawn_at.astimezone(timezone.utc))


def gift_day_reveal_at(due: date, tz: str) -> datetime:
    """When a recipient may tap to see who gave to them (V1): 8:00 AM on their due date."""
    return at_local(due, REVEAL_HOUR, tz)


def reveal_available(due: date, tz: str, now: datetime) -> bool:
    return now >= gift_day_reveal_at(due, tz)


def draws_open(now: datetime) -> bool:
    return now < DRAW_DEADLINE
```

- [ ] **Step 5: Run the tests**

```bash
.venv/bin/python -m pytest tests/test_dates.py -q
```

Expected: `20 passed`.

- [ ] **Step 6: Commit**

Add to the `AGENTS.md` code map:

```markdown
| `src/domain/dates.py` | Due dates, name reveal and gift-day reveal times, the Dec 2/Dec 3 wrap-up times | A |
```

```bash
scripts/check.sh
git add requirements.txt src/domain/dates.py tests/test_dates.py AGENTS.md
git commit -m "Add date rules: due dates, 8 AM reveals in the exchange's time zone, Dec 2 draw deadline"
git push -u origin HEAD
```

---

### Task A4: Exchange endpoints before the draw (P0, ~90 min)

`GET /api/meta`, `GET /api/ladders`, `POST /api/exchanges`, `GET .../preview`, `POST .../join`, `GET /api/exchanges/{id}`, `PUT .../vote`, `PUT .../personal-date`, `DELETE .../members/{ref}`. Every member's view comes from one function, `views.exchange_view`, so the privacy rules live in one place.

Rules this task enforces:
- **Create:** name trimmed (spaces and line breaks collapsed), 1–60 characters; occasion is a key from `catalog.OCCASIONS`; a custom occasion name is trimmed to 40 characters and kept only for `custom`; the time zone must be a real IANA name; the gift day is tomorrow or later in that zone and at most a year away (**DEFAULT**: the one-year cap); Lucky Draw floor $5–$100 with tops from `ladder_tops(floor)`, stored; Classic $5–$300; at most 5 new exchanges per person per day (UTC day); `TOO_LATE` once draws close (end of Dec 2 PT).
- **Invite text:** for Lucky Draw it says "The smallest budget is $<floor>", never "everyone gives at least": in a Lucky Draw exchange Lofi's gift windows go down to 85% of the amount (team decision R8; B's code).
- **Join:** idempotent; `REMOVED` for someone the organizer removed; `EXCHANGE_DRAWN` after the draw; `EXCHANGE_FULL` at 16 participants. If another member already uses the same first name, this member is stored as first name plus last initial from their Google name ("Sam R."); without a last name they keep their first name.
- **Cards:** `views.card_out` and `views.shared_card_out` are the only card builders (contract addition 3); an unknown persona type shows as "Gift Personality" with the Golden Retriever image.
- **Vote:** before the draw, Lucky Draw only, participants only. Ticking nothing is a vote (`voted` is true).
- **Personal date:** before the draw; tomorrow or later in the exchange's zone and no later than the gift day. The gift day itself is stored as "no personal date". `null` clears it.
- **Remove:** organizer only, before the draw, by `ref`; not themselves. Removed people can't rejoin (section 7).
- **Opted-out organizer** (C6): stays a member with `participates=false`, isn't counted, listed or drawn, and sees the full view.
- **DEFAULT (team can override):** no server-side guard against creating the same exchange twice; C disables the button while the request runs, and the 5-a-day limit caps the damage.

**Files:**
- Create: `src/views.py`, `tests/helpers.py`
- Modify: `src/routes/exchanges.py` (replaces the stub)
- Test: `tests/test_exchanges.py`

- [ ] **Step 1: Create the test helpers, `tests/helpers.py`**

`finish_quiz()` writes what Lofi's quiz will write (B's job), so these tests don't wait for B. `draw()` is used from Task A5 on.

```python
"""Shortcuts for API tests: create an exchange, join, vote, finish the quiz, draw.

finish_quiz() writes what Lofi's quiz would (workstream B) straight into the store, so
exchange tests don't depend on the quiz.
"""
from __future__ import annotations

from datetime import datetime, timezone

from src.models import CardDoc, Profile, QuizState, QuizTurn
from tests.fakes import user_headers

GIFT_DAY = "2026-11-20"
CREATED = datetime(2026, 11, 8, 20, 0, tzinfo=timezone.utc)


def create_body(**overrides) -> dict:
    body = {"name": "4th Floor", "occasion": "custom", "custom_occasion": "Mia's farewell",
            "gift_day": GIFT_DAY, "timezone": "America/New_York", "style": "in_person",
            "budget_mode": "lucky", "floor": 20}
    body.update(overrides)
    return body


def create(client, uid: str = "org", **overrides) -> str:
    answer = client.post("/api/exchanges", json=create_body(**overrides),
                         headers=user_headers(uid))
    assert answer.status_code == 200, answer.text
    return answer.json()["exchange_id"]


def join(client, exchange_id: str, uid: str) -> dict:
    answer = client.post(f"/api/exchanges/{exchange_id}/join", headers=user_headers(uid))
    assert answer.status_code == 200, answer.text
    return answer.json()


def vote(client, exchange_id: str, uid: str, *ladders: str) -> dict:
    answer = client.put(f"/api/exchanges/{exchange_id}/vote",
                        json={name: True for name in ladders}, headers=user_headers(uid))
    assert answer.status_code == 200, answer.text
    return answer.json()


def finish_quiz(store, exchange_id: str, uid: str, persona: str = "gym_rat") -> None:
    """Mark the quiz done with a profile and a card, as Lofi would."""
    card = CardDoc(card_id=f"card-{uid}", type=persona, mbti="ENFP", zodiac="Leo",
                   personal_line=f"personal line of {uid}", created_at=CREATED)
    store.save_card(card)
    profile = Profile(type=persona, mbti="ENFP", zodiac="Leo",
                      personal_line=card.personal_line,
                      summary="Always training for something, loves cozy nights in.",
                      hints=["Up before sunrise", "Has a favorite water bottle",
                             "Likes a good playlist"],
                      traits=["fitness", "music"], avoid=["peanuts"])
    turns = [QuizTurn(step=1, question="Your friends would describe you as...",
                      answer=f"raw answer of {uid}")]

    def done(ex, m):
        return m.model_copy(update={"quiz": QuizState(step=8, turns=turns, done=True),
                                    "profile": profile, "card_id": card.card_id})
    store.update_member(exchange_id, uid, done)


def ready_group(client, store, uids=("org", "amy", "ben", "cal"),
                ladders=("chill", "spicy"), **create_overrides) -> str:
    """An exchange where everyone joined, voted (Lucky Draw) and finished the quiz."""
    exchange_id = create(client, uids[0], **create_overrides)
    for uid in uids[1:]:
        join(client, exchange_id, uid)
    for uid in uids:
        if create_overrides.get("budget_mode", "lucky") == "lucky":
            vote(client, exchange_id, uid, *ladders)
        finish_quiz(store, exchange_id, uid)
    return exchange_id


def draw(client, exchange_id: str, uid: str = "org") -> dict:
    answer = client.post(f"/api/exchanges/{exchange_id}/draw", headers=user_headers(uid))
    assert answer.status_code == 200, answer.text
    return answer.json()
```

- [ ] **Step 2: Write the failing test, `tests/test_exchanges.py`**

```python
"""Exchange lifecycle before the draw: meta, create, preview, join, view, vote, dates, remove."""
from datetime import datetime, timezone

import pytest

from src.domain.dates import DRAW_DEADLINE
from src.models import CardDoc
from src.routes.common import ID_ALPHABET
from src.schemas import PreviewOut, member_ref
from src.views import card_out, shared_card_out
from tests.fakes import user_headers
from tests.helpers import create, create_body, finish_quiz, join, vote

ORG = user_headers("org", "Lily Chen", "lily@example.com")


def error_code(answer) -> str:
    return answer.json()["error"]["code"]


def test_meta_is_public(client):
    meta = client.get("/api/meta").json()
    assert len(meta["personas"]) == 16
    assert [o["key"] for o in meta["occasions"]][-1] == "custom"
    singles = next(o for o in meta["occasions"] if o["key"] == "singles_day")
    assert singles["suggested_gift_day"] == "2026-11-11"
    assert meta["min_participants"] == 3 and meta["max_participants"] == 16
    assert meta["floor_min"] == 5 and meta["classic_max"] == 300


def test_ladders_for_the_create_form_match_the_draw(client):
    answer = client.get("/api/ladders?floor=20", headers=ORG)
    assert answer.json() == {"chill": 50, "spicy": 100, "wild": 300}
    assert error_code(client.get("/api/ladders?floor=3", headers=ORG)) == "VALIDATION"


def test_create_lucky_exchange(client, store):
    answer = client.post("/api/exchanges", json=create_body(), headers=ORG).json()
    ex_id = answer["exchange_id"]
    assert len(ex_id) == 10 and set(ex_id) <= set(ID_ALPHABET)
    assert answer["invite_url"] == f"https://corgift.test/x/{ex_id}"
    assert "Safari or Chrome" in answer["invite_text"]
    assert "The smallest budget is $20" in answer["invite_text"]
    assert "at least" not in answer["invite_text"]
    ex = store.get_exchange(ex_id)
    assert ex.tops == {"chill": 50, "spicy": 100, "wild": 300} and ex.member_count == 1
    assert ex.organizer_first_name == "Lily" and ex.timezone == "America/New_York"
    assert store.get_member(ex_id, "org").email == "lily@example.com"
    assert [m.role for m in store.list_memberships("org")] == ["organizer"]


def test_create_classic_exchange_ignores_the_floor(client, store):
    ex_id = create(client, budget_mode="classic", classic_amount=40, floor=20)
    ex = store.get_exchange(ex_id)
    assert (ex.classic_amount, ex.floor, ex.tops) == (40, None, None)


def test_create_cleans_names(client, store):
    ex_id = create(client, name="  4th   Floor\n", custom_occasion="  Mia's   farewell ")
    ex = store.get_exchange(ex_id)
    assert (ex.name, ex.custom_occasion) == ("4th Floor", "Mia's farewell")
    preset = create(client, occasion="christmas", gift_day="2026-12-12", custom_occasion="x")
    assert store.get_exchange(preset).custom_occasion is None


@pytest.mark.parametrize("overrides", [
    {"name": "   "},
    {"occasion": "birthday"},
    {"timezone": "Mars/Base"},
    {"gift_day": "2026-11-08"},                          # today in New York
    {"gift_day": "2027-12-01"},                          # more than a year away
    {"floor": 4}, {"floor": 101}, {"floor": None},
    {"budget_mode": "classic", "classic_amount": 301},
    {"budget_mode": "classic", "classic_amount": None},
    {"style": "drone"},
    {"name": "x" * 61},
    {"custom_occasion": "y" * 41},
])
def test_create_rejects_bad_input(client, overrides):
    answer = client.post("/api/exchanges", json=create_body(**overrides), headers=ORG)
    assert answer.status_code == 422 and error_code(answer) == "VALIDATION"


def test_organizer_can_opt_out(client, store):
    ex_id = create(client, organizer_participates=False)
    view = client.get(f"/api/exchanges/{ex_id}", headers=ORG).json()
    assert view["member_count"] == 0 and view["members"] == []
    assert view["is_organizer"] and view["me"]["participates"] is False


def test_five_new_exchanges_a_day(client, clock):
    for _ in range(5):
        create(client)
    answer = client.post("/api/exchanges", json=create_body(), headers=ORG)
    assert answer.status_code == 429 and error_code(answer) == "LIMIT_REACHED"
    clock.set(datetime(2026, 11, 9, 20, 0, tzinfo=timezone.utc))
    create(client)


def test_no_new_exchanges_once_draws_close(client, clock):
    clock.set(DRAW_DEADLINE)
    answer = client.post("/api/exchanges", json=create_body(gift_day="2026-12-20"), headers=ORG)
    assert answer.status_code == 409 and error_code(answer) == "TOO_LATE"


def test_preview_is_public_and_shows_only_its_fields(client):
    ex_id = create(client)
    join(client, ex_id, "amy")
    preview = client.get(f"/api/exchanges/{ex_id}/preview").json()
    assert set(preview) == set(PreviewOut.model_fields)
    assert preview["member_first_names"] == ["Org", "Amy"]
    assert preview["occasion_label"] == "Mia's farewell" and preview["status"] == "open"
    assert preview["budget"] == {"mode": "lucky", "floor": 20, "classic_amount": None,
                                 "ladders": {"chill": 50, "spicy": 100, "wild": 300}}
    assert "example.com" not in str(preview)


def test_preview_says_full_at_16(client):
    ex_id = create(client)
    for i in range(15):
        join(client, ex_id, f"u{i}")
    assert client.get(f"/api/exchanges/{ex_id}/preview").json()["status"] == "full"
    late = client.post(f"/api/exchanges/{ex_id}/join", headers=user_headers("late"))
    assert error_code(late) == "EXCHANGE_FULL"


def test_unknown_exchange_is_not_found(client):
    assert error_code(client.get("/api/exchanges/nope/preview")) == "NOT_FOUND"
    assert error_code(client.post("/api/exchanges/nope/join", headers=ORG)) == "NOT_FOUND"


def test_join_twice_returns_the_same_membership(client, store):
    ex_id = create(client)
    join(client, ex_id, "amy")
    again = join(client, ex_id, "amy")
    assert again["member_count"] == 2 and again["me"]["participates"]
    assert [m["first_name"] for m in again["members"]] == ["Org", "Amy"]
    assert [m["is_me"] for m in again["members"]] == [False, True]


def test_a_second_sam_gets_a_last_initial(client):
    ex_id = create(client)
    for uid, name in (("sam", "Sam Lee"), ("sam2", "Sam Rivera"), ("sam3", "sam")):
        client.post(f"/api/exchanges/{ex_id}/join", headers=user_headers(uid, name))
    again = client.post(f"/api/exchanges/{ex_id}/join", headers=user_headers("sam2", "Sam Rivera"))
    names = [m["first_name"] for m in again.json()["members"]]
    assert names == ["Org", "Sam", "Sam R.", "sam"]     # no last name: stays as it is


def test_only_members_see_the_exchange(client):
    ex_id = create(client)
    answer = client.get(f"/api/exchanges/{ex_id}", headers=user_headers("stranger"))
    assert answer.status_code == 403 and error_code(answer) == "NOT_MEMBER"


def test_votes_are_private_and_can_change(client):
    ex_id = create(client)
    join(client, ex_id, "amy")
    mine = vote(client, ex_id, "amy", "chill", "wild")
    assert mine["me"]["vote"] == {"chill": True, "spicy": False, "wild": True}
    mine = vote(client, ex_id, "amy", "spicy")
    assert mine["me"]["vote"] == {"chill": False, "spicy": True, "wild": False}
    org_view = client.get(f"/api/exchanges/{ex_id}", headers=ORG).json()
    assert org_view["voted_count"] == 1 and org_view["me"]["vote"] is None
    assert [m["voted"] for m in org_view["members"]] == [False, True]
    assert '"spicy":true' not in client.get(f"/api/exchanges/{ex_id}", headers=ORG).text


def test_ticking_nothing_counts_as_voted(client):
    ex_id = create(client)
    view = vote(client, ex_id, "org")
    assert view["voted_count"] == 1
    assert view["me"]["vote"] == {"chill": False, "spicy": False, "wild": False}


def test_no_vote_in_classic(client):
    ex_id = create(client, budget_mode="classic", classic_amount=30)
    answer = client.put(f"/api/exchanges/{ex_id}/vote", json={"chill": True}, headers=ORG)
    assert error_code(answer) == "NOT_LUCKY"


def test_quiz_progress_is_counted(client, store):
    ex_id = create(client)
    finish_quiz(store, ex_id, "org")
    view = client.get(f"/api/exchanges/{ex_id}", headers=ORG).json()
    assert view["quiz_done_count"] == 1 and view["me"]["quiz_done"]
    assert view["me"]["card"]["personal_line"] == "personal line of org"


@pytest.mark.parametrize("value, stored", [
    ("2026-11-15", "2026-11-15"),
    ("2026-11-20", None),               # the group's own day: nothing to store
    (None, None),
])
def test_personal_date(client, value, stored):
    ex_id = create(client)
    answer = client.put(f"/api/exchanges/{ex_id}/personal-date",
                        json={"personal_date": value}, headers=ORG).json()
    assert answer["me"]["personal_date"] == stored
    assert answer["me"]["due_date"] == (stored or "2026-11-20")


@pytest.mark.parametrize("value", ["2026-11-08", "2026-11-21"])
def test_personal_date_must_be_between_tomorrow_and_the_gift_day(client, value):
    ex_id = create(client)
    answer = client.put(f"/api/exchanges/{ex_id}/personal-date",
                        json={"personal_date": value}, headers=ORG)
    assert error_code(answer) == "VALIDATION"


def test_organizer_removes_someone_who_cannot_rejoin(client, store):
    ex_id = create(client)
    join(client, ex_id, "amy")
    ref = member_ref(ex_id, "amy")
    view = client.delete(f"/api/exchanges/{ex_id}/members/{ref}", headers=ORG).json()
    assert [m["first_name"] for m in view["members"]] == ["Org"]
    amy = user_headers("amy")
    assert error_code(client.get(f"/api/exchanges/{ex_id}", headers=amy)) == "NOT_MEMBER"
    assert error_code(client.post(f"/api/exchanges/{ex_id}/join", headers=amy)) == "REMOVED"
    assert store.list_memberships("amy") == []


def test_remove_rules(client):
    ex_id = create(client)
    join(client, ex_id, "amy")
    org_ref = member_ref(ex_id, "org")
    by_amy = client.delete(f"/api/exchanges/{ex_id}/members/{org_ref}", headers=user_headers("amy"))
    assert error_code(by_amy) == "NOT_ORGANIZER"
    assert error_code(client.delete(f"/api/exchanges/{ex_id}/members/{org_ref}",
                                    headers=ORG)) == "VALIDATION"
    assert error_code(client.delete(f"/api/exchanges/{ex_id}/members/nobody",
                                    headers=ORG)) == "NOT_MEMBER"


def test_cards_with_an_unknown_persona_still_show():
    card = CardDoc(card_id="abcdefghjk", type="retired_persona", mbti="INTJ", zodiac="Leo",
                   personal_line="Knows every trail",
                   created_at=datetime(2026, 11, 8, tzinfo=timezone.utc))
    shared = shared_card_out(card)
    assert (shared.persona_name, shared.image_url) == (
        "Gift Personality", "/static/img/personas/golden_retriever.webp")
    assert shared.card_id == "abcdefghjk" and card_out(card).personal_line == "Knows every trail"


def test_gift_day_is_a_plain_date_everywhere(client):
    ex_id = create(client, timezone="Asia/Shanghai")
    assert client.get(f"/api/exchanges/{ex_id}/preview").json()["gift_day"] == "2026-11-20"
```

- [ ] **Step 3: Run it to see it fail**

```bash
git checkout main && git pull && git checkout -b <your-name>/a4-exchanges
.venv/bin/python -m pytest tests/test_exchanges.py -q
```

Expected: most tests fail with `AssertionError` (the routes don't exist yet, so the API answers `NOT_FOUND`).

- [ ] **Step 4: Create `src/views.py`**

The one module that turns stored documents into responses (contract addition 3). Tasks A7 and A11 append to it.

```python
"""Turns stored documents into API responses.

Every response about an exchange is built here, so the privacy rules (plan overview,
section 6.2) live in one place: other people's votes, tickets, recipients, emails, uids
and quiz answers never reach these models.
"""
from __future__ import annotations

from .catalog import PERSONA_BY_KEY, occasion_label
from .domain.dates import due_date
from .domain.draw import MAX_PARTICIPANTS
from .errors import NotMember
from .models import CardDoc, ExchangeDoc, MemberDoc, TicketDoc
from .routes.common import load_exchange
from .schemas import (BudgetOut, CardOut, ExchangeOut, MemberSummary, MyState, PersonaFace,
                      PreviewOut, SharedCardOut, member_ref)
from .store.base import Store


def participants(members: list[MemberDoc]) -> list[MemberDoc]:
    """Everyone taking part: all members except an organizer who opted out (C6)."""
    return [m for m in members if m.participates]


# For a card whose type isn't in the catalog (say, a persona renamed after it was saved):
# a generic name and the broad Golden Retriever image, so a shared link never breaks.
UNKNOWN_PERSONA_NAME = "Gift Personality"
UNKNOWN_PERSONA_IMAGE = PERSONA_BY_KEY["golden_retriever"].image_url


def persona_name_and_image(type_key: str) -> tuple[str, str]:
    p = PERSONA_BY_KEY.get(type_key)
    return (p.name, p.image_url) if p else (UNKNOWN_PERSONA_NAME, UNKNOWN_PERSONA_IMAGE)


def persona_face(type_key: str) -> PersonaFace:
    name, image = persona_name_and_image(type_key)
    return PersonaFace(type=type_key, persona_name=name, image_url=image)


def card_out(card: CardDoc) -> CardOut:
    """A card's public fields. The only card builder: B (QuizOut.card) and D (the public
    card page, GET /api/cards/{card_id}) import this and shared_card_out from here."""
    name, image = persona_name_and_image(card.type)
    return CardOut(type=card.type, persona_name=name, image_url=image, mbti=card.mbti,
                   zodiac=card.zodiac, personal_line=card.personal_line)


def shared_card_out(card: CardDoc) -> SharedCardOut:
    """card_out plus the card id, for share links."""
    return SharedCardOut(card_id=card.card_id, **card_out(card).model_dump())


def budget_out(ex: ExchangeDoc) -> BudgetOut:
    return BudgetOut(mode=ex.budget_mode, floor=ex.floor, ladders=ex.tops,
                     classic_amount=ex.classic_amount)


def status_of(ex: ExchangeDoc) -> str:
    if ex.status == "drawn":
        return "drawn"
    return "full" if ex.member_count >= MAX_PARTICIPANTS else "open"


def preview_fields(ex: ExchangeDoc, members: list[MemberDoc]) -> dict:
    people = participants(members)
    return dict(exchange_id=ex.id, name=ex.name,
                occasion_label=occasion_label(ex.occasion, ex.custom_occasion),
                gift_day=ex.gift_day, style=ex.style, budget=budget_out(ex),
                organizer_first_name=ex.organizer_first_name,
                member_first_names=[m.first_name for m in people],
                member_count=len(people), max_members=MAX_PARTICIPANTS, status=status_of(ex))


def preview_out(ex: ExchangeDoc, members: list[MemberDoc]) -> PreviewOut:
    """What anyone with the link sees (J1). Public: first names only."""
    return PreviewOut(**preview_fields(ex, members))


def exchange_out(ex: ExchangeDoc, members: list[MemberDoc], tickets: list[TicketDoc],
                 me: MemberDoc, my_card: CardDoc | None) -> ExchangeOut:
    """A member's view of the exchange. Others appear only as first name, ref and flags."""
    people = participants(members)
    lucky_drawn = ex.status == "drawn" and bool(ex.tiers)
    summaries = [MemberSummary(
        ref=member_ref(ex.id, m.uid), first_name=m.first_name, is_me=m.uid == me.uid,
        is_organizer=m.uid == ex.organizer_uid, voted=m.vote is not None,
        quiz_done=m.quiz.done, in_draw=m.in_draw) for m in people]
    my_state = MyState(
        participates=me.participates,
        vote=me.vote.model_dump() if me.vote else None,
        quiz_done=me.quiz.done,
        card=shared_card_out(my_card) if my_card else None,
        personal_date=me.personal_date,
        in_draw=me.in_draw,
        ticket=me.ticket,
        amount=me.amount,
        due_date=due_date(ex.gift_day, me.personal_date))
    return ExchangeOut(
        **preview_fields(ex, members),
        is_organizer=me.uid == ex.organizer_uid,
        members=summaries,
        voted_count=sum(1 for m in people if m.vote is not None),
        quiz_done_count=sum(1 for m in people if m.quiz.done),
        ladder=ex.ladder,
        tiers=ex.tiers,
        tickets_left=sum(1 for t in tickets if t.holder_uid is None) if lucky_drawn else None,
        draw_amount=ex.draw_amount,
        me=my_state)


def exchange_view(st: Store, exchange_id: str, uid: str) -> ExchangeOut:
    """Load everything a member's view needs and build it. NotMember for anyone else."""
    ex = load_exchange(st, exchange_id)
    members = st.list_members(exchange_id)
    me = next((m for m in members if m.uid == uid), None)
    if me is None:
        raise NotMember("Join this exchange first.")
    tickets = st.list_tickets(exchange_id) if ex.status == "drawn" and ex.tiers else []
    my_card = st.get_card(me.card_id) if me.card_id else None
    return exchange_out(ex, members, tickets, me, my_card)
```

- [ ] **Step 5: Implement `src/routes/exchanges.py`**

Replace the stub with:

```python
"""Exchange endpoints: meta, create, preview, join, view, vote, personal date, remove.
The draw is added below by Task A5."""
from __future__ import annotations

from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, Request

from ..auth import User, require_user
from ..catalog import OCCASION_BY_KEY, OCCASIONS, PERSONAS, occasion_label, suggested_gift_day
from ..config import APP_URL
from ..domain.dates import PT, check_gift_day, draws_open, local_today, valid_timezone
from ..domain.draw import (LADDER_MULTIPLIERS, MAX_PARTICIPANTS, MIN_PARTICIPANTS,
                           ladder_tops)
from ..errors import (ExchangeDrawn, Invalid, NotLucky, NotMember, NotOrganizer, TooLate)
from ..models import ExchangeDoc, MemberDoc, Vote
from ..schemas import (CLASSIC_MAX, CLASSIC_MIN, FLOOR_MAX, FLOOR_MIN, CreateExchangeIn,
                       CreateExchangeOut, ExchangeOut, MetaOut, OccasionOut, PersonalDateIn,
                       PersonaOut, PreviewOut, VoteIn, member_ref)
from ..views import exchange_view, preview_out
from .common import load_exchange, new_id, now, store

router = APIRouter()

MAX_NEW_EXCHANGES_PER_DAY = 5


def clean(text: str | None) -> str:
    """Trim and collapse spaces and line breaks."""
    return " ".join((text or "").split())


@router.get("/api/meta", response_model=MetaOut)
def meta(request: Request):
    """Personas, occasions and limits for the pages. Public; spends nothing."""
    tomorrow = local_today(PT.key, now(request)) + timedelta(days=1)
    return MetaOut(
        personas=[PersonaOut(key=p.key, name=p.name, vibe=p.vibe, gift_category=p.gift_category,
                             image_url=p.image_url, broad=p.broad) for p in PERSONAS],
        occasions=[OccasionOut(key=o.key, label=o.label,
                               suggested_gift_day=suggested_gift_day(o.key, tomorrow))
                   for o in OCCASIONS],
        ladder_multipliers=LADDER_MULTIPLIERS,
        min_participants=MIN_PARTICIPANTS,
        max_participants=MAX_PARTICIPANTS)


def check_floor(floor: int | None) -> int:
    if floor is None or not FLOOR_MIN <= floor <= FLOOR_MAX:
        raise Invalid(f"The floor must be between ${FLOOR_MIN} and ${FLOOR_MAX}.")
    return floor


@router.get("/api/ladders", response_model=dict[str, int])
def ladders(floor: int, user: User = Depends(require_user)):
    """The three ladder tops for a floor, for the create form: the same numbers the draw uses."""
    return ladder_tops(check_floor(floor))


def new_exchange(body: CreateExchangeIn, user: User, t: datetime) -> ExchangeDoc:
    """Check the create form and build the exchange. Raises Invalid with a friendly reason."""
    name = clean(body.name)
    if not name:
        raise Invalid("Give your exchange a name.")
    if body.occasion not in OCCASION_BY_KEY:
        raise Invalid("Pick an occasion from the list.")
    custom = clean(body.custom_occasion)[:40] if body.occasion == "custom" else ""
    if not valid_timezone(body.timezone):
        raise Invalid("We couldn't read your time zone. Reload the page and try again.")
    check_gift_day(body.gift_day, body.timezone, t)
    floor = tops = amount = None
    if body.budget_mode == "lucky":
        floor = check_floor(body.floor)
        tops = ladder_tops(floor)
    else:
        amount = body.classic_amount
        if amount is None or not CLASSIC_MIN <= amount <= CLASSIC_MAX:
            raise Invalid(f"The amount must be between ${CLASSIC_MIN} and ${CLASSIC_MAX}.")
    return ExchangeDoc(
        id=new_id(), name=name, occasion=body.occasion, custom_occasion=custom or None,
        gift_day=body.gift_day, timezone=body.timezone, style=body.style,
        budget_mode=body.budget_mode, floor=floor, tops=tops, classic_amount=amount,
        organizer_uid=user.uid, organizer_first_name=user.first_name,
        organizer_participates=body.organizer_participates,
        member_count=1 if body.organizer_participates else 0, created_at=t)


def invite_text(ex: ExchangeDoc, url: str) -> str:
    """The ready-to-paste group-chat message (C7). It says to open the link in a browser."""
    label = occasion_label(ex.occasion, ex.custom_occasion)
    title = f'"{ex.name}"' if label == "Gift exchange" else f'"{ex.name}" ({label})'
    day = f"{ex.gift_day:%a, %b} {ex.gift_day.day}"
    if ex.budget_mode == "lucky":
        budget = (f"The smallest budget is ${ex.floor}, and we each vote privately "
                  "on how wild it can get.")
    else:
        budget = f"Everyone gives ${ex.classic_amount}."
    return (f"🎁 Join our gift exchange {title} on Corgift! Gift day: {day}. {budget}\n"
            f"Open this link in Safari or Chrome, not inside WeChat or Instagram: {url}")


@router.post("/api/exchanges", response_model=CreateExchangeOut)
def create_exchange(body: CreateExchangeIn, request: Request,
                    user: User = Depends(require_user)):
    st, t = store(request), now(request)
    if not draws_open(t):
        raise TooLate("Corgift wraps up on Dec 3, so new exchanges are closed. Thanks for playing!")
    ex = new_exchange(body, user, t)
    st.bump_user_counter(user.uid, f"create:{t.date().isoformat()}", MAX_NEW_EXCHANGES_PER_DAY)
    organizer = MemberDoc(uid=user.uid, first_name=user.first_name, email=user.email,
                          participates=body.organizer_participates, joined_at=t)
    st.create_exchange(ex, organizer)
    url = f"{APP_URL or str(request.base_url).rstrip('/')}/x/{ex.id}"
    return CreateExchangeOut(exchange_id=ex.id, invite_url=url, invite_text=invite_text(ex, url))


@router.get("/api/exchanges/{exchange_id}/preview", response_model=PreviewOut)
def preview(exchange_id: str, request: Request):
    """What anyone with the invite link sees before signing in (J1). Public."""
    st = store(request)
    return preview_out(load_exchange(st, exchange_id), st.list_members(exchange_id))


def name_in_group(user: User, members: list[MemberDoc]) -> str:
    """The first name, or "Sam R." when someone else here already goes by "Sam".
    (Two Sams joining in the same instant may both stay "Sam": rare and harmless.)"""
    taken = {m.first_name.casefold() for m in members if m.uid != user.uid}
    if user.first_name.casefold() in taken and user.last_initial:
        return f"{user.first_name} {user.last_initial}."
    return user.first_name


@router.post("/api/exchanges/{exchange_id}/join", response_model=ExchangeOut)
def join(exchange_id: str, request: Request, user: User = Depends(require_user)):
    """Join, or come back: joining twice returns the same membership (A6)."""
    st = store(request)
    name = name_in_group(user, st.list_members(exchange_id))
    member = MemberDoc(uid=user.uid, first_name=name, email=user.email,
                       joined_at=now(request))
    st.join(exchange_id, member, MAX_PARTICIPANTS)
    return exchange_view(st, exchange_id, user.uid)


@router.get("/api/exchanges/{exchange_id}", response_model=ExchangeOut)
def get_exchange(exchange_id: str, request: Request, user: User = Depends(require_user)):
    return exchange_view(store(request), exchange_id, user.uid)


@router.put("/api/exchanges/{exchange_id}/vote", response_model=ExchangeOut)
def vote(exchange_id: str, body: VoteIn, request: Request, user: User = Depends(require_user)):
    """The private vibe vote (J2). Ticking nothing is a vote too."""
    def change(ex: ExchangeDoc, m: MemberDoc) -> MemberDoc:
        if ex.status == "drawn":
            raise ExchangeDrawn("The draw already happened, so votes are locked.")
        if ex.budget_mode != "lucky":
            raise NotLucky("Everyone gives the same amount here, so there's no vote.")
        if not m.participates:
            raise NotMember("You're not taking part in this exchange.")
        return m.model_copy(update={"vote": Vote(**body.model_dump())})
    st = store(request)
    st.update_member(exchange_id, user.uid, change)
    return exchange_view(st, exchange_id, user.uid)


@router.put("/api/exchanges/{exchange_id}/personal-date", response_model=ExchangeOut)
def personal_date(exchange_id: str, body: PersonalDateIn, request: Request,
                  user: User = Depends(require_user)):
    """An earlier date this person needs their gift by (Q6). Null clears it."""
    t = now(request)

    def change(ex: ExchangeDoc, m: MemberDoc) -> MemberDoc:
        if ex.status == "drawn":
            raise ExchangeDrawn("Dates are locked after the draw.")
        if not m.participates:
            raise NotMember("You're not taking part in this exchange.")
        value = body.personal_date
        if value is not None:
            check_gift_day(value, ex.timezone, t)
            if value > ex.gift_day:
                raise Invalid("Your date must be on or before the group's gift day.")
            if value == ex.gift_day:
                value = None            # same as the group's day: nothing to store
        return m.model_copy(update={"personal_date": value})
    st = store(request)
    st.update_member(exchange_id, user.uid, change)
    return exchange_view(st, exchange_id, user.uid)


@router.delete("/api/exchanges/{exchange_id}/members/{ref}", response_model=ExchangeOut)
def remove_member(exchange_id: str, ref: str, request: Request,
                  user: User = Depends(require_user)):
    """The organizer removes someone before the draw (D5). They can't rejoin."""
    st = store(request)
    ex = load_exchange(st, exchange_id)
    if ex.organizer_uid != user.uid:
        raise NotOrganizer("Only the organizer can remove people.")
    target = next((m for m in st.list_members(exchange_id)
                   if member_ref(exchange_id, m.uid) == ref), None)
    if target is None:
        raise NotMember("That person isn't in this exchange.")
    if target.uid == user.uid:
        raise Invalid("You can't remove yourself. You can start a new exchange instead.")
    st.remove_member(exchange_id, target.uid)
    return exchange_view(st, exchange_id, user.uid)
```

- [ ] **Step 6: Run the tests**

```bash
.venv/bin/python -m pytest tests/test_exchanges.py -q
scripts/check.sh
```

Expected: `40 passed`, then `412 passed` and `All checks passed.` (`test_every_api_route_requires_sign_in` now also covers the new routes: only `/api/meta` and the preview are public.)

- [ ] **Step 7: Check it by hand**

Start the app (`.venv/bin/python -m uvicorn src.main:app --reload`, memory store), then:

```bash
curl -s localhost:8000/api/meta | head -c 300          # expect 16 personas, 7 occasions
curl -s localhost:8000/api/exchanges/nope/preview       # expect {"error":{"code":"NOT_FOUND",...}}
curl -s -X POST localhost:8000/api/exchanges            # expect {"error":{"code":"UNAUTHORIZED",...}}
```

The signed-in flow is checked in the browser at S1, once C's create and join pages are in.

- [ ] **Step 8: Commit**

Add to the `AGENTS.md` code map:

```markdown
| `src/views.py` | Builds every exchange response and every public card (`card_out`, `shared_card_out`); the privacy rules live here | A |
| `src/routes/exchanges.py` | Meta, ladders, create, preview, join, view, vote, personal date, remove, draw | A |
| `tests/helpers.py` | API test shortcuts: create, join, vote, finish_quiz, ready_group, draw | A |
```

```bash
git add src/views.py src/routes/exchanges.py tests/helpers.py tests/test_exchanges.py AGENTS.md
git commit -m "Add exchange endpoints: create, preview, join, view, private vote, personal date, remove"
git push -u origin HEAD
```

Tell B and D in the team chat: public cards come only from `src.views` (`from src.views import card_out, shared_card_out`); B uses `shared_card_out` for `QuizOut.card` and `MyCardOut`, D uses it for `GET /api/cards/{card_id}` and `/c/{card_id}`. Neither writes its own builder.

---

### Task A5: The draw (P0, ~45 min)

`POST /api/exchanges/{id}/draw` runs one plan inside `store.draw`, which is one transaction: nobody can join, vote or be removed halfway through it.

The plan, in order:
1. organizer only (`NOT_ORGANIZER`); already drawn → the route answers 200 with the existing result (double tap);
2. `TOO_LATE` from the end of Dec 2 PT, and `TOO_LATE` once the gift day has come in the exchange's zone (**DEFAULT**: drawing on or after the gift day would open every reveal at once);
3. participants = members with `participates` (an opted-out organizer is left out); at least 3 (`TOO_FEW_PARTICIPANTS`);
4. **the draw waits for everyone** (section 7): every participant has `quiz.done`, and in Lucky Draw a vote (ticking nothing counts). Otherwise `NOT_EVERYONE_FINISHED`, and the message names them ("Still waiting for Sam and Lee to finish voting and the quiz…");
5. Lucky Draw: `choose_ladder` over the votes. A ladder → `build_tiers` + `build_pile` (tickets). No shared ladder → Classic at the floor: `draw_amount = floor`, no tickets. Classic exchange: `draw_amount = classic_amount`;
6. `assign_loop` over the participants; each gets `in_draw`, `recipient_uid` and (Classic) `amount`;
7. a personal date that is already today or past falls back to the group's gift day;
8. randomness comes from `app.state.rng` (`random.SystemRandom()` in production).

The plan has no side effects (no email, no model call), because Firestore may run it more than once.

**Files:**
- Create: `src/domain/draw_plan.py`
- Modify: `src/routes/exchanges.py` (append)
- Test: `tests/test_draw_route.py`

- [ ] **Step 1: Write the failing test, `tests/test_draw_route.py`**

```python
"""POST /api/exchanges/{id}/draw: rules, ladder choice, tiers, the loop, and the lock."""
from datetime import datetime, timezone

import pytest

from src.domain.dates import DRAW_DEADLINE
from src.schemas import member_ref
from tests.fakes import user_headers
from tests.helpers import create, draw, finish_quiz, join, ready_group, vote

ORG = user_headers("org")


def error_code(answer) -> str:
    return answer.json()["error"]["code"]


def post_draw(client, ex_id, uid="org"):
    return client.post(f"/api/exchanges/{ex_id}/draw", headers=user_headers(uid))


def test_only_the_organizer_draws(client, store):
    ex_id = ready_group(client, store)
    assert error_code(post_draw(client, ex_id, "amy")) == "NOT_ORGANIZER"


def test_a_draw_needs_three_people(client, store):
    ex_id = ready_group(client, store, uids=("org", "amy"))
    assert error_code(post_draw(client, ex_id)) == "TOO_FEW_PARTICIPANTS"


def test_the_draw_waits_for_everyone(client, store):
    ex_id = ready_group(client, store)
    join(client, ex_id, "sam")                      # joined, nothing else
    join(client, ex_id, "lee")
    vote(client, ex_id, "lee", "chill")             # voted, quiz not done
    answer = post_draw(client, ex_id)
    assert error_code(answer) == "NOT_EVERYONE_FINISHED"
    assert "Sam and Lee" in answer.json()["error"]["message"]
    for uid in ("sam", "lee"):
        client.delete(f"/api/exchanges/{ex_id}/members/{member_ref(ex_id, uid)}", headers=ORG)
    assert post_draw(client, ex_id).status_code == 200


def test_lucky_draw_takes_the_wildest_ladder_everyone_ticked(client, store):
    ex_id = ready_group(client, store, ladders=("chill", "spicy"))
    view = draw(client, ex_id)
    assert view["status"] == "drawn" and view["ladder"] == "spicy"
    assert view["tiers"] == [{"name": "golden", "amount": 100, "count": 1},
                             {"name": "puppy", "amount": 20, "count": 3}]
    assert view["tickets_left"] == 4 and view["draw_amount"] is None
    assert view["me"]["in_draw"] and view["me"]["ticket"] is None and view["me"]["amount"] is None
    assert len(store.list_tickets(ex_id)) == 4


def test_no_shared_ladder_means_classic_at_the_floor(client, store):
    ex_id = ready_group(client, store, ladders=("wild",))
    vote(client, ex_id, "cal")                       # Cal ticked nothing
    view = draw(client, ex_id)
    assert (view["ladder"], view["draw_amount"], view["tiers"]) == ("classic", 20, None)
    assert view["tickets_left"] is None and view["me"]["amount"] == 20
    assert store.list_tickets(ex_id) == []


def test_classic_exchange_gives_everyone_the_fixed_amount(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=40)
    view = draw(client, ex_id)
    assert (view["ladder"], view["draw_amount"]) == ("classic", 40)
    assert all(m.amount == 40 for m in store.list_members(ex_id))


def test_the_draw_makes_one_loop(client, store):
    ex_id = ready_group(client, store, uids=("org", "amy", "ben", "cal", "dee"))
    draw(client, ex_id)
    loop = {m.uid: m.recipient_uid for m in store.list_members(ex_id)}
    assert sorted(loop.values()) == sorted(loop)
    assert all(giver != got and loop[got] != giver for giver, got in loop.items())


def test_a_double_tap_draws_once(client, store):
    ex_id = ready_group(client, store)
    first = draw(client, ex_id)
    tickets = store.list_tickets(ex_id)
    loop = {m.uid: m.recipient_uid for m in store.list_members(ex_id)}
    second = draw(client, ex_id)
    assert second["tiers"] == first["tiers"] and store.list_tickets(ex_id) == tickets
    assert {m.uid: m.recipient_uid for m in store.list_members(ex_id)} == loop


def test_nothing_changes_after_the_draw(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    amy = user_headers("amy")
    assert error_code(client.post(f"/api/exchanges/{ex_id}/join",
                                  headers=user_headers("late"))) == "EXCHANGE_DRAWN"
    assert error_code(client.put(f"/api/exchanges/{ex_id}/vote", json={},
                                 headers=amy)) == "EXCHANGE_DRAWN"
    assert error_code(client.put(f"/api/exchanges/{ex_id}/personal-date",
                                 json={"personal_date": None}, headers=amy)) == "EXCHANGE_DRAWN"
    assert error_code(client.delete(f"/api/exchanges/{ex_id}/members/{member_ref(ex_id, 'amy')}",
                                    headers=ORG)) == "EXCHANGE_DRAWN"
    assert client.get(f"/api/exchanges/{ex_id}/preview").json()["status"] == "drawn"


def test_draws_close_at_the_end_of_dec_2_pt(client, store, clock):
    ex_id = ready_group(client, store, gift_day="2026-12-12")
    clock.set(DRAW_DEADLINE)
    assert error_code(post_draw(client, ex_id)) == "TOO_LATE"


def test_no_draw_once_the_gift_day_came(client, store, clock):
    ex_id = ready_group(client, store)
    clock.set(datetime(2026, 11, 20, 13, 0, tzinfo=timezone.utc))
    assert error_code(post_draw(client, ex_id)) == "TOO_LATE"


def test_a_personal_date_that_passed_falls_back_to_the_gift_day(client, store, clock):
    ex_id = ready_group(client, store)
    client.put(f"/api/exchanges/{ex_id}/personal-date", json={"personal_date": "2026-11-10"},
               headers=user_headers("amy"))
    clock.set(datetime(2026, 11, 10, 20, 0, tzinfo=timezone.utc))
    draw(client, ex_id)
    assert store.get_member(ex_id, "amy").personal_date is None


def test_an_organizer_who_opted_out_is_not_drawn(client, store):
    ex_id = create(client, organizer_participates=False)
    for uid in ("amy", "ben", "cal"):
        join(client, ex_id, uid)
        vote(client, ex_id, uid, "chill")
        finish_quiz(store, ex_id, uid)
    view = draw(client, ex_id)
    assert view["me"]["in_draw"] is False and view["member_count"] == 3
    assert "org" not in {m.recipient_uid for m in store.list_members(ex_id)}


@pytest.mark.parametrize("n", [3, 9, 11, 16])
def test_one_ticket_per_person_at_every_size(client, store, n):
    uids = ["org"] + [f"u{i}" for i in range(n - 1)]
    ex_id = ready_group(client, store, uids=uids, ladders=("wild",))
    view = draw(client, ex_id)
    assert len(store.list_tickets(ex_id)) == n == view["tickets_left"]
    assert sum(t["count"] for t in view["tiers"]) == n
```

- [ ] **Step 2: Run it to see it fail**

```bash
git checkout main && git pull && git checkout -b <your-name>/a5-draw
.venv/bin/python -m pytest tests/test_draw_route.py -q
```

Expected: most tests fail with `AssertionError` (no draw route yet: `NOT_FOUND`); `test_nothing_changes_after_the_draw` fails at the draw helper.

- [ ] **Step 3: Implement the plan, `src/domain/draw_plan.py`**

```python
"""The draw as one plan that store.draw() runs atomically: check the rules, then pick the
ladder, build the tiers and the pile, assign the loop and lock the group, all at once.

No side effects here (no email, no model call): Firestore may run it more than once.
"""
from __future__ import annotations

import random
from datetime import datetime

from ..errors import (ExchangeDrawn, NotEveryoneFinished, NotOrganizer, TooFewParticipants,
                      TooLate)
from ..models import ExchangeDoc, MemberDoc, TicketDoc, TierView
from ..store.base import DrawResult
from .dates import draws_open, local_today
from .draw import (MAX_PARTICIPANTS, MIN_PARTICIPANTS, assign_loop, build_pile, build_tiers,
                   choose_ladder)


def name_list(names: list[str]) -> str:
    """"Sam", "Sam and Lee", "Sam, Lee and Kai"."""
    return names[0] if len(names) == 1 else f"{', '.join(names[:-1])} and {names[-1]}"


def plan_draw(ex: ExchangeDoc, members: list[MemberDoc], caller_uid: str, now: datetime,
              rng: random.Random) -> DrawResult:
    lucky = ex.budget_mode == "lucky"
    if ex.organizer_uid != caller_uid:
        raise NotOrganizer("Only the organizer can start the draw.")
    if ex.status == "drawn":
        raise ExchangeDrawn("The draw already happened.")
    if not draws_open(now):
        raise TooLate("Draws closed at the end of Dec 2, when Corgift wrapped up.")
    today = local_today(ex.timezone, now)
    if ex.gift_day <= today:
        raise TooLate("The gift day has already come. Start a new exchange with a later date.")
    people = [m for m in members if m.participates]
    if len(people) < MIN_PARTICIPANTS:
        raise TooFewParticipants(f"You need at least {MIN_PARTICIPANTS} people to draw.")
    if len(people) > MAX_PARTICIPANTS:
        raise TooFewParticipants(f"A draw holds at most {MAX_PARTICIPANTS} people.")
    waiting = [m.first_name for m in people
               if not m.quiz.done or (lucky and m.vote is None)]
    if waiting:
        steps = "voting and the quiz" if lucky else "the quiz"
        raise NotEveryoneFinished(f"Still waiting for {name_list(waiting)} to finish {steps}. "
                                  "Remind them in the group chat, or remove them.")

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

    loop = assign_loop([m.uid for m in people], rng)
    updated = []
    for m in members:
        if not m.participates:
            updated.append(m)
            continue
        # A personal date that is already today or past falls back to the group's day.
        personal = m.personal_date if m.personal_date and m.personal_date > today else None
        updated.append(m.model_copy(update={
            "in_draw": True, "recipient_uid": loop[m.uid], "amount": amount,
            "personal_date": personal}))
    drawn = ex.model_copy(update={"status": "drawn", "drawn_at": now, "ladder": ladder,
                                  "tiers": tiers, "draw_amount": amount})
    return DrawResult(exchange=drawn, members=updated, tickets=tickets)
```

- [ ] **Step 4: Add the route to `src/routes/exchanges.py`**

Append to the end of the file (the imports sit inside the block so it is added as one piece; ruff here doesn't flag them):

```python


# The draw (Task A5). Imports sit here so this block can be added as one piece.
from ..domain.draw_plan import plan_draw  # noqa: E402
from .common import rng  # noqa: E402


@router.post("/api/exchanges/{exchange_id}/draw", response_model=ExchangeOut)
def draw(exchange_id: str, request: Request, user: User = Depends(require_user)):
    """Lock the group, pick the ladder, build the pile and assign the loop, all at once."""
    st, t, r = store(request), now(request), rng(request)
    try:
        st.draw(exchange_id, lambda ex, members: plan_draw(ex, members, user.uid, t, r))
    except ExchangeDrawn:
        pass    # a double tap or a retry: show the result that is already there
    return exchange_view(st, exchange_id, user.uid)
```

- [ ] **Step 5: Run the tests**

```bash
.venv/bin/python -m pytest tests/test_draw_route.py -q
scripts/check.sh
```

Expected: `17 passed`, then `429 passed` and `All checks passed.`

- [ ] **Step 6: Commit**

Add to the `AGENTS.md` code map:

```markdown
| `src/domain/draw_plan.py` | The draw as one atomic plan: rules, ladder, tiers, pile, loop | A |
```

```bash
git add src/domain/draw_plan.py src/routes/exchanges.py tests/test_draw_route.py AGENTS.md
git commit -m "Add the draw: waits for everyone, picks the ladder, builds the pile and one gift loop, once"
git push -u origin HEAD
```

---

### Task A6: The ticket pile (P0, ~25 min)

`GET /api/exchanges/{id}/pile` returns positions and taken flags only, plus the caller's own ticket. `POST /api/exchanges/{id}/pile/{index}` gives that ticket to the caller in one transaction (`store.pick_ticket`): `TICKET_TAKEN` if someone got there first, `ALREADY_HAS_TICKET` for a second ticket. Tapping your own ticket again (a double tap or a retry) returns it again. Picks write only the ticket and the member, never the exchange document; "tickets left" is counted from the tickets.

**Files:**
- Modify: `src/routes/tickets.py` (replaces the stub)
- Test: `tests/test_tickets.py`

- [ ] **Step 1: Write the failing test, `tests/test_tickets.py`**

```python
"""The ticket pile and picking a ticket (T3, T5, T7)."""
from tests.fakes import user_headers
from tests.helpers import draw, ready_group


def error_code(answer) -> str:
    return answer.json()["error"]["code"]


def pile(client, ex_id, uid):
    return client.get(f"/api/exchanges/{ex_id}/pile", headers=user_headers(uid))


def pick(client, ex_id, uid, index):
    return client.post(f"/api/exchanges/{ex_id}/pile/{index}", headers=user_headers(uid))


def test_no_pile_before_the_draw_or_in_classic(client, store):
    ex_id = ready_group(client, store)
    assert error_code(pile(client, ex_id, "amy")) == "NOT_DRAWN"
    classic = ready_group(client, store, budget_mode="classic", classic_amount=30)
    draw(client, classic)
    assert error_code(pile(client, classic, "amy")) == "NOT_LUCKY"
    assert error_code(pick(client, classic, "amy", 0)) == "NOT_LUCKY"


def test_only_members_see_the_pile(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    assert error_code(pile(client, ex_id, "stranger")) == "NOT_MEMBER"
    assert error_code(pick(client, ex_id, "stranger", 0)) == "NOT_MEMBER"


def test_the_pile_shows_positions_and_taken_flags_only(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    answer = pile(client, ex_id, "amy").json()
    assert answer["mine"] is None
    assert [set(t) for t in answer["tickets"]] == [{"index", "taken"}] * 4
    assert "amount" not in pile(client, ex_id, "amy").text


def test_picking_a_ticket(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    before = store.get_exchange(ex_id)
    ticket = pick(client, ex_id, "amy", 2).json()
    assert set(ticket) == {"tier", "amount"}
    assert store.get_exchange(ex_id) == before          # picks never write the exchange
    mine = pile(client, ex_id, "amy").json()
    assert mine["mine"] == ticket and mine["tickets"][2]["taken"]
    view = client.get(f"/api/exchanges/{ex_id}", headers=user_headers("amy")).json()
    assert view["tickets_left"] == 3 and view["me"]["ticket"] == ticket
    assert view["me"]["amount"] == ticket["amount"]


def test_tapping_your_own_ticket_again_gives_it_back(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    first = pick(client, ex_id, "amy", 1).json()
    assert pick(client, ex_id, "amy", 1).json() == first
    assert error_code(pick(client, ex_id, "amy", 0)) == "ALREADY_HAS_TICKET"


def test_a_taken_ticket_is_refused(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    pick(client, ex_id, "amy", 0)
    answer = pick(client, ex_id, "ben", 0)
    assert answer.status_code == 409 and error_code(answer) == "TICKET_TAKEN"
    assert error_code(pick(client, ex_id, "ben", 99)) == "NOT_FOUND"


def test_everyone_picks_and_the_pile_matches_the_tiers(client, store):
    uids = ("org", "amy", "ben", "cal", "dee", "eve")
    ex_id = ready_group(client, store, uids=uids, ladders=("wild",))
    view = draw(client, ex_id)
    amounts = sorted(pick(client, ex_id, uid, i).json()["amount"] for i, uid in enumerate(uids))
    assert amounts == sorted(t["amount"] for t in view["tiers"] for _ in range(t["count"]))
    after = client.get(f"/api/exchanges/{ex_id}", headers=user_headers("org")).json()
    assert after["tickets_left"] == 0
```

- [ ] **Step 2: Run it to see it fail**

```bash
git checkout main && git pull && git checkout -b <your-name>/a6-tickets
.venv/bin/python -m pytest tests/test_tickets.py -q
```

Expected: `7 failed` with `AssertionError` (the pile routes don't exist yet and answer `NOT_FOUND`).

- [ ] **Step 3: Implement `src/routes/tickets.py`**

Replace the stub with:

```python
"""Draw-night endpoints: the ticket pile, picking a ticket (A6), the mystery recipient (A7)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from ..auth import User, require_user
from ..errors import AlreadyHasTicket, NotDrawn, NotLucky, NotMember
from ..schemas import PileOut, PileTicket, TicketOut
from .common import load_exchange, load_member, now, store

router = APIRouter()


@router.get("/api/exchanges/{exchange_id}/pile", response_model=PileOut)
def pile(exchange_id: str, request: Request, user: User = Depends(require_user)):
    """The face-down pile: positions and taken flags only, plus the caller's own ticket."""
    st = store(request)
    ex = load_exchange(st, exchange_id)
    me = load_member(st, exchange_id, user.uid)
    if ex.status != "drawn":
        raise NotDrawn("The organizer hasn't drawn yet.")
    if not ex.tiers:
        raise NotLucky("Everyone gives the same amount here, so there are no tickets.")
    if not me.in_draw:
        raise NotMember("You're not in this draw.")
    return PileOut(tickets=[PileTicket(index=t.index, taken=t.holder_uid is not None)
                            for t in st.list_tickets(exchange_id)],
                   mine=me.ticket)


@router.post("/api/exchanges/{exchange_id}/pile/{index}", response_model=TicketOut)
def pick(exchange_id: str, index: int, request: Request, user: User = Depends(require_user)):
    """Take ticket `index`. The one you tap is the one you get (T3); one per person."""
    st = store(request)
    try:
        ticket = st.pick_ticket(exchange_id, user.uid, index, now(request))
    except AlreadyHasTicket:
        # The same ticket tapped twice (double tap or retry) gives it back again.
        ticket = next((t for t in st.list_tickets(exchange_id)
                       if t.index == index and t.holder_uid == user.uid), None)
        if ticket is None:
            raise
    return TicketOut(tier=ticket.tier, amount=ticket.amount)
```

- [ ] **Step 4: Run the tests**

```bash
.venv/bin/python -m pytest tests/test_tickets.py -q
scripts/check.sh
```

Expected: `7 passed`, then `436 passed` and `All checks passed.`

- [ ] **Step 5: Commit**

Add to the `AGENTS.md` code map:

```markdown
| `src/routes/tickets.py` | Ticket pile, picking a ticket, the mystery recipient | A |
```

```bash
git add src/routes/tickets.py tests/test_tickets.py AGENTS.md
git commit -m "Add the ticket pile: one ticket per person, the one you tap is yours, amounts only to the holder"
git push -u origin HEAD
```

---

### Task A7: The mystery recipient (P0, ~30 min)

`GET /api/exchanges/{id}/recipient` returns `RecipientOut`: the recipient's persona type (image and name), Lofi's summary, three hints and the avoid line from their `Profile`, the giver's amount, the due date (the recipient's earlier personal date, or the gift day), the style, and `name`, which stays `null` until `name_reveal_at`. It never carries the recipient's uid, ref, personal line, MBTI, zodiac or card. A Lucky Draw giver without a ticket gets `NO_AMOUNT_YET`.

**Files:**
- Modify: `src/views.py` (append), `src/routes/tickets.py` (append)
- Test: `tests/test_recipient.py`

- [ ] **Step 1: Write the failing test, `tests/test_recipient.py`**

```python
"""GET /api/exchanges/{id}/recipient: the mystery recipient (H1, H2, H4)."""
from datetime import datetime, timezone

from tests.fakes import user_headers
from tests.helpers import draw, finish_quiz, ready_group

AMY = user_headers("amy")


def error_code(answer) -> str:
    return answer.json()["error"]["code"]


def recipient(client, ex_id, headers=AMY):
    return client.get(f"/api/exchanges/{ex_id}/recipient", headers=headers)


def test_no_recipient_before_the_draw(client, store):
    ex_id = ready_group(client, store)
    assert error_code(recipient(client, ex_id)) == "NOT_DRAWN"


def test_lucky_giver_picks_a_ticket_first(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    assert error_code(recipient(client, ex_id)) == "NO_AMOUNT_YET"
    ticket = client.post(f"/api/exchanges/{ex_id}/pile/0", headers=AMY).json()
    answer = recipient(client, ex_id).json()
    assert answer["amount"] == ticket["amount"]


def test_the_mystery_recipient(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=40)
    draw(client, ex_id)
    got = store.get_member(ex_id, "amy").recipient_uid
    finish_quiz(store, ex_id, got, persona="iced_coffee_era")
    answer = recipient(client, ex_id).json()
    assert answer["persona"] == {"type": "iced_coffee_era", "persona_name": "Iced Coffee Era",
                                 "image_url": "/static/img/personas/iced_coffee_era.webp"}
    assert len(answer["hints"]) == 3 and answer["avoid"] == ["peanuts"]
    assert answer["summary"].startswith("Always training")
    assert (answer["amount"], answer["due_date"], answer["style"]) == (40, "2026-11-20",
                                                                       "in_person")
    assert answer["name"] is None
    assert answer["name_reveal_at"] == "2026-11-20T13:00:00Z"


def test_the_name_shows_at_the_name_reveal(client, store, clock):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=40)
    draw(client, ex_id)
    got = store.get_member(ex_id, "amy").recipient_uid
    clock.set(datetime(2026, 11, 20, 12, 59, tzinfo=timezone.utc))
    assert recipient(client, ex_id).json()["name"] is None
    clock.set(datetime(2026, 11, 20, 13, 0, tzinfo=timezone.utc))
    assert recipient(client, ex_id).json()["name"] == got.title()


def test_mailing_names_come_7_days_early(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=40,
                        style="mailing")
    draw(client, ex_id)
    assert recipient(client, ex_id).json()["name_reveal_at"] == "2026-11-13T13:00:00Z"


def test_the_due_date_is_the_recipients_earlier_date(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=40)
    for uid in ("org", "amy", "ben", "cal"):
        client.put(f"/api/exchanges/{ex_id}/personal-date", json={"personal_date": "2026-11-15"},
                   headers=user_headers(uid))
    draw(client, ex_id)
    answer = recipient(client, ex_id).json()
    assert answer["due_date"] == "2026-11-15"
    assert answer["name_reveal_at"] == "2026-11-15T13:00:00Z"


def test_the_recipient_view_holds_nothing_identifying(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=40)
    draw(client, ex_id)
    got = store.get_member(ex_id, "amy").recipient_uid
    text = recipient(client, ex_id).text
    for secret in (got, f"card-{got}", f"personal line of {got}", f"raw answer of {got}",
                   "ENFP", "Leo", "@example.com"):
        assert secret not in text
```

- [ ] **Step 2: Run it to see it fail**

```bash
git checkout main && git pull && git checkout -b <your-name>/a7-recipient
.venv/bin/python -m pytest tests/test_recipient.py -q
```

Expected: `7 failed` with `AssertionError` or `KeyError` (the route doesn't exist yet and answers `NOT_FOUND`).

- [ ] **Step 3: Append the view to `src/views.py`**

Append to the end of the file:

```python


# The giver's view of their mystery recipient (Task A7).
from datetime import datetime  # noqa: E402

from .catalog import BROAD_KEYS  # noqa: E402
from .domain.dates import name_reveal_at  # noqa: E402
from .models import Profile  # noqa: E402
from .schemas import RecipientOut  # noqa: E402

# Only used if a recipient somehow has no profile: the draw waits for every quiz.
_NO_PROFILE = Profile(
    type=BROAD_KEYS[0], personal_line="",
    summary="Sunny and easy to please: think fun, cozy crowd-pleasers.",
    hints=["Loves a good hangout", "Into cozy things", "Happy with something fun"],
    traits=[], avoid=[])


def recipient_out(ex: ExchangeDoc, giver: MemberDoc, recipient: MemberDoc,
                  now: datetime) -> RecipientOut:
    """Persona type, Lofi's summary, hints and avoid line, the amount and the due date.
    Never the recipient's uid, personal line, MBTI, zodiac or card. The name only once
    the name reveal time has passed (H4)."""
    profile = recipient.profile or _NO_PROFILE
    due = due_date(ex.gift_day, recipient.personal_date)
    reveal_at = name_reveal_at(due, ex.style, ex.timezone, ex.drawn_at)
    return RecipientOut(
        persona=persona_face(profile.type), summary=profile.summary, hints=profile.hints,
        avoid=profile.avoid, amount=giver.amount, due_date=due, style=ex.style,
        name=recipient.first_name if now >= reveal_at else None, name_reveal_at=reveal_at)
```

- [ ] **Step 4: Append the route to `src/routes/tickets.py`**

Append to the end of the file:

```python


# The mystery recipient (Task A7).
from ..errors import NoAmountYet  # noqa: E402
from ..schemas import RecipientOut  # noqa: E402
from ..views import recipient_out  # noqa: E402


@router.get("/api/exchanges/{exchange_id}/recipient", response_model=RecipientOut)
def recipient(exchange_id: str, request: Request, user: User = Depends(require_user)):
    """Who the caller gives to, as a mystery persona (H1, H2)."""
    st = store(request)
    ex = load_exchange(st, exchange_id)
    me = load_member(st, exchange_id, user.uid)
    if ex.status != "drawn":
        raise NotDrawn("The organizer hasn't drawn yet.")
    if not me.in_draw or me.recipient_uid is None:
        raise NotMember("You're not in this draw.")
    if me.amount is None:
        raise NoAmountYet("Pick your ticket first: it sets how much you'll spend.")
    them = st.get_member(exchange_id, me.recipient_uid)
    if them is None:
        raise NotMember("Your recipient is missing. Tell the team, please.")
    return recipient_out(ex, me, them, now(request))
```

- [ ] **Step 5: Run the tests**

```bash
.venv/bin/python -m pytest tests/test_recipient.py -q
scripts/check.sh
```

Expected: `7 passed`, then `443 passed` and `All checks passed.`

- [ ] **Step 6: Commit**

```bash
git add src/views.py src/routes/tickets.py tests/test_recipient.py
git commit -m "Add the mystery recipient: persona type, Lofi's notes, amount and due date; name only at the name reveal"
git push -u origin HEAD
```

---

### Task A8: My exchanges (P0, ~15 min)

`GET /api/me/exchanges` lists every exchange the caller is in, newest first, from `users/{uid}/memberships`. A removed member's membership is deleted by the store, so the exchange leaves their list.

**Files:**
- Modify: `src/routes/me.py` (replaces the stub)
- Test: `tests/test_me.py`

- [ ] **Step 1: Write the failing test, `tests/test_me.py`**

```python
"""GET /api/me/exchanges."""
from datetime import datetime, timezone

from src.schemas import member_ref
from tests.fakes import user_headers
from tests.helpers import create, join


def test_my_exchanges_newest_first(client, clock):
    first = create(client, "org", name="Dorm")
    clock.set(datetime(2026, 11, 8, 21, 0, tzinfo=timezone.utc))
    second = create(client, "amy", name="Club", occasion="christmas", gift_day="2026-12-12")
    join(client, second, "org")
    mine = client.get("/api/me/exchanges", headers=user_headers("org")).json()
    assert [(e["exchange_id"], e["role"]) for e in mine] == [(second, "member"),
                                                             (first, "organizer")]
    assert mine[0] == {"exchange_id": second, "name": "Club", "occasion_label": "Christmas",
                       "gift_day": "2026-12-12", "status": "open", "role": "member"}


def test_removed_exchanges_leave_the_list(client):
    ex_id = create(client)
    join(client, ex_id, "amy")
    client.delete(f"/api/exchanges/{ex_id}/members/{member_ref(ex_id, 'amy')}",
                  headers=user_headers("org"))
    assert client.get("/api/me/exchanges", headers=user_headers("amy")).json() == []
```

- [ ] **Step 2: Run it to see it fail**

```bash
git checkout main && git pull && git checkout -b <your-name>/a8-my-exchanges
.venv/bin/python -m pytest tests/test_me.py -q
```

Expected: `2 failed` (the route answers `NOT_FOUND`, so the list comparisons fail).

- [ ] **Step 3: Implement `src/routes/me.py`**

Replace the stub with:

```python
"""The signed-in person's own list of exchanges (Task A8)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from ..auth import User, require_user
from ..catalog import occasion_label
from ..schemas import MyExchangeOut
from .common import store

router = APIRouter()


@router.get("/api/me/exchanges", response_model=list[MyExchangeOut])
def my_exchanges(request: Request, user: User = Depends(require_user)):
    """Every exchange the caller is in, newest first."""
    st = store(request)
    out = []
    for m in st.list_memberships(user.uid):
        ex = st.get_exchange(m.exchange_id)
        if ex is None:
            continue
        out.append(MyExchangeOut(
            exchange_id=ex.id, name=ex.name,
            occasion_label=occasion_label(ex.occasion, ex.custom_occasion),
            gift_day=ex.gift_day, status=ex.status, role=m.role))
    return out
```

- [ ] **Step 4: Run the tests**

```bash
.venv/bin/python -m pytest tests/test_me.py -q
scripts/check.sh
```

Expected: `2 passed`, then `445 passed` and `All checks passed.`

- [ ] **Step 5: Commit**

Add to the `AGENTS.md` code map:

```markdown
| `src/routes/me.py` | `GET /api/me/exchanges`: the caller's exchanges | A |
```

```bash
git add src/routes/me.py tests/test_me.py AGENTS.md
git commit -m "Add my exchanges: every exchange I'm in, newest first"
git push -u origin HEAD
```

---

### Task A9: Privacy tests (P0, ~40 min)

`tests/test_privacy.py` enforces the privacy rules (overview section 6.2) two ways. First, every response model in `src/schemas.py`, field by field: forbidden names (`uid`, `email`, `recipient_uid`, `holder_uid`, raw answers, …) never appear; the giver's view holds no personal line, MBTI, zodiac or card id; other members appear only as name, ref and flags; private fields of `ExchangeOut` sit under `me.`. Second, a 4-person exchange end to end: no response to anyone carries another person's uid, email, vote, ticket, recipient, card or quiz answers, and nobody's recipient has a name yet. The code already passes it; this task locks it in.

**Files:**
- Test: `tests/test_privacy.py`

- [ ] **Step 1: Write the test, `tests/test_privacy.py`**

```python
"""The privacy rules (plan overview, section 6.2), checked two ways:

1. Every response model in src/schemas.py, field by field: forbidden names never appear.
2. A 4-person exchange end to end: no response to anyone carries another person's uid,
   email, vote, ticket, recipient, card or quiz answers.

If this fails after you add a field, don't loosen the test: ask the team first.
"""
import json
import typing

import pytest
from pydantic import BaseModel

from src import schemas
from tests.fakes import user_headers
from tests.helpers import create, finish_quiz, join, vote

# Never in any response, to anyone.
NEVER = {"uid", "email", "recipient_uid", "holder_uid", "removed_uids", "organizer_uid",
         "turns", "profile", "traits", "counters", "llm_calls", "emails_sent", "giver_uid"}
# Never in the giver's view of their recipient (rule 3).
NOT_FOR_GIVERS = {"personal_line", "mbti", "zodiac", "card_id", "card", "ref", "ticket",
                  "vote", "personal_date"}
# Private to their owner: inside ExchangeOut they may only sit under "me." (rules 1, 2).
OWN_ONLY = {"vote", "ticket", "amount", "personal_date", "card", "due_date"}


def response_models() -> list[type[BaseModel]]:
    out = []
    for name in dir(schemas):
        obj = getattr(schemas, name)
        if (isinstance(obj, type) and issubclass(obj, BaseModel) and obj.__module__ ==
                schemas.__name__ and not name.endswith("In")):
            out.append(obj)
    return out


def field_paths(model: type[BaseModel], prefix: str = "") -> list[str]:
    """Every field of a model and of the models inside it, as dotted paths."""
    paths = []
    for name, info in model.model_fields.items():
        path = f"{prefix}{name}"
        paths.append(path)
        for inner in nested_models(info.annotation):
            paths += field_paths(inner, f"{path}.")
    return paths


def nested_models(annotation) -> list[type[BaseModel]]:
    if isinstance(annotation, type) and issubclass(annotation, BaseModel):
        return [annotation]
    return [m for arg in typing.get_args(annotation) for m in nested_models(arg)]


@pytest.mark.parametrize("model", response_models(), ids=lambda m: m.__name__)
def test_no_response_model_carries_a_forbidden_field(model):
    leaves = {p.rsplit(".", 1)[-1] for p in field_paths(model)}
    assert not leaves & NEVER, f"{model.__name__} has {leaves & NEVER}"


def test_the_giver_view_holds_only_the_persona_type_and_lofis_notes():
    leaves = {p.rsplit(".", 1)[-1] for p in field_paths(schemas.RecipientOut)}
    assert not leaves & NOT_FOR_GIVERS
    assert set(schemas.PersonaFace.model_fields) == {"type", "persona_name", "image_url"}


def test_other_members_are_only_name_ref_and_flags():
    assert set(schemas.MemberSummary.model_fields) == {
        "ref", "first_name", "is_me", "is_organizer", "voted", "quiz_done", "in_draw"}
    assert set(schemas.PileTicket.model_fields) == {"index", "taken"}


def test_private_fields_of_the_exchange_view_sit_under_me():
    for path in field_paths(schemas.ExchangeOut):
        leaf = path.rsplit(".", 1)[-1]
        if leaf in OWN_ONLY:
            assert path.startswith(("me.", "tiers.")), path


# ── End to end ──────────────────────────────────────────────────────────────

PEOPLE = {"uid-lily-7k": "Lily", "uid-mia-3q": "Mia", "uid-noah-9z": "Noah", "uid-ava-5w": "Ava"}
TICKS = {"uid-lily-7k": ("chill", "spicy", "wild"), "uid-mia-3q": ("chill", "spicy"),
         "uid-noah-9z": ("chill", "spicy", "wild"), "uid-ava-5w": ("spicy", "chill")}


def headers(uid: str) -> dict:
    return user_headers(uid, PEOPLE[uid], f"{PEOPLE[uid].lower()}.secret@example.com")


def walk(value, path=""):
    yield path, value
    if isinstance(value, dict):
        for k, v in value.items():
            yield from walk(v, f"{path}.{k}" if path else k)
    elif isinstance(value, list):
        for v in value:
            yield from walk(v, path)


def test_four_people_see_only_what_is_theirs(client, store):
    seen: dict[str, list] = {uid: [] for uid in PEOPLE}

    def call(uid, method, path, **kw):
        answer = client.request(method, path, headers=headers(uid), **kw)
        assert answer.status_code == 200, answer.text
        seen[uid].append(answer.json())
        return answer.json()

    lily, *others = PEOPLE
    ex_id = create(client, lily)
    for uid in others:
        call(uid, "POST", f"/api/exchanges/{ex_id}/join")
    for uid in PEOPLE:
        seen[uid].append(vote(client, ex_id, uid, *TICKS[uid]))
        finish_quiz(store, ex_id, uid)
    call("uid-mia-3q", "PUT", f"/api/exchanges/{ex_id}/personal-date",
         json={"personal_date": "2026-11-15"})
    call(lily, "POST", f"/api/exchanges/{ex_id}/draw")
    for i, uid in enumerate(PEOPLE):
        call(uid, "POST", f"/api/exchanges/{ex_id}/pile/{i}")
    for uid in PEOPLE:
        for path in (f"/api/exchanges/{ex_id}", f"/api/exchanges/{ex_id}/pile",
                     f"/api/exchanges/{ex_id}/recipient", "/api/me/exchanges"):
            call(uid, "GET", path)
    public = client.get(f"/api/exchanges/{ex_id}/preview").json()

    members = {m.uid: m for m in store.list_members(ex_id)}
    for viewer, answers in seen.items():
        me = members[viewer]
        text = json.dumps(answers)
        assert "raw answer of" not in text                      # rule 4: never, to anyone
        for other in PEOPLE:
            if other == viewer:
                continue
            assert other not in text                            # no one else's uid
            assert f"{PEOPLE[other].lower()}.secret@" not in text   # rule 5
            assert f"card-{other}" not in text                  # no one else's card
            assert f"personal line of {other}" not in text
        for path, value in walk(answers):
            leaf = path.rsplit(".", 1)[-1]
            if leaf == "vote" and value is not None:            # rule 1: only my own vote
                assert path == "me.vote"
                assert {k for k, v in value.items() if v} == set(TICKS[viewer])
            if leaf in ("ticket", "mine") and value is not None:    # rule 2: only my ticket
                assert value == me.ticket.model_dump()
        recipient = answers[-2]
        assert recipient["name"] is None                        # rule 3: no name yet
        assert recipient["amount"] == me.amount
        assert recipient["due_date"] == ("2026-11-15" if me.recipient_uid == "uid-mia-3q"
                                         else "2026-11-20")
    public_text = json.dumps(public)
    assert "secret@" not in public_text and not any(uid in public_text for uid in PEOPLE)


def test_the_organizer_sees_no_more_than_anyone_else(client, store):
    ex_id = create(client, "uid-lily-7k")
    for uid in ("uid-mia-3q", "uid-noah-9z"):
        join(client, ex_id, uid)
        vote(client, ex_id, uid, "wild")
    org = client.get(f"/api/exchanges/{ex_id}", headers=headers("uid-lily-7k")).json()
    mia = client.get(f"/api/exchanges/{ex_id}", headers=headers("uid-mia-3q")).json()
    assert set(org) == set(mia)
    assert [set(m) for m in org["members"]] == [set(m) for m in mia["members"]]
    assert org["me"]["vote"] is None and '"wild": true' not in json.dumps(org)
```

- [ ] **Step 2: Run it**

```bash
git checkout main && git pull && git checkout -b <your-name>/a9-privacy-tests
.venv/bin/python -m pytest tests/test_privacy.py -q
```

Expected: `32 passed`.

- [ ] **Step 3: Prove it catches a leak, then undo**

In `src/schemas.py`, temporarily add one line to `class MemberSummary`, under `in_draw: bool`:

```python
    email: str = ""
```

```bash
.venv/bin/python -m pytest tests/test_privacy.py -q
```

Expected: `3 failed` (`test_no_response_model_carries_a_forbidden_field[MemberSummary]`, the same test for `[ExchangeOut]`, which nests it, and `test_other_members_are_only_name_ref_and_flags`). Then undo it:

```bash
git checkout src/schemas.py
.venv/bin/python -m pytest tests/test_privacy.py -q      # 32 passed again
```

- [ ] **Step 4: Run everything**

```bash
scripts/check.sh
```

Expected: `477 passed` and `All checks passed.`

- [ ] **Step 5: Commit**

```bash
git add tests/test_privacy.py
git commit -m "Add privacy tests: no response leaks anyone else's uid, email, vote, ticket, recipient or answers"
git push -u origin HEAD
```

Tell B: when B adds response models to `src/schemas.py` (with A's review), `test_no_response_model_carries_a_forbidden_field` checks them automatically.

---

### Task A9b: Link previews on the invite page (P0, ~10 min, right after D4 merges)

Until D4 merges, `/x/{exchange_id}` serves the plain app shell (Task A2). D4 replaces A2's stub `src/routes/cards.py` with the real one, which has `invite_page(request, exchange_id) -> HTMLResponse`: the same `index.html`, plus chat-app link previews (exchange name and occasion only, never member names) and an `X-Robots-Tag: noindex, nofollow` header. `main.py` already includes `cards.router` (A2), so the only change is the page route. Wait for D4 to be on `main` first: before that, `cards.invite_page` doesn't exist and the app won't start.

**Files:**
- Modify: `src/main.py` (the `/x/{exchange_id}` route and `shell()`), `tests/test_app.py`

- [ ] **Step 1: Write the failing test**

```bash
git checkout main && git pull && git checkout -b <your-name>/a9b-invite-previews
```

In `tests/test_app.py`, add one import under `from tests.fakes import user_headers`:

```python
from tests.helpers import create, join
```

In `test_pages_serve_the_app_shell`, D's header is `noindex, nofollow`, so change its last line to:

```python
    assert client.get("/x/abc123defg").headers["x-robots-tag"].startswith("noindex")
```

Add this test right after `test_pages_serve_the_app_shell`:

```python
def test_invite_link_previews_show_the_exchange_name(client):
    exchange_id = create(client)
    join(client, exchange_id, "zelda")
    page = client.get(f"/x/{exchange_id}")
    assert page.status_code == 200 and "Sign in with Google" in page.text
    assert 'property="og:title"' in page.text and "4th Floor" in page.text
    assert "Zelda" not in page.text                      # never member names
    assert page.headers["x-robots-tag"].startswith("noindex")
```

Run it:

```bash
.venv/bin/python -m pytest tests/test_app.py -q
```

Expected: `1 failed, 13 passed` (no `og:title` on the plain shell).

- [ ] **Step 2: Swap the page route in `src/main.py`**

Replace the `shell` helper:

```python
    # Pages: the browser app decides what to show from the path.
    def shell() -> FileResponse:
        return FileResponse(INDEX, headers={"Cache-Control": "no-cache"})
```

Replace the `/x/{exchange_id}` route:

```python
    @app.get("/x/{exchange_id}", include_in_schema=False)
    def exchange_page(exchange_id: str, request: Request):
        # The same app shell, plus chat-app link previews (exchange name and occasion
        # only) and a noindex header, from D's cards.invite_page (Task D4).
        return cards.invite_page(request, exchange_id)
```

`/` and `/new` keep `return shell()` unchanged.

- [ ] **Step 3: Run the tests**

```bash
.venv/bin/python -m pytest tests/test_app.py -q
scripts/check.sh
```

Expected: `14 passed`, then `All checks passed.` (with D's card tests in, the total is `478 passed` plus D's).

- [ ] **Step 4: Check it by hand**

Start the app (memory store), create an exchange in the browser, then:

```bash
curl -s localhost:8000/x/<exchange_id> | grep -E 'og:title|<title>'   # expect: Join "<name>" on Corgift
curl -sI localhost:8000/x/<exchange_id> | grep -i x-robots-tag         # expect: noindex, nofollow
```

- [ ] **Step 5: Commit**

```bash
git add src/main.py tests/test_app.py
git commit -m "Serve the invite page with link previews from D's invite_page"
git push -u origin HEAD
```

---

## P1 (Nov 8-10)

### Task A10: Organizer edits (P1, ~30 min)

`PATCH /api/exchanges/{id}` with `UpdateExchangeIn` (`name`, `gift_day`, both optional). Section 7: budget and style lock at creation (the request model has no fields for them). Before the draw, the name and the gift day can change; the new day follows the create rules. After the draw, `EXCHANGE_DRAWN` for the name, and the gift day may only move **later** (`TOO_LATE` otherwise).

**DEFAULT (team can override):** after the draw, the gift day can't move once any giver has seen their recipient's name (`TOO_LATE`). Moving it later then would hide a name someone already saw.

Personal dates need no rewrite: `due_date()` ignores a personal date on or after the gift day when it reads it.

**Files:**
- Modify: `src/routes/exchanges.py` (append)
- Test: `tests/test_patch.py`

- [ ] **Step 1: Write the failing test, `tests/test_patch.py`**

```python
"""PATCH /api/exchanges/{id}: organizer edits (P1)."""
from datetime import datetime, timezone

from tests.fakes import user_headers
from tests.helpers import create, draw, ready_group

ORG = user_headers("org")


def error_code(answer) -> str:
    return answer.json()["error"]["code"]


def patch(client, ex_id, body, headers=ORG):
    return client.patch(f"/api/exchanges/{ex_id}", json=body, headers=headers)


def test_before_the_draw_name_and_gift_day_can_change(client):
    ex_id = create(client)
    view = patch(client, ex_id, {"name": "  Floor 4 ", "gift_day": "2026-11-15"}).json()
    assert (view["name"], view["gift_day"]) == ("Floor 4", "2026-11-15")


def test_only_the_organizer_edits(client):
    ex_id = create(client)
    answer = patch(client, ex_id, {"name": "Mine now"}, user_headers("amy"))
    assert error_code(answer) == "NOT_ORGANIZER"


def test_the_new_gift_day_follows_the_create_rules(client):
    ex_id = create(client)
    assert error_code(patch(client, ex_id, {"gift_day": "2026-11-08"})) == "VALIDATION"


def test_after_the_draw_only_a_later_gift_day(client, store):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    assert error_code(patch(client, ex_id, {"name": "New"})) == "EXCHANGE_DRAWN"
    assert error_code(patch(client, ex_id, {"gift_day": "2026-11-19"})) == "TOO_LATE"
    assert patch(client, ex_id, {"gift_day": "2026-11-27"}).json()["gift_day"] == "2026-11-27"


def test_no_moving_the_day_once_a_name_is_out(client, store, clock):
    ex_id = ready_group(client, store, style="mailing")
    draw(client, ex_id)
    clock.set(datetime(2026, 11, 13, 13, 0, tzinfo=timezone.utc))     # mailing names are out
    assert error_code(patch(client, ex_id, {"gift_day": "2026-11-27"})) == "TOO_LATE"
```

- [ ] **Step 2: Run it to see it fail**

```bash
git checkout main && git pull && git checkout -b <your-name>/a10-organizer-edits
.venv/bin/python -m pytest tests/test_patch.py -q
```

Expected: `5 failed` (PATCH answers `METHOD_NOT_ALLOWED`).

- [ ] **Step 3: Append the route to `src/routes/exchanges.py`**

Append to the end of the file:

```python


# Organizer edits (Task A10, P1).
from ..domain.dates import due_date, name_reveal_at  # noqa: E402
from ..schemas import UpdateExchangeIn  # noqa: E402


def names_revealed(ex: ExchangeDoc, members: list[MemberDoc], t: datetime) -> bool:
    """True once any giver in a drawn exchange has seen their recipient's name."""
    by_uid = {m.uid: m for m in members}
    for giver in members:
        them = by_uid.get(giver.recipient_uid or "")
        if giver.in_draw and them is not None:
            due = due_date(ex.gift_day, them.personal_date)
            if name_reveal_at(due, ex.style, ex.timezone, ex.drawn_at) <= t:
                return True
    return False


@router.patch("/api/exchanges/{exchange_id}", response_model=ExchangeOut)
def update_exchange(exchange_id: str, body: UpdateExchangeIn, request: Request,
                    user: User = Depends(require_user)):
    """Name and gift day before the draw. After it, only a later gift day, and only
    while no giver knows their recipient's name yet."""
    st, t = store(request), now(request)
    members = st.list_members(exchange_id)

    def change(ex: ExchangeDoc) -> ExchangeDoc:
        if ex.organizer_uid != user.uid:
            raise NotOrganizer("Only the organizer can change the exchange.")
        update: dict = {}
        if body.name is not None:
            if ex.status == "drawn":
                raise ExchangeDrawn("The name is locked after the draw.")
            name = clean(body.name)
            if not name:
                raise Invalid("Give your exchange a name.")
            update["name"] = name
        if body.gift_day is not None and body.gift_day != ex.gift_day:
            check_gift_day(body.gift_day, ex.timezone, t)
            if ex.status == "drawn":
                if body.gift_day < ex.gift_day:
                    raise TooLate("After the draw, the gift day can only move later.")
                if names_revealed(ex, members, t):
                    raise TooLate("Some givers already know their recipient's name, "
                                  "so the gift day can't move now.")
            update["gift_day"] = body.gift_day
        return ex.model_copy(update=update)
    st.update_exchange(exchange_id, change)
    return exchange_view(st, exchange_id, user.uid)
```

- [ ] **Step 4: Run the tests**

```bash
.venv/bin/python -m pytest tests/test_patch.py -q
scripts/check.sh
```

Expected: `5 passed`, then `483 passed` and `All checks passed.`

- [ ] **Step 5: Commit**

```bash
git add src/routes/exchanges.py tests/test_patch.py
git commit -m "Add organizer edits: name and gift day before the draw, only a later gift day after it"
git push -u origin HEAD
```

---

### Task A11: The gift-day reveal (P1, ~45 min)

`GET /api/exchanges/{id}/reveal` returns `RevealStatusOut`: `available_from` (the recipient's due date), `revealed`, and `reveal` once tapped. `POST` is the tap ("I got my gift, reveal!"): `NOT_YET` before 8:00 AM on the due date in the exchange's zone; after that it stores `revealed_at` (once) and returns `RevealOut`: the giver's first name, their tier (null in Classic), their amount, and the recipient's own card (for D's reveal picture). Nothing opens by itself (section 7).

Contract changes (contract addition 8; tell the team in chat first):
- `MemberDoc.revealed_at: datetime | None = None`: the tap has to be stored. Old documents load fine (default `None`).
- `RevealOut.amount: int | None`: a Lucky Draw giver who never picked a ticket has no amount. The reveal screen (C) and the reveal picture (D) then skip the amount and show only the giver's name.

**Files:**
- Modify: `src/models.py`, `src/schemas.py`, `src/views.py` (append), `src/main.py` (register the router)
- Create: `src/routes/reveal.py`
- Test: `tests/test_reveal.py`

- [ ] **Step 1: Write the failing test, `tests/test_reveal.py`**

```python
"""The recipient's gift-day reveal: GET and POST /api/exchanges/{id}/reveal (V1, P1)."""
from datetime import datetime, timezone

from tests.fakes import user_headers
from tests.helpers import draw, ready_group

AMY = user_headers("amy")
GIFT_MORNING = datetime(2026, 11, 20, 13, 0, tzinfo=timezone.utc)    # 8 AM in New York


def error_code(answer) -> str:
    return answer.json()["error"]["code"]


def drawn_and_picked(client, store) -> str:
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    for i, uid in enumerate(("org", "amy", "ben", "cal")):
        client.post(f"/api/exchanges/{ex_id}/pile/{i}", headers=user_headers(uid))
    return ex_id


def test_nothing_before_the_draw(client, store):
    ex_id = ready_group(client, store)
    assert error_code(client.get(f"/api/exchanges/{ex_id}/reveal", headers=AMY)) == "NOT_DRAWN"


def test_the_reveal_stays_closed_until_8am_on_the_due_date(client, store, clock):
    ex_id = drawn_and_picked(client, store)
    status = client.get(f"/api/exchanges/{ex_id}/reveal", headers=AMY).json()
    assert status == {"available_from": "2026-11-20", "revealed": False, "reveal": None}
    clock.set(datetime(2026, 11, 20, 12, 59, tzinfo=timezone.utc))
    answer = client.post(f"/api/exchanges/{ex_id}/reveal", headers=AMY)
    assert answer.status_code == 409 and error_code(answer) == "NOT_YET"


def test_tapping_reveals_the_giver_and_their_ticket(client, store, clock):
    ex_id = drawn_and_picked(client, store)
    giver = next(m for m in store.list_members(ex_id) if m.recipient_uid == "amy")
    clock.set(GIFT_MORNING)
    status = client.post(f"/api/exchanges/{ex_id}/reveal", headers=AMY).json()
    assert status["revealed"]
    assert status["reveal"]["giver_first_name"] == giver.first_name
    assert (status["reveal"]["tier"], status["reveal"]["amount"]) == (giver.ticket.tier,
                                                                      giver.ticket.amount)
    assert status["reveal"]["card"]["personal_line"] == "personal line of amy"
    again = client.get(f"/api/exchanges/{ex_id}/reveal", headers=AMY).json()
    assert again == status
    tapped = store.get_member(ex_id, "amy").revealed_at
    client.post(f"/api/exchanges/{ex_id}/reveal", headers=AMY)
    assert store.get_member(ex_id, "amy").revealed_at == tapped


def test_a_giver_who_never_picked_shows_no_amount(client, store, clock):
    ex_id = ready_group(client, store)
    draw(client, ex_id)
    clock.set(GIFT_MORNING)
    reveal = client.post(f"/api/exchanges/{ex_id}/reveal", headers=AMY).json()["reveal"]
    assert (reveal["tier"], reveal["amount"]) == (None, None)


def test_others_cannot_open_my_reveal(client, store, clock):
    ex_id = drawn_and_picked(client, store)
    clock.set(GIFT_MORNING)
    client.post(f"/api/exchanges/{ex_id}/reveal", headers=user_headers("ben"))
    assert client.get(f"/api/exchanges/{ex_id}/reveal", headers=AMY).json()["revealed"] is False
```

- [ ] **Step 2: Run it to see it fail**

```bash
git checkout main && git pull && git checkout -b <your-name>/a11-gift-day-reveal
.venv/bin/python -m pytest tests/test_reveal.py -q
```

Expected: `5 failed` (the reveal routes answer `NOT_FOUND`).

- [ ] **Step 3: Change the two contracts**

In `src/models.py`, `class MemberDoc`, add one line under `emails_sent`:

```python
    revealed_at: datetime | None = None     # when they tapped their gift-day reveal (V1)
```

In `src/schemas.py`, `class RevealOut`, change `amount: int` to:

```python
    amount: int | None                       # None: their giver never picked a ticket
```

- [ ] **Step 4: Append the reveal view to `src/views.py`**

Append to the end of the file:

```python


# The recipient's gift-day reveal (Task A11, P1).
from .schemas import RevealOut, RevealStatusOut  # noqa: E402


def own_card_out(me: MemberDoc, card: CardDoc | None) -> CardOut:
    """The recipient's own card, for the reveal picture. Built from the profile if needed."""
    if card is not None:
        return card_out(card)
    profile = me.profile or _NO_PROFILE
    name, image = persona_name_and_image(profile.type)
    return CardOut(type=profile.type, persona_name=name, image_url=image, mbti=profile.mbti,
                   zodiac=profile.zodiac, personal_line=profile.personal_line)


def reveal_status_out(ex: ExchangeDoc, me: MemberDoc, members: list[MemberDoc],
                      my_card: CardDoc | None) -> RevealStatusOut:
    """Who gave to `me` and their ticket, only after `me` tapped the reveal."""
    due = due_date(ex.gift_day, me.personal_date)
    giver = next((m for m in members if m.recipient_uid == me.uid), None)
    if me.revealed_at is None or giver is None:
        return RevealStatusOut(available_from=due, revealed=False, reveal=None)
    return RevealStatusOut(available_from=due, revealed=True, reveal=RevealOut(
        giver_first_name=giver.first_name,
        tier=giver.ticket.tier if giver.ticket else None,
        amount=giver.amount,
        card=own_card_out(me, my_card)))
```

- [ ] **Step 5: Create `src/routes/reveal.py`**

```python
"""The recipient's gift-day reveal (V1, Task A11): they tap once their due date comes."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from ..auth import User, require_user
from ..domain.dates import due_date, reveal_available
from ..errors import NotDrawn, NotMember, NotYet
from ..models import ExchangeDoc, MemberDoc
from ..schemas import RevealStatusOut
from ..store.base import Store
from ..views import reveal_status_out
from .common import load_exchange, load_member, now, store

router = APIRouter()


def _drawn_member(st: Store, exchange_id: str, uid: str) -> tuple[ExchangeDoc, MemberDoc]:
    ex = load_exchange(st, exchange_id)
    me = load_member(st, exchange_id, uid)
    if ex.status != "drawn":
        raise NotDrawn("The organizer hasn't drawn yet.")
    if not me.in_draw:
        raise NotMember("You're not in this draw.")
    return ex, me


def _status(st: Store, ex: ExchangeDoc, me: MemberDoc) -> RevealStatusOut:
    card = st.get_card(me.card_id) if me.card_id else None
    return reveal_status_out(ex, me, st.list_members(ex.id), card)


@router.get("/api/exchanges/{exchange_id}/reveal", response_model=RevealStatusOut)
def reveal_status(exchange_id: str, request: Request, user: User = Depends(require_user)):
    st = store(request)
    ex, me = _drawn_member(st, exchange_id, user.uid)
    return _status(st, ex, me)


@router.post("/api/exchanges/{exchange_id}/reveal", response_model=RevealStatusOut)
def open_reveal(exchange_id: str, request: Request, user: User = Depends(require_user)):
    """"I got my gift, reveal!": opens from 8:00 AM on the recipient's due date."""
    st, t = store(request), now(request)
    ex, me = _drawn_member(st, exchange_id, user.uid)
    due = due_date(ex.gift_day, me.personal_date)
    if not reveal_available(due, ex.timezone, t):
        raise NotYet(f"Your reveal opens at 8 AM on {due:%b} {due.day}. Hang tight!")
    if me.revealed_at is None:
        me = st.update_member(exchange_id, user.uid, lambda ex_, m: m.model_copy(
            update={"revealed_at": m.revealed_at or t}))
    return _status(st, ex, me)
```

- [ ] **Step 6: Register the router in `src/main.py`**

Two lines change:

```python
from .routes import agent, cards, exchanges, me, reveal, tickets
```

```python
    for module in (exchanges, tickets, me, reveal, agent, cards):
```

- [ ] **Step 7: Run the tests**

```bash
.venv/bin/python -m pytest tests/test_reveal.py tests/test_privacy.py -q
scripts/check.sh
```

Expected: `37 passed` (5 reveal + 32 privacy; the privacy checks cover the changed `RevealOut`), then `488 passed` and `All checks passed.`

- [ ] **Step 8: Commit**

Add to the `AGENTS.md` code map:

```markdown
| `src/routes/reveal.py` | The recipient's gift-day reveal: status and the tap | A |
```

```bash
git add src/models.py src/schemas.py src/views.py src/main.py src/routes/reveal.py tests/test_reveal.py AGENTS.md
git commit -m "Add the gift-day reveal: tap from 8 AM on your due date to see who gave to you"
git push -u origin HEAD
```

---

### Task A12: What the hourly tick emails (P1, ~30 min)

Pure lists for D's `POST /internal/tick` (D sends; A decides what is due). **This module, with `src/domain/dates.py` (A3), is the only source of the reveal rules** (team decision R5): D's tick never re-derives who is due or when, and never makes its own keys. Each item has a `key`; D calls `store.claim_outbox(OutboxDoc(key=item.key, to=item.to, kind=item.kind, sent_at=now))` and sends only when it returns `True`, so an email goes out once even when ticks overlap; if the send fails, D calls `store.release_outbox(item.key)` (Task A13) so the next tick tries again. Items stay due after their time, so a late or missed tick still sends them.

**What D8 consumes, exactly** (`from src.domain.reveals import ...`; `store` is `app.state.store`, `now` is `app.state.clock()`, a UTC `datetime`):

| Function | Returns | One item per | `key` | `kind` |
|---|---|---|---|---|
| `due_name_reveals(store, now)` | `list[NameRevealMail]` | giver in a drawn exchange whose `name_reveal_at` has passed (also the Dec 3 early names) | `name:{exchange_id}:{giver_uid}` | `"name"` |
| `due_gift_day_reveals(store, now)` | `list[GiftDayMail]` | recipient whose due date is Dec 3 or earlier, from 8:00 AM that day in the exchange's zone | `gift:{exchange_id}:{recipient_uid}` | `"gift"` |
| `due_wrap_up(store, now)` | `list[SealedRevealMail]` | recipient whose due date is after Dec 3, from `WRAP_UP_AT` (Dec 3, 8:00 AM PT) | `sealed:{exchange_id}:{recipient_uid}` | `"sealed"` |

- `NameRevealMail`: `key, to, giver_first_name, exchange_id, exchange_name, recipient_first_name, amount: int | None, due_date: date, style`.
- `GiftDayMail`: `key, to, first_name, exchange_id, exchange_name, due_date: date`. Names nobody.
- `SealedRevealMail`: `key, to, first_name, exchange_id, exchange_name, giver_first_name, tier: str | None, amount: int | None, due_date: date`.
- All three are frozen dataclasses; `kind` is a class attribute. `to` is that member's own sign-in email. Keys hold no dates, so a gift day moved after the draw never sends a second email. Constants D may import from `src.domain.dates`: `WRAP_UP_AT`, `KEYS_END`.


- `due_name_reveals(store, now)`: one per giver whose `name_reveal_at` has passed (key `name:{exchange}:{giver}`). It carries the recipient's first name, the amount (`None` if never picked) and the due date, because a signed-out giver must be able to act on the email alone. Since `name_reveal_at` is capped at Dec 3, 8:00 AM PT, the Dec 3 early names come from this same list.
- `due_gift_day_reveals(store, now)`: one per recipient whose due date is Dec 3 or earlier, from 8:00 AM that day (key `gift:{exchange}:{recipient}`). It names nobody; the tap in the app shows the giver.
- `due_wrap_up(store, now)`: from Dec 3, 8:00 AM PT, one per recipient whose due date is after Dec 3 (key `sealed:{exchange}:{recipient}`): the "don't open until your gift day" reveal with the giver's name, tier and amount.

**Files:**
- Create: `src/domain/reveals.py`
- Test: `tests/test_reveals_due.py`

- [ ] **Step 1: Write the failing test, `tests/test_reveals_due.py`**

```python
"""What the hourly tick emails: src/domain/reveals.py (P1)."""
from datetime import datetime, timezone

from src.domain.dates import WRAP_UP_AT
from src.domain.reveals import due_gift_day_reveals, due_name_reveals, due_wrap_up
from tests.helpers import draw, ready_group


def utc(*args) -> datetime:
    return datetime(*args, tzinfo=timezone.utc)


def test_name_reveals_are_due_from_their_time_on(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=30)
    draw(client, ex_id)
    assert due_name_reveals(store, utc(2026, 11, 20, 12, 59)) == []
    mails = due_name_reveals(store, utc(2026, 11, 20, 13, 0))
    assert len(mails) == 4 and len({m.key for m in mails}) == 4
    assert {m.key for m in mails} == {f"name:{ex_id}:{u}" for u in ("org", "amy", "ben", "cal")}
    assert all(m.kind == "name" for m in mails)
    amy = next(m for m in mails if m.to == "amy@example.com")
    got = store.get_member(ex_id, "amy").recipient_uid
    assert (amy.recipient_first_name, amy.amount, str(amy.due_date)) == (got.title(), 30,
                                                                         "2026-11-20")
    assert len(due_name_reveals(store, utc(2026, 11, 25))) == 4        # a late tick still sends


def test_gift_day_mails_name_nobody(client, store):
    ex_id = ready_group(client, store, budget_mode="classic", classic_amount=30)
    draw(client, ex_id)
    mails = due_gift_day_reveals(store, utc(2026, 11, 20, 13, 0))
    assert {m.key for m in mails} == {f"gift:{ex_id}:{u}" for u in ("org", "amy", "ben", "cal")}
    assert all(m.kind == "gift" for m in mails)


def test_dec_3_wrap_up_for_gift_days_after_it(client, store):
    ex_id = ready_group(client, store, gift_day="2026-12-20", budget_mode="classic",
                        classic_amount=30)
    draw(client, ex_id)
    assert due_wrap_up(store, utc(2026, 12, 3, 15, 59)) == []
    assert due_name_reveals(store, utc(2026, 12, 3, 15, 59)) == []
    sealed = due_wrap_up(store, WRAP_UP_AT)
    assert len(sealed) == 4 and all(m.amount == 30 and m.tier is None for m in sealed)
    assert {m.key for m in sealed} == {f"sealed:{ex_id}:{u}" for u in ("org", "amy", "ben", "cal")}
    assert all(m.kind == "sealed" for m in sealed)
    assert len(due_name_reveals(store, WRAP_UP_AT)) == 4           # early names on Dec 3
    assert due_gift_day_reveals(store, utc(2026, 12, 20, 14, 0)) == []
```

- [ ] **Step 2: Run it to see it fail**

```bash
git checkout main && git pull && git checkout -b <your-name>/a12-tick-lists
.venv/bin/python -m pytest tests/test_reveals_due.py -q
```

Expected: collection error, `ModuleNotFoundError: No module named 'src.domain.reveals'`.

- [ ] **Step 3: Implement `src/domain/reveals.py`**

```python
"""What the hourly tick should email (workstream D sends them; Task A12).

Each item has a `key`. D calls store.claim_outbox(OutboxDoc(key=...)) before sending,
so an email goes out once, even when two ticks overlap or one runs late. Items stay
"due" forever after their time, so a late or missed tick still sends them.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
from typing import ClassVar

from ..models import ExchangeDoc, MemberDoc
from ..store.base import Store
from .dates import WRAP_UP_AT, due_date, gift_day_reveal_at, name_reveal_at

LAST_DAY = WRAP_UP_AT.date()     # Dec 3: due dates after it get a sealed reveal email


@dataclass(frozen=True)
class NameRevealMail:
    """To a giver: your recipient's name (H4, N2). Also covers the Dec 3 early names."""
    kind: ClassVar[str] = "name"      # OutboxDoc.kind; also the start of `key`
    key: str
    to: str
    giver_first_name: str
    exchange_id: str
    exchange_name: str
    recipient_first_name: str
    amount: int | None           # None: a Lucky Draw giver who never picked a ticket
    due_date: date
    style: str
    after_wrap_up: bool = False  # due after Dec 3: Corgift won't email about it again


@dataclass(frozen=True)
class GiftDayMail:
    """To a recipient: your reveal is ready in the app (N2). Names nobody."""
    kind: ClassVar[str] = "gift"      # OutboxDoc.kind; also the start of `key`
    key: str
    to: str
    first_name: str
    exchange_id: str
    exchange_name: str
    due_date: date


@dataclass(frozen=True)
class SealedRevealMail:
    """To a recipient whose due date is after Dec 3: their reveal, to open on the day."""
    kind: ClassVar[str] = "sealed"    # OutboxDoc.kind; also the start of `key`
    key: str
    to: str
    first_name: str
    exchange_id: str
    exchange_name: str
    giver_first_name: str
    tier: str | None
    amount: int | None
    due_date: date


def _pairs(st: Store):
    """(exchange, giver, recipient) for every pair in every drawn exchange."""
    for ex in st.list_drawn_exchanges():
        members = {m.uid: m for m in st.list_members(ex.id)}
        for giver in members.values():
            them = members.get(giver.recipient_uid or "")
            if giver.in_draw and them is not None:
                yield ex, giver, them


def _due(ex: ExchangeDoc, recipient: MemberDoc) -> date:
    return due_date(ex.gift_day, recipient.personal_date)


def due_name_reveals(st: Store, now: datetime) -> list[NameRevealMail]:
    return [NameRevealMail(
        key=f"name:{ex.id}:{giver.uid}", to=giver.email, giver_first_name=giver.first_name,
        exchange_id=ex.id, exchange_name=ex.name, recipient_first_name=them.first_name,
        amount=giver.amount, due_date=_due(ex, them), style=ex.style,
        after_wrap_up=_due(ex, them) > LAST_DAY)
        for ex, giver, them in _pairs(st)
        if now >= name_reveal_at(_due(ex, them), ex.style, ex.timezone, ex.drawn_at)]


def due_gift_day_reveals(st: Store, now: datetime) -> list[GiftDayMail]:
    return [GiftDayMail(
        key=f"gift:{ex.id}:{them.uid}", to=them.email, first_name=them.first_name,
        exchange_id=ex.id, exchange_name=ex.name, due_date=_due(ex, them))
        for ex, giver, them in _pairs(st)
        if _due(ex, them) <= LAST_DAY and now >= gift_day_reveal_at(_due(ex, them), ex.timezone)]


def due_wrap_up(st: Store, now: datetime) -> list[SealedRevealMail]:
    if now < WRAP_UP_AT:
        return []
    return [SealedRevealMail(
        key=f"sealed:{ex.id}:{them.uid}", to=them.email, first_name=them.first_name,
        exchange_id=ex.id, exchange_name=ex.name, giver_first_name=giver.first_name,
        tier=giver.ticket.tier if giver.ticket else None, amount=giver.amount,
        due_date=_due(ex, them))
        for ex, giver, them in _pairs(st) if _due(ex, them) > LAST_DAY]
```

- [ ] **Step 4: Run the tests**

```bash
.venv/bin/python -m pytest tests/test_reveals_due.py -q
scripts/check.sh
```

Expected: `3 passed`, then `491 passed` and `All checks passed.`

- [ ] **Step 5: Commit and hand over to D**

Add to the `AGENTS.md` code map:

```markdown
| `src/domain/reveals.py` | Which name-reveal, gift-day and Dec 3 wrap-up emails are due (D sends them) | A |
```

```bash
git add src/domain/reveals.py tests/test_reveals_due.py AGENTS.md
git commit -m "Add the reveal email lists for the hourly tick: name reveals, gift-day notes, Dec 3 wrap-up"
git push -u origin HEAD
```

Tell D: call all three lists on every tick, in that order; claim each item's `key` with `claim_outbox` (using its `kind`) before sending, and `release_outbox(key)` if the send fails. Send only what the lists return: no date rules or keys of your own in `src/notify/`. Email subjects never include names or amounts.

---

### Task A13: Release a failed email's claim (P1, ~10 min)

Contract addition 10. D's tick (Task D8) claims each email with `claim_outbox` before sending it; if Gmail then fails, the claim must be undone so the next tick tries again. D asked for `Store.release_outbox`; the store files are A's, so A adds it here and D8 only calls it. Do this before D8 merges.

**Files:**
- Modify: `src/store/base.py`, `src/store/memory.py`, `src/store/firestore.py`
- Test: `tests/test_outbox.py`

- [ ] **Step 1: Write the failing test, `tests/test_outbox.py`**

```python
"""Store.claim_outbox and release_outbox: each email once, a failed one tried again (P1)."""
from datetime import datetime, timezone

from src.models import OutboxDoc
from src.store.firestore import FirestoreStore
from src.store.memory import MemoryStore

MAIL = OutboxDoc(key="name:ex1:amy", to="amy@example.com", kind="name",
                 sent_at=datetime(2026, 11, 20, 13, 0, tzinfo=timezone.utc))


def test_a_released_claim_can_be_claimed_again():
    store = MemoryStore()
    assert store.claim_outbox(MAIL) is True
    assert store.claim_outbox(MAIL) is False           # never twice
    store.release_outbox(MAIL.key)                     # the send failed
    assert store.claim_outbox(MAIL) is True            # so the next tick tries again
    store.release_outbox("never-claimed")              # nothing to undo: no error


def test_firestore_release_deletes_the_outbox_document():
    deleted = []

    class Document:
        def __init__(self, path):
            self.path = path

        def delete(self):
            deleted.append(self.path)

    class Collection:
        def __init__(self, name):
            self.name = name

        def document(self, key):
            return Document(f"{self.name}/{key}")

    class Database:
        def collection(self, name):
            return Collection(name)

    FirestoreStore(client=Database()).release_outbox(MAIL.key)
    assert deleted == ["outbox/name:ex1:amy"]
```

- [ ] **Step 2: Run it to see it fail**

```bash
git checkout main && git pull && git checkout -b <your-name>/a13-release-outbox
.venv/bin/python -m pytest tests/test_outbox.py -q
```

Expected: `2 failed` (`AttributeError: ... has no attribute 'release_outbox'`).

- [ ] **Step 3: Add `release_outbox` to the three store files**

In `src/store/base.py`, right after the `claim_outbox` method:

```python

    def release_outbox(self, key: str) -> None:
        """Undo a claim whose email failed to send, so the next tick tries again."""
```

In `src/store/memory.py`, right after the `claim_outbox` method:

```python

    def release_outbox(self, key: str) -> None:
        with self._lock:
            self._outbox.pop(key, None)
```

In `src/store/firestore.py`, right after the `claim_outbox` method:

```python

    def release_outbox(self, key: str) -> None:
        self.db.collection("outbox").document(key).delete()   # no error if it's already gone
```

- [ ] **Step 4: Run the tests**

```bash
.venv/bin/python -m pytest tests/test_outbox.py -q
scripts/check.sh
```

Expected: `2 passed`, then `493 passed` and `All checks passed.`

- [ ] **Step 5: Commit and tell D**

```bash
git add src/store/base.py src/store/memory.py src/store/firestore.py tests/test_outbox.py
git commit -m "Add Store.release_outbox so a failed reveal email is retried by the next tick"
git push -u origin HEAD
```

Tell D: `store.release_outbox(key)` is on `main`; D8 calls it and doesn't edit the store files.

---

### Task A14: Custom ladder tops (P1, ~30 min)

PRD C4: the organizer can adjust the three ladder tops. Contract addition 11: `CreateExchangeIn` gets an optional `tops` (`TopsIn`: `chill`, `spicy`, `wild`, whole dollars). Lucky Draw only; the server checks `floor < chill < spicy < wild <= 1500` (`VALIDATION` otherwise) and stores them in `ExchangeDoc.tops`, which the draw, the preview and the member view already use. Without `tops`, the defaults `ladder_tops(floor)` are stored, as before. `GET /api/ladders` keeps returning the defaults, so the form can prefill them. Classic exchanges ignore `tops`, as they ignore `floor`.

Custom tops need one fix in the draw math: with a top close to the floor (a $6 floor and a $7 top, say), rounding a middle tier could land below the floor or above the top. `ladder_amounts` now keeps middle tiers between the two. The default tops never hit this, so every default draw is unchanged (checked for every floor from $5 to $100, every ladder and every size from 3 to 16).

**Files:**
- Modify: `src/schemas.py`, `src/routes/exchanges.py` (one line changed, one block appended), `src/domain/draw.py` (one line)
- Test: `tests/test_tops.py`

- [ ] **Step 1: Write the failing test, `tests/test_tops.py`**

```python
"""Custom ladder tops at create (PRD C4, P1)."""
import pytest

from src.domain.draw import build_tiers
from tests.fakes import user_headers
from tests.helpers import create, create_body, draw, ready_group

ORG = user_headers("org")
TOPS = {"chill": 40, "spicy": 80, "wild": 200}


def test_custom_tops_are_stored_shown_and_drawn(client, store):
    ex_id = ready_group(client, store, ladders=("chill", "spicy", "wild"), tops=TOPS)
    assert store.get_exchange(ex_id).tops == TOPS
    preview = client.get(f"/api/exchanges/{ex_id}/preview").json()
    assert preview["budget"]["ladders"] == TOPS
    view = draw(client, ex_id)
    assert view["ladder"] == "wild" and view["tiers"][0]["amount"] == 200
    assert view["tiers"][-1]["amount"] == 20


def test_no_tops_means_the_defaults(client, store):
    ex_id = create(client)
    assert store.get_exchange(ex_id).tops == {"chill": 50, "spicy": 100, "wild": 300}
    assert client.get("/api/ladders?floor=20", headers=ORG).json() == {
        "chill": 50, "spicy": 100, "wild": 300}


def test_classic_ignores_tops(client, store):
    ex_id = create(client, budget_mode="classic", classic_amount=40, tops=TOPS)
    assert store.get_exchange(ex_id).tops is None


@pytest.mark.parametrize("tops", [
    {"chill": 20, "spicy": 80, "wild": 200},        # not above the $20 floor
    {"chill": 40, "spicy": 40, "wild": 200},        # not above Chill
    {"chill": 40, "spicy": 80, "wild": 80},         # not above Spicy
    {"chill": 40, "spicy": 80, "wild": 1501},       # over $1,500
    {"chill": 40.5, "spicy": 80, "wild": 200},      # whole dollars only
    {"chill": 40, "spicy": 80},                     # all three or none
])
def test_bad_tops_are_refused(client, tops):
    answer = client.post("/api/exchanges", json=create_body(tops=tops), headers=ORG)
    assert answer.status_code == 422 and answer.json()["error"]["code"] == "VALIDATION"


def test_tiers_stay_between_the_floor_and_a_custom_top():
    # With a $6 floor and a $7 top, plain rounding made a $5 middle tier.
    amounts = [t.amount for t in build_tiers(5, 6, 7)]
    assert amounts == [7, 6] and min(amounts) >= 6
```

- [ ] **Step 2: Run it to see it fail**

```bash
git checkout main && git pull && git checkout -b <your-name>/a14-custom-tops
.venv/bin/python -m pytest tests/test_tops.py -q
```

Expected: `8 failed, 2 passed` (the unknown `tops` field is ignored, so the defaults are stored and every bad set of tops is accepted; the $6/$7 tiers include $5).

- [ ] **Step 3: Add `TopsIn` to `src/schemas.py`**

Insert right above `class CreateExchangeIn`:

```python
# Custom ladder tops (C4, Task A14, P1).
TOP_MAX = 1500                           # the highest ladder top, whole dollars


class TopsIn(BaseModel):
    """The organizer's own ladder tops, whole dollars: floor < chill < spicy < wild <= TOP_MAX."""
    chill: int
    spicy: int
    wild: int


```

In `class CreateExchangeIn`, add one line under `organizer_participates: bool = True`:

```python
    tops: TopsIn | None = None               # P1 (C4); None: the defaults, ladder_tops(floor)
```

- [ ] **Step 4: Check and store the tops in `src/routes/exchanges.py`**

In `new_exchange`, change `tops = ladder_tops(floor)` to:

```python
        tops = check_tops(floor, body.tops)
```

Append to the end of the file:

```python


# Custom ladder tops (Task A14, P1, PRD C4).
from ..schemas import TOP_MAX, TopsIn  # noqa: E402


def check_tops(floor: int, tops: TopsIn | None) -> dict[str, int]:
    """The organizer's ladder tops, or the defaults for the floor when they kept them."""
    if tops is None:
        return ladder_tops(floor)
    if not floor < tops.chill < tops.spicy < tops.wild <= TOP_MAX:
        raise Invalid(f"Each ladder top must be above the one before it (floor ${floor}, "
                      f"then Chill, Spicy, Wild), and Wild can be at most ${TOP_MAX:,}.")
    return tops.model_dump()
```

- [ ] **Step 5: Keep middle tiers in range in `src/domain/draw.py`**

In `ladder_amounts`, replace the `middle = ...` line with:

```python
    # Kept between the floor and the top: with custom tops (C4) rounding could step outside.
    middle = [min(top, max(floor, round_amount(floor * ratio**i))) for i in range(1, tiers - 1)]
```

- [ ] **Step 6: Run the tests**

```bash
.venv/bin/python -m pytest tests/test_tops.py tests/test_draw.py -q
scripts/check.sh
```

Expected: `10 passed` for `test_tops.py` (with `test_draw.py`'s tests also passing, unchanged), then `503 passed` and `All checks passed.`

- [ ] **Step 7: Commit and tell C**

Add to the `AGENTS.md` code map, in the `src/routes/exchanges.py` row: "custom ladder tops (C4)".

```bash
git add src/schemas.py src/routes/exchanges.py src/domain/draw.py tests/test_tops.py AGENTS.md
git commit -m "Let organizers set their own ladder tops (C4), checked on the server"
git push -u origin HEAD
```

Tell C: the create form may send `tops: {"chill", "spicy", "wild"}` for Lucky Draw, prefilled from `GET /api/ladders?floor=N`; leave it out to keep the defaults. A `VALIDATION` error's message says what to fix.

---

### Task A15: Register D's P1 routers (P1, ~10 min)

D8 (`POST /internal/tick`) and D10 (`POST /api/events`) add two routers. As in A2 with `cards`, A registers stub files once, so D only replaces each file's contents and never edits `src/main.py`. Do this before D8 and D10 start.

**Files:**
- Create: `src/routes/internal.py`, `src/routes/events.py` (stubs that D8 and D10 replace)
- Modify: `src/main.py` (the router list, as A11 left it), `tests/test_smoke.py` (`PUBLIC_API_ROUTES`)

- [ ] **Step 1: Branch.** `git switch main && git pull && git switch -c <your-name>/p1-routers`

- [ ] **Step 2: Create the two stubs.** `src/routes/internal.py`:

```python
"""Stub: D8 replaces this file with POST /internal/tick."""
from fastapi import APIRouter

router = APIRouter()
```

`src/routes/events.py`:

```python
"""Stub: D10 replaces this file with POST /api/events."""
from fastapi import APIRouter

router = APIRouter()
```

- [ ] **Step 3: Register them in `src/main.py`.** Two lines change:

```python
from .routes import agent, cards, events, exchanges, internal, me, reveal, tickets
```

```python
    for module in (exchanges, tickets, me, reveal, agent, cards, events, internal):
```

- [ ] **Step 4: Make `/api/events` public in `tests/test_smoke.py`.** It stores nothing personal and spends nothing (overview, privacy rule 7). Replace the set with:

```python
# The only /api/ routes anyone may call without signing in. Every other /api/ route can
# spend the team's MCP or LLM quota, so it must require sign-in (hard rule 4).
# These spend nothing and show only the fields in their response models.
PUBLIC_API_ROUTES = {
    "/api/firebase-config",
    "/api/meta",
    "/api/cards/{card_id}",
    "/api/exchanges/{exchange_id}/preview",
    "/api/events",
}
```

`/internal/tick` is not under `/api`, so the sign-in test doesn't cover it; D8's own test checks its secret.

- [ ] **Step 5: Run the checks.** `scripts/check.sh` → "All checks passed." The stubs add no routes yet, so the test counts don't change.

- [ ] **Step 6: Commit.**

```bash
git add src/routes/internal.py src/routes/events.py src/main.py tests/test_smoke.py
git commit -m "Register the routers for the hourly tick and funnel events"
```

Tell D: D8 and D10 replace `src/routes/internal.py` and `src/routes/events.py`; `src/main.py` and `tests/test_smoke.py` need nothing more.

---

## Edge cases

From the 7-angle review (numbers are the raw list's order). "§7" means the overview's confirmed decisions.

| Edge case | Handling | Task |
|---|---|---|
| 1. Ticket counts don't add up to the group size | `tier_counts` is tested for every size 3–16 (sums to N, at least 1 top, pyramid); the draw route is tested at 3, 9, 11 and 16 people; only the server computes counts | A1, A5 |
| 2. Double taps and simultaneous requests on draw night | The draw is one `store.draw` transaction; a second tap answers 200 with the existing result; tapping your own ticket again returns it | A1, A5, A6 |
| 3. The draw counts the wrong people | One definition: members with `participates`; removed people are deleted with their vote; an opted-out organizer is never drawn or counted | A4, A5 |
| 4. The pile and group page leak who drew what or how people voted | The pile has only `index` and `taken`; the group sees the fixed tiers and one `tickets_left`; nothing computed from votes before the draw | A4, A6, A9 |
| 5. "Ticked none" looks like "hasn't voted" | `vote` is `None` until a vote; an all-false vote counts as voted; nobody sees others' ticks | A4 |
| 6. Members who never vote | §7: the draw waits for everyone; `NOT_EVERYONE_FINISHED` names them; the organizer can remove them | A5 |
| 7, 23. Budget changed after people joined | §7: budget and style lock at creation; `UpdateExchangeIn` has no budget fields | A4, A10 |
| 8. No limits on the floor or fixed amount | Server checks: floor $5–$100, Classic $5–$300, whole dollars (`int`) | A4 |
| 9. Tier amounts collapse after rounding | `build_tiers` merges equal amounts and renames tiers; tested for every floor/ladder/size | A1 |
| 10. Ladder numbers in the form differ from the draw's | Tops computed (or, P1, checked: `floor < chill < spicy < wild <= 1500`) on the server at create and stored; `GET /api/ladders` gives the form the default numbers; middle tiers always stay between the floor and the top | A4, A14 |
| 11. Ticks that skip a milder ladder | PRD D3 as written: the wildest ladder **every** participant ticked; a Wild-only voter with a Chill-only voter gives Classic. **DEFAULT (team can override)**; C's vote screen says "tick every ladder you're OK with" | A1, A5 |
| 14, 22. Fallback Classic and unscratched givers get the wrong amount later | The draw stores `ladder`, `tiers`, `draw_amount` and each member's `amount`; nothing is recomputed from votes; no recipient (and so no round) before the ticket: `NO_AMOUNT_YET` | A5, A7 |
| 15. "Everyone gives at least $20" vs gifts below $20 | Team decision R8: the invite says "The smallest budget is $X", never "at least". Lucky Draw (also when it fell back to Classic) shows gifts at 85–100% of the amount and widens no lower than 85% of the floor; Classic exchanges keep 70–100% and widen down to 50% (B's code) | A4 |
| 16. Join or removal lands between the draw's read and write | Join, remove and the draw each run one transaction on the exchange document | A1, A5 |
| 17. Draw runs twice or stops halfway | One transaction; the plan has no side effects; status `drawn` blocks a second draw | A5 |
| 18. A vote change lands as the draw reads votes | The vote is a transactional `update_member` that refuses after the draw (`EXCHANGE_DRAWN`) | A4 |
| 19, 57. Draw while some haven't finished the vote and quiz | §7: the draw waits; a recipient without a profile can't happen; a neutral fallback exists only as a guard | A5, A7 |
| 20. Same account joins twice | Member document id is the uid; join is idempotent | A1, A4 |
| 21. Two people tap the same ticket | `pick_ticket` is one transaction: `TICKET_TAKEN`; one ticket per person: `ALREADY_HAS_TICKET`; picks never write the exchange | A1, A6 |
| 26, 77. MCP handshake race and the team-wide 8-search limit | Handshake behind a lock; a session is shared only after `initialized`; at most 4 searches per instance (2 instances × 4 = 8) | A2 |
| 29, 99. Removed member comes back; strangers fill an exchange | Writes need an existing member document (no upsert); `removed_uids` blocks rejoining (`REMOVED`); 10-character random ids. **DEFAULT:** no per-IP limit on the public preview in v1 | A1, A4 |
| 30. Exchange created twice | **DEFAULT (team can override):** no server guard; C disables the button while it runs; 5 a day per person | A4 |
| 35. One person joins with two Google accounts | Allowed (A6); the organizer can remove the extra one before the draw; C shows "Joining as …" | A4 |
| 38. Invite opened after the draw, when full, or on a new device | Preview `status` is `open`, `drawn` or `full`; join answers `EXCHANGE_DRAWN` / `EXCHANGE_FULL`; a member's join returns their state | A4 |
| 46, 67. Whose clock decides; reveals released early | Server clock only; each exchange's IANA zone; names stay `null` and reveals answer `NOT_YET` until their time; nothing secret is sent early | A3, A7, A11 |
| 47. Personal date past at the draw, changed after it, overtaken by the gift day | Locked after the draw; a past one falls back to the gift day at the draw; `due_date` uses it only if earlier than the gift day | A3, A4, A5 |
| 48. Gift day changed after the draw | §7: only later; **DEFAULT:** refused once any name is revealed; style and zone never change | A10 |
| 49. Drop-out or data deletion after the draw | §7: no changes after the draw; deletion requests go to the team by email; reveals cope with a giver who never picked | A11 |
| 51, 95. Gift days after Dec 3 | Allowed; create and draw answer `TOO_LATE` after Dec 2 PT; names come by Dec 3, 8:00 AM PT at the latest; sealed reveal emails at the wrap-up | A3, A4, A5, A12 |
| 53. Dates shift a day; zone lookups crash on Cloud Run | Dates stay plain `YYYY-MM-DD`; zones validated at create; `tzdata` pinned; the PT zone loads at import, so a missing database fails the deploy | A3, A4 |
| 54. What hour the gift-day reveal opens | **DEFAULT:** 8:00 AM on the due date, behind the tap, never before the in-person name reveal | A3, A11 |
| 55. Mailing exchange drawn less than 7 days ahead | Name reveal is never before the draw; emails go out when "due and not yet sent", so already-due ones still send once | A3, A12 |
| 56. Gift day reached without a draw | **DEFAULT:** the draw is refused once the gift day has come (`TOO_LATE`); P1 lets the organizer move the day first | A5, A10 |
| 58, 59. Giver never scratches; signed-out people on reveal day | Name-reveal emails go to every due giver, with name, amount (or none) and due date; the reveal shows tier and amount as `null` | A11, A12 |
| 60. Occasion dates at creation | Suggested days start from tomorrow (PT); the gift day must be tomorrow or later in the exchange's zone; at most a year away (**DEFAULT**) | A4 |
| 61. Signed in is not allowed | Identity only from the token; no uid in any path or body; member and organizer checks on every route | A4–A8, A11 |
| 62. Responses carry more than the screen shows | `response_model` on every route; one builder module (`views.py`); 500s say nothing internal | A2, A4, A9 |
| 63. Firestore readable with the public config | Server-only access; an anonymous read was checked and refused (`PERMISSION_DENIED`) | — |
| 66. Changing counts reveal who drew what | Only the fixed tiers and one `tickets_left`; no per-tier counts left | A4, A9 |
| 68. The recipient's own card gives them away | `RecipientOut` carries only `PersonaFace` (type, name, image), never the personal line, MBTI, zodiac or card id | A7, A9 |
| 69. Typed text turns into code | Names and occasion trimmed and capped on the server (60 and 40); escaping is C's (htm) | A4 |
| 70. Reveal emails to the wrong person | Each item goes to that member's own sign-in email, keyed per exchange and member | A12 |
| 71. The earlier personal date hints at who it is | The giver sees the due date (H1 needs it); C/B's Q6 line says "Your giver will see this date" | A7 |
| 72. Guessable links, full names, search indexing | 10 characters from a 31-letter alphabet; first names only (first word of the Google name, at most 20 characters); `/x/{id}` sends `X-Robots-Tag: noindex` (A2), then D's `invite_page` with previews of the exchange name and occasion only (A9b) | A2, A4, A9b |
| 73. Secrets in logs | Nothing logs bodies or answers; error messages never echo input | A2 |
| 75. In a 3-person exchange everyone can work out their giver | §7: minimum stays 3; C's draw notice says so | A5 |
| 76, 91. Starter demo routes reach production | Removed, and a test fails if they come back | A2 |
| 94. One account drains the budget | Only Google sign-in tokens are accepted; 5 new exchanges a day; LLM caps are B's | A2, A4 |
| 28, 50. Reveal emails twice or never | Stable `key` per email for `claim_outbox`; a failed send calls `release_outbox` so the next tick retries; lists don't depend on the tick's timing; D's tick has no date rules of its own (R5) | A12, A13 |
| Firestore transaction contention on draw night | `Aborted` (also wrapped in `ValueError` after the last retry) answers 503 `BUSY` with a friendly message; nothing was saved, and C's `api.js` retries once | A2 |
| Two members with the same first name | The later one is stored as "Sam R." (last initial from the Google name), so the waiting list and reveals stay clear | A2, A4 |
| A saved card whose persona type is no longer in the catalog | `views.card_out` shows "Gift Personality" with the Golden Retriever image; one builder for every card response | A4 |

## Done checklist

| PRD requirement | Delivered by |
|---|---|
| A1: Google sign-in is the only way in | A2 (`require_user` accepts only `google.com` tokens) |
| A6: one membership per account; several exchanges per person | A1 (member id = uid), A4 (idempotent join), A8 |
| C1: name, occasion, budget type, gift day, style | A4 |
| C2, C2a: occasions with suggested days; custom name up to 40 characters | A1 (`catalog.py`), A4 |
| C3: Lucky Draw floor and three ladders | A1 (`ladder_tops`), A4 (stored tops, `GET /api/ladders`) |
| C4: the organizer can adjust the three ladder tops (P1) | A14 |
| C5: Classic fixed amount | A4 |
| C6: organizer takes part by default, can opt out | A4, A5 |
| C7: ready-to-copy invite message (with link previews) | A4 (`invite_text`), A9b (`/x/{id}` previews) |
| C8: up to 16 participants | A1, A4 |
| J1: preview before joining | A4 |
| J2, J3: private vote, changeable until the draw | A4, A9 |
| J4: joining closes at the draw | A1, A5 |
| D1: organizer only, at least 3 | A5 |
| D3: ladder choice and Classic fallback | A1 (`choose_ladder`), A5 |
| D4: one single loop | A1 (`assign_loop`), A5 |
| D5 and S2 (remove, P0 per §7): remove before the draw only | A4, A5 |
| T1, T2: tier counts and amounts | A1, A5 |
| T3: shuffled once; the ticket you tap is yours | A1, A6 |
| T5: group sees ladder and tickets left, never who drew what | A4, A6, A9 |
| T7: amount only to its holder | A6, A9 |
| H1: card type, summary, hints, amount, due date | A7 |
| H2: no name or identifying details before the reveal (API side) | A7, A9 |
| H4: name reveal timing (P1 feature; logic ready in P0) | A3, A7, A12 |
| Q6: an earlier personal date | A4 |
| S1: who joined, how many voted, draw status, tickets left | A4 |
| N1: reveals show in the app on open | A7 (name), A11 (gift-day reveal) |
| V1: gift-day reveal (P1) | A11 |
| N2: what to email and when (P1; D sends) | A12, A13 (`release_outbox`) |
| Organizer edits (P1, §7) | A10 |
| Section 12 privacy | A9 |
