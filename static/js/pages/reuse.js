// Quiz reuse (P1): someone with a card from another exchange can keep it and skip the quiz.
// They still confirm the gift day, which the quiz endpoint asks next. Lofi greets them with a
// heart and shows the card he remembers, as a small paper keepsake.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { personaName, t } from '../lib/i18n.js';
import { Button, ErrorBox, Loading } from './shared.js';
import { Quiz } from './quiz.js';
import { ChatShell } from './chat.js';
import { Paws } from './patches.js';
import { goRow } from './quizstage.js';

const GLAD = { emote: 'heart', key: 0, joy: false };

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
    return html`<${ChatShell} ex=${ex} label=${t('Chat with Lofi')} onBack=${onBack}>
      <div class="lc-chat"><div class="q lc-wait"><${Paws} /><${Loading} text=${t('Lofi is getting ready…')} /></div></div>
    </${ChatShell}>`;
  }
  const card = offer.card;
  const persona = personaName(card.type, card.persona_name);
  return html`<${ChatShell} ex=${ex} label=${t('Welcome back to the campfire')} onBack=${onBack} mood=${GLAD}>
    <div class="lc-chat">
      <div class="q">
        <p class="q__text">${offer.solo
          ? t('I remember you! You made your {persona} card with me.', { persona })
          : t("I remember you! You're {persona} from {campfire}.", { persona, campfire: offer.exchange_name })}</p>
        <p class="q__help">${t("Keep that card and skip the questions? You'll just confirm the gift day.")}</p>
      </div>
      <div class="answers">
        <div class="lc-keep">
          <span class="lc-keep__img"><img src=${card.image_url} alt="" /></span>
          <span class="lc-keep__words">
            <span class="lc-keep__name">${persona}</span>
            ${card.personal_line && html`<span class="lc-keep__line">${card.personal_line}</span>`}
          </span>
        </div>
        <${ErrorBox} error=${error} />
        ${goRow(html`<${Button} onClick=${reuse} busy=${busy}>${t('Use my {persona} card', { persona })}</${Button}>`,
          html`<button type="button" class="btn btn--quiet lc-skip" disabled=${busy} onClick=${() => setTakeQuiz(true)}>${t('Take the quiz again')}</button>`)}
      </div>
    </div>
  </${ChatShell}>`;
}
