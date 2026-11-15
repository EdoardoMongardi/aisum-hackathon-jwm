// Organizer edits (P1): name and gift day before the draw; after it, only a later gift day.
// Budget and style are fixed at creation (team decision).
import { html, useState } from '../ui.js';
import { api } from '../api.js';
import { addDays, todayISO } from '../lib/dates.js';
import { NoticeLine } from './notice.js';
import { Button, ErrorBox } from './shared.js';

// startOpen: show the form straight away (from the tool row); onClose runs after Save or Cancel.
export function EditExchange({ ex, onEx, startOpen = false, onClose = null }) {
  const drawn = ex.status === 'drawn';
  const [open, setOpen] = useState(startOpen);
  const [name, setName] = useState(ex.name);
  const [day, setDay] = useState(ex.gift_day);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const earliest = drawn ? addDays(ex.gift_day, 1) : addDays(todayISO(), 1);

  const close = () => {
    setOpen(false);
    if (onClose) onClose();
  };
  const start = () => {
    setName(ex.name);
    setDay(ex.gift_day);
    setError(null);
    setOpen(true);
  };

  async function save(e) {
    e.preventDefault();
    if (busy) return;
    const body = {};
    if (!drawn && name.trim() !== ex.name) body.name = name.trim();
    if (day && day !== ex.gift_day) body.gift_day = day;
    if (!Object.keys(body).length) {
      close();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onEx(await api.patch(`/api/exchanges/${ex.exchange_id}`, body));
      close();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return html`<button class="btn-link" onClick=${start}>${drawn ? 'Move the gift day later' : 'Edit name or gift day'}</button>`;
  }
  return html`<form class="edit-form typing" onSubmit=${save}>
    <h2 class="edit-form__title">${drawn ? 'Move the gift day' : 'Edit the campfire'}</h2>
    ${!drawn && html`<label>Name
      <input type="text" required maxlength="60" value=${name} onInput=${(e) => setName(e.target.value)} />
    </label>`}
    <label>Gift day
      <input type="date" required min=${earliest} value=${day} onInput=${(e) => setDay(e.target.value)} />
    </label>
    <${NoticeLine} />
    <p class="hint">${drawn
      ? 'After the draw the gift day can only move later. Everyone sees the new date when they open Corgift.'
      : 'Budget and style stay as they are.'}</p>
    <${ErrorBox} error=${error} />
    <div class="row">
      <button type="button" class="btn btn--glass" onClick=${close}>Cancel</button>
      <${Button} busy=${busy} busyText="Saving…">Save</${Button}>
    </div>
  </form>`;
}
