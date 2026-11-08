// Sentences built from exchange data: budget rules, the invite, the draw-by date.
import { addDays, formatDay } from './dates.js';

export const LAST_DRAW_DAY = '2026-12-02';   // draws close at the end of Dec 2 PT

export function budgetLine(budget) {
  if (budget.mode === 'classic') return `Everyone gives $${budget.classic_amount}.`;
  return `The smallest budget is $${budget.floor}. You'll vote privately on how wild it can get.`;
}

export function inviteText(ex, link) {
  return `🎁 Join "${ex.name}" on Corgift (${ex.occasion_label}, gift day ${formatDay(ex.gift_day)})! ` +
    "Lofi the corgi runs a 2-minute quiz and finds gift ideas for whoever you draw.\n" +
    `Open this link in Safari or Chrome, not inside WeChat or Instagram:\n${link}`;
}

// Draw 3 days before the gift day (10 when mailing), and never after Dec 2.
export function drawByDay(ex) {
  const byGift = addDays(ex.gift_day, ex.style === 'mailing' ? -10 : -3);
  return byGift < LAST_DRAW_DAY ? byGift : LAST_DRAW_DAY;
}
