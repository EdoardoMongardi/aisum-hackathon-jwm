# Sharing that works in WeChat and Instagram

| | |
|---|---|
| Status | Approved by Edoardo, Nov 15, 2026 · built, merged as #88 (Nov 15) |
| Owner | Edoardo, in one PR off `main` (branch `edoardo/share-links`) |
| Touches | D's share components, picture drawing and event list; C's invite screen, card pages, reveal picture page and `lib/clipboard.js`; A's `roster.js` and the Chinese words. The PR description gives Wayne (D) and C a heads-up, as #87 did |

## Problem

Sharing loses the way back to Corgift, and two of the apps our friends use most refuse it.

- **WeChat refuses the invite.** "Share…" hands the phone a block of text. WeChat only takes
  links, pictures and files, so it says "不支持的分享类型，无法分享到微信".
- **Instagram never shows up for the invite,** for the same reason: it takes pictures, and links
  for DMs, but not plain text.
- **Pictures arrive without a link.** "Save or share" sends the picture and the text together.
  Most apps keep only one: Instagram keeps the picture, and WhatsApp often drops one part.
  The reveal picture sends no link at all. A friend who sees the picture can't get to Corgift.
- **The pictures look old.** They still use the cream-and-red look from before Moon & Ember,
  and they print the run.app address, which nobody can type.
- **The page repeats the card.** Under the card and its buttons sits a second copy of the card
  as a JPEG, with "press and hold the picture to save it".

## What the apps allow

- **WeChat** shows a pasted link as plain blue text. It only builds a preview card itself when
  the site uses WeChat's own sharing kit, which needs a verified Chinese business account and
  a registered domain. In WeChat, people share a picture with a QR code; friends long-press
  it and pick 识别图中二维码.
- **Instagram DMs** build a preview card from our link-preview tags (they need `og:image`,
  which every shared page already has).
- **Instagram Stories** can carry a Link sticker, but only the person posting can add it. No
  website can fill it in. The usual way: copy the link, post the picture, paste into the sticker.
- **Phone share menus** take one kind of thing well. A link alone works in every chat app. A
  picture alone works for Save Image, WeChat, Instagram and Messages. Mixing them is where
  parts get dropped.
- **iPhone Photos, Camera and Android's Google Lens** open a QR code inside a picture.

## Decision

1. **Links are shared as links.** "Send link" gives the phone's share menu only the link, so
   WeChat accepts it and friends see our preview card wherever the app shows one.
2. **Every picture carries its own link,** as a QR code on a paper "ticket stub".
3. **One share bar** for the card and the invite. Each button acts on the first tap.
4. **The reveal stays a picture.** It has no page to link to, so it keeps its Story/Post switch
   and one Share button. Its QR code leads to Corgift's home page.
5. **The pictures are redrawn in the Moon & Ember look,** to match the link previews.

## The share bar (card and invite)

```
[ ➤  Send link ]                     ember, full width
[ Story ] [ Picture ] [ Copy link ]  three quiet buttons
Send link works in Messages, WeChat, WhatsApp and Instagram DMs.
```

| Button | Phone browser (Safari, Chrome) | Laptop | Inside an app's browser (WeChat, Instagram…) |
|---|---|---|---|
| Send link | Share menu with only the link | Share menu if the computer has one, else copy it and say "Link copied" | Copy it: "Link copied. Paste it in the chat." In WeChat also "or tap ··· at the top right, then Send to Chat" |
| Story | Copy the link, then the share menu with the 9:16 picture; then the tip "Link copied. In Instagram, add a Link sticker and paste it." | Download the 9:16 picture, copy the link, same tip | Show the 9:16 picture full size: "Press and hold to save it", and the tip |
| Picture | Share menu with the 3:4 picture (Save Image, WeChat, Instagram, Messages…) | Download the 3:4 picture | Show the picture full size: "Press and hold to save or send it" |
| Copy link | Copy. If the copy is blocked, show the link selected with "Press and hold the link, then tap Copy" | same | same |

- The invite bar also has a small "Copy the full invite message" link under it, for people who
  like today's long text.
