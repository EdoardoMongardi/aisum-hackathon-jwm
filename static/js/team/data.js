// The team page's sums: the scoring window's days, counts per day, chart ticks and how fast
// the LLM budget goes. Plain functions, so tests run them in node.
import { addDays, todayISO } from '../lib/dates.js';

const HOUR_MS = 3600000;
const DAY_MS = 24 * HOUR_MS;
const MIN_BURN_SPAN_MS = 3 * HOUR_MS;   // fewer hours of spend notes than this say too little

export const STEPS = {
  signed_in: 'Signed in during the window',
  joined: 'Joined a campfire',
  quiz_done: 'Finished the chat with Lofi',
  in_draw: 'In a drawn campfire',
  has_amount: 'Reached the gift ideas',
  asked_lofi: 'Asked Lofi about their friend',
  saved_gift: 'Saved a gift idea',
  revealed: 'Opened their gift-day reveal',
};

export const count = (n) => Number(n || 0).toLocaleString('en-US');
export const money = (x) => `$${Number(x || 0).toFixed(2)}`;
export const percent = (part, whole) => (whole ? Math.round((100 * part) / whole) : 0);

// "Nov 9" for a 'YYYY-MM-DD' day, without shifting it a day in any time zone.
export function monthDay(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US',
    { timeZone: 'UTC', month: 'short', day: 'numeric' });
}

// Every local day from the window's first to its last.
export function windowDays(startIso, endIso) {
  const last = todayISO(new Date(endIso));
  const days = [];
  for (let day = todayISO(new Date(startIso)); day <= last; day = addDays(day, 1)) days.push(day);
  return days;
}

// For each window day up to `today`: how many of `times` fell on it, and the running total.
export function perDay(times, days, today) {
  const added = new Map(days.map((day) => [day, 0]));
  let total = 0;
  for (const time of times) {
    const day = todayISO(new Date(time));
    if (added.has(day)) added.set(day, added.get(day) + 1);
    else if (day < days[0]) total += 1;    // before the window: part of the starting total
  }
  return days.filter((day) => day <= today).map((day) => {
    total += added.get(day);
    return { day, added: added.get(day), total };
  });
}

// Round ticks from 0 that reach at least `max`: 0 1 2 3, 0 5 10 15, 0 20 40 ...
export function ticks(max, wanted = 4) {
  if (!(max > 0)) return [0, 1];
  const rough = max / wanted;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((k) => k * power).find((s) => s >= rough);
  const out = [];
  for (let v = 0; v < max + step - 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

// Dollars a day from the hourly spend notes [["2026-11-09T01", 0.29], ...]: over the last
// 24 hours when the notes reach that far back, else since the first note. Null if the
// notes cover under 3 hours.
export function burnPerDay(log) {
  const points = log.map(([hour, spent]) => [Date.parse(`${hour}:00:00Z`), spent])
    .filter(([time]) => !Number.isNaN(time));
  if (points.length < 2) return null;
  const end = points[points.length - 1];
  let start = points.find(([time]) => time >= end[0] - DAY_MS);
  if (end[0] - start[0] < MIN_BURN_SPAN_MS) [start] = points;
  const span = end[0] - start[0];
  if (span < MIN_BURN_SPAN_MS) return null;
  return Math.max(0, (end[1] - start[1]) / (span / DAY_MS));
}

// When `remaining` dollars run out at `perDayCost`, or null if they never do at that rate.
export function runsOutAt(remaining, perDayCost, now = new Date()) {
  if (!(perDayCost > 0) || remaining == null) return null;
  return new Date(now.getTime() + (remaining / perDayCost) * DAY_MS);
}

// Whole days until `endIso`, never below 0.
export function daysLeft(endIso, now = new Date()) {
  return Math.max(0, Math.ceil((Date.parse(endIso) - now.getTime()) / DAY_MS));
}
