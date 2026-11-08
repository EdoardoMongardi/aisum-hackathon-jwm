import { html } from '../ui.js';
import { PersonaImage } from './PersonaImage.js';
import { SITE_NAME, siteHost } from './brand.js';

// Display only: saving and sharing live in CardShare, which C renders under the card.
export function PersonaCard({ card, persona }) {
  if (!card) return null;
  const name = card.persona_name || (persona && persona.name) || 'Gift Personality';
  const badges = [card.mbti, card.zodiac].filter(Boolean);
  return html`
    <article class="persona-card" aria-label=${`Gift Personality card: ${name}`}>
      <${PersonaImage} src=${card.image_url} name=${name} />
      <div class="persona-card__body">
        <p class="persona-card__kicker">My Gift Personality</p>
        <h2 class="persona-card__name">${name}</h2>
        ${persona && persona.vibe ? html`<p class="persona-card__vibe">${persona.vibe}</p>` : null}
        ${badges.length
          ? html`<ul class="badges">${badges.map((b) => html`<li class="badge" key=${b}>${b}</li>`)}</ul>`
          : null}
        <p class="persona-card__line">${card.personal_line}</p>
        <p class="persona-card__brand">${SITE_NAME} · ${siteHost()}</p>
      </div>
    </article>`;
}
