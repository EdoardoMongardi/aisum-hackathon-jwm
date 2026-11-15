// The name and address printed on saved pictures (K3).
import { withLang } from '../lib/i18n.js';

export const SITE_NAME = 'Corgift';

// Some apps don't allow links, so pictures print an address people can type.
// DEFAULT (team can override): the live address. Set this to a short forwarding
// domain (e.g. 'corgift.app') once the team has one; sign-in stays on the live address.
export const SHARE_HOST = '';

export function siteHost() {
  return SHARE_HOST || location.host;
}

// Shared from Chinese, the link carries ?lang=zh, so the friends who open it start in Chinese.
export function cardShareUrl(card) {
  return withLang(`${location.origin}/c/${card.card_id}`);
}
