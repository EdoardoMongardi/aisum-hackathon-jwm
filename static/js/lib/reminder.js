// The organizer's reminder message for the group chat (S2). No names: nobody gets called out.
// Shared from Chinese, the link carries ?lang=zh.
import { t, withLang } from './i18n.js';

export function reminderText(ex, link, waitingCount) {
  const vars = { name: ex.name, n: waitingCount, link: withLang(link) };
  if (waitingCount === 0) return t('🐾 Everyone\'s in for "{name}"! Names get drawn soon.\n{link}', vars);
  return waitingCount === 1
    ? t('🐾 Corgift reminder for "{name}": 1 of us still needs to finish joining (about 2 minutes) '
      + 'before we can draw names. Open in Safari or Chrome:\n{link}', vars)
    : t('🐾 Corgift reminder for "{name}": {n} of us still need to finish joining (about 2 minutes) '
      + 'before we can draw names. Open in Safari or Chrome:\n{link}', vars);
}
