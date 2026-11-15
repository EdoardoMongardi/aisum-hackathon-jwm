// The pieces every campfire screen shares: the page around the scene, the top bar over the sky,
// Lofi's voice panel with his portrait, the tool row, Lofi talking from a small portrait, and the
// header on a laptop. The words for each screen live with the screen.
import { html } from '../ui.js';
import { CampfireScene, weatherFor } from '../components/index.js';
import { formatDay } from '../lib/dates.js';
import { isFinished, participants } from '../lib/steps.js';
import { useAuth } from './hooks.js';
import { Link, Wordmark } from './shared.js';
import { BackIcon, CalendarIcon, HomeIcon, ReadyRing, TicketIcon } from './icons.js';
import { SoundButton } from './soundbtn.js';
import { personaName, t } from '../lib/i18n.js';
import { LangSwitch } from './langswitch.js';

export { BackIcon, HomeIcon };
export const LOFI_FACE = '/static/img/lofi-sitting.jpg';
export const PORTRAIT = '/static/img/campfire/scene-smile.jpg';

// "smallest budget $20" or "everyone gives $30"
export function budgetWords(budget) {
  return budget.mode === 'lucky' ? t('smallest budget ${amount}', { amount: budget.floor })
    : t('everyone gives ${amount}', { amount: budget.classic_amount });
}

// "From $20" or "$30 each": the budget in two words, for the top bar.
export function budgetShort(budget) {
  return budget.mode === 'lucky' ? t('From ${amount}', { amount: budget.floor }) : t('${amount} each', { amount: budget.classic_amount });
}

// How many have finished, from the member list.
export function readyCount(ex) {
  const people = participants(ex);
  return [people.filter((m) => isFinished(ex, m)).length, people.length];
}

// "4 of 6 ready"
export function readyChip(ex) {
  const [done, all] = readyCount(ex);
  return t('{done} of {all} ready', { done, all });
}

// Lofi's face, cropped from the campfire picture. size: '' (42px), 'sm' (32px) or 'lg' (56px).
export function Portrait({ size = '' }) {
  return html`<span class=${size ? `portrait portrait--${size}` : 'portrait'} aria-hidden="true"><img src=${PORTRAIT} alt="" /></span>`;
}

export function ReadyPill({ part, of, children }) {
  return html`<span class="ready-pill"><${ReadyRing} part=${part} of=${of} />${children}</span>`;
}

// The gift day and the budget, each with its small icon. `extra` goes first (e.g. "You're the host").
export function Facts({ ex, extra = null, budget = true }) {
  return html`${extra}
    <span class="fact"><${CalendarIcon} />${formatDay(ex.gift_day)}</span>
    ${budget && html`<span class="fact"><${TicketIcon} />${budgetShort(ex.budget)}</span>`}`;
}

// The top bar over the sky: home, the pill and the sound switch on row one, the name and its
// facts on row two. On a laptop the same name and facts sit at the top of the side column instead.
export function TopBar({ ex, pill, facts }) {
  return html`<header class="topbar">
    <${Link} href="/" class="icon-btn" aria-label=${t('My campfires')}><${HomeIcon} /></${Link}>
    <div class="topbar__main">
      <h1 class="topbar__title">${ex.name}</h1>
      <p class="topbar__facts">${facts || html`<${Facts} ex=${ex} />`}</p>
    </div>
    ${pill}<${SoundButton} />
  </header>`;
}

// The laptop header: the wordmark, the way home, the language and sound switches and who's
// signed in. lang false leaves the language switch out (a screen a reload would lose).
export function DeskHead({ card = null, lang = true }) {
  const { user } = useAuth();
  return html`<header class="dk-head">
    <${Link} href="/" class="wordmark dk-mark"><${Wordmark} /></${Link}>
    <${Link} href="/" class="dk-nav">${t('Your campfires')}</${Link}>
    ${lang && html`<${LangSwitch} />`}<${SoundButton} />
    ${user && html`<span class="dk-me">${user.firstName}</span>
      <span class="dk-avatar">${card
        ? html`<img src=${card.image_url} alt=${t('Your Gift Personality: {name}', { name: personaName(card.type, card.persona_name) })} />`
        : html`<span aria-hidden="true">${(user.firstName || '?').slice(0, 1)}</span>`}</span>`}
  </header>`;
}

