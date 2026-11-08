// After creating: the ready-made invite to paste in the group chat (C7).
import { html } from '../ui.js';
import { navigate } from '../router.js';
import { canShare, shareText } from '../lib/clipboard.js';
import { CopyBox } from './shared.js';

export function InviteScreen({ created, takesPart }) {
  const go = () => navigate(`/x/${created.exchange_id}`);
  const share = () => {
    shareText(created.invite_text);
  };
  return html`<section class="stack">
    <h1>Your exchange is ready 🎉</h1>
    <p>Paste this in the group chat. It reminds people to open the link in Safari or Chrome.</p>
    <${CopyBox} text=${created.invite_text} label="Copy invite" multiline=${true} />
    ${canShare() && html`<button class="btn" onClick=${share}>Share…</button>`}
    <p class="hint">Just the link:</p>
    <${CopyBox} text=${created.invite_url} label="Copy link" />
    <button class="btn btn-primary" onClick=${go}>
      ${takesPart ? 'Next: join in yourself' : 'Go to your exchange'}
    </button>
  </section>`;
}
