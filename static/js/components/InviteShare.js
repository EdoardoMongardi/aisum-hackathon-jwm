// The invite's share bar (C7): the invite link, the invite pictures with their QR code, and the
// long invite text for anyone who wants it. invite: the public invitation (PreviewOut, or the
// ExchangeOut that contains it); null while it loads, and the pictures wait for it. failed: it
// didn't load, so no pictures are coming. quiet: where the page's ember button is something else.
import { html } from '../ui.js';
import { renderInviteImage } from './inviteImage.js';
import { ShareBar, usePictures } from './ShareBar.js';
import { inviteShareUrl } from './brand.js';

export function InviteShare({ exchangeId, invite = null, message = '', failed = false, quiet = false }) {
  const key = invite ? JSON.stringify([invite.exchange_id, invite.name, invite.organizer_first_name,
    invite.occasion_label, invite.gift_day, invite.budget, invite.member_count]) : '';
  const pictures = usePictures((size) => renderInviteImage(invite, size), key);
  return html`<${ShareBar} kind="invite" url=${inviteShareUrl(exchangeId)} pictures=${pictures}
    drawing=${!failed} error=${pictures.error} onRetry=${pictures.retry} message=${message} quiet=${quiet} />`;
}
