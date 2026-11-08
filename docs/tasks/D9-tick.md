# D9: hourly tick

`POST /internal/tick` requires a nonempty, constant-time checked `X-Tick-Secret`.
Unauthorized requests do no work. Authorized requests run D8's claimed email sweep
and D11's free budget lookup, returning only counts and budget status. Missing
email settings skip sending but still update the heartbeat and check the budget.
Store failures return a sanitized 503. An uncertain SMTP submission retains its
outbox claim, including budget warnings; review it before any manual release.

The workflow runs at minute 17 each hour, with serialized runs and no automatic
transport retry. Its runner refuses redirects and destinations other than the
team's fixed Cloud Run address. Only validated counters reach the Actions log.
Disabled email, failed deliveries or failed budget checks fail the job visibly.

## Activation after configuration

Configuration and live activation are intentionally deferred by the project owner.
No credentials were generated, copied or changed for this task.

1. Fill `TICK_SECRET`, `GMAIL_USER` and `GMAIL_APP_PASSWORD` in ignored `.env`.
   Use a random tick secret and a Google app password; never paste them into chat.
2. Configure the same tick value as the repository's encrypted Actions secret
   `TICK_SECRET`. No application MCP, LLM or SMTP key belongs in Actions.
3. Set repository variable `APP_URL` to
   `https://app-506494140320.us-central1.run.app`.
4. Keep `TICK_ENABLED` unset or `false` until the new revision is deployed using
   `scripts/deploy.sh`, `/healthz` succeeds and due production mail is reviewed.
5. Set repository variable `TICK_ENABLED=true`, manually dispatch `tick`, and
   inspect its result and Cloud Run logs. This can send real due emails.
6. Confirm a later scheduled run and persisted Firestore outbox state. To pause
   future runs, set `TICK_ENABLED=false`; a running request is not cancelled.

GitHub schedules can be delayed. The endpoint's atomic claims guard duplicate
emails, but SMTP is not an exactly-once transport. Crashed or uncertain submissions
need manual review. Do not blindly retry a timed-out HTTP request.

## Validation

Route tests cover authentication, unset credentials, configured dispatch, host
header avoidance and sanitized failures. Runner tests cover destination checks,
redirect refusal, a single POST, filtered output and degraded responses. Budget
warning tests prove uncertain delivery is not automatically retried. All tests use
fake transport; they do not send mail or call the application gateway.

Real Cloud Run, school-account, Firestore rules, SMTP and physical phone acceptance
remain separate checks. This implementation does not claim those checks passed.
