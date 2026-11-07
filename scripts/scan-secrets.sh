#!/usr/bin/env bash
# Stops keys from getting into git.
#   scripts/scan-secrets.sh            check every tracked file (CI and check.sh)
#   scripts/scan-secrets.sh --staged   check what is about to be committed (commit hook)
# Formats caught: sk-… keys (AISUM MCP and LLM keys, OpenAI, Anthropic) and Google
# service-account private keys. The Firebase web config is public by design.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

PATTERN='(^|[^A-Za-z0-9])sk-[A-Za-z0-9_-]{16,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|"private_key" *: *"'

if [ "${1:-}" = "--staged" ]; then
  hits=$(git diff --cached -U0 --no-color --diff-filter=ACMR \
           | command grep -E '^\+' | command grep -v '^+++' \
           | command grep -E "$PATTERN" || true)
else
  hits=$(git grep -nIE "$PATTERN" -- . || true)
fi

if [ -n "$hits" ]; then
  echo "Blocked: this looks like a key. Keys belong in .env or .claude/settings.local.json." >&2
  # Show where, never the whole key.
  printf '%s\n' "$hits" | sed -E 's/(sk-[A-Za-z0-9_-]{4})[A-Za-z0-9_-]+/\1…/g' | cut -c1-160 >&2
  exit 1
fi
