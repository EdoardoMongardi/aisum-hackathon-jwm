# Team JWM — setup notes

Read this before kickoff: **Nov 7, 9:00 AM PT (12:00 PM ET)**. Before kickoff we only set
up; building starts at kickoff.

## Rules we follow

- **Code with your own Claude / Codex. Never use the AISUM LLM budget for coding.** Both
  AISUM LLM keys spend one $150 budget, and the app needs it for real users until Dec 3.
  Don't add `ANTHROPIC_AUTH_TOKEN` or `ANTHROPIC_BASE_URL` anywhere, and don't start
  `claude` or `codex` from a terminal where you loaded `.env`.
- **Keys live only in `.env` and `.claude/settings.local.json`.** Both are ignored by git.
  Never put a key in a tracked file, a chat, Slack or a screenshot.
- **The repo stays private.** Push only to `origin` (this repo). The `upstream` remote
  (AISUM's public kit) has pushing turned off.

## Get set up (about 10 minutes)

1. Accept the GitHub invite to this repo, then clone **this repo**, not the public kit
   linked in the email (the kit points Claude Code at the AISUM gateway):

   ```bash
   git clone https://github.com/EdoardoMongardi/aisum-hackathon-jwm
   ```

2. Create `.env` in the repo folder with the `.env` block from the AISUM setup email.
3. Optional, to use the AISUM product tools inside Claude Code: copy
   `.claude/settings.local.json.example` to `.claude/settings.local.json` and put the MCP
   key in it. Only `AISUM_TEAM_KEY`, nothing else. Details: [docs/claude-code.md](docs/claude-code.md).
4. Install and run (needs `uv`):

   ```bash
   uv venv --python 3.11 .venv
   uv pip install --python .venv/bin/python -r requirements.txt
   .venv/bin/python -m uvicorn src.main:app --reload
   ```

5. Type `http://localhost:8000` into your browser (not `127.0.0.1`), sign in with the
   Google account from your application, and run the six cards. Each should end with a
   green ✓. If every card fails with `401`, pull the latest `main`: an early fix covers
   Pythons that have no certificate list of their own.

## The deployed app

- Live at <https://app-506494140320.us-central1.run.app>: Cloud Run service `app`, region
  `us-central1`, project `aisum-hackathon-mike`. Google sign-in already works there.
- Redeploy only with that same service name and region ([docs/deploy.md](docs/deploy.md)),
  so the URL and its sign-in approval stay the same. Say so in the team chat before you
  deploy: the last deploy wins.
- It must stay up from Nov 8, 1:00 PM PT to Dec 3, 1:00 PM PT. Sign-ins in that window
  are what the judges count.

## Good to know

- AISUM's tool limits are shared by the whole team and the live app: text search 8 at a
  time, image search 3; scene and video jobs 3 at once, then one more every 10 s (scene)
  or 100 s (video). Keep Claude Code's product-tool calls light, and stop them during
  the demo.
- LLM budget left (a free check): `.venv/bin/python -m src.budget`
