import { html, useState } from '../ui.js';
import { PersonaImage } from './PersonaImage.js';

const REST = { rx: -3, ry: 6, sx: 40, idle: true };

// The Gift Personality card as a collectible: paper, a light sheen, and it tilts under a finger
// or the mouse (React Bits: Holo Card). Display only: saving and sharing live in CardShare,
// which pages render under the card.
export function PersonaCard({ card, persona, tilt = true }) {
  const [pose, setPose] = useState(REST);
  if (!card) return null;
  const name = card.persona_name || (persona && persona.name) || 'Gift Personality';
  const badges = [card.mbti, card.zodiac].filter(Boolean);
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    setPose({ rx: (0.5 - y) * 16, ry: (x - 0.5) * 22, sx: x * 100, idle: false });
  };
  const rest = () => setPose(REST);
  const transform = `transform: perspective(900px) rotateX(${pose.rx.toFixed(2)}deg) rotateY(${pose.ry.toFixed(2)}deg)`;
  return html`<div class="holo-stage" onPointerMove=${tilt ? move : undefined} onPointerLeave=${tilt ? rest : undefined}
      onPointerCancel=${tilt ? rest : undefined} onPointerUp=${tilt ? rest : undefined}>
    <article class=${`holo tilt${pose.idle ? ' holo--shine' : ''}`} style=${transform} aria-label=${`Gift Personality card: ${name}`}>
      <div class="holo__art">
        <${PersonaImage} src=${card.image_url} name=${name} />
        <span class="holo__sheen" style=${pose.idle ? '' : `background-position: ${pose.sx.toFixed(1)}% 0, 0 0`}></span>
      </div>
      <div class="holo__body">
        <h2 class="holo__name">${name}</h2>
        ${persona && persona.vibe ? html`<p class="holo__vibe">${persona.vibe}</p>` : null}
        ${badges.length ? html`<ul class="badges">${badges.map((b) => html`<li class="badge" key=${b}>${b.toUpperCase()}</li>`)}</ul>` : null}
        ${card.personal_line ? html`<p class="holo__line">“${card.personal_line}”</p>` : null}
      </div>
      <div class="holo__foot">
        <span class="wordmark" aria-label="Corgift"><span aria-hidden="true">Corg<span class="wordmark__i">ı<span class="wordmark__flame"></span></span>ft</span></span>
        <span>Gift Personality</span>
      </div>
    </article>
  </div>`;
}

// The card as a small thumbnail with its sheen, for rows that open the full card.
export function PersonaMini({ card }) {
  if (!card) return null;
  return html`<span class="holo holo--mini" aria-hidden="true"><span class="holo__art">
    <img src=${card.image_url} alt="" /><span class="holo__sheen"></span></span></span>`;
}
