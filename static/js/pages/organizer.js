// The host by the fire (D1, D2, D5): who isn't ready yet, a gentle reminder to send,
// removing someone, and starting the draw. The draw waits for everyone (team decision);
// the server checks it again.
import { html, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { daysBetween, formatDay, todayISO } from '../lib/dates.js';
import { duplicateNames, isFinished, participants } from '../lib/steps.js';
import { drawByDay } from '../lib/text.js';
import { reminderText } from '../lib/reminder.js';
import { eggSeats, nameList } from '../lib/campfire.js';
import { Button, CopyBox, ErrorBox } from './shared.js';
import { Dialog, Hud, ScenePage, readyChip } from './campfire.js';
import { GroupTools, MyCard } from './roster.js';
import { EditExchange } from './edit.js';

function hostLine(ex, people, waiting, ready, later) {
  const next = ex.budget.mode === 'lucky' ? 'then I hand out the gift tickets' : 'then everyone meets their mystery friend';
  if (ready && !later) {
    return `Everyone's ready, and the fire is nice and warm. Shall I start the draw? All the eggs hatch together, ${next}. After the draw, nobody else can join.`;
  }
  if (ready) return 'Ready when you are! Start the draw whenever you like. After the draw, nobody else can join.';
  if (people.length < 3) {
    return `We need at least 3 friends around the fire to start the draw (now ${people.length}). Invite a few more!`;
  }
  return `Waiting on ${nameList(waiting.map((m) => m.first_name))}. I'll keep the fire warm until everyone's ready.`;
}

export function HostView({ ex, onEx, onChangeVote }) {
  const [later, setLater] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [mine, setMine] = useState(false);   // my card, opened from the links
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const people = participants(ex);
  const waiting = people.filter((m) => !isFinished(ex, m));
  const ready = people.length >= 3 && waiting.length === 0;
  const today = todayISO();
  const drawBy = drawByDay(ex);
  const dupes = duplicateNames(people);
  const lucky = ex.budget.mode === 'lucky';

  async function draw() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await api.post(`/api/exchanges/${ex.exchange_id}/draw`);
      track('draw', ex.exchange_id);
      onEx(next);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  const byLine = drawBy > today ? `Draw by ${formatDay(drawBy)} so everyone has time to shop.` : 'Draw as soon as everyone is ready.';
  const hud = html`<${Hud} ex=${ex} sub=${readyChip(ex)} chip="You're the host" host=${true} />`;
  return html`<${ScenePage} hud=${hud} seats=${eggSeats(ex)} expression=${ready ? 'talk' : 'smile'}>
    <${Dialog}>
      <p class="dialog__text">${hostLine(ex, people, waiting, ready, later)}</p>
      <p class="dialog__small">${ready ? `All ${people.length} of you ${lucky ? 'get a ticket' : 'get a mystery friend'}. ` : ''}${byLine}</p>
      ${ready && people.length === 3 && html`<p class="dialog__small">With 3 people, you might guess who's giving to you. That's part of the fun.</p>`}
      ${ready && ex.style === 'mailing' && daysBetween(today, ex.gift_day) < 7 && html`
        <p class="dialog__small">Mailing gifts: names show 7 days before the gift day, so everyone sees their recipient's name right away.</p>`}
      ${dupes.length > 0 && html`<p class="dialog__small">Two people are called ${dupes.join(', ')}. Check it isn't one person on two Google accounts.</p>`}
      ${ready && (later
        ? html`<${Button} onClick=${draw} busy=${busy} busyText="Starting the draw…">Start the draw</${Button}>`
        : html`<div class="dialog__pair">
            <button type="button" class="btn" disabled=${busy} onClick=${() => setLater(true)}>Not yet</button>
            <${Button} onClick=${draw} busy=${busy} busyText="Starting…">Start the draw</${Button}>
          </div>`)}
      ${!ready && waiting.length > 0 && (nudge
        ? html`<div class="dialog__panel">
            <${CopyBox} text=${reminderText(ex, `${window.location.origin}/x/${ex.exchange_id}`, waiting.length)}
              label="Copy a reminder" multiline=${true} />
          </div>`
        : html`<button type="button" class="btn" onClick=${() => setNudge(true)}>Send a gentle reminder</button>`)}
      <${ErrorBox} error=${error} />
      <${GroupTools} ex=${ex} organizer=${true} onEx=${onEx} look="links">
        ${ex.me.participates && ex.me.card && html`<button type="button" class="btn-link"
          aria-expanded=${mine ? 'true' : 'false'} onClick=${() => setMine(!mine)}>My card</button>`}
        ${ex.me.participates && lucky && html`<button type="button" class="btn-link" onClick=${onChangeVote}>Change my budget ticks</button>`}
        <${EditExchange} ex=${ex} onEx=${onEx} />
      </${GroupTools}>
      ${mine && html`<${MyCard} ex=${ex} />`}
    </${Dialog}>
  </${ScenePage}>`;
}
