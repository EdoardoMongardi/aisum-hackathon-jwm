// Occasions: which ones to offer, the next one, and their labels as people read them.
import { isZh, occasionName, t } from './i18n.js';

// The presets in Chinese, a custom one as the host typed it ("Gift exchange" when left blank).
export const occasionText = (label) => (label === 'Gift exchange' ? t('Gift exchange') : occasionName(label));

// The short form for one line: "Friendsgiving", 感恩节.
export function occasionShort(label) {
  const text = occasionText(label);
  return isZh() ? text.split('（')[0] : text.split(' / ')[0];
}

// A preset whose date is today can't be a gift day (it must be tomorrow or later), so it's
// hidden. Custom has no date and is always offered.
export function pickableOccasions(occasions, today) {
  return occasions.filter((o) => o.key === 'custom' || (o.suggested_gift_day && o.suggested_gift_day > today));
}

export function nextOccasion(occasions, today) {
  const upcoming = pickableOccasions(occasions, today)
    .filter((o) => o.key !== 'custom')
    .sort((a, b) => (a.suggested_gift_day < b.suggested_gift_day ? -1 : 1));
  return upcoming[0] || null;
}
