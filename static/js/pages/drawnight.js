// Draw night by the fire: everyone's eggs hatch together (once per phone, and again from the
// back arrow), the gift tickets (T3), the scratch (T4), and the view for someone who isn't in
// the draw. Only totals are shown, never who drew what (T5).
import { html, useEffect, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { formatDay } from '../lib/dates.js';
import { LADDER_LABELS, groupResult } from '../lib/ladders.js';
import { MOUSE } from '../lib/pointer.js';
import { drawLine, figureSeats, groupNote, scratchLine } from '../lib/campfire.js';
import { ScratchTicket, TIERS, TicketPile } from '../components/index.js';
import { ErrorBox, Loading } from './shared.js';
import { Dialog, Hud, LofiSays, NightHead, ScenePage } from './campfire.js';
import { GroupTools } from './roster.js';
import { EditExchange } from './edit.js';

const hatched = (ex) => `${(ex.circle || []).length} hatched`;
const hasTickets = (ex) => ex.ladder != null && ex.ladder !== 'classic';

// "1 × Golden Corgi · $100" for each tier.
function TierChips({ tiers }) {
  if (!tiers || !tiers.length) return null;
  return html`<div class="tier-chips">
    ${tiers.map((t) => html`<span key=${t.name} class=${`tier-chip tier-${t.name}`}>
      ${t.count} × ${TIERS[t.name] ? TIERS[t.name].name : t.name} · $${t.amount}</span>`)}
  </div>`;
}

// again: they've seen everyone hatch on this phone and came back to the fire.
export function RevealView({ ex, again = false, scratched = false, onDone }) {
  const tickets = hasTickets(ex);
  const hud = html`<${Hud} ex=${ex} sub="The draw is done" chip=${hatched(ex)} />`;
  const next = !tickets ? 'Meet my mystery friend'
    : !ex.me.ticket ? 'Pick my ticket' : scratched ? 'Meet my mystery friend' : 'Scratch my ticket';
  const text = again
    ? "Welcome back to the fire! Everyone's hatched, and I mixed up the seats, so nobody can tell who's who."
    : `Hop, hop! Everyone hatched! I mixed up the seats, so nobody can tell who's who. Now, ${
      tickets ? "let's hand out the gift tickets" : "let's meet your mystery friend"}!`;
  const line = drawLine(ex);
  return html`<${ScenePage} hud=${hud} seats=${figureSeats(ex)} expression=${again ? 'smile' : 'bow'} pop=${!again}>
    <${Dialog} live=${true}>
      <p class="dialog__text">${text}</p>
      ${line && html`<p class="dialog__small dialog__small--strong">${line}</p>`}
      <button type="button" class="btn btn-primary" onClick=${onDone}>${next}</button>
    </${Dialog}>
  </${ScenePage}>`;
}

export function PileView({ ex, reload }) {
  const path = `/api/exchanges/${ex.exchange_id}/pile`;
  const [pile, setPile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const [error, setError] = useState(null);
  const load = () => api.get(path).then(setPile, setError);
  useEffect(() => {
    load();
  }, [path, ex.tickets_left]);

  async function pick(index) {
    if (busy) return;
    setBusy(true);
    setNote(null);
    setError(null);
    try {
      await api.post(`${path}/${index}`);
      await reload();
    } catch (e) {
      if (e.code === 'TICKET_TAKEN') {
        setNote('Oh! Someone grabbed that one a second before you. Pick another one!');
        load();
      } else if (e.code === 'ALREADY_HAS_TICKET') {
        reload().catch(() => {});
      } else {
        setError(e);
      }
    } finally {
      setBusy(false);
    }
  }

  const list = pile ? pile.tickets : [];
  const left = list.filter((t) => !t.taken).length;
  const hud = html`<${Hud} ex=${ex} sub=${null} />`;
  return html`<${ScenePage} hud=${hud} seats=${figureSeats(ex)} expression="smile">
    <${Dialog} label="Gift tickets">
      <p class="dialog__text">Here are the gift tickets! Pick any one you like. The one you ${MOUSE ? 'click' : 'tap'} is yours.</p>
      <p class="dialog__strong">${groupResult(ex)}</p>
      <${TierChips} tiers=${ex.tiers} />
      ${note && html`<p class="dialog__small" role="status">${note}</p>`}
      <${ErrorBox} error=${error} onRetry=${load} />
      ${pile ? html`<${TicketPile} tickets=${list} busy=${busy} onPick=${pick} />` : html`<${Loading} />`}
      ${pile && html`<p class="dialog__small dialog__small--center">${left} of ${list.length} tickets left · nobody sees who picked which</p>`}
    </${Dialog}>
  </${ScenePage}>`;
}

export function Scratch({ ex, onDone, onBack }) {
  const [revealed, setRevealed] = useState(false);
  const ticket = ex.me.ticket;
  const label = [ex.name, LADDER_LABELS[ex.ladder]].filter(Boolean).join(' · ');
  return html`<section class="night-page night-page--scratch">
    <${NightHead} title="Your gift ticket" onBack=${onBack} />
    <${LofiSays} size="big">${scratchLine(ticket, revealed)}</${LofiSays}>
    <div class="ticket-card">
      <p class="ticket-card__label">${label}</p>
      <${ScratchTicket} tier=${ticket.tier} amount=${ticket.amount} onRevealed=${() => {
        setRevealed(true);
        track('ticket_scratched', ex.exchange_id);
      }} />
      ${!revealed && html`<p class="ticket-card__hint" aria-hidden="true">Scratch with your ${MOUSE ? 'mouse' : 'finger'}</p>`}
      <p class="ticket-card__foot">Gift day ${formatDay(ex.gift_day)}</p>
    </div>
    <p class="night-note">Only you can see your amount. Everyone else just sees one fewer ticket.</p>
    ${revealed && html`<button type="button" class="btn btn-primary" onClick=${onDone}>Meet my mystery friend</button>`}
  </section>`;
}

// After the draw, for someone who isn't in it (an organizer who isn't taking part).
export function ObserverView({ ex, onEx }) {
  const hud = html`<${Hud} ex=${ex} sub="The draw is done" chip=${hatched(ex)} />`;
  const who = ex.is_organizer ? "You're organizing this one without taking part" : "You're not in this draw";
  const busy = hasTickets(ex) ? 'everyone picks their tickets and shops' : 'everyone shops for their mystery friend';
  return html`<${ScenePage} hud=${hud} seats=${figureSeats(ex)} expression="smile">
    <${Dialog}>
      <p class="dialog__text">Everyone hatched, and the draw is done! ${who}, so sit back by the fire while ${busy}.</p>
      ${groupNote(ex) && html`<p class="dialog__small dialog__small--strong">${groupNote(ex)}</p>`}
      <${GroupTools} ex=${ex} organizer=${ex.is_organizer} onEx=${onEx} look="links">
        ${ex.is_organizer && html`<${EditExchange} ex=${ex} onEx=${onEx} />`}
      </${GroupTools}>
    </${Dialog}>
  </${ScenePage}>`;
}
