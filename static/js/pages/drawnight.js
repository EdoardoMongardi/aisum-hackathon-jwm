// Draw night: the group's result (D3, T5), the ticket pile (T3) and the scratch (T4).
import { html, useEffect, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { groupResult, tiersLine } from '../lib/ladders.js';
import { ScratchTicket, TicketPile } from '../components/index.js';
import { ErrorBox, Loading } from './shared.js';

// Totals only: never who drew what.
export function GroupResult({ ex }) {
  const line = groupResult(ex);
  if (!line) return null;
  return html`<div class="card result">
    <h2>${line}</h2>
    ${ex.tiers && html`<p>${tiersLine(ex.tiers, ex.tickets_left)}</p>`}
  </div>`;
}

export function Pile({ ex, reload }) {
  const path = `/api/exchanges/${ex.exchange_id}/pile`;
  const [pile, setPile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const [error, setError] = useState(null);
  const load = () => api.get(path).then(setPile, setError);
  useEffect(() => {
    load();
  }, [path, ex.tickets_left]);

  async function pick(index) {
    if (busy) return;
    setBusy(true);
    setNote(null);
    setError(null);
    try {
      await api.post(`${path}/${index}`);
      await reload();
    } catch (e) {
      if (e.code === 'TICKET_TAKEN') {
        setNote('Someone grabbed that one a second before you. Pick another!');
        load();
      } else if (e.code === 'ALREADY_HAS_TICKET') {
        reload().catch(() => {});
      } else {
        setError(e);
      }
    } finally {
      setBusy(false);
    }
  }

  return html`<section class="stack">
    <${GroupResult} ex=${ex} />
    <h2>Pick a ticket</h2>
    <p>Your ticket sets how much you'll spend. Tap one: it's yours, no swaps.</p>
    ${note && html`<p class="hint" role="status">${note}</p>`}
    <${ErrorBox} error=${error} onRetry=${load} />
    ${pile ? html`<${TicketPile} tickets=${pile.tickets} busy=${busy} onPick=${pick} />` : html`<${Loading} />`}
  </section>`;
}

export function Scratch({ ex, onDone }) {
  const [revealed, setRevealed] = useState(false);
  const ticket = ex.me.ticket;
  return html`<section class="stack">
    <h2>Scratch your ticket</h2>
    <${ScratchTicket} tier=${ticket.tier} amount=${ticket.amount} onRevealed=${() => {
      setRevealed(true);
      track('ticket_scratched', ex.exchange_id);
    }} />
    ${revealed && html`<button class="btn btn-primary" onClick=${onDone}>Meet your mystery recipient</button>`}
  </section>`;
}

// After the draw, for an organizer who isn't taking part.
export function Observer({ ex }) {
  return html`<section class="stack">
    <${GroupResult} ex=${ex} />
    <p>${ex.is_organizer ? "You're organizing this one without taking part." : "You're not in this draw."}
      ${' '}Everyone else is picking tickets and shopping now.</p>
  </section>`;
}
