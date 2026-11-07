# Claude Code setup

> **Team rule:** we code with our own Claude / Codex accounts. Never point Claude Code at
> the AISUM gateway and never add the Claude Code LLM key. Both AISUM LLM keys spend the
> same $150 budget, and that budget has to serve our app's users until Dec 3.
> `.claude/settings.json` in this repo no longer sets the gateway; keep it that way.

Open this folder in Claude Code and it uses your own account. Add the **MCP key** if you
want Claude Code to call the AISUM product tools while you build. This is optional — your
app does not need it; the app uses the keys in `.env`. These calls do not spend the LLM
budget, but they count against the same team limits as your app. If Claude Code is
calling tools while you demo, your app's calls can come back `RATE_LIMITED`.

| File | Committed? | What it does |
|---|---|---|
| `.claude/settings.json` | yes | Shared Claude Code permissions. No gateway, no secrets |
| `.claude/settings.local.json` | **no** (ignored) | Your MCP key. You create it |
| `.mcp.json` | yes | Connects the AISUM MCP tools. Reads `AISUM_TEAM_KEY` from `settings.local.json`. **Don't put the key in `.mcp.json` — git tracks this file, so the key would be pushed with your code.** |

## 1. Put your MCP key in `settings.local.json`

Copy the example file. The same line works in a macOS / Linux terminal and in
PowerShell:

```bash
cp .claude/settings.local.json.example .claude/settings.local.json
```

Open `.claude/settings.local.json` and replace `replace-with-your-MCP-key` with the team's
**MCP key** (the same value as `MCP_API_KEY` in `.env`). Keep the quotes. Do not add
`ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_BASE_URL` or any other `ANTHROPIC_*` setting.

Never start `claude` or `codex` from a terminal where you loaded `.env` into the shell:
`OPENAI_BASE_URL` and `OPENAI_API_KEY` would point OpenAI-based tools at the gateway and
spend the app's budget. [Checkpoint 0](setup.md#checkpoint-0--mcp-key) loads it in a
subshell for that reason.

## 2. Start Claude Code and approve `aisum`

Start Claude Code from this folder. The first time, it asks whether to use the MCP
servers in this project's `.mcp.json`. Approve `aisum`. Until you do,
`claude mcp list` shows it as `Pending approval`.

**It is working when:** running `/mcp` inside Claude Code lists the `aisum` server as
connected with its tools, and asking *"search for a warm camping jacket with the aisum
tools"* returns products.

## If `aisum` is not connected

`claude mcp list` may warn `Missing environment variables: AISUM_TEAM_KEY` — it does not
read `settings.local.json`, so the warning does not mean the connection is broken.
`/mcp` inside Claude Code is the real check.

If `/mcp` shows `aisum` as not connected, register it for yourself instead — once, for
this folder on your machine; the key stays in your Claude Code user settings, outside
the repo. The same line works in a macOS / Linux terminal and in PowerShell:

```bash
claude mcp add --transport http --scope local aisum https://acts.aedi.ai/mcp --header "Authorization: Bearer <your MCP key>"
```

Then start `claude` again. A server added this way takes precedence over the one in
`.mcp.json`.

## Good to know

Settings apply to the folder you start `claude` in.

Cursor and Windsurf use different configuration formats; add those separately if
your team needs them.
