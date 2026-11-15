// "Open this in Safari or Chrome": shown instead of the sign-in button inside in-app
// browsers (A3), and when a popup gets blocked anyway.
import { html } from '../ui.js';
import { appName, canonicalLink, chromeIntent, openSteps } from '../inapp.js';
import { t, withLang } from '../lib/i18n.js';
import { CopyBox } from './shared.js';

export function InAppGuard({ found, title, onTryAnyway }) {
  // From a Chinese page, the copied link opens in Chinese in the browser too.
  const link = withLang(canonicalLink(window.location.href));
  const browser = found.platform === 'ios' ? 'Safari' : 'Chrome';
  const inside = found.app ? appName(found.app) : t("this app's browser");
  const [before, after] = t("You're opening {title}.").split('{title}');
  return html`<section class="guard card stack" aria-live="polite">
    <h2>${t('Open this in {browser}', { browser })}</h2>
    ${title && html`<p>${before}<strong>${title}</strong>${after}</p>`}
    <p>${t("Google sign-in doesn't work inside {app}. It takes 5 seconds:", { app: inside })}</p>
    <ol class="steps">${openSteps(found).map((s) => html`<li key=${s}>${s}</li>`)}</ol>
    ${found.platform === 'android' && found.app !== 'WeChat' && html`
      <a class="btn btn-primary" href=${chromeIntent(link)}>${t('Open in Chrome')}</a>`}
    <p>${t('Or copy the link and paste it into {browser}:', { browser })}</p>
    <${CopyBox} text=${link} label="Copy link" />
    <button class="btn-link" onClick=${onTryAnyway}>${t("I'm already in Safari or Chrome, try anyway")}</button>
  </section>`;
}
