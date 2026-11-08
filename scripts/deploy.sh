#!/usr/bin/env bash
# Deploy a clean, checked copy of origin/main after the team authorizes deployment.
set -euo pipefail
cd "$(dirname "$0")/.."

SERVICE=app
REGION=us-central1
PROJECT=aisum-hackathon-mike
APP_URL=https://app-506494140320.us-central1.run.app
PY="${PYTHON:-.venv/bin/python}"

branch=$(git rev-parse --abbrev-ref HEAD)
[ "$branch" = main ] || { echo "Deploy from main only (you are on $branch)." >&2; exit 1; }
[ -z "$(git status --porcelain)" ] || {
  echo "Commit or preserve your local changes before deploying." >&2; exit 1; }
git fetch -q origin main
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || {
  echo "Local main differs from origin/main. Update it before deploying." >&2; exit 1; }
[ -f .env ] || { echo ".env is missing." >&2; exit 1; }
GCLOUD=$(command -v gcloud || echo "$HOME/google-cloud-sdk/bin/gcloud")
[ -x "$GCLOUD" ] || { echo "gcloud not found. See docs/deploy.md." >&2; exit 1; }

# Secrets stay outside the uploaded source directory and are removed on every exit.
umask 077
deploy_env_dir=$(mktemp -d)
trap 'rm -rf "$deploy_env_dir"' EXIT
"$PY" scripts/deploy_env.py .env "$deploy_env_dir/env.yaml"
PYTHON="$PY" scripts/check.sh

"$GCLOUD" run deploy "$SERVICE" --source . --region "$REGION" --project "$PROJECT" \
  --allow-unauthenticated --env-vars-file "$deploy_env_dir/env.yaml" --quiet \
  --min-instances 1 --max-instances 2 --concurrency 40 --cpu-boost

# /health, not /healthz: run.app keeps paths ending in "z" for Google (they never reach us).
if ! curl -fsS -o /dev/null --max-time 10 --retry 3 --retry-delay 5 "$APP_URL/health"; then
  echo "Health check failed: $APP_URL/health. Inspect the revision before announcing success." >&2
  exit 1
fi
echo "Deployed $(git rev-parse --short HEAD) to $APP_URL. Verify sign-in and the main flow."
