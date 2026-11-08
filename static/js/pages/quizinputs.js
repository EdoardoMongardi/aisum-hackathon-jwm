// The answer controls for one quiz question, by kind (Q1). Every step can be skipped (Q5);
// skipping sends answer null. Typing boxes carry the notice line (A2).
import { html, useState } from '../ui.js';
import { addDays, formatDay, todayISO } from '../lib/dates.js';
import { NoticeLine } from './notice.js';

const MBTI = ['INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP',
  'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP'];
const ZODIAC = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio',
  'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];

function TextBox({ busy, onSend, label = 'Or say it your way' }) {
  const [text, setText] = useState('');
  const send = (e) => {
    e.preventDefault();
    if (text.trim()) onSend(text.trim());
  };
  return html`<form class="typing-box typing" onSubmit=${send}>
    <label for="lofi-answer">${label}</label>
    <div class="typing-row">
      <input type="text" id="lofi-answer" maxlength="200" enterkeyhint="send" placeholder="Type here…" value=${text}
        disabled=${busy} onInput=${(e) => setText(e.target.value)} />
      <button class="btn btn-primary" type="submit" disabled=${busy || !text.trim()}>Send</button>
    </div>
    <${NoticeLine} />
  </form>`;
}

function Single({ q, busy, onAnswer }) {
  return html`<div class="answer-grid">
      ${q.choices.map((c) => html`<button key=${c} type="button" class="chip" disabled=${busy} onClick=${() => onAnswer(c, c)}>${c}</button>`)}
    </div>
    ${q.allow_free_text && html`<${TextBox} busy=${busy} onSend=${(t) => onAnswer(t, t)} />`}`;
}

function Multi({ q, busy, onAnswer }) {
  const [picked, setPicked] = useState([]);
  const [extra, setExtra] = useState('');
  const toggle = (c) => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  const all = extra.trim() ? [...picked, extra.trim()] : picked;
  return html`<div class="answer-grid">
      ${q.choices.map((c) => html`<button key=${c} type="button" class=${picked.includes(c) ? 'chip chip-on' : 'chip'}
        aria-pressed=${picked.includes(c) ? 'true' : 'false'} disabled=${busy} onClick=${() => toggle(c)}>${c}</button>`)}
    </div>
    ${q.allow_free_text && html`<div class="typing-box typing">
      <label>Anything else?
        <input type="text" maxlength="200" placeholder="Favorite shows, music, foods…" value=${extra} disabled=${busy}
          onInput=${(e) => setExtra(e.target.value)} />
      </label>
      <${NoticeLine} />
    </div>`}
    <button type="button" class="btn btn-primary" disabled=${busy || !all.length} onClick=${() => onAnswer(all, all.join(', '))}>That's me</button>`;
}

// Q6: keep the group's gift day (answer null) or pick an earlier personal date.
function DateStep({ ex, busy, onAnswer }) {
  const tomorrow = addDays(todayISO(), 1);
  const latest = addDays(ex.gift_day, -1);
  const [sooner, setSooner] = useState(false);
  const [day, setDay] = useState('');
  const ok = day && day >= tomorrow && day <= latest;
  const keep = `Keep ${formatDay(ex.gift_day)}`;
  return html`<div class="answer-grid">
      <button type="button" class="chip" disabled=${busy} onClick=${() => onAnswer(null, keep)}>${keep}</button>
      ${latest >= tomorrow && html`<button type="button" class=${sooner ? 'chip chip-on' : 'chip'} disabled=${busy}
        onClick=${() => setSooner(true)}>I need it sooner</button>`}
    </div>
    ${sooner && html`<div class="typing-box typing">
      <label>My gift day
        <input type="date" min=${tomorrow} max=${latest} value=${day} disabled=${busy}
          onInput=${(e) => setDay(e.target.value)} />
      </label>
      <p class="hint">Your giver will see this date, not why.</p>
      <button type="button" class="btn btn-primary" disabled=${busy || !ok} onClick=${() => onAnswer(day, formatDay(day))}>
        ${ok ? `Use ${formatDay(day)}` : 'Pick a date'}
      </button>
      <${NoticeLine} />
    </div>`}`;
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
  if (q.kind === 'single') body = html`<${Single} q=${q} busy=${busy} onAnswer=${onAnswer} />`;
  else if (q.kind === 'multi') body = html`<${Multi} q=${q} busy=${busy} onAnswer=${onAnswer} />`;
  else if (q.kind === 'date') body = html`<${DateStep} ex=${ex} busy=${busy} onAnswer=${onAnswer} />`;
  else if (q.kind === 'mbti_zodiac') body = html`<${MbtiZodiac} busy=${busy} onAnswer=${onAnswer} />`;
  else body = html`<${TextBox} busy=${busy} label="Your answer" onSend=${(t) => onAnswer(t, t)} />`;
  return html`<div class="quiz-input">
    ${body}
    ${q.kind !== 'date' && html`<button type="button" class="btn-link chat-skip" disabled=${busy}
      onClick=${() => onAnswer(null, 'Skip')}>Skip this one</button>`}
  </div>`;
}
