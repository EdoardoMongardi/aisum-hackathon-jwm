// The answer controls for one quiz question, by kind (Q1). Every step can be skipped (Q5);
// skipping sends answer null. Typing boxes carry the notice line (A2).
import { html, useState } from '../ui.js';
import { addDays, formatDay, todayISO } from '../lib/dates.js';
import { NoticeLine } from './notice.js';

const MBTI = ['INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP',
  'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP'];
const ZODIAC = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio',
  'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];

function TextBox({ busy, onSend, placeholder = 'Type your answer', label = 'Your answer', multiline = false }) {
  const [text, setText] = useState('');
  const send = (e) => {
    e.preventDefault();
    if (!busy && text.trim()) onSend(text.trim());
  };
  return html`<form class="typing-box typing" onSubmit=${send}>
    <${NoticeLine} />
    <label class="quiz-answer-label">${label}
      ${multiline
        ? html`<textarea rows="3" maxlength="300" placeholder=${placeholder} value=${text}
            disabled=${busy} onInput=${(e) => setText(e.target.value)}></textarea>`
        : html`<input type="text" maxlength="300" enterkeyhint="send" placeholder=${placeholder} value=${text}
            disabled=${busy} onInput=${(e) => setText(e.target.value)} />`}
    </label>
    <button class="btn btn-primary" type="submit" disabled=${busy || !text.trim()}>Continue</button>
  </form>`;
}

export function ScaleInput({ q, busy, onAnswer }) {
  const [value, setValue] = useState(null);
  const levels = Array.from({ length: 10 }, (_, i) => i + 1);
  return html`<div class="quiz-scale typing-box stack">
    <div class="quiz-scale-ends" id=${`scale-ends-${q.step}`}>
      <p><strong>1</strong> — ${q.low_label}</p>
      <p><strong>10</strong> — ${q.high_label}</p>
    </div>
    <fieldset class="quiz-rating-group" aria-describedby=${`scale-ends-${q.step}`}>
      <legend>Choose a level from 1 to 10</legend>
      <div class="quiz-ratings">
        ${levels.map((level) => html`<label key=${level}
            class=${`quiz-rating ${value === level ? 'is-selected' : ''}`}>
          <input type="radio" name=${`rating-${q.step}`} value=${level}
            aria-label=${`Level ${level} of 10`} checked=${value === level} disabled=${busy}
            onChange=${() => setValue(level)} />
          <span>${level}</span>
        </label>`)}
      </div>
    </fieldset>
    <button class=${`chip ${value === 'depends' ? 'chip-on' : ''}`} type="button"
      aria-pressed=${value === 'depends' ? 'true' : 'false'} disabled=${busy}
      onClick=${() => setValue(value === 'depends' ? null : 'depends')}>Depends</button>
    <button class="btn btn-primary" type="button" disabled=${busy || value === null}
      onClick=${() => onAnswer(value, value === 'depends' ? 'Depends' : `${value} / 10`)}>Continue</button>
  </div>`;
}

function Single({ q, busy, onAnswer }) {
  return html`<div class="stack">
    <div class="answer-grid">
      ${q.choices.map((c) => html`<button key=${c} class="chip" disabled=${busy} onClick=${() => onAnswer(c, c)}>${c}</button>`)}
    </div>
    ${q.allow_free_text && html`<${TextBox} busy=${busy} placeholder="Or say it your way" onSend=${(t) => onAnswer(t, t)} />`}
  </div>`;
}

export function MultiInput({ q, busy, onAnswer }) {
  const [picked, setPicked] = useState([]);
  const [extra, setExtra] = useState('');
  function toggle(c) {
    if (busy) return;
    if (c === q.exclusive_choice) {
      setPicked((p) => p.includes(c) ? [] : [c]);
      setExtra('');
      return;
    }
    setPicked((p) => {
      const next = p.filter((x) => x !== q.exclusive_choice);
      return next.includes(c) ? next.filter((x) => x !== c)
        : q.max_choices && next.length >= q.max_choices ? next : [...next, c];
    });
  }
  function changeExtra(e) {
    setExtra(e.target.value);
    if (e.target.value.trim()) setPicked((p) => p.filter((x) => x !== q.exclusive_choice));
  }
  const all = extra.trim() ? [...picked, extra.trim()] : picked;
  const needsNote = picked.includes('Something else') && !extra.trim();
  return html`<div class="stack">
    <div class="answer-grid">
      ${q.choices.map((c) => html`<button key=${c} type="button" class=${picked.includes(c) ? 'chip chip-on' : 'chip'}
        aria-pressed=${picked.includes(c) ? 'true' : 'false'}
        disabled=${busy || Boolean(q.max_choices && picked.length >= q.max_choices && !picked.includes(c))}
        onClick=${() => toggle(c)}>${c}</button>`)}
    </div>
    ${q.max_choices && html`<p class="hint">${picked.length} of ${q.max_choices} selected</p>`}
    ${q.allow_free_text && html`<div class="typing-box typing">
      <${NoticeLine} />
      <label class="quiz-answer-label">${q.version === 2 ? (q.step === 1 ? 'Anything more specific? A few words is plenty.' : 'Anything else to avoid…') : 'Anything else?'}
        <input type="text" maxlength="300" placeholder=${q.placeholder || 'Add a short note'} value=${extra} disabled=${busy}
          onInput=${changeExtra} />
      </label>
    </div>`}
    <button class="btn btn-primary" type="button" disabled=${busy || !all.length || needsNote}
      onClick=${() => onAnswer(all, all.join(', '))}>Continue</button>
  </div>`;
}

