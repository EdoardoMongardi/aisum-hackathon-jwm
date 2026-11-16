// Lofi's chat, face to face. On a phone: Lofi up close at the top with a small emote by his
// head (a question mark while he asks, a heart that pops with every pick, his happiest face when
// a set is complete), how far along you are over the sky, then the words. On a laptop: the big
// campfire stage on the left, with your egg in the circle and the same emotes over Lofi, and the
// words beside it. An ember button throws a few sparks where it was tapped.
import { html, useState } from '../ui.js';
import { CampfireScene, Sparks, weatherFor } from '../components/index.js';
import { eggSeats } from '../lib/campfire.js';
import { t } from '../lib/i18n.js';
import { BackIcon, DeskHead } from './campfire.js';
import { useWide } from './quizstage.js';
import { SoundButton } from './soundbtn.js';

const BASE = '/static/img/campfire/';
const STAGE_LABEL = 'The campfire at night: Lofi the corgi by the fire, and your egg in the circle';

const EMOTES = {
  question: () => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"
    stroke-linejoin="round"><path d="M9 9a3 3 0 1 1 4.2 2.7c-.8.4-1.2 1-1.2 1.8v.5"></path><path d="M12 17.4v.2"></path></svg>`,
  heart: () => html`<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7.5-4.6-7.5-10.1A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 2.3C19.5 15.4 12 20 12 20z"></path></svg>`,
  gift: () => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
    stroke-linejoin="round"><rect x="4" y="9" width="16" height="11" rx="2"></rect><path d="M3.5 9h17M12 9v11"></path>
    <path d="M12 9c-1.5-3.5-5-4-5-1.8C7 9 12 9 12 9s5 0 5-1.8C17 5 13.5 5.5 12 9z"></path></svg>`,
};

// "6 of 15", "about 5 minutes" and one ember per question; or just a label on other screens
// (in English, shown through t()).
function Progress({ step, total, label, left }) {
  if (!total) return html`<div class="progress"><p class="progress__label">${t(label)}</p></div>`;
  return html`<div class="progress">
    <p class="progress__label"><span class="sr-only">${t('Question {step} of {total}', { step, total })}</span><span
      aria-hidden="true">${t('{step} of {total}', { step, total })}</span> ${left && html`<span class="progress__left">${left}</span>`}</p>
    <div class="embers" aria-hidden="true">
      ${Array.from({ length: total }, (_, i) => html`<i key=${i} class=${i + 1 < step ? 'd' : i + 1 === step ? 'n' : undefined}></i>`)}
    </div>
  </div>`;
}

// step/total: the question count (total 0 shows `label` instead). left: "about 5 minutes".
// mood: { emote, key, joy } from useMood. joyable: this screen can make Lofi beam, so his
// happiest picture loads early.
export function ChatShell({ ex, step = 0, total = 0, label = '', left = '', onBack = null, mood = null,
  joyable = false, children }) {
  const wide = useWide();
  const [spark, setSpark] = useState(null);
  const emote = (mood && mood.emote) || 'question';
  const key = mood ? mood.key : 0;
  const joy = Boolean(mood && mood.joy);
  // Caught on the way down, before the button's own click marks it busy.
  function sparkle(e) {
    const button = e.target && e.target.closest ? e.target.closest('.btn--ember, .btn-primary') : null;
    if (!button || button.disabled) return;
    const box = button.getBoundingClientRect();
    const page = e.currentTarget.getBoundingClientRect();
    setSpark((old) => ({ x: box.left - page.left + box.width / 2, y: box.top - page.top + box.height / 2, n: old ? old.n + 1 : 1 }));
  }
  return html`<section class=${joy ? 'lofi-chat is-joy' : 'lofi-chat'} onClickCapture=${sparkle}>
    <div class="stars" aria-hidden="true"></div>
    <${DeskHead} card=${ex && ex.me ? ex.me.card : null} />
    <div class="lc-face" aria-hidden="true">
      <img class="lc-face__img" src=${`${BASE}scene-smile.jpg`} alt="" />
      ${(joyable || joy) && html`<img class="lc-face__img lc-face__img--joy" src=${`${BASE}scene-joy.jpg`} alt="" />`}
      <span key=${`${emote}-${key}`} class=${emote === 'heart' ? 'emote emote--react' : 'emote'}>${(EMOTES[emote] || EMOTES.question)()}</span>
    </div>
    ${wide && ex && html`<div class="lc-stage">
      <${CampfireScene} seats=${eggSeats(ex)} expression=${joy ? 'joy' : 'smile'} emote=${emote} emoteKey=${key}
        weather=${weatherFor(ex.occasion_label)} label=${STAGE_LABEL} />
    </div>`}
    <div class="lc-side">
      <div class="chat-top">
        ${onBack && html`<button type="button" class="icon-btn" aria-label=${ex && ex.solo ? t('My campfires') : t('Back to the campfire')}
          onClick=${onBack}><${BackIcon} /></button>`}
        <${Progress} step=${step} total=${total} label=${label} left=${left} />
        <${SoundButton} />
      </div>
      ${children}
    </div>
    ${spark && html`<span key=${spark.n} class="lc-burst" style=${`left:${spark.x}px;top:${spark.y}px`}><${Sparks} /></span>`}
  </section>`;
}
