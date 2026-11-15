// Small building blocks used on every page.
import { Component, html, useEffect, useRef, useState } from '../ui.js';
import { ApiError, GENERIC } from '../api.js';
import { navigate } from '../router.js';
import { copyText } from '../lib/clipboard.js';
import { pastKeysEnd } from '../lib/dates.js';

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
    ${busy ? (busyText || 'One moment…') : children}
  </button>`;
}

export function Loading({ text = 'Loading…' }) {
  return html`<p class="loading" aria-live="polite">${text}</p>`;
}

export function messageOf(error) {
  return error instanceof ApiError ? error.message : GENERIC;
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
    ${onRetry && html`<button class="btn btn-quiet" onClick=${onRetry}>Try again</button>`}
  </div>`;
}

// A friendly full screen (not found, closed, removed...) that still brings a sign-in.
export function Screen({ title, children, startOwn = true }) {
  return html`<section class="screen">
    <div class="speaker"><span class="portrait" aria-hidden="true"><img src="/static/img/campfire/scene-smile.jpg" alt="" /></span>
      <span class="speaker__name">Lofi</span></div>
    <h1>${title}</h1>
    ${children}
    ${startOwn && html`<${Link} href="/new" class="btn btn-primary">Start your own exchange</${Link}>`}
  </section>`;
}

// Copy with a fallback: if the clipboard is blocked (WeChat), the text stays selectable.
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
    <button class="btn" onClick=${copy}>${state === 'copied' ? 'Copied!' : label}</button>
    ${state === 'manual' && html`<p class="hint">Copy is blocked here. Press and hold the text above, then tap Copy.</p>`}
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
    return html`<${Screen} title="Something went wrong" startOwn=${false}>
      <p>Lofi tripped over this page. Refreshing usually fixes it.</p>
      <button class="btn btn-primary" onClick=${() => window.location.reload()}>Refresh</button>
    </${Screen}>`;
  }
}
