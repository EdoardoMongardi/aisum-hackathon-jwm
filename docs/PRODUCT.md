# PRD — Group Gift Agent (working name)

| | |
|---|---|
| Status | Draft for team review · Nov 7, 2026 |
| Team | JWM |
| Build | Nov 7, 9:00 AM PT → Nov 8, 9:00 AM PT (pitch and live demo) |
| Scored window | Nov 8, 1:00 PM PT → Dec 3, 1:00 PM PT |
| Related | [AGENTS.md](../AGENTS.md) (rules for people and agents), [aisum-api.md](aisum-api.md) (what the tools can do) |

## 1. Summary

An AI gift agent for friend groups. One person starts a gift exchange and drops the link in
the group chat. Everyone who joins signs in with Google, can spin a roulette for a secret
budget ("Lucky Draw"), and takes a playful personality quiz that ends with a shareable
**Gift Personality** card. When everyone is in, the agent draws names and finds each giver
three real gifts from AISUM's catalog, at their exact budget, based on what their recipient
revealed about themselves. Nobody is ever asked what they want, so the gift stays a surprise.

**Core use case (fixed from Nov 8, 1:00 PM PT):** an agent that runs a group gift
exchange, learning about each person through a fun quiz and finding real products from
AISUM's catalog for each giver at their budget.

## 2. Why this, why now

- **How we win:** the judges count distinct Google accounts that sign in during the scored
  window, not counting our own team. Every participant must sign in to join, so one shared
  link brings many sign-ins.
- **Timing:**
  - Groups organize Secret Santa in late November and early December, ahead of
    exchanges before winter break (around Dec 10–18).
  - Black Friday (Nov 27) and Cyber Monday (Nov 30) are the biggest gift-shopping days of the year.
  - Hanukkah begins Dec 4.
- **The pain:** organizing an exchange is tedious (collecting names, drawing, agreeing on a
  budget), and choosing a gift for someone you barely know is hard.
- **Our reach:** NYU and Berkeley students (dorm floors, clubs, Discord servers), Chinese-language
  student groups (WeChat, Xiaohongshu), friends and family.
- **Fit with AISUM:** real products, prices and buy links are the agent's main output, and
  AISUM's price filters make "a gift at exactly $33" possible.

## 3. Goals, non-goals and metrics

**Goals**

1. Get as many distinct sign-ins as possible during the scored window.
2. Make joining take under 3 minutes on a phone, starting from a group-chat link.
3. Give every giver three suggestions that feel personal, fit the budget and come from real stores.
4. Create moments worth sharing: the Gift Personality card on joining, the reveal card after the party.

**Non-goals for the first version:**
- payments or buying inside the app;
- shipping or addresses;
- email or push notifications;
- chat between members;
- photo or video inputs;
- deal and discount tracking;
- native apps.

**Metrics** (the targets are starting guesses, recalibrated after the first week)

| Metric | Why it matters | Target |
|---|---|---|
| **Distinct sign-ins in the window** (team excluded) | The score | — |
| Participants per exchange | Strength of the join loop | ≥ 6 on average |
| Invite link opened → signed in | Funnel | ≥ 60% |
| Signed in → quiz finished | Funnel | ≥ 80% |
| Cards saved or shared per participant | Virality | ≥ 0.3 |
| Participants who start their own exchange | New groups from existing ones | ≥ 5% |
| LLM cost per participant | Budget guardrail | ≤ $0.01 |
| Sign-in failures from in-app browsers | Guardrail | Close to zero once guarded |

## 4. Users

- **Organizer:** the friend, RA or club officer who sets it up. Wants it painless and fun,
  and usually takes part too.
- **Participant:** opens the link from a group chat on a phone and may barely know the
  others. Wants it quick and a bit exciting.
- **Chinese-speaking participant:** same, but prefers a Chinese interface and often opens
  links inside WeChat, where Google sign-in is blocked.
- **Contributor** (group gift mode, v1.1): chips in with friends for one person's gift.

## 5. Key terms

