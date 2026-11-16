// Rules for the create form. The server checks the same ones (src/schemas.py); these give
// instant feedback. Limits come from GET /api/meta.
import { addDays, daysBetween } from './dates.js';
import { t } from './i18n.js';

export const WRAP_UP_DAY = '2026-12-03';
export const TOP_MAX = 1500;   // the highest ladder top, the same as TOP_MAX in src/schemas.py
const LADDERS = ['chill', 'spicy', 'wild'];

export function limitsFrom(meta) {
  return { floorMin: meta.floor_min, floorMax: meta.floor_max,
    classicMin: meta.classic_min, classicMax: meta.classic_max };
}

function wholeIn(value, min, max) {
  const text = String(value).trim();
  return /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max;
}

// The organizer's own ladder tops (PRD C4): whole dollars, floor < chill < spicy < wild <= TOP_MAX.
export function checkTops(floor, tops) {
  let below = Number(floor);
  for (const name of LADDERS) {
    const text = String(tops[name] ?? '').trim();
    if (!/^\d+$/.test(text) || Number(text) <= below || Number(text) > TOP_MAX) {
      return t('Each top is a whole-dollar amount above the one before it (the floor is ${floor}), up to ${max}.',
        { floor, max: TOP_MAX });
    }
    below = Number(text);
  }
  return null;
}

// Returns {field: message} for each problem; empty when the form is fine.
export function checkCreate(f, today, limits) {
  const errors = {};
  const name = f.name.trim();
  if (!name) errors.name = t('Give your exchange a name.');
  else if (name.length > 60) errors.name = t('Keep the name to 60 characters.');
  if (!f.occasion) errors.occasion = t('Pick an occasion.');
  if (f.occasion === 'custom' && f.custom.trim().length > 40) errors.custom = t('Keep it to 40 characters.');
  if (!f.gift_day) errors.gift_day = t('Pick a gift day.');
  else if (f.gift_day < addDays(today, 1)) errors.gift_day = t('Pick a gift day from tomorrow on.');
  if (f.mode === 'lucky' && !wholeIn(f.floor, limits.floorMin, limits.floorMax)) {
    errors.floor = t('Pick a whole-dollar floor from ${min} to ${max}.', { min: limits.floorMin, max: limits.floorMax });
  }
  if (f.mode === 'lucky' && f.tops && !errors.floor) {
    const problem = checkTops(f.floor, f.tops);
    if (problem) errors.tops = problem;
  }
  if (f.mode === 'classic' && !wholeIn(f.classic, limits.classicMin, limits.classicMax)) {
    errors.classic = t('Pick a whole-dollar amount from ${min} to ${max}.', { min: limits.classicMin, max: limits.classicMax });
  }
  return errors;
}

// Gentle warnings that never block creating.
export function createWarnings(f, today) {
  const out = [];
  if (!f.gift_day || f.gift_day <= today) return out;
  const days = daysBetween(today, f.gift_day);
  if (days < (f.style === 'mailing' ? 10 : 5)) out.push(t('Heads up: online orders may not arrive in time.'));
  if (f.gift_day > WRAP_UP_DAY) out.push(t('Corgift wraps up Dec 3: draw by Dec 2 so Lofi can pick gifts.'));
  return out;
}

// The body for POST /api/exchanges (CreateExchangeIn).
export function toCreateBody(f, timezone) {
  const lucky = f.mode === 'lucky';
  return {
    name: f.name.trim(),
    occasion: f.occasion,
    custom_occasion: f.occasion === 'custom' ? (f.custom.trim() || null) : null,
    gift_day: f.gift_day,
    timezone,
    style: f.style,
    budget_mode: f.mode,
    floor: lucky ? Number(f.floor) : null,
    classic_amount: lucky ? null : Number(f.classic),
    // null: the suggested tops for this floor, worked out by the server
    tops: lucky && f.tops ? Object.fromEntries(LADDERS.map((k) => [k, Number(f.tops[k])])) : null,
    organizer_participates: f.takesPart,
  };
}
