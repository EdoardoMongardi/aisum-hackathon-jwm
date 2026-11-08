# Add D7 Gmail email sender and escaped templates

Adds a lazy Gmail SMTP sender and plain-text/escaped HTML message templates. This library does not register a route, schedule work, or send mail on import. Tests use fake SMTP; real credentials and delivery are not verified.

## Validation

Run `scripts/check.sh` on this task branch before pushing. CI must pass before
merging; no application LLM, product MCP, real email, or deployment is required
for these automated checks. See the pull request for the actual check result.
