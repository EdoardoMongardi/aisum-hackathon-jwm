// "Open this in Safari or Chrome": shown instead of the sign-in button inside in-app
// browsers (A3), and when a popup gets blocked anyway.
import { html } from '../ui.js';
import { canonicalLink, chromeIntent, openSteps } from '../inapp.js';
import { CopyBox } from './shared.js';

export function InAppGuard({ found, title, onTryAnyway }) {
  const link = canonicalLink(window.location.href);
  const browser = found.platform === 'ios' ? 'Safari' : 'Chrome';
  const appName = found.app || "this app's browser";
  return html`<section class="guard card stack" aria-live="polite">
    <h2>Open this in ${browser}</h2>
    ${title && html`<p>You're opening <strong>${title}</strong>.</p>`}
    <p>Google sign-in doesn't work inside ${appName}. It takes 5 seconds:</p>
    <ol class="steps">${openSteps(found).map((s) => html`<li key=${s}>${s}</li>`)}</ol>
    ${found.platform === 'android' && found.app !== 'WeChat' && html`
      <a class="btn btn-primary" href=${chromeIntent(link)}>Open in Chrome</a>`}
    <p>Or copy the link and paste it into ${browser}:</p>
    <${CopyBox} text=${link} label="Copy link" />
    <button class="btn-link" onClick=${onTryAnyway}>I'm already in Safari or Chrome, try anyway</button>
  </section>`;
}
