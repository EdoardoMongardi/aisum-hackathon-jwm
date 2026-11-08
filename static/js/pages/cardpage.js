// "/c/{card_id}": a shared Gift Personality card, public, with "Start your own exchange" (K4).
// The card shows even inside in-app browsers; only the sign-in button turns into the guard.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { navigate } from '../router.js';
import { CardShare, PersonaCard } from '../components/index.js';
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
    return html`<${Screen} title="This card isn't here"><p>The link may be cut off. Make your own card by starting an exchange.</p></${Screen}>`;
  }
  if (error) return html`<${ErrorBox} error=${error} onRetry=${load} />`;
  if (!card) return html`<${Loading} />`;
  return html`<div class="stack">
    <${PersonaCard} card=${card} persona=${personaFor(meta, card.type)} />
    <${CardShare} card=${card} />
    <h2>Want your own Gift Personality?</h2>
    <p>Start a gift exchange with your friends. Lofi runs the quiz, the draw and the gift ideas.</p>
    ${auth.user
      ? html`<button class="btn btn-primary" onClick=${start}>Start your own exchange</button>`
      : html`<${SignInButton} label="Start your own exchange" onSignedIn=${start} />`}
  </div>`;
}
