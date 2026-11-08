# Add D10 allowlisted funnel events and browser helper

Replaces A15's already registered events stub with a public, free endpoint that logs only allowlisted event names and valid optional exchange IDs. Adds a standalone sendBeacon/fetch helper; C page instrumentation and browser flow acceptance remain pending.

## Validation

Run `scripts/check.sh` on this task branch before pushing. CI must pass before
merging; no application LLM, product MCP, real email, or deployment is required
for these automated checks. See the pull request for the actual check result.
