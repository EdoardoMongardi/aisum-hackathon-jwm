"""Exchange endpoints: meta, create, preview, join, view, vote, personal date, remove.
The draw is added below by Task A5."""
from __future__ import annotations

from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, Request

from ..auth import User, require_user
from ..catalog import (OCCASION_BY_KEY, OCCASION_ZH, OCCASIONS, PERSONAS, occasion_label,
                       suggested_gift_day)
from ..config import APP_URL
from ..domain.dates import PT, check_gift_day, draws_open, local_today, valid_timezone
from ..domain.draw import (LADDER_MULTIPLIERS, MAX_PARTICIPANTS, MIN_PARTICIPANTS,
                           ladder_tops)
from ..errors import (ExchangeDrawn, Invalid, NotDrawn, NotLucky, NotMember, NotOrganizer, TooLate)
from ..i18n import EN, ZH, Lang, fmt_day, get_lang, remember, with_lang
from ..models import ExchangeDoc, MemberDoc, Vote
from ..schemas import (CLASSIC_MAX, CLASSIC_MIN, FLOOR_MAX, FLOOR_MIN, CreateExchangeIn,
                       CreateExchangeOut, ExchangeOut, MetaOut, OccasionOut, PersonalDateIn,
                       PersonaOut, PreviewOut, VoteIn, member_ref)
from ..views import exchange_view, preview_out
from .common import load_group, new_id, now, store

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
        tops = check_tops(floor, body.tops)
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


def invite_text(ex: ExchangeDoc, url: str, lang: Lang = EN) -> str:
    """The ready-to-paste group-chat message (C7). It says to open the link in a browser."""
    if lang == ZH:
        return invite_text_zh(ex, url)
    label = occasion_label(ex.occasion, ex.custom_occasion)
    title = f'"{ex.name}"' if label == "Gift exchange" else f'"{ex.name}" ({label})'
    day = f"{ex.gift_day:%a, %b} {ex.gift_day.day}"
    if ex.budget_mode == "lucky":
        budget = (f"Everyone draws a gift ticket from ${ex.floor} to ${ex.tops['chill']}, "
                  "or more if everyone's up for it.")
    else:
        budget = f"Everyone gives ${ex.classic_amount}."
    return (f"🎁 Join our gift exchange {title} on Corgift! Gift day: {day}. {budget}\n"
            f"Open this link in Safari or Chrome, not inside WeChat or Instagram: {url}")


def invite_text_zh(ex: ExchangeDoc, url: str) -> str:
    """The invite for a group chat that reads Chinese. A custom occasion stays as typed."""
    if ex.occasion == "custom":
        label = (ex.custom_occasion or "").strip()
    else:
        label = OCCASION_ZH[ex.occasion]
    theme = f"主题：{label}。" if label else ""
    if ex.budget_mode == "lucky":
        budget = (f"每人抽一张 ${ex.floor} 到 ${ex.tops['chill']} 的礼物签，"
                  "大家都想玩大点的话还能更高。")
    else:
        budget = f"每人送 ${ex.classic_amount} 的礼物。"
    return (f"🎁 来 Corgift 加入我们的礼物交换“{ex.name}”吧！{theme}"
            f"送礼日：{fmt_day(ex.gift_day, ZH)}。{budget}\n"
            f"请用 Safari 或 Chrome 打开，不要在微信里直接打开：{url}")


@router.post("/api/exchanges", response_model=CreateExchangeOut)
def create_exchange(body: CreateExchangeIn, request: Request,
                    user: User = Depends(require_user)):
    st, t, lang = store(request), now(request), get_lang(request)
    if not draws_open(t):
        raise TooLate("Corgift wraps up on Dec 3, so new exchanges are closed. Thanks for playing!")
    ex = new_exchange(body, user, t)
    st.bump_user_counter(user.uid, f"create:{t.date().isoformat()}", MAX_NEW_EXCHANGES_PER_DAY)
    organizer = MemberDoc(uid=user.uid, first_name=user.first_name, email=user.email,
                          participates=body.organizer_participates, joined_at=t, lang=lang)
    st.create_exchange(ex, organizer)
    # A Chinese creator's group chat probably reads Chinese: the link opens in Chinese too.
    url = with_lang(f"{APP_URL or str(request.base_url).rstrip('/')}/x/{ex.id}", lang)
    return CreateExchangeOut(exchange_id=ex.id, invite_url=url,
                             invite_text=invite_text(ex, url, lang))


