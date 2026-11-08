"""Favorites across rounds (G11): p_keys of products Lofi showed this giver."""
from __future__ import annotations

from ..errors import NotFound, NotMember
from ..models import MemberDoc
from ..store.base import Store


def set_favorite(store: Store, exchange_id: str, uid: str, p_key: str, saved: bool) -> list[str]:
    def change(ex, m: MemberDoc) -> MemberDoc:
        shown = {p.p_key for r in m.rounds for p in r.products}
        if p_key not in shown:
            raise NotFound("Lofi didn't show you that gift.")
        if saved:
            if p_key not in m.favorites:
                m.favorites.append(p_key)
        else:
            m.favorites = [key for key in m.favorites if key != p_key]
        return m

    return store.update_member(exchange_id, uid, change).favorites


def list_favorites(store: Store, exchange_id: str, uid: str) -> list[str]:
    member = store.get_member(exchange_id, uid)
    if member is None:
        raise NotMember("Join this exchange first.")
    return member.favorites
