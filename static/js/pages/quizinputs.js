// The answer controls for one quiz question, by kind (Q1). Every step but the gift day can be
// skipped (Q5); skipping sends answer null. Typing boxes carry the notice line (A2). The picture
// choices, the warmth bar and the gift-day check have their own files.
import { html, useState } from '../ui.js';
import { t, zodiacName } from '../lib/i18n.js';
import { NoticeLine } from './notice.js';
import { MultiInput } from './quizpicks.js';
import { ScaleInput } from './quizscale.js';
import { DateStep } from './quizdate.js';
import { goRow } from './quizstage.js';

export { MultiInput, ScaleInput };

const MBTI = ['INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP',
  'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP'];
const ZODIAC = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio',
  'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];

function TextBox({ busy, onSend, id, placeholder = t('Type your answer'), label = t('Your answer'), multiline = false, skip = null }) {
  const [text, setText] = useState('');
  const send = (e) => {
    e.preventDefault();
    if (!busy && text.trim()) onSend(text.trim());
  };
  return html`<form class="lc-text" onSubmit=${send}>
    <div class="compose">
      <label class="compose__label" for=${id}>${label}</label>
      ${multiline
        ? html`<textarea id=${id} class="input" rows="3" maxlength="300" placeholder=${placeholder} value=${text}
            disabled=${busy} onInput=${(e) => setText(e.target.value)}></textarea>`
        : html`<input id=${id} class="input" type="text" maxlength="300" enterkeyhint="send" placeholder=${placeholder}
            value=${text} disabled=${busy} onInput=${(e) => setText(e.target.value)} />`}
      <${NoticeLine} />
    </div>
    ${goRow(html`<button class="btn btn--ember" type="submit" disabled=${busy || !text.trim()}>${t('Continue')}</button>`, skip)}
  </form>`;
}

// One tap answers (the older quiz's single choices), or say it in your own words. The page shows
// a choice in the reader's words and sends its English value.
function Single({ q, busy, onAnswer, skip }) {
  return html`<div class="lc-single">
    <div class="tiles tiles--words" role="group" aria-label=${q.text}>
      ${q.choices.map((c) => html`<button key=${c} type="button" class="tile tile--word" disabled=${busy}
        onClick=${() => onAnswer(c, t(c))}>${t(c)}</button>`)}
    </div>
    ${q.allow_free_text
      ? html`<${TextBox} busy=${busy} id=${`quiz-own-${q.step}`} placeholder=${t('Or say it your way')} skip=${skip}
          onSend=${(own) => onAnswer(own, own)} />`
      : goRow(null, skip)}
  </div>`;
}

// Sends [mbti, zodiac]; "" for one they don't know.
function MbtiZodiac({ busy, onAnswer, onMood, skip }) {
  const [mbti, setMbti] = useState('');
  const [sign, setSign] = useState('');
  const shown = [mbti, sign && zodiacName(sign)].filter(Boolean).join(' · ');
  const pick = (set, other) => (e) => {
    set(e.target.value);
    if (onMood) onMood({ picked: Boolean(e.target.value || other) });
  };
  return html`<div class="lc-cosmic">
    <div class="compose lc-pair">
      <label>MBTI
        <select class="input" value=${mbti} disabled=${busy} onChange=${pick(setMbti, sign)}>
          <option value="">${t('Not sure')}</option>
          ${MBTI.map((m) => html`<option key=${m} value=${m}>${m}</option>`)}
        </select>
      </label>
      <label>${t('Zodiac sign')}
        <select class="input" value=${sign} disabled=${busy} onChange=${pick(setSign, mbti)}>
          <option value="">${t('Not sure')}</option>
          ${ZODIAC.map((z) => html`<option key=${z} value=${z}>${zodiacName(z)}</option>`)}
        </select>
      </label>
    </div>
    ${goRow(html`<button type="button" class="btn btn--ember" disabled=${busy || !shown}
      onClick=${() => onAnswer([mbti, sign], shown)}>${t("That's me")}</button>`, skip)}
  </div>`;
}

const KINDS = { scale: ScaleInput, single: Single, multi: MultiInput, date: DateStep, mbti_zodiac: MbtiZodiac };

// onMood({ picked, joy }) tells the chat how Lofi should react to each tap.
export function QuizInput({ q, ex, busy, onAnswer, onMood = null }) {
  const skip = q.kind !== 'date' && html`<button class="btn btn--quiet lc-skip" type="button" disabled=${busy}
    onClick=${() => onAnswer(null, t('Skip'))}>${t('Skip this one')}</button>`;
  const Kind = KINDS[q.kind];
  const body = Kind
    ? html`<${Kind} q=${q} ex=${ex} busy=${busy} onAnswer=${onAnswer} onMood=${onMood} skip=${skip} />`
    : html`<${TextBox} busy=${busy} id=${`quiz-text-${q.step}`} placeholder=${q.placeholder || t('Type your answer')}
        multiline=${q.version === 2} skip=${skip} onSend=${(own) => onAnswer(own, own)} />`;
  return html`<div class="answers quiz-input">${body}</div>`;
}