@router.get("/api/exchanges/{exchange_id}/preview", response_model=PreviewOut)
def preview(exchange_id: str, request: Request):
    """What anyone with the invite link sees before signing in (J1). Public."""
    st = store(request)
    return preview_out(load_group(st, exchange_id), st.list_members(exchange_id))


def name_in_group(user: User, members: list[MemberDoc]) -> str:
    """The first name, or "Sam R." when someone else here already goes by "Sam".
    (Two Sams joining in the same instant may both stay "Sam": rare and harmless.)"""
    taken = {m.first_name.casefold() for m in members if m.uid != user.uid}
    if user.first_name.casefold() in taken and user.last_initial:
        return f"{user.first_name} {user.last_initial}."
    return user.first_name


@router.post("/api/exchanges/{exchange_id}/join", response_model=ExchangeOut)
def join(exchange_id: str, request: Request, user: User = Depends(require_user)):
    """Join, or come back: joining twice returns the same membership (A6). Either way the
    member's language follows X-Lang, so their emails match how they last used Corgift."""
    st, lang = store(request), get_lang(request)
    load_group(st, exchange_id)
    name = name_in_group(user, st.list_members(exchange_id))
    member = MemberDoc(uid=user.uid, first_name=name, email=user.email,
                       joined_at=now(request), lang=lang)
    _, joined = st.join(exchange_id, member, MAX_PARTICIPANTS)
    if joined.lang != lang:     # came back in the other language: one small write
        st.update_member(exchange_id, user.uid, lambda ex, m: remember(m, lang))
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
    load_group(st, exchange_id)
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
    load_group(st, exchange_id)
    st.update_member(exchange_id, user.uid, change)
    return exchange_view(st, exchange_id, user.uid)


@router.delete("/api/exchanges/{exchange_id}/members/{ref}", response_model=ExchangeOut)
def remove_member(exchange_id: str, ref: str, request: Request,
                  user: User = Depends(require_user)):
    """The organizer removes someone before the draw (D5). They can't rejoin."""
    st = store(request)
    ex = load_group(st, exchange_id)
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


# The draw (Task A5). Imports sit here so this block can be added as one piece.
from ..domain.draw_plan import plan_draw  # noqa: E402
from .common import rng  # noqa: E402


@router.post("/api/exchanges/{exchange_id}/draw", response_model=ExchangeOut)
def draw(exchange_id: str, request: Request, user: User = Depends(require_user)):
    """Lock the group, pick the ladder, build the pile and assign the loop, all at once."""
    st, t, r = store(request), now(request), rng(request)
    load_group(st, exchange_id)
    try:
        st.draw(exchange_id, lambda ex, members: plan_draw(ex, members, user.uid, t, r))
    except ExchangeDrawn:
        pass    # a double tap or a retry: show the result that is already there
    return exchange_view(st, exchange_id, user.uid)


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
            if name_reveal_at(due, ex.style, ex.timezone, ex.drawn_at, ex.names_revealed_at) <= t:
                return True
    return False


@router.post("/api/exchanges/{exchange_id}/reveal-names", response_model=ExchangeOut)
def reveal_names(exchange_id: str, request: Request, user: User = Depends(require_user)):
    """The host shows every giver their recipient's name now, instead of on the usual morning.
    Optional, for a group too curious to wait. Can't be undone; asking twice changes nothing."""
    t = now(request)

    def change(ex: ExchangeDoc) -> ExchangeDoc:
        if ex.organizer_uid != user.uid:
            raise NotOrganizer("Only the organizer can reveal the names.")
        if ex.status != "drawn":
            raise NotDrawn("Draw the names first.")
        if ex.names_revealed_at is not None:
            return ex
        return ex.model_copy(update={"names_revealed_at": t})
    st = store(request)
    load_group(st, exchange_id)
    st.update_exchange(exchange_id, change)
    return exchange_view(st, exchange_id, user.uid)


@router.patch("/api/exchanges/{exchange_id}", response_model=ExchangeOut)
def update_exchange(exchange_id: str, body: UpdateExchangeIn, request: Request,
                    user: User = Depends(require_user)):
    """Name and gift day before the draw. After it, only a later gift day, and only
    while no giver knows their recipient's name yet."""
    st, t = store(request), now(request)
    load_group(st, exchange_id)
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
