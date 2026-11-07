#!/usr/bin/env bash
# The only way we deploy. Tell the team first: the last deploy wins.
#
# Always the same Cloud Run service and region, so the URL and its approval for Google
# sign-in never change. Deploys exactly what is on origin/main, after the checks pass.
set -euo pipefail
cd "$(dirname "$0")/.."

SERVICE=app
REGION=us-central1
PROJECT=aisum-hackathon-mike

GCLOUD=$(command -v gcloud || echo "$HOME/google-cloud-sdk/bin/gcloud")
[ -x "$GCLOUD" ] || { echo "gcloud not found. Install it: docs/deploy.md" >&2; exit 1; }
[ -f .env ] || { echo ".env is missing: the deploy reads its settings from it." >&2; exit 1; }

branch=$(git rev-parse --abbrev-ref HEAD)
[ "$branch" = main ] || { echo "Deploy from main only (you are on $branch)." >&2; exit 1; }
[ -z "$(git status --porcelain)" ] || {
  echo "Commit or remove your local changes first: the deploy uploads this folder as it is." >&2
  exit 1; }
git fetch -q origin main
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || {
  echo "Your main differs from origin/main. Pull (and push) first." >&2; exit 1; }

scripts/check.sh

# Cloud Run reads settings from env.yaml (ignored by git, never uploaded with the code).
command grep -E '^[A-Z_]+=' .env | sed -E 's/^([A-Z_]+)=(.*)$/\1: "\2"/' > env.yaml

"$GCLOUD" run deploy "$SERVICE" --source . --region "$REGION" --project "$PROJECT" \
  --allow-unauthenticated --env-vars-file env.yaml --quiet

echo "Deployed $(git rev-parse --short HEAD). Open the URL above, sign in, and try the main flow."
