// After lighting a campfire: the ready-made invite to paste in the group chat (C7).
import { html } from '../ui.js';
import { navigate } from '../router.js';
import { canShare, shareText } from '../lib/clipboard.js';
import { CopyBox } from './shared.js';
import { DeskHead, NightHead, Says } from './campfire.js';
import { ShareIcon } from './icons.js';

export function InviteScreen({ created, takesPart }) {
  const go = () => navigate(`/x/${created.exchange_id}`);
  return html`<section class="night-page night-page--glow lit-page">
    <${DeskHead} />
    <div class="stars"></div>
    <${NightHead} title="Your campfire is lit!" />
    <${Says} named=${true}>Yay, the fire's going! Paste this invite in your group chat. It reminds
      everyone to open the link in Safari or Chrome.</${Says}>
    <div class="setup-box">
      <${CopyBox} text=${created.invite_text} label="Copy invite" multiline=${true} />
      ${canShare() && html`<button type="button" class="btn" onClick=${() => shareText(created.invite_text)}><${ShareIcon} />Share…</button>`}
      <p class="setup-box__help">Just the link:</p>
      <${CopyBox} text=${created.invite_url} label="Copy link" />
    </div>
    <button type="button" class="btn btn-primary" onClick=${go}>
      ${takesPart ? 'Next: join in yourself' : 'Go to your campfire'}
    </button>
  </section>`;
}