// Q6: keep the group's gift day (answer null) or pick an earlier personal date.
function DateStep({ q, ex, busy, onAnswer }) {
  const tomorrow = addDays(todayISO(), 1);
  const latest = addDays(ex.gift_day, -1);
  const [sooner, setSooner] = useState(false);
  const [day, setDay] = useState('');
  const [keepChosen, setKeepChosen] = useState(false);
  const revised = q.version === 2;
  const ok = day && day >= tomorrow && day <= latest;
  const keep = `Keep ${formatDay(ex.gift_day)}`;
  return html`<div class="stack">
    <div class="answer-grid">
      <button type="button" class=${keepChosen ? 'chip chip-on' : 'chip'} disabled=${busy}
        onClick=${() => { if (revised) { setKeepChosen(true); setSooner(false); } else onAnswer(null, keep); }}
        aria-pressed=${keepChosen ? 'true' : 'false'}>${keep}</button>
      ${latest >= tomorrow && html`<button type="button" class=${sooner ? 'chip chip-on' : 'chip'} disabled=${busy}
        aria-pressed=${sooner ? 'true' : 'false'}
        onClick=${() => { setSooner(true); setKeepChosen(false); }}>I need my gift earlier</button>`}
    </div>
    ${sooner && html`<div class="typing-box typing">
      <${NoticeLine} />
      <label>My gift day
        <input type="date" min=${tomorrow} max=${latest} value=${day} disabled=${busy}
          onInput=${(e) => setDay(e.target.value)} />
      </label>
      <p class="hint">If you choose an earlier date, your giver will see it.</p>
      ${!revised && html`<button class="btn btn-primary" disabled=${busy || !ok} onClick=${() => onAnswer(day, formatDay(day))}>
        ${ok ? `Use ${formatDay(day)}` : 'Pick a date'}
      </button>`}
    </div>`}
    ${revised && html`<button class="btn btn-primary" type="button" disabled=${busy || !(keepChosen || (sooner && ok))}
      onClick=${() => onAnswer(keepChosen ? null : day, keepChosen ? keep : formatDay(day))}>Meet my gift personality</button>`}
  </div>`;
}

// Sends [mbti, zodiac]; "" for one they don't know.
function MbtiZodiac({ busy, onAnswer }) {
  const [mbti, setMbti] = useState('');
  const [sign, setSign] = useState('');
  const shown = [mbti, sign].filter(Boolean).join(' · ');
  return html`<div class="typing-box typing">
      <div class="mbti-row">
        <label>MBTI
          <select value=${mbti} disabled=${busy} onChange=${(e) => setMbti(e.target.value)}>
            <option value="">Not sure</option>
            ${MBTI.map((m) => html`<option key=${m} value=${m}>${m}</option>`)}
          </select>
        </label>
        <label>Zodiac sign
          <select value=${sign} disabled=${busy} onChange=${(e) => setSign(e.target.value)}>
            <option value="">Not sure</option>
            ${ZODIAC.map((z) => html`<option key=${z} value=${z}>${z}</option>`)}
          </select>
        </label>
      </div>
    </div>
    <button type="button" class="btn btn-primary" disabled=${busy || !shown} onClick=${() => onAnswer([mbti, sign], shown)}>That's me</button>`;
}

export function QuizInput({ q, ex, busy, onAnswer }) {
  let body;
  if (q.kind === 'scale') body = html`<${ScaleInput} q=${q} busy=${busy} onAnswer=${onAnswer} />`;
  else if (q.kind === 'single') body = html`<${Single} q=${q} busy=${busy} onAnswer=${onAnswer} />`;
  else if (q.kind === 'multi') body = html`<${MultiInput} q=${q} busy=${busy} onAnswer=${onAnswer} />`;
  else if (q.kind === 'date') body = html`<${DateStep} q=${q} ex=${ex} busy=${busy} onAnswer=${onAnswer} />`;
  else if (q.kind === 'mbti_zodiac') body = html`<${MbtiZodiac} busy=${busy} onAnswer=${onAnswer} />`;
  else body = html`<${TextBox} busy=${busy} placeholder=${q.placeholder || 'Type your answer'}
    label=${q.version === 2 ? 'Your answer — one or two sentences is plenty' : 'Your answer'}
    multiline=${q.version === 2} onSend=${(t) => onAnswer(t, t)} />`;
  return html`<div class="quiz-input stack">
    ${body}
    ${q.kind !== 'date' && html`<button class="btn-link chat-skip" type="button" disabled=${busy} onClick=${() => onAnswer(null, 'Skip')}>Skip</button>`}
  </div>`;
}
