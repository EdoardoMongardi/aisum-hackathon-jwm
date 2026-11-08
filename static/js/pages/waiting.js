// Back at the campfire after the chat (journey 6.2 step 6, S1): your egg is ready to hatch,
// Lofi says who's still chatting, and your card is one tap from saving or sharing.
// The organizer gets their own view with the draw (organizer.js).
import { html } from '../ui.js';
import { formatDay } from '../lib/dates.js';
import { eggSeats, stillGoing } from '../lib/campfire.js';
import { CardStep } from './cardstep.js';
import { GroupTools, MyCard } from './roster.js';
import { HostView } from './organizer.js';
import { Dialog, Hud, ScenePage, readyChip } from './campfire.js';

// Right after the chat your egg is done, even before the server's next answer says so.
function seatsWithMineReady(ex) {
  return eggSeats(ex).map((s) => (s && s.mine ? { ...s, state: 'ready' } : s));
}

// The card moment: Lofi shows the new card by the fire, then it's back to waiting.
export function CardView({ ex, card, onContinue }) {
  const hud = html`<${Hud} ex=${ex} chip=${readyChip(ex)} />`;
  return html`<${ScenePage} hud=${hud} seats=${seatsWithMineReady(ex)} expression="joy">
    <${Dialog} live=${true}>
      <p class="dialog__text">All done, thank you! Here's your Gift Personality. Your egg is ready to hatch,
        and everyone's eggs hatch together at the draw.</p>
      <${CardStep} card=${card} onContinue=${onContinue} />
    </${Dialog}>
  </${ScenePage}>`;
}

export function WaitingView({ ex, onEx, onChangeVote }) {
  if (ex.is_organizer) return html`<${HostView} ex=${ex} onEx=${onEx} onChangeVote=${onChangeVote} />`;
  const me = ex.me;
  const hud = html`<${Hud} ex=${ex} chip=${readyChip(ex)} />`;
  return html`<${ScenePage} hud=${hud} seats=${eggSeats(ex)} expression="joy">
    <${Dialog}>
      <p class="dialog__text">All done, thank you! Your egg is ready to hatch. Everyone's eggs hatch together
        at the draw, so it stays a surprise.</p>
      <p class="dialog__small">${stillGoing(ex) || `Everyone's ready! ${ex.organizer_first_name} can start the draw any time now.`}</p>
      ${me.personal_date && html`<p class="dialog__small">You asked for your gift by ${formatDay(me.personal_date)}.</p>`}
      <${MyCard} ex=${ex} />
      <${GroupTools} ex=${ex} onEx=${onEx} />
      ${ex.budget.mode === 'lucky' && html`<div class="dialog__links">
        <button type="button" class="btn-link" onClick=${onChangeVote}>Change my budget ticks</button>
      </div>`}
    </${Dialog}>
  </${ScenePage}>`;
}
