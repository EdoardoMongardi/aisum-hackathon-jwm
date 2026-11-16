// "/c/{card_id}": a shared Gift Personality card, public (K4). Under it Lofi offers the smallest
// next step, Get my card: your own card from a chat with him, to bring to an exchange later.
// Someone who has a card already is offered theirs, or an exchange with it (lib/cardask.js).
// The card shows even inside in-app browsers; only the sign-in button turns into the guard.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { currentPath, navigate } from '../router.js';
import { CardShare, PersonaCard } from '../components/index.js';
import { cardAsk, myCardPath } from '../lib/cardask.js';
import { t } from '../lib/i18n.js';
import { personaFor, useAuth, useMeta } from './hooks.js';
import { Button, ErrorBox, Link, Loading, Screen } from './shared.js';
import { SignInButton } from './signin.js';

function zone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles';
  } catch {
    return 'America/Los_Angeles';
  }
}

// Get my card's progress, for the card it was tapped on (id). Signing in remounts this page
// (app.js keys each page by who's signed in), so it lives out here, where the page that comes
// back after the sign-in can still show it.
const IDLE = { id: null, busy: false, error: null };
let going = IDLE;
let latest = 0;   // the newest tap: an older one that answers late is dropped
const watchers = new Set();
function tell(next) {
  going = next;
  watchers.forEach((fn) => fn(next));
}
const onCard = (id) => currentPath().replace(/\/+$/, '') === `/c/${id}`;

// Get my card: your card if you have one, else your "just me" chat. Signed out, the tap is the
// Google sign-in, and this carries on once you're in. If you've left the card by the time it
// answers, it stays quiet: no jump to the chat, no error under another card.
async function getMyCard(id) {
  if (going.busy && going.id === id) return;   // already on its way
  const tap = ++latest;
  tell({ id, busy: true, error: null });
  try {
    const path = await myCardPath(api, zone());
    if (tap !== latest) return;
    tell(IDLE);
    if (onCard(id)) navigate(path, { replace: path === `/c/${id}` });   // your own card: no second copy in Back
  } catch (e) {
    if (tap !== latest) return;
    tell(onCard(id) ? { id, busy: false, error: e } : IDLE);
  }
}

// What this card's page shows of it. Leaving the page drops a finished error.
function useGoing(id) {
  const [now, setNow] = useState(going);
  useEffect(() => {
    setNow(going);
    watchers.add(setNow);
    return () => {
      watchers.delete(setNow);
      if (!going.busy) going = IDLE;
    };
  }, []);
  return now.id === id ? now : IDLE;
}

function GetMyCard({ signedIn, progress, go }) {
  return html`${signedIn
    ? html`<${Button} onClick=${go} busy=${progress.busy} busyText=${t('Lofi is getting ready…')}>${t('Get my card')}</${Button}>`
    : html`<${SignInButton} label="Get my card" onSignedIn=${go} />`}
    <${ErrorBox} error=${progress.error} />`;
}

function OrStart() {
  return html`<p class="voice__detail"><${Link} href="/new" class="btn-link">${t('Or start a gift exchange')}</${Link}></p>`;
}

function LofiAsk({ ask, mine, signedIn, progress, go }) {
  if (ask === 'wait') return html`<${Loading} />`;
  if (ask === 'start') {
    return html`<h2 class="voice__title">${t('This one is yours!')}</h2>
      <p class="voice__detail">${t("Start a gift exchange and I'll bring this card along, so you skip the questions.")}</p>
      <${Button} onClick=${() => navigate('/new')}>${t('Start a gift exchange with this card')}</${Button}>`;
  }
  if (ask === 'see') {
    return html`<h2 class="voice__title">${t('You have your own card already')}</h2>
      <p class="voice__detail">${t('Open yours, or start a gift exchange and bring it along.')}</p>
      <${Button} onClick=${() => navigate(`/c/${mine.card_id}`)}>${t('See my card')}</${Button}>
      <${OrStart} />`;
  }
  return html`<h2 class="voice__title">${t("What's your Gift Personality?")}</h2>
    <p class="voice__detail">${t('Chat with me for a few minutes and get your own card. Bring it to your next gift swap.')}</p>
    <${GetMyCard} signedIn=${signedIn} progress=${progress} go=${go} />
    <${OrStart} />`;
}

export function CardPage({ id }) {
  const auth = useAuth();
  const signedIn = Boolean(auth.user);
  const { meta } = useMeta();
  const progress = useGoing(id);
  const go = () => getMyCard(id);
  const [card, setCard] = useState(null);
  const [error, setError] = useState(null);
  const [mine, setMine] = useState(undefined);   // your newest card: undefined while asking, null if none
  const load = () => {
    setError(null);
    api.get(`/api/cards/${id}`).then(setCard, setError);
  };
  useEffect(load, [id]);
  useEffect(() => {
    setMine(undefined);
    // A failed lookup counts as no card. That's safe: Get my card asks again before making one.
    if (signedIn) api.get('/api/me/card').then((out) => setMine(out ? out.card : null), () => setMine(null));
  }, [signedIn, id]);
  if (error && error.code === 'NOT_FOUND') {
    return html`<${Screen} title=${t("This card isn't here")} startOwn=${false}>
      <p>${t('The link may be cut off. Want your own card instead?')}</p>
      <${GetMyCard} signedIn=${signedIn} progress=${progress} go=${go} />
      <${OrStart} />
    </${Screen}>`;
  }
  if (error) return html`<${ErrorBox} error=${error} onRetry=${load} />`;
  if (!card) return html`<${Loading} />`;
  // While Get my card is under way, or just failed, Lofi's panel stays on it.
  const ask = progress.busy || progress.error ? 'get' : cardAsk({ signedIn, mine, cardId: card.card_id });
  return html`<div class="card-page card-page--shared">
    <${PersonaCard} card=${card} persona=${personaFor(meta, card.type)} />
    <${CardShare} card=${card} quiet=${true} />
    <section class="voice voice--own" aria-label=${t('Lofi says')}>
      <div class="speaker"><span class="portrait" aria-hidden="true"><img src="/static/img/campfire/scene-smile.jpg" alt="" /></span>
        <span class="speaker__name">Lofi</span></div>
      <${LofiAsk} ask=${ask} mine=${mine} signedIn=${signedIn} progress=${progress} go=${go} />
    </section>
  </div>`;
}
