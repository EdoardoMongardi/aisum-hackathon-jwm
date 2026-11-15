// The tool row around the circle and what each tool opens: who's here, as eggs (the organizer
// can remove someone before the draw, D5), the invite to copy or share, your own Gift
// Personality card to save or share, editing the name or gift day, and simple actions.
import { html, useState } from '../ui.js';
import { api } from '../api.js';
import { eggState, listOf } from '../lib/campfire.js';
import { isFinished } from '../lib/steps.js';
import { inviteText } from '../lib/text.js';
import { canShare, shareText } from '../lib/clipboard.js';
import { personaName, t } from '../lib/i18n.js';
import { CardShare, PersonaCard, PersonaMini } from '../components/index.js';
import { personaFor, useMeta } from './hooks.js';
import { CopyBox, ErrorBox } from './shared.js';
import { Tools } from './campfire.js';
import { EditExchange, RevealNamesNow } from './edit.js';
import { BudgetIcon, CardIcon, ChevronIcon, EditIcon, InviteIcon, ReplayIcon, ShareIcon, WhoIcon } from './icons.js';

const EGGS = '/static/img/campfire/';
const STATUS = { ready: 'Ready', partial: 'Almost done chatting', hairline: 'Chatting with Lofi', intact: 'Not started yet' };
const status = (state) => t(STATUS[state]);
// "host, you" after a name
const tagsOf = (m) => listOf([m.is_organizer && t('host'), m.is_me && t('you')].filter(Boolean));

