// The create form's pickers: occasion, budget mode, style, the ladder preview and its tops.
import { html } from '../ui.js';
import { formatDay } from '../lib/dates.js';
import { TOP_MAX } from '../lib/forms.js';
import { LADDER_LABELS, ladderTops } from '../lib/ladders.js';
import { pickableOccasions } from '../lib/occasions.js';
import { LadderPicker } from '../components/index.js';
import { NoticeLine } from './notice.js';

function RadioChips({ name, value, options, onChange }) {
  return html`<div class="choices" role="radiogroup">
    ${options.map(([key, label]) => html`<label key=${key} class=${value === key ? 'chip chip-on' : 'chip'}>
      <input type="radio" name=${name} value=${key} checked=${value === key} onChange=${() => onChange(key)} />
      ${label}
    </label>`)}
  </div>`;
}

export function OccasionPicker({ occasions, value, today, onPick }) {
  const options = pickableOccasions(occasions, today).map((o) =>
    [o.key, o.suggested_gift_day ? `${o.label} · ${formatDay(o.suggested_gift_day)}` : o.label]);
  const pick = (key) => onPick(occasions.find((o) => o.key === key));
  return html`<fieldset class="field">
    <legend>Occasion</legend>
    <${RadioChips} name="occasion" value=${value} options=${options} onChange=${pick} />
  </fieldset>`;
}

export function ModePicker({ value, onChange }) {
  const options = [['lucky', 'Lucky Draw'], ['classic', 'Classic']];
  return html`<fieldset class="field">
    <legend>Budget</legend>
    <${RadioChips} name="mode" value=${value} options=${options} onChange=${onChange} />
    <p class="hint">${value === 'lucky'
      ? 'Everyone picks a ticket that sets what they spend, from the floor up.'
      : 'Everyone spends the same amount.'}</p>
  </fieldset>`;
}

export function StylePicker({ value, onChange }) {
  const options = [['in_person', 'In person'], ['mailing', 'By mail']];
  return html`<fieldset class="field">
    <legend>How gifts change hands</legend>
    <${RadioChips} name="style" value=${value} options=${options} onChange=${onChange} />
  </fieldset>`;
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
  const none = { chill: false, spicy: false, wild: false };
  const suggested = ladderTops(n, meta.ladder_multipliers);
  const shown = tops && !error ? Object.fromEntries(Object.keys(tops).map((k) => [k, Number(tops[k])])) : suggested;
  const edit = () => onTops(Object.fromEntries(Object.keys(suggested).map((k) => [k, String(suggested[k])])));
  return html`<div class="field">
    <p class="hint">The smallest budget is $${n}. Each person privately ticks the ladders they're
      OK with, and the group gets the wildest one everybody ticked.</p>
    <${LadderPicker} ladders=${shown} floor=${n} value=${none} />
    ${tops
      ? html`<${TopsEditor} tops=${tops} error=${error} onTops=${onTops} />`
      : html`<button type="button" class="btn-link" onClick=${edit}>Change the ladder tops</button>`}
  </div>`;
}
