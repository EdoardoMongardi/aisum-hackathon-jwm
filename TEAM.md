# Team JWM — start here

Kickoff: **Nov 7, 9:00 AM PT (12:00 PM ET)**. Before kickoff we only set up; building
starts at kickoff.

- **The rules every person and every coding agent follows are in [AGENTS.md](AGENTS.md).**
  Claude Code, Codex and Cursor read it on their own. Read it once yourself too. The
  three that matter most:
  - code with your own Claude / Codex, never on the AISUM LLM budget;
  - keys only in `.env` and `.claude/settings.local.json`;
  - the repo stays private.
- What we're building: [docs/PRODUCT.md](docs/PRODUCT.md) (filled in at kickoff).
- How AISUM's tools behave: [docs/aisum-api.md](docs/aisum-api.md).

## Get set up (about 10 minutes)

1. Accept the GitHub invite to this repo, then clone **this repo**. Not the public kit
   linked in the email: that one points Claude Code at the AISUM gateway.

   ```bash
   git clone https://github.com/EdoardoMongardi/aisum-hackathon-jwm
   ```

2. In the repo folder, create `.env` with the `.env` block from the AISUM setup email.
3. Optional, for AISUM's product tools inside Claude Code: copy
   `.claude/settings.local.json.example` to `.claude/settings.local.json` and put the MCP
   key in it. Only `AISUM_TEAM_KEY`, nothing else ([docs/claude-code.md](docs/claude-code.md)).
4. Install, and turn on the commit hook that blocks keys (needs `uv`):

   ```bash
   uv venv --python 3.11 .venv
   uv pip install --python .venv/bin/python -r requirements.txt -r requirements-dev.txt
   git config core.hooksPath .githooks
   ```

5. Check everything works: `scripts/check.sh` should end with "All checks passed."
6. Run the app:

   ```bash
   .venv/bin/python -m uvicorn src.main:app --reload
   ```

   Type `http://localhost:8000` into your browser (not `127.0.0.1`) and sign in with the
   Google account from your application. Then run the six cards: each should end with a
   green ✓.

## Day to day

- One branch per task (`<your-name>/<topic>`). Run `scripts/check.sh` before you push;
  GitHub runs it again on every push.
- A human merges into `main`, never an agent. Merge every 1–2 hours to keep conflicts small.
- Deploy only with `scripts/deploy.sh`, from an up-to-date `main`, after telling the team.

## The deployed app

- Live at <https://app-506494140320.us-central1.run.app>: Cloud Run service `app`, region
  `us-central1`, project `aisum-hackathon-mike`. Google sign-in already works there.
- It must stay up from **Nov 8, 1:00 PM PT to Dec 3, 1:00 PM PT**. Sign-ins in that
  window are what the judges count.
- LLM budget left: `.venv/bin/python -m src.budget`.
