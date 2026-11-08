// The Dec 1-3 wrap-up banner on every page.
import { html } from '../ui.js';
import { todayISO } from '../lib/dates.js';
import { wrapUpNotice } from '../lib/wrapup.js';

export function WrapUpBanner() {
  const text = wrapUpNotice(todayISO());
  if (!text) return null;
  return html`<p class="wrapup" role="status">${text}</p>`;
}
