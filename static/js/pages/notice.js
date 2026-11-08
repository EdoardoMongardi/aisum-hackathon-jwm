// AISUM's required notice (A2, AGENTS.md hard rule 5). Do not reword it.
import { html } from '../ui.js';

export const PRIVACY_URL = 'https://aisum-hackathon.web.app/privacy';

// Full text: right under every sign-in button.
export function FullNotice() {
  return html`<p class="notice-full">
    Built for AISUM Hackathon 2026. Signing in creates an account in a Google Cloud project
    AISUM operates. Your searches are sent to AISUM's services to produce results and are
    logged there against this app, not against your account. The team that built this app
    can see the email you sign in with.
    ${' '}<a href=${PRIVACY_URL} target="_blank" rel="noopener">Privacy notice</a>
  </p>`;
}

// Short line: inside the same box as every typing field, so it scrolls into view with the
// field when the phone keyboard opens. Never position: fixed.
export function NoticeLine() {
  return html`<p class="notice-line">
    Your searches are sent to AISUM's services and logged against this app, not against your
    account. The team that built this app can see the email you sign in with.
    ${' '}<a href=${PRIVACY_URL} target="_blank" rel="noopener">Privacy notice</a>
  </p>`;
}
