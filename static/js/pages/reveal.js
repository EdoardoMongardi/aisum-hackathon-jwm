// The gift-day reveal (V1): on or after their due date, the recipient taps to see who gave, then
// makes the reveal picture with D's RevealComposer (V2). Nothing opens by itself: a row on the
// mystery friend page opens the Gift day screen, and the reveal waits for the tap there.
import { html, useEffect, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { todayISO } from '../lib/dates.js';
import { t, tierName } from '../lib/i18n.js';
import { money } from '../components/tiers.js';
import { Medal, TIERS } from '../components/index.js';
import { ErrorBox, Link } from './shared.js';
import { Portrait } from './campfire.js';
import { BackIcon, ChevronIcon, GiftIcon } from './icons.js';
import { RevealPicture } from './revealpic.js';
import { gap } from './sheet.js';

export function useGiftDay(ex) {
  const path = `/api/exchanges/${ex.exchange_id}/reveal`;
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const load = () => {
    setError(null);
    api.get(path).then(setStatus, setError);
  };
  useEffect(load, [path]);

  async function open() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await api.post(path);
      track('reveal_opened', ex.exchange_id);
      setStatus(next);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  // ready: their due date has come (or they already looked), so the Gift day screen has something.
  const ready = Boolean(status) && (status.revealed || todayISO() >= status.available_from);
  return { status, busy, error, open, load, ready };
}

// The way in, on the mystery friend page. Nothing shows before their due date.
export function GiftDayEntry({ gift, onOpen }) {
  if (!gift.status) return gift.error ? html`<div class="mf-gdentry"><${ErrorBox} error=${gift.error} onRetry=${gift.load} /></div>` : null;
  if (!gift.ready) return null;
  const r = gift.status.revealed ? gift.status.reveal : null;
  return html`<button type="button" class="mf-gdrow" onClick=${onOpen}>
    <span class="mf-gdrow__icon"><${GiftIcon} /></span>
    <span class="mf-gdrow__text">
      <span class="mf-gdrow__title">${r ? gap(t('{name} was your giver', { name: r.giver_first_name })) : t("It's your gift day!")}</span>
      <span class="mf-gdrow__sub">${r ? t('Make your reveal picture') : t('See who gave you your gift')}</span>
    </span>
    <${ChevronIcon} />
  </button>`;
}

function Sealed({ gift }) {
  return html`<article class="invite mf-gd" aria-label=${t('Your gift-day reveal')}>
      <p class="invite__from">${t("It's your gift day")}</p>
      <h2 class="invite__title">${t('Got your gift?')}</h2>
      <img class="seal mf-gd__lofi" src="/static/img/lofi-sticker.webp" alt="" />
      <p class="mf-gd__line">${t('Open it first. Then tap below, and Lofi tells you who gave it to you.')}</p>
    </article>
    <div class="mf-gd__cta"><button type="button" class="btn btn--ember" disabled=${gift.busy} aria-busy=${gift.busy ? 'true' : 'false'}
      onClick=${gift.open}>${gift.busy ? t('Revealing…') : t('I got my gift, reveal!')}</button></div>
    <${ErrorBox} error=${gift.error} />`;
}

function Opened({ r }) {
  const tier = r.tier && TIERS[r.tier] ? r.tier : null;
  // amount is null when their giver never picked a ticket: skip that part.
  const facts = [tier && ['Their ticket', tierName(tier, TIERS[tier].name)], r.amount != null && ['Gift budget', money(r.amount)]].filter(Boolean);
  return html`<article class=${tier ? 'invite mf-gd mf-gd--open' : 'invite mf-gd mf-gd--open mf-gd--plain'} aria-label=${t('Who gave you your gift')}>
      <p class="invite__from">${t('Lofi kept the secret until now')}</p>
      <h2 class="invite__title">${gap(t('{name} was your giver', { name: r.giver_first_name }))}</h2>
      ${tier && html`<${Medal} tier=${tier} size=${50} cls="seal" />`}
      ${facts.length > 0 && html`<div class="invite__facts" style=${`grid-template-columns:repeat(${facts.length},minmax(0,1fr))`}>
        ${facts.map(([k, v]) => html`<div key=${k} class="invite__fact"><span>${t(k)}</span><b class=${k === 'Gift budget' ? 'mf-gd__money' : ''}>${v}</b></div>`)}
      </div>`}
    </article>
    <${RevealPicture} r=${r} />
    <div class="says mf-gd__says"><${Portrait} size="sm" /><p class="says__text says__text--sm">${t('Happy gift day! Want to run one for another group? It takes a minute.')}</p></div>
    <${Link} href="/new" class="btn btn--quiet mf-gd__own">${t('Start your own exchange')}</${Link}>`;
}

export function GiftDayScreen({ gift, onBack }) {
  const s = gift.status;
  return html`<section class="mf mf--giftday">
    <div class="stars" aria-hidden="true"></div>
    <header class="night-head">
      <button type="button" class="icon-btn" aria-label=${t('Back to your mystery friend')} onClick=${onBack}><${BackIcon} /></button>
      <h1 class="night-head__title">${t('Gift day')}</h1>
    </header>
    ${s && s.revealed && s.reveal ? html`<${Opened} r=${s.reveal} />` : html`<${Sealed} gift=${gift} />`}
  </section>`;
}
