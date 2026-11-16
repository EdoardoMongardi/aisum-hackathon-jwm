import { tierName } from '../lib/i18n.js';

// English names and lines; tierName/tierLine (lib/i18n.js) give the Chinese.
export const TIERS = {
  golden: { emoji: '🏆', name: 'Golden Corgi', line: "Someone's getting spoiled" },
  silver: { emoji: '🥈', name: 'Silver Corgi', line: 'Big generous energy' },
  bronze: { emoji: '🥉', name: 'Bronze Corgi', line: 'A thoughtful pick' },
  puppy: { emoji: '🐾', name: 'Puppy', line: 'Small gift, big heart' },
};

export function tierLabel(tier) {
  const t = TIERS[tier];
  return t ? `${t.emoji} ${tierName(tier, t.name)}` : '';
}

// The tier's name without its emoji, in the page's language ("Silver Corgi", 银柯基).
export function tierText(tier) {
  const x = TIERS[tier];
  return x ? tierName(tier, x.name) : '';
}

export function money(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '';
  const v = Number(n);
  return `$${Number.isInteger(v) ? v : v.toFixed(2)}`;
}
