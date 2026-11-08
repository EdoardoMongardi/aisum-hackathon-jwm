// The gift-day reveal (V1): on or after their due date, the recipient taps to see who gave,
// then makes the reveal picture with D's RevealComposer (V2). Nothing opens by itself.
import { html, useEffect, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { formatDay, todayISO } from '../lib/dates.js';
import { RevealComposer } from '../components/index.js';
import { Button, ErrorBox } from './shared.js';

const TIER_NAMES = { golden: '🏆 Golden Corgi', silver: '🥈 Silver Corgi', bronze: '🥉 Bronze Corgi', puppy: '🐾 Puppy' };

export function GiftDayReveal({ ex }) {
  const path = `/api/exchanges/${ex.exchange_id}/reveal`;
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    api.get(path).then(setStatus, setError);
  }, [path]);

  async function open() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await api.post(path);
      track('reveal_opened', ex.exchange_id);
      setStatus(next);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  if (!status) return error ? html`<${ErrorBox} error=${error} />` : null;
  if (status.revealed && status.reveal) {
    const r = status.reveal;
    // amount is null when their giver never picked a ticket: skip that part.
    const ticket = [r.tier && TIER_NAMES[r.tier], r.amount != null && `$${r.amount}`].filter(Boolean).join(' · ');
    return html`<section class="card stack">
      <p class="eyebrow">Gift-day reveal</p>
      <h2>${r.giver_first_name} was your giver!</h2>
      ${ticket && html`<p>${r.giver_first_name} · ${ticket}</p>`}
      <${RevealComposer} card=${r.card} reveal=${r} />
    </section>`;
  }
  if (todayISO() < status.available_from) {
    return html`<p class="hint">Your gift-day reveal opens ${formatDay(status.available_from)}.</p>`;
  }
  return html`<section class="card stack">
    <h2>Got your gift?</h2>
    <p>Tap to find out who gave it to you.</p>
    <${Button} onClick=${open} busy=${busy} busyText="Revealing…">I got my gift, reveal!</${Button}>
    <${ErrorBox} error=${error} />
  </section>`;
}
