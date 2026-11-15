// The sign-in button, always with AISUM's full notice under it (A1, A2).
// Inside an in-app browser it shows the open-in-browser guard instead (A3).
import { html, useState } from '../ui.js';
import { track } from '../components/track.js';
import { signIn } from '../auth.js';
import { detectInApp, platformOf } from '../inapp.js';
import { t } from '../lib/i18n.js';
import { useAuth } from './hooks.js';
import { FullNotice } from './notice.js';
import { InAppGuard } from './guard.js';

const DEFAULT_LABEL = 'Sign in with Google';
const FOUND = detectInApp(navigator.userAgent);
let triedAnyway = false;   // "I'm already in Safari" lasts for this page load

// label: in English, shown through t().
export function SignInButton({ label = DEFAULT_LABEL, title = null, onSignedIn, quiet = false }) {
  const { ready } = useAuth();
  const [guard, setGuard] = useState(triedAnyway ? null : FOUND);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  function tap() {
    const pending = signIn();   // first statement: Safari blocks popups opened after an await
    setBusy(true);
    setError(null);
    pending.then(
      (user) => {
        setBusy(false);
        track('signed_in');
        if (onSignedIn) onSignedIn(user);
      },
      (e) => {
        setBusy(false);
        track(e.kind === 'closed' ? 'sign_in_closed' : 'sign_in_error');
        if (e.kind === 'inapp') setGuard({ app: null, platform: platformOf(navigator.userAgent) });
        else setError(e);
      });
  }

  if (guard) {
    const tryAnyway = () => {
      triedAnyway = true;
      setGuard(null);
    };
    return html`<${InAppGuard} found=${guard} title=${title} onTryAnyway=${tryAnyway} />`;
  }
  return html`<div class=${quiet ? 'signin signin--quiet' : 'signin'}>
    <button class=${quiet ? 'btn btn--quiet' : 'btn btn-primary'} onClick=${tap} disabled=${!ready || busy}>
      ${!ready ? t('Getting ready…') : busy ? t('Signing in…') : t(label)}
    </button>
    ${label !== DEFAULT_LABEL && !quiet && html`<p class="hint signin__hint">${t("You'll sign in with Google.")}</p>`}
    <${FullNotice} />
    ${error && html`<p class="error" role="alert">${error.message}</p>`}
    ${error && error.kind !== 'domain' && html`
      <p class="hint">${t('School account not working? Try your personal Gmail.')}</p>`}
  </div>`;
}

// "Use another account": opens Google's account chooser straight from the tap.
export function SwitchAccount() {
  return html`<${SignInButton} label="Use another account" quiet=${true} />`;
}
