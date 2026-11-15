// The quiz's own pictures: felt patches stitched like the eggs and tickets, one per fixed choice
// (src/agent/questionnaire.py INTERESTS and EXCLUSIONS, the budget picks and the gift-day check).
// Drawn once and shipped with the app. A choice the lists don't know gets the sparkle patch.
// Also here: the tick and the red no-sign for tiles, the "Just for you" sparkle and Lofi's paws.
import { html } from '../ui.js';
import { t } from '../lib/i18n.js';

// [ground colour, stitch style, cream picture]
const ART = {
  games: ['#8E7CC3', 'interest', () => html`<path d="M15.5 19.5h17c3.4 0 5.7 3.2 6.3 7.2.5 3.4-.6 6-2.8 6-1.8 0-2.9-1.4-4.2-3.1H16.2c-1.3 1.7-2.4 3.1-4.2 3.1-2.2 0-3.3-2.6-2.8-6 .6-4 2.9-7.2 6.3-7.2z" fill="#FFF6E6"></path>
    <path d="M16.2 23.6v5M13.7 26.1h5" stroke="#5B4A8C" stroke-width="2" stroke-linecap="round"></path>
    <circle cx="30.8" cy="24.8" r="1.6" fill="#E5545B"></circle><circle cx="33.8" cy="27.6" r="1.6" fill="#5B4A8C"></circle>`],
  music: ['#D9727F', 'interest', () => html`<path d="M14 29v-3.5a10 10 0 0 1 20 0V29" fill="none" stroke="#FFF6E6" stroke-width="2.6" stroke-linecap="round"></path>
    <rect x="11.4" y="26.2" width="6.2" height="9.2" rx="2.7" fill="#FFF6E6"></rect>
    <rect x="30.4" y="26.2" width="6.2" height="9.2" rx="2.7" fill="#FFF6E6"></rect>`],
  food: ['#E2A23B', 'interest', () => html`<path d="M15 21.5h15V30a6 6 0 0 1-6 6h-3a6 6 0 0 1-6-6z" fill="#FFF6E6"></path>
    <path d="M30 24h2.2a3.2 3.2 0 0 1 0 6.4H30" fill="none" stroke="#FFF6E6" stroke-width="2.4"></path>
    <path d="M19.5 18c-1.3-1.5 1.3-2.7 0-4.2M24.5 18c-1.3-1.5 1.3-2.7 0-4.2" fill="none" stroke="#FFF6E6" stroke-width="1.8" stroke-linecap="round"></path>`],
  sports: ['#6F9A4E', 'interest', () => html`<circle cx="31.5" cy="16.5" r="3.4" fill="#FFE29A"></circle><path d="M10.5 33.5 19.5 20.5l5.3 7.4 3.6-4.6 9.1 10.2z" fill="#FFF6E6"></path>`],
  making: ['#DE7B57', 'interest', () => html`<circle cx="22.5" cy="26.5" r="9" fill="#FFF6E6"></circle>
    <path d="M14.6 24c4.4 1 10.8.8 15.6-2.2M14.3 28.9c5 1.4 11.6 1 16.4-2.4M18 18.6c2 4.2 2.4 11 .8 16.2" fill="none" stroke="#DE7B57" stroke-width="1.4" stroke-linecap="round"></path>
    <path d="M27.6 19.8 36.6 13" stroke="#FFF6E6" stroke-width="2" stroke-linecap="round"></path>
    <circle cx="37" cy="12.7" r="1.5" fill="#FFF6E6"></circle>
    <path d="M30.6 31.4c2.6.4 3.6 2.6 6 2" fill="none" stroke="#FFF6E6" stroke-width="1.6" stroke-linecap="round"></path>`],
  books: ['#5F8FC9', 'interest', () => html`<path d="M12 19c4-1.6 8.2-1.3 12 1v15c-3.8-2.3-8-2.6-12-1z" fill="#FFF6E6"></path>
    <path d="M36 19c-4-1.6-8.2-1.3-12 1v15c3.8-2.3 8-2.6 12-1z" fill="#E6EEFA"></path>
    <path d="M24 9.6l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" fill="#FFE29A"></path>`],
  style: ['#A3679B', 'interest', () => html`<path d="M15 23a3.4 3.4 0 0 1 3.4-3.4h11.2A3.4 3.4 0 0 1 33 23v4.4H15z" fill="#FFF6E6"></path>
    <rect x="11.2" y="24.6" width="5.4" height="8.6" rx="2.4" fill="#FFF6E6"></rect>
    <rect x="31.4" y="24.6" width="5.4" height="8.6" rx="2.4" fill="#FFF6E6"></rect>
    <rect x="15.6" y="27.6" width="16.8" height="5.2" rx="1.6" fill="#F1DDEC"></rect>
    <path d="M14.4 33.2v2.6M33.6 33.2v2.6" stroke="#FFF6E6" stroke-width="2" stroke-linecap="round"></path>`],
  other: ['#E8913A', 'interest', () => html`<path d="M21.5 12.5l1.9 4.8 4.8 1.9-4.8 1.9-1.9 4.8-1.9-4.8-4.8-1.9 4.8-1.9z" fill="#FFF6E6"></path>
    <path d="M30.5 23.5l1.1 2.7 2.7 1.1-2.7 1.1-1.1 2.7-1.1-2.7-2.7-1.1 2.7-1.1z" fill="#FFF6E6"></path>
    <path d="M18.5 28.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="#FFF6E6"></path>`],
  edible: ['#56608E', 'avoid', () => html`<path d="M34 22.6a3.4 3.4 0 0 1-3.9-4.6 3.4 3.4 0 0 1-3.6-3.7A10.2 10.2 0 1 0 34 22.6z" fill="#F2D7A8"></path>
    <circle cx="20.4" cy="22.4" r="1.4" fill="#7A4E2F"></circle><circle cx="25.4" cy="28.4" r="1.4" fill="#7A4E2F"></circle>
    <circle cx="19.6" cy="29" r="1.2" fill="#7A4E2F"></circle><circle cx="28.6" cy="24" r="1.1" fill="#7A4E2F"></circle>`],
  scented: ['#56608E', 'avoid', () => html`<rect x="18" y="23" width="12" height="12.5" rx="2.6" fill="#FFF6E6"></rect>
    <path d="M24 14.5c2 2.5 2.6 4 2.6 5a2.6 2.6 0 1 1-5.2 0c0-1 .6-2.5 2.6-5z" fill="#FFCD78"></path>
    <path d="M14.5 19.5c-1.4-1.6 1.4-2.6 0-4.2M33.5 19.5c-1.4-1.6 1.4-2.6 0-4.2" fill="none" stroke="#FFF6E6" stroke-width="1.7" stroke-linecap="round"></path>`],
  clothing: ['#56608E', 'avoid', () => html`<path d="M19.2 14.5 13 18l2.7 5.1 3.1-1.4V34h10.4V21.7l3.1 1.4L35 18l-6.2-3.5c-.8 2.2-2.8 3.4-4.8 3.4s-4-1.2-4.8-3.4z" fill="#FFF6E6"></path>`],
  care: ['#56608E', 'avoid', () => html`<path d="M17.6 27.5h12.8l-1.6 7.5h-9.6z" fill="#FFF6E6"></path>
    <path d="M24 27.5v-8" stroke="#CFE3B5" stroke-width="1.8" stroke-linecap="round"></path>
    <path d="M24 23.5c-2.8-3-5.8-2.6-6.8-1 1.9 2.8 4.8 3 6.8 1zM24 21c2.8-3.2 6.1-2.9 7.1-1.3-1.9 2.9-5 3.1-7.1 1.3z" fill="#CFE3B5"></path>
    <path d="M34.5 12.5c1.6 2.2 2.4 3.6 2.4 4.6a2.4 2.4 0 1 1-4.8 0c0-1 .8-2.4 2.4-4.6z" fill="#9CC8F0"></path>`],
  clutter: ['#56608E', 'avoid', () => html`<path d="M14.6 34.5h7.2l-.6-6.2c1.7-1.3 1.7-3.8 0-5V21h-6v2.3c-1.7 1.2-1.7 3.7 0 5z" fill="#FFF6E6"></path>
    <rect x="25.4" y="17.8" width="10" height="12.6" rx="1.6" fill="none" stroke="#FFF6E6" stroke-width="2"></rect>
    <circle cx="31" cy="33.2" r="2.5" fill="#FFF6E6"></circle>`],
  avoid_other: ['#56608E', 'avoid', () => html`<path d="M21.5 12.5l1.9 4.8 4.8 1.9-4.8 1.9-1.9 4.8-1.9-4.8-4.8-1.9 4.8-1.9z" fill="#FFF6E6"></path>
    <path d="M30.5 23.5l1.1 2.7 2.7 1.1-2.7 1.1-1.1 2.7-1.1-2.7-2.7-1.1 2.7-1.1z" fill="#FFF6E6"></path>
    <path d="M18.5 28.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="#FFF6E6"></path>`],
  none: ['#6F9A4E', 'interest', () => html`<path d="M15.5 24.5l5.4 5.2L32.8 17.8" fill="none" stroke="#FFF6E6" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"></path>`],
  chill: ['#C9782F', 'budget', () => html`<path d="M24 15c3.4 3.2 5 6 5 8.8a5 5 0 1 1-10 0c0-1.8.8-3.4 2-4.6.3 1.4.9 2.4 1.9 2.9-.1-2.6.3-4.7 1.1-7.1z" fill="#FFF6E6"></path>`],
  spicy: ['#D7652C', 'budget', () => html`<path d="M19 16c3 2.8 4.4 5.2 4.4 7.6a4.4 4.4 0 1 1-8.8 0c0-1.6.7-3 1.8-4 .3 1.2.8 2.1 1.7 2.5-.1-2.3.2-4 .9-6.1zM30 18.5c2.6 2.4 3.8 4.5 3.8 6.6a3.8 3.8 0 1 1-7.6 0c0-1.4.6-2.6 1.5-3.5.3 1 .7 1.8 1.5 2.2-.1-2 .2-3.5.8-5.3z" fill="#FFF6E6"></path>`],
  wild: ['#C9473A', 'budget', () => html`<path d="M24 12.5c3.6 3.4 5.2 6.4 5.2 9.3a5.2 5.2 0 1 1-10.4 0c0-1.9.8-3.6 2.1-4.8.3 1.5.9 2.5 2 3-.1-2.7.3-4.9 1.1-7.5zM15.5 20.5c2.4 2.2 3.4 4.1 3.4 6a3.4 3.4 0 1 1-6.8 0c0-1.3.5-2.4 1.4-3.2.2 1 .6 1.6 1.3 2-.1-1.8.2-3.2.7-4.8zM32.5 20.5c2.4 2.2 3.4 4.1 3.4 6a3.4 3.4 0 1 1-6.8 0c0-1.3.5-2.4 1.4-3.2.2 1 .6 1.6 1.3 2-.1-1.8.2-3.2.7-4.8z" fill="#FFF6E6"></path>`],
  keep: ['#6F9A4E', 'interest', () => html`<path d="M14 18.7a3.2 3.2 0 0 1 3.2-3.2h13.6a3.2 3.2 0 0 1 3.2 3.2v12.1a3.2 3.2 0 0 1-3.2 3.2H17.2a3.2 3.2 0 0 1-3.2-3.2z" fill="#FFF6E6"></path>
    <path d="M14 18.7a3.2 3.2 0 0 1 3.2-3.2h13.6a3.2 3.2 0 0 1 3.2 3.2V21H14z" fill="#D7E8C4"></path>
    <path d="M19 13v4.6M29 13v4.6" stroke="#FFF6E6" stroke-width="2.2" stroke-linecap="round"></path>
    <path d="M19.4 27.3l3.1 3 6.1-6.3" fill="none" stroke="#6F9A4E" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"></path>`],
  earlier: ['#E2A23B', 'interest', () => html`<path d="M14 18.7a3.2 3.2 0 0 1 3.2-3.2h13.6a3.2 3.2 0 0 1 3.2 3.2v12.1a3.2 3.2 0 0 1-3.2 3.2H17.2a3.2 3.2 0 0 1-3.2-3.2z" fill="#FFF6E6"></path>
    <path d="M14 18.7a3.2 3.2 0 0 1 3.2-3.2h13.6a3.2 3.2 0 0 1 3.2 3.2V21H14z" fill="#FBE2B0"></path>
    <path d="M19 13v4.6M29 13v4.6" stroke="#FFF6E6" stroke-width="2.2" stroke-linecap="round"></path>
    <path d="M28.6 27.6h-8.4M23.2 24.3l-3.3 3.3 3.3 3.3" fill="none" stroke="#C47F22" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"></path>`],
};
// highlight and stitch strength for each style
const STYLE = { interest: ['.16', '.55'], avoid: ['.12', '.45'], budget: [null, '.5'] };

