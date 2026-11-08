// Quiz reuse (P1): someone with a card from another exchange can keep it and skip the quiz.
// They still confirm the gift day, which the quiz endpoint asks next.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { Button, ErrorBox, Loading } from './shared.js';
import { Quiz } from './quiz.js';
import { ChatShell } from './chat.js';

export function QuizOrReuse({ ex, onDone, onEx, onBack }) {
  const id = ex.exchange_id;
  const [offer, setOffer] = useState(undefined);   // undefined: loading; null: nothing to reuse
  const [takeQuiz, setTakeQuiz] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const started = ex.members.some((m) => m.is_me && m.quiz_started);
  useEffect(() => {
    if (started) {
      setOffer(null);
      return;
    }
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

  if (takeQuiz || offer === null) return html`<${Quiz} ex=${ex} onDone=${onDone} onEx=${onEx} onBack=${onBack} />`;
  if (offer === undefined) {
    return html`<${ChatShell} label="Lofi is getting ready…" onBack=${onBack} talkKey="reuse"><${Loading} /></${ChatShell}>`;
  }
  return html`<${ChatShell} label="Welcome back to the campfire" emote="heart" onBack=${onBack} short=${true} talkKey="reuse">
    <div class="chat-q">
      <p class="chat-q__text">I remember you! You're ${offer.card.persona_name} from ${offer.exchange_name}.</p>
      <p class="chat-q__help">Keep that card and skip the questions? You'll just confirm the gift day.</p>
    </div>
    <${ErrorBox} error=${error} />
    <${Button} onClick=${reuse} busy=${busy}>Use my ${offer.card.persona_name} card</${Button}>
    <button type="button" class="btn-link chat-skip" disabled=${busy} onClick=${() => setTakeQuiz(true)}>Take the quiz again</button>
  </${ChatShell}>`;
}
