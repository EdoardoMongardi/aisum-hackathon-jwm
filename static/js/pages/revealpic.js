// The reveal picture on the Gift day screen: D's RevealComposer, laid out like the design with
// the picture on the left and a Story / Post switch beside it. The switch only picks which of the
// two pictures (both made on the phone) shows and gets shared; friend.css does the layout.
import { html, useState } from '../ui.js';
import { RevealComposer } from '../components/index.js';
import { t } from '../lib/i18n.js';

const SIZES = [['story', 'Story'], ['post', 'Post']];

export function RevealPicture({ r }) {
  const [size, setSize] = useState('story');
  function onKey(e) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    setSize(size === 'story' ? 'post' : 'story');
    const other = e.currentTarget.nextElementSibling || e.currentTarget.previousElementSibling;
    if (other) other.focus();
  }
  return html`<section class="mf-pic" aria-labelledby="mf-pic-title">
    <h2 class="section__title" id="mf-pic-title">${t('Your reveal picture')}</h2>
    <div class=${`mf-pic__grid is-${size}`}>
      <div class="mf-pic__wait" aria-hidden="true"></div>
      <div class="mf-pic__size" role="radiogroup" aria-label=${t('Picture size')}>
        ${SIZES.map(([value, label]) => html`<button key=${value} type="button" role="radio" aria-checked=${size === value ? 'true' : 'false'}
          tabindex=${size === value ? '0' : '-1'} onClick=${() => setSize(value)} onKeyDown=${onKey}>${t(label)}</button>`)}
      </div>
      <p class="mf-pic__hint">${t('Story is 9:16 for stories, Post is 3:4 for the feed.')}</p>
      <${RevealComposer} card=${r.card} reveal=${r} />
    </div>
  </section>`;
}
