// Quiz reuse (P1): someone with a card from another exchange can keep it and skip the quiz.
// They still confirm the gift day, which the quiz endpoint asks next.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { Button, ErrorBox, Loading } from './shared.js';
import { Quiz } from './quiz.js';

export function QuizOrReuse({ ex, onDone }) {
  const id = ex.exchange_id;
  const [offer, setOffer] = useState(undefined);   // undefined: loading; null: nothing to reuse
  const [takeQuiz, setTakeQuiz] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    api.get('/api/me/card').then(
      (mine) => setOffer(mine && mine.from_exchange_id !== id ? mine : null),
      () => setOffer(null));
  }, [id]);

  async function reuse() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const out = await api.post(`/api/exchanges/${id}/quiz/reuse`, { from_exchange_id: offer.from_exchange_id });
      if (out.card) onDone(out.card);
      else setTakeQuiz(true);   // the quiz resumes at the gift-day check
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  if (takeQuiz || offer === null) return html`<${Quiz} ex=${ex} onDone=${onDone} />`;
  if (offer === undefined) return html`<${Loading} />`;
  return html`<section class="card stack">
    <h2>Use your card from ${offer.exchange_name}?</h2>
    <p>You're ${offer.card.persona_name}. Keep it and skip the quiz; you'll just confirm the gift day.</p>
    <${ErrorBox} error=${error} />
    <${Button} onClick=${reuse} busy=${busy}>Use my ${offer.card.persona_name} card</${Button}>
    <button class="btn btn-quiet" disabled=${busy} onClick=${() => setTakeQuiz(true)}>Take the quiz again</button>
  </section>`;
}
