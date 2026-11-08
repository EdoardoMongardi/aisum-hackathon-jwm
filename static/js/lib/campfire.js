// The campfire scene's data: which grass seat shows which egg or figure, and what Lofi says.
// No Preact here, so node can test it. Two rules keep the surprise:
// - Before the draw, other people are eggs only, and an egg shows just what everyone already
//   sees in the member list: started the chat, answered the budget question, finished.
// - After the draw, faces come from `circle`, a sorted list tied to no one, and take seats in
//   a different order than the eggs did, so no face sits where a known egg sat.
import { MOUSE } from './pointer.js';
import { isFinished, participants } from './steps.js';
import { groupResult, tiersLine } from './ladders.js';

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
    seats[mySeat] = { kind: 'face', img: mine.image_url, name: mine.persona_name, mine: true };
  }
  const free = FIGURE_SEATS.filter((s) => s !== mySeat);
  faces.slice(0, free.length).forEach((f, i) => {
    seats[free[i]] = { kind: 'face', img: f.image_url, name: f.persona_name, mine: false };
  });
  return seats;
}

// "Sam", "Sam and Ben", "Sam, Ben and Ana"
export function nameList(names) {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

// Who the group is still waiting for, gently, from the member list's own flags.
export function stillGoing(ex) {
  const others = participants(ex).filter((m) => !m.is_me && !isFinished(ex, m));
  const begun = (m) => m.quiz_started || m.quiz_done || m.voted;
  const chatting = others.filter(begun).map((m) => m.first_name);
  const notYet = others.filter((m) => !begun(m)).map((m) => m.first_name);
  const parts = [];
  if (chatting.length) parts.push(`${nameList(chatting)} ${chatting.length === 1 ? 'is' : 'are'} still chatting with me`);
  if (notYet.length) parts.push(`${nameList(notYet)} ${notYet.length === 1 ? "hasn't" : "haven't"} started yet`);
  return parts.length ? `${parts.join(', and ')}.` : '';
}

// When a giver learns the name (A3): the morning of the gift day in person, a week before
// when mailing, and Dec 3 at the latest, when Corgift wraps up.
export function nameRevealWords(ex) {
  if (ex.gift_day > '2026-12-03') return 'until Dec 3';
  return ex.style === 'mailing' ? 'until a week before the gift day' : 'until the morning of the gift day';
}

// Lofi's welcome, one line per tap of Next, and his expression for each line.
export const INTRO_FACES = ['wave', 'talk', 'bow', 'talk2', 'joy', 'talk'];

export function introLines(ex) {
  const host = ex.is_organizer ? 'you start' : `${ex.organizer_first_name} starts`;
  return [
    "Welcome to the campfire! See the golden egg that just popped up on the grass? That's you.",
    "Here's how it goes. Everyone has a cozy little chat with me, and I find their Gift Personality.",
    `As we chat, your egg starts to crack. Once everyone's done, ${host} the draw and all the eggs hatch together!`,
    ex.budget.mode === 'lucky'
      ? 'Then I hand out the gift tickets. You pick one and scratch it to see your gift budget.'
      : `Then everyone gives the same: $${ex.budget.classic_amount}. Simple and sweet.`,
    `After that, I'll help you find something lovely for your mystery friend. Their name stays a secret ${nameRevealWords(ex)}.`,
    "Shall we have our chat now? A few little scenarios, and a few things only you can tell me. "
      + "About five minutes, no right answers, and you can skip anything you like.",
  ];
}

// "Your group went Spicy: gifts from $20 up to $100". Totals only, never who drew what (T5).
export function drawLine(ex) {
  const line = groupResult(ex);
  if (!line || ex.ladder === 'classic' || !ex.tiers || !ex.tiers.length) return line;
  const amounts = ex.tiers.map((t) => t.amount);
  return `${line}: gifts from $${Math.min(...amounts)} up to $${Math.max(...amounts)}`;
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
  if (!revealed) return `Your very own gift ticket! Scratch it with your ${MOUSE ? 'mouse' : 'finger'} to see your gift budget.`;
  return TIER_CHEERS[ticket.tier] || `You're giving $${ticket.amount}. Simple and sweet.`;
}
