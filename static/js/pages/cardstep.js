// Right after the quiz: the new Gift Personality card, to save or share (K3, K4).
// PersonaCard only shows it; CardShare (right under it) makes the picture and saves or shares.
// It sits inside Lofi's dialog by the fire (waiting.js, CardView).
import { html, useRef, useState } from '../ui.js';
import { CardShare, PersonaCard } from '../components/index.js';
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
  return html`<div class="card-moment stack">
    <${PersonaCard} card=${card} persona=${personaFor(meta, card.type)} />
    <${CardShare} card=${card} />
    <p class="dialog__small">Friends who open your card can start their own exchange. It shows only your type,
      MBTI, zodiac and my line; your answers stay private.</p>
    <${ErrorBox} error=${error} />
    <${Button} busy=${busy} busyText="Heading back to the fire…" onClick=${next}>Back to the fire</${Button}>
  </div>`;
}
