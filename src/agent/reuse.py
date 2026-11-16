"""Quiz reuse (overview section 7): someone with a card from another exchange can reuse it
and skip the quiz. They still confirm the gift day, which is per exchange."""
from __future__ import annotations

from ..errors import ExchangeDrawn, NotFound
from ..i18n import EN, Lang, remember
from ..models import MemberDoc
from ..schemas import MyCardOut, QuizOut
from ..store.base import Store
from .profile import card_for
from . import questionnaire
from .quiz import load_member
from .quiz_steps import GIFT_DAY_STEP, question


def _finished(member: MemberDoc | None) -> bool:
    return bool(member and member.quiz.done and member.profile and member.card_id)


def latest_card(store: Store, uid: str) -> MyCardOut | None:
    """The card from this person's most recent exchange with a finished quiz."""
    for membership in store.list_memberships(uid):
        member = store.get_member(membership.exchange_id, uid)
        if _finished(member):
            card = card_for(store, member)
            if card:
                return MyCardOut(exchange_name=membership.name,
                                 from_exchange_id=membership.exchange_id,
                                 card=card, solo=membership.solo)
    return None


def reuse_card(store: Store, exchange_id: str, uid: str, from_exchange_id: str,
               lang: Lang = EN) -> QuizOut:
    ex, member = load_member(store, exchange_id, uid)
    if member.quiz.done:
        return QuizOut(question=None, card=card_for(store, member))
    if ex.status == "drawn":
        raise ExchangeDrawn("The draw already happened, so the quiz is closed.")
    source = store.get_member(from_exchange_id, uid) if from_exchange_id != exchange_id else None
    if not _finished(source) or store.get_card(source.card_id) is None:
        raise NotFound("We couldn't find that card.")

    def change(e, m: MemberDoc) -> MemberDoc:
        if m.quiz.done:
            return m
        if e.status == "drawn":
            raise ExchangeDrawn("The draw already happened, so the quiz is closed.")
        m.profile, m.card_id = source.profile, source.card_id
        remember(m, lang)   # emails follow the language they last used
        if e.solo:          # a "just me" campfire has no gift day to confirm
            m.quiz.done = True
            return m
        # Reusing a card still needs this exchange's gift-day check.
        m.quiz.step = questionnaire.GIFT_DAY_STEP if m.quiz.version == 2 else GIFT_DAY_STEP
        return m

    member = store.update_member(exchange_id, uid, change)
    if member.quiz.done:
        return QuizOut(question=None, card=card_for(store, member))
    return QuizOut(question=question(member.quiz.step, ex, member, lang), card=None)
