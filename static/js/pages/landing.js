// "/": Home under the night sky. Signed out: the campfire, one headline with a rotating
// occasion, how it goes, then Start. Signed in: Lofi's hello, my Gift Personality (from my
// newest card, which Lofi can reuse), my campfires (open or drawn, host or member), lighting a
// new one, and the next occasion.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { navigate } from '../router.js';
import { signOut } from '../auth.js';
import { CampfireScene } from '../components/index.js';
import { useAuth, useMeta } from './hooks.js';
import { ErrorBox, Loading, Wordmark } from './shared.js';
import { SignInButton } from './signin.js';
import { NoticeLine } from './notice.js';
import { Voice } from './campfire.js';
import { CardRow } from './roster.js';
import { FireRow, NextUp, SAMPLE_SEATS } from './homeart.js';
import { PlusIcon } from './icons.js';
import { SoundButton } from './soundbtn.js';
import { personaName, t } from '../lib/i18n.js';
import { LangSwitch } from './langswitch.js';

const OCCASIONS = ['gift swap.', 'Secret Santa.', 'Friendsgiving.', 'Hanukkah swap.', 'gift swap.'];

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
  return html`<section class="home home--in">
    <div class="stars"></div>
    <header class="home__head">
      <span class="wordmark"><${Wordmark} /></span>
      <${LangSwitch} /><${SoundButton} />
      <span class="home__me"><span class="home__hi">${t('Hi, {name}', { name: first })}</span>
        <button type="button" class="btn-link" onClick=${() => signOut()}>${t('Sign out')}</button></span>
      <span class="home__avatar">${mine
        ? html`<img src=${mine.image_url} alt=${t('Your Gift Personality: {name}', { name: personaName(mine.type, mine.persona_name) })} />`
        : html`<span aria-hidden="true">${(first || '?').slice(0, 1)}</span>`}</span>
    </header>
    <div class="home__fire" aria-hidden="true"><img src="/static/img/campfire/scene-wave.jpg" alt="" /></div>
    <${Voice}>
      <p class="voice__line">${list && list.length
        ? t('Welcome back! Your campfires are glowing tonight. Which one shall we visit?')
        : t("Hi {name}! Light a campfire, drop the link in your group chat, and I'll take care of the rest.", { name: first })}</p>
    </${Voice}>
    ${mine && html`<${CardRow} card=${mine} note=${t('Lofi can reuse it when you join your next campfire.')}
      onOpen=${() => navigate(`/c/${mine.card_id}`)} />`}
    <section class="section home__list" aria-label=${t('Your campfires')}>
      <div class="section__head"><h2 class="section__title">${t('Your campfires')}</h2>${list && html`<span class="section__aside">${list.length}</span>`}</div>
      ${error && html`<${ErrorBox} error=${error} onRetry=${load} />`}
      ${!list && !error && html`<${Loading} text="Fetching your campfires…" />`}
      ${list && html`<div class="panel">
        ${list.length
          ? list.map((x) => html`<${FireRow} key=${x.exchange_id} x=${x} />`)
          : html`<p class="home__empty">${t('No campfires yet. Light one, or open an invite link from your group chat.')}</p>`}
      </div>`}
    </section>
    <div class="home__actions">
      <button type="button" class="btn btn-primary" onClick=${() => navigate('/new')}><${PlusIcon} />${t('Light a new campfire')}</button>
      <${NextUp} meta=${meta} />
    </div>
    <div class="home__notice"><${NoticeLine} /></div>
  </section>`;
}

function SignedOut({ meta }) {
  const runs = t('Lofi runs the {occasion}').split('{occasion}');   // the rotating occasion goes in between
  return html`<section class="home landing">
    <div class="scene-page__stage"><${CampfireScene} seats=${SAMPLE_SEATS} expression="wave"
      label="Lofi the corgi waving by a campfire, with friends' eggs on grass seats around it" /></div>
    <header class="topbar"><span class="wordmark"><${Wordmark} /></span><${LangSwitch} /><${SoundButton} /></header>
    <div class="landing__hero">
      <h1 class="landing__title">${t('Drop one link.')}<br />${runs[0]}<span class="rotator"><span class="rotator__list" aria-hidden="true">
        ${OCCASIONS.map((o, i) => html`<span key=${i}>${t(o)}</span>`)}</span><span class="sr-only">${t('gift swap.')}</span></span>${runs[1]}</h1>
      <p class="landing__lede">${t('Friends chat with Lofi, get a Gift Personality card, scratch a gift ticket, and find real gifts for a mystery friend.')}</p>
      <div class="landing__cta">
        <${SignInButton} label="Start a gift exchange" onSignedIn=${() => navigate('/new')} />
      </div>
    </div>
    <section class="panel how" aria-label=${t('How it goes')}>
      <h2 class="section__title">${t('How it goes')}</h2>
      <ol>
        <li><b>1</b><span>${t('Light a campfire and drop the link in your group chat.')}</span></li>
        <li><b>2</b><span>${t('Friends join, chat with Lofi, and each get a Gift Personality card. Their eggs crack as they go.')}</span></li>
        <li><b>3</b><span>${t('Everyone hatches at the draw, scratches a gift ticket, and Lofi helps them shop.')}</span></li>
      </ol>
    </section>
    <${NextUp} meta=${meta} />
  </section>`;
}

export function LandingPage() {
  const auth = useAuth();
  const { meta } = useMeta();
  return auth.user ? html`<${SignedIn} auth=${auth} meta=${meta} />` : html`<${SignedOut} meta=${meta} />`;
}
