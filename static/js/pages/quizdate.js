// The gift-day check (Q6): keep the group's gift day (answer null) or pick an earlier personal
// date, which the giver will see. The date box shares its box with the notice line (A2). In the
// older eight-step quiz, keeping the day answers straight away.
import { html, useState } from '../ui.js';
import { addDays, formatDay, todayISO } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import { NoticeLine } from './notice.js';
import { Patch, Tick } from './patches.js';
import { goRow } from './quizstage.js';
import { gap } from './sheet.js';

export function DateStep({ q, ex, busy, onAnswer, onMood = null }) {
  const tomorrow = addDays(todayISO(), 1);
  const latest = addDays(ex.gift_day, -1);
  const [sooner, setSooner] = useState(false);
  const [day, setDay] = useState('');
  const [keepChosen, setKeepChosen] = useState(false);
  const revised = q.version === 2;
  const ok = day && day >= tomorrow && day <= latest;
  const canEarlier = latest >= tomorrow;   // an earlier day is tomorrow at the soonest
  const keep = t('Keep {day}', { day: formatDay(ex.gift_day) });   // only shown: keeping the day sends null
  function choose(which) {
    if (busy) return;
    if (which === 'keep' && !revised) {
      onAnswer(null, keep);
      return;
    }
    setKeepChosen(which === 'keep');
    setSooner(which === 'earlier');
    if (onMood) onMood({ picked: true });
  }
  const tile = (which, words, off = false) => {
    const on = which === 'keep' ? keepChosen : sooner;
    return html`<button type="button" class=${`tile tile--wide${on ? ' is-on' : ''}${off ? ' tile--off' : ''}`} disabled=${busy || off}
      aria-pressed=${on ? 'true' : 'false'} onClick=${() => choose(which)}>
      <span class="tile__pic"><${Patch} art=${which} /><${Tick} /></span><span class="tile__words">${words}</span>
    </button>`;
  };
  return html`<div class="lc-date">
    <div class="tiles" role="group" aria-label=${t('Your gift day')}>
      ${tile('keep', keep)}
      ${tile('earlier', t('I need my gift earlier'), !canEarlier)}
    </div>
    ${!canEarlier && html`<p class="hint lc-date__none">${gap(t("The gift day is {day}, so there's no earlier day to pick. If that day doesn't work, tell {who}.",
      { day: formatDay(ex.gift_day), who: ex.is_organizer ? t('the group') : ex.organizer_first_name }))}</p>`}
    ${sooner && html`<div class="compose">
      <label class="compose__label" for="quiz-day">${t('My gift day')}</label>
      <input type="date" id="quiz-day" class="input" min=${tomorrow} max=${latest} value=${day} disabled=${busy}
        onInput=${(e) => setDay(e.target.value)} />
      ${!revised && html`<p class="hint">${t('If you choose an earlier date, your giver will see it.')}</p>`}
      <${NoticeLine} />
    </div>`}
    ${!revised && sooner && goRow(html`<button type="button" class="btn btn--ember" disabled=${busy || !ok}
      onClick=${() => onAnswer(day, formatDay(day))}>${ok ? t('Use {day}', { day: formatDay(day) }) : t('Pick a date')}</button>`)}
    ${revised && goRow(html`<button type="button" class="btn btn--ember" disabled=${busy || !(keepChosen || (sooner && ok))}
      onClick=${() => onAnswer(keepChosen ? null : day, keepChosen ? keep : formatDay(day))}>${t('Meet my gift personality')}</button>`)}
  </div>`;
}
