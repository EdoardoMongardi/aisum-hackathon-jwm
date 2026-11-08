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
    """The group's ladder (D3). Each vote means "up to" its wildest tick, and a vote with no
    ticks counts as Chill, the minimum everyone accepts by joining. The group gets the mildest
    of those, so a Lucky Draw always has tickets and never falls back to Classic.

    `votes` has one entry per participant in the draw.
    """
    def up_to(ticks: frozenset[str]) -> int:
        return max((LADDERS.index(name) for name in ticks if name in LADDERS), default=0)

    return LADDERS[min((up_to(v) for v in votes), default=0)]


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
    # Kept between the floor and the top: with custom tops (C4) rounding could step outside.
    middle = [min(top, max(floor, round_amount(floor * ratio**i))) for i in range(1, tiers - 1)]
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
