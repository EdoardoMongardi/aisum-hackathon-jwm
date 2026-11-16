// The wrap-up line, shown from Dec 1 to Dec 3 (team decision): draws close at the end of
// Dec 2 PT, and Lofi stops on Dec 3.
import { t } from './i18n.js';

export function wrapUpNotice(today) {
  return today >= '2026-12-01' && today <= '2026-12-03' ? t('Corgift wraps up Dec 3: draw by Dec 2.') : null;
}
