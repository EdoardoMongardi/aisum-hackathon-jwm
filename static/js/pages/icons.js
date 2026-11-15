// The interface's line icons, drawn at 24 x 24 in the current text color.
import { html } from '../ui.js';

const svg = (paths, width = 1.9) => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${width}
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const HomeIcon = () => svg(html`<path d="M4 11.5 12 5l8 6.5"></path><path d="M6.5 10v9h11v-9"></path>`);
export const BackIcon = () => svg(html`<path d="m14.5 5.5-6.5 6.5 6.5 6.5"></path>`, 2.2);
export const NextIcon = () => svg(html`<path d="m9.5 5.5 6.5 6.5-6.5 6.5"></path>`, 2.4);
export const CloseIcon = () => svg(html`<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"></path>`, 2.2);
export const PlusIcon = () => svg(html`<path d="M12 5.5v13M5.5 12h13"></path>`, 2.2);
export const MinusIcon = () => svg(html`<path d="M5.5 12h13"></path>`, 2.2);
export const CheckIcon = () => svg(html`<path d="m5.5 12.5 4 4 9-9.5"></path>`, 2.6);
export const CalendarIcon = () => svg(html`<rect x="4" y="5.5" width="16" height="14" rx="3"></rect><path d="M4 10h16M9 3.5v4M15 3.5v4"></path>`, 2);
export const TicketIcon = () => svg(html`<path d="M4 8.5a2 2 0 0 0 2-2h12a2 2 0 0 0 2 2v7a2 2 0 0 0-2 2H6a2 2 0 0 0-2-2z"></path><path d="M9.5 7v10" stroke-dasharray="1.6 2.2"></path>`, 2);
export const GiftIcon = () => svg(html`<rect x="4" y="9" width="16" height="11" rx="2"></rect><path d="M3.5 9h17M12 9v11"></path><path d="M12 9c-1.5-3.5-5-4-5-1.8C7 9 12 9 12 9s5 0 5-1.8C17 5 13.5 5.5 12 9z"></path>`, 2);
export const MailIcon = () => svg(html`<rect x="3.5" y="6" width="17" height="12.5" rx="2.5"></rect><path d="m4.5 7.5 7.5 6 7.5-6"></path>`, 1.8);
export const HandIcon = () => svg(html`<path d="M8 12.5V6.8a1.5 1.5 0 0 1 3 0V11M11 10.5V5.3a1.5 1.5 0 0 1 3 0v5.4M14 10.6V6.8a1.5 1.5 0 0 1 3 0v6.4c0 3.6-2.4 6.3-5.6 6.3-2.4 0-3.8-1.1-5.2-3.2L4.6 13a1.5 1.5 0 0 1 2.4-1.8L8 12.5"></path>`, 1.8);
export const WhoIcon = () => svg(html`<circle cx="12" cy="12" r="8.5" stroke-dasharray="2.2 3.1"></circle><path d="M12 8.6c1.7 1.7 2.4 3 2.4 4.3a2.4 2.4 0 1 1-4.8 0c0-1.3.7-2.6 2.4-4.3z"></path>`, 1.8);
export const InviteIcon = MailIcon;
export const CardIcon = () => svg(html`<rect x="5.5" y="3.5" width="13" height="17" rx="2.5"></rect><circle cx="12" cy="10" r="2.6"></circle><path d="M8.5 16.5c.8-1.6 2-2.4 3.5-2.4s2.7.8 3.5 2.4"></path>`, 1.8);
export const BudgetIcon = TicketIcon;
export const EditIcon = () => svg(html`<path d="M5 19l1-4.2L15.6 5.2a1.8 1.8 0 0 1 2.6 0l.6.6a1.8 1.8 0 0 1 0 2.6L9.2 18 5 19z"></path><path d="M13.8 7l3.2 3.2"></path>`, 1.8);
export const ReplayIcon = () => svg(html`<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"></path><path d="M4.5 4.5v3.6h3.6"></path>`, 1.8);
export const ShareIcon = () => svg(html`<path d="M12 4v11M7.5 8.5 12 4l4.5 4.5"></path><path d="M5.5 13.5v4a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-4"></path>`, 1.9);
export const CopyIcon = () => svg(html`<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"></rect><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"></path>`, 1.8);
export const HeartIcon = ({ filled = false }) => html`<svg viewBox="0 0 24 24" fill=${filled ? 'currentColor' : 'none'} stroke="currentColor"
  stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.1A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 2.3C19.5 15.4 12 20 12 20z"></path></svg>`;
export const FlameIcon = () => svg(html`<path d="M12 3.5c3.6 3.4 5.5 6.3 5.5 9.4a5.5 5.5 0 1 1-11 0c0-1.9.8-3.6 2.2-5 .3 1.5 1 2.6 2 3.1-.1-2.8.4-5.1 1.3-7.5z"></path>`, 2);
export const EggIcon = () => svg(html`<path d="M12 3.5c3.6 0 6.5 5 6.5 9.3A6.5 6.5 0 0 1 5.5 12.8C5.5 8.5 8.4 3.5 12 3.5z"></path>`, 2);
export const CrackIcon = () => svg(html`<path d="M12 3.5c3.6 0 6.5 5 6.5 9.3A6.5 6.5 0 0 1 5.5 12.8C5.5 8.5 8.4 3.5 12 3.5z"></path><path d="M6 12.4l2.2-1.8 2 2 1.8-2.1 1.9 2.1 2-2 2.1 1.8"></path>`, 2);
export const ChatIcon = () => svg(html`<path d="M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2V14a2 2 0 0 1-2 2H11l-4 3.5V16h-.5a2 2 0 0 1-2-2z"></path>`, 2);
export const ShieldIcon = () => svg(html`<path d="M12 3.5 19 6v5c0 4.4-2.9 7.7-7 9.5-4.1-1.8-7-5.1-7-9.5V6z"></path><path d="M9.5 12l1.8 1.8 3.4-3.6"></path>`, 2);
export const ChevronIcon = () => html`<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.5 5.5 6.5 6.5-6.5 6.5"></path></svg>`;
export const PawIcon = () => html`<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><ellipse cx="12" cy="15.6" rx="5" ry="4.3"></ellipse>
  <ellipse cx="6.3" cy="10.4" rx="2" ry="2.5"></ellipse><ellipse cx="9.9" cy="7" rx="2" ry="2.5"></ellipse>
  <ellipse cx="14.1" cy="7" rx="2" ry="2.5"></ellipse><ellipse cx="17.7" cy="10.4" rx="2" ry="2.5"></ellipse></svg>`;

// The ring in the ready pill: how many of the group are ready.
export function ReadyRing({ part = 0, of = 1 }) {
  const full = 50.27;
  const done = of > 0 ? Math.min(1, part / of) * full : 0;
  return html`<svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="8" fill="none" stroke="rgba(242,240,250,.2)" stroke-width="2.6"></circle>
    <circle cx="11" cy="11" r="8" fill="none" stroke="#FFB547" stroke-width="2.6" stroke-linecap="round"
      stroke-dasharray=${`${done.toFixed(2)} ${full}`} transform="rotate(-90 11 11)"></circle></svg>`;
}
export const LockIcon = () => svg(html`<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5"></rect><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"></path>`, 2);
