// Pieces the mystery friend screens share: a bottom sheet (a centred dialog on a laptop), the
// laptop-width switch, a reduced-motion check and a few small icons.
// A sheet is a real dialog: focus moves into it, Tab stays inside, Escape closes it and focus
// returns to the button that opened it. When the phone keyboard opens, the sheet rises above it.
import { html, useEffect, useRef, useState } from '../ui.js';
import { isZh, t } from '../lib/i18n.js';

const WIDE = '(min-width: 900px)';   // the same width as friend.css and laptop.css
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// In Chinese, a Latin name sits a space apart from the Chinese around it ("等 Jules 打开", but
// "等小明打开"), as the server writes it. English is left as it is.
export const gap = (text) => (isZh() ? text.replace(/([\u3400-\u9fff])(?=[A-Za-z])|([A-Za-z])(?=[\u3400-\u9fff])/g, '$1$2 ') : text);

// True while the window is laptop-wide: the page then shows all three ideas and Ask Lofi beside them.
export function useWide() {
  const [wide, setWide] = useState(() => typeof matchMedia === 'function' && matchMedia(WIDE).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return undefined;
    const query = matchMedia(WIDE);
    const update = () => setWide(query.matches);
    update();
    if (query.addEventListener) query.addEventListener('change', update);
    else query.addListener(update);
    return () => (query.removeEventListener ? query.removeEventListener('change', update) : query.removeListener(update));
  }, []);
  return wide;
}

// Keeps the sheet above the on-screen keyboard (the part of the window the keyboard covers).
function useKeyboardLift(box) {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const update = () => {
      const covered = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      if (box.current) box.current.style.setProperty('--kb', `${Math.round(covered)}px`);
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);
}

// The page behind an open sheet doesn't scroll. Counted, so two sheets in a row never leave it stuck.
let locks = 0;
let bodyOverflow = '';
function lockScroll() {
  if (locks === 0) {
    bodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  locks += 1;
}
function unlockScroll() {
  locks = Math.max(0, locks - 1);
  if (locks === 0) document.body.style.overflow = bodyOverflow;
}

// dismiss: a tap on the dimmed page closes it too. Escape always closes it.
export function Sheet({ label, onClose, children, cls = '', dismiss = true }) {
  const box = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useKeyboardLift(box);
  useEffect(() => {
    const opener = document.activeElement;
    const el = box.current;
    if (el) (el.querySelector('[data-autofocus]') || el).focus({ preventScroll: true });
    lockScroll();
    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        close.current();
        return;
      }
      if (e.key !== 'Tab' || !box.current) return;
      const items = [...box.current.querySelectorAll(FOCUSABLE)].filter((n) => n.getClientRects().length > 0);
      if (!items.length) {
        e.preventDefault();
        return;
      }
      const head = items[0];
      const tail = items[items.length - 1];
      const inside = box.current.contains(document.activeElement);
      if (e.shiftKey && (!inside || document.activeElement === head || document.activeElement === box.current)) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && (!inside || document.activeElement === tail)) {
        e.preventDefault();
        head.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      unlockScroll();
      if (opener && opener.focus && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, []);
  return html`<div class="mf-layer">
    ${dismiss
      ? html`<button type="button" class="scrim" tabindex="-1" aria-label=${t('Close')} onClick=${onClose}></button>`
      : html`<div class="scrim" aria-hidden="true"></div>`}
    <section class=${`sheet ${cls}`} role="dialog" aria-modal="true" aria-label=${label} tabindex="-1" ref=${box}>
      <div class="sheet__grab" aria-hidden="true"></div>
      ${children}
    </section>
  </div>`;
}

const solid = (d) => html`<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d=${d}></path></svg>`;
const line = (paths, width = 2) => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${width}
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const SolidHeart = () => solid('M12 20s-7.5-4.6-7.5-10.1A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 2.3C19.5 15.4 12 20 12 20z');
export const Cross = () => line(html`<path d="M6 6l12 12M18 6 6 18"></path>`, 2.4);
export const Lock = () => line(html`<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5"></rect><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"></path>`);
export const Shield = () => line(html`<path d="M12 3.5 19 6.5v5c0 4.4-3 7.7-7 9-4-1.3-7-4.6-7-9v-5z"></path>`);
export const Paw = () => html`<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><ellipse cx="16" cy="21" rx="7.5" ry="6.5"></ellipse>
  <ellipse cx="7.5" cy="13.5" rx="3" ry="3.8"></ellipse><ellipse cx="13" cy="8.5" rx="3" ry="3.8"></ellipse>
  <ellipse cx="19" cy="8.5" rx="3" ry="3.8"></ellipse><ellipse cx="24.5" cy="13.5" rx="3" ry="3.8"></ellipse></svg>`;
