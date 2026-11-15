// Home's pieces: the next occasion, one campfire row, and the decorative eggs on the signed-out
// campfire (nothing there is anyone's real progress).
import { html } from '../ui.js';
import { formatDay, todayISO, untilText } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import { nextOccasion, occasionShort, occasionText } from '../lib/occasions.js';
import { Link } from './shared.js';
import { CalendarIcon, CheckIcon, ChevronIcon, FlameIcon, PawIcon } from './icons.js';

// A campfire with friends at every stage, for the signed-out picture.
export const SAMPLE_SEATS = (() => {
  const seats = Array.from({ length: 16 }, () => null);
  [[1, 'ready'], [4, 'hairline'], [13, 'partial'], [15, 'intact'], [11, 'intact'], [7, 'ready'], [9, 'ready']]
    .forEach(([i, state]) => { seats[i] = { kind: 'egg', state, mine: false, fresh: false }; });
  return seats;
})();

// "Next up: Friendsgiving on Thu, Nov 26, in 12 days."
export function NextUp({ meta }) {
  const today = todayISO();
  const next = meta && nextOccasion(meta.occasions, today);
  if (!next) return null;
  const day = next.suggested_gift_day;
  return html`<p class="next-up"><${CalendarIcon} />${t('Next up: {occasion} on {day}, {until}.',
    { occasion: occasionShort(next.label), day: formatDay(day), until: untilText(day, today) })}</p>`;
}

export function FireRow({ x }) {
  const drawn = x.status === 'drawn';
  return html`<${Link} href=${`/x/${x.exchange_id}`} class="fire-row">
    ${drawn
      ? html`<span class="fire-row__thumb fire-row__thumb--drawn" aria-hidden="true"><${PawIcon} /></span>`
      : html`<span class="fire-row__thumb" aria-hidden="true"><img src="/static/img/campfire/scene-wave.jpg" alt="" /></span>`}
    <span class="fire-row__main">
      <span class="fire-row__name">${x.name}</span>
      <span class="fire-row__meta">${t('{occasion}, {day}', { occasion: occasionText(x.occasion_label), day: formatDay(x.gift_day) })}</span>
      <span class=${drawn ? 'fire-row__state state-drawn' : 'fire-row__state state-open'}>
        ${drawn ? html`<${CheckIcon} />${t('Names drawn')}` : html`<${FlameIcon} />${t('Gathering friends')}`}
        ${x.role === 'organizer' && html`<span class="host-tag">${t('Host')}</span>`}
      </span>
    </span>
    <${ChevronIcon} />
  </${Link}>`;
}
