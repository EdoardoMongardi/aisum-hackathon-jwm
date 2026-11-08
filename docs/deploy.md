# Deploy to Cloud Run — checkpoints 5 and 6

> **Team JWM:** deploy with `scripts/deploy.sh`. It runs the steps below with our fixed
> service, region and project, and only from an up-to-date `main` after the checks pass.
> The rest of this page explains what it does and how to set up `gcloud`.

Do this after [checkpoints 0–4](setup.md) work on localhost.

## Checkpoint 5 — deploy

The project must listen on the port Cloud Run gives it and bind to `0.0.0.0`. The
included `Procfile` does both through Uvicorn.

You need the Google Cloud CLI (`gcloud`) — [install it](https://cloud.google.com/sdk/docs/install),
or use Cloud Shell in the browser where it is already installed.

**Windows** — run the installer, then:

1. Leave the options that add `gcloud` to your `PATH` checked. If `gcloud` is still not
   found in a **new** PowerShell window, add it for that window —
   [troubleshooting](troubleshooting.md#gcloud-not-found) has the command.
2. The installer ends by opening `gcloud init`. Sign in with the Google account you gave
   the organizers, and when it asks you to pick a project, choose your **team's
   project** — not "Create a new project" and not a personal one.

Check with `gcloud --version`. Then sign in and select your team's project (same on every
OS; on Windows this repeats what `gcloud init` did, which is fine):

```bash
gcloud auth login                                   # opens a browser: sign in with the account you gave the organizers
gcloud config set project <your-team-project-id>    # deploy to your team's project from now on
gcloud config get-value project                     # check: should print your team's project
```

If the deploy below fails with `IAM_PERMISSION_DENIED`, see
[troubleshooting](troubleshooting.md#iam_permission_denied-when-deploying).

Use the team's guarded deployment script from a clean, current `main`:

```bash
scripts/deploy.sh
```

It validates required settings, runs the checks, serializes `.env` safely into a
private temporary file outside the uploaded source, deploys to project
`aisum-hackathon-mike`, service `app`, region `us-central1`, and checks `/healthz`.
It removes the temporary file on exit. Do not print `.env`, source it into a coding
shell, or convert it using shell text substitutions.

The deployment requires `TICK_SECRET`, `GMAIL_USER` and `GMAIL_APP_PASSWORD` as well
as the application settings. Missing credentials intentionally block deployment.
Cloud Run uses Firestore and the fixed team application URL. Team approval is
required before deployment; merging code does not deploy it.

For hourly email activation, follow [D9 activation](tasks/D9-tick.md). Keep
`TICK_ENABLED` unset or `false` until the new revision and matching secret are ready.

## Checkpoint 6 — the deployed copy

On the Cloud Run URL, repeat [checkpoints 1–4](setup.md).

**It is working when:** the deployed copy can sign in, call the four product tools, and
return one LLM response just like localhost.

If sign-in works on localhost but the deployed page shows `auth/unauthorized-domain`,
the new `run.app` address is not yet on the Firebase project's list of allowed sign-in
domains. AISUM adds deployed addresses for you automatically — **this usually takes
5–10 minutes after your first deploy**, so wait and reload. **If it still fails after
10 minutes, post in `#tech-help` with your team name** — no need to share the URL; we
can see your deployed address in your project — and we'll add it by hand. A new address
needs this once; redeploying to the same address does not.
