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

**What we know.** The search planner sees a giver-safe summary, interests, exclusions, the personality’s gift category, and optional feedback. Its queries are limited to two to six words, and searches start in that personality’s catalog categories. The shortlist favors products in the initial price window and then catalog score. A generic profile, a category that misses a specific hobby, or a tight price window can all make results feel generic. The preset searches are useful when the model is unavailable, so measure fallback rounds separately.

**First change to try.** Repurpose the adaptive quiz question to capture one concrete shopping signal: an activity they actually do, a style preference, or something they already own. Keep the detail in the giver-safe profile at hobby level. For example, **“makes pour-over at home and already owns a dripper”** supports searches like **“gooseneck kettle for pour-over coffee”** or **“compact coffee scale for brewing”**. **“Likes coffee”** can lead to a generic mug. The character can still be Iced Coffee Era in both cases.

- **Search from the clue first.** Ask the planner for two or three distinct product intents tied to specific clues. Try a short descriptive phrase when context matters. Let Python choose from an approved set of catalog categories based on those intents and use the persona’s categories when the profile is sparse.
- **Pick for fit after filtering.** Keep the budget, exclusions, duplicate checks, and original AISUM listing fields. Give the picker a few candidates from different intents so one query cannot dominate the shortlist. Ask it to connect each reason to a specific safe clue. Show fewer gifts if only one or two fit. Check the original item title before making claims about size, features, or compatibility.
- **Make the next round react to feedback.** Offer quick choices like “more practical,” “a different hobby,” or “they already own this.” Use the feedback to change what gets searched. Keep the existing cap on model calls and record only aggregate outcomes.

**How to test it.** Give two fictional recipients the same character with different interests, such as a beginner making iced matcha and an experienced pour-over hobbyist. Compare the old and proposed shortlists using the same budget. Have a teammate rate how many picks tie to a specific clue, whether the reasons match the listings, and whether each shortlist is useful. Also check that excluded items stay excluded, every price stays within the ticket cap, and the number of calls and search time remain acceptable.

Code references: [search planning and ranking flow](../src/agent/gifts.py), [catalog filters and preset queries](../src/agent/search.py), [AISUM result fields](aisum-api.md#the-product-object-identical-in-every-tool).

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
2. Improve the adaptive question and recommendation prompts in the existing flow. Compare results before adding more quiz steps.
3. Test two scenario questions if the character results still cluster despite distinct answers.
4. Prototype range voting separately. Agree on the minimum span, the no-overlap experience, and support for existing exchanges before changing the draw.
