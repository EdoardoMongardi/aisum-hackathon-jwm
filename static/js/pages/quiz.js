// The versioned questionnaire shares the current campfire chat and budget handoff.
import { html, useEffect, useRef, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { ErrorBox, Loading } from './shared.js';
import { QuizInput } from './quizinputs.js';
import { ChatShell } from './chat.js';
import { BudgetQuestion } from './vote.js';

function helpFor(q) {
  if (q.help_text) return q.help_text;
  if (q.kind === 'single') return q.allow_free_text ? 'Tap one, or tell me in your own words.' : 'Tap one.';
  if (q.kind === 'multi') return 'Tap any that fit.';
  if (q.kind === 'mbti_zodiac') return "Pick what you know. It's fine to skip.";
  if (q.kind === 'text') return 'Type it in your own words.';
  return '';
}

export function Quiz({ ex, onDone, onEx, onBack }) {
  const path = `/api/exchanges/${ex.exchange_id}/quiz`;
  const [question, setQuestion] = useState(null);
  const [chat, setChat] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const requestId = useRef(0);
  const submitting = useRef(false);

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
    setError(null);
    setChat((c) => [...c, { who: 'lofi', text: asked.text, final: asked.step === asked.total },
      { who: 'me', text: shown }]);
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
      submitting.current = false;
      if (id === requestId.current) setBusy(false);
    }
  }

  if (ex.budget.mode === 'lucky' && ex.me.vote == null && question && question.kind === 'date' && !busy) {
    return html`<${ChatShell} step=${question.step} total=${question.total} label="Almost done · two little things left"
      emote="gift" onBack=${onBack} short=${true} talkKey="budget">
      <${BudgetQuestion} ex=${ex} inChat=${true} onSaved=${onEx} />
    </${ChatShell}>`;
  }
  const recent = chat.slice(-2);
  const finalizing = busy && chat[chat.length - 2]?.final;
  const label = busy
    ? finalizing ? "Lofi's putting the little details together…" : 'Lofi is listening…'
    : question ? `Question ${question.step} of ${question.total} · about ${question.estimated_minutes || 2} minutes`
      : 'Lofi is listening…';
  return html`<${ChatShell} step=${question ? question.step : 1} total=${question ? question.total : 15}
    label=${label} onBack=${onBack} short=${question?.kind === 'scale'} talkKey=${question ? question.step : 'wait'}>
    <div class="questionnaire-ui">
      ${recent.length > 0 && html`<div class="chat-history">
        ${recent.map((m, i) => html`<p key=${i} class=${`bubble bubble-${m.who}`}>${m.text}</p>`)}
      </div>`}
      ${!question && !busy && !error && html`<${Loading} text="Lofi is getting ready…" />`}
      ${question && html`<div class="chat-q" aria-live="polite">
        ${question.version === 2 && question.step === 1 && html`<h1 class="quiz-welcome">Let Lofi get to know you.</h1>
          <p class="chat-q__help">A few little scenarios, and a few details only you can tell us.</p>
          <p class="chat-q__help">About five minutes. No right answers. Skip anything you like.</p>`}
        ${question.title && html`<p class="quiz-title">${question.title}</p>`}
        <p class="chat-q__text" id="quiz-question">${question.text}</p>
        ${helpFor(question) && html`<p class="chat-q__help">${helpFor(question)}</p>`}
      </div>`}
      ${busy && html`<p class="bubble bubble-lofi typing" role="status">${finalizing ? "Lofi's putting the little details together…" : 'Lofi is thinking…'}</p>`}
      <${ErrorBox} error=${error} onRetry=${question ? null : load} />
      ${question && html`<${QuizInput} key=${`${question.version || 1}:${question.step}`} q=${question} ex=${ex} busy=${busy} onAnswer=${answer} />`}
    </div>
  </${ChatShell}>`;
}
