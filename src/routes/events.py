"""POST /api/events: funnel events (M1). Public and free: it stores nothing and writes one
log line with the event name and, when given, the exchange id. Never personal data."""
from __future__ import annotations

import json
import re

from fastapi import APIRouter, Response
from pydantic import BaseModel, Field

router = APIRouter()

EVENTS = frozenset({
    "link_opened", "signed_in", "sign_in_closed", "sign_in_error", "exchange_created", "voted",
    "quiz_finished", "card_saved", "card_shared", "draw", "ticket_scratched", "round_requested",
    "question_asked", "buy_link_clicked", "reveal_opened", "reveal_picture_saved",
    "reveal_picture_shared",
    # the share bar (static/js/components/ShareBar.js)
    "card_link_shared", "card_story_shared", "invite_link_shared", "invite_story_shared",
    "invite_picture_shared", "invite_picture_saved", "share_link_copied",
})
ID_RE = re.compile(r"^[abcdefghjkmnpqrstuvwxyz23456789]{10}$")


class EventIn(BaseModel):
    name: str = Field(max_length=40)
    exchange_id: str | None = Field(default=None, max_length=10)


@router.post("/api/events", status_code=204)
def record_event(event: EventIn) -> Response:
    if event.name in EVENTS:
        exchange_id = event.exchange_id if event.exchange_id and ID_RE.match(event.exchange_id) else None
        # Cloud Logging reads one JSON object per line as a structured entry.
        print(json.dumps({"severity": "INFO", "message": f"event {event.name}",
                          "event": event.name, "exchange_id": exchange_id}), flush=True)
    return Response(status_code=204)
