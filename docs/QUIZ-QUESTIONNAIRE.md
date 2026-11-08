# Corgift questionnaire

Status: implemented for new frontend sessions. New sessions opt into version two;
started eight-step quizzes and existing cards keep their saved interpretation.
[PRODUCT.md](PRODUCT.md#74-personality-quiz-led-by-lofi) records the product requirements.
Related design proposals are in [improvements.md](improvements.md).

## Interaction notes

- Fifteen steps: eight scenario scales, three fixed free responses, one interest
  question, one adaptive follow-up, one exclusions question, and one date check.
- Target completion time: about five minutes; validate with participant testing.
- Every scenario offers all ten integer levels from 1 through 10. The endpoint
  descriptions explain the scale; intermediate levels are selectable too.
- Do not preselect a rating. Keep `Depends`, skipped, and unanswered distinct from
  numeric answers. Every question can be skipped; skipping the date keeps it.
- Invite one or two sentences for each fixed free response, with no minimum length.
- At step 13, Lofi may replace the default question with one short question based
  on an earlier answer. Prefer quick choices with optional text. When unavailable,
  use the default below. Do not add another follow-up.
- In step 14, `No restrictions` is exclusive. A skipped answer means unknown.
- Treat the scales as separate preference dimensions, not one summed personality
  score. Explicit exclusions and budget limits constrain recommendations.
- Keep the existing sign-in notice and privacy link visible wherever users type.
- The copy below is user-facing. Bracketed text fields indicate input placeholders;
  replace `[date]` with the exchange's actual gift day.

## Introduction

**Let Lofi get to know you.**

A few little scenarios, and a few details only you can tell us.

About five minutes. No right answers. Skip anything you like.

In the app, Lofi says this introduction himself by the campfire, as the last line of his
welcome and in his own voice ("…a few things only you can tell me…"), so the chat
bubbles hold only the questions.

For each scenario, choose one of ten levels:

**1 · 2 · 3 · 4 · 5 · 6 · 7 · 8 · 9 · 10**

The descriptions at 1 and 10 show the two ends of the scale.
Choose any level in between to show where you lean.

“Depends” and “Skip” are separate options.

## 1. What's caught your attention?

What have you been happily getting lost in lately?

Choose up to two, or add your own.

- Games
- Music
- Food & drinks
- Sports & outdoors
- Making things
- Books & ideas
- Style & spaces
- Something else

Optional: Anything more specific? A few words is plenty.

Action: **Skip**

## 2. The unfamiliar shelf

You find a tiny shop with familiar favorites on one shelf and things you've never
seen on another. Where do you start?

**1 — Familiar favorites**

1 · 2 · 3 · 4 · 5 · 6 · 7 · 8 · 9 · 10

**10 — Things I've never seen**

Actions: **Depends** · **Skip**

## 3. A little assembly required

Lofi leaves you a little kit that takes half an hour to assemble. How would you
prefer it to arrive?

**1 — Finished and ready to use**

1 · 2 · 3 · 4 · 5 · 6 · 7 · 8 · 9 · 10

**10 — In pieces, so I can make it**

Actions: **Depends** · **Skip**

## 4. Useful or delightful?

Two little objects cost the same. One fixes a daily annoyance. The other does
nothing useful but makes you smile. Which pulls you in?

**1 — Fix the daily annoyance**

1 · 2 · 3 · 4 · 5 · 6 · 7 · 8 · 9 · 10

**10 — Give me the little delight**

Actions: **Depends** · **Skip**

## 5. Something worth keeping

What's one small thing you've kept using—or kept around—and what makes it worth
keeping?

It can be useful, silly, or completely ordinary. One or two sentences is plenty.

Placeholder: **The thing, and the little detail you like about it…**

Action: **Skip**

## 6. A place on your desk

Imagine one small object on your desk. How much should it stand out?

**1 — Blend quietly into my space**

1 · 2 · 3 · 4 · 5 · 6 · 7 · 8 · 9 · 10

**10 — Be the first thing people notice**

Actions: **Depends** · **Skip**

## 7. An unexpected free hour

An unexpected free hour appears. Would you rather keep it for yourself or turn
it into something with a few friends?

**1 — A little time just for me**

1 · 2 · 3 · 4 · 5 · 6 · 7 · 8 · 9 · 10

**10 — Something we can enjoy together**

Actions: **Depends** · **Skip**

## 8. Learning is part of it

You're trying a new pastime. Would you rather enjoy it immediately or spend a
few sessions getting the hang of it?

**1 — Enjoy it from the first minute**

1 · 2 · 3 · 4 · 5 · 6 · 7 · 8 · 9 · 10

**10 — Figuring it out is part of the fun**

Actions: **Depends** · **Skip**

## 9. A little moment you enjoyed

Think of a small moment you genuinely enjoyed recently. What were you doing,
and what made it enjoyable?

An ordinary moment counts. One or two sentences, without names or locations,
is enough.

Placeholder: **A small moment that felt especially good…**

Action: **Skip**

## 10. Everyday or special moments?

Something new fits your life perfectly. Would you rather reach for it every day
or save it for occasions you look forward to?

**1 — Make it part of my everyday**

1 · 2 · 3 · 4 · 5 · 6 · 7 · 8 · 9 · 10

**10 — Keep it for special moments**

Actions: **Depends** · **Skip**

## 11. Your style or your story?

Lofi can add one tiny detail to an otherwise simple object. What would make it
feel more yours?

**1 — A design that perfectly fits my taste**

1 · 2 · 3 · 4 · 5 · 6 · 7 · 8 · 9 · 10

**10 — A subtle reference to a favorite memory**

Actions: **Depends** · **Skip**

## 12. A little unexplored curiosity

What's something you've been curious about lately but haven't explored yet?

It could be a skill, an activity, a topic, or something wonderfully specific.
“Nothing comes to mind” is fine too.

Placeholder: **I've been a little curious about…**

Action: **Skip**

## 13. One question just for you

What's one detail that can put you off something you otherwise like?

A short answer is plenty.

Placeholder: **One little detail that makes a difference…**

Action: **Skip**

## 14. What should Lofi avoid?

Anything Lofi should steer clear of?

Choose any that apply. Choose “No restrictions” on its own.

- Food or edible gifts
- Scented things
- Clothing or size-dependent items
- Things that need regular care
- Decorative clutter
- Something else
- No restrictions

Optional: If an ingredient, material, or category must be avoided, name it here.
No personal or medical explanation needed.

Placeholder: **Anything else to avoid…**

Action: **Skip**

## 15. One last practical thing

The exchange is on [date]. Does that work for your gift?

- Keep [date]
- I need my gift earlier

If you choose an earlier date, your giver will see it.

## Finish button

**Meet my gift personality**

## Loading message

Lofi's putting the little details together…
