// The three steps of lighting a campfire: the occasion, the budgets, and the last touches.
// The page (create.js) keeps the form and checks each step before the next one.
import { html } from '../ui.js';
import { addDays } from '../lib/dates.js';
import { createWarnings } from '../lib/forms.js';
import { t } from '../lib/i18n.js';
import { NoticeLine } from './notice.js';
import { LadderPreview, OccasionPicker, OptionCards, Stepper } from './createfields.js';

// label: in English, shown through t().
function Field({ label, error, children }) {
  return html`<div class="field">
    <label>${t(label)}${children}</label>
    ${error && html`<p class="field-error">${error}</p>`}
  </div>`;
}

export function OccasionStep({ f, set, meta, today, show }) {
  const value = (key) => (e) => set({ [key]: e.target.value });
  const pickOccasion = (o) => set({ occasion: o.key, gift_day: o.suggested_gift_day || f.gift_day });
  return html`<div class="setup-box">
    <${Field} label="Name" error=${show('name')}>
      <input type="text" maxlength="60" placeholder=${t('4th Floor Weinstein')} value=${f.name} onInput=${value('name')} />
    </${Field}>
    <${OccasionPicker} occasions=${meta.occasions} value=${f.occasion} today=${today} onPick=${pickOccasion} />
    ${show('occasion') && html`<p class="field-error">${show('occasion')}</p>`}
    ${f.occasion === 'custom' && html`<${Field} label="Occasion name (optional)" error=${show('custom')}>
      <input type="text" maxlength="40" placeholder=${t("Mia's farewell")} value=${f.custom} onInput=${value('custom')} />
    </${Field}>`}
    <${Field} label="Gift day" error=${show('gift_day')}>
      <input type="date" min=${addDays(today, 1)} value=${f.gift_day} onInput=${value('gift_day')} />
    </${Field}>
    ${createWarnings(f, today).map((w) => html`<p key=${w} class="hint">${w}</p>`)}
    <${NoticeLine} />
  </div>`;
}

// Three gold tickets fanned out, and a plain envelope.
const TicketsArt = () => html`<svg class="mode__art" viewBox="0 0 64 48" aria-hidden="true"><defs><linearGradient id="modeTicket" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#FFF1C2"></stop><stop offset=".55" stop-color="#F6C258"></stop><stop offset="1" stop-color="#DB922D"></stop></linearGradient></defs>
  <rect x="6" y="10" width="22" height="30" rx="4" fill="url(#modeTicket)" transform="rotate(-14 17 25)"></rect>
  <rect x="21" y="7" width="22" height="30" rx="4" fill="url(#modeTicket)"></rect>
  <rect x="36" y="10" width="22" height="30" rx="4" fill="url(#modeTicket)" transform="rotate(14 47 25)"></rect></svg>`;
const EnvelopeArt = () => html`<svg class="mode__art" viewBox="0 0 64 48" aria-hidden="true">
  <rect x="12" y="10" width="40" height="28" rx="5" fill="none" stroke="#B3B8DE" stroke-width="2"></rect>
  <path d="m13 12 19 14 19-14" fill="none" stroke="#B3B8DE" stroke-width="2" stroke-linejoin="round"></path></svg>`;

const MODES = [
  ['lucky', 'Lucky Draw', 'Everyone picks a gift ticket. Budgets start at the smallest amount, and a few lucky tickets go higher.', TicketsArt],
  ['classic', 'Classic', 'Everyone gives the same amount. Simple and sweet.', EnvelopeArt],
];

export function BudgetStep({ f, set, meta, limits, errors, show }) {
  return html`<${OptionCards} name="mode" label="Budget" value=${f.mode} options=${MODES} onChange=${(mode) => set({ mode })} />
    <div class="setup-box">
      ${f.mode === 'lucky'
        ? html`<${Stepper} id="floor" label="Smallest budget" what="the smallest budget" value=${f.floor}
            min=${limits.floorMin} max=${limits.floorMax} error=${show('floor')} onChange=${(floor) => set({ floor })} />
          <p class="setup-box__help">${t('Anywhere from ${min} to ${max}. Friends pick privately how high the tickets can go.',
            { min: limits.floorMin, max: limits.floorMax })}</p>
          <${LadderPreview} floor=${f.floor} meta=${meta} tops=${f.tops} error=${errors.tops} onTops=${(tops) => set({ tops })} />`
        : html`<${Stepper} id="classic" label="Everyone gives" what="the amount" value=${f.classic}
            min=${limits.classicMin} max=${limits.classicMax} error=${show('classic')} onChange=${(classic) => set({ classic })} />
          <p class="setup-box__help">${t('Anywhere from ${min} to ${max}.', { min: limits.classicMin, max: limits.classicMax })}</p>`}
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
    <label class=${f.takesPart ? 'mode is-on' : 'mode'}>
      <input type="checkbox" checked=${f.takesPart} onChange=${(e) => set({ takesPart: e.target.checked })} />
      <span class="radio radio--square" aria-hidden="true"></span>
      <span class="mode__text"><span class="mode__name">${t("I'm taking part too")}</span>
        <span class="mode__help">${t('You chat with Lofi and get a mystery friend, like everyone else.')}</span></span>
    </label>
    <p class="night-note">${t('Dates use your time zone: {zone}.', { zone })}</p>`;
}
