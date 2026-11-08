// Lofi's gift ideas (G1, G2, G8): round 1 starts by itself the first time this page opens
// with no rounds; rounds 2 and 3 need a tap. Each streams Lofi's steps, then shows 3 products.
// Never retried automatically: each round costs model calls. Saved rounds come from the server.
// The newest round comes first, then "Not quite right?", then saved gifts and older rounds.
import { html, useEffect, useRef, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { pastKeysEnd } from '../lib/dates.js';
import { ProductCard } from '../components/index.js';
import { NoticeLine } from './notice.js';
import { Button, ErrorBox, Loading, lofiRetired } from './shared.js';

const MAX_ROUNDS = 3;

// Favorites across all rounds, each product once (G11).
function savedProducts(rounds, favorites) {
  const found = new Map();
  for (const r of rounds) {
    for (const p of r.products) if (favorites.includes(p.p_key) && !found.has(p.p_key)) found.set(p.p_key, p);
  }
  return [...found.values()];
}

export function Rounds({ ex }) {
  const path = `/api/exchanges/${ex.exchange_id}/rounds`;
  const [rounds, setRounds] = useState(null);
  const [steps, setSteps] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [favorites, setFavorites] = useState([]);
  const [favoritesReady, setFavoritesReady] = useState(false);
  const [favoriteError, setFavoriteError] = useState(null);
  const favoritesPath = `/api/exchanges/${ex.exchange_id}/favorites`;
  const loadFavorites = () => {
    setFavoriteError(null);
    return api.get(favoritesPath).then((list) => {
      setFavorites(list);
      setFavoritesReady(true);
    }, setFavoriteError);
  };
  useEffect(() => { loadFavorites(); }, [favoritesPath]);

  const savingFavorite = useRef(false);
  async function toggleFavorite(product, saved) {
    if (savingFavorite.current) return;
    savingFavorite.current = true;
    setFavoriteError(null);
    const before = favorites;
    setFavorites(saved ? [...before, product.p_key] : before.filter((k) => k !== product.p_key));
    try {
      setFavorites(await api.post(favoritesPath, { p_key: product.p_key, saved }));
    } catch (e) {
      setFavorites(before);
      setFavoriteError(e);
    } finally {
      savingFavorite.current = false;
    }
  }
  const load = (clearError = true) => api.get(path).then((list) => {
    setRounds(list);
    if (clearError) setError(null);
  }, setError);
  useEffect(() => {
    load();
  }, [path]);

  async function ask(e) {
    if (e) e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setSteps([]);
    track('round_requested', ex.exchange_id);
    try {
      const round = await api.stream(path, { feedback: feedback.trim() || null }, (evt) => {
        if (evt.type === 'step') setSteps((s) => [...s, evt.text]);
      });
      setRounds((list) => [...(list || []).filter((x) => x.number !== round.number), round]);
      setFeedback('');
    } catch (err) {
      setError(err);
      load(false);   // recover saved rounds without hiding the stream error
    } finally {
      setBusy(false);
    }
  }

  // Round 1 starts by itself (G1), once per visit, and only when the server has no rounds yet.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (rounds && rounds.length === 0 && !autoStarted.current && !pastKeysEnd()) {
      autoStarted.current = true;
      ask();
    }
  }, [rounds]);

  if (!rounds && !error) return html`<${Loading} text="Checking for saved gift ideas…" />`;
  const list = rounds || [];
  const newest = list[list.length - 1];
  const older = list.slice(0, -1).reverse();
  const left = newest ? newest.rounds_left : MAX_ROUNDS;
  const retired = lofiRetired(error);
  const saved = savedProducts(list, favorites);
  const products = (r) => html`<div class="products">
    ${r.products.map((p) => html`<${ProductCard} key=${p.p_key} product=${p}
      saved=${favorites.includes(p.p_key)} onSave=${favoritesReady ? (on) => toggleFavorite(p, on) : null} />`)}
  </div>`;
  return html`<section class="rounds stack">
    <h2 class="section-title">${newest ? `Lofi's gift ideas · round ${newest.number} of ${MAX_ROUNDS}` : "Lofi's gift ideas"}</h2>
    ${busy && html`<div class="rounds__thinking" aria-live="polite">
      <p class="bubble bubble-lofi typing">Lofi is sniffing out gifts…</p>
      ${steps.map((s, i) => html`<p key=${i} class="step-line">${s}</p>`)}
    </div>`}
    <${ErrorBox} error=${error} onRetry=${rounds || retired ? null : load} />
    <${ErrorBox} error=${favoriteError} onRetry=${loadFavorites} />
    ${!busy && !retired && rounds && list.length === 0 && html`<${Button} onClick=${() => ask()}>Show me ideas</${Button}>`}
    ${newest && html`<div class="round stack">
      ${newest.changed && html`<p class="round__changed">${newest.changed}</p>`}
      ${newest.products.length === 0 && html`<p class="round__changed">Lofi couldn't find gifts that fit this time.</p>`}
      ${products(newest)}
    </div>`}
    ${!busy && !retired && list.length > 0 && left > 0 && html`<form class="typing-box rounds__more" onSubmit=${ask}>
      <label for="feedback">Not quite right? Tell Lofi what missed (optional)</label>
      <div class="typing-row">
        <input type="text" id="feedback" maxlength="200" value=${feedback} placeholder="Softer, less techy…"
          onInput=${(e) => setFeedback(e.target.value)} />
        <${Button}>More ideas</${Button}>
      </div>
      <p class="hint">${left} more ${left === 1 ? 'round' : 'rounds'} of ideas left.</p>
      <${NoticeLine} />
    </form>`}
    ${list.length > 0 && left === 0 && html`<p class="night-note">That's all ${MAX_ROUNDS} rounds. Pick your favorite!</p>`}
    ${saved.length > 0 && html`<div class="saved stack">
      <h3 class="section-title">Saved ⭐</h3>
      <div class="products">
        ${saved.map((p) => html`<${ProductCard} key=${p.p_key} product=${p}
          saved=${true} onSave=${favoritesReady ? (on) => toggleFavorite(p, on) : null} />`)}
      </div>
    </div>`}
    ${older.map((r) => html`<div key=${r.number} class="round stack">
      <h3 class="section-title">Round ${r.number}</h3>
      ${r.changed && html`<p class="round__changed">${r.changed}</p>`}
      ${r.products.length === 0 && html`<p class="round__changed">Lofi couldn't find gifts that fit this time.</p>`}
      ${products(r)}
    </div>`)}
  </section>`;
}
