# Corgift improvements

These proposals address three issues we saw in testing: similar personality results, budget choices that are hard to understand, and gift recommendations that feel too general. They keep the existing flow of joining an exchange, getting a personality card, drawing a ticket, and finding a gift for a mystery recipient.

## 1. Make the quiz better at distinguishing personalities

**What we know.** DeepSeek currently sees the saved quiz answers and all 16 character descriptions. The prompt explicitly encourages one of five broad types when there is no clear interest. In the fixed fallback, obsession choices earn two points and the Saturday choice earns one. If neither question gives a match, Lofi uses the friend descriptions. With no match there either, it defaults to Golden Retriever Energy. Similar cards could come from the model, the fallback, or genuinely similar answers. The current test observation does not tell us which.

**What to try.** Start with two quick scenario questions, replacing or refining existing questions so the quiz stays near two minutes. Use three to five labeled answers or a multi-select when several activities could fit. A 1–10 scale can work when both ends describe a clear behavior, but an unlabeled difference between six and seven is hard to interpret. Keep the scale only if it separates profiles better in testing.

- **“A friend comes over for a free evening. What do you end up doing?”** Offer examples like trying a recipe, setting up a co-op game, making drinks, or testing a new gadget. Give each choice a clear character signal and let users pick more than one.
- **“What sounds more fun on a Saturday?”** Give concrete choices such as finding a new trail, watching a game with friends, or lifting at the gym. This separates Gorpcore, Ball Knowledge, and Gym Rat better than a general question about being active.
- Ask a short follow-up when the strongest signals point to two different types. For example, “Do you mostly play games or enjoy setting up and testing new gear?” Feed those signals into both the model prompt and the fixed scoring rules.

**How to test it.** Make two fictional answer sets per personality, plus a few genuinely mixed or sparse profiles. Run the fixed rules and model-backed path separately. Track which type each chooses, whether testers agree it fits, and whether the new questions slow people down. In a small live pilot, record aggregate type and fallback counts without logging quiz answers. Aim for sensible variety across distinct profiles, with repeatable results for similar profiles.

