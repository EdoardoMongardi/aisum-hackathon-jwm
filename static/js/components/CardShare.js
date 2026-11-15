// The Gift Personality card's share bar (K3, K4): the card's link, and its pictures with the QR
// code. quiet: where the page's ember button is something else (the shared card page).
import { html } from '../ui.js';
import { renderCardImage } from './cardImage.js';
import { ShareBar, usePictures } from './ShareBar.js';
import { cardShareUrl } from './brand.js';

export function CardShare({ card, quiet = false }) {
  const key = card ? JSON.stringify([card.card_id, card.type, card.image_url, card.persona_name,
    card.personal_line, card.mbti, card.zodiac]) : '';
  const pictures = usePictures((size) => renderCardImage(card, size), key);
  if (!card) return null;
  return html`<${ShareBar} kind="card" url=${cardShareUrl(card)} pictures=${pictures}
    error=${pictures.error} onRetry=${pictures.retry} quiet=${quiet} />`;
}
