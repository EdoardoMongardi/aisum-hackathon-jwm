// Home's drawings: the night sky over the hills (decor only), and the small icons.
import { html } from '../ui.js';

export function Backdrop() {
  return html`<svg class="home__bg" viewBox="0 0 390 844" aria-hidden="true">
    <defs>
      <linearGradient id="homeSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141B42"></stop><stop offset="1" stop-color="#2D3A78"></stop></linearGradient>
      <linearGradient id="homeGrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3F5F2B"></stop><stop offset="1" stop-color="#2A4220"></stop></linearGradient>
    </defs>
    <rect width="390" height="844" fill="url(#homeSky)"></rect>
    <g fill="#FFF4E2"><circle cx="30" cy="70" r="1.6"></circle><circle cx="120" cy="40" r="1.2"></circle>
      <circle cx="200" cy="64" r="1.4"></circle><circle cx="250" cy="30" r="1.2"></circle><circle cx="360" cy="56" r="1.6"></circle>
      <circle cx="70" cy="140" r="1.2"></circle><circle cx="320" cy="130" r="1.2"></circle></g>
    <path class="home__twinkle" d="M150 112 C151.2 116.8 151.2 116.8 156 118 C151.2 119.2 151.2 119.2 150 124 C148.8 119.2 148.8 119.2 144 118 C148.8 116.8 148.8 116.8 150 112 Z" fill="#FFE7A3"></path>
    <path d="M0 262 Q90 228 190 250 Q290 272 390 240 L390 844 L0 844 Z" fill="#2E4622"></path>
    <path d="M0 300 Q110 276 210 292 Q310 308 390 288 L390 844 L0 844 Z" fill="url(#homeGrass)"></path>
    <ellipse cx="302" cy="232" rx="50" ry="8" fill="#1C2E14" opacity="0.45"></ellipse>
    <path d="M130 844 C160 780 110 720 180 670 C240 630 210 570 250 520" fill="none" stroke="#6B5740" stroke-width="30" stroke-linecap="round" opacity="0.55"></path>
    <g stroke="#6D8A3F" stroke-width="3" stroke-linecap="round" fill="none">
      <path d="M40 640 L36 628 M40 640 L40 625 M40 640 L45 628"></path>
      <path d="M340 780 L336 768 M340 780 L340 765 M340 780 L345 768"></path>
      <path d="M60 790 L56 778 M60 790 L60 775 M60 790 L65 778"></path>
    </g>
    <circle cx="30" cy="690" r="3.4" fill="#FFF4E2"></circle><circle cx="37" cy="697" r="2.6" fill="#F6B9C6"></circle>
    <circle cx="350" cy="720" r="3.4" fill="#FFF4E2"></circle><circle cx="342" cy="728" r="2.6" fill="#FFE08A"></circle>
    <circle cx="320" cy="640" r="3" fill="#F6B9C6"></circle><circle cx="76" cy="740" r="3" fill="#FFE08A"></circle>
  </svg>`;
}

// An open campfire: the fire flickers.
export function FireIcon() {
  return html`<svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true">
    <ellipse cx="20" cy="33" rx="15" ry="4" fill="#4A6328"></ellipse>
    <rect x="8" y="27" width="24" height="5" rx="2.5" fill="#9A6A4A" transform="rotate(-12 20 29)"></rect>
    <rect x="8" y="27" width="24" height="5" rx="2.5" fill="#B07C58" transform="rotate(12 20 29)"></rect>
    <g class="flicker">
      <path d="M20 5 C26 13 30 18 29 24 C28 29 24 31 20 31 C16 31 12 29 11 24 C10 18 15 13 20 5 Z" fill="#F29A47"></path>
      <path d="M20 15 C23 19 25 22 24.5 25 C24 28 22 29 20 29 C18 29 16 28 15.5 25 C15 22 17 19 20 15 Z" fill="#F8C25C"></path>
    </g>
  </svg>`;
}

// A drawn campfire: the paw seal from the gift tickets.
export function PawIcon() {
  return html`<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
    <ellipse cx="16" cy="21" rx="7.5" ry="6.5" fill="#B94735"></ellipse><ellipse cx="7.5" cy="13.5" rx="3" ry="3.8" fill="#B94735"></ellipse>
    <ellipse cx="13" cy="8.5" rx="3" ry="3.8" fill="#B94735"></ellipse><ellipse cx="19" cy="8.5" rx="3" ry="3.8" fill="#B94735"></ellipse>
    <ellipse cx="24.5" cy="13.5" rx="3" ry="3.8" fill="#B94735"></ellipse>
  </svg>`;
}

export function ChevronIcon() {
  return html`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#6E5546" stroke-width="2.4"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5 L16 12 L9 19"></path></svg>`;
}

export function PlusIcon() {
  return html`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6"
    stroke-linecap="round" aria-hidden="true"><path d="M12 5 V19"></path><path d="M5 12 H19"></path></svg>`;
}