Code references: [matching and fallback](../src/agent/profile.py), [questions and answer rules](../src/agent/quiz_steps.py), [current quiz requirements](PRODUCT.md#74-personality-quiz-led-by-lofi).

## 2. Replace ladder names with shared spending ranges

**What works.** Dollar ranges make the choice clearer. The current draw chooses the highest ladder everyone approved and falls back to Classic at the organizer’s floor if there is no unanimous ladder. We can offer one range-based draw for new exchanges and keep existing exchanges readable and playable under their original rules.

**What needs fixing.** A $50 overlap between adjacent menu options does not guarantee a $50 overlap for the group. For one selected range per person, the common minimum is the **highest lower bound**, and the common maximum is the **lowest upper bound**.

- **$50–$150 and $100–$250** share **$100–$150**, a $50 span.
- **$0–$100, $50–$150, and $100–$250** share only **$100**. That is one amount, with no room for a varied ticket draw.
- **$0–$100 and $200–$350** share no amount.

**Proposed flow.** Let the organizer choose a price band appropriate for the group, including affordable options. Each participant privately chooses a range they’re willing to spend. Show the organizer whether the votes are complete and whether the ranges work together. If the common span is below the agreed minimum, keep the draw locked and let participants revise their ranges. Show only the group-level status so nobody gets singled out. Use $50 as a proposed minimum for higher-budget groups and test a smaller span for lower-budget groups. If the team wants a guaranteed $50 overlap by design, every available preset must contain the same $50 band. That limits the choice a lower-budget participant can make.

Once the group has a valid overlap, generate every ticket inside it, keep at least two distinct ticket amounts, and show the possible amounts before the draw. Use a positive minimum for paid gifts. Keep the scratch reveal and private assignments. Start with a versioned budget mode for new exchanges so an existing vote, ticket, or draw keeps its meaning. Agree on whether the ticket is a **hard cap** or also a **spending target**, then test how that decision affects the gift search’s lower price bound.

**Acceptance cases.** Test empty and single-point intersections, exactly $50 of overlap, votes changing before the draw, ticket rounding at both boundaries, and older Classic and ladder exchanges. Agree with the backend and frontend owners on the new vote and response shapes before coding.

Code references: [current ladder and ticket rules](../src/domain/draw.py), [draw behavior](../src/domain/draw_plan.py), [gift price windows](../src/agent/search.py).

## 3. Make gift recommendations specific to the person

**What the first fixes cover.** The gift exclusions fix filters explicit phrases such as “no coffee mugs” out of queries and catalog listing text. A successful round saves that feedback for later rounds. Listings that use a synonym, such as “ceramic drinkware,” can still slip through. The Ask Lofi fix surfaces a relevant saved clue when the model falls back, or says the notes do not cover the question. Neither fix adds detail to the recipient profile or improves what makes the first shortlist. Both fixes are merged into `main`. Their behavior on the deployed revision still needs a manual check.

**Why recommendations felt general in the first deployment.** The planner started from the personality’s gift category and asked for short queries. It pooled search results, then shortlisted by the initial price window and catalog score. A vague profile could lead to vague searches. A good search could also lose its best candidate when another query filled the shortlist.

### Implementation plan and acceptance cases

Steps 2–4 describe the improvements targeted by #81 and #82. The status below records what shipped and what still needs verification.

1. **Build the comparison cases.** In `tests/test_gift_rounds.py` and `tests/test_gift_search.py`, use two fictional Iced Coffee Era recipients at the same ticket amount. One is learning iced matcha. The other makes pour-over and already owns a dripper. Add a sparse profile, a low-budget fallback round, and a follow-up round with an explicit exclusion. Inspect the clue, queries, candidate pool, and picks locally. Keep raw quiz text and prompts out of production logs.
2. **Preserve one specific shopping clue.** In [the adaptive quiz](../src/agent/quiz.py), ask about what the person actually does, what detail they value in something they keep using, or what equipment they already own. In [profile generation](../src/agent/profile.py), retain a concrete hobby-level clue in the existing safe summary, hints, or interests. Keep known gear separate in meaning from desired gear, and only use it when the participant actually mentioned it. This first pass works with existing stored profiles and uses the current quiz call count.
3. **Search from that clue.** In [gift planning](../src/agent/gifts.py), make the first query target the strongest specific clue, then use the remaining queries for different useful products or interests. A pour-over profile can look for a compact scale or gooseneck kettle. An iced-matcha profile can look for a whisk or bowl. Use the personality’s preset searches when the notes are sparse. Add per-intent catalog categories only if the comparison shows that the current category blocks relevant items. The server should validate any proposed category against its approved list.
4. **Keep the strongest match from each search in play.** In [catalog search](../src/agent/search.py), retain which query found each candidate so one query cannot dominate the picker’s shortlist. Run budget, exclusion, duplicate, and link checks before ranking. Preserve the existing price window preference. Ask the picker to tie each reason to a safe clue and a detail supported by the listing. If only one or two options fit, show those. Keep original listing fields and purchase links, and avoid claims about availability, features, or compatibility the catalog does not supply.
5. **Make feedback easier to apply.** Keep the explicit exclusion filter. If real feedback still slips through, add a small set of tested aliases or a structured **Hide this type** choice for common categories. Treat “no mugs” or “already owns a dripper” as exclusions when the item can be identified. Treat “more practical” and “try a different hobby” as preferences that steer the next searches. Decide whether exclusions should persist after a round with no results before changing the storage or API contract. Role C owns any new feedback controls.

**Acceptance and rollout.** The first shortlists for the two coffee profiles should target different activities, and each result should have a reason a reviewer can trace to the notes and listing. Verify that excluded products stay out even when the fake catalog returns them, later rounds honor saved feedback, sparse profiles still get a usable fallback, and prices stay within the ticket cap. Keep the existing model and catalog call caps. Compare the model-backed and preset paths separately, then have a teammate repeat the original feedback and Ask Lofi questions on the deployed revision. Use the sanitized server logs to distinguish a skipped call from a rejected reply if the fallback still appears unexpectedly.

Code references: [search planning and ranking](../src/agent/gifts.py), [catalog filters and preset queries](../src/agent/search.py), [Ask Lofi fallback](../src/agent/ask.py), [AISUM result fields](aisum-api.md#the-product-object-identical-in-every-tool).

**Status (Nov 8).** Done:
- The adaptive question and the short answers collect concrete clues (#81).
- Explicit "no …" feedback stays out of later rounds (#78).
- The planner and picker see the giver-safe clues, and each reason is tied to one of them.
- The picker's shortlist takes turns between the round's searches, so one search can't fill it.
- Typed feedback on "More ideas" comes first:
  - excluding: "no mugs" or "they already own a kettle" stays out;
  - specifying: "something for their vinyl hobby" sends the searches there, still varied;
  - twisting: "less practical, more fun" shifts the style.

  Without the model, the giver's own words still become a search.
- Lofi's planned searches may look in any gift category, so a clue outside the persona's own category can be found. The go-to searches stay in the persona's category.
- The picker sees which search found each product and skips off-target ones; top-ups prefer products that match their search.
- Model calls wait up to 30 s, the gateway's limit; 10 s had sent most rounds to the go-to searches. When the picker is still too slow, each pick says what it was picked for ("Picked for their lazy vinyl Sundays").

Checked with real AISUM calls on one fictional recipient: a first round, then excluding, specifying and twisting rounds all matched the request.

Still open:
- quick feedback choices in the chat;
- showing fewer than three when only one or two fit;
- a side-by-side rating with teammates;
- the quiz's follow-up question and card still wait only 10 s and 20 s for the model.

## Suggested order

1. Build the fictional quiz and gift cases to reproduce the issues.
2. Verify the specific clues, query planning, and shortlist diversity now on `main`. Compare results before adding more quiz steps.
3. Test two scenario questions if the character results still cluster despite distinct answers.
4. Prototype range voting separately. Agree on the minimum span, the no-overlap experience, and support for existing exchanges before changing the draw.
