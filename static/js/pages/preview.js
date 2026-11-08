// What someone sees before joining (J1): name, occasion, gift day, who joined, the budget
// rules. Join signs them in first when needed, then joins in the same tap.
import { html, useState } from '../ui.js';
import { api } from '../api.js';
import { formatDay } from '../lib/dates.js';
import { budgetLine } from '../lib/text.js';
import { Button, ErrorBox } from './shared.js';
import { SignInButton, SwitchAccount } from './signin.js';
import { Closed } from './closed.js';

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
  const sameName = user && p.member_first_names.some((n) => n.toLowerCase() === user.firstName.toLowerCase());
  return html`<section class="stack">
    <p class="eyebrow">${p.organizer_first_name} invited you to</p>
    <h1>${p.name}</h1>
    <p>${p.occasion_label} · gift day ${formatDay(p.gift_day)} · ${p.style === 'mailing' ? 'gifts by mail' : 'gifts in person'}</p>
    <div class="card">
      <p>${budgetLine(p.budget)}</p>
      <p class="muted">Lofi the corgi runs a 2-minute quiz, then finds real gifts for whoever you draw.</p>
    </div>
    <div>
      <h2>${p.member_count} of ${p.max_members} joined</h2>
      <p>${p.member_first_names.length ? p.member_first_names.join(', ') : 'Be the first!'}</p>
    </div>
    ${user
      ? html`
        ${sameName && html`<p class="hint">${user.firstName} is already in. Is that you on another Google account?</p>`}
        <${Button} onClick=${join} busy=${busy} busyText="Joining…">Join</${Button}>
        <p class="hint">Joining as ${user.email}</p>
        <${SwitchAccount} />`
      : html`<${SignInButton} label="Join with Google" title=${p.name} onSignedIn=${join} />`}
    <${ErrorBox} error=${error} />
  </section>`;
}
