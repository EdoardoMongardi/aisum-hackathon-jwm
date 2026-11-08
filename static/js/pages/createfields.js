// The tap-only parts of the create form: occasion, budget mode, style, ladder preview.
import { html } from '../ui.js';
import { formatDay } from '../lib/dates.js';
import { ladderTops } from '../lib/ladders.js';
import { pickableOccasions } from '../lib/occasions.js';
import { LadderPicker } from '../components/index.js';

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

// The three ladders this floor makes, read-only (C3). After creation, screens show the
// server's stored numbers instead.
export function LadderPreview({ floor, meta }) {
  const n = Number(floor);
  if (!Number.isInteger(n) || n < meta.floor_min || n > meta.floor_max) return null;
  const none = { chill: false, spicy: false, wild: false };
  return html`<div class="field">
    <p class="hint">The smallest budget is $${n}. Each person privately ticks the ladders they're
      OK with, and the group gets the wildest one everybody ticked.</p>
    <${LadderPicker} ladders=${ladderTops(n, meta.ladder_multipliers)} floor=${n} value=${none} />
  </div>`;
}
