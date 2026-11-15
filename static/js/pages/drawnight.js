// Draw night by the fire: the Hatch, where everyone's eggs flare, shake, crack and hatch into
// faces on new seats (once per phone, and again from the back arrow); the gift tickets (T3),
// where the one you pick lifts and its stub tears off; the scratch (T4); and the view for
// someone who isn't in the draw. Only totals are shown, never who drew what (T5).
import { html, useEffect, useRef, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { formatDay } from '../lib/dates.js';
import { LADDER_LABELS, groupResult } from '../lib/ladders.js';
import { MOUSE } from '../lib/pointer.js';
import { drawLine, eggSeats, figureSeats, groupNote, scratchLine } from '../lib/campfire.js';
import { Medal, ScratchTicket, TIERS, TicketPile } from '../components/index.js';
import { ErrorBox, Loading } from './shared.js';
import { DeskHead, Facts, NightHead, ReadyPill, ScenePage, Says, Voice } from './campfire.js';
import { GroupTools } from './roster.js';
import { LockIcon } from './icons.js';

const hasTickets = (ex) => ex.ladder != null && ex.ladder !== 'classic';
const PHASES = [[400, 'flare'], [1000, 'shake'], [2200, 'crack'], [2900, 'hatch'], [4500, 'done']];
const doneFacts = (ex) => html`<${Facts} ex=${ex} budget=${false} extra=${html`<span class="fact fact--sprout">The draw is done</span>`} />`;
const hatchedPill = (ex) => html`<${ReadyPill} part=${1} of=${1}>${(ex.circle || []).length} hatched</${ReadyPill}>`;
const ticketKey = (ex) => `corgift:ticketno:${ex.exchange_id}`;

// "Your group went Spicy" over "Gifts from $20 up to $100".
function GroupResult({ ex, more = '' }) {
  const [head, rest] = drawLine(ex).split(': ');
  if (!head) return null;
  const range = rest ? `${rest.charAt(0).toUpperCase()}${rest.slice(1)}.` : '';
  return html`<div class="group-result"><p class="group-result__name">${head}</p>
    ${(range || more) && html`<p class="group-result__range">${[range, more].filter(Boolean).join(' ')}</p>`}</div>`;
}

// again: they've seen everyone hatch on this phone and came back to the fire.
export function RevealView({ ex, again = false, scratched = false, onDone }) {
  const [phase, setPhase] = useState(again ? 'done' : 'ready');
  const timers = useRef([]);
  const run = () => {
    timers.current.forEach((t) => clearTimeout(t));
    setPhase('ready');
    timers.current = PHASES.map(([at, p]) => setTimeout(() => setPhase(p), at));
  };
  useEffect(() => {
    if (!again) run();
    return () => timers.current.forEach((t) => clearTimeout(t));
  }, []);
  const tickets = hasTickets(ex);
  const next = !tickets ? 'Meet my mystery friend'
    : !ex.me.ticket ? 'Pick my ticket' : scratched ? 'Meet my mystery friend' : 'Scratch my ticket';
  const done = phase === 'done';
  const eggs = eggSeats(ex).map((s) => (s ? { ...s, state: 'ready' } : s));
  return html`<${ScenePage} ex=${ex} facts=${doneFacts(ex)} pill=${done ? hatchedPill(ex) : null}
    scene=${{ seats: eggs, faces: figureSeats(ex), expression: 'smile', phase }}>
    <${Voice} live=${true}>
      ${done
        ? html`<p class="voice__line">${again
            ? "Welcome back to the fire! Everyone's hatched, and I mixed up the seats, so nobody can tell who's who."
            : "Hop, hop! Everyone hatched! I mixed up the seats, so nobody can tell who's who."}</p>
          <${GroupResult} ex=${ex} more=${tickets && !ex.me.ticket ? 'Now, the gift tickets!' : ''} />
          <div class="voice__actions">
            <button type="button" class="btn btn-primary cta-in" onClick=${onDone}>${next}</button>
            <button type="button" class="btn btn--quiet" onClick=${run}>Watch the hatch again</button>
          </div>`
        : html`<p class="voice__line">Here we go! Everyone's eggs are hatching…</p>
          <p class="voice__detail">Hold on to your paws.</p>`}
    </${Voice}>
  </${ScenePage}>`;
}

function TierList({ tiers }) {
  if (!tiers || !tiers.length) return null;
  return html`<ul class="tier-list" aria-label="Tickets in the pile">
    ${tiers.map((t) => html`<li key=${t.name}><${Medal} tier=${t.name} size=${26} small=${true} />
      <span class="tier-list__name">${TIERS[t.name] ? TIERS[t.name].name : t.name}</span>
      <span class="tier-list__count">${t.count} ${t.count === 1 ? 'ticket' : 'tickets'}</span>
      <span class="tier-list__amount">$${t.amount}</span></li>`)}
  </ul>`;
}

export function PileView({ ex, reload, onTearing = () => {} }) {
  const path = `/api/exchanges/${ex.exchange_id}/pile`;
  const [pile, setPile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState(null);
  const [phase, setPhase] = useState('idle');
  const [note, setNote] = useState(null);
  const [error, setError] = useState(null);
  const timers = useRef([]);
  const load = () => api.get(path).then(setPile, setError);
  useEffect(() => {
    load();
  }, [path, ex.tickets_left]);
  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);
  const reset = () => {
    setPicked(null);
    setPhase('idle');
    onTearing(false);
  };

  async function pick(index) {
    if (busy || picked !== null) return;
    setBusy(true);
    setNote(null);
    setError(null);
    setPicked(index);
    setPhase('lift');
    onTearing(true);
    const lifted = Date.now();
    try {
      await api.post(`${path}/${index}`);
      try { window.localStorage.setItem(ticketKey(ex), String(index + 1)); } catch { /* private mode */ }
      load();
      const wait = Math.max(0, 450 - (Date.now() - lifted));
      timers.current.push(setTimeout(() => setPhase('tear'), wait));
      timers.current.push(setTimeout(() => setPhase('done'), wait + 950));
    } catch (e) {
      reset();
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
  const scratch = () => {
    onTearing(false);
    reload().catch(() => {});
  };

  const list = pile ? pile.tickets : [];
  const left = list.filter((t) => !t.taken).length;
  const done = phase === 'done';
  const no = picked !== null ? String(picked + 1).padStart(2, '0') : '';
  return html`<${ScenePage} ex=${ex} facts=${doneFacts(ex)}
    scene=${{ seats: figureSeats(ex), expression: done ? 'joy' : 'smile', emote: done ? 'ticket' : null }}>
    <${Voice} label="Gift tickets">
      <p class="voice__line" aria-live="polite">${done
        ? `Ticket No. ${no} is yours. Scratch it to see which gift tier you got.`
        : `Here are the gift tickets! Pick any one you like. The one you ${MOUSE ? 'click' : 'tap'} is yours.`}</p>
      <p class="group-result__name pile__group">${groupResult(ex)}</p>
      <${TierList} tiers=${ex.tiers} />
      ${note && html`<p class="voice__detail" role="status">${note}</p>`}
      <${ErrorBox} error=${error} onRetry=${load} />
      ${pile ? html`<${TicketPile} tickets=${list} busy=${busy} picked=${picked} phase=${phase} onPick=${pick} />` : html`<${Loading} />`}
      ${done && html`<button type="button" class="btn btn-primary cta-in" onClick=${scratch}>Scratch my ticket</button>`}
      ${pile && html`<p class="pile__left"><${LockIcon} />${left} of ${list.length} left. Nobody sees who picked which.</p>`}
    </${Voice}>
  </${ScenePage}>`;
}

export function Scratch({ ex, onDone, onBack }) {
  const [revealed, setRevealed] = useState(false);
  const ticket = ex.me.ticket;
  let no = '';
  try { no = window.localStorage.getItem(ticketKey(ex)) || ''; } catch { no = ''; }
  return html`<section class="night-page night-page--glow scratch-page">
    <${DeskHead} card=${ex.me.card} />
    <div class="stars"></div>
    <${NightHead} title="Your gift ticket" onBack=${onBack} />
    <div aria-live="polite"><${Says} named=${true}>${scratchLine(ticket, revealed)}</${Says}></div>
    <${ScratchTicket} tier=${ticket.tier} amount=${ticket.amount} onRevealed=${() => {
      setRevealed(true);
      track('ticket_scratched', ex.exchange_id);
    }} head=${[ex.name, LADDER_LABELS[ex.ladder] || '']} stub=${[`Gift day ${formatDay(ex.gift_day)}`, no ? `No. ${no.padStart(2, '0')}` : 'Corgift']} />
    <p class="night-note"><${LockIcon} />Only you can see your amount. Everyone else just sees one fewer ticket.</p>
    ${revealed && html`<button type="button" class="btn btn-primary cta-in" onClick=${onDone}>Meet my mystery friend</button>`}
  </section>`;
}

// After the draw, for someone who isn't in it (an organizer who isn't taking part).
export function ObserverView({ ex, onEx }) {
  const who = ex.is_organizer ? "You're organizing this one without taking part" : "You're not in this draw";
  const busy = hasTickets(ex) ? 'everyone picks their tickets and shops' : 'everyone shops for their mystery friend';
  return html`<${ScenePage} ex=${ex} facts=${doneFacts(ex)} pill=${hatchedPill(ex)} scene=${{ seats: figureSeats(ex), expression: 'smile' }}>
    <${Voice}>
      <p class="voice__line">Everyone hatched, and the draw is done! ${who}, so sit back by the fire while ${busy}.</p>
      ${groupNote(ex) && html`<p class="voice__strong">${groupNote(ex)}</p>`}
      <${GroupTools} ex=${ex} organizer=${ex.is_organizer} onEx=${onEx} tools=${['who', 'edit']} />
    </${Voice}>
  </${ScenePage}>`;
}
