// The gift-day check (Q6): keep the group's gift day (answer null) or pick an earlier personal
// date, which the giver will see. The date box shares its box with the notice line (A2). In the
// older eight-step quiz, keeping the day answers straight away.
import { html, useState } from '../ui.js';
import { addDays, formatDay, todayISO } from '../lib/dates.js';
import { NoticeLine } from './notice.js';
import { Patch, Tick } from './patches.js';
import { goRow } from './quizstage.js';

export function DateStep({ q, ex, busy, onAnswer, onMood = null }) {
  const tomorrow = addDays(todayISO(), 1);
  const latest = addDays(ex.gift_day, -1);
  const [sooner, setSooner] = useState(false);
  const [day, setDay] = useState('');
  const [keepChosen, setKeepChosen] = useState(false);
  const revised = q.version === 2;
  const ok = day && day >= tomorrow && day <= latest;
  const keep = `Keep ${formatDay(ex.gift_day)}`;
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
  const tile = (which, words) => {
    const on = which === 'keep' ? keepChosen : sooner;
    return html`<button type="button" class=${on ? 'tile tile--wide is-on' : 'tile tile--wide'} disabled=${busy}
      aria-pressed=${on ? 'true' : 'false'} onClick=${() => choose(which)}>
      <span class="tile__pic"><${Patch} art=${which} /><${Tick} /></span><span class="tile__words">${words}</span>
    </button>`;
  };
  return html`<div class="lc-date">
    <div class="tiles" role="group" aria-label="Your gift day">
      ${tile('keep', keep)}
      ${latest >= tomorrow && tile('earlier', 'I need my gift earlier')}
    </div>
    ${sooner && html`<div class="compose">
      <label class="compose__label" for="quiz-day">My gift day</label>
      <input type="date" id="quiz-day" class="input" min=${tomorrow} max=${latest} value=${day} disabled=${busy}
        onInput=${(e) => setDay(e.target.value)} />
      ${!revised && html`<p class="hint">If you choose an earlier date, your giver will see it.</p>`}
      <${NoticeLine} />
    </div>`}
    ${!revised && sooner && goRow(html`<button type="button" class="btn btn--ember" disabled=${busy || !ok}
      onClick=${() => onAnswer(day, formatDay(day))}>${ok ? `Use ${formatDay(day)}` : 'Pick a date'}</button>`)}
    ${revised && goRow(html`<button type="button" class="btn btn--ember" disabled=${busy || !(keepChosen || (sooner && ok))}
      onClick=${() => onAnswer(keepChosen ? null : day, keepChosen ? keep : formatDay(day))}>Meet my gift personality</button>`)}
  </div>`;
}
