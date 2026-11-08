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
