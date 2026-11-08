// The three steps of lighting a campfire: the occasion, the budgets, and the last touches.
// The page (create.js) keeps the form and checks each step before the next one.
import { html } from '../ui.js';
import { addDays } from '../lib/dates.js';
import { createWarnings } from '../lib/forms.js';
import { NoticeLine } from './notice.js';
import { LadderPreview, OccasionPicker, OptionCards, Stepper } from './createfields.js';

function Field({ label, error, children }) {
  return html`<div class="field">
    <label>${label}${children}</label>
    ${error && html`<p class="field-error">${error}</p>`}
  </div>`;
}

export function OccasionStep({ f, set, meta, today, show }) {
  const value = (key) => (e) => set({ [key]: e.target.value });
  const pickOccasion = (o) => set({ occasion: o.key, gift_day: o.suggested_gift_day || f.gift_day });
  return html`<div class="setup-box">
    <${Field} label="Name" error=${show('name')}>
      <input type="text" maxlength="60" placeholder="4th Floor Weinstein" value=${f.name} onInput=${value('name')} />
    </${Field}>
    <${OccasionPicker} occasions=${meta.occasions} value=${f.occasion} today=${today} onPick=${pickOccasion} />
    ${show('occasion') && html`<p class="field-error">${show('occasion')}</p>`}
    ${f.occasion === 'custom' && html`<${Field} label="Occasion name (optional)" error=${show('custom')}>
      <input type="text" maxlength="40" placeholder="Mia's farewell" value=${f.custom} onInput=${value('custom')} />
    </${Field}>`}
    <${Field} label="Gift day" error=${show('gift_day')}>
      <input type="date" min=${addDays(today, 1)} value=${f.gift_day} onInput=${value('gift_day')} />
    </${Field}>
    ${createWarnings(f, today).map((w) => html`<p key=${w} class="hint">${w}</p>`)}
    <${NoticeLine} />
  </div>`;
}

const MODES = [
  ['lucky', 'Lucky Draw', 'Everyone picks a gift ticket. Budgets start at the smallest amount, and a few lucky tickets go higher.'],
  ['classic', 'Classic', 'Everyone gives the same amount. Simple and sweet.'],
];

export function BudgetStep({ f, set, meta, limits, errors, show }) {
  return html`<${OptionCards} name="mode" label="Budget" value=${f.mode} options=${MODES} onChange=${(mode) => set({ mode })} />
    <div class="setup-box">
      ${f.mode === 'lucky'
        ? html`<${Stepper} id="floor" label="Smallest budget" what="the smallest budget" value=${f.floor}
            min=${limits.floorMin} max=${limits.floorMax} error=${show('floor')} onChange=${(floor) => set({ floor })} />
          <p class="setup-box__help">Anywhere from $${limits.floorMin} to $${limits.floorMax}. Friends vote privately
            on how high the tickets can go:</p>
          <${LadderPreview} floor=${f.floor} meta=${meta} tops=${f.tops} error=${errors.tops} onTops=${(tops) => set({ tops })} />`
        : html`<${Stepper} id="classic" label="Everyone gives" what="the amount" value=${f.classic}
            min=${limits.classicMin} max=${limits.classicMax} error=${show('classic')} onChange=${(classic) => set({ classic })} />
          <p class="setup-box__help">Anywhere from $${limits.classicMin} to $${limits.classicMax}.</p>`}
      <${NoticeLine} />
    </div>`;
}

const STYLES = [
  ['in_person', 'In person', 'Everyone swaps gifts when you get together.'],
  ['mailing', 'By mail', 'Everyone ships their gift, and names show early so there is time to mail it.'],
];

export function LastStep({ f, set, today, zone }) {
  return html`<${OptionCards} name="style" label="How gifts change hands" value=${f.style} options=${STYLES}
      onChange=${(style) => set({ style })} />
    ${createWarnings(f, today).map((w) => html`<p key=${w} class="night-note">${w}</p>`)}
    <label class=${f.takesPart ? 'option-card is-on' : 'option-card'}>
      <input type="checkbox" checked=${f.takesPart} onChange=${(e) => set({ takesPart: e.target.checked })} />
      <span class="option-card__dot option-card__dot--square" aria-hidden="true"></span>
      <span><span class="option-card__name">I'm taking part too</span>
        <span class="option-card__help">You chat with Lofi and get a mystery friend, like everyone else.</span></span>
    </label>
    <p class="night-note">Dates use your time zone: ${zone}.</p>`;
}
