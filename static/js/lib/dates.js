// Dates travel as 'YYYY-MM-DD' strings. Never build a local Date from one:
// new Date('2026-11-11') is midnight UTC, which is still Nov 10 in California.
const DAY_MS = 86400000;

function utcMs(day) {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function toDay(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

export function todayISO(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function addDays(day, n) {
  return toDay(utcMs(day) + n * DAY_MS);
}

export function daysBetween(from, to) {
  return Math.round((utcMs(to) - utcMs(from)) / DAY_MS);
}

export function formatDay(day) {
  return new Date(utcMs(day)).toLocaleDateString('en-US',
    { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
}

// A moment from the server (UTC, with a zone), shown in the phone's own time zone.
export function formatMoment(isoDateTime) {
  return new Date(isoDateTime).toLocaleString('en-US',
    { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function untilText(day, today) {
  const n = daysBetween(today, day);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  return n > 1 ? `in ${n} days` : `${-n} days ago`;
}

// AISUM's keys stop on Dec 3 at 1:00 PM PT (21:00 UTC), A's KEYS_END: Lofi retires then.
export const KEYS_END = '2026-12-03T21:00:00Z';

export function pastKeysEnd(now = new Date()) {
  return now.getTime() >= Date.parse(KEYS_END);
}
