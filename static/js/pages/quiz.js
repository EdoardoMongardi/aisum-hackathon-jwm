// Lofi's questionnaire, face to face by the fire, one question at a time (Q1). The server keeps
// every answer, so a refresh resumes at its current step without a new model call. The
// introduction is Lofi's last welcome line by the fire (lib/campfire.js), so here he just asks.
// Your last answer stays as a chat bubble under his question. In Lucky Draw the budget pick
// comes right before the gift day.
import { html, useEffect, useRef, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { MOUSE } from '../lib/pointer.js';
import { t } from '../lib/i18n.js';
import { ErrorBox, Loading } from './shared.js';
import { QuizInput } from './quizinputs.js';

// A Chinese date in Lofi's question ("11月27日 周五") never breaks across two lines.
const ZH_DATE = /(\d{1,2}月\d{1,2}日(?: 周[一二三四五六日])?)/;
function keepDates(text) {
  const parts = String(text ?? '').split(ZH_DATE);
  return parts.length < 2 ? text : parts.map((part, i) => (i % 2 ? html`<span class="nowrap">${part}</span>` : part));
}
import { ChatShell } from './chat.js';
import { BudgetQuestion } from './vote.js';
import { JustForYou, Paws } from './patches.js';
import { useMood } from './quizstage.js';

const TAP = MOUSE ? 'Click' : 'Tap';

function helpFor(q) {
  // The avoid list's note box says the rest ("name the ingredient, material or category").
  if (q.version === 2 && q.exclusive_choice) {
    return t('Choose any that apply, or “{choice}” on its own.', { choice: t(q.exclusive_choice) });
  }
  if (q.help_text) return q.help_text;
  if (q.kind === 'single') {
    return q.allow_free_text ? t('{tap} one, or tell me in your own words.', { tap: TAP }) : t('{tap} one.', { tap: TAP });
  }
  if (q.kind === 'multi') return t('{tap} any that fit.', { tap: TAP });
  if (q.kind === 'mbti_zodiac') return t("Pick what you know. It's fine to skip.");
  if (q.kind === 'text') return t('Type it in your own words.');
  return '';
}

// The one question Lofi writes himself: step 13 (step 6 in the older eight-step quiz).
const isFollowUp = (q) => q.kind === 'text' && q.step === (q.version === 2 ? 13 : 6);
const timeLeft = (q) => (q.step >= q.total - 1 ? t('almost done') : t('about {n} minutes', { n: q.estimated_minutes || 2 }));

export function Quiz({ ex, onDone, onEx, onBack }) {
  const path = `/api/exchanges/${ex.exchange_id}/quiz`;
  const [question, setQuestion] = useState(null);
  const [chat, setChat] = useState([]);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);   // the save is taking a moment: show Lofi thinking
  const [error, setError] = useState(null);
  const requestId = useRef(0);
  const submitting = useRef(false);
  const budgetFirst = ex.budget.mode === 'lucky' && ex.me.vote == null && question && question.kind === 'date' && !busy;
  const [mood, tell] = useMood(budgetFirst ? 'budget' : question ? `${question.version || 1}:${question.step}` : 'none',
    budgetFirst ? 'gift' : 'question');

  function apply(out) {
    if (out.card) onDone(out.card);
    else setQuestion(out.question);
  }

  function load() {
    setError(null);
    const id = ++requestId.current;
    api.post(path, { step: 0, answer: null, version: 2 }).then(
      (out) => { if (id === requestId.current) apply(out); },
      (err) => { if (id === requestId.current) setError(err); });
  }
  useEffect(() => {
    load();
    return () => { requestId.current += 1; };
  }, [path]);

  useEffect(() => {
    if (question) window.scrollTo(0, 0);
  }, [question && question.step]);

  async function answer(value, shown) {
    if (submitting.current || !question) return;
    submitting.current = true;
    const id = ++requestId.current;
    const asked = question;
    setBusy(true);
    setSlow(false);
    setError(null);
    setChat((c) => [...c, { who: 'lofi', text: asked.text, final: asked.step === asked.total, mine: isFollowUp(asked) },
      { who: 'me', text: shown }]);
    // A quick save goes straight to the next question; only a slow one shows the new bubbles
    // and Lofi thinking, so the page never jumps twice.
    const wait = setTimeout(() => { if (id === requestId.current) setSlow(true); }, 350);
    // Keep the controls mounted while saving so a failed request preserves typed text.
    try {
      const out = await api.post(path, { step: asked.step, answer: value, version: asked.version || 1 });
      if (id !== requestId.current) return;
      if (out.card) track('quiz_finished', ex.exchange_id);
      apply(out);
    } catch (e) {
      if (id !== requestId.current) return;
      setChat((c) => c.slice(0, -2));
      setQuestion(asked);
      setError(e);
    } finally {
      clearTimeout(wait);
      submitting.current = false;
      if (id === requestId.current) setBusy(false);
    }
  }

  if (budgetFirst) {
    return html`<${ChatShell} ex=${ex} step=${question.step} total=${question.total} left=${t('two little things left')}
      onBack=${onBack} mood=${mood}>
      <div class="lc-chat"><${BudgetQuestion} ex=${ex} inChat=${true} onSaved=${onEx} onMood=${tell} /></div>
    </${ChatShell}>`;
  }
  const thinking = busy && slow;
  const recent = (busy && !slow ? chat.slice(0, -2) : chat).slice(-2);
  const finalizing = busy && chat[chat.length - 2]?.final;
  const help = question ? helpFor(question) : '';
  const joyable = Boolean(question && question.kind === 'multi' && (question.max_choices || question.exclusive_choice));
  return html`<${ChatShell} ex=${ex} step=${question ? question.step : 0} total=${question ? question.total : 0}
    label=${t('Chat with Lofi')} left=${question ? timeLeft(question) : ''} onBack=${onBack} mood=${mood} joyable=${joyable}>
    <div class=${`lc-chat${thinking ? ' is-busy' : ''}${thinking && finalizing ? ' is-final' : ''}`}>
      ${recent.length > 0 && html`<div class="history">
        ${recent.map((m, i) => (m.who === 'lofi'
          ? html`<div key=${i} class="bub bub--lofi">${m.mine && html`<${JustForYou} />`}${m.text}</div>`
          : html`<p key=${i} class="bub bub--me">${m.text}</p>`))}
        ${thinking && html`<p class="bub bub--lofi lc-thinking" role="status"><${Paws} />${finalizing
          ? t("Lofi's putting the little details together…") : t('Lofi is thinking…')}</p>`}
      </div>`}
      ${!question && !busy && !error && html`<div class="q lc-wait"><${Paws} /><${Loading} text=${t('Lofi is getting ready…')} /></div>`}
      ${question && html`<div class="q" aria-live="polite">
        ${isFollowUp(question) ? html`<${JustForYou} />` : question.title && html`<p class="q__title">${question.title}</p>`}
        <p class="q__text" id="quiz-question">${keepDates(question.text)}</p>
        ${help && html`<p class="q__help">${help}</p>`}
      </div>`}
      <${ErrorBox} error=${error} onRetry=${question ? null : load} />
      ${question && html`<${QuizInput} key=${`${question.version || 1}:${question.step}`} q=${question} ex=${ex} busy=${busy}
        onAnswer=${answer} onMood=${tell} />`}
    </div>
  </${ChatShell}>`;
}
