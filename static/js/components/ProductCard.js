import { html } from '../ui.js';
import { isZh, t } from '../lib/i18n.js';
import { money } from './tiers.js';
import { track } from './track.js';

// A gift idea exactly as AISUM's tools returned it: name, brand, price, picture and Lofi's reason.
// The store link passes click_url through unchanged (it carries affiliate tracking), and this
// component is the only place that sends buy_link_clicked.
// layout: 'card'  a paper card with pass and save on its picture and "View at the store"
//         'deck'  the paper card alone, for the phone's stack of cards
//         'row'   a list row (picture, name, brand, price) with its heart, for saved gifts
//         'link'  only the "View at the store" button, under the phone's stack
const LOFI = '/static/img/campfire/scene-smile.jpg';

// The URL unchanged if it is a web link, else null (blocks javascript: and data: links).
function webLink(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

const Heart = () => html`<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.1A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 2.3C19.5 15.4 12 20 12 20z"></path></svg>`;
const Cross = () => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"></path></svg>`;
const hide = (e) => { e.currentTarget.hidden = true; };
const bought = () => track('buy_link_clicked');

function Picture({ img, cls }) {
  return html`<div class=${cls}>${img
    ? html`<img src=${img} alt="" loading="lazy" decoding="async" onError=${hide} />`
    : null}</div>`;
}

function Body({ product, buy }) {
  return html`<div class="gift__body">
    <h3 class="gift__name" title=${product.name}>${product.name}</h3>
    ${product.brand ? html`<p class="gift__store">${product.brand}</p>` : null}
    <p class="gift__price">${money(product.price)}</p>
    ${product.reason
      ? html`<p class="gift__why"><span class="portrait" aria-hidden="true"><img src=${LOFI} alt="" /></span><span>${product.reason}</span></p>`
      : null}
    ${buy
      ? html`<a class="btn btn--paper btn--sm gift__view" href=${buy} target="_blank" rel="noopener noreferrer" onClick=${bought}>${t('View at the store')}</a>`
      : null}
  </div>`;
}

function Row({ product, img, buy, saved, onSave, note }) {
  const sub = [product.brand, note].filter(Boolean).join(isZh() ? ' · ' : ', ');
  const inner = html`<span class="gift-line__img">${img ? html`<img src=${img} alt="" loading="lazy" decoding="async" onError=${hide} />` : null}</span>
    <span class="gift-line__text"><span class="gift-line__name">${product.name}</span>
      ${sub ? html`<span class="gift-line__sub">${sub}</span>` : null}</span>
    <span class="gift-line__price">${money(product.price)}</span>`;
  return html`<div class="gift-line">
    ${buy
      ? html`<a class="gift-line__main" href=${buy} target="_blank" rel="noopener noreferrer" onClick=${bought}>${inner}</a>`
      : html`<div class="gift-line__main">${inner}</div>`}
    ${onSave
      ? html`<button type="button" class=${saved ? 'gift-line__save is-on' : 'gift-line__save'} aria-pressed=${saved ? 'true' : 'false'}
          aria-label=${t('Save {name}', { name: product.name })} onClick=${() => onSave(!saved)}><${Heart} /></button>`
      : null}
  </div>`;
}

export function ProductCard({ product, saved = false, onSave, onPass, passed = false, layout = 'card', note = '' }) {
  if (!product) return null;
  const buy = webLink(product.click_url);
  const img = webLink(product.image_url);
  if (layout === 'link') {
    return buy
      ? html`<a class="btn btn--glass btn--auto gift-store" href=${buy} target="_blank" rel="noopener noreferrer"
          aria-label=${t('View {name} at the store', { name: product.name })} onClick=${bought}>${t('View at the store')}</a>`
      : null;
  }
  if (layout === 'row') return html`<${Row} product=${product} img=${img} buy=${buy} saved=${saved} onSave=${onSave} note=${note} />`;
  if (layout === 'deck') {
    return html`<article class="gift">
      <${Picture} img=${img} cls="gift__img" />
      ${saved ? html`<span class="gift__badge"><${Heart} />${t('Saved')}</span>` : null}
      <${Body} product=${product} buy=${null} />
    </article>`;
  }
  // The buttons come last in the markup (they sit on the picture), so the store link is first.
  return html`<article class="gift">
    <${Picture} img=${img} cls="gift__img" />
    <${Body} product=${product} buy=${buy} />
    ${onPass
      ? html`<button type="button" class=${passed ? 'gift__save gift__save--pass is-on' : 'gift__save gift__save--pass'}
          aria-pressed=${passed ? 'true' : 'false'} aria-label=${t('Not this one')} onClick=${() => onPass(!passed)}><${Cross} /></button>`
      : null}
    ${onSave
      ? html`<button type="button" class=${saved ? 'gift__save is-on' : 'gift__save'} aria-pressed=${saved ? 'true' : 'false'}
          aria-label=${t('Save|gift')} onClick=${() => onSave(!saved)}><${Heart} /></button>`
      : null}
  </article>`;
}
