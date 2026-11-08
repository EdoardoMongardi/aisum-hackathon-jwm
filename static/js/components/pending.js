// Temporary contract exports until the separately reviewed D3 and D6 tasks land.
import { html } from '../ui.js';

export function ShareButton({ url, text }) {
  if (!url) return null;
  async function share() {
    try {
      if (navigator.share) await navigator.share({ url, text });
      else await navigator.clipboard.writeText(url);
    } catch {
      // Closing a share sheet is a quiet cancellation.
    }
  }
  return html`<button type="button" onClick=${share}>Share link</button>`;
}

export function CardShare({ card }) {
  if (!card) return null;
  return html`<${ShareButton} url=${`${location.origin}/c/${card.card_id}`}
    text=${`My Gift Personality: ${card.persona_name}`} />`;
}

export function RevealComposer() {
  return null;
}
