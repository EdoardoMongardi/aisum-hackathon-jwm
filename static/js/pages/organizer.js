// Organizer tools before the draw: who isn't ready, remove someone (D5), and Draw (D1, D2).
// The draw waits for everyone (team decision); the server checks it again.
import { html, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { daysBetween, formatDay, todayISO } from '../lib/dates.js';
import { duplicateNames, isFinished, missingText, participants } from '../lib/steps.js';
import { drawByDay } from '../lib/text.js';
import { reminderText } from '../lib/reminder.js';
import { Button, CopyBox, ErrorBox } from './shared.js';

export function OrganizerPanel({ ex, onEx }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(null);   // 'draw' or the ref being removed
  const [error, setError] = useState(null);
  const people = participants(ex);
  const waiting = people.filter((m) => !isFinished(ex, m));
  const tooFew = people.length < 3;
  const dupes = duplicateNames(people);
  const today = todayISO();
  const drawBy = drawByDay(ex);

  async function run(key, request) {
    if (busy) return;
    setBusy(key);
    setError(null);
    try {
      onEx(await request());
      setConfirming(false);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }
  const remove = (m) => {
    if (!window.confirm(`Remove ${m.first_name}? They can't rejoin with this Google account.`)) return;
    run(m.ref, () => api.del(`/api/exchanges/${ex.exchange_id}/members/${m.ref}`));
  };
  const draw = () => run('draw', async () => {
    const next = await api.post(`/api/exchanges/${ex.exchange_id}/draw`);
    track('draw', ex.exchange_id);
    return next;
  });

  return html`<div class="card stack organizer">
    <h2>Organizer tools</h2>
    <ul class="people">
      ${people.filter((m) => !m.is_me).map((m) => html`<li key=${m.ref}>
        <span>${m.first_name} <span class=${isFinished(ex, m) ? 'status done' : 'status'}>${missingText(ex, m)}</span></span>
        <button class="btn-link danger" disabled=${Boolean(busy)} onClick=${() => remove(m)}>
          ${busy === m.ref ? 'Removing…' : 'Remove'}</button>
      </li>`)}
    </ul>
    ${dupes.length > 0 && html`<p class="hint">Two people are called ${dupes.join(', ')}. Check it isn't one person on two Google accounts.</p>`}
    ${tooFew && html`<p class="hint">You need at least 3 people to draw (now ${people.length}).</p>`}
    ${!tooFew && waiting.length > 0 && html`<p class="hint">Draw opens when everyone is ready. Waiting on ${waiting.map((m) => m.first_name).join(', ')}.</p>`}
    <p class="hint">${drawBy > today ? `Draw by ${formatDay(drawBy)} so everyone has time to shop.` : 'Draw as soon as everyone is ready.'}</p>
    <${CopyBox} text=${reminderText(ex, `${window.location.origin}/x/${ex.exchange_id}`, waiting.length)}
      label="Copy a reminder" multiline=${true} />
    ${!confirming && html`<${Button} disabled=${tooFew || waiting.length > 0} onClick=${() => setConfirming(true)}>Draw names</${Button}>`}
    ${confirming && html`<div class="confirm stack" role="alertdialog" aria-label="Confirm the draw">
      <p><strong>After the draw, nobody else can join.</strong></p>
      <p>${people.length} people are in: ${people.map((m) => m.first_name).join(', ')}.</p>
      ${people.length === 3 && html`<p class="hint">With 3 people, you might guess who's giving to you. That's part of the fun.</p>`}
      ${ex.style === 'mailing' && daysBetween(today, ex.gift_day) < 7 && html`
        <p class="hint">Mailing gifts: names show 7 days before the gift day, so everyone sees their recipient's name right away.</p>`}
      <${Button} onClick=${draw} busy=${busy === 'draw'} busyText="Drawing…">Draw now</${Button}>
      <button class="btn btn-quiet" disabled=${busy === 'draw'} onClick=${() => setConfirming(false)}>Not yet</button>
    </div>`}
    <${ErrorBox} error=${error} />
  </div>`;
}
