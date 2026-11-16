// Dates travel as 'YYYY-MM-DD' strings. Never build a local Date from one:
// new Date('2026-11-11') is midnight UTC, which is still Nov 10 in California.
import { getLang } from './i18n.js';
const DAY_MS = 86400000;

function utcMs(day) {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function toDay(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

// This browser's time zone, for a new campfire or Get my card. Los Angeles when it can't tell.
export function timeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles';
  } catch {
    return 'America/Los_Angeles';
  }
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

const WEEK_ZH = '日一二三四五六';

// "Thu, Nov 26", or "11月26日 周四" in Chinese.
export function formatDay(day) {
  const d = new Date(utcMs(day));
  if (getLang() === 'zh') return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日 周${WEEK_ZH[d.getUTCDay()]}`;
  return d.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
}

// A moment from the server (UTC, with a zone), shown in the phone's own time zone.
export function formatMoment(isoDateTime) {
  const d = new Date(isoDateTime);
  if (getLang() === 'zh') {
    const h = d.getHours();
    const time = `${h < 12 ? '上午' : '下午'}${h % 12 || 12}${d.getMinutes() ? `:${String(d.getMinutes()).padStart(2, '0')}` : '点'}`;
    return `${d.getMonth() + 1}月${d.getDate()}日 周${WEEK_ZH[d.getDay()]} ${time}`;
  }
  return d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function untilText(day, today) {
  const n = daysBetween(today, day);
  if (getLang() === 'zh') return n === 0 ? '今天' : n === 1 ? '明天' : n > 1 ? `还有${n}天` : `${-n}天前`;
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  return n > 1 ? `in ${n} days` : `${-n} days ago`;
}

// AISUM's keys stop on Dec 3 at 1:00 PM PT (21:00 UTC), A's KEYS_END: Lofi retires then.
export const KEYS_END = '2026-12-03T21:00:00Z';

export function pastKeysEnd(now = new Date()) {
  return now.getTime() >= Date.parse(KEYS_END);
}
