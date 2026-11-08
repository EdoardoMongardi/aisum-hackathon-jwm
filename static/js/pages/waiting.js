// The waiting room (journey 6.2 step 6, S1): who joined, who is ready, invite more, your card.
// The organizer also gets their tools here.
import { html } from '../ui.js';
import { formatDay } from '../lib/dates.js';
import { isFinished } from '../lib/steps.js';
import { inviteText } from '../lib/text.js';
import { PersonaCard } from '../components/index.js';
import { personaFor, useMeta } from './hooks.js';
import { CopyBox } from './shared.js';
import { OrganizerPanel } from './organizer.js';

export function Waiting({ ex, onEx, onChangeVote }) {
  const { meta } = useMeta();
  const me = ex.me;
  const link = `${window.location.origin}/x/${ex.exchange_id}`;
  const lucky = ex.budget.mode === 'lucky';
  return html`<section class="stack">
    ${me.participates && html`<p class="ok">You're all set! ${ex.is_organizer
      ? 'Draw names once everyone is ready.'
      : `${ex.organizer_first_name} will draw names once everyone is ready.`}</p>`}
    ${me.personal_date && html`<p class="hint">You asked for your gift by ${formatDay(me.personal_date)}.</p>`}
    <div class="card">
      <h2>${ex.member_count} of ${ex.max_members} joined</h2>
      <ul class="members">
        ${ex.members.map((m) => html`<li key=${m.ref}>
          <span>${m.first_name}${m.is_me ? ' (you)' : ''}${m.is_organizer ? ' · organizer' : ''}</span>
          <span class=${isFinished(ex, m) ? 'status done' : 'status'}>${isFinished(ex, m) ? 'ready' : 'still joining'}</span>
        </li>`)}
      </ul>
      <p class="hint">${lucky ? `${ex.voted_count} voted · ` : ''}${ex.quiz_done_count} finished the quiz</p>
    </div>
    ${ex.is_organizer && html`<${OrganizerPanel} ex=${ex} onEx=${onEx} />`}
    <div class="card stack">
      <h2>Invite more</h2>
      <${CopyBox} text=${inviteText(ex, link)} label="Copy invite" multiline=${true} />
    </div>
    ${me.card && html`<div class="stack">
      <h2>Your card</h2>
      <${PersonaCard} card=${me.card} persona=${personaFor(meta, me.card.type)} />
    </div>`}
    ${me.participates && lucky && html`<button class="btn-link" onClick=${onChangeVote}>Change my budget vote</button>`}
  </section>`;
}
