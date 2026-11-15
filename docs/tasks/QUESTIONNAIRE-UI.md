# Questionnaire integration

Implemented on `wayne/quiz-questionnaire-ui`, updated from `main` at `e456c97`.
The branch is for review; it has not been merged or deployed.

## Behavior

- New frontend sessions opt into the 15-step [approved questionnaire](../QUIZ-QUESTIONNAIRE.md).
- Eight scenario scales use ten integer levels, 1–10, with no preselection.
  Depends, Skip and an unanswered question remain distinct.
- Three fixed short responses and one bounded adaptive follow-up supply context.
  Interests do not determine a product or a personality score on their own.
- Explicit exclusion chips remain effective even if the model omits them.
- Existing eight-step sessions resume unchanged. Stored cards can still be reused.
- Saving keeps input controls mounted; a failed request preserves the typed answer.
  Only one answer can be submitted at a time.
- The campfire chat in the Moon & Ember look (Fraunces and Instrument Sans, the theme tokens,
  Lofi's reactions, the budget vote and the gift-day confirmation) is the presentation framework.
  Fixed choices show felt-patch pictures (`patches.js`); the 1 to 10 scenarios use the warmth bar.
  Styles are scoped to `.lofi-chat` in `quiz.css`.

## Validation

- `scripts/check.sh`: Python checks, JavaScript syntax, full tests and secret scan.
- Regression coverage: strict integer input, version negotiation, saved progress,
  legacy resume, reused cards, privacy filtering, fallback behavior, exclusion
  enforcement and bounded follow-up/finalization calls.
- JavaScript interaction checks: empty selection, levels 1 and 10, Depends,
  two-interest limit, mutually exclusive No restrictions, request failures,
  duplicate taps, budget handoff, card completion and legacy answer versions.
- Local browser fixture: completed the questionnaire through budget selection,
  gift-day confirmation and card completion; checked refresh resume, free-text
  typing and selected states. All backend work used in-memory test doubles.
- Safari layout checks at 320px and 390px: no horizontal document overflow;
  ten-level controls remain readable. Screenshots checked the current night-blue,
  cream, brick and gold palette and shared rounded typography.

Five minutes is a design target, not a measured completion time. Real Google
sign-in, Firestore, AISUM model quality and physical mobile keyboards were not
tested. No real model, catalog, email or deployment calls were made.

Before merging, B should review questionnaire/profile handling, C should review
the chat controls, and A should review the additive shared schema fields.
The budget PR can proceed independently: this branch does not edit `vote.js`.
