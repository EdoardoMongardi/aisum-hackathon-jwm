// Which screen a member sees on /x/{id}, and who has finished. The server's state decides;
// `local` holds only what the server doesn't track (a card just made, a ticket scratched).
export function pickStep(ex, local = {}) {
  const me = ex.me;
  if (ex.status !== 'drawn') {
    if (!me.participates) return 'waiting';
    if (ex.budget.mode === 'lucky' && (me.vote == null || local.changingVote)) return 'vote';
    if (local.cardJustMade) return 'card';
    if (!me.quiz_done) return 'quiz';
    return 'waiting';
  }
  if (!me.in_draw) return 'observer';
  const tickets = ex.ladder != null && ex.ladder !== 'classic';
  if (tickets && !me.ticket) return 'pile';
  if (tickets && !local.scratched) return 'scratch';
  return 'recipient';
}

// The draw waits for everyone: quiz done and, in Lucky Draw, a vote (ticking none counts).
export function isFinished(ex, m) {
  return Boolean(m.quiz_done && (ex.budget.mode !== 'lucky' || m.voted));
}

export function missingText(ex, m) {
  const parts = [];
  if (ex.budget.mode === 'lucky' && !m.voted) parts.push('vote');
  if (!m.quiz_done) parts.push('quiz');
  return parts.length ? `needs ${parts.join(' and ')}` : 'ready';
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
