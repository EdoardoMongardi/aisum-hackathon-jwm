import { html } from '../ui.js';

export function TicketPile({ tickets, busy = false, onPick }) {
  const list = tickets || [];
  const left = list.filter((t) => !t.taken).length;
  return html`
    <div class="pile" aria-busy=${busy ? 'true' : 'false'}>
      <p class="pile__count" aria-live="polite">
        ${left} ${left === 1 ? 'ticket' : 'tickets'} left${left ? ' · tap one' : ''}</p>
      <ul class="pile__grid">
        ${list.map((t) => html`
          <li key=${t.index}>
            <button type="button" class=${`ticket-back ${t.taken ? 'is-taken' : ''}`}
              disabled=${busy || t.taken || !onPick}
              aria-label=${t.taken ? `Ticket ${t.index + 1}, taken` : `Pick ticket ${t.index + 1}`}
              onClick=${() => onPick && onPick(t.index)}>
              <span aria-hidden="true">${t.taken ? '✓' : '🐾'}</span>
            </button>
          </li>`)}
      </ul>
    </div>`;
}