- Sharing starts straight from the tap, as iPhones require. Story starts the copy in the same
  tap without waiting for it.
- A picture share sends the picture only, with no text.
- Closing the share menu says nothing. A failed share falls back to the next row of the table.
- The page no longer shows a second copy of the card as a JPEG. A picture is shown full size
  only when the phone can't share or save it.
- Both pictures are drawn as soon as the bar appears, one after the other (phones have little
  memory). Until they're ready, IG Story and Picture wait and the hint says "Getting your
  pictures ready…". If drawing fails, a line says so, with Try again; the link buttons always work.
  If the invitation itself didn't load (right after lighting a campfire), the hint doesn't promise
  pictures: the page's error box has Try again.
- One ember button per screen: on the shared card page `/c/{id}` Send link is a quiet button
  (Lofi's button, such as Get my card, is that page's ember button), and on the screen after lighting a
  campfire "Next" becomes the quiet one. By the fire, the Invite and My card panels' share bars are
  quiet too: Lofi's button is the ember one there.

Where it appears:

- **Card:** after the quiz (`cardstep.js`), the shared card page `/c/{id}` (`cardpage.js`, so a
  friend can pass a card on), and the card panel by the fire (`roster.js`).
- **Invite:** right after lighting a campfire (`invite.js`) and the invite panel by the fire
  (`roster.js`). The first screen loads the public invite details
  (`GET /api/exchanges/{id}/preview`) to draw the picture.

## The pictures

All are drawn on the phone, as today, in the page's language, with the app's own fonts
(Fraunces, Instrument Sans). The look follows the link previews: midnight sky with a few stars,
a warm glow at the bottom, the "Corgift" wordmark with its ember dot, paper for keepsakes.

Every picture ends with a **ticket stub**: paper with two notches, a QR code (dark ink on paper,
in a 250 px box on the card and invite pictures and a 210 px box on the reveal, error correction
M, a 4-square quiet zone) and one line in Fraunces with a smaller line under it. Every code reads
back at full size and with the picture squeezed to 540 px wide.

| Picture | Sizes | What's on it | QR opens | Stub words |
|---|---|---|---|---|
| Card | 3:4 (1080×1440), 9:16 (1080×1920) | The paper card, tilted a little: art, name (Chinese name with the English name small under it), MBTI and star sign, Lofi's line | The card's page, `/c/{id}` | "What's your Gift Personality?" / "Scan and chat with Lofi to find out" · 你是哪种送礼人格？/ 扫码和 Lofi 聊几句就知道 |
| Reveal | 3:4, 9:16 (as today) | The photo as a polaroid, or the card art when there is no photo; Lofi's sticker; "Sam was my giver", the tier and the amount (as today) | Home, `/` | "Start your own gift exchange" / "Scan to light a campfire with Lofi" · 你也来办一场礼物交换 / 扫码，和 Lofi 一起点燃篝火 |
| Invite (new) | 3:4, 9:16 | The campfire art with Lofi; a paper invitation with a wax seal: host's first name, campfire name, occasion, gift day, budget words, how many have joined | The invite, `/x/{id}` | "Scan to join the campfire" / "Lofi runs the gift swap" · 扫码加入篝火 / 礼物交换，Lofi 来张罗 |

- The 9:16 pictures keep the top 250 px and bottom 270 px free of words, where Instagram draws
  its own bars and where people drop the Link sticker.
- The run.app address is no longer printed. `SHARE_HOST` in `brand.js` stays: once the team
  has a short address, setting it prints the address under the QR code.
- Links carry `?lang=zh` when the page is in Chinese, as today.
- **Privacy:** a picture shows only what its page already makes public. The invite shows the
  host's first name and never anyone else's (`/preview` also returns other first names; they
  are not drawn). The reveal QR goes to the home page, so a scanner learns nothing about the
  sharer beyond the picture. The reveal photo still never leaves the phone.

## How it's built