| Term | Meaning |
|---|---|
| Exchange | One group's gift exchange (Secret Santa mode; final name to be decided) |
| Organizer, participant | The person who creates the exchange; everyone who joins it (the organizer too, by default) |
| Occasion | Christmas · Hanukkah · New Year · Friendsgiving · No theme |
| Classic budget | One fixed amount for everyone |
| Lucky Draw | The organizer sets a range; each participant spins once for a secret budget inside it |
| Gift Personality | One of 12 pre-made types, each with an illustrated card |
| Draw | The agent assigns every participant one recipient |
| Shortlist | The three gift suggestions a giver receives |
| Reveal | After the party: who was whose giver, and (Lucky Draw) both budgets |

## 6. User journeys

### 6.1 Organizer creates an exchange

1. On the landing page, taps **Start a gift exchange** and signs in with Google.
2. Sets:
   - a name ("4th Floor Weinstein");
   - the occasion;
   - the budget, either **Classic** ($25) or **Lucky Draw** ($15–$40);
   - the join deadline and the party date;
   - whether they take part (yes by default).
3. Gets the link and a ready-made invite message in English and Chinese to paste into the
   group chat.
4. Joins like everyone else (journey 6.2) if taking part.

### 6.2 Participant joins

1. Opens the link from the group chat. If it opened inside an app's built-in browser (WeChat,
   Instagram, TikTok, Xiaohongshu), a screen explains how to open it in Safari or Chrome and
   offers a "copy link" button.
2. Sees the exchange: name, occasion, budget rules (for Lucky Draw: "everyone draws from the
   same range; on average you give what you get"), who has joined so far and the deadline.
   Taps **Join** and signs in with Google.
3. **Lucky Draw:** spins the roulette and gets a secret budget and tier, such as
   "$33 · Rare". Only they can see it.
4. **Personality quiz** with the agent: 6–8 playful questions, about 2 minutes.
5. **Gift Personality card:** a large image, the type name, MBTI and zodiac badges and one
   personal line. They can save it or share it.
6. **Waiting screen:** who has joined, a deadline countdown, an "invite more" button, their
   card and their budget.

### 6.3 Draw and shortlist

1. The draw happens when the organizer taps **Draw names** (at least 3 participants), or
   automatically once the deadline passes.
2. Each participant then sees **"You're the gift-giver for Jake"**, with:
   - Jake's Gift Personality card and three hints;
   - three suggestions at their budget, each with an image, name, price, store, a reason
     ("why Jake will love it") and a buy link.
3. They can ask for different ideas.

### 6.4 Reveal (v1.1)

After the party date, each participant can open the reveal:
- who their giver was;
- for Lucky Draw: "You drew $15 · Your giver drew $38";
- a shareable reveal card;
- a few group highlights, such as the luckiest draw.

### 6.5 Group gift mode (v1.1)

1. The organizer enters the recipient's name (the recipient isn't a member), the occasion,
   the amount per person and a deadline, then shares the link.
2. Contributors sign in and tell the agent about the recipient, in the same indirect,
   playful style as the quiz.
3. The agent proposes three options within the total (amount per person × contributors).
4. Everyone votes once; the organizer breaks ties.
5. A result card shows the gift, the buy link, who buys it (the organizer by default) and
   each person's share.

## 7. Requirements

**P0** = needed for the Nov 8 demo and launch. **P1** = within about a week after launch.
**P2** = if time allows.

### 7.1 Access and trust

| ID | Requirement | P |
|---|---|---|
| A1 | Google sign-in through AISUM's Firebase project is the only way to create or join | P0 |
| A2 | AISUM's notice and privacy link sit next to the sign-in button and stay visible on every screen where people type (setup, quiz) | P0 |
| A3 | Detect in-app browsers (WeChat, Instagram, TikTok, Xiaohongshu and similar) before sign-in, and show how to open the link in Safari or Chrome, with a copy-link button | P0 |
| A4 | English and Chinese: chosen from the browser's language, switchable at any time; the agent answers in the person's language | P0 |
| A5 | Mobile first: everything works on iPhone Safari and Android Chrome, and the first screen loads in under 2 seconds | P0 |
| A6 | One membership per Google account per exchange; a person can be in several exchanges | P0 |

### 7.2 Creating an exchange

| ID | Requirement | P |
|---|---|---|
| C1 | The organizer sets name, occasion, budget type and amount, join deadline and party date | P0 |
| C2 | Lucky Draw range: whole dollars between $5 and $100, with the top at most 3× the bottom; default $15–$40 | P0 |
| C3 | The organizer takes part by default and can opt out | P0 |
| C4 | A ready-to-copy invite message in English and Chinese, and the phone's share sheet | P0 |
| C5 | Up to 50 participants per exchange | P0 |

