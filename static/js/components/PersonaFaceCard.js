import { html } from '../ui.js';
import { personaName, t } from '../lib/i18n.js';
import { PersonaImage } from './PersonaImage.js';

export function PersonaFaceCard({ persona }) {
  if (!persona) return null;
  const name = personaName(persona.type, persona.persona_name);
  return html`
    <article class="persona-card persona-card--face"
      aria-label=${t('Your mystery recipient: {name}', { name })}>
      <${PersonaImage} src=${persona.image_url} name=${name} />
      <div class="persona-card__body">
        <p class="persona-card__kicker">${t('Your mystery recipient is a')}</p>
        <h2 class="persona-card__name">${name}</h2>
      </div>
    </article>`;
}
