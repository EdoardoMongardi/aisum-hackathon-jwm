import { html, useEffect, useState } from '../ui.js';

// A card image, or a colored block with the type's name if the image is missing.
export function PersonaImage({ src, name, className = '' }) {
  const [failed, setFailed] = useState(!src);
  useEffect(() => setFailed(!src), [src]);
  if (failed) {
    return html`
      <div class=${`persona-img persona-img--fallback ${className}`} role="img" aria-label=${name}>
        <span>${name}</span>
      </div>`;
  }
  return html`
    <img class=${`persona-img ${className}`} src=${src} alt=${name}
      width="900" height="1200" decoding="async" onError=${() => setFailed(true)} />`;
}
