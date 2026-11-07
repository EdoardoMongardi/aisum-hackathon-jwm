"""The 16 Gift Personality types (PRD section 8) and the occasions (C2, C2a).

Shared by Lofi, the API (GET /api/meta) and the page. Keys never change once shipped:
they are stored in Firestore and used as image file names.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta


@dataclass(frozen=True)
class Persona:
    key: str
    name: str
    vibe: str
    gift_category: str
    domains: tuple[str, ...]   # AISUM `domain` values Lofi leans on
    broad: bool                # fits almost anyone; used when answers point nowhere specific

    @property
    def image_url(self) -> str:
        return f"/static/img/personas/{self.key}.webp"


PERSONAS: tuple[Persona, ...] = (
    Persona("golden_retriever", "Golden Retriever Energy", "Sunny, social, down for anything",
            "Crowd-pleasers: games, cozy goods, treats", ("toys", "home_living", "kitchen"), True),
    Persona("black_cat", "Black Cat Energy", "Low-key, selective, secretly sweet",
            "Moody-cozy: candles, decor, headphones", ("home_living", "electronics"), True),
    Persona("certified_chill", "Certified Chill", "Unbothered, comfort first",
            "Comfy upgrades: hoodies, slippers, blankets", ("fashion", "home_living"), True),
    Persona("treat_yo_self", "Treat Yo' Self", "Lives for little luxuries",
            "Small indulgences: minis, candles, cute accessories",
            ("beauty", "home_living", "jewelry_bags"), True),
    Persona("main_character", "Main Character", "Made for the moment",
            "Statement pieces: fashion and accessories", ("fashion", "jewelry_bags"), True),
    Persona("snack_goblin", "Snack Goblin", "Always has snacks",
            "Snacks and treat gadgets", ("kitchen",), False),
    Persona("let_them_cook", "Let Them Cook", "Cooking, in every sense",
            "Cooking gadgets and cookware", ("kitchen",), False),
    Persona("iced_coffee_era", "Iced Coffee Era", "Runs on caffeine (or matcha)",
            "Coffee, tea and drinkware", ("kitchen",), False),
    Persona("gym_rat", "Gym Rat", "Locked in, never skips leg day",
            "Training gear", ("sports",), False),
    Persona("gorpcore", "Gorpcore", "Dresses for a hike, even to class",
            "Outdoor gear and fleece", ("sports", "fashion", "tools"), False),
    Persona("ball_knowledge", "Ball Knowledge", "Knows every stat and every score",
            "Sports and game-day gear", ("sports", "fashion"), False),
    Persona("final_boss", "Final Boss", "Undefeated in every game",
            "Gaming gear", ("electronics", "toys"), False),
    Persona("gadget_goblin", "Gadget Goblin", "First to try every gadget",
            "Tech gadgets and accessories", ("electronics",), False),
    Persona("academic_weapon", "Academic Weapon", "Library regular, top of the curve",
            "Study gear: desk setup, planners, books", ("office", "electronics"), False),
    Persona("skincare_era", "Skincare Era", "Glowing, ten-step routine",
            "Skincare and beauty", ("beauty",), False),
    Persona("smells_expensive", "Smells Expensive", "Effortlessly put-together",
            "Fragrance, grooming and accessories", ("beauty", "fashion", "jewelry_bags"), False),
)
PERSONA_BY_KEY = {p.key: p for p in PERSONAS}
BROAD_KEYS = tuple(p.key for p in PERSONAS if p.broad)


@dataclass(frozen=True)
class Occasion:
    key: str
    label: str


OCCASIONS: tuple[Occasion, ...] = (
    Occasion("singles_day", "Singles' Day (11/11)"),
    Occasion("friendsgiving", "Friendsgiving / Thanksgiving"),
    Occasion("black_friday", "Black Friday"),
    Occasion("christmas", "Christmas"),
    Occasion("hanukkah", "Hanukkah"),
    Occasion("new_year", "New Year"),
    Occasion("custom", "Custom"),
)
OCCASION_BY_KEY = {o.key: o for o in OCCASIONS}

# The evening Hanukkah begins. Extend the table each year.
_HANUKKAH = {2026: date(2026, 12, 4), 2027: date(2027, 12, 24), 2028: date(2028, 12, 12)}


def _thanksgiving(year: int) -> date:
    """The fourth Thursday of November."""
    first = date(year, 11, 1)
    first_thursday = first + timedelta(days=(3 - first.weekday()) % 7)
    return first_thursday + timedelta(weeks=3)


def _on(key: str, year: int) -> date | None:
    if key == "singles_day":
        return date(year, 11, 11)
    if key == "friendsgiving":
        return _thanksgiving(year)
    if key == "black_friday":
        return _thanksgiving(year) + timedelta(days=1)
    if key == "christmas":
        return date(year, 12, 25)
    if key == "hanukkah":
        return _HANUKKAH.get(year)
    if key == "new_year":
        return date(year, 12, 31)
    return None   # custom: the organizer picks any date


def suggested_gift_day(key: str, today: date) -> date | None:
    """The next date of an occasion, today or later (C2). None for custom."""
    for year in (today.year, today.year + 1):
        day = _on(key, year)
        if day and day >= today:
            return day
    return None


def occasion_label(key: str, custom_name: str | None) -> str:
    if key == "custom":
        return custom_name.strip() if custom_name and custom_name.strip() else "Gift exchange"
    return OCCASION_BY_KEY[key].label
