// Saved gifts and earlier rounds, in one sheet (a dialog on a laptop). Each gift links to the
// store and keeps its heart, so a save can be undone here; earlier rounds open in place.
import { html, useState } from '../ui.js';
import { ProductCard } from '../components/index.js';
import { t, tn } from '../lib/i18n.js';
import { ChevronIcon } from './icons.js';
import { Sheet } from './sheet.js';

const SHOWN = 3;   // earlier rounds listed before "Show more"

function roundAside(round, favorites) {
  const n = round.products.length;
  const kept = round.products.filter((p) => favorites.includes(p.p_key)).length;
  return kept ? tn(n, '{n} idea, {kept} saved', '{n} ideas, {kept} saved', { kept }) : tn(n, '{n} idea', '{n} ideas');
}

function RoundFold({ round, g, open, onToggle }) {
  const id = `mf-round-${round.number}`;
  return html`<div class=${open ? 'mf-fold is-open' : 'mf-fold'}>
    <button type="button" class="list-row mf-fold__head" aria-expanded=${open ? 'true' : 'false'} aria-controls=${id} onClick=${onToggle}>
      <span class="mf-fold__name">${t('Round {n}', { n: round.number })}</span>
      <span class="section__aside">${roundAside(round, g.favorites)}</span>
      <${ChevronIcon} />
    </button>
    ${open && html`<div class="mf-fold__body" id=${id}>
      ${round.changed && html`<p class="mf-changed">${round.changed}</p>`}
      ${round.products.length
        ? round.products.map((p) => html`<${ProductCard} key=${p.p_key} layout="row" product=${p} saved=${g.favorites.includes(p.p_key)}
            onSave=${g.favoritesReady ? (on) => g.toggleFavorite(p, on) : null} />`)
        : html`<p class="mf-changed">${t("Lofi couldn't find gifts that fit this time.")}</p>`}
    </div>`}
  </div>`;
}

// round: an earlier round to open straight away (from the laptop's list).
export function SavedSheet({ g, round = null, onClose }) {
  const [open, setOpen] = useState(round);
  const [all, setAll] = useState(() => round != null && g.older.findIndex((r) => r.number === round) >= SHOWN);
  // The list as it was when the sheet opened: a gift un-saved here stays, with its heart off.
  const [kept] = useState(() => g.saved);
  const older = g.older;
  const shown = all ? older : older.slice(0, SHOWN);
  const extra = older.length - SHOWN;
  return html`<${Sheet} label=${t('Saved gifts and earlier rounds')} onClose=${onClose} cls="mf-saved">
    <div class="section__head mf-saved__head">
      <h2 class="section__title">${t('Saved')}</h2>
      <button type="button" class="btn btn--quiet btn--auto mf-saved__done" onClick=${onClose}>${t('Done')}</button>
    </div>
    ${kept.length
      ? html`<div class="panel">${kept.map(({ product, round: n }) => html`<${ProductCard} key=${product.p_key} layout="row"
          product=${product} note=${t('from round {n}', { n })} saved=${g.favorites.includes(product.p_key)}
          onSave=${g.favoritesReady ? (on) => g.toggleFavorite(product, on) : null} />`)}</div>`
      : html`<p class="mf-saved__empty">${t('Nothing saved yet. Tap the heart on an idea and it waits here.')}</p>`}
    ${older.length > 0 && html`<h3 class="section__title mf-saved__sub">${t('Earlier rounds')}</h3>
      <div class="panel">${shown.map((r) => html`<${RoundFold} key=${r.number} round=${r} g=${g} open=${open === r.number}
        onToggle=${() => setOpen(open === r.number ? null : r.number)} />`)}</div>
      ${extra > 0 && html`<button type="button" class="btn-link mf-saved__more" onClick=${() => setAll(!all)}>
        ${all ? t('Show fewer rounds') : tn(extra, 'Show {n} earlier round', 'Show {n} earlier rounds')}</button>`}`}
  </${Sheet}>`;
}

// The laptop's list of earlier rounds, under Ask Lofi. A row opens the sheet at that round.
export function EarlierRounds({ g, onOpen }) {
  if (!g.older.length) return null;
  return html`<nav class="panel mf-earlier" aria-label=${t('Earlier rounds')}>
    ${g.older.slice(0, SHOWN).map((r) => html`<button key=${r.number} type="button" class="list-row" aria-haspopup="dialog" onClick=${() => onOpen(r.number)}>
      <span class="mf-fold__name">${t('Round {n}', { n: r.number })}</span>
      <span class="section__aside">${roundAside(r, g.favorites)}</span>
      <${ChevronIcon} />
    </button>`)}
    ${g.older.length > SHOWN && html`<button type="button" class="list-row" aria-haspopup="dialog" onClick=${() => onOpen(null)}>
      <span class="mf-fold__name">${t('All earlier rounds')}</span><${ChevronIcon} /></button>`}
  </nav>`;
}
