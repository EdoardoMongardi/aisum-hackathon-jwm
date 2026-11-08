"""Version two questionnaire: agreed copy, validation and independent preferences."""

from __future__ import annotations

from ..errors import Invalid
from ..schemas import QuizQuestion
from .quiz_steps import _gift_day, _text, fmt_day

VERSION = 2
TOTAL = 15
ADAPTIVE_STEP = 13
GIFT_DAY_STEP = 15
DEPENDS = "depends"
INTERESTS = (
    "Games",
    "Music",
    "Food & drinks",
    "Sports & outdoors",
    "Making things",
    "Books & ideas",
    "Style & spaces",
    "Something else",
)
EXCLUSIONS = (
    "Food or edible gifts",
    "Scented things",
    "Clothing or size-dependent items",
    "Things that need regular care",
    "Decorative clutter",
    "Something else",
    "No restrictions",
)
AVOID_MAP = {
    "Food or edible gifts": "edible gifts",
    "Scented things": "scented things",
    "Clothing or size-dependent items": "clothing",
    "Things that need regular care": "regular maintenance",
    "Decorative clutter": "decorative clutter",
}

PROMPTS = {
    1: "What have you been happily getting lost in lately?",
    2: "You find a tiny shop with familiar favorites on one shelf and things you've never seen on "
    "another. Where do you start?",
    3: "Lofi leaves you a little kit that takes half an hour to assemble. How would you prefer it "
    "to arrive?",
    4: "Two little objects cost the same. One fixes a daily annoyance. The other does nothing "
    "useful but makes you smile. Which pulls you in?",
    5: "What's one small thing you've kept using—or kept around—and what makes it worth keeping?",
    6: "Imagine one small object on your desk. How much should it stand out?",
    7: "An unexpected free hour appears. Would you rather keep it for yourself or turn it into "
    "something with a few friends?",
    8: "You're trying a new pastime. Would you rather enjoy it immediately or spend a few "
    "sessions getting the hang of it?",
    9: "Think of a small moment you genuinely enjoyed recently. What were you doing, and what "
    "made it enjoyable?",
    10: "Something new fits your life perfectly. Would you rather reach for it every day or save "
    "it for occasions you look forward to?",
    11: "Lofi can add one tiny detail to an otherwise simple object. What would make it feel more "
    "yours?",
    12: "What's something you've been curious about lately but haven't explored yet?",
    13: "What's one detail that can put you off something you otherwise like?",
    14: "Anything Lofi should steer clear of?",
    15: "The exchange is on [date]. Does that work for your gift?",
}

TITLES = {
    1: "What's caught your attention?",
    2: "The unfamiliar shelf",
    3: "A little assembly required",
    4: "Useful or delightful?",
    5: "Something worth keeping",
    6: "A place on your desk",
    7: "An unexpected free hour",
    8: "Learning is part of it",
    9: "A little moment you enjoyed",
    10: "Everyday or special moments?",
    11: "Your style or your story?",
    12: "A little unexplored curiosity",
    13: "One question just for you",
    14: "What should Lofi avoid?",
    15: "One last practical thing",
}

SCALES = {
    2: ["Familiar favorites", "Things I've never seen"],
    3: ["Finished and ready to use", "In pieces, so I can make it"],
    4: ["Fix the daily annoyance", "Give me the little delight"],
    6: ["Blend quietly into my space", "Be the first thing people notice"],
    7: ["A little time just for me", "Something we can enjoy together"],
    8: ["Enjoy it from the first minute", "Figuring it out is part of the fun"],
    10: ["Make it part of my everyday", "Keep it for special moments"],
    11: [
        "A design that perfectly fits my taste",
        "A subtle reference to a favorite memory",
    ],
}

HELP = {
    1: "Choose up to two, or add your own.",
    5: "It can be useful, silly, or completely ordinary. One or two sentences is plenty.",
    9: "An ordinary moment counts. One or two sentences, without names or locations, is enough.",
    12: "It could be a skill, an activity, a topic, or something wonderfully specific. “Nothing "
    "comes to mind” is fine too.",
    13: "A short answer is plenty.",
    14: "Choose any that apply. Choose “No restrictions” on its own. If an ingredient, material, "
    "or category must be avoided, name it here. No personal or medical explanation needed.",
    15: "If you choose an earlier date, your giver will see it.",
}

