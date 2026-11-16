// Which screen a member sees on /x/{id}, and who has finished. The server's state decides;
// `local` holds only what the server doesn't track on this phone: chatting with Lofi right
// now, a card just made, changing the budget pick, the hatching seen, a ticket tearing off, a
// ticket scratched.
import { t } from './i18n.js';

export function pickStep(ex, local = {}) {
  const me = ex.me;
  // Get my card (a "just me" campfire): straight into the chat, then your card and the way on.
  if (ex.solo) return (me.quiz_done || local.cardJustMade) ? 'solo' : 'quiz';
  if (ex.status !== 'drawn') {
    if (!me.participates) return 'waiting';
    if (local.changingVote) return 'vote';
    if (local.cardJustMade) return 'card';
    // Lofi's welcome by the fire, then the chat. The budget question is inside the chat,
    // right before the gift-day question.
    if (!me.quiz_done) return local.chatting ? 'quiz' : 'intro';
    // Finished the chat without answering the budget question (an older visit).
    if (ex.budget.mode === 'lucky' && me.vote == null) return 'vote';
    return 'waiting';
  }
  if (!me.in_draw) return 'observer';
  // Everyone's eggs hatch together, once per phone; later the back arrow returns here.
  if (!local.revealSeen || local.atFire) return 'reveal';
  const tickets = ex.ladder != null && ex.ladder !== 'classic';
  // While your ticket's stub tears off, stay on the pile even once the server has your ticket.
  if (tickets && (!me.ticket || local.tearing)) return 'pile';
  if (tickets && !local.scratched) return 'scratch';
  return 'recipient';
}

// The draw waits for everyone: quiz done and, in Lucky Draw, a budget pick (an old vote with no ticks counts).
export function isFinished(ex, m) {
  return Boolean(m.quiz_done && (ex.budget.mode !== 'lucky' || m.voted));
}

const MISSING = { 'vote quiz': 'needs vote and quiz', vote: 'needs vote', quiz: 'needs quiz', '': 'ready' };

export function missingText(ex, m) {
  const parts = [];
  if (ex.budget.mode === 'lucky' && !m.voted) parts.push('vote');
  if (!m.quiz_done) parts.push('quiz');
  return t(MISSING[parts.join(' ')]);
}

// Members taking part in the draw. An organizer who opted out is left out.
export function participants(ex) {
  return ex.members.filter((m) => !(m.is_me && !ex.me.participates));
}

// First names that appear twice: maybe one person on two Google accounts.
export function duplicateNames(members) {
  const seen = new Set();
  const dupes = new Set();
  for (const m of members) {
    const key = m.first_name.trim().toLowerCase();
    if (seen.has(key)) dupes.add(m.first_name);
    seen.add(key);
  }
  return [...dupes];
}
