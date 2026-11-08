# Add D11 budget warning and low-budget helper

Adds budget lookups and one-time warning emails at 50%, 80%, and 85%; switches budget_low on at 85% for B's fallback. Tests stub budget responses and delivery. This library adds no scheduler or route; the real budget lookup and scheduled activation are not verified.

## Validation

Run `scripts/check.sh` on this task branch before pushing. CI must pass before
merging; no application LLM, product MCP, real email, or deployment is required
for these automated checks. See the pull request for the actual check result.
