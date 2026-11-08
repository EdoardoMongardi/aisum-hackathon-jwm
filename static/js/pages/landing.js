// "/": Home under the night sky. Signed out: Lofi says hello and how it works, then Start.
// Signed in: my campfires (open or drawn, host or member), lighting a new one, and the next
// occasion. My Gift Personality shows from my newest card, if I have one.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { navigate } from '../router.js';
import { signOut } from '../auth.js';
import { formatDay, todayISO, untilText } from '../lib/dates.js';
import { nextOccasion } from '../lib/occasions.js';
import { useAuth, useMeta } from './hooks.js';
import { ErrorBox, Link, Loading } from './shared.js';
import { SignInButton } from './signin.js';
import { NoticeLine } from './notice.js';
import { LOFI_FACE } from './campfire.js';
import { Backdrop, ChevronIcon, FireIcon, PawIcon, PlusIcon } from './homeart.js';

function NextUp({ meta }) {
  const today = todayISO();
  const next = meta && nextOccasion(meta.occasions, today);
  if (!next) return null;
  const day = next.suggested_gift_day;
  return html`<p class="home__next">Next up: ${next.label} · ${formatDay(day)} · ${untilText(day, today)}</p>`;
}

function CampfireCard({ x }) {
  const drawn = x.status === 'drawn';
  return html`<${Link} href=${`/x/${x.exchange_id}`} class="campfire-card">
    <span class=${drawn ? 'campfire-card__icon campfire-card__icon--drawn' : 'campfire-card__icon'}>
      ${drawn ? html`<${PawIcon} />` : html`<${FireIcon} />`}
    </span>
    <span class="campfire-card__text">
      <span class="campfire-card__name">${x.name}</span>
      <span class="campfire-card__meta">${x.occasion_label} · ${formatDay(x.gift_day)}</span>
      <span class="pills">
        <span class=${drawn ? 'pill pill--drawn' : 'pill pill--open'}>${drawn ? 'The draw is done' : 'Gathering friends'}</span>
        ${x.role === 'organizer' && html`<span class="pill pill--host">You're the host</span>`}
      </span>
    </span>
    <${ChevronIcon} />
  </${Link}>`;
}

function Hello({ children }) {
  return html`<div class="home__hello">
    <p class="home__bubble">${children}</p>
    <span class="home__glow" aria-hidden="true"></span>
    <img class="home__lofi" src=${LOFI_FACE} alt="Lofi, sitting and smiling" />
  </div>`;
}

function SignedIn({ auth, meta }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState(null);
  const [mine, setMine] = useState(null);   // my newest Gift Personality card, if any
  const load = () => {
    setError(null);
    api.get('/api/me/exchanges').then(setList, setError);
  };
  useEffect(() => {
    load();
    api.get('/api/me/card').then((out) => setMine(out ? out.card : null), () => {});
  }, []);
  const first = auth.user.firstName;
  return html`
    <header class="home__head">
      <span class="brand">Corgift</span>
      <span class="home__me">
        <span class="home__name">Hi, ${first}
          <button type="button" class="btn-link" onClick=${() => signOut()}>Sign out</button></span>
        <span class="home__avatar">${mine
          ? html`<img src=${mine.image_url} alt=${`Your Gift Personality: ${mine.persona_name}`} />`
          : html`<span aria-hidden="true">${(first || '?').slice(0, 1)}</span>`}</span>
      </span>
    </header>
    <${Hello}>${list && list.length
      ? 'Welcome back! Your campfires are glowing tonight. Which one shall we visit?'
      : `Hi ${first}! Light a campfire, drop the link in your group chat, and I'll take care of the rest.`}</${Hello}>
    <h2>My campfires</h2>
    ${error && html`<${ErrorBox} error=${error} onRetry=${load} />`}
    ${!list && !error && html`<${Loading} text="Fetching your campfires…" />`}
    ${list && !list.length && html`<p class="home__empty">No campfires yet. Light one, or open an invite link from your group chat.</p>`}
    ${list && list.map((x) => html`<${CampfireCard} key=${x.exchange_id} x=${x} />`)}
    <div class="home__actions">
      <button type="button" class="btn btn-primary" onClick=${() => navigate('/new')}><${PlusIcon} /> Light a new campfire</button>
      <${NextUp} meta=${meta} />
    </div>`;
}

function SignedOut({ meta }) {
  return html`
    <header class="home__head"><span class="brand">Corgift</span></header>
    <${Hello}>Hi, I'm Lofi! Drop one link in your group chat. Everyone has a cozy chat with me, picks
      a lucky gift ticket, and I find real gifts for a mystery friend.</${Hello}>
    <ol class="home__how">
      <li>Light a campfire and paste the link in your group chat.</li>
      <li>Friends join, chat with me, and get a Gift Personality card.</li>
      <li>Everyone hatches at the draw, scratches a ticket, and I help them shop.</li>
    </ol>
    <div class="home__actions">
      <${SignInButton} label="Start a gift exchange" onSignedIn=${() => navigate('/new')} />
      <${NextUp} meta=${meta} />
    </div>`;
}

export function LandingPage() {
  const auth = useAuth();
  const { meta } = useMeta();
  // home__art is the campfire picture beside the words on a laptop (laptop.css); phones hide it.
  return html`<section class="home">
    <${Backdrop} />
    <div class="home__main">
      ${auth.user ? html`<${SignedIn} auth=${auth} meta=${meta} />` : html`<${SignedOut} meta=${meta} />`}
      ${auth.user && html`<div class="home__notice"><${NoticeLine} /></div>`}
    </div>
    <div class="home__art" aria-hidden="true"></div>
  </section>`;
}
