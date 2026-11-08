// Rules for the create form. The server checks the same ones (src/schemas.py); these give
// instant feedback. Limits come from GET /api/meta.
import { addDays, daysBetween } from './dates.js';

export const WRAP_UP_DAY = '2026-12-03';

export function limitsFrom(meta) {
  return { floorMin: meta.floor_min, floorMax: meta.floor_max,
    classicMin: meta.classic_min, classicMax: meta.classic_max };
}

function wholeIn(value, min, max) {
  const text = String(value).trim();
  return /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max;
}

// Returns {field: message} for each problem; empty when the form is fine.
export function checkCreate(f, today, limits) {
  const errors = {};
  const name = f.name.trim();
  if (!name) errors.name = 'Give your exchange a name.';
  else if (name.length > 60) errors.name = 'Keep the name to 60 characters.';
  if (!f.occasion) errors.occasion = 'Pick an occasion.';
  if (f.occasion === 'custom' && f.custom.trim().length > 40) errors.custom = 'Keep it to 40 characters.';
  if (!f.gift_day) errors.gift_day = 'Pick a gift day.';
  else if (f.gift_day < addDays(today, 1)) errors.gift_day = 'Pick a gift day from tomorrow on.';
  if (f.mode === 'lucky' && !wholeIn(f.floor, limits.floorMin, limits.floorMax)) {
    errors.floor = `Pick a whole-dollar floor from $${limits.floorMin} to $${limits.floorMax}.`;
  }
  if (f.mode === 'classic' && !wholeIn(f.classic, limits.classicMin, limits.classicMax)) {
    errors.classic = `Pick a whole-dollar amount from $${limits.classicMin} to $${limits.classicMax}.`;
  }
  return errors;
}

// Gentle warnings that never block creating.
export function createWarnings(f, today) {
  const out = [];
  if (!f.gift_day || f.gift_day <= today) return out;
  const days = daysBetween(today, f.gift_day);
  if (days < (f.style === 'mailing' ? 10 : 5)) out.push('Heads up: online orders may not arrive in time.');
  if (f.gift_day > WRAP_UP_DAY) out.push('Corgift wraps up Dec 3: draw by Dec 2 so Lofi can pick gifts.');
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
    organizer_participates: f.takesPart,
  };
}
