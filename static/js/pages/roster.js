// The tools around the circle: who's here (the organizer can remove someone before the draw,
// D5), the invite to copy or share, and your own Gift Personality card to save or share.
import { html, useState } from '../ui.js';
import { api } from '../api.js';
import { isFinished, missingText } from '../lib/steps.js';
import { inviteText } from '../lib/text.js';
import { canShare, shareText } from '../lib/clipboard.js';
import { CardShare, PersonaCard } from '../components/index.js';
import { personaFor, useMeta } from './hooks.js';
import { CopyBox, ErrorBox } from './shared.js';
import { PersonaRow } from './campfire.js';

// Your card in one row; the full card and its save-or-share tools one tap away.
export function MyCard({ ex }) {
  const { meta } = useMeta();
  const [open, setOpen] = useState(false);
  const card = ex.me.card;
  if (!card) return null;
  const persona = personaFor(meta, card.type);
  return html`<${PersonaRow} card=${card} vibe=${persona && persona.vibe} />
    ${open
      ? html`<div class="dialog__panel"><${PersonaCard} card=${card} persona=${persona} /><${CardShare} card=${card} /></div>`
      : html`<button type="button" class="btn btn-primary" onClick=${() => setOpen(true)}>Save or share my card</button>`}`;
}

function WhoIsHere({ ex, organizer, onEx }) {
  const [busy, setBusy] = useState(null);   // the ref being removed
  const [error, setError] = useState(null);
  async function remove(m) {
    if (busy) return;
    if (!window.confirm(`Remove ${m.first_name}? They can't rejoin with this Google account.`)) return;
    setBusy(m.ref);
    setError(null);
    try {
      onEx(await api.del(`/api/exchanges/${ex.exchange_id}/members/${m.ref}`));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }
  const lucky = ex.budget.mode === 'lucky';
  const counts = [`${ex.member_count} of ${ex.max_members} joined`, lucky && `${ex.voted_count} ticked a budget`,
    `${ex.quiz_done_count} finished the chat`].filter(Boolean).join(' · ');
  return html`<div class="dialog__panel">
    <ul class="members">
      ${ex.members.map((m) => html`<li key=${m.ref}>
        <span>${m.first_name}${m.is_me ? ' (you)' : ''}${m.is_organizer ? ' · host' : ''}</span>
        <span class=${isFinished(ex, m) ? 'status done' : 'status'}>
          ${organizer ? missingText(ex, m) : isFinished(ex, m) ? 'ready' : 'still joining'}</span>
        ${organizer && !m.is_me && html`<button type="button" class="btn-link danger" disabled=${Boolean(busy)}
          onClick=${() => remove(m)}>${busy === m.ref ? 'Removing…' : 'Remove'}</button>`}
      </li>`)}
    </ul>
    <p class="dialog__small">${counts}</p>
    <${ErrorBox} error=${error} />
  </div>`;
}

function InviteMore({ ex }) {
  const text = inviteText(ex, `${window.location.origin}/x/${ex.exchange_id}`);
  return html`<div class="dialog__panel">
    <p class="dialog__small">Paste this in the group chat. It reminds people to open the link in Safari or Chrome.</p>
    <${CopyBox} text=${text} label="Copy invite" multiline=${true} />
    ${canShare() && html`<button type="button" class="btn" onClick=${() => shareText(text)}>Share…</button>`}
  </div>`;
}

// look: 'buttons' (two big buttons, for members) or 'links' (small links, for the host);
// children are more links for the same row.
export function GroupTools({ ex, organizer = false, onEx, look = 'buttons', children }) {
  const [open, setOpen] = useState(null);   // 'who' | 'invite'
  const toggle = (key) => setOpen(open === key ? null : key);
  const closed = ex.status === 'drawn';
  const links = look === 'links';
  const kind = links ? 'btn-link' : 'btn';
  return html`<div class=${links ? 'dialog__links' : 'dialog__row'}>
      <button type="button" class=${kind} aria-expanded=${open === 'who' ? 'true' : 'false'} onClick=${() => toggle('who')}>Who's here</button>
      ${!closed && html`<button type="button" class=${kind} aria-expanded=${open === 'invite' ? 'true' : 'false'}
        onClick=${() => toggle('invite')}>${links ? 'Invite more friends' : 'Invite friends'}</button>`}
      ${children}
    </div>
    ${open === 'who' && html`<${WhoIsHere} ex=${ex} organizer=${organizer && !closed} onEx=${onEx} />`}
    ${open === 'invite' && html`<${InviteMore} ex=${ex} />`}`;
}
