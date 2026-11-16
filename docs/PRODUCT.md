# PRD — Corgift

| | |
|---|---|
| Status | Draft v2 for team review · Nov 7, 2026 |
| Product | **Corgift** |
| Agent | **Lofi**, a corgi |
| Team | JWM |
| Build | Nov 7, 9:00 AM PT → Nov 8, 9:00 AM PT (pitch and live demo) |
| Scored window | Nov 8, 1:00 PM PT → Dec 3, 1:00 PM PT |
| Related | [AGENTS.md](../AGENTS.md) (rules for people and agents), [aisum-api.md](aisum-api.md) (what the tools can do) |

## 1. Summary

Corgift is an AI gift exchange for friend groups, run by Lofi the corgi. The flow:

1. One person starts an exchange and drops the link in the group chat.
2. Everyone who joins signs in with Google, privately votes on how wild the budget can get,
   and takes a playful personality quiz. It ends with one of 16 shareable **Gift
   Personality** cards.
3. When the organizer draws, everyone picks a lottery ticket from a shrinking pile and
   scratches it to find out how much they'll spend.
4. Lofi introduces each giver to a **mystery recipient**, shown only as a personality card,
   never a name. It then finds real gifts from AISUM's catalog at that amount, round after
   round.
5. The giver learns the name just before the gift day. On the gift day, the recipient finds
   out who gave and gets a reveal picture to share.

**Core use case (fixed from Nov 8, 1:00 PM PT):** an agent that runs a group gift exchange.
It learns about each person through a fun quiz and finds real products from AISUM's catalog
for each giver, at their budget, for a recipient they know only by personality.

## 2. Why this, why now

- **How we win:** the judges count distinct Google accounts that sign in during the scored
  window, not counting our own team. Every participant must sign in to join, so one shared
  link brings many sign-ins.
- **Timing:** the window holds Singles' Day (11/11), Thanksgiving (Nov 26), Black Friday (Nov 27)
  and Cyber Monday (Nov 30). Exchanges for these occasions run their whole cycle, including
  reveal pictures, inside the window. Christmas and Hanukkah exchanges get organized in
  late November and early December.
- **The pain:** organizing an exchange is tedious, and choosing a gift for someone you barely
  know is hard.
- **Our reach:** NYU and Berkeley students (dorm floors, clubs, Discord servers), Chinese-language
  student groups (WeChat, Xiaohongshu), friends and family.
- **Fit with AISUM:** real products, prices and buy links are Lofi's main output, and AISUM's
  price filters make "a gift at exactly $60" possible.

## 3. Goals, non-goals and metrics

**Goals**

1. Get as many distinct sign-ins as possible during the scored window.
2. Make joining take under 3 minutes on a phone, starting from a group-chat link.
3. Make the exchange exciting at every step: vote, scratch, mystery recipient, reveal.
4. Give every giver gifts that feel personal, fit the ticket amount and come from real stores.
5. Create moments worth sharing: the Gift Personality card on joining, the reveal picture on
   the gift day.

**Non-goals for the first version:**
- payments or buying inside the app;
- shipping or addresses;
- push notifications;
- chat between members;
- AI-generated images in real time;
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
| Exchanges that reach the draw | Organizer follow-through | ≥ 70% |
| Reveal pictures saved or shared | Virality after gift day | ≥ 0.3 per recipient |
| Participants who start their own exchange | New groups from existing ones | ≥ 5% |
| LLM cost per participant | Budget guardrail | ≤ $0.02 on average |

## 4. Users

- **Organizer:** the friend, RA or club officer who sets it up. Wants it painless and fun,
  and usually takes part too.
- **Participant:** opens the link from a group chat on a phone and may barely know the
  others. Wants it quick and exciting.
- **Chinese-speaking participant:** uses the same English app, but often opens links inside
  WeChat, where Google sign-in is blocked.
- **Contributor** (group gift mode, later): chips in with friends for one person's gift.

