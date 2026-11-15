"""Turns stored documents into API responses.

Every response about an exchange is built here, so the privacy rules (plan overview,
section 6.2) live in one place: other people's votes, tickets, recipients, emails, uids
and quiz answers never reach these models.
"""
from __future__ import annotations

from .catalog import BROAD_KEYS, PERSONA_BY_KEY, occasion_label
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


def quiz_started(m: MemberDoc) -> bool:
    """Answered (or skipped) at least one quiz question, or reused a card."""
    return m.quiz.done or bool(m.quiz.turns) or m.quiz.step > 1


def circle_out(ex: ExchangeDoc, people: list[MemberDoc]) -> list[PersonaFace] | None:
    """Everyone in the draw, as types only and sorted, so the list is tied to no one.
    None before the draw: until then nobody sees anyone else's Gift Personality."""
    if ex.status != "drawn":
        return None
    types = [m.profile.type if m.profile else BROAD_KEYS[0] for m in people if m.in_draw]
    return [persona_face(t) for t in sorted(types)]


def exchange_out(ex: ExchangeDoc, members: list[MemberDoc], tickets: list[TicketDoc],
                 me: MemberDoc, my_card: CardDoc | None) -> ExchangeOut:
    """A member's view of the exchange. Others appear only as first name, ref and flags."""
    people = participants(members)
    lucky_drawn = ex.status == "drawn" and bool(ex.tiers)
    summaries = [MemberSummary(
        ref=member_ref(ex.id, m.uid), first_name=m.first_name, is_me=m.uid == me.uid,
        is_organizer=m.uid == ex.organizer_uid, voted=m.vote is not None,
        quiz_started=quiz_started(m), quiz_done=m.quiz.done, in_draw=m.in_draw) for m in people]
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
        circle=circle_out(ex, people),
        me=my_state,
        names_revealed_early=ex.names_revealed_at is not None,
        solo=ex.solo)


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


# The giver's view of their mystery recipient (Task A7).
from datetime import datetime  # noqa: E402

from .catalog import AVOID_ZH  # noqa: E402
from .domain.dates import name_reveal_at  # noqa: E402
from .i18n import EN, ZH, Lang  # noqa: E402
from .models import Profile  # noqa: E402
from .schemas import RecipientOut  # noqa: E402

# Only used if a recipient somehow has no profile: the draw waits for every quiz.
_NO_PROFILE = Profile(
    type=BROAD_KEYS[0], personal_line="",
    summary="Sunny and easy to please: think fun, cozy crowd-pleasers.",
    hints=["Loves a good hangout", "Into cozy things", "Happy with something fun"],
    traits=[], avoid=[],
    summary_zh="阳光又好哄：有趣、温馨的人见人爱款就对了。",
    hints_zh=["喜欢和朋友聚一聚", "爱温馨的小东西", "有点好玩的就很开心"])


def giver_notes(profile: Profile, lang: Lang = EN) -> tuple[str, list[str], list[str]]:
    """Lofi's summary, hints and avoid list for the giver, in their language. The stored avoid
    list stays English (it filters gift searches); a giver using Chinese sees its Chinese
    labels: Lofi's fixed ones first, then the ones written with the profile, else as stored."""
    if lang != ZH:
        return profile.summary, profile.hints, profile.avoid
    hints = profile.hints_zh if len(profile.hints_zh) == len(profile.hints) else profile.hints
    labels = profile.avoid_zh
    if len(labels) != len(profile.avoid):
        labels = [""] * len(profile.avoid)
    avoid = [AVOID_ZH.get(item) or label or item for item, label in zip(profile.avoid, labels)]
    return profile.summary_zh or profile.summary, hints, avoid


def recipient_out(ex: ExchangeDoc, giver: MemberDoc, recipient: MemberDoc,
                  now: datetime, lang: Lang = EN) -> RecipientOut:
    """Persona type, Lofi's summary, hints and avoid line, the amount and the due date.
    Never the recipient's uid, personal line, MBTI, zodiac or card. The name only once
    the name reveal time has passed (H4). Lofi's notes come in the giver's `lang`."""
    profile = recipient.profile or _NO_PROFILE
    due = due_date(ex.gift_day, recipient.personal_date)
    reveal_at = name_reveal_at(due, ex.style, ex.timezone, ex.drawn_at, ex.names_revealed_at)
    summary, hints, avoid = giver_notes(profile, lang)
    return RecipientOut(
        persona=persona_face(profile.type), summary=summary, hints=hints,
        avoid=avoid, amount=giver.amount, due_date=due, style=ex.style,
        name=recipient.first_name if now >= reveal_at else None, name_reveal_at=reveal_at)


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
