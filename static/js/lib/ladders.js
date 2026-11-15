// Ladder numbers and the group's draw result, worded for people.
// roundAmount/ladderTops must match src/domain/draw.py: tests/test_frontend.py checks every floor.
import { ladderName, t, tn } from './i18n.js';

export const LADDER_LABELS = { chill: 'Chill', spicy: 'Spicy', wild: 'Wild', classic: 'Classic' };

// A ladder's name as people read it (佛系, 微辣, 爆辣, 经典模式 in Chinese).
export const ladderLabel = (key) => ladderName(key, LADDER_LABELS[key] || key || '');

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
  const mix = tiers.map((x) => `${x.count} × $${x.amount}`).join(' · ');
  if (ticketsLeft == null) return mix;
  return `${mix} · ${tn(ticketsLeft, '{n} ticket left', '{n} tickets left')}`;
}

// What everyone gives in Classic.
export const classicAmount = (ex) => ex.draw_amount ?? ex.budget.classic_amount ?? ex.budget.floor;

export function groupResult(ex) {
  if (!ex.ladder) return null;
  if (ex.ladder === 'classic') return t('Your group went Classic: everyone gives ${amount}', { amount: classicAmount(ex) });
  return t('Your group went {ladder}', { ladder: ladderLabel(ex.ladder) });
}

// The budget pick (J2): Chill, Spicy or Wild, meaning "up to" that ladder. The server stores
// ticks, so a pick saves every ladder up to it. A saved vote with no ticks reads as Chill.
const PICK_ORDER = ['chill', 'spicy', 'wild'];

export function pickToVote(pick) {
  const upTo = PICK_ORDER.indexOf(pick);
  return { chill: upTo >= 0, spicy: upTo >= 1, wild: upTo >= 2 };
}

export function voteToPick(vote) {
  if (!vote) return null;
  return vote.wild ? 'wild' : vote.spicy ? 'spicy' : 'chill';
}
