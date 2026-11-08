// The giver's mystery friend (H1) on a night page: their Gift Personality only, the amount
// and due date, Lofi's summary, hints and the avoid line, then Lofi's gift ideas and
// questions. The name appears only once the server sends it (H4).
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { formatDay, formatMoment } from '../lib/dates.js';
import { groupNote } from '../lib/campfire.js';
import { TIERS } from '../components/index.js';
import { ErrorBox, Loading } from './shared.js';
import { LofiSays, NightHead } from './campfire.js';
import { Rounds } from './rounds.js';
import { AskLofi } from './ask.js';
import { NameReveal } from './namereveal.js';
import { GiftDayReveal } from './reveal.js';
import { EditExchange } from './edit.js';

function ShieldIcon() {
  return html`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 L19 6 V11 C19 15.5 16 19 12 21 C8 19 5 15.5 5 11 V6 Z"></path></svg>`;
}

function Friend({ r, ticket }) {
  const tier = ticket ? TIERS[ticket.tier] : null;
  return html`<section class="friend">
    <div class="friend__img">
      <img src=${r.persona.image_url} alt=${`${r.persona.persona_name}, your mystery friend's Gift Personality`} />
    </div>
    <div class="friend__info">
      <p class="friend__kicker">${r.name ? `You're gifting ${r.name}, a` : "You're gifting a"}</p>
      <p class="friend__name">${r.persona.persona_name}</p>
      <div class="pills">
        <span class=${`pill tier-chip tier-${ticket ? ticket.tier : 'classic'}`}>$${r.amount}${tier ? ` · ${tier.name}` : ''}</span>
        <span class="pill">${formatDay(r.due_date)} · ${r.style === 'mailing' ? 'mail it' : 'in person'}</span>
      </div>
      <p class="friend__line">${r.name
        ? `Their name: ${r.name}`
        : `Their name: Lofi whispers it on ${formatMoment(r.name_reveal_at)}`}</p>
    </div>
  </section>`;
}

export function Recipient({ ex, onEx, onBack }) {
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

  const head = html`<${NightHead} title="Your mystery friend" onBack=${onBack} />`;
  if (error && !r) return html`<section class="night-page">${head}<${ErrorBox} error=${error} onRetry=${load} /></section>`;
  if (!r) return html`<section class="night-page">${head}<${Loading} text="Lofi is fetching your mystery friend…" /></section>`;
  const note = groupNote(ex);
  // On a phone these groups are one list, in this order. On a laptop (laptop.css) the gift
  // ideas get the main column, and the friend and Ask Lofi sit beside them.
  return html`<section class="night-page recipient">
    ${head}
    <${GiftDayReveal} ex=${ex} />
    <${NameReveal} exchangeId=${id} name=${r.name} />
    <div class="recipient__cols">
      <div class="recipient__about">
        <${Friend} r=${r} ticket=${ex.me.ticket} />
        <${LofiSays} size="small">${r.summary}</${LofiSays}>
        ${r.hints.length > 0 && html`<ul class="hint-chips hint-chips--row" aria-label="What they might like">${r.hints.map((hint, i) => html`<li key=${i}>${hint}</li>`)}</ul>`}
        ${r.avoid.length > 0 && html`<p class="avoid-line"><${ShieldIcon} /> Please avoid: ${r.avoid.join(', ')}</p>`}
      </div>
      <div class="recipient__main">
        <${Rounds} ex=${ex} />
      </div>
      <div class="recipient__side">
        <${AskLofi} ex=${ex} />
        ${note && html`<p class="night-note">${note}</p>`}
        ${ex.is_organizer && html`<div class="night-links"><${EditExchange} ex=${ex} onEx=${onEx} /></div>`}
      </div>
    </div>
  </section>`;
}
