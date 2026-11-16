// The campfire scene's data: which grass seat shows which egg or figure, and what Lofi says.
// No Preact here, so node can test it. Two rules keep the surprise:
// - Before the draw, other people are eggs only, and an egg shows just what everyone already
//   sees in the member list: started the chat, answered the budget question, finished.
// - After the draw, faces come from `circle`, a sorted list tied to no one, and take seats in
//   a different order than the eggs did, so no face sits where a known egg sat.
import { isZh, personaName, t } from './i18n.js';
import { MOUSE } from './pointer.js';
import { isFinished, participants } from './steps.js';
import { classicAmount, groupResult, ladderLabel, tiersLine } from './ladders.js';

export const SEATS = 16;
// Eggs fill seats in join order: the front first, then around, Lofi's head and feet last.
// Seats are numbered clockwise from the back-left ring (see components/CampfireScene.js).
export const EGG_SEATS = [9, 1, 13, 4, 11, 7, 15, 3, 10, 6, 0, 12, 8, 5, 14, 2];
// After the draw, figures fill seats in this other order.
export const FIGURE_SEATS = [0, 6, 10, 12, 15, 3, 9, 1, 13, 4, 11, 7, 5, 14, 8, 2];

// intact: joined, nothing answered yet. hairline: chatting with Lofi. partial: answered the
// budget question, almost done. ready: all done, waiting for the draw.
export function eggState(ex, m) {
  if (isFinished(ex, m)) return 'ready';
  if (m.quiz_done || (ex.budget.mode === 'lucky' && m.voted)) return 'partial';
  if (m.quiz_started) return 'hairline';
  return 'intact';
}

const emptySeats = () => Array.from({ length: SEATS }, () => null);

// Before the draw: one egg per participant, in join order around the circle.
export function eggSeats(ex, { justJoined = false } = {}) {
  const seats = emptySeats();
  participants(ex).slice(0, SEATS).forEach((m, i) => {
    seats[EGG_SEATS[i]] = { kind: 'egg', state: eggState(ex, m), mine: m.is_me, fresh: m.is_me && justJoined };
  });
  return seats;
}

// The invitation only knows how many joined, so every egg looks the same.
export function previewSeats(count) {
  const seats = emptySeats();
  for (let i = 0; i < Math.min(count, SEATS); i += 1) {
    seats[EGG_SEATS[i]] = { kind: 'egg', state: 'intact', mine: false, fresh: false };
  }
  return seats;
}

// After the draw: everyone hatched. Your own face stays where your egg was (only you see
// this screen); everyone else's faces go round the circle in the sorted `circle` order.
export function figureSeats(ex) {
  const seats = emptySeats();
  const faces = [...(ex.circle || [])];
  let mySeat = null;
  const myCard = ex.me && ex.me.in_draw ? ex.me.card : null;
  const at = myCard ? faces.findIndex((f) => f.type === myCard.type) : -1;
  if (at >= 0) {
    const [mine] = faces.splice(at, 1);
    const myIndex = participants(ex).findIndex((m) => m.is_me);
    mySeat = EGG_SEATS[Math.max(0, myIndex)];
    seats[mySeat] = { kind: 'face', img: mine.image_url, name: personaName(mine.type, mine.persona_name), mine: true };
  }
  const free = FIGURE_SEATS.filter((s) => s !== mySeat);
  faces.slice(0, free.length).forEach((f, i) => {
    seats[free[i]] = { kind: 'face', img: f.image_url, name: personaName(f.type, f.persona_name), mine: false };
  });
  return seats;
}

// "Sam", "Sam and Ben", "Sam, Ben and Ana" (Chinese: "Sam、Ben 和 Ana")
export function nameList(names) {
  if (names.length < 2) return names.join('');
  const zh = isZh();
  return `${names.slice(0, -1).join(zh ? '、' : ', ')}${zh ? ' 和 ' : ' and '}${names[names.length - 1]}`;
}

// A short list without "and": "host, you" (Chinese: "发起人、你").
export const listOf = (items) => items.join(isZh() ? '、' : ', ');

// Sentences one after another: a space between them in English, none in Chinese.
export const sentences = (...parts) => parts.filter(Boolean).join(isZh() ? '' : ' ');

// Who the group is still waiting for, gently, from the member list's own flags:
// STILL[how many are chatting][how many haven't started], each '', 'one' or 'many'.
const STILL = {
  '': { '': '', one: "{b} hasn't started yet.", many: "{b} haven't started yet." },
  one: { '': '{a} is still chatting with me.', one: "{a} is still chatting with me, and {b} hasn't started yet.",
    many: "{a} is still chatting with me, and {b} haven't started yet." },
  many: { '': '{a} are still chatting with me.', one: "{a} are still chatting with me, and {b} hasn't started yet.",
    many: "{a} are still chatting with me, and {b} haven't started yet." },
};
const howMany = (list) => (list.length === 0 ? '' : list.length === 1 ? 'one' : 'many');

export function stillGoing(ex) {
  const others = participants(ex).filter((m) => !m.is_me && !isFinished(ex, m));
  const begun = (m) => m.quiz_started || m.quiz_done || m.voted;
  const chatting = others.filter(begun).map((m) => m.first_name);
  const notYet = others.filter((m) => !begun(m)).map((m) => m.first_name);
  const line = STILL[howMany(chatting)][howMany(notYet)];
  return line ? t(line, { a: nameList(chatting), b: nameList(notYet) }) : '';
}