### 7.3 Joining

| ID | Requirement | P |
|---|---|---|
| J1 | Before joining, the exchange page shows name, occasion, budget rules (including the Lucky Draw explanation), deadline and first names of those who joined | P0 |
| J2 | Joining closes at the deadline or when the draw happens | P0 |

### 7.4 Lucky Draw roulette

| ID | Requirement | P |
|---|---|---|
| R1 | Each participant spins exactly once. The result is a whole-dollar amount picked at random from the range, with every amount equally likely; no re-spins | P0 |
| R2 | Tiers by thirds of the range: Common, Rare, Legendary, shown with the amount | P0 |
| R3 | A ~3-second slot or roulette animation; the server decides the result, not the browser | P0 |
| R4 | A budget is visible only to its owner until the reveal; the organizer never sees individual budgets | P0 |
| R5 | The interface never uses gambling words ("bet", "gamble"); it's the "Lucky Draw" | P0 |

### 7.5 Personality quiz (led by the agent)

| ID | Requirement | P |
|---|---|---|
| Q1 | 6–8 questions, about 2 minutes, one at a time, chat-style, with tap-to-answer choices plus free text | P0 |
| Q2 | Covers: personality (MBTI, zodiac/星座, "your friends would describe you as…"), hobbies and free time, favorites (shows, music, food, colors, places), gender (optional) and one "anything you can't stand or are allergic to?" | P0 |
| Q3 | Never asks directly what the person wants to receive | P0 |
| Q4 | Adapts: at least one follow-up builds on an earlier answer | P0 |
| Q5 | Every question can be skipped | P0 |
| Q6 | If the agent is unavailable (budget used up, outage), a fixed version of the quiz runs, so joining never breaks | P0 |

### 7.6 Gift Personality card

| ID | Requirement | P |
|---|---|---|
| K1 | 12 types (draft in section 8), each with one pre-made illustration in a shared art style | P0 |
| K2 | The agent picks the best-fitting type from the quiz and writes one personal line (15 words at most) | P0 |
| K3 | The card is mostly image: type name, MBTI and zodiac badges (if given), the personal line, and the app's name and web address, since some platforms don't allow links (a short custom domain if AISUM approves one, see open question 6) | P0 |
| K4 | Save as an image (3:4) or share a link; the link opens a public card page with **Start your own exchange** | P0 |
| K5 | The card shows nothing private beyond type, MBTI, zodiac and the personal line | P0 |

### 7.7 Draw

| ID | Requirement | P |
|---|---|---|
| D1 | The organizer can draw once at least 3 have joined; otherwise the draw runs automatically after the deadline, if at least 3 have joined | P0 |
| D2 | Assignments form one single loop: nobody gets themselves, and no two people get each other | P0 |
| D3 | Each giver sees only their own recipient; recipients don't learn their giver until the reveal | P0 |
| D4 | If fewer than 3 joined by the deadline, the organizer can extend it | P1 |

### 7.8 Gift shortlist

