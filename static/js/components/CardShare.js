import { html } from '../ui.js';
import { personaName, t } from '../lib/i18n.js';
import { useCardImage } from './cardImage.js';
import { ShareButton } from './ShareButton.js';
import { cardShareUrl } from './brand.js';

export function CardShare({ card }) {
  const { blob, error, retry } = useCardImage(card);
  if (!card) return null;
  return html`<div>
    ${error ? html`<p role="alert">${error}</p><button type="button" class="btn btn--ghost" onClick=${retry}>${t('Try again')}</button>` : null}
    <${ShareButton} blob=${blob} url=${cardShareUrl(card)}
    text=${t("I'm {persona} 🐾 What's your Gift Personality?", { persona: personaName(card.type, card.persona_name) })}
    filename="corgift-card.jpg" kind="card" />
  </div>`;
}
