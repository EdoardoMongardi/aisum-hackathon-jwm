// "/c/{card_id}": a shared Gift Personality card, public, with "Start your own exchange" (K4).
// The card shows even inside in-app browsers; only the sign-in button turns into the guard.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { navigate } from '../router.js';
import { CardShare, PersonaCard } from '../components/index.js';
import { t } from '../lib/i18n.js';
import { personaFor, useAuth, useMeta } from './hooks.js';
import { ErrorBox, Loading, Screen } from './shared.js';
import { SignInButton } from './signin.js';

export function CardPage({ id }) {
  const auth = useAuth();
  const { meta } = useMeta();
  const [card, setCard] = useState(null);
  const [error, setError] = useState(null);
  const load = () => {
    setError(null);
    api.get(`/api/cards/${id}`).then(setCard, setError);
  };
  useEffect(load, [id]);
  const start = () => navigate('/new');
  if (error && error.code === 'NOT_FOUND') {
    return html`<${Screen} title=${t("This card isn't here")}><p>${t('The link may be cut off. Make your own card by starting an exchange.')}</p></${Screen}>`;
  }
  if (error) return html`<${ErrorBox} error=${error} onRetry=${load} />`;
  if (!card) return html`<${Loading} />`;
  return html`<div class="card-page card-page--shared">
    <${PersonaCard} card=${card} persona=${personaFor(meta, card.type)} />
    <${CardShare} card=${card} quiet=${true} />
    <section class="voice voice--own" aria-label=${t('Lofi says')}>
      <div class="speaker"><span class="portrait" aria-hidden="true"><img src="/static/img/campfire/scene-smile.jpg" alt="" /></span>
        <span class="speaker__name">Lofi</span></div>
      <h2 class="voice__title">${t('Want your own Gift Personality?')}</h2>
      <p class="voice__detail">${t('Start a gift exchange with your friends. I run the quiz, the draw and the gift ideas.')}</p>
      ${auth.user
        ? html`<button class="btn btn-primary" onClick=${start}>${t('Start your own exchange')}</button>`
        : html`<${SignInButton} label=${t('Start your own exchange')} onSignedIn=${start} />`}
    </section>
  </div>`;
}
