"""Version two questionnaire: agreed copy, validation and independent preferences."""

from __future__ import annotations

from ..errors import Invalid
from ..i18n import EN, ZH
from ..i18n import fmt_day as fmt_day_in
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

# The same questions in Simplified Chinese, for people using the app in Chinese. Only the words
# people read change: choice values, validation and what gets stored stay exactly the same
# (the page shows Chinese labels for the English choice values).
TITLES_ZH = {
    1: "你的快乐源泉",
    2: "陌生的那排货架",
    3: "需要一点组装",
    4: "实用还是快乐？",
    5: "值得留着的东西",
    6: "桌上的小位置",
    7: "突然多出的一小时",
    8: "学的过程也是乐趣",
    9: "让你开心的小瞬间",
    10: "日常还是特别时刻？",
    11: "你的风格，还是你的故事？",
    12: "一个还没探索的小好奇",
    13: "专属于你的一个问题",
    14: "Lofi 该避开什么？",
    15: "最后一件正经事",
}

PROMPTS_ZH = {
    1: "最近有什么让你快乐上头的？",
    2: "你发现一家小店：一排货架上是熟悉的心头好，另一排全是没见过的新奇玩意。你会先逛哪边？",
    3: "Lofi 给你留了一个小套件，组装大概要半小时。你更希望它怎么到你手上？",
    4: "两个小物件价格一样：一个能解决每天的小烦恼，另一个没啥用，但能让你会心一笑。你更想要哪个？",
    5: "有什么小东西你一直在用（或一直留着）？它哪里让你舍不得？",
    6: "想象你桌上摆着一个小物件。它应该有多显眼？",
    7: "突然多出一小时空闲。你想留给自己，还是叫上几个朋友一起玩？",
    8: "你在尝试一个新爱好。你更喜欢一上手就玩得开心，还是花几次慢慢摸清门道？",
    9: "想一个你最近真心享受的小瞬间。你当时在做什么？是什么让它这么美好？",
    10: "一个新东西完美融入了你的生活。你会天天用它，还是留到期待已久的特别时刻？",
    11: "Lofi 可以给一个简单的小物件加一个小细节。什么会让它更像是“你的”？",
    12: "最近有什么让你好奇、但还没来得及去探索的？",
    13: "哪怕本来挺喜欢，有什么小细节会让你瞬间被劝退？",
    14: "有什么是 Lofi 应该避开的吗？",
    15: "送礼日是 [date]。这天收礼物方便吗？",
}

SCALES_ZH = {
    2: ["熟悉的心头好", "从没见过的新鲜货"],
    3: ["装好就能用", "拆成零件，我自己动手"],
    4: ["解决日常小烦恼", "给我那份小快乐"],
    6: ["安静地融入我的空间", "让人一眼就注意到"],
    7: ["只属于我的小时光", "大家一起才好玩"],
    8: ["第一分钟就玩得开心", "摸索本身就是乐趣"],
    10: ["变成我的日常", "留给特别时刻"],
    11: ["完全对我胃口的设计", "藏着一段美好回忆的小彩蛋"],
}

HELP_ZH = {
    1: "最多选两个，也可以自己写。",
    5: "实用的、搞笑的、再普通不过的都可以。一两句话就够啦。",
    9: "普通的瞬间也算。一两句话就好，不用写名字或地点。",
    12: "可以是一项技能、一个活动、一个话题，或者特别具体的小东西。“暂时想不到”也完全没问题。",
    13: "简单说说就够啦。",
    # 「百无禁忌」 is how the page shows the "No restrictions" choice (static/js/i18n/zh-quiz.js).
    14: "符合的都可以选；什么都不用避开的话，就只选「百无禁忌」。必须避开的成分、材料或品类，"
    "写在这里就好，不用解释个人或健康原因。",
    15: "如果选更早的日期，你的送礼人会看到这个日期。",
}

PLACEHOLDERS_ZH = {
    5: "那样东西，还有你喜欢它的小细节…",
    9: "一个感觉特别好的小瞬间…",
    12: "我最近有点好奇…",
    13: "一个让我很在意的小细节…",
    14: "还有什么要避开的…",
}


def last_step(ex) -> int:
    """A "just me" campfire (Get my card) has no gift day, so its quiz ends one step early."""
    return GIFT_DAY_STEP - 1 if ex.solo else TOTAL


def question(step, ex, member, lang=EN):
    zh = lang == ZH
    prompts = PROMPTS_ZH if zh else PROMPTS
    data = dict(
        step=step,
        total=last_step(ex),
        version=VERSION,
        estimated_minutes=5,
        title=(TITLES_ZH if zh else TITLES)[step],
        text=prompts[step],
        help_text=(HELP_ZH if zh else HELP).get(step, ""),
        placeholder=(PLACEHOLDERS_ZH if zh else PLACEHOLDERS).get(step, ""),
    )
    if step in SCALES:
        low, high = (SCALES_ZH if zh else SCALES)[step]
        return QuizQuestion(**data, kind="scale", low_label=low, high_label=high)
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
        data["text"] = prompts[step].replace("[date]", fmt_day_in(ex.gift_day, lang))
        # The choice is the value the answer check accepts, so it stays English.
        return QuizQuestion(
            **data, kind="date", choices=[f"Keep {fmt_day(ex.gift_day)}"]
        )
    if step == ADAPTIVE_STEP:
        # Lofi's own question, in the language it was written in. The fixed one (stored in
        # English when the model wasn't used) shows in the reader's language.
        follow_up = member.quiz.follow_up
        data["text"] = follow_up if follow_up and follow_up != PROMPTS[step] else prompts[step]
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


# Chinese words for Lofi's fixed notes when the model isn't used (profile.revised_fallback),
# the same as the page's chip labels (static/js/i18n/zh-quiz.js).
INTERESTS_ZH = {
    "Games": "游戏",
    "Music": "音乐",
    "Food & drinks": "吃吃喝喝",
    "Sports & outdoors": "运动户外",
    "Making things": "手工 DIY",
    "Books & ideas": "读书和思考",
    "Style & spaces": "穿搭和家居",
}
PREFERENCES_ZH = {
    "familiar favorites": "熟悉的心头好",
    "new discoveries": "新鲜发现",
    "ready to use": "拿来就能用",
    "hands-on making": "亲手动手做",
    "practical everyday upgrades": "实用的日常升级",
    "playful little objects": "好玩的小物件",
    "understated design": "低调的设计",
    "expressive design": "吸睛的设计",
    "personal downtime": "一个人的放松时光",
    "shared experiences": "和朋友一起的体验",
    "easy to learn": "上手简单",
    "enjoys a learning curve": "享受慢慢上手的过程",
    "everyday use": "日常使用",
    "special occasions": "特别时刻",
    "personal style": "个人风格",
    "meaningful details": "有意义的小细节",
}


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
