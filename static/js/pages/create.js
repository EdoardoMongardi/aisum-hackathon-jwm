// "/new": the organizer lights a campfire in three short steps (C1-C6 in the PRD), with
// Lofi asking one thing at a time, then gets the invite (C7). Each step is checked before
// the next; the server checks everything again.
import { html, useEffect, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { todayISO } from '../lib/dates.js';
import { checkCreate, limitsFrom, toCreateBody } from '../lib/forms.js';
import { t } from '../lib/i18n.js';
import { nextOccasion } from '../lib/occasions.js';
import { useAuth, useMeta } from './hooks.js';
import { Button, ErrorBox, Link, Loading } from './shared.js';
import { SignInButton } from './signin.js';
import { BackIcon, DeskHead, NightHead, Says } from './campfire.js';
import { BudgetStep, LastStep, OccasionStep } from './createsteps.js';
import { InviteScreen } from './invite.js';

function zone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles';
  } catch {
    return 'America/Los_Angeles';
  }
}

const START = { name: '', occasion: '', custom: '', gift_day: '', style: 'in_person', mode: 'lucky',
  floor: '20', classic: '30', takesPart: true, tops: null };   // tops null: the suggested ones

// What Lofi asks on each step (in English, shown through t()), and the form fields that step checks.
const STEPS = [
  { says: "Let's light a campfire! What's the occasion, and what shall we call it?",
    keys: ['name', 'occasion', 'custom', 'gift_day'] },
  { says: 'How should gift budgets work? Pick whatever feels right for your group.', keys: ['floor', 'tops', 'classic'] },
  { says: 'Last touches! How will the gifts change hands?', keys: [] },
];

function StepsHead({ step }) {
  return html`<header class="setup-head">
    <${Link} href="/" class="icon-btn" aria-label=${t('Back to my campfires')}><${BackIcon} /></${Link}>
    <div class="setup-head__main">
      <h1 class="night-head__title">${t('Light a campfire')}</h1>
      <div class="setup-head__steps"><span class="steps3" aria-hidden="true">
        ${STEPS.map((_, i) => html`<i key=${i} class=${i < step ? 'd' : i === step ? 'n' : ''}></i>`)}
      </span>${t('Step {n} of {total}', { n: step + 1, total: STEPS.length })}</div>
    </div>
  </header>`;
}

export function CreatePage() {
  const auth = useAuth();
  const { meta, error: metaError } = useMeta();
  const today = todayISO();
  const [f, setF] = useState(START);
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(-1);   // field errors show for steps up to this one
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
    return html`<section class="night-page setup">
      <${DeskHead} />
      <div class="stars"></div>
      <${NightHead} title=${t('Light a campfire')} />
      <${Says}>${t("Sign in first, so I know who's lighting the campfire.")}</${Says}>
      <${SignInButton} />
    </section>`;
  }
  if (created) return html`<${InviteScreen} created=${created} takesPart=${f.takesPart} />`;
  if (metaError) return html`<${ErrorBox} error=${metaError} onRetry=${() => window.location.reload()} />`;
  if (!meta) return html`<${Loading} />`;

  const limits = limitsFrom(meta);
  const errors = checkCreate(f, today, limits);
  const stepOf = (key) => STEPS.findIndex((s) => s.keys.includes(key));
  const show = (key) => (stepOf(key) <= tried ? errors[key] : null);
  const go = (n) => {
    setStep(n);
    window.scrollTo(0, 0);
  };

  async function submit(e) {
    e.preventDefault();
    setTried((t) => Math.max(t, step));
    if (step < STEPS.length - 1) {
      if (!STEPS[step].keys.some((k) => errors[k])) go(step + 1);
      return;
    }
    const bad = STEPS.findIndex((s) => s.keys.some((k) => errors[k]));
    if (bad >= 0) {
      go(bad);
      return;
    }
    if (busy) return;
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

  const last = step === STEPS.length - 1;
  return html`<form class="night-page setup" onSubmit=${submit} novalidate>
    <${DeskHead} />
    <div class="stars"></div>
    <${StepsHead} step=${step} />
    <${Says}>${t(STEPS[step].says)}</${Says}>
    ${step === 0 && html`<${OccasionStep} f=${f} set=${set} meta=${meta} today=${today} show=${show} />`}
    ${step === 1 && html`<${BudgetStep} f=${f} set=${set} meta=${meta} limits=${limits} errors=${errors} show=${show} />`}
    ${last && html`<${LastStep} f=${f} set=${set} today=${today} zone=${zone()} />`}
    <${ErrorBox} error=${error} />
    <div class="setup-nav">
      ${step > 0 && html`<button type="button" class="btn btn--glass" onClick=${() => go(step - 1)}>${t('Back')}</button>`}
      ${last
        ? html`<${Button} busy=${busy} busyText=${t('Lighting the fire…')}>${t('Light the campfire')}</${Button}>`
        : html`<button type="submit" class="btn btn-primary">${t('Next')}</button>`}
    </div>
  </form>`;
}