## 5. Key terms

| Term | Meaning |
|---|---|
| Exchange | One group's gift exchange (Secret Santa style) |
| Organizer, participant | The person who creates the exchange; everyone who joins it (the organizer too, by default) |
| Occasion | Singles' Day (11/11) · Friendsgiving / Thanksgiving · Black Friday · Christmas · Hanukkah · New Year · **Custom** (any date, any name the organizer types, e.g. "Mia's farewell") |
| Classic | Everyone spends the same fixed amount; no tickets |
| Lucky Draw | Everyone draws a ticket that sets how much they spend |
| Floor | The smallest ticket in a Lucky Draw exchange, set by the organizer |
| Ladder | A range of ticket amounts from the floor up: **Chill**, **Spicy** or **Wild**. Everyone who joins is in for Chill |
| Vibe vote | Each participant privately picks how high they're OK going: Chill, Spicy or Wild |
| Ticket pile | The shuffled tickets for one exchange, with set amounts and counts |
| Tier | A ticket level: 🏆 Golden Corgi, 🥈 Silver Corgi, 🥉 Bronze Corgi, 🐾 Puppy |
| Gift day | The day gifts are exchanged; set by the organizer, and a participant can ask for an earlier personal date |
| Exchange style | **In person** (gifts handed over at a party) or **mailing** |
| Mystery recipient | The person you give to, known only by their card and Lofi's summary until the name reveal |
| Gift round | Three gift suggestions; rounds never run out (each giver's daily model calls cap the cost; rounds leave the last 5 of the 25 for questions and new cards) |
| Name reveal | When a giver learns their recipient's name |
| Gift-day reveal | When a recipient learns who gave to them and the ticket amount |

## 6. User journeys

### 6.1 Organizer creates an exchange

1. On the landing page (which features the next upcoming occasion), taps **Start a gift
   exchange** and signs in with Google.
2. Sets:
   - a name ("4th Floor Weinstein");
   - the occasion, which pre-fills a suggested gift day, or **Custom**: type any occasion
     name and pick any date;
   - the budget:
     - **Lucky Draw** (selected by default): a floor (default $20); the app shows the three
       ladders it builds from it;
     - **Classic:** one fixed amount;
   - the gift day;
   - the exchange style, in person or mailing.
3. Takes part by default, so goes through journey 6.2 too.
4. Gets the link and a ready-made invite message to paste into the group chat.

### 6.2 Participant joins

1. Opens the link from the group chat. If it opened inside an app's built-in browser (WeChat,
   Instagram, TikTok, Xiaohongshu), a screen explains how to open it in Safari or Chrome and
   offers a "copy link" button.
2. Sees the exchange: name, occasion, gift day, who has joined so far, and how the budget
   works ("Everyone draws a gift ticket from $20 to $50, or more if everyone's up for it").
   Taps **Join** and signs in with Google.
3. **Vibe vote** (Lucky Draw only): privately picks how high they're OK going:
   - Chill, up to $50 (everyone is in for at least this);
   - Spicy, up to $100;
   - Wild, up to $300.

   Nobody else ever sees the pick.
4. **Personality quiz** with Lofi: 15 steps, including eight playful 1–10 scenarios and three short free responses, about 5 minutes. At the end Lofi
   checks the gift day: "The swap is Dec 12. Does that work, or do you need your gift sooner?"
5. **Gift Personality card:** a large image of Lofi in that persona, the type name, MBTI and
   zodiac badges and one personal line. The participant can save or share it.
6. **Waiting screen:** who has joined, an "invite more" button, their card, and a note that
   the organizer will start the draw.

### 6.3 Draw night

1. The organizer taps **Draw** and sees a short notice: "After the draw, nobody else can join."
2. Corgift locks the group, picks the ladder, builds the ticket pile and assigns recipients.
3. The group page shows only the totals, e.g. "Your group went Spicy:
   1 × $100 · 2 × $45 · 4 × $20 · 3 tickets left". It never shows who drew what.
