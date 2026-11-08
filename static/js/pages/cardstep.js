// Right after the quiz: the new Gift Personality card, to save or share (K3, K4).
// PersonaCard only shows it; CardShare (right under it) makes the picture and saves or shares.
import { html } from '../ui.js';
import { CardShare, PersonaCard } from '../components/index.js';
import { personaFor, useMeta } from './hooks.js';

export function CardStep({ card, onContinue }) {
  const { meta } = useMeta();
  return html`<section class="stack">
    <h2>Lofi says you're…</h2>
    <${PersonaCard} card=${card} persona=${personaFor(meta, card.type)} />
    <${CardShare} card=${card} />
    <p class="hint">Friends who open your card can start their own exchange.</p>
    <p class="hint">Your card shows only your type, MBTI, zodiac and Lofi's line. Your answers stay private.</p>
    <button class="btn btn-primary" onClick=${onContinue}>Continue</button>
  </section>`;
}
