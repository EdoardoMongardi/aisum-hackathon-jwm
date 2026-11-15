import { html } from '../ui.js';
import { ladderName, t } from '../lib/i18n.js';

const ORDER = ['chill', 'spicy', 'wild'];
const LABEL = { chill: 'Chill', spicy: 'Spicy', wild: 'Wild' };

function asVote(v) {
  const s = v || {};
  return { chill: Boolean(s.chill), spicy: Boolean(s.spicy), wild: Boolean(s.wild) };
}

export function LadderPicker({ ladders, value, onChange, floor }) {
  if (!ladders) return null;
  const readOnly = typeof onChange !== 'function';
  const vote = asVote(value);
  const range = (key) => (floor != null ? `$${floor}–$${ladders[key]}` : t('up to ${amount}', { amount: ladders[key] }));
  const keys = ORDER.filter((k) => ladders[k] != null);
  return html`
    <div class="ladders" role="group"
      aria-label=${readOnly ? t('The three ladders') : t('Tap every ladder you are OK with')}>
      ${keys.map((k) => {
        const on = vote[k];
        const inner = html`
          <span class="ladder__name">${ladderName(k, LABEL[k])}</span>
          <span class="ladder__range">${range(k)}</span>
          ${readOnly ? null : html`<span class="ladder__tick" aria-hidden="true">${on ? '✓' : ''}</span>`}`;
        return readOnly
          ? html`<div key=${k} class=${`ladder ladder--${k}`}>${inner}</div>`
          : html`<button key=${k} type="button" class=${`ladder ladder--${k} ${on ? 'is-on' : ''}`}
              aria-pressed=${on ? 'true' : 'false'} onClick=${() => onChange({ ...vote, [k]: !on })}>
              ${inner}</button>`;
      })}
      ${readOnly ? null : html`<p class="ladders__note">${t('Only you see your taps. Ticking none is fine.')}</p>`}
    </div>`;
}
