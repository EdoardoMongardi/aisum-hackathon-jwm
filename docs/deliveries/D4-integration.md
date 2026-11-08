# Add D4 public card API and share previews

Adds public card data and escaped share-page metadata using A's shared_card_out builder. Invalid card IDs return 404 and private member identity is excluded. Includes an invite_page helper for A to wire into /x/{id}; that production handoff and live chat preview acceptance remain pending. D1 supplies the preview images; D2 supplies the optional missing-card styles.

## Validation

Run `scripts/check.sh` on this task branch before pushing. CI must pass before
merging; no application LLM, product MCP, real email, or deployment is required
for these automated checks. See the pull request for the actual check result.
