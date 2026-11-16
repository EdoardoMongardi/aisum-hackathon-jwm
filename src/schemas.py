"""API request and response models.

Responses carry only what the privacy rules allow (plan overview, section 6.2);
tests/test_privacy.py fails if a response model gains a field on its forbidden list.
"""
from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, StrictInt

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


# Custom ladder tops (C4, Task A14, P1).
TOP_MAX = 1500                           # the highest ladder top, whole dollars


class TopsIn(BaseModel):
    """The organizer's own ladder tops, whole dollars: floor < chill < spicy < wild <= TOP_MAX."""
    chill: int
    spicy: int
    wild: int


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
    tops: TopsIn | None = None               # P1 (C4); None: the defaults, ladder_tops(floor)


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
    quiz_started: bool                       # answered at least one of Lofi's questions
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
    # After the draw only: every participant's Gift Personality, sorted by type and tied to
    # no one, so the campfire can show everyone hatched without a giver matching a face to a name.
    circle: list[PersonaFace] | None
    me: MyState
    names_revealed_early: bool = False   # the host revealed every name before the usual time
    solo: bool = False                   # a "just me" campfire: the chat, then the card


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
    kind: Literal["single", "multi", "text", "date", "mbti_zodiac", "scale"]
    text: str
    choices: list[str] = Field(default_factory=list)
    allow_free_text: bool = False
    optional: bool = True
    version: Literal[1, 2] = 1
    estimated_minutes: int = 2
    title: str = ""
    help_text: str = ""
    placeholder: str = ""
    low_label: str = ""
    high_label: str = ""
    max_choices: int | None = None
    exclusive_choice: str | None = None


class QuizAnswerIn(BaseModel):
    version: Literal[1, 2] = 1
    step: int
    answer: StrictInt | str | list[str] | None = None   # None = skip (Q5)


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
    """One round of gift ideas. Rounds never run out (no rounds_left)."""
    number: int
    products: list[Product]
    changed: str | None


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
    amount: int | None                       # None: their giver never picked a ticket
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
    solo: bool = False                   # made alone with Lofi, in a "just me" campfire


class ReuseCardIn(BaseModel):
    from_exchange_id: str


class SoloIn(BaseModel):
    """Get my card: the browser's time zone, for the solo campfire's dates."""
    timezone: str = Field(min_length=1, max_length=64)


class SoloOut(BaseModel):
    exchange_id: str
