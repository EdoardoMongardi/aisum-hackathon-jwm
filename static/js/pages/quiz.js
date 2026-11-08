// Lofi's personality quiz, chat style, one question at a time (Q1). The server keeps every
// answer, so a refresh resumes at the server's current step without a new model call.
// Step 0 means "give me the current question"; real questions count from 1.
import { html, useEffect, useRef, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { ErrorBox, Loading } from './shared.js';
import { QuizInput } from './quizinputs.js';

export function Quiz({ ex, onDone }) {
  const path = `/api/exchanges/${ex.exchange_id}/quiz`;
  const [question, setQuestion] = useState(null);
  const [chat, setChat] = useState([]);   // this visit's bubbles; the server has the real record
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const bottom = useRef(null);

  function apply(out) {
    if (out.card) onDone(out.card);
    else setQuestion(out.question);
  }

  function load() {
    setError(null);
    api.post(path, { step: 0, answer: null }).then(apply, setError);
  }
  useEffect(load, [path]);

  useEffect(() => {
    if (bottom.current) bottom.current.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [chat.length, question, busy]);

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

  if (!question && !busy && !error) return html`<${Loading} text="Lofi is getting ready…" />`;
  return html`<section class="quiz stack">
    ${question && html`<p class="progress">Question ${question.step} of ${question.total} · about 2 minutes</p>`}
    <div class="chat" aria-live="polite">
      ${chat.map((m, i) => html`<p key=${i} class=${`bubble bubble-${m.who}`}>${m.text}</p>`)}
      ${question && html`<p class="bubble bubble-lofi">${question.text}</p>`}
      ${busy && html`<p class="bubble bubble-lofi typing">Lofi is thinking…</p>`}
    </div>
    <${ErrorBox} error=${error} onRetry=${question ? null : load} />
    ${question && html`<${QuizInput} key=${question.step} q=${question} ex=${ex} busy=${busy} onAnswer=${answer} />`}
    <div ref=${bottom}></div>
  </section>`;
}
