// Picture choices (Q1): each fixed choice wears its felt patch, and the words sent stay the same.
// A pick bounces and its patch tilts; with a limit (two interests) a further tap shakes "no"
// instead. "No restrictions" stands on its own, and a red sign draws itself over each thing Lofi
// should avoid. The short note shares its box with the notice line (A2).
import { html, useState } from '../ui.js';
import { play } from '../lib/sound.js';
import { isZh, t, tn } from '../lib/i18n.js';
import { NoticeLine } from './notice.js';
import { NoSign, Patch, Tick, artFor } from './patches.js';
import { goRow } from './quizstage.js';

const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six'];
const flip = (ab) => (ab === 'A' ? 'B' : 'A');

function noteLabel(q, picked) {
  if (q.version !== 2) return t('Anything else?');
  if (q.exclusive_choice) {
    return t('Something specific? Name the ingredient, material or category. No personal or medical explanation needed.');
  }
  return picked.includes('Something else') ? t("What's the something else? A few words is plenty.")
    : t('Anything more specific? A few words is plenty.');
}

// The chat bubble shows the picks in the reader's words; the typed note stays as typed.
const shownAs = (picked, note) => [...picked.map((c) => t(c)), ...(note ? [note] : [])].join(isZh() ? '、' : ', ');

export function MultiInput({ q, busy, onAnswer, onMood = null, skip = null }) {
  const [picked, setPicked] = useState([]);
  const [extra, setExtra] = useState('');
  const [bounce, setBounce] = useState({});   // choice -> 'A' | 'B': each tap restarts its bounce
  const [nope, setNope] = useState(null);     // [choice, 'A' | 'B']: the shake when the set is full
  const only = q.exclusive_choice;
  const avoid = Boolean(only);
  const max = q.max_choices || 0;
  const tell = (next) => {
    if (onMood) onMood({ picked: next.length > 0, joy: max ? next.length >= max : Boolean(only) && next.includes(only) });
  };

  function toggle(c) {
    if (busy) return;
    let next;
    if (c === only) {
      next = picked.includes(c) ? [] : [c];
      setExtra('');
    } else {
      const rest = picked.filter((x) => x !== only);
      if (rest.includes(c)) next = rest.filter((x) => x !== c);
      else if (max && rest.length >= max) {
        setNope([c, flip(nope && nope[1])]);
        setBounce((b) => ({ ...b, [c]: null }));
        play('nope');
        return;
      } else next = [...rest, c];
    }
    play(next.includes(c) ? 'pick' : 'unpick', { n: next.length });   // each further pick pops a little higher
    setPicked(next);
    setBounce((b) => ({ ...b, [c]: flip(b[c]) }));
    setNope(null);
    tell(next);
  }
  function changeExtra(e) {
    setExtra(e.target.value);
    if (e.target.value.trim() && picked.includes(only)) {
      const next = picked.filter((x) => x !== only);
      setPicked(next);
      tell(next);
    }
  }

  const count = picked.filter((x) => x !== only).length;
  const full = Boolean(max) && count >= max;
  const all = extra.trim() ? [...picked, extra.trim()] : picked;
  const needsNote = picked.includes('Something else') && !extra.trim();
  // On screen, hyphens never break ("size-dependent" stays whole); the words sent are unchanged.
  const tile = (c) => {
    const on = picked.includes(c);
    const blocked = full && !on && c !== only;
    const sign = avoid && c !== only;   // things to avoid get the red sign, the rest a tick
    const kind = c === only ? 'tile tile--wide tile--ok' : sign ? 'tile tile--avoid' : 'tile';
    const motion = nope && nope[0] === c ? `nope${nope[1]}` : bounce[c] ? `jelly${bounce[c]}` : '';
    return html`<button key=${c} type="button" class=${[kind, on && 'is-on', blocked && 'is-dim', motion].filter(Boolean).join(' ')}
      aria-pressed=${on ? 'true' : 'false'} aria-disabled=${busy || blocked} onClick=${() => toggle(c)}>
      <span class="tile__pic"><${Patch} art=${artFor(c, avoid)} />${sign ? html`<${NoSign} />` : html`<${Tick} />`}</span>
      <span class="tile__words">${t(c).replace(/-/g, '‑')}${c === 'No restrictions' && html`<span class="tile__sub">${t('Lofi can look anywhere')}</span>`}</span>
    </button>`;
  };

  let counter = '';
  if (max) {
    counter = nope ? t("That's {count} already. Untick one to swap it in.", { count: NUMBERS[max] || max })
      : t('{count} of {max} picked', { count, max });
  } else if (only) {
    counter = picked.includes(only) ? t('{choice}. Lofi can look anywhere.', { choice: t(only) })
      : count ? tn(count, 'Lofi will steer clear of {n} thing', 'Lofi will steer clear of {n} things') : t('Nothing picked yet');
  }
  const noteId = `quiz-note-${q.step}`;
  return html`<div class="lc-picks">
    <div class=${avoid ? 'tiles tiles--avoid' : 'tiles'} role="group" aria-label=${q.title || q.text}>
      ${q.choices.filter((c) => c !== only).map(tile)}
    </div>
    ${only && q.choices.includes(only) && html`<p class="or-line">${t('or')}</p><div class="tiles">${tile(only)}</div>`}
    ${counter && html`<p class=${nope ? 'counter is-warn' : 'counter'} aria-live="polite">${counter}</p>`}
    ${q.allow_free_text && html`<div class="compose">
      <label class="compose__label" for=${noteId}>${noteLabel(q, picked)}</label>
      <input id=${noteId} class="input" type="text" maxlength="300" placeholder=${q.placeholder || t('Add a short note')}
        value=${extra} disabled=${busy} onInput=${changeExtra} />
      <${NoticeLine} />
    </div>`}
    ${goRow(html`<button type="button" class="btn btn--ember" disabled=${busy || !all.length || needsNote}
      onClick=${() => onAnswer(all, shownAs(picked, extra.trim()))}>${t('Continue')}</button>`, skip)}
  </div>`;
}
