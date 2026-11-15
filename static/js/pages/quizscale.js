// The 1 to 10 scenarios as a warmth bar (Q1). Nothing is chosen until you touch it; then the
// glow fills to your level, a numbered thumb pops there, and the line under it says where you
// lean. Depends is its own answer and clears the bar. The ten levels are real radio buttons,
// so a keyboard's arrow keys work too.
import { html, useState } from '../ui.js';
import { MOUSE } from '../lib/pointer.js';
import { play } from '../lib/sound.js';
import { t } from '../lib/i18n.js';
import { goRow } from './quizstage.js';

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const lower = (words) => (words ? words.charAt(0).toLowerCase() + words.slice(1) : '');

function leanLine(q, value) {
  if (value === 'depends') return t('Depends is a perfectly good answer.');
  if (value === null) return t('{tap} where you lean. Nothing is picked until you do.', { tap: MOUSE ? 'Click' : 'Tap' });
  if (value <= 4) return t('Leaning toward: {side}', { side: lower(q.low_label) });
  if (value <= 6) return t('Right around the middle');
  return t('Leaning toward: {side}', { side: lower(q.high_label) });
}

export function ScaleInput({ q, busy, onAnswer, onMood = null, skip = null }) {
  const [value, setValue] = useState(null);
  const [pop, setPop] = useState('A');   // A and B restart the thumb's pop on every pick
  const ends = `scale-ends-${q.step}`;
  function pick(next) {
    if (busy) return;
    play(typeof next === 'number' ? 'level' : next ? 'pick' : 'unpick', { level: next });   // the note rises with the level
    setValue(next);
    setPop((p) => (p === 'A' ? 'B' : 'A'));
    if (onMood) onMood({ picked: next !== null });
  }
  const level = typeof value === 'number' ? value : null;
  const at = level ? `${(level - 0.5) * 10}%` : '0%';
  return html`<div class="lc-scale">
    <div class="ends" id=${ends}>
      <p><b>1</b>${q.low_label}</p>
      <p><b>10</b>${q.high_label}</p>
    </div>
    <fieldset class="warmth" aria-describedby=${ends}>
      <legend class="sr-only">${t('Choose a level from 1 to 10')}</legend>
      <div class="warmth__track"><span class="warmth__fill" style=${`width:${at}`}></span></div>
      <div class="warmth__dots" aria-hidden="true">${LEVELS.map((n) => html`<i key=${n}></i>`)}</div>
      ${level && html`<span class=${`warmth__thumb pop${pop}`} style=${`left:${at}`} aria-hidden="true">${level}</span>`}
      <div class="warmth__hits">
        ${LEVELS.map((n) => html`<label key=${n} class="warmth__hit">
          <input type="radio" name=${`rating-${q.step}`} value=${n} aria-label=${t('Level {n} of 10', { n })}
            checked=${value === n} disabled=${busy} onChange=${() => pick(n)} />
        </label>`)}
      </div>
    </fieldset>
    <p class="warmth__lean" aria-live="polite">${leanLine(q, value)}</p>
    <div class="key-row">
      <button type="button" class=${value === 'depends' ? 'pill-btn is-on' : 'pill-btn'}
        aria-pressed=${value === 'depends' ? 'true' : 'false'} disabled=${busy}
        onClick=${() => pick(value === 'depends' ? null : 'depends')}>${t('Depends')}</button>
    </div>
    ${goRow(html`<button type="button" class="btn btn--ember" disabled=${busy || value === null}
      onClick=${() => onAnswer(value, value === 'depends' ? t('Depends') : `${value} / 10`)}>${t('Continue')}</button>`, skip)}
  </div>`;
}
