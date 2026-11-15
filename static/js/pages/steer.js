// Steering Lofi's next round: one tap on a chip ("Something cooler", "Cozier", "More practical"),
// or a few words of your own. Both go through the same round request as feedback; a chip sends
// its English words and shows them in the reader's language.
import { html, useState } from '../ui.js';
import { play } from '../lib/sound.js';
import { t } from '../lib/i18n.js';
import { NoticeLine } from './notice.js';
import { CHIPS } from './rounds.js';
import { Sheet } from './sheet.js';

// onSay: opens the "say it my way" sheet (phone only).
export function Chips({ g, onSay = null }) {
  if (!g.canMore) return null;
  const going = g.busy ? g.busy.word : null;
  return html`<div class="quick mf-quick" role="group" aria-label=${t('Not quite? Ask Lofi for another round')}>
    <span class="mf-quick__label">${t('Not quite?')}</span>
    ${CHIPS.map(([words, word]) => html`<button key=${word} type="button" class=${going === word ? 'qchip is-on' : 'qchip'}
      disabled=${Boolean(g.busy)} onClick=${() => { play('sweep'); g.ask(words, word); }}>${t(words)}</button>`)}
    ${onSay && html`<button type="button" class="qchip" disabled=${Boolean(g.busy)} aria-haspopup="dialog" onClick=${onSay}>${t('Say it my way')}</button>`}
  </div>`;
}

// The typing box and AISUM's notice, together. onSent: runs once the round is asked for.
function SayIt({ g, wide = false, onSent = null }) {
  const [text, setText] = useState('');
  const id = wide ? 'mf-say-wide' : 'mf-say';
  function send(e) {
    e.preventDefault();
    if (g.busy) return;
    play('sweep');
    g.ask(text, null);
    setText('');
    if (onSent) onSent();
  }
  return html`<form class="typing-row mf-say" onSubmit=${send}>
      <label for=${id} class="sr-only">${wide ? t('Or say it your way') : t('What should Lofi try next?')}</label>
      <input type="text" class="input" id=${id} maxlength="200" data-autofocus=${wide ? undefined : 'true'} value=${text}
        placeholder=${wide ? t('Or say it your way: less candles, more music') : t('Less candles, more music')}
        onInput=${(e) => setText(e.target.value)} />
      <button type="submit" class=${wide ? 'btn btn--glass btn--auto' : 'btn btn--ember btn--auto'} disabled=${Boolean(g.busy)}>${t('More ideas')}</button>
    </form>
    <${NoticeLine} />`;
}

export function SteerSheet({ g, onClose }) {
  return html`<${Sheet} label=${t('Tell Lofi what missed')} onClose=${onClose} cls="mf-steer-sheet">
    <h2 class="steer__title">${t('What should I try next?')}</h2>
    <p class="mf-sheet__sub">${t("A few words is plenty. I'll use it for the next round.")}</p>
    <${SayIt} g=${g} onSent=${onClose} />
  </${Sheet}>`;
}

// The laptop: the chips and the typing box under the ideas, always open.
export function SteerWide({ g }) {
  if (!g.canMore) return null;
  return html`<section class="mf-steer" aria-label=${t('Steer Lofi')}>
    <${Chips} g=${g} />
    <${SayIt} g=${g} wide=${true} />
  </section>`;
}
