"""Manual check of Lofi against the real LLM gateway and AISUM catalog: ONE quiz finish
(1 model call) and ONE gift round (2 model calls, up to 12 text searches).

It spends about $0.01 of the team's $150 LLM budget. Run it by hand, only when you change a
prompt or the round engine, and never in a loop:

    .venv/bin/python scripts/smoke_lofi.py --yes

Nothing is saved: it uses the in-memory store.
"""
import asyncio
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace

if __name__ == "__main__" and "--yes" not in sys.argv[1:]:
    raise SystemExit("This spends about $0.01 of the team's LLM budget. Add --yes to run it.")

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from src import llm_client  # noqa: E402
from src.agent import gifts, profile  # noqa: E402
from src.agent.quiz_steps import question  # noqa: E402
from src.mcp_client import McpClient  # noqa: E402
from src.models import ExchangeDoc, MemberDoc, QuizTurn  # noqa: E402
from src.store.base import DrawResult  # noqa: E402
from src.store.memory import MemoryStore  # noqa: E402

ANSWERS = {1: ["ENFP", "Gemini"], 2: "Woman", 3: ["Chill", "Sweet and caring"],
           4: "Café hopping", 5: ["Coffee or matcha", "Candles and cozy decor", "Taylor Swift"],
           6: "Making latte art at home", 7: "I'm allergic to peanuts"}


def now() -> datetime:
    return datetime.now(timezone.utc)


def person(uid: str) -> MemberDoc:
    return MemberDoc(uid=uid, first_name=uid.title(), email=f"{uid}@example.com", joined_at=now())


async def main() -> int:
    llm = SimpleNamespace(chat=llm_client.chat)
    store = MemoryStore()
    ex = ExchangeDoc(id="smoke", name="Smoke test", occasion="christmas",
                     gift_day=date.today() + timedelta(days=20), timezone="America/New_York",
                     style="in_person", budget_mode="lucky", floor=20,
                     tops={"chill": 50, "spicy": 100, "wild": 300}, organizer_uid="giver",
                     organizer_first_name="Giver", created_at=now())
    store.create_exchange(ex, person("giver"))
    for uid in ("mia", "ben"):
        store.join("smoke", person(uid), 16)
    mia = store.get_member("smoke", "mia")
    mia.quiz.turns = [QuizTurn(step=s, question=question(s, ex, mia).text, answer=a)
                      for s, a in ANSWERS.items()]

    print("== Quiz finish (1 model call)")
    prof = await profile.build_profile(store, llm, now, mia)
    print(prof.model_dump_json(indent=2))

    loop = {"giver": "mia", "mia": "ben", "ben": "giver"}

    def plan(e, members):
        e.status, e.ladder, e.drawn_at = "drawn", "spicy", now()
        for m in members:
            m.in_draw, m.recipient_uid, m.amount, m.profile = True, loop[m.uid], 60, prof
            m.quiz.done = True
        return DrawResult(exchange=e, members=members)

    store.draw("smoke", plan)
    print("\n== Gift round at $60 (2 model calls)")
    mcp = McpClient()
    try:
        ctx = gifts.start_round(store, llm, mcp, now, "smoke", "giver", "something cozy")
        async for event in gifts.run_round(ctx):
            print(event.model_dump_json(indent=2) if event.type != "step" else f"  {event.text}")
            if event.type == "done":
                return 0
    finally:
        await mcp.aclose()
    return 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
