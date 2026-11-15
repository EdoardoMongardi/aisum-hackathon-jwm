// Small building blocks used on every page.
import { Component, html, useEffect, useRef, useState } from '../ui.js';
import { ApiError, GENERIC } from '../api.js';
import { navigate } from '../router.js';
import { copyText } from '../lib/clipboard.js';
import { pastKeysEnd } from '../lib/dates.js';
import { isZh, t } from '../lib/i18n.js';

// Corgift, with a small flame for the dot on the i.
export function Wordmark() {
  return html`<span aria-hidden="true">Corg<span class="wordmark__i">ı<span class="wordmark__flame"></span></span>ft</span><span class="sr-only">Corgift</span>`;
}

export function Link({ href, children, ...rest }) {
  function go(e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(href);
  }
  return html`<a href=${href} onClick=${go} ...${rest}>${children}</a>`;
}

// Disabled while its request runs, so a double tap sends one request.
export function Button({ onClick, busy = false, disabled = false, kind = 'primary', busyText, children }) {
  return html`<button class=${`btn btn-${kind}`} onClick=${onClick}
    disabled=${disabled || busy} aria-busy=${busy ? 'true' : 'false'}>
    ${busy ? (busyText || t('One moment…')) : children}
  </button>`;
}

// text: in English, shown through t().
export function Loading({ text = 'Loading…' }) {
  return html`<p class="loading" aria-live="polite">${t(text)}</p>`;
}

// What each error code means, for a Chinese page when the server's exact sentence isn't in the
// dictionary (sentences with names or dates in them).
const BY_CODE = {
  NOT_FOUND: "We couldn't find that. Check the link?",
  NOT_MEMBER: "You're not in this exchange.",
  NOT_ORGANIZER: 'Only the organizer can do that.',
  NOT_LUCKY: 'Everyone gives the same amount here, so there are no tickets.',
  EXCHANGE_DRAWN: 'The draw already happened.',
  EXCHANGE_FULL: 'This exchange is full',
  TOO_FEW_PARTICIPANTS: 'A draw needs 3 to 16 people.',
  NOT_DRAWN: "The organizer hasn't drawn yet.",
  NO_AMOUNT_YET: 'Pick and scratch your ticket first!',
  TICKET_TAKEN: 'Someone just took that ticket. Pick another one!',
  ALREADY_HAS_TICKET: 'You already have your ticket.',
  QUIZ_NOT_DONE: 'Lofi is still getting to know your recipient.',
  NOT_YET: "It's not time yet. Hang tight!",
  LIMIT_REACHED: "You've hit the limit for now.",
  LOFI_UNAVAILABLE: "Lofi can't help right now. Try again in a minute.",
  NO_GIFTS_FOUND: "Lofi couldn't find gifts right now. Try different feedback: this didn't use up a round.",
  NOT_EVERYONE_FINISHED: 'Some people still need to finish. Remind them in the group chat, or remove them.',
  REMOVED: 'The organizer removed you from this exchange.',
  TOO_LATE: "It's too late for that now.",
  VALIDATION: 'Something in the form needs another look.',
  BUSY: 'Lots of people at once! Try again in a moment.',
  QUESTION_IN_PROGRESS: 'Lofi is still thinking about your last question.',
  ROUND_IN_PROGRESS: 'Lofi is still searching. Hang on a few seconds!',
  NETWORK: "Can't reach Corgift. Check your connection and try again.",
  STREAM_ENDED: 'Lofi lost the connection. Any finished round is saved below.',
  SIGN_IN: 'Please sign in to keep going.',
  UNAUTHORIZED: 'Please sign in to keep going.',
};

// The server writes errors in English with a stable code. English pages show them as they are;
// Chinese pages show the sentence's own translation, else what its code means.
export function messageOf(error) {
  if (!(error instanceof ApiError)) return t(GENERIC);
  if (!isZh() || /[㐀-鿿]/.test(error.message)) return error.message;
  const exact = t(error.message);
  return exact !== error.message ? exact : t(BY_CODE[error.code] || GENERIC);
}

// After AISUM's keys stop (Dec 3, 1:00 PM PT), the server answers LOFI_UNAVAILABLE with
// "Lofi has retired for the season". That's final: show the message, offer no Try again.
export function lofiRetired(error) {
  return Boolean(error) && error.code === 'LOFI_UNAVAILABLE' && pastKeysEnd();
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return html`<div class="error" role="alert">
    <p>${messageOf(error)}</p>
    ${onRetry && html`<button class="btn btn-quiet" onClick=${onRetry}>${t('Try again')}</button>`}
  </div>`;
}

// A friendly full screen (not found, closed, removed...) that still brings a sign-in.
export function Screen({ title, children, startOwn = true }) {
  return html`<section class="screen">
    <div class="speaker"><span class="portrait" aria-hidden="true"><img src="/static/img/campfire/scene-smile.jpg" alt="" /></span>
      <span class="speaker__name">Lofi</span></div>
    <h1>${title}</h1>
    ${children}
    ${startOwn && html`<${Link} href="/new" class="btn btn-primary">${t('Start your own exchange')}</${Link}>`}
  </section>`;
}

// Copy with a fallback: if the clipboard is blocked (WeChat), the text stays selectable.
// label: in English, shown through t().
export function CopyBox({ text, label = 'Copy', multiline = false }) {
  const [state, setState] = useState('idle');   // idle | copied | manual
  const field = useRef(null);
  async function copy() {
    const ok = await copyText(text);
    setState(ok ? 'copied' : 'manual');
  }
  useEffect(() => {
    if (state === 'manual' && field.current) {
      field.current.focus();
      field.current.select();
    }
  }, [state]);
  const select = (e) => e.target.select();
  return html`<div class="copybox">
    ${multiline
      ? html`<textarea readonly ref=${field} rows="5" value=${text} onFocus=${select} />`
      : html`<input readonly ref=${field} value=${text} onFocus=${select} />`}
    <button class="btn" onClick=${copy}>${state === 'copied' ? t('Copied!') : t(label)}</button>
    ${state === 'manual' && html`<p class="hint">${t('Copy is blocked here. Press and hold the text above, then tap Copy.')}</p>`}
  </div>`;
}

// Catches a crash in one page so the rest of the app keeps working.
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  componentDidCatch(error) {
    console.error('[page]', error);
    this.setState({ failed: true });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return html`<${Screen} title=${t('Something went wrong')} startOwn=${false}>
      <p>${t('Lofi tripped over this page. Refreshing usually fixes it.')}</p>
      <button class="btn btn-primary" onClick=${() => window.location.reload()}>${t('Refresh')}</button>
    </${Screen}>`;
  }
}
