// Right after the quiz: the new Gift Personality card, to save or share (K3, K4).
// PersonaCard shows it (it tilts under your finger); CardShare, right under it, makes the
// picture and saves or shares it. The page around it is waiting.js (CardView).
import { html, useRef, useState } from '../ui.js';
import { CardShare, PersonaCard } from '../components/index.js';
import { t } from '../lib/i18n.js';
import { personaFor, useMeta } from './hooks.js';
import { Button, ErrorBox } from './shared.js';

export function CardStep({ card, onContinue }) {
  const { meta } = useMeta();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function next() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      await onContinue();
    } catch (e) {
      setError(e);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return html`<div class="card-moment">
    <${PersonaCard} card=${card} persona=${personaFor(meta, card.type)} />
    <div class="card-moment__tools">
      <${CardShare} card=${card} />
      <p class="card-moment__note">${t('Friends who open your card can start their own exchange. It shows your Gift Personality and my line about you, never your answers.')}</p>
      <${ErrorBox} error=${error} />
      <${Button} kind="quiet" busy=${busy} busyText=${t('Heading back to the fire…')} onClick=${next}>${t('Back to the fire')}</${Button}>
    </div>
  </div>`;
}