PLACEHOLDERS = {
    5: "The thing, and the little detail you like about it…",
    9: "A small moment that felt especially good…",
    12: "I've been a little curious about…",
    13: "One little detail that makes a difference…",
    14: "Anything else to avoid…",
}


def question(step, ex, member):
    data = dict(
        step=step,
        total=TOTAL,
        version=VERSION,
        estimated_minutes=5,
        title=TITLES[step],
        text=PROMPTS[step],
        help_text=HELP.get(step, ""),
        placeholder=PLACEHOLDERS.get(step, ""),
    )
    if step in SCALES:
        return QuizQuestion(
            **data, kind="scale", low_label=SCALES[step][0], high_label=SCALES[step][1]
        )
    if step in (1, 14):
        return QuizQuestion(
            **data,
            kind="multi",
            choices=list(INTERESTS if step == 1 else EXCLUSIONS),
            allow_free_text=True,
            max_choices=2 if step == 1 else None,
            exclusive_choice="No restrictions" if step == 14 else None,
        )
    if step == GIFT_DAY_STEP:
        data["text"] = PROMPTS[step].replace("[date]", fmt_day(ex.gift_day))
        return QuizQuestion(
            **data, kind="date", choices=[f"Keep {fmt_day(ex.gift_day)}"]
        )
    if step == ADAPTIVE_STEP:
        data["text"] = member.quiz.follow_up or PROMPTS[step]
    return QuizQuestion(**data, kind="text")


def normalize(step, answer, ex, today):
    if step == GIFT_DAY_STEP:
        return _gift_day(answer, ex, today)
    if answer is None:
        return None
    if step in SCALES:
        if answer == DEPENDS:
            return DEPENDS
        if type(answer) is not int or not 1 <= answer <= 10:
            raise Invalid("Choose a whole-number level from 1 to 10, Depends, or Skip.")
        return answer
    if step in (1, 14):
        if (
            not isinstance(answer, list)
            or len(answer) > 12
            or not all(isinstance(a, str) for a in answer)
        ):
            raise Invalid("Choose the options or add a short note.")
        values = list(dict.fromkeys(t for a in answer if (t := _text(a))))
        choices = INTERESTS if step == 1 else EXCLUSIONS
        selected = [v for v in values if v in choices]
        extra = [v for v in values if v not in choices]
        if len(extra) > 1 or (step == 1 and len(selected) > 2):
            raise Invalid("Choose up to two interests and add at most one short note.")
        if "Something else" in values and not extra:
            raise Invalid("Add a short note for Something else, or skip it.")
        if "No restrictions" in values and len(values) != 1:
            raise Invalid("Choose No restrictions on its own.")
        return values or None
    if not isinstance(answer, str):
        raise Invalid("Write a short answer or skip this question.")
    return _text(answer)


def raw_texts(ans):
    out = [ans[s] for s in (5, 9, 12, 13) if isinstance(ans.get(s), str)]
    for step, choices in ((1, INTERESTS), (14, EXCLUSIONS)):
        out.extend(v for v in ans.get(step, []) or [] if v not in choices)
    return out


def safety_answers(ans):
    """Reuse the existing privacy checks without interpreting new step IDs as old ones."""
    return {
        6: raw_texts(ans),
        7: "; ".join(v for v in ans.get(14, []) or [] if v not in EXCLUSIONS) or None,
    }


def preferences(ans):
    # These phrases describe separate dimensions; no aggregate personality score.
    labels = {
        2: ("familiar favorites", "new discoveries"),
        3: ("ready to use", "hands-on making"),
        4: ("practical everyday upgrades", "playful little objects"),
        6: ("understated design", "expressive design"),
        7: ("personal downtime", "shared experiences"),
        8: ("easy to learn", "enjoys a learning curve"),
        10: ("everyday use", "special occasions"),
        11: ("personal style", "meaningful details"),
    }
    return [
        ends[0 if ans[s] <= 3 else 1]
        for s, ends in labels.items()
        if type(ans.get(s)) is int and (ans[s] <= 3 or ans[s] >= 8)
    ]


def model_items(member):
    items = []
    for turn in member.quiz.turns:
        if turn.step >= TOTAL or turn.answer is None:
            continue
        item = {"question": turn.question, "answer": turn.answer}
        if turn.step in SCALES:
            item["scale"] = {"1": SCALES[turn.step][0], "10": SCALES[turn.step][1]}
        items.append(item)
    return items
