import random

import pytest

from src.domain.draw import (
    MAX_PARTICIPANTS, MIN_PARTICIPANTS, Tier, assign_loop, build_pile, build_tiers,
    choose_ladder, ladder_amounts, ladder_tops, round_amount, tier_counts)

SIZES = range(MIN_PARTICIPANTS, MAX_PARTICIPANTS + 1)


@pytest.mark.parametrize("x, expected", [(12.5, 15), (49.3, 50), (44.7, 45), (121.6, 120),
                                         (25, 25), (300, 300), (1, 5), (199, 200), (240, 250)])
def test_round_amount(x, expected):
    assert round_amount(x) == expected


def test_ladder_tops_match_the_prd_example():
    assert ladder_tops(20) == {"chill": 50, "spicy": 100, "wild": 300}
    assert ladder_tops(10) == {"chill": 25, "spicy": 50, "wild": 150}


@pytest.mark.parametrize("votes, expected", [
    ([{"chill", "spicy", "wild"}] * 5, "wild"),
    ([{"chill", "wild"}, {"wild"}], "wild"),            # ticks needn't be "in order"
    ([{"chill", "spicy", "wild"}, {"chill", "spicy"}], "spicy"),
    ([{"chill", "spicy", "wild"}, {"chill"}], "chill"),
    ([{"chill", "spicy", "wild"}, set()], "chill"),    # no tick counts as Chill
    ([{"wild"}, {"chill"}], "chill"),                   # a vote means "up to" its wildest tick
    ([{"chill", "wild"}, {"spicy"}], "spicy"),
    ([], "chill"),
])
def test_choose_ladder(votes, expected):
    assert choose_ladder([frozenset(v) for v in votes]) == expected


@pytest.mark.parametrize("n", SIZES)
def test_tier_counts_sum_to_group_size_as_a_pyramid(n):
    counts = tier_counts(n)
    assert sum(counts) == n
    assert counts[0] >= 1
    assert counts == sorted(counts)  # never more expensive tickets than cheaper ones


def test_tier_counts_examples():
    assert tier_counts(3) == [1, 2]
    assert tier_counts(7) == [1, 2, 4]
    assert tier_counts(10) == [1, 2, 3, 4]   # the PRD's 10-person example
    assert tier_counts(16) == [2, 3, 5, 6]


@pytest.mark.parametrize("n", [2, 17])
def test_tier_counts_rejects_out_of_range(n):
    with pytest.raises(ValueError):
        tier_counts(n)


def test_ladder_amounts_match_the_prd_examples():
    assert ladder_amounts(20, 300, 4) == [300, 120, 50, 20]   # Wild, 10 people (T1)
    assert ladder_amounts(20, 100, 3) == [100, 45, 20]        # Spicy, 7 people (journey 6.3)
    assert ladder_amounts(20, 50, 2) == [50, 20]


def test_classic_like_ladder_is_one_amount():
    assert ladder_amounts(20, 20, 4) == [20]


@pytest.mark.parametrize("n", SIZES)
@pytest.mark.parametrize("floor", [5, 7, 13, 20, 35, 100])
@pytest.mark.parametrize("ladder", ["chill", "spicy", "wild"])
def test_build_tiers_always_covers_everyone(n, floor, ladder):
    top = ladder_tops(floor)[ladder]
    tiers = build_tiers(n, floor, top)
    assert sum(t.count for t in tiers) == n
    amounts = [t.amount for t in tiers]
    assert amounts == sorted(set(amounts), reverse=True)     # distinct, most expensive first
    assert tiers[-1].amount == floor and tiers[0].amount == max(top, floor)
    assert tiers[-1].name == "puppy"
    if len(tiers) > 1:
        assert tiers[0].name == "golden"


def test_build_tiers_merges_tiers_that_round_to_the_same_amount():
    tiers = build_tiers(16, 5, 15)    # 4 tiers wanted, but $5 -> $15 can't hold 4 round amounts
    assert sum(t.count for t in tiers) == 16
    assert len({t.amount for t in tiers}) == len(tiers)


@pytest.mark.parametrize("n", SIZES)
def test_build_pile_has_one_ticket_per_person(n):
    tiers = build_tiers(n, 20, 300)
    pile = build_pile(tiers, random.Random(1))
    assert len(pile) == n
    assert [t.index for t in pile] == list(range(n))
    for tier in tiers:
        assert sum(1 for t in pile if t.tier == tier.name and t.amount == tier.amount) == tier.count


def test_build_pile_is_shuffled_and_repeatable():
    tiers = [Tier("golden", 300, 1), Tier("puppy", 20, 9)]
    a = build_pile(tiers, random.Random(42))
    b = build_pile(tiers, random.Random(42))
    assert a == b
    assert {t.amount for t in a} == {300, 20}


@pytest.mark.parametrize("n", SIZES)
def test_assign_loop_is_one_cycle_without_pairs(n):
    uids = [f"u{i}" for i in range(n)]
    loop = assign_loop(uids, random.Random(n))
    assert sorted(loop) == sorted(uids) and sorted(loop.values()) == sorted(uids)
    assert all(giver != recipient for giver, recipient in loop.items())
    assert all(loop[loop[u]] != u for u in uids)          # nobody gets each other
    seen, u = set(), uids[0]
    while u not in seen:                                   # one single loop
        seen.add(u)
        u = loop[u]
    assert len(seen) == n


def test_assign_loop_rejects_bad_input():
    with pytest.raises(ValueError):
        assign_loop(["a", "b"], random.Random(0))
    with pytest.raises(ValueError):
        assign_loop(["a", "a", "b"], random.Random(0))
