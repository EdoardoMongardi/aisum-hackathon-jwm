// The four ticket tiers as medals (they replace the tier emoji): a corgi face in gold, silver
// or bronze (three, two or one dot under it), and a paw for Puppy. `small` drops the inner ring
// and the face details for list rows.
import { html, useRef } from '../ui.js';

const LOOK = {
  golden: { stops: ['#FFF3C8', '#F7C65C', '#C47D17'], ring: 'rgba(255,255,255,.7)', mark: 'rgba(110,64,0,.45)',
    nose: 'rgba(255,250,232,.6)', eye: '#5A3500', dots: [[25, 51], [32, 52.5], [39, 51]], dot: 'rgba(255,255,255,.85)' },
  silver: { stops: ['#FFFFFF', '#D3D9E7', '#8E99B5'], ring: 'rgba(255,255,255,.8)', mark: 'rgba(40,50,80,.38)',
    nose: 'rgba(255,255,255,.65)', eye: '#232B44', dots: [[28.5, 52], [35.5, 52]], dot: 'rgba(255,255,255,.9)' },
  bronze: { stops: ['#FBE0C6', '#DC9A66', '#9A5323'], ring: 'rgba(255,255,255,.6)', mark: 'rgba(80,36,6,.42)',
    nose: 'rgba(255,240,225,.55)', eye: '#3E1B05', dots: [[32, 52]], dot: 'rgba(255,255,255,.85)' },
  puppy: { stops: ['#FFF1F2', '#F5B4BE', '#CF6F82'], ring: 'rgba(255,255,255,.75)', mark: 'rgba(110,30,45,.42)' },
};

let made = 0;

export function Medal({ tier, size = 64, cls = '', small = false }) {
  const look = LOOK[tier];
  const own = useRef(0);
  if (!own.current) {
    made += 1;
    own.current = made;
  }
  if (!look) return null;
  const id = `medal-${tier}-${own.current}`;
  const face = tier === 'puppy'
    ? html`<g fill=${look.mark}><ellipse cx="32" cy="38" rx="9" ry="7.6"></ellipse><ellipse cx="21.6" cy="29" rx="3.6" ry="4.6"></ellipse>
        <ellipse cx="28.2" cy="23" rx="3.6" ry="4.6"></ellipse><ellipse cx="35.8" cy="23" rx="3.6" ry="4.6"></ellipse>
        <ellipse cx="42.4" cy="29" rx="3.6" ry="4.6"></ellipse></g>`
    : html`<path d="M20 31 18.6 17.2c0-1 .9-1.5 1.7-.9l8.4 7.3zM44 31l1.4-13.8c0-1-.9-1.5-1.7-.9l-8.4 7.3z" fill=${look.mark}></path>
        <path d="M19 33.5c0-7 5.8-11 13-11s13 4 13 11c0 6.7-5.8 11.5-13 11.5s-13-4.8-13-11.5z" fill=${look.mark}></path>
        ${!small && html`<path d="M32 28.5c-2.6 0-4 2.7-4 5.6 0 3.8 1.8 7.4 4 7.4s4-3.6 4-7.4c0-2.9-1.4-5.6-4-5.6z" fill=${look.nose}></path>
          <circle cx="26.6" cy="32.6" r="1.6" fill=${look.eye}></circle><circle cx="37.4" cy="32.6" r="1.6" fill=${look.eye}></circle>
          <ellipse cx="32" cy="37.4" rx="2.1" ry="1.5" fill=${look.eye}></ellipse>
          <g fill=${look.dot}>${look.dots.map(([x, y]) => html`<circle key=${x} cx=${x} cy=${y} r="1.5"></circle>`)}</g>`}`;
  return html`<svg class=${cls} viewBox="0 0 64 64" width=${size} height=${size} aria-hidden="true">
    <defs><linearGradient id=${id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color=${look.stops[0]}></stop>
      <stop offset=".5" stop-color=${look.stops[1]}></stop><stop offset="1" stop-color=${look.stops[2]}></stop></linearGradient></defs>
    <circle cx="32" cy="32" r="30" fill=${`url(#${id})`}></circle>
    ${!small && html`<circle cx="32" cy="32" r="25.5" fill="none" stroke=${look.ring} stroke-width="1.2"></circle>`}
    ${face}
  </svg>`;
}
