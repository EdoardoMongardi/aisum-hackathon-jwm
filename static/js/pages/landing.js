// "/": what Corgift is, the next occasion, Start, and your exchanges.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { navigate } from '../router.js';
import { formatDay, todayISO, untilText } from '../lib/dates.js';
import { nextOccasion } from '../lib/occasions.js';
import { useAuth, useMeta } from './hooks.js';
import { ErrorBox, Link, Loading } from './shared.js';
import { SignInButton } from './signin.js';

function NextOccasion({ meta }) {
  const today = todayISO();
  const next = nextOccasion(meta.occasions, today);
  if (!next) return null;
  return html`<div class="card highlight">
    <p class="eyebrow">Next up</p>
    <h2>${next.label}</h2>
    <p>${formatDay(next.suggested_gift_day)} · ${untilText(next.suggested_gift_day, today)}</p>
    <p class="muted">Set it up now so everyone has time to shop.</p>
  </div>`;
}

function MyExchanges() {
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const load = () => {
    setError(null);
    api.get('/api/me/exchanges').then(setList, setError);
  };
  useEffect(load, []);
  if (error) return html`<${ErrorBox} error=${error} onRetry=${load} />`;
  if (!list) return html`<${Loading} text="Fetching your exchanges…" />`;
  if (!list.length) {
    return html`<p class="muted">No exchanges yet. Start one, or open an invite link from your group chat.</p>`;
  }
  return html`<ul class="list">
    ${list.map((x) => html`<li key=${x.exchange_id}>
      <${Link} href=${`/x/${x.exchange_id}`} class="row-link">
        <strong>${x.name}</strong>
        <span class="muted">${x.occasion_label} · ${formatDay(x.gift_day)}</span>
        <span class="status">${x.status === 'drawn' ? 'Names drawn' : 'Open'}${x.role === 'organizer' ? ' · you organize' : ''}</span>
      </${Link}>
    </li>`)}
  </ul>`;
}

export function LandingPage() {
  const auth = useAuth();
  const { meta } = useMeta();
  const start = () => navigate('/new');
  return html`<div class="stack">
    <section class="hero">
      <img class="hero-img" src="/static/img/personas/golden_retriever.webp" width="240" height="320"
        alt="Lofi the corgi as a Golden Retriever Energy card" />
      <h1>Gift exchanges, run by Lofi the corgi</h1>
      <p>Drop one link in the group chat. Everyone takes a 2-minute quiz, picks a lucky ticket
        that sets what they spend, and Lofi finds real gifts for a mystery friend.</p>
    </section>
    ${meta && html`<${NextOccasion} meta=${meta} />`}
    ${auth.user
      ? html`<button class="btn btn-primary" onClick=${start}>Start a gift exchange</button>`
      : html`<${SignInButton} label="Start a gift exchange" onSignedIn=${start} />`}
    <ol class="steps">
      <li>Start an exchange and paste the link in your group chat.</li>
      <li>Friends join, vote privately on the budget and get a Gift Personality card.</li>
      <li>Draw names, scratch a ticket, and Lofi shops for your mystery recipient.</li>
    </ol>
    ${auth.user && html`<section><h2>Your exchanges</h2><${MyExchanges} /></section>`}
  </div>`;
}
