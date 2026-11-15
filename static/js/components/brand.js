// The links that shares send and that the share pictures carry as QR codes (K3).
import { withLang } from '../lib/i18n.js';

// DEFAULT (team can override): empty. Once the team has a short address people can type (for
// example 'corgift.app'), set it here and every share picture prints it under its QR code.
export const SHARE_HOST = '';

// Shared from Chinese, a link carries ?lang=zh, so the friends who open it start in Chinese.
export function cardShareUrl(card) {
  return withLang(`${location.origin}/c/${card.card_id}`);
}

export function inviteShareUrl(exchangeId) {
  return withLang(`${location.origin}/x/${exchangeId}`);
}

// The reveal picture's QR code opens the home page: nothing about the person who shared it.
export function homeShareUrl() {
  return withLang(`${location.origin}/`);
}
