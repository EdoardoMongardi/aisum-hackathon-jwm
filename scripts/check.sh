#!/usr/bin/env bash
# One command for people and agents: run it before every push. CI runs the same thing.
set -euo pipefail
cd "$(dirname "$0")/.."

PY="${PYTHON:-.venv/bin/python}"   # CI sets PYTHON=python; it has no .venv
[ -x "$PY" ] || command -v "$PY" >/dev/null || PY=python3

step() { printf '\n== %s\n' "$1"; }

step "Python: syntax errors, undefined names, unused imports"
"$PY" -m ruff check src tests

step "JavaScript: syntax"
if command -v node >/dev/null; then
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  # Every .js file under static/, including static/js/**. Checked as .mjs: for a .js file
  # that uses `import`, node --check misses syntax errors.
  for f in $(find static -name '*.js' | sort); do
    m="$tmp/$(printf '%s' "$f" | tr '/' '_').mjs"
    cp "$f" "$m"
    node --check "$m" || { echo "Syntax error in $f" >&2; exit 1; }
  done
  echo "ok"
else
  echo "skipped: node is not installed (CI still checks)"
fi

step "Tests"
"$PY" -m pytest

step "No keys in tracked files"
scripts/scan-secrets.sh
echo "ok"

printf '\nAll checks passed.\n'
