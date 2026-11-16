// After lighting a campfire: the invite's share bar (C7). Send link for the group chat, the invite
// pictures with their QR code, and the long invite text for anyone who wants it.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { navigate } from '../router.js';
import { t } from '../lib/i18n.js';
import { InviteShare } from '../components/index.js';
import { ErrorBox } from './shared.js';
import { DeskHead, NightHead, Says } from './campfire.js';

// The invite text comes from the server in the page's language (with ?lang=zh on a Chinese link).
// No language switch here: switching reloads the page, and this screen can't come back.
export function InviteScreen({ created, takesPart }) {
  const [invite, setInvite] = useState(null);   // the public invitation, for the pictures
  const [error, setError] = useState(null);
  const load = () => {
    setError(null);
    api.get(`/api/exchanges/${created.exchange_id}/preview`).then(setInvite, setError);
  };
  useEffect(load, [created.exchange_id]);
  const go = () => navigate(`/x/${created.exchange_id}`);
  return html`<section class="night-page night-page--glow lit-page">
    <${DeskHead} lang=${false} />
    <div class="stars"></div>
    <${NightHead} title=${t('Your campfire is lit!')} />
    <${Says} named=${true}>${t("Yay, the fire's going! Send the link to your group chat, or post the picture. Its QR code opens the campfire.")}</${Says}>
    <div class="setup-box">
      <${InviteShare} exchangeId=${created.exchange_id} invite=${invite} message=${created.invite_text}
        failed=${Boolean(error)} />
      <${ErrorBox} error=${error} onRetry=${load} />
    </div>
    <button type="button" class="btn btn--ghost" onClick=${go}>
      ${takesPart ? t('Next: join in yourself') : t('Go to your campfire')}
    </button>
  </section>`;
}
