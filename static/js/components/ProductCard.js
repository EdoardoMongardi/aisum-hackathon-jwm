import { html } from '../ui.js';
import { money } from './tiers.js';
import { track } from './track.js';

// The URL unchanged if it is a web link, else null (blocks javascript: and data: links).
function webLink(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

export function ProductCard({ product, saved = false, onSave }) {
  if (!product) return null;
  const buy = webLink(product.click_url);
  const img = webLink(product.image_url);
  return html`
    <article class="product-card">
      ${img
        ? html`<img class="product-card__img" src=${img} alt="" loading="lazy" decoding="async"
            width="160" height="160" onError=${(e) => { e.currentTarget.hidden = true; }} />`
        : null}
      <div class="product-card__body">
        <h3 class="product-card__name">${product.name}</h3>
        ${product.brand ? html`<p class="product-card__brand">${product.brand}</p>` : null}
        <p class="product-card__price">${money(product.price)}</p>
        ${product.reason ? html`<p class="product-card__reason">${product.reason}</p>` : null}
        <div class="product-card__actions">
          ${buy
            ? html`<a class="btn btn--primary" href=${buy} target="_blank" rel="noopener noreferrer" onClick=${() => track('buy_link_clicked')}>Buy</a>`
            : null}
          ${onSave
            ? html`<button type="button" class="btn btn--ghost" aria-pressed=${saved ? 'true' : 'false'}
                onClick=${() => onSave(!saved)}>
                ${saved ? '♥ Saved' : '♡ Save'}</button>`
            : null}
        </div>
      </div>
    </article>`;
}
