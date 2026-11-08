// Lofi's personality quiz, face to face by the fire, one question at a time (Q1). The server
// keeps every answer, so a refresh resumes at the server's current step without a new model
// call. Step 0 means "give me the current question"; real questions count from 1.
// In Lucky Draw, Lofi asks the budget question right before the last one (the gift day), so
// the card, and the egg's last crack, only come once both are answered.
import { html, useEffect, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { ErrorBox, Loading } from './shared.js';
import { QuizInput } from './quizinputs.js';
import { ChatShell } from './chat.js';
import { BudgetQuestion } from './vote.js';

function helpFor(q) {
  if (q.kind === 'single') return q.allow_free_text ? 'Tap one, or tell me in your own words.' : 'Tap one.';
  if (q.kind === 'multi') return 'Tap any that fit.';
  if (q.kind === 'mbti_zodiac') return "Pick what you know. It's fine to skip.";
  if (q.kind === 'text') return 'Type it in your own words.';
  return '';
}

export function Quiz({ ex, onDone, onEx, onBack }) {
  const path = `/api/exchanges/${ex.exchange_id}/quiz`;
  const [question, setQuestion] = useState(null);
  const [chat, setChat] = useState([]);   // this visit's bubbles; the server has the real record
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  function apply(out) {
    if (out.card) onDone(out.card);
    else setQuestion(out.question);
  }

  function load() {
    setError(null);
    api.post(path, { step: 0, answer: null }).then(apply, setError);
  }
  useEffect(load, [path]);

  // Each new question starts at the top, face to face with Lofi.
  useEffect(() => {
    if (question) window.scrollTo(0, 0);
  }, [question && question.step]);

  async function answer(value, shown) {
    if (busy || !question) return;
    const asked = question;
    setBusy(true);
    setError(null);
    setChat((c) => [...c, { who: 'lofi', text: asked.text }, { who: 'me', text: shown }]);
    setQuestion(null);
    try {
      const out = await api.post(path, { step: asked.step, answer: value });
      if (out.card) track('quiz_finished', ex.exchange_id);
      apply(out);
    } catch (e) {
      setChat((c) => c.slice(0, -2));   // put the question back so they can answer again
      setQuestion(asked);
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  if (ex.budget.mode === 'lucky' && ex.me.vote == null && question && question.kind === 'date' && !busy) {
    return html`<${ChatShell} step=${question.step} total=${question.total} label="Almost done · two little things left"
      emote="gift" onBack=${onBack} short=${true} talkKey="budget">
      <${BudgetQuestion} ex=${ex} inChat=${true} onSaved=${onEx} />
    </${ChatShell}>`;
  }
  const recent = chat.slice(-2);
  const label = question ? `Question ${question.step} of ${question.total} · about 2 minutes` : 'Lofi is listening…';
  return html`<${ChatShell} step=${question ? question.step : 1} total=${question ? question.total : 8}
    label=${label} onBack=${onBack} talkKey=${question ? question.step : 'wait'}>
    ${recent.length > 0 && html`<div class="chat-history">
      ${recent.map((m, i) => html`<p key=${i} class=${`bubble bubble-${m.who}`}>${m.text}</p>`)}
    </div>`}
    ${!question && !busy && !error && html`<${Loading} text="Lofi is getting ready…" />`}
    ${question && html`<div class="chat-q" aria-live="polite">
      <p class="chat-q__text">${question.text}</p>
      ${helpFor(question) && html`<p class="chat-q__help">${helpFor(question)}</p>`}
    </div>`}
    ${busy && html`<p class="bubble bubble-lofi typing">Lofi is thinking…</p>`}
    <${ErrorBox} error=${error} onRetry=${question ? null : load} />
    ${question && html`<${QuizInput} key=${question.step} q=${question} ex=${ex} busy=${busy} onAnswer=${answer} />`}
  </${ChatShell}>`;
}
