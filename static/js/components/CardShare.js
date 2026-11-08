import { html } from '../ui.js';
import { useCardImage } from './cardImage.js';
import { ShareButton } from './ShareButton.js';
import { cardShareUrl } from './brand.js';

export function CardShare({ card }) {
  const { blob, error, retry } = useCardImage(card);
  if (!card) return null;
  return html`<div>
    ${error ? html`<p role="alert">${error}</p><button type="button" class="btn btn--ghost" onClick=${retry}>Try again</button>` : null}
    <${ShareButton} blob=${blob} url=${cardShareUrl(card)}
    text=${`I'm ${card.persona_name} 🐾 What's your Gift Personality?`}
    filename="corgift-card.jpg" kind="card" />
  </div>`;
}
