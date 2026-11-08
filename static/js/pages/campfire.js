// The pieces every campfire screen shares: the page around the scene, the HUD over the sky,
// Lofi's dialog box, your Gift Personality in one row, and Lofi talking from a small face.
import { html } from '../ui.js';
import { CampfireScene } from '../components/index.js';
import { formatDay } from '../lib/dates.js';
import { isFinished, participants } from '../lib/steps.js';
import { Link } from './shared.js';

export const LOFI_FACE = '/static/img/lofi-sitting.jpg';

export function HomeIcon() {
  return html`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11 L12 4 L20 11"></path><path d="M6 10 V19 H18 V10"></path></svg>`;
}

export function BackIcon() {
  return html`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5 L8 12 L15 19"></path></svg>`;
}

// The felt hills under the scene (decor).
function Hills() {
  return html`<svg class="scene-page__hills" viewBox="0 0 390 300" aria-hidden="true">
    <path d="M0 40 Q100 10 200 30 Q300 50 390 20 L390 300 L0 300 Z" fill="#41592A"></path>
    <path d="M0 110 Q110 85 210 100 Q310 115 390 95 L390 300 L0 300 Z" fill="#3A5024"></path>
    <g stroke="#6D8A3F" stroke-width="3" stroke-linecap="round" fill="none">
      <path d="M40 70 L36 58 M40 70 L40 55 M40 70 L45 58"></path>
      <path d="M330 90 L326 78 M330 90 L330 75 M330 90 L335 78"></path>
      <path d="M90 150 L86 138 M90 150 L90 135 M90 150 L95 138"></path>
      <path d="M300 170 L296 158 M300 170 L300 155 M300 170 L305 158"></path>
    </g>
    <circle cx="62" cy="96" r="4" fill="#FFF4E2"></circle><circle cx="68" cy="102" r="3" fill="#F6B9C6"></circle>
    <circle cx="352" cy="130" r="4" fill="#FFF4E2"></circle><circle cx="345" cy="137" r="3" fill="#FFE08A"></circle>
    <circle cx="24" cy="180" r="3.5" fill="#F6B9C6"></circle><circle cx="200" cy="120" r="3" fill="#FFE08A"></circle>
  </svg>`;
}

// "smallest budget $20" or "everyone gives $30"
export function budgetWords(budget) {
  return budget.mode === 'lucky' ? `smallest budget $${budget.floor}` : `everyone gives $${budget.classic_amount}`;
}

// `sub` replaces the line under the name; null leaves it out.
export function Hud({ ex, chip, host = false, sub }) {
  const line = sub === undefined ? `${formatDay(ex.gift_day)} · ${budgetWords(ex.budget)}` : sub;
  return html`<header class=${line ? 'hud' : 'hud hud--slim'}>
    <${Link} href="/" class="hud__home" aria-label="My campfires"><${HomeIcon} /></${Link}>
    <div class="hud__main">
      <h1 class="hud__title">${ex.name}</h1>
      ${line && html`<p class="hud__sub">${line}</p>`}
    </div>
    ${chip && html`<span class=${`hud__chip${host ? ' hud__chip--host' : ''}`}>${chip}</span>`}
  </header>`;
}

// "4 of 6 ready": how many have finished, from the member list.
export function readyChip(ex) {
  const people = participants(ex);
  return `${people.filter((m) => isFinished(ex, m)).length} of ${people.length} ready`;
}

export function ScenePage({ hud, seats, expression = 'wave', pop = false, children }) {
  return html`<section class="scene-page">
    <div class="scene-page__scene"><${CampfireScene} seats=${seats} expression=${expression} pop=${pop} /></div>
    ${hud}
    <${Hills} />
    <div class="scene-page__dialog">${children}</div>
  </section>`;
}

export function Dialog({ children, label = 'Lofi says', live = false }) {
  return html`<section class="dialog" aria-label=${label} aria-live=${live ? 'polite' : undefined}>
    <span class="dialog__tag">Lofi</span>
    ${children}
  </section>`;
}

export function PersonaRow({ card, vibe }) {
  return html`<div class="persona-row">
    <span class="persona-row__img"><img src=${card.image_url} alt="" /></span>
    <span class="persona-row__text">
      <span class="persona-row__kicker">Your Gift Personality</span>
      <span class="persona-row__name">${card.persona_name}</span>
      ${vibe && html`<span class="persona-row__vibe">${vibe}</span>`}
    </span>
  </div>`;
}

// size: '' (64px face), 'big' (82px) or 'small' (40px face, smaller words)
export function LofiSays({ children, size = '' }) {
  return html`<div class=${size ? `lofi-says lofi-says--${size}` : 'lofi-says'}>
    <span class="lofi-says__face"><img src=${LOFI_FACE} alt="Lofi" /></span>
    <p class="lofi-says__bubble">${children}</p>
  </div>`;
}

// The top of a night page: back to the campfire (or home), and the page's title.
export function NightHead({ title, onBack }) {
  return html`<div class="night-head">
    ${onBack
      ? html`<button type="button" class="night-head__back" aria-label="Back to the campfire" onClick=${onBack}><${BackIcon} /></button>`
      : html`<${Link} href="/" class="hud__home" aria-label="My campfires"><${HomeIcon} /></${Link}>`}
    <h1>${title}</h1>
  </div>`;
}
