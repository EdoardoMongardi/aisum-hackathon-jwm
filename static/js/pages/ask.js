// Ask Lofi about the mystery recipient (H3): up to 5 questions, answered without giving away who
// it is. On a phone it's a bar pinned to the bottom that opens a sheet; on a laptop it stays open
// beside the gift ideas. Answers last for this visit; the count is known after the first answer.
import { html, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { t, tn } from '../lib/i18n.js';
import { NoticeLine } from './notice.js';
import { ErrorBox, lofiRetired } from './shared.js';
import { Portrait } from './campfire.js';
import { Sheet } from './sheet.js';

const LIMIT = 5;
// Asked in the reader's language: Lofi answers questions in Chinese too.
const STARTERS = ['Cozy or sporty?', 'Colours they like?', 'Something for their desk?'];

function useAsk(ex) {
  const [text, setText] = useState('');
  const [answers, setAnswers] = useState([]);   // this visit only
  const [left, setLeft] = useState(null);       // unknown until the first answer
  const [busy, setBusy] = useState(null);       // the question on its way
  const [error, setError] = useState(null);

  async function ask(raw) {
    const question = raw.trim();
    if (!question || busy) return;
    setBusy(question);
    setError(null);
    try {
      const out = await api.post(`/api/exchanges/${ex.exchange_id}/questions`, { question });
      track('question_asked', ex.exchange_id);
      setAnswers((list) => [...list, { question, answer: out.answer }]);
      setLeft(out.remaining);
      setText((now) => (now.trim() === question ? '' : now));
    } catch (err) {
      setError(err);
      if (err.code === 'LIMIT_REACHED') setLeft(0);
    } finally {
      setBusy(null);
    }
  }
  const open = left !== 0 && !lofiRetired(error);
  return { text, setText, answers, left, busy, error, ask, open };
}

function Dots({ left }) {
  return html`<span class="dots5" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => html`<i key=${i} class=${i < left ? '' : 'off'}></i>`)}</span>`;
}

// "3 left" with five dots, or "Up to 5" before the first answer.
function Count({ s, long = false }) {
  const known = s.left != null;
  const words = !known ? (long ? t('Up to {n} questions.', { n: LIMIT }) : t('Up to {n}', { n: LIMIT }))
    : long ? tn(s.left, '{n} question left.', '{n} questions left.') : t('{n} left', { n: s.left });
  return html`${known && html`<${Dots} left=${s.left} />`}<span>${long
    ? t('{count} I answer without giving away who it is.', { count: words }) : words}</span>`;
}

function Talk({ s }) {
  if (!s.answers.length && !s.busy) return null;
  return html`<div class="mf-talk" aria-live="polite">
    ${s.answers.map((a, i) => html`<div key=${i} class="mf-talk__pair">
      <p class="ask-q">${a.question}</p>
      <div class="ask-a"><${Portrait} size="sm" /><p>${a.answer}</p></div>
    </div>`)}
    ${s.busy && html`<div class="mf-talk__pair"><p class="ask-q">${s.busy}</p>
      <div class="ask-a"><${Portrait} size="sm" /><p class="mf-talk__wait">${t('Lofi is thinking…')}</p></div></div>`}
  </div>`;
}

function Form({ s, wide }) {
  const id = wide ? 'mf-ask-wide' : 'mf-ask';
  const asked = s.answers.map((a) => a.question);
  const starters = STARTERS.map((q) => t(q)).filter((q) => !asked.includes(q)).slice(0, wide ? 2 : 3);
  if (!s.open) {
    return s.left === 0 && !s.error && html`<p class="mf-ask__done">${t("That's all {n} questions. Lofi's gift ideas still use everything he knows.", { n: LIMIT })}</p>`;
  }
  return html`<div class="mf-ask__form">
    ${starters.length > 0 && html`<div class="quick mf-ask__starters">${starters.map((q) => html`<button key=${q} type="button"
      class="qchip" disabled=${Boolean(s.busy)} onClick=${() => s.ask(q)}>${q}</button>`)}</div>`}
    <form class="typing-row" onSubmit=${(e) => { e.preventDefault(); s.ask(s.text); }}>
      <label for=${id} class="sr-only">${t('Your question')}</label>
      <input type="text" class="input" id=${id} maxlength="200" placeholder=${t('Ask about them')} value=${s.text}
        disabled=${Boolean(s.busy)} onInput=${(e) => s.setText(e.target.value)} />
      <button type="submit" class="btn btn--ember btn--auto" disabled=${Boolean(s.busy) || !s.text.trim()}>${t('Ask')}</button>
    </form>
    <${NoticeLine} />
  </div>`;
}

// What Lofi knows, as one sentence after "What I know so far:".
const known = (summary) => (/^[A-Z][a-z\s]/.test(summary) && !/^I\b/.test(summary) ? summary[0].toLowerCase() + summary.slice(1) : summary);

export function AskLofi({ ex, summary, wide }) {
  const s = useAsk(ex);
  const [open, setOpen] = useState(false);
  if (wide) {
    return html`<section class="voice voice--flat mf-askpanel" aria-label=${t('Ask Lofi about them')}>
      <div class="mf-askpanel__head"><${Portrait} /><h2 class="section__title">${t('Ask Lofi about them')}</h2></div>
      <p class="mf-count mf-count--long"><${Count} s=${s} long=${true} /></p>
      <${Talk} s=${s} />
      <${ErrorBox} error=${s.error} />
      <${Form} s=${s} wide=${true} />
    </section>`;
  }
  const last = s.answers[s.answers.length - 1];
  return html`<button type="button" class="askbar" aria-haspopup="dialog" onClick=${() => setOpen(true)}>
      <${Portrait} />
      <span class="askbar__text"><span class="askbar__title">${t('Ask Lofi about them')}</span>
        <span class="askbar__sub">${last ? last.answer : t('Would they like something for their desk?')}</span></span>
      <span class="mf-count"><${Count} s=${s} /></span>
    </button>
    ${open && html`<${Sheet} label=${t('Ask Lofi about them')} onClose=${() => setOpen(false)} cls="mf-asksheet">
      <div class="mf-askhead">
        <${Portrait} />
        <div class="mf-askhead__text"><h2 class="section__title">${t('Ask Lofi about them')}</h2>
          <p class="mf-sheet__sub">${t('I answer from what I know, without giving away who it is.')}</p></div>
        <span class="mf-count"><${Count} s=${s} /></span>
      </div>
      ${summary && html`<p class="mf-known">${t('What I know so far: {summary}', { summary: known(summary) })}</p>`}
      <${Talk} s=${s} />
      <${ErrorBox} error=${s.error} />
      <${Form} s=${s} wide=${false} />
    </${Sheet}>`}`;
}