| ID | Requirement | P |
|---|---|---|
| G1 | Each giver gets 3 real products from AISUM's catalog | P0 |
| G2 | Price: Classic, 70–100% of the budget; Lucky Draw, 85–100% of the amount drawn, so a Legendary draw buys a visibly better gift | P0 |
| G3 | Based mainly on the recipient's quiz; at most one of the three is clearly themed for the occasion | P0 |
| G4 | Each suggestion shows image, name, price, a store link (AISUM's `click_url`, unchanged) and a one-line reason tied to the recipient's answers | P0 |
| G5 | Never suggests anything the recipient said they can't stand, or alcohol, tobacco or vapes, weapons, adult items, medicines or supplements | P0 |
| G6 | States only what the catalog returned: no invented product details | P0 |
| G7 | The giver also sees the recipient's card and three hints written by the agent | P0 |
| G8 | While the agent works, its steps show in plain words ("Looking for film-camera gear under $33… skipped 5 over budget") | P0 |
| G9 | The shortlist appears within about 15 seconds of opening | P0 |
| G10 | If nothing fits, the agent widens the search: first related categories, then down to 50% of the budget. It never goes over the budget, and says what it changed | P0 |
| G11 | "Show different ideas", up to 2 times | P1 |
| G12 | If the agent is unavailable (budget used up, outage), givers still get a simpler shortlist from fixed searches for the recipient's type, within the budget | P1 |

### 7.9 Exchange status and organizer tools

| ID | Requirement | P |
|---|---|---|
| S1 | The exchange page shows how many and who (first names) have joined, the deadline countdown and draw status | P0 |
| S2 | Organizer tools: draw names, extend the deadline, remove someone before the draw, copy a reminder message for the group chat | P1 |
| S3 | An "I've got my gift" checkbox; the organizer sees how many are done | P2 |

### 7.10 Reveal and group gift mode

| ID | Requirement | P |
|---|---|---|
| V1 | After the party date, each participant can open the reveal (journey 6.4) | P1 |
| V2 | Shareable reveal card (3:4) | P1 |
| GG1 | Group gift mode as in journey 6.5 | P1 |

### 7.11 Measurement

| ID | Requirement | P |
|---|---|---|
| M1 | Record funnel events: exchange created, link opened, signed in, spun, quiz finished, card saved or shared, draw, shortlist viewed, buy link clicked | P1 |
| M2 | Check LLM spend daily; warn the team at 50% and 80% of the budget | P1 |

## 8. Gift Personality types (draft)

Names and copy are drafts; the Chinese names come later. Each type tells the agent which
catalog areas to lean on (AISUM's `domain` values).

| # | Type | Vibe | Leans on |
|---|---|---|---|
| 1 | The Cozy Homebody | Warm drinks, blankets, candles, slow Sundays | home_living, kitchen |
| 2 | The Adventurer | Hikes, trips, outdoor gear | sports, fashion |
| 3 | The Aesthete | Design, decor, beautiful objects | home_living, office |
| 4 | The Foodie | Cooking, snacks, café hopping | kitchen |
| 5 | The Night-Owl Gamer | Games, desk setups, late nights | electronics, toys |
| 6 | The Glow-Getter | Skincare, self-care, beauty | beauty |
| 7 | The Athlete | Gym, sports, staying active | sports |
| 8 | The Creator | Art, music, photography, crafts | office, electronics |
| 9 | The Dreamer | Books, journaling, stationery | office, home_living |
| 10 | The Trendsetter | Fashion, accessories, streetwear | fashion, jewelry_bags |
| 11 | The Techie | Gadgets and smart devices | electronics |
| 12 | The Social Butterfly | Parties, games, going out | toys, fashion |

**Art direction:**
- One illustration style and palette for all 12, in 3:4 vertical, so the set feels like
  collectible cards.
- Made after kickoff with an image tool whose terms allow this use.

## 9. How the agent behaves

- **Persona:** a playful gift scout: warm, a little cheeky, never mean. Name to be decided.
- **What it decides on its own:**
  - which question to ask next in the quiz;
  - each person's Gift Personality type;
  - what to search for each recipient;
  - whether the results fit the budget and the recipient, and what to search next if not;
  - the reasons and hints it writes.
- **What it runs:** the draw, and status updates for the group.
- **What it never does:**
  - reveal a budget or an assignment early;
  - ask what someone wants;
  - invent products or details;
  - go over a budget;
  - suggest anything on the excluded list (G5).
- **Cost:** about 3 model calls per participant, at most $0.01. Searches don't touch the LLM
  budget but are limited per team, so the first version uses text search only (the fastest
  tool, with the most room).

## 10. Growth plan

**Loops**
1. **Join loop:** one organizer's link brings every participant in to sign in.
2. **Card loop:** participants share their Gift Personality card; friends who open it see
   **Start your own exchange**.
3. **Organizer loop:** participants start exchanges in their other circles: clubs, family, roommates.
4. **Reveal loop:** reveal cards after parties. Mostly after Dec 3, so it helps less with the score.

**Timeline**

| When | What |
|---|---|
| Nov 8–9 | Launch: each teammate starts real exchanges with their own groups (floors, clubs, friends) and tests on real phones |
| Nov 9–20 | Seed: NYU and Berkeley clubs, RAs, Discord servers, Chinese student associations, WeChat groups (with open-in-browser instructions in the invite), Xiaohongshu posts using the cards |
| Nov 23 – Dec 1 | Black Friday and Cyber Monday push: "set up your exchange before you shop" |
| Dec 1–3 | Final push: "set up your exchange before finals" |

**Rules for growth:** only real people; no made-up accounts and no scripted sign-ins. Team
members don't count toward the score.

**Assets:**
- invite messages in English and Chinese;
- the 12 card images;
- a Xiaohongshu post template;
- a short web address (AISUM must approve a custom domain for sign-in).

## 11. Constraints

- **Hackathon rules** (see the hard rules in AGENTS.md):
  - Google sign-in through AISUM's Firebase;
  - the privacy notice stays visible;
  - keys stay out of code;
  - no bulk use of the catalog;
  - the core use case is fixed after Nov 8;
  - the app stays up through Dec 3.
- **LLM budget:** $150 for the whole period, all of it for the app (we code with our own tools).
- **AISUM limits:** text search runs 8 calls at once and is our main tool. Image, scene and
  video tools have tighter limits and aren't used in the first version.
- **A website can't:** run in the background on people's phones or send reliable
  notifications. Links in group chats are our channel.

## 12. Privacy

- **We store:**
  - each person's Google name and email;
  - quiz answers and personality type;
  - budget and assignment;
  - (later) votes.
- **Who sees what:**

| Who | Sees |
|---|---|
| Other participants | First names, plus cards that someone chose to share |
| A giver | Their recipient's card and the three hints, not the raw answers |
| The organizer | Names and who has joined, never answers or budgets |
| Our team | Emails, as AISUM's notice states |

- **AISUM sees the quiz answers:** they go through AISUM's LLM gateway, which logs them.
  AISUM's notice covers this, so it must stay visible on the quiz.
- **Use and retention:** data is used only to run the app, and deleted after the evaluation period.

## 13. Risks

| Risk | Mitigation |
|---|---|
| Many groups organize after Dec 3 | Pitch it as "set it up now"; lean on Black Friday week; group gifts (v1.1) work any time, birthdays included |
| Sign-in blocked inside WeChat or Instagram | Guard screen (A3); the invite message says to open the link in a browser |
| Lucky Draw feels unfair to whoever draws high | Rules explained before joining; capped range; Classic always available |
| Gifts feel generic | Reasons tied to the recipient's answers; extra ideas on request; tuned searches per type |
| LLM budget runs out | ≤ $0.01 per participant; fixed fallback quiz; spend warnings; tell AISUM early |
| Rate limits during a spike | Text search only; each shortlist is built when its giver first opens it, not all at once |
| Private info leaks between participants | Strict visibility rules (section 12), covered by tests |
| Organizers never press "Draw" | Automatic draw after the deadline; reminder message to copy |

## 14. Release plan

| Release | When | Scope |
|---|---|---|
| **v1** | Demo Nov 8, 9:00 AM PT; live for users from 1:00 PM PT | Exchange mode (Classic and Lucky Draw), occasions, join with in-app browser guard, roulette, quiz, 12 cards, draw, shortlist, English and Chinese |
| v1.1 | About Nov 15 | Group gift mode, reveal, organizer tools, extra ideas, funnel tracking, spend warnings |
| v1.2 | Black Friday week | Campaign assets and fixes from real feedback |
| Not planned | — | Payments, notifications and email, photo or video inputs, deals |

**Build-day milestones (PT):**
1. **9:00** kickoff.
2. **10:00** data shapes and screens agreed, owners assigned.
3. **15:00** the full path works end to end: create → join → quiz → draw → shortlist.
4. **21:00** agent quality, cards and Chinese done.
5. **03:00** testing on real phones.
6. **06:00** code freeze.
7. **07:30** final deploy, checked on the live URL.
8. **08:30** submission form sent.
9. **09:00** pitch.

## 15. Open questions

1. Names: the product (English and Chinese), the Secret Santa mode, and the agent's persona.
2. Lucky Draw: is the 3× cap right, and should tiers use thirds of the range?
3. Should givers see a few raw quiz answers, or only the card and the agent's hints?
4. Can anyone other than the organizer trigger the draw?
5. Which image tool for the 12 cards? Its license must allow this use.
6. A custom short domain? AISUM would need to approve it for sign-in.
7. Is 50 the right cap on group size?
