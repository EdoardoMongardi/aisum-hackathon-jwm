// What someone sees before joining (J1): the campfire with one plain egg per member, Lofi's
// hello, and the invitation on paper with a wax seal: the name, gift day, budget and who's
// here. Join signs them in first when needed, then joins in the same tap.
import { html, useState } from '../ui.js';
import { api } from '../api.js';
import { formatDay } from '../lib/dates.js';
import { listOf, nameList, previewSeats } from '../lib/campfire.js';
import { t } from '../lib/i18n.js';
import { Button, ErrorBox, Wordmark } from './shared.js';
import { SignInButton, SwitchAccount } from './signin.js';
import { Closed } from './closed.js';
import { ReadyPill, ScenePage, Voice, budgetShort } from './campfire.js';
import { LangSwitch } from './langswitch.js';

const CLOSED_BY_CODE = { REMOVED: 'removed', EXCHANGE_DRAWN: 'drawn', EXCHANGE_FULL: 'full', NOT_FOUND: 'not_found' };

function Seal() {
  const paw = html`<ellipse cx="16" cy="21" rx="7.5" ry="6.5"></ellipse><ellipse cx="7.5" cy="13.5" rx="3" ry="3.8"></ellipse>
    <ellipse cx="13" cy="8.5" rx="3" ry="3.8"></ellipse><ellipse cx="19" cy="8.5" rx="3" ry="3.8"></ellipse><ellipse cx="24.5" cy="13.5" rx="3" ry="3.8"></ellipse>`;
  return html`<svg class="seal" viewBox="0 0 50 50" aria-hidden="true">
    <defs><radialGradient id="joinWax" cx="38%" cy="32%" r="72%"><stop offset="0" stop-color="#F27D7F"></stop>
      <stop offset=".58" stop-color="#D2444C"></stop><stop offset="1" stop-color="#A42C36"></stop></radialGradient></defs>
    <path d="M25 2.5c3.2 0 4.6 2.6 7.6 3.4 3 .8 5.8-.7 8 1.6 2.2 2.3.9 5.1 1.7 8.1.8 3 3.7 4.4 3.7 7.6s-2.6 4.6-3.4 7.6c-.8 3 .7 5.8-1.6 8-2.3 2.2-5.1.9-8.1 1.7-3 .8-4.4 3.7-7.6 3.7s-4.6-2.6-7.6-3.4c-3-.8-5.8.7-8-1.6-2.2-2.3-.9-5.1-1.7-8.1-.8-3-3.7-4.4-3.7-7.6s2.6-4.6 3.4-7.6c.8-3-.7-5.8 1.6-8 2.3-2.2 5.1-.9 8.1-1.7 3-.8 4.4-3.7 7.6-3.7z" fill="url(#joinWax)"></path>
    <circle cx="25" cy="25" r="14.5" fill="none" stroke="rgba(110,18,28,.38)" stroke-width="1.2"></circle>
    <g transform="translate(13 12.6) scale(.75)"><g fill="rgba(255,210,210,.35)" transform="translate(.5 .7)">${paw}</g>
      <g fill="rgba(110,18,28,.5)">${paw}</g></g>
  </svg>`;
}

// "Mia, Sam, Ben and 3 more are already here"
function hereLine(names) {
  if (!names.length) return t('Be the first by the fire!');
  if (names.length > 4) {
    return t('{names} and {n} more are already here', { names: listOf(names.slice(0, 3)), n: names.length - 3, total: names.length });
  }
  return names.length === 1 ? t('{name} is already here', { name: names[0] }) : t('{names} are already here', { names: nameList(names) });
}

export function PreviewView({ preview, user, onJoined, onClosed }) {
  const p = preview;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function join() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      onJoined(await api.post(`/api/exchanges/${p.exchange_id}/join`));
    } catch (e) {
      if (CLOSED_BY_CODE[e.code]) onClosed(CLOSED_BY_CODE[e.code]);
      else setError(e);
    } finally {
      setBusy(false);
    }
  }

  if (p.status !== 'open') {
    return html`<${Closed} why=${p.status} name=${p.name}>
      ${!user && html`<p>${t('Already in this exchange? Sign in to see your part.')}</p><${SignInButton} title=${p.name} />`}
    </${Closed}>`;
  }
  const names = p.member_first_names;
  const sameName = user && names.some((n) => n.toLowerCase() === user.firstName.toLowerCase());
  const pill = html`<${ReadyPill} part=${p.member_count} of=${p.max_members}>${t('{n} of {max} seats taken', { n: p.member_count, max: p.max_members })}</${ReadyPill}>`;
  const top = html`<header class="topbar"><span class="wordmark"><${Wordmark} /></span>${pill}<${LangSwitch} /></header>`;
  const initials = names.slice(0, 3).map((n) => n.slice(0, 1).toUpperCase());

  return html`<${ScenePage} ex=${p} top=${top} pill=${pill} scene=${{ seats: previewSeats(p.member_count), expression: 'wave' }}>
    <${Voice}>
      <p class="voice__line">${t("Hi, I'm Lofi! {name} is gathering friends around the campfire for a gift swap. Want to join us?",
        { name: p.organizer_first_name })}</p>
    </${Voice}>
    <article class="invitation" aria-label=${t('Invitation')}>
      <p class="invitation__from">${t('{name} invites you to', { name: p.organizer_first_name })}</p>
      <h2 class="invitation__title">${p.name}</h2>
      <${Seal} />
      <div class="invitation__facts">
        <div class="invitation__fact"><span>${t('Gift day')}</span><b>${formatDay(p.gift_day)}</b></div>
        <div class="invitation__fact"><span>${t('Budgets')}</span><b>${budgetShort(p.budget)}</b></div>
        <div class="invitation__fact"><span>${t('Gifts')}</span><b>${p.style === 'mailing' ? t('By mail') : t('In person')}</b></div>
      </div>
      <div class="invitation__people">
        ${names.length > 0 && html`<span class="avatars" aria-hidden="true">${initials.map((c, i) => html`<span key=${i}>${c}</span>`)}
          ${names.length > 3 && html`<span class="more">+${names.length - 3}</span>`}</span>`}
        <span>${hereLine(names)}</span>
      </div>
    </article>
    <div class="join-box">
      ${p.budget.mode === 'lucky' && html`<p class="hint">${t("Everyone draws a gift ticket from ${low} to ${high}, or more if everyone's up for it.",
        { low: p.budget.floor, high: p.budget.ladders.chill })}</p>`}
      ${user
        ? html`
          ${sameName && html`<p class="hint">${t('{name} is already here. Is that you on another Google account?', { name: user.firstName })}</p>`}
          <${Button} onClick=${join} busy=${busy} busyText=${t('Joining…')}>${t('Join the circle')}</${Button}>
          <p class="hint">${t('Joining as {email}', { email: user.email })}</p>
          <${SwitchAccount} />`
        : html`<${SignInButton} label="Join with Google" title=${p.name} onSignedIn=${join} />`}
      <${ErrorBox} error=${error} />
    </div>
  </${ScenePage}>`;
}
