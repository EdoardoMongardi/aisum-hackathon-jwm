// The giver's mystery recipient (H1): persona type only, Lofi's summary, hints and avoid
// line, the amount and due date. The name appears only once the server sends it (H4).
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { formatDay, formatMoment } from '../lib/dates.js';
import { PersonaFaceCard } from '../components/index.js';
import { ErrorBox, Loading } from './shared.js';
import { Rounds } from './rounds.js';
import { AskLofi } from './ask.js';
import { NameReveal } from './namereveal.js';

export function Recipient({ ex }) {
  const id = ex.exchange_id;
  const [r, setR] = useState(null);
  const [error, setError] = useState(null);
  const load = () => {
    setError(null);
    api.get(`/api/exchanges/${id}/recipient`).then(setR, setError);
  };
  useEffect(() => {
    load();
    const wake = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', wake);
    return () => document.removeEventListener('visibilitychange', wake);
  }, [id]);

  if (error && !r) return html`<${ErrorBox} error=${error} onRetry=${load} />`;
  if (!r) return html`<${Loading} text="Lofi is fetching your mystery recipient…" />`;
  return html`<section class="recipient stack">
    <${NameReveal} exchangeId=${id} name=${r.name} />
    <h1>${r.name ? `You're giving to ${r.name}` : 'Meet your mystery recipient'}</h1>
    <${PersonaFaceCard} persona=${r.persona} />
    <div class="card">
      <p class="eyebrow">Lofi's take</p>
      <p class="lofi-text">${r.summary}</p>
      <ul class="hints">${r.hints.map((hint, i) => html`<li key=${i}>${hint}</li>`)}</ul>
      ${r.avoid.length > 0 && html`<p class="avoid"><strong>Avoid:</strong> ${r.avoid.join(', ')}</p>`}
    </div>
    <dl class="facts">
      <dt>Spend</dt><dd>$${r.amount}</dd>
      <dt>Gift due</dt><dd>${formatDay(r.due_date)} · ${r.style === 'mailing' ? 'mail it' : 'hand it over in person'}</dd>
      <dt>Their name</dt><dd>${r.name || `You'll find out ${formatMoment(r.name_reveal_at)}`}</dd>
    </dl>
    <${Rounds} ex=${ex} />
    <${AskLofi} ex=${ex} />
  </section>`;
}
