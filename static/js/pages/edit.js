// Organizer edits (P1): name and gift day before the draw; after it, only a later gift day.
// Budget and style are fixed at creation (team decision).
import { html, useState } from '../ui.js';
import { api } from '../api.js';
import { addDays, todayISO } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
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
    return html`<button class="btn-link" onClick=${start}>${drawn ? t('Move the gift day later') : t('Edit name or gift day')}</button>`;
  }
  return html`<form class="edit-form typing" onSubmit=${save}>
    <h2 class="edit-form__title">${drawn ? t('Move the gift day') : t('Edit the campfire')}</h2>
    ${!drawn && html`<label>${t('Name')}
      <input type="text" required maxlength="60" value=${name} onInput=${(e) => setName(e.target.value)} />
    </label>`}
    <label>${t('Gift day')}
      <input type="date" required min=${earliest} value=${day} onInput=${(e) => setDay(e.target.value)} />
    </label>
    <${NoticeLine} />
    <p class="hint">${drawn
      ? t('After the draw the gift day can only move later. Everyone sees the new date when they open Corgift.')
      : t('Budget and style stay as they are.')}</p>
    <${ErrorBox} error=${error} />
    <div class="row">
      <button type="button" class="btn btn--glass" onClick=${close}>${t('Cancel')}</button>
      <${Button} busy=${busy} busyText=${t('Saving…')}>${t('Save')}</${Button}>
    </div>
  </form>`;
}

// After the draw, the host can show every giver their recipient's name now, for a group that
// can't wait. Kept quiet on purpose (a text link inside Edit): the usual way is the reveal morning.
export function RevealNamesNow({ ex, onEx }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (ex.status !== 'drawn') return null;
  if (ex.names_revealed_early) {
    return html`<p class="hint reveal-now">${t("You revealed everyone's mystery friend. Each giver sees the name when they open Corgift.")}</p>`;
  }
  async function reveal() {
    if (busy) return;
    if (!window.confirm(t("Reveal everyone's mystery friend now? Every giver sees their mystery friend's name right away "
      + "instead of on the reveal morning. This can't be undone."))) return;
    setBusy(true);
    setError(null);
    try {
      onEx(await api.post(`/api/exchanges/${ex.exchange_id}/reveal-names`));
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  return html`<div class="reveal-now">
    <p class="hint">${t("Names stay secret until the reveal morning. If your group can't wait, you can show everyone now.")}</p>
    <button type="button" class="btn-link" disabled=${busy} onClick=${reveal}>${busy ? t('Revealing…') : t("Reveal everyone's mystery friend now")}</button>
    <${ErrorBox} error=${error} />
  </div>`;
}
