// The face-to-face chat page: Lofi by the fire up close (his mouth moves when he asks
// something new), a small emote over his head, progress, then the conversation below.
import { html } from '../ui.js';
import { BackIcon } from './campfire.js';

const SMILE = '/static/img/campfire/scene-smile.jpg';
const TALK = '/static/img/campfire/scene-talk.jpg';

const EMOTES = {
  question: () => html`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#B94735" stroke-width="2.6"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 8.5 C8.5 6.3 10.1 5 12 5 C14 5 15.5 6.3 15.5 8.2 C15.5 10.6 12 11 12 13.6"></path><path d="M12 18.2 V18.4"></path></svg>`,
  gift: () => html`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#B94735" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2" fill="#FFE7A3"></rect><path d="M3 10 H21"></path><path d="M12 10 V20"></path><path d="M12 10 C10.5 6.5 7 6 7 8.2 C7 10 12 10 12 10 C12 10 17 10 17 8.2 C17 6 13.5 6.5 12 10 Z"></path></svg>`,
  heart: () => html`<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 20 C12 20 4 15 4 9.5 C4 6.9 6 5 8.4 5 C10 5 11.3 5.9 12 7.1 C12.7 5.9 14 5 15.6 5 C18 5 20 6.9 20 9.5 C20 15 12 20 12 20 Z" fill="#F08A9B"></path></svg>`,
};

// total: how many questions (0 shows no progress bar, for screens that aren't a question).
export function ChatShell({ step = 1, total = 0, label, emote = 'question', onBack, short = false, talkKey, children }) {
  const bars = Array.from({ length: total }, (_, i) => (i + 1 < step ? 'is-done' : i + 1 === step ? 'is-now' : ''));
  return html`<section class=${`chat-page${short ? ' chat-page--short' : ''}`}>
    <div class="chat-hero" aria-hidden="true">
      <img src=${SMILE} alt="" />
      <img key=${talkKey} class="chat-hero__talk" src=${TALK} alt="" />
    </div>
    <span class="chat-emote" aria-hidden="true">${(EMOTES[emote] || EMOTES.question)()}</span>
    <div class="chat-hud">
      ${onBack && html`<button type="button" class="hud__home" aria-label="Back to the campfire" onClick=${onBack}><${BackIcon} /></button>`}
      <div class="chat-hud__progress">
        <p class="chat-hud__label">${label}</p>
        ${total > 0 && html`<div class="chat-hud__bar" style=${`--n:${total}`} aria-hidden="true">
          ${bars.map((c, i) => html`<span key=${i} class=${c}></span>`)}
        </div>`}
      </div>
    </div>
    <div class="chat-col">${children}</div>
  </section>`;
}
