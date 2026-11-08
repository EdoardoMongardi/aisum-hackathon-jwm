import { html } from '../ui.js';
import { PersonaImage } from './PersonaImage.js';

export function PersonaFaceCard({ persona }) {
  if (!persona) return null;
  return html`
    <article class="persona-card persona-card--face"
      aria-label=${`Your mystery recipient: ${persona.persona_name}`}>
      <${PersonaImage} src=${persona.image_url} name=${persona.persona_name} />
      <div class="persona-card__body">
        <p class="persona-card__kicker">Your mystery recipient is a</p>
        <h2 class="persona-card__name">${persona.persona_name}</h2>
      </div>
    </article>`;
}