// A campfire screen: the scene with the top bar over its sky, then Lofi's panel overlapping the
// grass. On a laptop the scene is a big stage on the left and everything else sits beside it:
// the name, its facts and the pill at the top, then Lofi, then `aside` (laptop only).
// scene: CampfireScene's props. top: replaces the top bar. overlay: over the sky (a toast).
export function ScenePage({ ex, scene, pill = null, facts = null, top = null, overlay = null, aside = null, children, cls = '' }) {
  const weather = ex ? weatherFor(ex.occasion_label) : null;
  const factLine = facts || (ex && html`<${Facts} ex=${ex} />`);
  return html`<section class=${`scene-page ${cls}`}>
    <${DeskHead} card=${ex && ex.me ? ex.me.card : null} />
    <div class="scene-page__stage">
      <${CampfireScene} weather=${weather} ...${scene} />
      ${top || (ex && html`<${TopBar} ex=${ex} pill=${pill} facts=${factLine} />`)}
      ${overlay}
    </div>
    <div class="scene-page__side">
      ${ex && html`<div class="dk-title-block">
        <h1 class="dk-title">${ex.name}</h1>
        <p class="dk-facts">${factLine}${pill}</p>
      </div>`}
      ${children}
      ${aside && html`<div class="dk-only">${aside}</div>`}
    </div>
  </section>`;
}

// Lofi's voice panel. aside: something small at the right of his name (Skip, a count).
// label: in English, shown through t().
export function Voice({ children, label = 'Lofi says', live = false, aside = null, cls = '' }) {
  return html`<section class=${`voice ${cls}`} aria-label=${t(label)} aria-live=${live ? 'polite' : undefined}>
    <div class="speaker"><${Portrait} /><span class="speaker__name">Lofi</span>${aside}</div>
    ${children}
  </section>`;
}

// The tool row: items are [key, label, icon, onClick, on].
export function Tools({ items }) {
  const shown = items.filter(Boolean);
  return html`<div class="tools" style=${`--n:${Math.max(shown.length, 3)}`}>
    ${shown.map(([key, label, Icon, onClick, on]) => html`<button key=${key} type="button" class=${on ? 'tool is-on' : 'tool'}
      aria-expanded=${on === undefined ? undefined : on ? 'true' : 'false'} onClick=${onClick}>
      <span class="tool__icon"><${Icon} /></span>${label}</button>`)}
  </div>`;
}

// Lofi talking from a small portrait, outside the campfire. named: his name over the line;
// detail: a quieter line under it; size 'sm' makes the words smaller.
export function Says({ children, size = '', named = false, detail = null }) {
  return html`<div class=${`says${size ? ` says--${size}` : ''}`}>
    <${Portrait} />
    <div class="says__body">
      ${named && html`<p class="speaker__name says__name">Lofi</p>`}
      <p class=${size === 'sm' ? 'says__text says__text--sm' : 'says__text'}>${children}</p>
      ${detail && html`<p class="voice__detail says__detail">${detail}</p>`}
    </div>
  </div>`;
}
export const LofiSays = Says;

// The top of a page without the scene: back to the campfire (or home), the page's title, then
// `aside` and the sound switch (on a laptop the header above has the switch).
export function NightHead({ title, onBack, aside = null }) {
  return html`<header class="night-head">
    ${onBack
      ? html`<button type="button" class="icon-btn" aria-label=${t('Back to the campfire')} onClick=${onBack}><${BackIcon} /></button>`
      : html`<${Link} href="/" class="icon-btn" aria-label=${t('My campfires')}><${HomeIcon} /></${Link}>`}
    <h1 class="night-head__title">${title}</h1>
    ${aside}<${SoundButton} />
  </header>`;
}
