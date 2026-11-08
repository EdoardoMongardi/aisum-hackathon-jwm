// The name and address printed on saved pictures (K3).
export const SITE_NAME = 'Corgift';

// Some apps don't allow links, so pictures print an address people can type.
// DEFAULT (team can override): the live address. Set this to a short forwarding
// domain (e.g. 'corgift.app') once the team has one; sign-in stays on the live address.
export const SHARE_HOST = '';

export function siteHost() {
  return SHARE_HOST || location.host;
}

export function cardShareUrl(card) {
  return `${location.origin}/c/${card.card_id}`;
}
