// The pieces of lighting a campfire: option cards, the occasion chips, the money stepper,
// and a picture of how high each budget choice can go, with the organizer's own tops.
import { html } from '../ui.js';
import { formatDay } from '../lib/dates.js';
import { TOP_MAX } from '../lib/forms.js';
import { t } from '../lib/i18n.js';
import { ladderLabel, ladderTops } from '../lib/ladders.js';
import { occasionText, pickableOccasions } from '../lib/occasions.js';
import { NoticeLine } from './notice.js';
import { MinusIcon, PlusIcon } from './icons.js';

// Big tappable cards for one choice: [key, name, help, art] per option (art is optional). The
// label, names and helps are in English, shown through t().
export function OptionCards({ name, label, value, options, onChange }) {
  return html`<div class="modes" role="radiogroup" aria-label=${t(label)}>
    ${options.map(([key, title, help, art]) => html`<label key=${key} class=${value === key ? 'mode is-on' : 'mode'}>
      <input type="radio" name=${name} value=${key} checked=${value === key} onChange=${() => onChange(key)} />
      <span class="radio" aria-hidden="true"></span>
      <span class="mode__text"><span class="mode__name">${t(title)}</span><span class="mode__help">${t(help)}</span></span>
      ${art ? art() : null}
    </label>`)}
  </div>`;
}

export function OccasionPicker({ occasions, value, today, onPick }) {
  const options = pickableOccasions(occasions, today).map((o) =>
    [o.key, o.suggested_gift_day ? `${occasionText(o.label)} · ${formatDay(o.suggested_gift_day)}` : occasionText(o.label)]);
  const pick = (key) => onPick(occasions.find((o) => o.key === key));
  return html`<fieldset class="field">
    <legend>${t('Occasion')}</legend>
    <div class="choices" role="radiogroup">
      ${options.map(([key, label]) => html`<label key=${key} class=${value === key ? 'chip chip-on' : 'chip'}>
        <input type="radio" name="occasion" value=${key} checked=${value === key} onChange=${() => pick(key)} />
        ${label}
      </label>`)}
    </div>
  </fieldset>`;
}

// A dollar box with − and + in steps of $5 (any whole dollar can still be typed). label and
// what: in English, shown through t().
export function Stepper({ id, label, what, value, min, max, error, onChange }) {
  const bump = (d) => {
    const n = Number(value);
    const base = Number.isFinite(n) && String(value).trim() !== '' ? n : min;
    onChange(String(Math.min(max, Math.max(min, Math.round((base + d) / 5) * 5))));
  };
  return html`<div class="stepper">
    <label for=${id} class="stepper__label">${t(label)}</label>
    <div class="money">
      <button type="button" class="money__btn" aria-label=${t('Lower {what}', { what: t(what) })} onClick=${() => bump(-5)}><${MinusIcon} /></button>
      <span class="money__val">$<input type="number" id=${id} inputmode="numeric" step="1" min=${min} max=${max}
        value=${value} onInput=${(e) => onChange(e.target.value)} /></span>
      <button type="button" class="money__btn" aria-label=${t('Raise {what}', { what: t(what) })} onClick=${() => bump(5)}><${PlusIcon} /></button>
    </div>
    ${error && html`<p class="field-error">${error}</p>`}
  </div>`;
}

// The organizer's own tops (PRD C4): three whole-dollar boxes, each above the one before.
function TopsEditor({ tops, error, onTops }) {
  const change = (name) => (e) => onTops({ ...tops, [name]: e.target.value });
  return html`<div class="tops">
    ${['chill', 'spicy', 'wild'].map((name) => html`<label key=${name}>${t('{ladder} top', { ladder: ladderLabel(name) })}
      <span class="money-line">$<input type="number" inputmode="numeric" step="1" min="1" max=${TOP_MAX}
        value=${tops[name]} onInput=${change(name)} /></span>
    </label>`)}
    ${error && html`<p class="field-error">${error}</p>`}
    <button type="button" class="btn btn--quiet" onClick=${() => onTops(null)}>${t('Use the suggested tops')}</button>
    <${NoticeLine} />
  </div>`;
}

// How high each choice can go, as three rungs (C3), with the suggested tops unless the
// organizer changes them (C4). After creation, screens show the server's stored numbers.
export function LadderPreview({ floor, meta, tops, error, onTops }) {
  const n = Number(floor);
  if (!Number.isInteger(n) || n < meta.floor_min || n > meta.floor_max) return null;
  const suggested = ladderTops(n, meta.ladder_multipliers);
  const shown = tops && !error ? Object.fromEntries(Object.keys(tops).map((k) => [k, Number(tops[k])])) : suggested;
  const highest = Math.max(...Object.values(shown).map((v) => (Number.isFinite(v) ? v : 0)), 1);
  const rung = (k) => Math.max(30, Math.round(Math.sqrt(Math.max(0, shown[k]) / highest) * 100));
  const edit = () => onTops(Object.fromEntries(Object.keys(suggested).map((k) => [k, String(suggested[k])])));
  return html`<div class="rungs" aria-label=${t('How high each choice can go')}>
      ${['chill', 'spicy', 'wild'].map((k) => html`<div key=${k} class="rung" style=${`height:${rung(k)}%`}>
        <span class="rung__name">${ladderLabel(k)}</span>
        <span class="rung__top">${t('up to ${amount}', { amount: shown[k] })}</span>
      </div>`)}
    </div>
    <p class="rungs__floor">${t('Every ticket starts at ${amount}', { amount: n })}</p>
    <p class="setup-box__help">${t("Everyone's in for Chill, and the group goes as high as everyone's OK with.")}</p>
    ${tops
      ? html`<${TopsEditor} tops=${tops} error=${error} onTops=${onTops} />`
      : html`<button type="button" class="btn btn--quiet" onClick=${edit}>${t('Change the ladder tops')}</button>`}`;
}
