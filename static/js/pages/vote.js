// The private vibe vote (J2, J3): tick any ladders, or none. Only this person sees it.
import { html, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { LadderPicker } from '../components/index.js';
import { Button, ErrorBox } from './shared.js';

export function VoteStep({ ex, onSaved }) {
  const [value, setValue] = useState(ex.me.vote || { chill: false, spicy: false, wild: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const none = !value.chill && !value.spicy && !value.wild;

  async function save() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await api.put(`/api/exchanges/${ex.exchange_id}/vote`, value);
      track('voted', ex.exchange_id);
      onSaved(next);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return html`<section class="stack">
    <h2>How wild can the budget get?</h2>
    <p>Tick every ladder you're OK with. Nobody sees your ticks, not even the organizer, and you
      can change them until the draw.</p>
    <${LadderPicker} ladders=${ex.budget.ladders} floor=${ex.budget.floor} value=${value} onChange=${setValue} />
    <p class="hint">The smallest budget is $${ex.budget.floor}. The group gets the wildest ladder
      everyone ticked. If nobody's ticks line up, everyone gives $${ex.budget.floor}.</p>
    <${ErrorBox} error=${error} />
    <${Button} onClick=${save} busy=${busy} busyText="Saving…">${none ? 'Save: none for me' : 'Save my vote'}</${Button}>
  </section>`;
}
