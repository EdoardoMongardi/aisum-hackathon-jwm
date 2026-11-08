# Add D8 reveal email sweep against A reveal rules

Adds the email sweep library using A12 reveal lists and A13 outbox claims/releases. Tests cover timing, identity, privacy, failure retries, caps and wrap-up. This increment deliberately leaves /internal/tick as A15's empty stub and adds no workflow. Production activation, SMTP acceptance and overlapping-run/global-quota hardening remain separate work; this library is not an operational scheduled job.

## Validation

Run `scripts/check.sh` on this task branch before pushing. CI must pass before
merging; no application LLM, product MCP, real email, or deployment is required
for these automated checks. See the pull request for the actual check result.
