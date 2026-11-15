import { html } from '../ui.js';
import { t, tn } from '../lib/i18n.js';

const TILT = [[-7, 8], [-2, 0], [3, 0], [8, 10]];   // each ticket's turn and drop in a row of four
const RAYS = [0, 1, 2, 3, 4, 5, 6, 7];

function Paw() {
  return html`<svg class="ticket__paw" viewBox="0 0 32 32" aria-hidden="true">
    <g fill="rgba(255,255,255,.6)" transform="translate(.6 .8)"><ellipse cx="16" cy="21" rx="7.5" ry="6.5"></ellipse>
      <ellipse cx="7.5" cy="13.5" rx="3" ry="3.8"></ellipse><ellipse cx="13" cy="8.5" rx="3" ry="3.8"></ellipse>
      <ellipse cx="19" cy="8.5" rx="3" ry="3.8"></ellipse><ellipse cx="24.5" cy="13.5" rx="3" ry="3.8"></ellipse></g>
    <g fill="rgba(150,88,12,.42)"><ellipse cx="16" cy="21" rx="7.5" ry="6.5"></ellipse><ellipse cx="7.5" cy="13.5" rx="3" ry="3.8"></ellipse>
      <ellipse cx="13" cy="8.5" rx="3" ry="3.8"></ellipse><ellipse cx="19" cy="8.5" rx="3" ry="3.8"></ellipse>
      <ellipse cx="24.5" cy="13.5" rx="3" ry="3.8"></ellipse></g>
  </svg>`;
}

const number = (i) => t('No. {no}', { no: String(i + 1).padStart(2, '0') });

// The face-down pile, fanned in rows of four. picked/phase play the pick: the ticket lifts
// ('lift'), its stub tears off and falls ('tear'), then it stays up ('done') while the rest dim.
export function TicketPile({ tickets, busy = false, onPick, picked = null, phase = 'idle' }) {
  const list = tickets || [];
  const left = list.filter((x) => !x.taken).length;
  const rows = [];
  for (let i = 0; i < list.length; i += 4) rows.push(list.slice(i, i + 4));
  const wrapCls = (x) => {
    if (picked === x.index) return `ticket-wrap is-picked${phase === 'lift' ? '' : ' is-torn'}`;
    return picked !== null ? 'ticket-wrap is-away' : 'ticket-wrap';
  };
  return html`
    <div class="pile" aria-busy=${busy ? 'true' : 'false'}>
      <p class="sr-only" aria-live="polite">${left
        ? tn(left, '{n} ticket left · pick one', '{n} tickets left · pick one') : tn(0, '{n} ticket left', '{n} tickets left')}</p>
      <div class="pile__rows" role="group" aria-label=${t('Pick a ticket')}>
        ${rows.map((row, r) => html`<ul key=${r} class="pile__row">
          ${row.map((tk, i) => {
            const [turn, drop] = TILT[i % 4];
            const style = `--r:${turn}deg;--y:${drop}px`;
            if (tk.taken && picked !== tk.index) {
              return html`<li key=${tk.index} class=${picked !== null ? 'ticket-wrap is-away' : 'ticket-wrap'} style=${style}>
                <span class="ticket is-taken" role="img" aria-label=${t('Ticket {n}, taken', { n: tk.index + 1 })}><span class="ticket__no">${number(tk.index)}</span>
                  <span class="ticket__taken">${t('Taken')}</span><span class="ticket__perf"></span><span class="ticket__stub">Corgift</span></span>
              </li>`;
            }
            return html`<li key=${tk.index} class=${wrapCls(tk)} style=${style}>
              <button type="button" class="ticket" disabled=${busy || picked !== null || !onPick}
                aria-label=${t('Pick ticket {n}', { n: tk.index + 1 })} onClick=${() => onPick && onPick(tk.index)}>
                <span class="ticket__no">${number(tk.index)}</span><${Paw} /><span class="ticket__perf"></span><span class="ticket__stub">Corgift</span>
              </button>
              <span class="ticket__fall" aria-hidden="true">Corgift</span>
              ${picked === tk.index && phase === 'tear' && html`<span class="sparks" aria-hidden="true">${RAYS.map((k) => html`<i key=${k}></i>`)}</span>`}
            </li>`;
          })}
        </ul>`)}
      </div>
    </div>`;
}
