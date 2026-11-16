"""The numbers on /team, the team's stats page: sign-ins, how far people get, campfires and the
LLM budget. Only team accounts can open it (src/routes/team.py). It holds counts and times,
never names or emails, and leaves the team's own accounts out of every number.
"""
from __future__ import annotations

import logging
import re
import time
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone

import google.auth
from google.auth.exceptions import DefaultCredentialsError
from google.auth.transport.requests import AuthorizedSession

from . import config
from .domain.dates import KEYS_END, SCORE_START
from .domain.draw import MIN_PARTICIPANTS
from .limits import LLM_CALLS_PER_DAY, utc_day
from .models import ExchangeDoc
from .store.base import MemberStat, SignIn

log = logging.getLogger("corgift.team")

CACHE_SECONDS = 60      # the page asks every minute; counting more often adds nothing
SIGN_IN_LIST = "https://identitytoolkit.googleapis.com/v1/projects/{project}/accounts:batchGet"
PAGE_SIZE = 1000        # the most accounts the sign-in list sends at once

# How far each person got, in order after joining a campfire. Each step counts people.
FUNNEL = ("quiz_done", "in_draw", "has_amount", "asked_lofi", "saved_gift", "revealed")


@dataclass(frozen=True)
class Account:
    """One Google account in the project's sign-in list (Firebase Authentication)."""
    uid: str
    email: str
    created: datetime | None
    last_sign_in: datetime | None


def _from_ms(value) -> datetime | None:
    return datetime.fromtimestamp(int(value) / 1000, timezone.utc) if value else None


class FirebaseAccounts:
    """Reads the sign-in list as the server's own Google identity (on Cloud Run, its service
    account). Raises when that identity may not read it."""

    def __init__(self, project_id: str, credentials=None):
        self.project_id = project_id
        self.credentials = credentials      # None: the server's own

    def __call__(self) -> list[Account]:
        credentials = self.credentials or google.auth.default(
            scopes=["https://www.googleapis.com/auth/cloud-platform"])[0]
        url = SIGN_IN_LIST.format(project=self.project_id)
        accounts: list[Account] = []
        page = None
        with AuthorizedSession(credentials) as session:
            while True:
                params = {"maxResults": PAGE_SIZE, **({"nextPageToken": page} if page else {})}
                answer = session.get(url, params=params, timeout=20)
                answer.raise_for_status()
                body = answer.json()
                accounts += [Account(uid=u.get("localId", ""), email=(u.get("email") or "").lower(),
                                     created=_from_ms(u.get("createdAt")),
                                     last_sign_in=_from_ms(u.get("lastLoginAt")))
                             for u in body.get("users", [])]
                page = body.get("nextPageToken")
                if not page:
                    return accounts


def error_code(error: Exception) -> str:
    """A short code for why a request failed, for the team to look up: the HTTP status and
    Google's one-word reason (HTTP 403 PERMISSION_DENIED), or the kind of error. Never the
    error's own words, which can hold addresses or names."""
    answer = getattr(error, "response", None)
    status = getattr(answer, "status_code", None)
    if not status:
        return type(error).__name__
    try:
        body = answer.json()["error"]
    except Exception:
        body = {}
    # Newer replies name the reason in "status". The sign-in list's older format starts its
    # message with it ("INSUFFICIENT_PERMISSION : ..."); only that first word is kept.
    words = [str(body.get("status") or ""), str(body.get("message") or "").split(":", 1)[0].strip()]
    word = next((w for w in words if re.fullmatch(r"[A-Z_]{1,40}", w)), "")
    return f"HTTP {status} {word}" if word else f"HTTP {status}"


def sign_in_problem(error: Exception) -> str:
    """Why the sign-in list didn't load, in plain words and a code."""
    if isinstance(error, DefaultCredentialsError):
        return "This server has no Google identity to read the sign-in list (normal on a laptop)."
    code = error_code(error)
    status = getattr(getattr(error, "response", None), "status_code", None)
    if status in (401, 403):
        return (f"This server isn't allowed to read the sign-in list ({code}). Its service account "
                "needs Firebase Authentication read access.")
    return f"The sign-in list didn't load ({code}). The page tries again within a minute."


def counted_at(account: Account) -> datetime | None:
    """When an account starts counting toward the score: the first of its creation and its
    latest sign-in that falls inside the window, or None."""
    inside = [t for t in (account.created, account.last_sign_in)
              if t and SCORE_START <= t < KEYS_END]
    return min(inside) if inside else None


