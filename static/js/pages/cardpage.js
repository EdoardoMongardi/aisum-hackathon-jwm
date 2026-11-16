// "/c/{card_id}": a shared Gift Personality card, public (K4). Under it Lofi offers the smallest
// next step, Get my card: your own card from a chat with him, to bring to an exchange later.
// Someone who has a card already is offered theirs, or an exchange with it (lib/cardask.js).
// The card shows even inside in-app browsers; only the sign-in button turns into the guard.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { navigate } from '../router.js';
import { CardShare, PersonaCard } from '../components/index.js';
import { cardAsk, myCardPath } from '../lib/cardask.js';
import { t } from '../lib/i18n.js';
import { personaFor, useAuth, useMeta } from './hooks.js';
import { Button, ErrorBox, Loading, Screen } from './shared.js';
import { SignInButton } from './signin.js';

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles';

// Signed out, the sign-in button does the same once signed in.
function GetMyCard({ signedIn }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function go() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      navigate(await myCardPath(api, zone()));
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  }
  return html`${signedIn
    ? html`<${Button} onClick=${go} busy=${busy} busyText=${t('Lofi is getting ready…')}>${t('Get my card')}</${Button}>`
    : html`<${SignInButton} label="Get my card" onSignedIn=${go} />`}
    <${ErrorBox} error=${error} />`;
}

function OrStart() {
  return html`<p class="voice__detail"><button type="button" class="btn-link" onClick=${() => navigate('/new')}>
    ${t('Or start a gift exchange')}</button></p>`;
}

function LofiAsk({ ask, mine, signedIn }) {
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
    <${GetMyCard} signedIn=${signedIn} />
    <${OrStart} />`;
}

export function CardPage({ id }) {
  const auth = useAuth();
  const signedIn = Boolean(auth.user);
  const { meta } = useMeta();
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
    if (signedIn) api.get('/api/me/card').then((out) => setMine(out ? out.card : null), () => setMine(null));
  }, [signedIn, id]);
  if (error && error.code === 'NOT_FOUND') {
    return html`<${Screen} title=${t("This card isn't here")} startOwn=${false}>
      <p>${t('The link may be cut off. Want your own card instead?')}</p>
      <${GetMyCard} signedIn=${signedIn} />
    </${Screen}>`;
  }
  if (error) return html`<${ErrorBox} error=${error} onRetry=${load} />`;
  if (!card) return html`<${Loading} />`;
  return html`<div class="card-page card-page--shared">
    <${PersonaCard} card=${card} persona=${personaFor(meta, card.type)} />
    <${CardShare} card=${card} quiet=${true} />
    <section class="voice voice--own" aria-label=${t('Lofi says')}>
      <div class="speaker"><span class="portrait" aria-hidden="true"><img src="/static/img/campfire/scene-smile.jpg" alt="" /></span>
        <span class="speaker__name">Lofi</span></div>
      <${LofiAsk} ask=${cardAsk({ signedIn, mine, cardId: card.card_id })} mine=${mine} signedIn=${signedIn} />
    </section>
  </div>`;
}
