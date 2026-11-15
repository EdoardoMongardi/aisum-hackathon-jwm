// Back at the campfire after the chat (journey 6.2 step 6, S1): your egg is ready to hatch,
// Lofi says who's still chatting, a toast says when a friend finishes, and your card is one tap
// away. The card moment right after the chat is its own page. The organizer gets their own
// view with the draw (organizer.js).
import { html } from '../ui.js';
import { formatDay } from '../lib/dates.js';
import { stillGoing } from '../lib/campfire.js';
import { t } from '../lib/i18n.js';
import { readyCount, DeskHead, ReadyPill, ScenePage, Says, Voice } from './campfire.js';
import { CardStep } from './cardstep.js';
import { AroundFire, GroupTools } from './roster.js';
import { HostView } from './organizer.js';
import { ReadyCount, Toast, progressSeats, useProgress } from './progress.js';

// The card moment: Lofi shows the new card, then it's back to the fire.
export function CardView({ ex, card, onContinue }) {
  return html`<section class="night-page night-page--glow card-page">
    <${DeskHead} card=${card} />
    <div class="stars"></div>
    <${Says} named=${true} detail=${t("Your egg is ready to hatch. Everyone's eggs hatch together at the draw.")}>
      ${t("All done, thank you! Here's your Gift Personality.")}</${Says}>
    <${CardStep} card=${card} onContinue=${onContinue} />
    <p class="sr-only">${ex.name}</p>
  </section>`;
}

export function WaitingView({ ex, onEx, onChangeVote }) {
  const news = useProgress(ex);
  if (ex.is_organizer) return html`<${HostView} ex=${ex} onEx=${onEx} onChangeVote=${onChangeVote} news=${news} />`;
  const me = ex.me;
  const [done, all] = readyCount(ex);
  const pill = html`<${ReadyPill} part=${done} of=${all}><${ReadyCount} ex=${ex} news=${news} /></${ReadyPill}>`;
  const still = stillGoing(ex);
  const tools = ['who', 'invite', 'card', ...(ex.budget.mode === 'lucky' ? ['budget'] : [])];
  return html`<${ScenePage} ex=${ex} pill=${pill} overlay=${html`<${Toast} news=${news} />`}
    scene=${{ seats: progressSeats(ex, news, true), expression: 'joy' }} aside=${html`<${AroundFire} ex=${ex} />`}>
    <${Voice}>
      <p class="voice__line">${t('All done, thank you! Your egg is ready to hatch.')}</p>
      <p class="voice__detail">${still
        ? t("{still} Everyone's eggs hatch together at the draw.", { still })
        : t("Everyone's ready! {name} can start the draw any time now.", { name: ex.organizer_first_name })}</p>
      ${me.personal_date && html`<p class="voice__detail">${t('You asked for your gift by {day}.', { day: formatDay(me.personal_date) })}</p>`}
      <${GroupTools} ex=${ex} onEx=${onEx} tools=${tools} actions=${{ budget: onChangeVote }} withCard=${true} />
    </${Voice}>
  </${ScenePage}>`;
}
