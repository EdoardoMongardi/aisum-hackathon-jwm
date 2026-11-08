// Lofi's welcome by the campfire: one line per tap of Next, and Lofi changes his expression
// with every line, so it's clear he's the one talking. Ends with an invitation to the chat.
// Someone who already started the chat gets a short "welcome back" instead. After "Maybe
// later" (or on the way back), who's here and the invite are one tap away; the organizer
// can also remove someone or edit the name and gift day before finishing their own chat.
import { html, useState } from '../ui.js';
import { INTRO_FACES, eggSeats, introLines } from '../lib/campfire.js';
import { Dialog, Hud, ScenePage } from './campfire.js';
import { GroupTools } from './roster.js';
import { EditExchange } from './edit.js';

function NextIcon() {
  return html`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5 L16 12 L9 19"></path></svg>`;
}

export function IntroView({ ex, justJoined, onChat, onEx }) {
  const [step, setStep] = useState(0);
  const [later, setLater] = useState(false);
  const lines = introLines(ex);
  const last = lines.length - 1;
  const started = ex.members.some((m) => m.is_me && m.quiz_started);
  const hud = html`<${Hud} ex=${ex} chip=${`${ex.member_count} of ${ex.max_members}`} />`;
  const seats = eggSeats(ex, { justJoined });

  if (started || later) {
    return html`<${ScenePage} hud=${hud} seats=${seats} expression=${later ? 'smile' : 'talk'}>
      <${Dialog} live=${true}>
        <p class="dialog__text">${later
          ? "No rush! I'll be right here by the fire whenever you're ready for our chat."
          : 'Welcome back! Your egg has started to crack. Shall we finish our chat? Just a few more questions.'}</p>
        <button type="button" class="btn btn-primary" onClick=${onChat}>${later ? "I'm ready, let's chat" : "Let's keep chatting"}</button>
        <${GroupTools} ex=${ex} organizer=${ex.is_organizer} onEx=${onEx} look="links">
          ${ex.is_organizer && html`<${EditExchange} ex=${ex} onEx=${onEx} />`}
        </${GroupTools}>
      </${Dialog}>
    </${ScenePage}>`;
  }

  return html`<${ScenePage} hud=${hud} seats=${seats} expression=${INTRO_FACES[step]}>
    <${Dialog} live=${true}>
      ${step < last && html`<button type="button" class="dialog__skip" onClick=${() => setStep(last)}>Skip</button>`}
      <p class="dialog__text dialog__text--steady">${lines[step]}</p>
      ${step < last
        ? html`<div class="next-row">
            <div class="dots" aria-hidden="true">
              ${lines.map((_, i) => html`<span key=${i} class=${i === step ? 'is-on' : ''}></span>`)}
            </div>
            <button type="button" class="btn btn-primary" onClick=${() => setStep(step + 1)}>Next <${NextIcon} /></button>
          </div>`
        : html`<div class="dialog__pair">
            <button type="button" class="btn" onClick=${() => setLater(true)}>Maybe later</button>
            <button type="button" class="btn btn-primary" onClick=${onChat}>Yes, let's chat</button>
          </div>`}
    </${Dialog}>
  </${ScenePage}>`;
}
