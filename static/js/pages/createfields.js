// The pieces of lighting a campfire: option cards, the occasion chips, the money stepper,
// and the three ladders a floor makes, with the organizer's own tops.
import { html } from '../ui.js';
import { formatDay } from '../lib/dates.js';
import { TOP_MAX } from '../lib/forms.js';
import { LADDER_LABELS, ladderTops } from '../lib/ladders.js';
import { pickableOccasions } from '../lib/occasions.js';
import { NoticeLine } from './notice.js';

// Big tappable cards for one choice: [key, name, help] per option.
export function OptionCards({ name, label, value, options, onChange }) {
  return html`<div class="option-cards" role="radiogroup" aria-label=${label}>
    ${options.map(([key, title, help]) => html`<label key=${key} class=${value === key ? 'option-card is-on' : 'option-card'}>
      <input type="radio" name=${name} value=${key} checked=${value === key} onChange=${() => onChange(key)} />
      <span class="option-card__dot" aria-hidden="true"></span>
      <span><span class="option-card__name">${title}</span><span class="option-card__help">${help}</span></span>
    </label>`)}
  </div>`;
}

export function OccasionPicker({ occasions, value, today, onPick }) {
  const options = pickableOccasions(occasions, today).map((o) =>
    [o.key, o.suggested_gift_day ? `${o.label} · ${formatDay(o.suggested_gift_day)}` : o.label]);
  const pick = (key) => onPick(occasions.find((o) => o.key === key));
  return html`<fieldset class="field">
    <legend>Occasion</legend>
    <div class="choices" role="radiogroup">
      ${options.map(([key, label]) => html`<label key=${key} class=${value === key ? 'chip chip-on' : 'chip'}>
        <input type="radio" name="occasion" value=${key} checked=${value === key} onChange=${() => pick(key)} />
        ${label}
      </label>`)}
    </div>
  </fieldset>`;
}

function MinusIcon() {
  return html`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6"
    stroke-linecap="round" aria-hidden="true"><path d="M6 12 H18"></path></svg>`;
}

function PlusIcon() {
  return html`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6"
    stroke-linecap="round" aria-hidden="true"><path d="M12 6 V18"></path><path d="M6 12 H18"></path></svg>`;
}

// A dollar box with − and + in steps of $5 (any whole dollar can still be typed).
export function Stepper({ id, label, what, value, min, max, error, onChange }) {
  const bump = (d) => {
    const n = Number(value);
    const base = Number.isFinite(n) && String(value).trim() !== '' ? n : min;
    onChange(String(Math.min(max, Math.max(min, Math.round((base + d) / 5) * 5))));
  };
  return html`<div class="stepper">
    <label for=${id} class="stepper__label">${label}</label>
    <div class="stepper__row">
      <button type="button" class="stepper__btn" aria-label=${`Lower ${what}`} onClick=${() => bump(-5)}><${MinusIcon} /></button>
      <span class="stepper__money">$<input type="number" id=${id} inputmode="numeric" step="1" min=${min} max=${max}
        value=${value} onInput=${(e) => onChange(e.target.value)} /></span>
      <button type="button" class="stepper__btn" aria-label=${`Raise ${what}`} onClick=${() => bump(5)}><${PlusIcon} /></button>
    </div>
    ${error && html`<p class="field-error">${error}</p>`}
  </div>`;
}

// The organizer's own tops (PRD C4): three whole-dollar boxes, each above the one before.
function TopsEditor({ tops, error, onTops }) {
  const change = (name) => (e) => onTops({ ...tops, [name]: e.target.value });
  return html`<div class="stack tops">
    <${NoticeLine} />
    ${['chill', 'spicy', 'wild'].map((name) => html`<label key=${name}>${LADDER_LABELS[name]} top
      <span class="money">$<input type="number" inputmode="numeric" step="1" min="1" max=${TOP_MAX}
        value=${tops[name]} onInput=${change(name)} />USD</span>
    </label>`)}
    ${error && html`<p class="field-error">${error}</p>`}
    <button type="button" class="btn-link" onClick=${() => onTops(null)}>Use the suggested tops</button>
  </div>`;
}

// The three ladders this floor makes (C3), with the suggested tops unless the organizer
// changes them (C4). After creation, screens show the server's stored numbers instead.
export function LadderPreview({ floor, meta, tops, error, onTops }) {
  const n = Number(floor);
  if (!Number.isInteger(n) || n < meta.floor_min || n > meta.floor_max) return null;
  const suggested = ladderTops(n, meta.ladder_multipliers);
  const shown = tops && !error ? Object.fromEntries(Object.keys(tops).map((k) => [k, Number(tops[k])])) : suggested;
  const edit = () => onTops(Object.fromEntries(Object.keys(suggested).map((k) => [k, String(suggested[k])])));
  return html`<div class="ladder-preview">
      ${['chill', 'spicy', 'wild'].map((k) => html`<span key=${k} class="ladder-preview__item">
        <span class="ladder-preview__name">${LADDER_LABELS[k]}</span>
        <span class="ladder-preview__top">up to $${shown[k]}</span>
      </span>`)}
    </div>
    <p class="setup-box__help">Everyone's in for Chill. Each friend privately picks how high they're OK going,
      and the group goes as high as everyone's OK with.</p>
    ${tops
      ? html`<${TopsEditor} tops=${tops} error=${error} onTops=${onTops} />`
      : html`<button type="button" class="btn-link" onClick=${edit}>Change the ladder tops</button>`}`;
}
