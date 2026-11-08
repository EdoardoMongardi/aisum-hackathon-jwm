// Right after the quiz: the new Gift Personality card, to save or share (K3, K4).
// PersonaCard only shows it; CardShare (right under it) makes the picture and saves or shares.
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
  return html`<section class="stack">
    <h2>Lofi says you're…</h2>
    <${PersonaCard} card=${card} persona=${personaFor(meta, card.type)} />
    <${CardShare} card=${card} />
    <p class="hint">Friends who open your card can start their own exchange.</p>
    <p class="hint">Your card shows only your type, MBTI, zodiac and Lofi's line. Your answers stay private.</p>
    <${ErrorBox} error=${error} />
    <${Button} busy=${busy} busyText="Opening exchange…" onClick=${next}>Continue</${Button}>
  </section>`;
}
