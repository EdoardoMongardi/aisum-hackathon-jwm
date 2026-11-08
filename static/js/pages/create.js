// "/new": the organizer sets up an exchange (C1-C6 in the PRD), then gets the invite (C7).
import { html, useEffect, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { addDays, todayISO } from '../lib/dates.js';
import { checkCreate, createWarnings, limitsFrom, toCreateBody } from '../lib/forms.js';
import { nextOccasion } from '../lib/occasions.js';
import { useAuth, useMeta } from './hooks.js';
import { Button, ErrorBox, Loading, Screen } from './shared.js';
import { NoticeLine } from './notice.js';
import { SignInButton } from './signin.js';
import { LadderPreview, ModePicker, OccasionPicker, StylePicker } from './createfields.js';
import { InviteScreen } from './invite.js';

function zone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles';
  } catch {
    return 'America/Los_Angeles';
  }
}

function Field({ label, error, children }) {
  return html`<div class="field">
    <label>${label}${children}</label>
    ${error && html`<p class="field-error">${error}</p>`}
  </div>`;
}

const START = { name: '', occasion: '', custom: '', gift_day: '', style: 'in_person', mode: 'lucky',
  floor: '20', classic: '30', takesPart: true, tops: null };   // tops null: the suggested ones

export function CreatePage() {
  const auth = useAuth();
  const { meta, error: metaError } = useMeta();
  const today = todayISO();
  const [f, setF] = useState(START);
  const [checked, setChecked] = useState(false);   // show field errors after the first try
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [created, setCreated] = useState(null);
  const set = (patch) => setF((old) => ({ ...old, ...patch }));

  useEffect(() => {
    if (!meta || f.occasion) return;
    const next = nextOccasion(meta.occasions, today);
    if (next) set({ occasion: next.key, gift_day: next.suggested_gift_day });
  }, [meta]);

  if (!auth.ready) return html`<${Loading} />`;
  if (!auth.user) {
    return html`<${Screen} title="Start a gift exchange" startOwn=${false}>
      <p>Sign in first, so Lofi knows who's organizing.</p><${SignInButton} />
    </${Screen}>`;
  }
  if (created) return html`<${InviteScreen} created=${created} takesPart=${f.takesPart} />`;
  if (metaError) return html`<${ErrorBox} error=${metaError} onRetry=${() => window.location.reload()} />`;
  if (!meta) return html`<${Loading} />`;

  const limits = limitsFrom(meta);
  const errors = checkCreate(f, today, limits);
  const show = (key) => (checked ? errors[key] : null);
  const pickOccasion = (o) => set({ occasion: o.key, gift_day: o.suggested_gift_day || f.gift_day });
  const value = (key) => (e) => set({ [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setChecked(true);
    if (busy || Object.keys(errors).length) return;
    setBusy(true);
    setError(null);
    try {
      const out = await api.post('/api/exchanges', toCreateBody(f, zone()));
      track('exchange_created', out.exchange_id);
      setCreated(out);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return html`<form class="stack create" onSubmit=${submit} novalidate>
    <h1>Start a gift exchange</h1>
    <${NoticeLine} />
    <${Field} label="Name" error=${show('name')}>
      <input type="text" maxlength="60" placeholder="4th Floor Weinstein" value=${f.name} onInput=${value('name')} />
    </${Field}>
    <${OccasionPicker} occasions=${meta.occasions} value=${f.occasion} today=${today} onPick=${pickOccasion} />
    ${show('occasion') && html`<p class="field-error">${show('occasion')}</p>`}
    ${f.occasion === 'custom' && html`<${Field} label="Occasion name (optional)" error=${show('custom')}>
      <input type="text" maxlength="40" placeholder="Mia's farewell" value=${f.custom} onInput=${value('custom')} />
    </${Field}>`}
    <${Field} label="Gift day" error=${show('gift_day')}>
      <input type="date" min=${addDays(today, 1)} value=${f.gift_day} onInput=${value('gift_day')} />
    </${Field}>
    ${createWarnings(f, today).map((w) => html`<p key=${w} class="hint">${w}</p>`)}
    <${ModePicker} value=${f.mode} onChange=${(mode) => set({ mode })} />
    ${f.mode === 'lucky'
      ? html`<${Field} label="Smallest budget" error=${show('floor')}>
          <span class="money">$<input type="number" inputmode="numeric" step="1" min=${limits.floorMin}
            max=${limits.floorMax} value=${f.floor} onInput=${value('floor')} />USD</span>
        </${Field}>
        <${LadderPreview} floor=${f.floor} meta=${meta} tops=${f.tops} error=${errors.tops}
          onTops=${(tops) => set({ tops })} />`
      : html`<${Field} label="Everyone gives" error=${show('classic')}>
          <span class="money">$<input type="number" inputmode="numeric" step="1" min=${limits.classicMin}
            max=${limits.classicMax} value=${f.classic} onInput=${value('classic')} />USD</span>
        </${Field}>`}
    <${StylePicker} value=${f.style} onChange=${(style) => set({ style })} />
    <label class="check">
      <input type="checkbox" checked=${f.takesPart} onChange=${(e) => set({ takesPart: e.target.checked })} />
      I'm taking part too
    </label>
    <p class="hint">Dates use your time zone: ${zone()}.</p>
    <${ErrorBox} error=${error} />
    <${NoticeLine} />
    <${Button} busy=${busy} busyText="Creating…">Create exchange</${Button}>
  </form>`;
}
