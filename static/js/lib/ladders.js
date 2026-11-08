// Ladder numbers and the group's draw result, worded for people.
// roundAmount/ladderTops must match src/domain/draw.py: tests/test_frontend.py checks every floor.
export const LADDER_LABELS = { chill: 'Chill', spicy: 'Spicy', wild: 'Wild', classic: 'Classic' };

export function roundAmount(x) {
  const step = x < 50 ? 5 : x < 200 ? 10 : 50;
  return Math.max(step, Math.floor(x / step + 0.5) * step);
}

export function ladderTops(floor, multipliers) {
  const tops = {};
  for (const name of ['chill', 'spicy', 'wild']) tops[name] = roundAmount(floor * multipliers[name]);
  return tops;
}

// "1 × $100 · 2 × $45 · 4 × $20 · 3 tickets left": totals only, never who drew what (T5).
export function tiersLine(tiers, ticketsLeft) {
  const mix = tiers.map((t) => `${t.count} × $${t.amount}`).join(' · ');
  if (ticketsLeft == null) return mix;
  return `${mix} · ${ticketsLeft} ${ticketsLeft === 1 ? 'ticket' : 'tickets'} left`;
}

export function groupResult(ex) {
  if (!ex.ladder) return null;
  if (ex.ladder === 'classic') {
    const amount = ex.draw_amount ?? ex.budget.classic_amount ?? ex.budget.floor;
    return `Your group went Classic: everyone gives $${amount}`;
  }
  return `Your group went ${LADDER_LABELS[ex.ladder]}`;
}
