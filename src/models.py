"""What Corgift stores: one Pydantic model per stored document.

Both stores save `model_dump(mode="json")` and load with `Model.model_validate(...)`.
Private fields stay here; src/schemas.py decides what the API may show.
"""
from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, StrictInt

LadderName = Literal["chill", "spicy", "wild", "classic"]
TierName = Literal["golden", "silver", "bronze", "puppy"]
Style = Literal["in_person", "mailing"]
BudgetMode = Literal["lucky", "classic"]
ExchangeStatus = Literal["open", "drawn"]
Lang = Literal["en", "zh"]   # English, or Simplified Chinese (src/i18n.py)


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
    names_revealed_at: datetime | None = None   # the host showed every giver their recipient's name early
    solo: bool = False                     # "just me": one person's card chat (Get my card)


class Vote(BaseModel):
    chill: bool = False
    spicy: bool = False
    wild: bool = False

    def ticked(self) -> frozenset[str]:
        return frozenset(k for k in ("chill", "spicy", "wild") if getattr(self, k))


class QuizTurn(BaseModel):
    step: int
    question: str
    answer: StrictInt | str | list[str] | None = None   # None = skipped (Q5)


class QuizState(BaseModel):
    version: Literal[1, 2] = 1              # missing means the legacy eight-step flow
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
    # The giver's notes in Chinese, written when the quiz was taken in Chinese. Shown to a
    # giver using Chinese; summary, hints and avoid above stay English for Lofi's searches.
    summary_zh: str | None = None
    hints_zh: list[str] = Field(default_factory=list)
    avoid_zh: list[str] = Field(default_factory=list)   # lined up with avoid; "" = no label


class Product(BaseModel):
    p_key: str
    name: str
    brand: str | None = None
    price: float
    image_url: str
    click_url: str                          # exactly as AISUM returned it (G5)
    reason: str


class Round(BaseModel):
    number: int                             # 1, 2, 3, ... never reused (old rounds may be dropped)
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
    revealed_at: datetime | None = None     # when they tapped their gift-day reveal (V1)
    lang: Lang = "en"                       # the language they last used here, for emails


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
    solo: bool = False                     # their "just me" campfire: not on Home's list


class UserDoc(BaseModel):
    """users/{uid}: per-person daily counters for the spending limits."""
    uid: str
    counters: dict[str, int] = Field(default_factory=dict)   # e.g. {"llm:2026-11-08": 7}


class OutboxDoc(BaseModel):
    key: str
    to: str
    kind: str
    sent_at: datetime