const INTERESTS = { Games: 'games', Music: 'music', 'Food & drinks': 'food', 'Sports & outdoors': 'sports',
  'Making things': 'making', 'Books & ideas': 'books', 'Style & spaces': 'style', 'Something else': 'other' };
const EXCLUSIONS = { 'Food or edible gifts': 'edible', 'Scented things': 'scented',
  'Clothing or size-dependent items': 'clothing', 'Things that need regular care': 'care',
  'Decorative clutter': 'clutter', 'Something else': 'avoid_other', 'No restrictions': 'none' };

// The patch for a choice's words. avoid: the "what should Lofi avoid" list.
export function artFor(choice, avoid = false) {
  const known = avoid ? EXCLUSIONS[choice] : INTERESTS[choice];
  return known || (avoid ? 'avoid_other' : 'other');
}

export function Patch({ art }) {
  const [ground, kind, picture] = ART[art] || ART.other;
  const [shine, stitch] = STYLE[kind];
  return html`<svg class="patch" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill=${ground}></circle>
    ${shine && html`<ellipse cx="17" cy="13" rx="10" ry="5" fill=${`rgba(255,255,255,${shine})`}></ellipse>`}
    <circle cx="24" cy="24" r="19.6" fill="none" stroke=${`rgba(255,255,255,${stitch})`} stroke-width="1.3"
      stroke-dasharray="2.2 2.6"></circle>
    ${picture()}
  </svg>`;
}

