// Ask Lofi about the mystery recipient (H3): up to 5 questions. Lofi's answers are plain text.
import { html, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { NoticeLine } from './notice.js';
import { ErrorBox, lofiRetired } from './shared.js';

export function AskLofi({ ex }) {
  const [text, setText] = useState('');
  const [answers, setAnswers] = useState([]);   // this visit only
  const [left, setLeft] = useState(null);       // unknown until the first answer
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function ask(e) {
    e.preventDefault();
    const question = text.trim();
    if (!question || busy) return;
    setBusy(true);
    setError(null);
    try {
      const out = await api.post(`/api/exchanges/${ex.exchange_id}/questions`, { question });
      track('question_asked', ex.exchange_id);
      setAnswers((list) => [...list, { question, answer: out.answer }]);
      setLeft(out.remaining);
      setText('');
    } catch (err) {
      setError(err);
      if (err.code === 'LIMIT_REACHED') setLeft(0);
    } finally {
      setBusy(false);
    }
  }

  const count = left == null ? 'Up to 5 questions.' : `${left} ${left === 1 ? 'question' : 'questions'} left.`;
  return html`<section class="card stack ask">
    <h2>Ask Lofi about them</h2>
    <p class="hint">Lofi answers from what it knows, without giving away who it is. ${count}</p>
    ${(answers.length > 0 || busy) && html`<div class="chat">
      ${answers.map((a, i) => html`<div key=${i} class="chat">
        <p class="bubble bubble-me">${a.question}</p>
        <p class="bubble bubble-lofi">${a.answer}</p>
      </div>`)}
      ${busy && html`<p class="bubble bubble-lofi typing">Lofi is thinking…</p>`}
    </div>`}
    <${ErrorBox} error=${error} />
    ${left !== 0 && !lofiRetired(error) && html`<form class="typing" onSubmit=${ask}>
      <div class="typing-row">
        <input type="text" maxlength="200" placeholder="Would they like something for their desk?"
          value=${text} disabled=${busy} onInput=${(e) => setText(e.target.value)} />
        <button class="btn btn-primary" type="submit" disabled=${busy || !text.trim()}>Ask</button>
      </div>
      <${NoticeLine} />
    </form>`}
  </section>`;
}
