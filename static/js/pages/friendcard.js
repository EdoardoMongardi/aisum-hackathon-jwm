// Who you're gifting (H1): their Gift Personality only, the amount, the gift day and when the name
// arrives, then Lofi's clues and the things to avoid. The name shows only after the reveal (H4).
import { html } from '../ui.js';
import { Medal, TIERS } from '../components/index.js';
import { daysBetween, formatDay, formatMoment, todayISO } from '../lib/dates.js';
import { isZh, personaName, t, tierName } from '../lib/i18n.js';
import { Portrait } from './campfire.js';
import { CalendarIcon, TicketIcon } from './icons.js';
import { Lock, Shield } from './sheet.js';

const article = (name) => (/^[aeiou]/i.test(name) ? 'an' : 'a');
const hourOf = (d) => d.toLocaleTimeString('en-US', d.getMinutes() ? { hour: 'numeric', minute: '2-digit' } : { hour: 'numeric' });

// When the name arrives: "Thu, Dec 3" and "8 AM", or in Chinese the two parts of formatMoment
// ("12月3日 周四" and "上午8点").
function revealWhen(iso) {
  const at = new Date(iso);
  if (!isZh()) return { day: at.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), time: hourOf(at) };
  const parts = formatMoment(iso).split(' ');
  return { day: parts.slice(0, -1).join(' '), time: parts[parts.length - 1] };
}

// "Name at 8 AM that day" (or "Name on Thu, Dec 3 at 8 AM"); once the name is out, the countdown.
export function nameFact(r, named) {
  if (named) {
    const n = daysBetween(todayISO(), r.due_date);
    if (n === 0) return t('Gift day is today');
    if (n === 1) return t('Gift day is tomorrow');
    return n > 1 ? t('Gift day in {n} days', { n }) : t('Gift day has passed');
  }
  const { day, time } = revealWhen(r.name_reveal_at);
  if (todayISO(new Date(r.name_reveal_at)) === r.due_date) return t('Name at {time} that day', { time });
  return t('Name on {day} at {time}', { day, time });
}

function Facts({ r, ticket, named, cls }) {
  const tier = ticket && TIERS[ticket.tier] ? ticket.tier : null;
  return html`<p class=${cls}>
    <span class="fact fact--ember">${tier
      ? html`<${Medal} tier=${tier} size=${15} small=${true} /><span class="sr-only">${t('{tier} ticket: ', { tier: tierName(tier, TIERS[tier].name) })}</span>`
      : html`<${TicketIcon} />`}$${r.amount}</span>
    <span class="fact"><${CalendarIcon} />${r.style === 'mailing' ? t('Mail it by {day}', { day: formatDay(r.due_date) }) : formatDay(r.due_date)}</span>
    <span class="fact"><${Lock} />${nameFact(r, named)}</span>
  </p>`;
}

function lines(r, named) {
  const p = r.persona;
  const persona = personaName(p.type, p.persona_name);
  return named
    ? { lead: t('Your {persona} is', { persona }), name: r.name }
    : { lead: article(p.persona_name) === 'an' ? t("You're gifting an") : t("You're gifting a"), name: persona };
}

const art = (p) => html`<img src=${p.image_url}
  alt=${t("{persona}, your mystery friend's Gift Personality", { persona: personaName(p.type, p.persona_name) })} />`;

// The phone: a small holo card beside who it is and the facts.
export function WhoMini({ r, ticket, named }) {
  const { lead, name } = lines(r, named);
  return html`<section class="mf-who" aria-label=${t("Who you're gifting")}>
    <span class="holo holo--mini mf-who__card"><span class="holo__art">${art(r.persona)}<span class="holo__sheen"></span></span></span>
    <div class="mf-who__text">
      <p class="mf-who__lead">${lead}</p>
      <p class="mf-who__name display">${name}</p>
      <${Facts} r=${r} ticket=${ticket} named=${named} cls="mf-facts" />
    </div>
  </section>`;
}

// The laptop: the big holo card with its vibe, the facts, and what Lofi knows.
export function WhoDesk({ r, ticket, named, vibe }) {
  const { lead, name } = lines(r, named);
  return html`<div class="holo holo--shine mf-who-card">
      <div class="holo__art">${art(r.persona)}<span class="holo__sheen"></span></div>
      <div class="holo__body">
        <p class="mf-who-card__lead">${lead}</p>
        <h2 class="holo__name">${name}</h2>
        ${vibe && html`<p class="holo__vibe">${vibe}</p>`}
      </div>
    </div>
    <${Facts} r=${r} ticket=${ticket} named=${named} cls="dk-facts mf-facts" />
    ${r.summary && html`<div class="says mf-says"><${Portrait} size="sm" /><p class="says__text says__text--sm">${r.summary}</p></div>`}`;
}

// Lofi's clues as paper tags. On a phone they sit in one swipeable row with the things to avoid
// at the end in red; on a laptop the avoid line sits under them.
export function Clues({ r, inline }) {
  const hints = r.hints || [];
  const avoid = r.avoid || [];
  if (!hints.length && !avoid.length) return null;
  return html`${(hints.length > 0 || inline) && html`<ul class="clues mf-clues" aria-label=${t("Lofi's clues")}>
      ${hints.map((h, i) => html`<li key=${`h${i}`} class="clue">${h}</li>`)}
      ${inline && avoid.map((a, i) => html`<li key=${`a${i}`} class="clue clue--avoid">${t('No {thing}', { thing: a })}</li>`)}
    </ul>`}
    ${!inline && avoid.length > 0 && html`<p class="avoid mf-avoid"><${Shield} />${t('Please avoid: {list}', { list: avoid.join(isZh() ? '、' : ', ') })}</p>`}`;
}