| File | Change |
|---|---|
| `static/js/vendor/uqr.js` + `LICENSE-uqr.txt` | New. uqr 0.1.3 (MIT, unjs, a port of Nayuki's QR Code generator), downloaded once from unpkg.com and kept unchanged |
| `static/js/components/qr.js` | New. Link to QR squares (uses `uqr`); draws them on a canvas |
| `static/js/components/shareArt.js` | New. The shared drawing: sky, stars, glow, wordmark, paper card, ticket stub. The stub's QR code library loads with the first picture (`loadQr()`), not with every page |
| `static/js/components/cardImage.js` | Redrawn with `shareArt.js`; draws `post` and `story` |
| `static/js/components/inviteImage.js` | New. The invite picture |
| `static/js/components/RevealComposer.js` | Redrawn with `shareArt.js`; shares the picture only |
| `static/js/components/ShareBar.js` | New. The four buttons, the fallbacks and the full-size picture |
| `static/js/components/ShareButton.js` | Kept for the reveal only, picture only; its own copy helper goes |
| `static/js/components/CardShare.js`, `InviteShare.js` (new), `brand.js`, `index.js` | The card's and the invite's share bars; link helpers for card, invite and home |
| `static/js/components/tiers.js` | `tierText`: a tier's name without its emoji, for the reveal picture |
| `static/js/lib/clipboard.js` | The one copy helper; adds sharing a link and sharing a picture; `shareText` goes |
| `static/js/pages/invite.js`, `roster.js`, `cardpage.js` | Use the share bar. The invite screen loads the public invitation for its pictures and shows `ErrorBox` if that fails. `cardstep.js` and `revealpic.js` need no change |
| `tests/frontend_harness.mjs` | Loads and links each module once: with the new files, two importers of one file could race to link it. It also runs a page's `import()` (the QR code library loads late) |
| `static/css/components.css` | Share bar and full-size picture styles |
| `static/js/i18n/zh-*.js` | The new Chinese lines, written the way `docs/i18n.md` asks |
| `src/routes/events.py` | New event names: `card_link_shared`, `card_story_shared`, `invite_link_shared`, `invite_story_shared`, `invite_picture_shared`, `invite_picture_saved`, `share_link_copied` (the card and reveal picture events keep their names) |
| `AGENTS.md` | Code map rows for the new files |

No new routes, no changes to `src/schemas.py`, no new server dependency.

## Testing

- **Node tests** in the existing harness (`tests/frontend_harness.mjs`):
  - which buttons show, and what they do, in a phone browser, on a laptop and in an in-app browser;
  - Send link shares only `{ url }`;
  - Story starts the copy, then shares the 9:16 file only;
  - Picture shares the 3:4 file only, or downloads it;
  - closing the menu stays quiet, and a blocked copy shows the link;
  - every picture has the right size and frees its canvases;
  - the QR squares for a known link match uqr's output.
- **Pictures, by eye and by scanner:** render the card, the reveal (with and without a photo)
  and the invite, in English and Chinese, in the local stand-in (`redesign-shots/harness`).
  Decode each QR code with zxing-cpp and check it opens the right link.
- `scripts/check.sh` passes.
- **On a real phone (Edoardo):** the branch goes on `app-preview`. Try WeChat (Send link; then
  Picture, and long-press the QR in the chat) and Instagram (Story with the Link sticker; Send
  link or Copy link into a DM), in English and in Chinese. Nobody else can run these apps here.

## Not in this change

- WeChat's own sharing kit (needs a verified Chinese business account and a registered domain).
- A short web address. It's one setting (`SHARE_HOST`) once the team has one.
- Link-preview pictures made per person on the server.
- The organizer's reminder message, and the invite text's "2-minute quiz" (the quiz takes about 5).

## Risks

- **WeChat decides how a shared link looks.** It takes the title from our page; the small
  picture may be a plain icon. The QR picture is the dependable way in WeChat.
- **Instagram may not appear in the iPhone share menu for links.** If it doesn't, Copy link and
  paste in a DM gives the same preview card. One report says some apps hide for links with a
  `?` in them, which affects Chinese links (`?lang=zh`); the phone test checks this.
- **Small QR codes scan badly.** The stub keeps the code big, with a wide quiet zone, and the
  tests decode every picture.