function WhoIsHere({ ex, organizer, onEx }) {
  const [busy, setBusy] = useState(null);   // the ref being removed
  const [error, setError] = useState(null);
  async function remove(m) {
    if (busy) return;
    if (!window.confirm(t("Remove {name}? They can't rejoin with this Google account.", { name: m.first_name }))) return;
    setBusy(m.ref);
    setError(null);
    try {
      onEx(await api.del(`/api/exchanges/${ex.exchange_id}/members/${m.ref}`));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }
  const drawn = ex.status === 'drawn';
  const lucky = ex.budget.mode === 'lucky';
  const counts = [t('{n} of {max} joined', { n: ex.member_count, max: ex.max_members }),
    lucky && !drawn && t('{n} picked a budget', { n: ex.voted_count }),
    !drawn && t('{n} finished the chat', { n: ex.quiz_done_count })].filter(Boolean).join(' · ');
  return html`<div class="tool-panel">
    <ul class="circle" aria-label=${t("Who's here")}>
      ${ex.members.map((m) => {
        const state = drawn ? 'ready' : eggState(ex, m);
        const tag = tagsOf(m);
        return html`<li key=${m.ref} class="member">
          <img class="member__egg" src=${`${EGGS}egg-${state}.png`} alt="" />
          <span class="member__name">${m.first_name}${tag && html` <span>${tag}</span>`}</span>
          <span class=${isFinished(ex, m) || drawn ? 'member__status is-ready' : 'member__status'}>${drawn ? t('In the draw') : status(state)}</span>
          ${organizer && !drawn && !m.is_me && html`<button type="button" class="btn-link danger" disabled=${Boolean(busy)}
            onClick=${() => remove(m)}>${busy === m.ref ? t('Removing…') : t('Remove')}</button>`}
        </li>`;
      })}
    </ul>
    <p class="circle__counts">${counts}</p>
    <${ErrorBox} error=${error} />
  </div>`;
}

function InviteMore({ ex }) {
  const text = inviteText(ex, `${window.location.origin}/x/${ex.exchange_id}`);
  return html`<div class="tool-panel">
    <p class="hint">${t('Paste this in the group chat. It reminds people to open the link in Safari or Chrome.')}</p>
    <${CopyBox} text=${text} label="Copy invite" multiline=${true} />
    ${canShare() && html`<button type="button" class="btn" onClick=${() => shareText(text)}><${ShareIcon} />${t('Share…')}</button>`}
  </div>`;
}

function MyCardPanel({ ex }) {
  const { meta } = useMeta();
  const card = ex.me.card;
  return html`<div class="tool-panel">
    <${PersonaCard} card=${card} persona=${personaFor(meta, card.type)} />
    <${CardShare} card=${card} />
  </div>`;
}

// On a laptop the circle stays open beside Lofi: everyone, as eggs, and how far they are.
export function AroundFire({ ex }) {
  return html`<section class="panel around" aria-label=${t('Around the fire')}>
    <div class="section__head"><h2 class="section__title">${t('Around the fire')}</h2>
      <span class="section__aside">${t('{n} of {max}', { n: ex.member_count, max: ex.max_members })}</span></div>
    <ul class="circle">
      ${ex.members.map((m) => {
        const state = eggState(ex, m);
        const tag = tagsOf(m);
        return html`<li key=${m.ref} class="member">
          <img class="member__egg" src=${`${EGGS}egg-${state}.png`} alt="" />
          <span class="member__name">${m.first_name}${tag && html` <span>${tag}</span>`}</span>
          <span class=${isFinished(ex, m) ? 'member__status is-ready' : 'member__status'}>${status(state)}</span>
        </li>`;
      })}
    </ul>
  </section>`;
}

// Your card in one row; tapping it opens the full card (onOpen).
export function CardRow({ card, note = '', onOpen, open = false }) {
  if (!card) return null;
  return html`<button type="button" class="card-row" aria-expanded=${open ? 'true' : 'false'} onClick=${onOpen}>
    <${PersonaMini} card=${card} />
    <span class="card-row__text"><span class="card-row__kicker">${t('Your Gift Personality')}</span>
      <span class="card-row__name">${personaName(card.type, card.persona_name)}</span>${note && html`<span class="card-row__note">${note}</span>`}</span>
    <${ChevronIcon} />
  </button>`;
}

// tools: which tools, in order: 'who', 'invite', 'card', 'budget', 'edit', 'replay'.
// actions: what the action tools do ({budget, replay}). withCard: your card row above the tools.
export function GroupTools({ ex, onEx, organizer = false, tools, actions = {}, withCard = false }) {
  const [open, setOpen] = useState(null);
  const toggle = (key) => setOpen(open === key ? null : key);
  const drawn = ex.status === 'drawn';
  const card = ex.me && ex.me.card;
  const defs = {
    who: [t("Who's here"), WhoIcon, () => toggle('who'), open === 'who'],
    invite: !drawn && [t('Invite'), InviteIcon, () => toggle('invite'), open === 'invite'],
    card: card && [t('My card'), CardIcon, () => toggle('card'), open === 'card'],
    budget: actions.budget && [tools.length >= 5 ? t('Budget') : t('Budget pick'), BudgetIcon, actions.budget],
    edit: organizer && [t('Edit'), EditIcon, () => toggle('edit'), open === 'edit'],
    replay: actions.replay && [t('Hear it again'), ReplayIcon, actions.replay],
  };
  const items = tools.map((key) => defs[key] && [key, ...defs[key]]).filter(Boolean);
  return html`
    ${withCard && card && html`<${CardRow} card=${card} open=${open === 'card'} onOpen=${() => toggle('card')} />`}
    <${Tools} items=${items} />
    ${open === 'who' && html`<${WhoIsHere} ex=${ex} organizer=${organizer} onEx=${onEx} />`}
    ${open === 'invite' && html`<${InviteMore} ex=${ex} />`}
    ${open === 'card' && card && html`<${MyCardPanel} ex=${ex} />`}
    ${open === 'edit' && html`<div class="tool-panel"><${EditExchange} ex=${ex} onEx=${onEx} startOpen=${true}
      onClose=${() => setOpen(null)} />${drawn && html`<${RevealNamesNow} ex=${ex} onEx=${onEx} />`}</div>`}`;
}
