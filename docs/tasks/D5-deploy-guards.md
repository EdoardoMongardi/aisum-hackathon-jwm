# D5: Deployment configuration guards

The initial local checkpoint used origin/main at `1c55ff0`. Integration was later refreshed from main. No deployment was executed.

The script requires clean main matching origin/main and refuses missing tick or
Gmail settings. A standalone serializer preserves literal values using the app's
KEY=value conventions, handles UTF-8/BOM/UTF-16, and writes JSON-compatible YAML
with mode 0600 outside the uploaded source tree. Exit traps remove the temporary
directory on success or failure. No setting values are printed.

Production STORE and APP_URL are forced to the existing team target. Planned
Cloud Run limits are one warm instance, at most two instances, concurrency 40 and
CPU boost. Health checks have bounded individual timeouts. Running this script
is a separate team-approved deployment action and has hosting cost implications.

Tests use temporary local Git repositories and fake git-fetch, gcloud, and curl.
They verify branch/dirty/ref/config guards, literal quoting, file permissions,
cleanup, health failure, and deployment flags. Real IAM, sign-in, Firestore and
Cloud Run acceptance are not covered. D9 scheduler configuration is separate.

## Earlier local checkpoint

On the `1c55ff0` main baseline, `scripts/check.sh` passed with **688 tests**.
Python checks, recursive JavaScript syntax checks and tracked-file secret scanning
also passed. That checkpoint was local only; publishing status is recorded in the integration review below.

## Integration review

Requires clean main matching origin/main and required tick/Gmail settings. Serializes literal values into a private temporary YAML-compatible JSON file outside the uploaded source and cleans it up on exit. Adds planned instance limits and a health check. Tests use fake Git fetch, gcloud and curl. No deployment or real credential validation was performed.

The isolated integration check passed with 720 tests. Publishing and merging
are explicitly authorized by the user for this review. Deployment is not authorized
by that merge request. See the task PR for CI and merge status.

## Integration review

Replaces the D2 link-only placeholders with real card image rendering and sharing exports. Includes static-image restrictions, long-text wrapping, canvas cleanup, retry feedback, quiet share cancellation and download fallback. Real phone share sheets and complete visual acceptance remain pending.

The isolated integration check passed with 733 tests. Publishing and merging
are explicitly authorized by the user for this review. Deployment is not authorized
by that merge request. See the task PR for CI and merge status.

## Integration review

Replaces the D2 RevealComposer placeholder with the real local-photo composer and removes the remaining placeholder module. Photos remain in memory and are never uploaded; two JPEG ratios are generated sequentially with decode/canvas cleanup. Real device photo selection, HEIC and phone sharing remain pending.

The isolated integration check passed with 734 tests. Publishing and merging
are explicitly authorized by the user for this review. Deployment is not authorized
by that merge request. See the task PR for CI and merge status.