def _iso(t: datetime) -> str:
    return t.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def build_stats(*, now: datetime, team: frozenset[str], exchanges: list[ExchangeDoc],
                members: list[MemberStat], counters: dict[str, dict[str, int]],
                accounts: list[Account] | None, accounts_problem: str | None,
                budget: float | None, spent: float | None, spend_log: dict[str, float],
                sign_ins: list[SignIn] = ()) -> dict:
    """Everything the page shows, as counts and times only."""
    team_uids = {m.uid for m in members if m.email.lower() in team}
    team_uids |= {a.uid for a in accounts or [] if a.email.lower() in team}
    team_uids |= {s.uid for s in sign_ins if s.email.lower() in team}

    # "Just me" campfires (Get my card) aren't campfires: they get their own row.
    solo_ids = {e.id for e in exchanges if e.solo}
    solos = [m for m in members if m.exchange_id in solo_ids and m.uid not in team_uids]
    members = [m for m in members if m.exchange_id not in solo_ids]
    exchanges = [e for e in exchanges if not e.solo]
    group_joins = defaultdict(list)
    for m in members:
        group_joins[m.uid].append(m.joined_at)
    solo = {"started": len(solos), "finished": sum(1 for m in solos if m.quiz_done),
            "then_campfire": sum(1 for s in solos
                                  if any(t >= s.joined_at for t in group_joins[s.uid]))}

    # Everyone outside the team who joined a campfire, with the furthest steps they reached.
    people: dict[str, dict] = {}
    for m in members:
        if m.uid in team_uids:
            continue
        person = people.setdefault(m.uid, {"joined": m.joined_at})
        person["joined"] = min(person["joined"], m.joined_at)
        for step in FUNNEL:
            person[step] = person.get(step, False) or getattr(m, step)
    # Everyone outside the team this app has seen: signed in (the server's own notes, see
    # main.NoteSignIns), joined a campfire, or got their card alone; each from the first time.
    # The top number falls back to this while the sign-in list doesn't load.
    used = {uid: person["joined"] for uid, person in people.items()}
    firsts = [(s.uid, s.joined_at) for s in solos]
    firsts += [(s.uid, s.first_seen) for s in sign_ins if s.uid not in team_uids]
    for uid, at in firsts:
        used[uid] = min(used.get(uid, at), at)
    funnel = [{"step": "joined", "count": len(people)}] + [
        {"step": step, "count": sum(1 for p in people.values() if p[step])} for step in FUNNEL]

    # A campfire counts once anyone outside the team is in it.
    by_campfire = defaultdict(list)
    for m in members:
        by_campfire[m.exchange_id].append(m)
    outside = [e for e in exchanges if any(m.uid not in team_uids for m in by_campfire[e.id])]
    sizes = Counter(e.member_count for e in outside)
    campfires = {
        "total": len(exchanges),
        "outside": len(outside),
        "created": sorted(_iso(e.created_at) for e in outside),
        "status": dict(Counter(e.status for e in outside)),
        "ready_to_draw": sum(1 for e in outside
                             if e.status == "open" and e.member_count >= MIN_PARTICIPANTS),
        "sizes": {str(size): sizes[size] for size in sorted(sizes)},
        "occasions": dict(Counter(e.occasion for e in outside).most_common()),
        "outside_organizers": len({e.organizer_uid for e in exchanges
                                   if e.organizer_uid not in team_uids}),
    }

    if accounts is None:
        signins = {"available": False, "problem": accounts_problem, "outside_ever": None,
                   "counted": []}
    else:
        outside_accounts = [a for a in accounts if a.uid not in team_uids]
        counted = sorted(t for t in map(counted_at, outside_accounts) if t)
        signins = {"available": True, "problem": None, "outside_ever": len(outside_accounts),
                   "counted": [_iso(t) for t in counted]}

    today = f"llm:{utc_day(lambda: now)}"
    calls = [c.get(today, 0) for uid, c in counters.items() if uid not in team_uids]
    llm = {"budget": budget, "spent": spent,
           "log": [[hour, value] for hour, value in sorted(spend_log.items())],
           "calls_today": sum(calls), "daily_limit": LLM_CALLS_PER_DAY,
           "at_daily_limit": sum(1 for n in calls if n >= LLM_CALLS_PER_DAY)}

    return {"updated_at": _iso(now),
            "window": {"start": _iso(SCORE_START), "end": _iso(KEYS_END)},
            "team_accounts": len(team),
            "signins": signins,
            "people": {"joined": sorted(_iso(p["joined"]) for p in people.values()),
                       "used": sorted(_iso(t) for t in used.values()),
                       "funnel": funnel},
            "campfires": campfires,
            "solo": solo,
            "llm": llm}


def collect(state) -> dict:
    """Reads everything once. If the sign-in list or the budget fails, the rest still shows."""
    store, now = state.store, state.clock()
    try:
        accounts, problem = state.accounts(), None
    except Exception as error:
        accounts, problem = None, sign_in_problem(error)
        log.warning("sign-in list unreadable: %s", error_code(error))
    try:
        budget, spent = state.spend()
    except Exception as error:      # network or gateway trouble: show the rest
        budget = spent = None
        log.warning("spend lookup failed: %s", type(error).__name__)
    spend_log = store.get_spend_log()
    hour = now.astimezone(timezone.utc).strftime("%Y-%m-%dT%H")
    if spent is not None and hour not in spend_log:
        store.add_spend_point(hour, spent)      # one note an hour draws the spend chart
        spend_log[hour] = spent
    return build_stats(now=now, team=config.TEAM_EMAILS, exchanges=store.list_all_exchanges(),
                       members=store.list_member_stats(), counters=store.list_user_counters(),
                       accounts=accounts, accounts_problem=problem, budget=budget, spent=spent,
                       spend_log=spend_log, sign_ins=store.list_sign_ins())


def team_stats(state) -> dict:
    """collect(), at most once a minute per server."""
    saved = getattr(state, "team_stats", None)
    if saved and time.monotonic() - saved[0] < CACHE_SECONDS:
        return saved[1]
    payload = collect(state)
    state.team_stats = (time.monotonic(), payload)
    return payload