// When a giver learns the name (A3): the morning of the gift day in person, a week before
// when mailing, and Dec 3 at the latest, when Corgift wraps up.
const revealWhen = (ex) => (ex.gift_day > '2026-12-03' ? 'late' : ex.style === 'mailing' ? 'mailing' : 'in_person');
const REVEAL_WORDS = { late: 'until Dec 3', mailing: 'until a week before the gift day',
  in_person: 'until the morning of the gift day' };
export const nameRevealWords = (ex) => t(REVEAL_WORDS[revealWhen(ex)]);

// Lofi's welcome, one line per tap of Next, and his expression for each line.
export const INTRO_FACES = ['wave', 'talk', 'bow', 'talk2', 'joy', 'talk'];
const SECRET = {
  late: "After that, I'll help you find something lovely for your mystery friend. Their name stays a secret until Dec 3.",
  mailing: "After that, I'll help you find something lovely for your mystery friend. Their name stays a secret "
    + 'until a week before the gift day.',
  in_person: "After that, I'll help you find something lovely for your mystery friend. Their name stays a secret "
    + 'until the morning of the gift day.',
};

export function introLines(ex) {
  return [
    t("Welcome to the campfire! See the golden egg that just popped up on the grass? That's you."),
    t("Here's how it goes. Everyone has a cozy little chat with me, and I find their Gift Personality."),
    ex.is_organizer
      ? t("As we chat, your egg starts to crack. Once everyone's done, you start the draw and all the eggs hatch together!")
      : t("As we chat, your egg starts to crack. Once everyone's done, {name} starts the draw and all the eggs hatch together!",
        { name: ex.organizer_first_name }),
    ex.budget.mode === 'lucky'
      ? t('Then I hand out the gift tickets. You pick one and scratch it to see your gift budget.')
      : t('Then everyone gives the same: ${amount}. Simple and sweet.', { amount: ex.budget.classic_amount }),
    t(SECRET[revealWhen(ex)]),
    t('Shall we have our chat now? A few little scenarios, and a few things only you can tell me. '
      + 'About five minutes, no right answers, and you can skip anything you like.'),
  ];
}

// "Your group went Spicy: gifts from $20 up to $100". Totals only, never who drew what (T5).
export function drawLine(ex) {
  const line = groupResult(ex);
  if (!line || ex.ladder === 'classic' || !ex.tiers || !ex.tiers.length) return line;
  const amounts = ex.tiers.map((x) => x.amount);
  return t('{result}: gifts from ${low} up to ${high}', { result: line, low: Math.min(...amounts), high: Math.max(...amounts) });
}

// The same result as a heading and the sentence under it: ["Your group went Spicy",
// "Gifts from $20 up to $100."], or ["Your group went Classic", "Everyone gives $30."].
export function drawParts(ex) {
  if (!ex.ladder) return [null, ''];
  if (ex.ladder === 'classic') {
    return [t('Your group went {ladder}', { ladder: ladderLabel('classic') }),
      t('Everyone gives ${amount}.', { amount: classicAmount(ex) })];
  }
  const amounts = (ex.tiers || []).map((x) => x.amount);
  if (!amounts.length) return [groupResult(ex), ''];
  return [groupResult(ex), t('Gifts from ${low} up to ${high}.', { low: Math.min(...amounts), high: Math.max(...amounts) })];
}

// What Lofi says after the draw to someone who isn't in it.
const OBSERVER = {
  host: {
    tickets: "Everyone hatched, and the draw is done! You're organizing this one without taking part, so sit back "
      + 'by the fire while everyone picks their tickets and shops.',
    flat: "Everyone hatched, and the draw is done! You're organizing this one without taking part, so sit back "
      + 'by the fire while everyone shops for their mystery friend.',
  },
  out: {
    tickets: "Everyone hatched, and the draw is done! You're not in this draw, so sit back by the fire while "
      + 'everyone picks their tickets and shops.',
    flat: "Everyone hatched, and the draw is done! You're not in this draw, so sit back by the fire while "
      + 'everyone shops for their mystery friend.',
  },
};
export function observerLine(ex) {
  const tickets = ex.ladder != null && ex.ladder !== 'classic';
  return t(OBSERVER[ex.is_organizer ? 'host' : 'out'][tickets ? 'tickets' : 'flat']);
}

// "Your group went Spicy · 1 × $100 · 2 × $45 · 3 tickets left"
export function groupNote(ex) {
  const line = groupResult(ex);
  if (!line) return '';
  return ex.tiers && ex.tiers.length ? `${line} · ${tiersLine(ex.tiers, ex.tickets_left)}` : line;
}

// What Lofi says over your gift ticket, before and after it shows.
const TIER_CHEERS = {
  golden: "Wow, Golden Corgi! The top ticket. Someone's getting spoiled!",
  silver: 'Ooh, Silver Corgi! Big generous energy. Your friend is going to feel so spoiled.',
  bronze: "Bronze Corgi! A thoughtful pick, and there's so much lovely stuff at this price.",
  puppy: 'A Puppy ticket! Small gift, big heart. The sweetest gifts are about thought, not price.',
};

export function scratchLine(ticket, revealed) {
  if (!revealed) {
    return MOUSE ? t('Your very own gift ticket! Scratch it with your mouse to see your gift budget.')
      : t('Your very own gift ticket! Scratch it with your finger to see your gift budget.');
  }
  const cheer = TIER_CHEERS[ticket.tier];
  return cheer ? t(cheer) : t("You're giving ${amount}. Simple and sweet.", { amount: ticket.amount });
}
