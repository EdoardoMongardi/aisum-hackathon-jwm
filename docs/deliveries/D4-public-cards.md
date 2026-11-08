# D4: Public cards and link previews

Public card data and `/c/{card_id}` share pages use A's `shared_card_out` builder.
Malformed IDs are rejected before storage reads. Preview text is escaped, public
responses exclude member identity, and HTML responses discourage indexing.

`invite_page(request, exchange_id)` is available for A to connect to `/x/{id}`.
The real application does not yet call this helper; invite-preview tests mount it
explicitly and do not prove production integration.

## Validation and remaining checks

- Seven API and HTML tests cover public fields, invalid IDs, escaped preview tags,
  missing cards, invite privacy, and registration of the card routes.
- This task does not include D1 image assets or D2 styles. Preview images and the
  styled missing-card page require those tasks before visual acceptance.
- Browser rendering, live iMessage/WhatsApp previews, and the C frontend are not
  verified by these tests. This commit is an implementation increment, not final
  acceptance of the whole D workstream.