// The tick on a picked tile, and the red sign that draws itself over a thing to avoid.
export const Tick = () => html`<span class="tile__check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.2 4L19 7"></path></svg></span>`;
export const NoSign = () => html`<svg class="tile__no" viewBox="0 0 56 56" aria-hidden="true">
  <circle cx="28" cy="28" r="25.5"></circle><path d="M10 10 46 46"></path></svg>`;

// "Just for you": the one question Lofi writes himself.
export const JustForYou = () => html`<span class="just-you"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
  <path d="M12 2.5c.6 4.2 2.3 6 6.5 6.5-4.2.6-5.9 2.3-6.5 6.5-.6-4.2-2.3-5.9-6.5-6.5 4.2-.5 5.9-2.3 6.5-6.5z"></path></svg>${t('Just for you')}</span>`;

// Three paw prints stepping in turn, while Lofi thinks.
const PAW = () => html`<svg viewBox="0 0 32 32" fill="currentColor"><ellipse cx="16" cy="21" rx="7.5" ry="6.5"></ellipse>
  <ellipse cx="7.5" cy="13.5" rx="3" ry="3.8"></ellipse><ellipse cx="13" cy="8.5" rx="3" ry="3.8"></ellipse>
  <ellipse cx="19" cy="8.5" rx="3" ry="3.8"></ellipse><ellipse cx="24.5" cy="13.5" rx="3" ry="3.8"></ellipse></svg>`;
export const Paws = () => html`<span class="paws" aria-hidden="true">${PAW()}${PAW()}${PAW()}</span>`;
