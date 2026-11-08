// What someone sees before joining (J1): the campfire with one egg per member, the name,
// gift day, budget and who's here, and Lofi's invitation. Join signs them in first when
// needed, then joins in the same tap.
import { html, useState } from '../ui.js';
import { api } from '../api.js';
import { formatDay } from '../lib/dates.js';
import { nameList, previewSeats } from '../lib/campfire.js';
import { Button, ErrorBox } from './shared.js';
import { SignInButton, SwitchAccount } from './signin.js';
import { Closed } from './closed.js';
import { Dialog, ScenePage, budgetWords } from './campfire.js';

const CLOSED_BY_CODE = { REMOVED: 'removed', EXCHANGE_DRAWN: 'drawn', EXCHANGE_FULL: 'full', NOT_FOUND: 'not_found' };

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
      ${!user && html`<p>Already in this exchange? Sign in to see your part.</p><${SignInButton} title=${p.name} />`}
    </${Closed}>`;
  }
  const names = p.member_first_names;
  const sameName = user && names.some((n) => n.toLowerCase() === user.firstName.toLowerCase());
  const hud = html`<header class="hud hud--stack">
    <div class="hud__row">
      <span class="hud__brand">CORGIFT</span>
      <span class="hud__chip">${p.member_count} of ${p.max_members} seats taken</span>
    </div>
    <h1 class="hud__title">${p.name}</h1>
    <p class="hud__sub">${p.occasion_label} · ${formatDay(p.gift_day)} · ${budgetWords(p.budget)} · ${p.style === 'mailing' ? 'gifts by mail' : 'gifts in person'}</p>
    <p class="hud__sub">${names.length ? `${nameList(names)} ${names.length === 1 ? 'is' : 'are'} here` : 'Be the first by the fire!'}</p>
  </header>`;

  return html`<${ScenePage} hud=${hud} seats=${previewSeats(p.member_count)} expression="wave">
    <${Dialog}>
      <p class="dialog__text">Hi, I'm Lofi! ${p.organizer_first_name} is gathering friends around the campfire for a gift swap. Want to join us?</p>
      ${p.budget.mode === 'lucky' && html`<p class="dialog__small">Everyone draws a gift ticket from $${p.budget.floor} to $${p.budget.ladders.chill}, or more if everyone's up for it. You'll pick privately how high it can go.</p>`}
      ${user
        ? html`
          ${sameName && html`<p class="dialog__small">${user.firstName} is already here. Is that you on another Google account?</p>`}
          <${Button} onClick=${join} busy=${busy} busyText="Joining…">Join the circle</${Button}>
          <p class="dialog__small">Joining as ${user.email}</p>
          <${SwitchAccount} />`
        : html`<${SignInButton} label="Join with Google" title=${p.name} onSignedIn=${join} />`}
      <${ErrorBox} error=${error} />
    </${Dialog}>
  </${ScenePage}>`;
}
