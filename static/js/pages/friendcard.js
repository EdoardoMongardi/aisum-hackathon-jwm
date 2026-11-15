// Who you're gifting (H1): their Gift Personality only, the amount, the gift day and when the name
// arrives, then Lofi's clues and the things to avoid. The name shows only after the reveal (H4).
import { html } from '../ui.js';
import { Medal, TIERS } from '../components/index.js';
import { daysBetween, formatDay, todayISO } from '../lib/dates.js';
import { Portrait } from './campfire.js';
import { CalendarIcon, TicketIcon } from './icons.js';
import { Lock, Shield } from './sheet.js';

const article = (name) => (/^[aeiou]/i.test(name) ? 'an' : 'a');
const hourOf = (d) => d.toLocaleTimeString('en-US', d.getMinutes() ? { hour: 'numeric', minute: '2-digit' } : { hour: 'numeric' });

// "Name at 8 AM that day" (or "Name on Thu, Dec 3 at 8 AM"); once the name is out, the countdown.
export function nameFact(r, named) {
  if (named) {
    const n = daysBetween(todayISO(), r.due_date);
    if (n === 0) return 'Gift day is today';
    if (n === 1) return 'Gift day is tomorrow';
    return n > 1 ? `Gift day in ${n} days` : 'Gift day has passed';
  }
  const at = new Date(r.name_reveal_at);
  if (todayISO(at) === r.due_date) return `Name at ${hourOf(at)} that day`;
  return `Name on ${at.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} at ${hourOf(at)}`;
}

function Facts({ r, ticket, named, cls }) {
  const tier = ticket && TIERS[ticket.tier] ? ticket.tier : null;
  return html`<p class=${cls}>
    <span class="fact fact--ember">${tier
      ? html`<${Medal} tier=${tier} size=${15} small=${true} /><span class="sr-only">${TIERS[tier].name} ticket: </span>`
      : html`<${TicketIcon} />`}$${r.amount}</span>
    <span class="fact"><${CalendarIcon} />${r.style === 'mailing' ? `Mail it by ${formatDay(r.due_date)}` : formatDay(r.due_date)}</span>
    <span class="fact"><${Lock} />${nameFact(r, named)}</span>
  </p>`;
}

function lines(r, named) {
  const p = r.persona;
  return named
    ? { lead: `Your ${p.persona_name} is`, name: r.name }
    : { lead: `You're gifting ${article(p.persona_name)}`, name: p.persona_name };
}

const art = (p) => html`<img src=${p.image_url} alt=${`${p.persona_name}, your mystery friend's Gift Personality`} />`;

// The phone: a small holo card beside who it is and the facts.
export function WhoMini({ r, ticket, named }) {
  const { lead, name } = lines(r, named);
  return html`<section class="mf-who" aria-label="Who you're gifting">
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
  return html`${(hints.length > 0 || inline) && html`<ul class="clues mf-clues" aria-label="Lofi's clues">
      ${hints.map((h, i) => html`<li key=${`h${i}`} class="clue">${h}</li>`)}
      ${inline && avoid.map((a, i) => html`<li key=${`a${i}`} class="clue clue--avoid">No ${a}</li>`)}
    </ul>`}
    ${!inline && avoid.length > 0 && html`<p class="avoid mf-avoid"><${Shield} />Please avoid: ${avoid.join(', ')}</p>`}`;
}
