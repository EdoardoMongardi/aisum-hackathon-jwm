// The host by the fire (D1, D2, D5): who isn't ready yet, a gentle reminder to send, removing
// someone, and starting the draw by pressing and holding (the fire grows while they hold, so a
// stray tap never starts it). The draw waits for everyone (team decision); the server checks it
// again. After the draw, the Hatch plays (drawnight.js).
import { html, useEffect, useRef, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { daysBetween, formatDay, todayISO } from '../lib/dates.js';
import { duplicateNames, isFinished, participants } from '../lib/steps.js';
import { drawByDay } from '../lib/text.js';
import { reminderText } from '../lib/reminder.js';
import { nameList } from '../lib/campfire.js';
import { MOUSE } from '../lib/pointer.js';
import { CopyBox, ErrorBox } from './shared.js';
import { Facts, ReadyPill, ScenePage, Voice, readyCount } from './campfire.js';
import { AroundFire, GroupTools } from './roster.js';
import { ReadyCount, Toast, progressSeats } from './progress.js';
import { MailIcon } from './icons.js';

const HOLD_MS = 1200;

function hostLine(ex, people, waiting, ready, later) {
  if (ready && !later) return "Everyone's ready, and the fire is nice and warm. Shall I start the draw?";
  if (ready) return 'Ready when you are! Start the draw whenever you like.';
  if (people.length < 3) {
    return `We need at least 3 friends around the fire to start the draw (now ${people.length}). Invite a few more!`;
  }
  return `Waiting on ${nameList(waiting.map((m) => m.first_name))}. I'll keep the fire warm until everyone's ready.`;
}

// Press and hold to start: the fill runs for HOLD_MS, letting go early cancels.
function HoldButton({ busy, onDone, onHolding }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const set = (on) => {
    setHolding(on);
    onHolding(on);
  };
  const start = (e) => {
    if (busy || holding) return;
    if (e && e.pointerId !== undefined) {
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
    }
    set(true);
    timer.current = setTimeout(() => {
      set(false);
      onDone();
    }, HOLD_MS);
  };
  const stop = () => {
    if (!holding) return;
    clearTimeout(timer.current);
    set(false);
  };
  const key = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!busy) onDone();
    }
  };
  const label = busy ? 'Starting the draw…' : holding ? 'Keep holding…' : 'Hold to start the draw';
  return html`<button type="button" class=${`btn btn-primary hold${holding ? ' is-holding' : ''}`} disabled=${busy}
    aria-busy=${busy ? 'true' : 'false'} onPointerDown=${start} onPointerUp=${stop} onPointerLeave=${stop}
    onPointerCancel=${stop} onKeyDown=${key} onContextMenu=${(e) => e.preventDefault()}>
    <span class="hold__fill"></span><span class="hold__label">${label}</span>
  </button>`;
}

export function HostView({ ex, onEx, onChangeVote, news = null }) {
  const [later, setLater] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [holding, setHolding] = useState(false);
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
  const after = lucky ? 'then everyone picks a gift ticket' : 'then everyone meets their mystery friend';
  const [done, all] = readyCount(ex);
  const facts = html`<${Facts} ex=${ex} budget=${false} extra=${html`<span class="fact fact--ember">You're the host</span>`} />`;
  const pill = html`<${ReadyPill} part=${done} of=${all}><${ReadyCount} ex=${ex} news=${news} /></${ReadyPill}>`;
  const scene = { seats: progressSeats(ex, news), expression: 'smile', phase: ready ? 'ready' : null, holding };
  const tools = ['who', 'invite', ...(ex.me.participates ? ['card'] : []), ...(ex.me.participates && lucky ? ['budget'] : []), 'edit'];
  return html`<${ScenePage} ex=${ex} facts=${facts} pill=${pill} overlay=${html`<${Toast} news=${news} />`} scene=${scene}
    aside=${html`<${AroundFire} ex=${ex} />`}>
    <${Voice}>
      <p class="voice__line">${hostLine(ex, people, waiting, ready, later)}</p>
      <p class="voice__detail">${ready ? `All ${people.length} eggs hatch together, ${after}. Nobody can join after the draw. ` : ''}${byLine}</p>
      ${ready && people.length === 3 && html`<p class="voice__detail">With 3 people, you might guess who's giving to you. That's part of the fun.</p>`}
      ${ready && ex.style === 'mailing' && daysBetween(today, ex.gift_day) < 7 && html`
        <p class="voice__detail">Mailing gifts: names show 7 days before the gift day, so everyone sees their recipient's name right away.</p>`}
      ${dupes.length > 0 && html`<p class="voice__detail">Two people are called ${dupes.join(', ')}. Check it isn't one person on two Google accounts.</p>`}
      ${ready && html`<div class="voice__actions">
        <${HoldButton} busy=${busy} onDone=${draw} onHolding=${setHolding} />
        <p class="hold-note">${MOUSE ? 'Click and hold' : 'Press and hold'}. The fire grows while you hold.</p>
        ${!later && html`<button type="button" class="btn btn--quiet" disabled=${busy} onClick=${() => setLater(true)}>Not yet</button>`}
      </div>`}
      ${!ready && waiting.length > 0 && (nudge
        ? html`<div class="tool-panel">
            <${CopyBox} text=${reminderText(ex, `${window.location.origin}/x/${ex.exchange_id}`, waiting.length)}
              label="Copy a reminder" multiline=${true} />
          </div>`
        : html`<button type="button" class="btn" onClick=${() => setNudge(true)}><${MailIcon} />Send a gentle reminder</button>`)}
      <${ErrorBox} error=${error} />
      <${GroupTools} ex=${ex} organizer=${true} onEx=${onEx} tools=${tools} actions=${{ budget: onChangeVote }} />
    </${Voice}>
  </${ScenePage}>`;
}