4. Each participant opens Corgift, **picks a ticket** from the face-down pile and **scratches
   it**: "🥈 Silver Corgi · $45". High tiers read as status ("🏆 Golden Corgi: someone's
   getting spoiled"), never as bad luck.
5. In a Classic exchange, steps 3–4 are skipped: everyone's amount is the fixed one.

### 6.4 Shopping for a mystery recipient

1. After scratching, the giver meets their **mystery recipient**: the recipient's Gift
   Personality card, Lofi's short summary and three hints, plus the amount and the date
   the gift is due.
2. **Round 1:** three real gifts at the amount, each with an image, name, price, store, a
   reason it fits and a buy link. Lofi shows what it's doing while it searches.
3. If none land, the giver says why ("too practical", "more fun") and asks for **round 2**,
   then **round 3**, and so on: rounds never run out. Each round adapts to the feedback.
   Favorites can be saved across rounds. Earlier rounds and saved gifts fold away.
4. The giver can **ask Lofi** up to 5 questions about the recipient ("would they like
   something for their desk?"). Lofi answers from its summary and never gives away who it is.

### 6.5 Name reveal and gift day

1. **Name reveal:** the giver learns the recipient's name, the morning of the recipient's
   gift day (in-person exchanges) or 7 days before it (mailing). It shows when they open
   Corgift, and arrives by email too.
2. **Gift-day reveal:** on their gift day, the recipient can open the reveal: who their giver
   was and the ticket ("Lily · 🥈 Silver Corgi · $45").
3. **Reveal picture:** the recipient can add a photo with their gift. The phone combines it
   with their Gift Personality card, a Lofi sticker and the result line into a picture
   (9:16 and 3:4) to save and share. The photo never leaves the phone.

### 6.6 Group gift mode (later, if kept)

Several friends chip in for one person outside the group, such as a birthday:
1. The organizer sets the recipient's name, the occasion, the amount per person and a deadline.
2. Contributors sign in and tell Lofi about the recipient.
3. Lofi proposes three options within the total.
4. Everyone votes; the organizer breaks ties.
5. A result card shows the gift, the buy link and each person's share.

## 7. Requirements

**P0** = needed for the Nov 8 demo and launch. **P1** = by Nov 10, before the first gift
days (Singles' Day). **P2** = later, if time allows.

### 7.1 Access and trust

| ID | Requirement | P |
|---|---|---|
| A1 | Google sign-in through AISUM's Firebase project is the only way to create or join | P0 |
| A2 | AISUM's notice and privacy link sit next to the sign-in button and stay visible on every screen where people type (setup, quiz, questions to Lofi) | P0 |
| A3 | Detect in-app browsers (WeChat, Instagram, TikTok, Xiaohongshu and similar) before sign-in, and show how to open the link in Safari or Chrome, with a copy-link button | P0 |
| A4 | English interface, and Lofi speaks English. A Chinese version may come later | P0 |
| A5 | Mobile first: everything works on iPhone Safari and Android Chrome, and the first screen loads in under 2 seconds | P0 |
| A6 | One membership per Google account per exchange; a person can be in several exchanges | P0 |

### 7.2 Creating an exchange

| ID | Requirement | P |
|---|---|---|
| C1 | The organizer sets name, occasion, budget type, gift day and exchange style (in person or mailing) | P0 |
| C2 | Occasions: Singles' Day (11/11), Friendsgiving / Thanksgiving, Black Friday, Christmas, Hanukkah, New Year, Custom. Each follows the same exchange flow; a preset occasion only pre-fills a suggested gift day and lightly themes the visuals and gift ideas | P0 |
| C2a | **Custom occasion:** the organizer types an occasion name (up to 40 characters; leaving it blank means no theme) and picks any future date as the gift day. The name shows wherever the occasion does (exchange page, invite, cards), and Lofi uses it only as a light theme for gift ideas | P0 |
| C3 | Lucky Draw: the organizer sets the floor (default $20). The app builds three ladders from it, rounded to round numbers: **Chill** tops out at about 2.5× the floor, **Spicy** at about 5× and **Wild** at about 15× (a $20 floor gives $50 / $100 / $300) | P0 |
| C4 | The organizer can adjust the three ladder tops | P1 |
| C5 | Classic: the organizer sets one fixed amount | P0 |
| C6 | The organizer takes part by default and can opt out | P0 |
| C7 | A ready-to-copy invite message (it reminds people to open the link in a browser), and the phone's share sheet | P0 |
| C8 | Up to 16 participants per exchange | P0 |

### 7.3 Joining and the vibe vote

| ID | Requirement | P |
|---|---|---|
| J1 | Before joining, the exchange page shows name, occasion, gift day, first names of those who joined and the budget rules. For Lucky Draw it shows the Chill range everyone accepts by joining | P0 |
| J2 | Vibe vote: each participant privately picks one of Chill, Spicy and Wild, meaning "up to" that ladder, and can change it until the draw. Everyone is in for Chill | P0 |
| J3 | Nobody sees anyone else's pick, not even the organizer | P0 |
| J4 | Joining closes at the draw | P0 |

### 7.4 Personality quiz (led by Lofi)

| ID | Requirement | P |
|---|---|---|
| Q1 | 15 steps, about 5 minutes, one at a time: eight 1–10 scenario scales, three fixed free responses, interests, one adaptive follow-up, exclusions and the gift-day check; see [questionnaire copy](QUIZ-QUESTIONNAIRE.md) | P0 |
| Q2 | Covers: independent scenario preferences, current interests, a valued object, an enjoyable moment, unexplored curiosity, and explicit exclusions. No rating is preselected; Depends and Skip remain distinct from numeric answers. Existing eight-step sessions and cards remain compatible | P0 |
| Q3 | Never asks directly what the person wants to receive | P0 |
| Q4 | Adapts: at least one follow-up builds on an earlier answer | P0 |
| Q5 | Every question can be skipped | P0 |
| Q6 | The last step checks the gift day; the person can keep it or set an earlier personal date | P0 |
| Q7 | If Lofi is unavailable (budget used up, outage), a fixed version of the quiz runs, so joining never breaks | P0 |

### 7.5 Gift Personality cards

| ID | Requirement | P |
|---|---|---|
| K1 | 16 types (section 8), each with one pre-made image of Lofi in that persona, in a shared art style. The images are made in advance with our own image tool (such as Nano Banana), whose terms must allow this use, never generated per user | P0 |
| K2 | Lofi picks the best-fitting type and writes one personal line (15 words at most). The broad types catch anyone whose answers don't point to a specific interest. Two people in a group can share a type | P0 |
| K3 | The card is mostly image: type name, MBTI and zodiac badges (if given), the personal line, and the Corgift name and web address (some platforms don't allow links) | P0 |
| K4 | Share it from the share bar (Send link, IG Story, a 3:4 picture, Copy link); the link opens a public card page where Lofi offers **Get my card** | P0 |
| K5 | The card shows nothing private beyond type, MBTI, zodiac and the personal line | P0 |

### 7.6 Draw

| ID | Requirement | P |
|---|---|---|
| D1 | Only the organizer can draw, and only once at least 3 have joined | P0 |
| D2 | Before drawing, the organizer sees a short notice that joining will close | P0 |
| D3 | Ladder choice: the mildest pick among the participants, so the group goes only as high as **everyone** is OK with. Chill is the minimum, so a Lucky Draw always has tickets. The group sees only the result ("Your group went Spicy") | P0 |
| D4 | Assignments form one single loop: nobody gets themselves, and no two people get each other | P0 |
| D5 | Nobody can join after the draw; the organizer can remove someone only before it | P0 |

### 7.7 Tickets

| ID | Requirement | P |
|---|---|---|
| T1 | Ticket counts follow group size, as a pyramid. 3–4 people: 2 tiers (1 top ticket, the rest at the floor). 5–7 people: 3 tiers (1 top, 2 middle, the rest at the floor). 8–16 people: 4 tiers at about 10% / 20% / 30% / 40%, with at least 1 top ticket. Example for 10 people on Wild ($20–$300): 1 × $300 · 2 × $120 · 3 × $50 · 4 × $20 | P0 |
| T2 | The top amount is the ladder's top and the bottom is the floor. Each tier is about the same multiple of the one below, rounded to a round amount ($20 → $50 → $120 → $300) | P0 |
| T3 | The pile is shuffled once on the server, and the ticket a person taps is the one they get. One ticket per person; no re-draws | P0 |
| T4 | A scratch-off reveal shows the tier and amount: 🏆 Golden Corgi, 🥈 Silver Corgi, 🥉 Bronze Corgi, 🐾 Puppy (smaller ladders use the top names and Puppy) | P0 |
| T5 | The group page shows the ladder and how many tickets are left, never who drew what | P0 |
| T6 | High tiers are framed as status, never as a loss, and the app never uses gambling words ("bet", "gamble") | P0 |
| T7 | A ticket's amount is visible only to its holder until the recipient's gift-day reveal | P0 |

### 7.8 Mystery recipient and asking Lofi

| ID | Requirement | P |
|---|---|---|
| H1 | The giver sees the recipient's card, Lofi's short summary and three hints, their amount, and the date the gift is due | P0 |
| H2 | Until the name reveal, Lofi never shares the recipient's name, raw quiz answers or identifying details (school, hometown, unique facts). Hobby-level hints are fine, even if friends guess who it is | P0 |
| H3 | The giver can ask Lofi up to 5 questions about the recipient, and Lofi follows H2 | P1 |
| H4 | Name reveal: the morning of the recipient's gift day for in-person exchanges, or 7 days before it for mailing; a recipient's earlier personal date moves it earlier | P1 |

### 7.9 Gift rounds

| ID | Requirement | P |
|---|---|---|
| G1 | Round 1, shown after the scratch: three real products from AISUM's catalog | P0 |
| G2 | More rounds of three whenever the giver asks, with no limit. Before each, the giver can say what missed, and the new round adapts to it. After 20 of their 25 daily model calls, rounds use Lofi's go-to searches, so questions and new cards keep the last 5 | P0 |
| G3 | Price: Lucky Draw, 85–100% of the ticket amount; Classic, 70–100% of the fixed amount | P0 |
| G4 | Based mainly on the recipient's quiz; at most one suggestion per round is clearly themed for the occasion | P0 |
| G5 | Each suggestion shows image, name, price, a store link (AISUM's `click_url`, unchanged) and a one-line reason tied to the recipient's personality | P0 |
| G6 | Never suggests anything the recipient said they can't stand, or alcohol, tobacco or vapes, weapons, adult items, medicines or supplements | P0 |
| G7 | States only what the catalog returned: no invented product details | P0 |
| G8 | While Lofi works, its steps show in plain words ("Looking for desk gear under $60… skipped 5 over budget") | P0 |
| G9 | Each round appears within about 15 seconds | P0 |
| G10 | If nothing fits, Lofi widens the search: first related categories, then down to 50% of the amount. It never goes over the amount, and says what it changed | P0 |
| G11 | Favorites can be saved across rounds | P1 |
| G12 | If Lofi is unavailable, givers still get a simpler round from fixed searches for the recipient's type, within the amount | P1 |

### 7.10 Reveals

| ID | Requirement | P |
|---|---|---|
| V1 | On their gift day, a recipient can open the reveal: who their giver was, and the ticket tier and amount (Lucky Draw) | P1 |
| V2 | Reveal picture: optional photo with the gift, the recipient's card, a Lofi sticker and the result line, combined on the phone (9:16 and 3:4). The photo never leaves the phone | P1 |
| V3 | A group recap once everyone's gift day has passed: luckiest draw, types collected | P2 |

### 7.11 Exchange status and organizer tools

| ID | Requirement | P |
|---|---|---|
| S1 | The exchange page shows who has joined (first names), how many have voted (not how), draw status and tickets left | P0 |
| S2 | Organizer tools: remove someone before the draw, copy a reminder message for the group chat | P1 |
| S3 | An "I've got my gift" checkbox; the organizer sees how many are done | P2 |

### 7.12 Notifications

| ID | Requirement | P |
|---|---|---|
| N1 | Every reveal and deadline shows in the app when the person opens it | P0 |
| N2 | Emails for the name reveal and the gift-day reveal, sent to the address from Google sign-in | P1 |

### 7.13 Group gift mode

| ID | Requirement | P |
|---|---|---|
| GG1 | Group gift mode as in journey 6.6 | P2 |

### 7.14 Measurement

| ID | Requirement | P |
|---|---|---|
| M1 | Record funnel events: exchange created, link opened, signed in, voted, quiz finished, card saved or shared, draw, ticket scratched, round requested, question asked, buy link clicked, reveal opened, reveal picture saved | P1 |
| M2 | Check LLM spend daily; warn the team at 50% and 80% of the budget | P1 |

## 8. Gift Personality types

16 types, named the way college students talk now, and always flattering, so everyone is
happy to post theirs. Names avoid slang that has worn out (rizz, "touch grass", "in my ___
arc", "aux cord").

- **Each type points to one gift category,** which is what Lofi shops for first. It also
  tells Lofi which catalog areas to lean on (AISUM's `domain` values).
- **Five types are broad.** They fit almost anyone, and Lofi uses them when someone's
  answers don't point to a specific interest.
- **Two people in a group can share a type.**

| # | Type | Vibe | Gift category | Leans on | Broad |
|---|---|---|---|---|---|
| 1 | Golden Retriever Energy | Sunny, social, down for anything | Crowd-pleasers: games, cozy goods, treats | toys, home_living, kitchen | ✓ |
| 2 | Black Cat Energy | Low-key, selective, secretly sweet | Moody-cozy: candles, decor, headphones | home_living, electronics | ✓ |
| 3 | Certified Chill | Unbothered, comfort first | Comfy upgrades: hoodies, slippers, blankets | fashion, home_living | ✓ |
| 4 | Treat Yo' Self | Lives for little luxuries | Small indulgences: minis, candles, cute accessories | beauty, home_living, jewelry_bags | ✓ |
| 5 | Main Character | Made for the moment | Statement pieces: fashion and accessories | fashion, jewelry_bags | ✓ |
| 6 | Snack Goblin | Always has snacks | Snacks and treat gadgets | kitchen | |
| 7 | Let Them Cook | Cooking, in every sense | Cooking gadgets and cookware | kitchen | |
| 8 | Iced Coffee Era | Runs on caffeine (or matcha) | Coffee, tea and drinkware | kitchen | |
| 9 | Gym Rat | Locked in, never skips leg day | Training gear | sports | |
| 10 | Gorpcore | Dresses for a hike, even to class | Outdoor gear and fleece | sports, fashion, tools | |
| 11 | Ball Knowledge | Knows every stat and every score | Sports and game-day gear | sports, fashion | |
| 12 | Final Boss | Undefeated in every game | Gaming gear | electronics, toys | |
| 13 | Gadget Goblin | First to try every gadget | Tech gadgets and accessories | electronics | |
| 14 | Academic Weapon | Library regular, top of the curve | Study gear: desk setup, planners, books | office, electronics | |
| 15 | Skincare Era | Glowing, ten-step routine | Skincare and beauty | beauty | |
| 16 | Smells Expensive | Effortlessly put-together | Fragrance, grooming and accessories | beauty, fashion, jewelry_bags | |

**Art direction:**
- The same Lofi in all 16 cards, each in that type's outfit and setting.
- One style and palette, in 3:4 vertical, so the set feels like collectible cards.
- Made in the first hours of the build, with an image tool whose terms allow this use.

## 9. Lofi, the agent

- **Persona:** a chill, cheeky corgi. Warm, a little playful, never mean.
- **What Lofi decides on its own:**
  - which quiz question to ask next;
  - each person's type;
  - what to search for each mystery recipient;
  - whether results fit the amount and the person, and what to search next if not;
  - how to change course from a giver's feedback;
  - the summaries, hints and answers it writes.
- **What Lofi runs:**
  - the draw, ticket pile and assignments;
  - the name reveals and gift-day reveals on schedule.
- **What Lofi never does:**
  - reveal a vote, a ticket, an assignment or a name early;
  - ask what someone wants;
  - quote raw quiz answers;
  - invent products or details;
  - go over an amount;
  - suggest anything on the excluded list (G6).
- **Cost:**
  - about 3 model calls for the quiz and card, then 1–2 per gift round and 1 per question;
  - on average at most $0.02 per participant, which lets the $150 budget serve about 7,500
    participants;
  - searches don't touch the LLM budget but are limited per team, so the first version uses
    text search only.

## 10. Growth plan

**Loops**
1. **Join loop:** one organizer's link brings every participant in to sign in.
2. **Card loop:** participants share their Gift Personality card; friends who open it see
   **Get my card**: their own card from a short chat with Lofi, to bring to their next exchange.
3. **Organizer loop:** participants start exchanges in their other circles: clubs, family, roommates.
4. **Reveal loop:** reveal pictures on gift days. Exchanges for occasions before Dec 3
   (Singles' Day, Friendsgiving, Black Friday) bring these inside the window.

**Timeline**

| When | What |
|---|---|
| Nov 8–11 | Launch. Each teammate starts real exchanges with their own groups, plus Singles' Day (11/11) exchanges in Chinese-language groups |
| Nov 9–20 | Seed: NYU and Berkeley clubs, RAs, Discord servers, Chinese student associations, WeChat groups (with open-in-browser instructions in the invite), Xiaohongshu posts using the cards |
| Nov 20–Dec 1 | Friendsgiving and Black Friday exchanges; push Christmas exchanges: "set it up before finals" |
| Dec 1–3 | Final push for holiday exchanges |

**Rules for growth:** only real people; no made-up accounts and no scripted sign-ins. Team
members don't count toward the score.

**Assets:**
- invite messages;
- the 16 card images;
- a Xiaohongshu post template;
- a short web address, decided later.

## 11. Constraints

- **Hackathon rules** (see the hard rules in AGENTS.md):
  - Google sign-in through AISUM's Firebase;
  - the privacy notice stays visible;
  - keys stay out of code;
  - no bulk use of the catalog;
  - the core use case is fixed after Nov 8;
  - the app stays up through Dec 3. It keeps working after that too: only Lofi's gift ideas and
    questions pause, when AISUM's keys end (Dec 3, 1:00 PM PT).
- **LLM budget:** $150 for the whole period, all of it for the app (we code with our own tools).
- **AISUM limits:** text search runs 8 calls at once and is our main tool. Image, scene and
  video tools have tighter limits and aren't used in the first version.
- **A website can't:** run in the background on people's phones or send reliable
  notifications. Links in group chats are our channel, and email covers the reveals.

## 12. Privacy

- **We store:**
  - each person's Google name and email;
  - quiz answers, personality type, vibe votes and personal date;
  - tickets and assignments.
- **We never upload reveal photos;** they're combined on the phone.
- **Who sees what:**

| Who | Sees |
|---|---|
| Other participants | First names, plus cards that someone chose to share. Never votes, tickets or assignments |
| A giver | Their recipient's card, Lofi's summary and hints, and Lofi's answers. The name only at the name reveal |
| A recipient | Nothing about their giver or the amount until their gift day |
| The organizer | Names, who has joined and how many have voted. Never votes, answers, tickets or assignments |
| Our team | Emails, as AISUM's notice states |

- **AISUM sees the quiz answers:** they go through AISUM's LLM gateway, which logs them.
  AISUM's notice covers this, so it must stay visible wherever people type.
- **Use and retention:** data is used only to run the app, and deleted after the evaluation period.

## 13. Risks

| Risk | Mitigation |
|---|---|
| The P0 list is large for 24 hours | Cut order if behind: Lofi's visible steps become a simple status line; the scratch animation becomes a flip; ship 8 card images and add the rest by Nov 10 |
| Many groups organize after Dec 3 | Feature occasions inside the window (Singles' Day, Friendsgiving, Black Friday); "set it up now" messaging. Corgift keeps working after Dec 3, so a later gift day still runs |
| Sign-in blocked inside WeChat or Instagram | Guard screen (A3); the invite message says to open the link in a browser |
| One cautious voter keeps the group at Chill | That is the point: the worst case is fine for everyone. The result is shown without blame |
| Scratching a top ticket feels bad | Status framing (T6); the floor and ladders are agreed before the draw |
| Friends guess the mystery recipient from hints | Accepted as part of the fun; no direct identifiers (H2) |
| Mailed gifts need the name early | Exchange style setting (H4) |
| Reveals missed because websites can't notify | In-app on open (N1) plus email (N2) |
| Gifts feel generic | Feedback-driven rounds (G2); reasons tied to the recipient; tuned searches per type |
| LLM budget runs out | ≤ $0.02 per participant; question and round caps; fixed fallbacks (Q7, G12); spend warnings; tell AISUM early |
| Rate limits during a spike | Text search only; each round is built when its giver asks, not all at once |
| Private info leaks between participants | Strict visibility rules (section 12), covered by tests |
| Organizers never press Draw | Reminder message to copy (S2); exchange status visible to everyone |

## 14. Release plan

| Release | When | Scope |
|---|---|---|
| **v1** | Demo Nov 8, 9:00 AM PT; live for users from 1:00 PM PT | All P0: create (Classic and Lucky Draw, occasions), join with in-app browser guard, vibe vote, quiz, 16 cards, draw, ticket pile and scratch, mystery recipient, gift rounds, in English |
| v1.1 | By Nov 10, before the first Singles' Day gift days | All P1: name reveal, gift-day reveal and picture, asking Lofi, favorites, fallbacks, emails, organizer tools, funnel tracking, spend warnings |
| v1.2 | Before Black Friday | Fixes from real feedback, campaign assets, group recap |
| Later | — | Group gift mode, if kept |

**Build-day milestones (PT):**
1. **9:00** kickoff.
2. **10:00** data shapes and screens agreed, owners assigned.
3. **12:00** the 16 card images generated.
4. **15:00** the full path works end to end: create → join → vote → quiz → card → draw →
   scratch → round 1.
5. **21:00** gift rounds, Lofi's quality and cards done.
6. **03:00** testing on real phones.
7. **06:00** code freeze.
8. **07:30** final deploy, checked on the live URL.
9. **08:30** submission form sent.
10. **09:00** pitch.

## 15. Open questions

1. A Chinese version (interface, Lofi and persona names) after v1, or not at all?
2. Are the ladder sizes right (about 2.5×, 5× and 15× the floor), and the tier names?
3. Which email service sends the reveal emails, and who sets it up?
4. Keep group gift mode for later, or drop it?
5. Domain, decided later. corgift.app costs about $15–20 a year; corgift.ai about $80–160
   a year, often with a 2-year minimum. Either needs AISUM's approval for sign-in.
6. Default floor: is $20 right?
