// Lofi's gift ideas (G1, G2, G8): round 1 starts by itself the first time this page opens
// with no rounds; later rounds need a tap, and they never run out (the server keeps spending
// in check). Each round streams Lofi's steps, then shows 3 products in one swipeable row.
// Never retried automatically: each round costs model calls. Saved rounds come from the server.
// The newest round is open, then "More ideas"; saved gifts and earlier rounds fold away.
import { html, useEffect, useRef, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { pastKeysEnd } from '../lib/dates.js';
import { ProductCard } from '../components/index.js';
import { NoticeLine } from './notice.js';
import { Button, ErrorBox, Loading, lofiRetired } from './shared.js';

const FOLDS_SHOWN = 3;   // earlier rounds listed before "Show more"

// Favorites across all rounds, each product once (G11).
function savedProducts(rounds, favorites) {
  const found = new Map();
  for (const r of rounds) {
    for (const p of r.products) if (favorites.includes(p.p_key) && !found.has(p.p_key)) found.set(p.p_key, p);
  }
  return [...found.values()];
}

function Fold({ title, children }) {
  return html`<details class="fold">
    <summary><span>${title}</span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
      stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5 L16 12 L9 19"></path></svg></summary>
    ${children}
  </details>`;
}

export function Rounds({ ex }) {
  const path = `/api/exchanges/${ex.exchange_id}/rounds`;
  const [rounds, setRounds] = useState(null);
  const [steps, setSteps] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [showAll, setShowAll] = useState(false);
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
  const shownOlder = showAll ? older : older.slice(0, FOLDS_SHOWN);
  const retired = lofiRetired(error);
  const saved = savedProducts(list, favorites);
  const row = (products, isSaved = false, key = undefined) => html`<div class="gift-row" key=${key}>
    ${products.map((p) => html`<${ProductCard} key=${p.p_key} product=${p}
      saved=${isSaved || favorites.includes(p.p_key)} onSave=${favoritesReady ? (on) => toggleFavorite(p, on) : null} />`)}
  </div>`;
  return html`<section class="rounds">
    <h2 class="section-title">${newest ? `Lofi's gift ideas · round ${newest.number}` : "Lofi's gift ideas"}</h2>
    ${busy && html`<div class="rounds__thinking" aria-live="polite">
      <p class="bubble bubble-lofi typing">Lofi is sniffing out gifts…</p>
      ${steps.map((s, i) => html`<p key=${i} class="step-line">${s}</p>`)}
    </div>`}
    <${ErrorBox} error=${error} onRetry=${rounds || retired ? null : load} />
    <${ErrorBox} error=${favoriteError} onRetry=${loadFavorites} />
    ${!busy && !retired && rounds && list.length === 0 && html`<${Button} onClick=${() => ask()}>Show me ideas</${Button}>`}
    ${newest && newest.changed && html`<p class="round__changed">${newest.changed}</p>`}
    ${newest && newest.products.length === 0 && html`<p class="round__changed">Lofi couldn't find gifts that fit this time.</p>`}
    ${newest && row(newest.products, false, newest.number)}
    ${!busy && !retired && list.length > 0 && html`<form class="typing-box rounds__more" onSubmit=${ask}>
      <label for="feedback">Not quite right? Tell Lofi what missed (optional)</label>
      <div class="typing-row">
        <input type="text" id="feedback" maxlength="200" value=${feedback} placeholder="Softer, less techy…"
          onInput=${(e) => setFeedback(e.target.value)} />
        <${Button}>More ideas</${Button}>
      </div>
      <${NoticeLine} />
    </form>`}
    ${(saved.length > 0 || older.length > 0) && html`<div class="folds">
      ${saved.length > 0 && html`<${Fold} title=${`⭐ Saved · ${saved.length}`}>${row(saved, true)}</${Fold}>`}
      ${shownOlder.map((r) => html`<${Fold} key=${r.number} title=${`Round ${r.number}`}>
        ${r.changed && html`<p class="round__changed">${r.changed}</p>`}
        ${r.products.length ? row(r.products) : html`<p class="round__changed">Lofi couldn't find gifts that fit this time.</p>`}
      </${Fold}>`)}
      ${older.length > FOLDS_SHOWN && html`<button type="button" class="btn-link folds__more" onClick=${() => setShowAll(!showAll)}>
        ${showAll ? 'Show fewer rounds' : `Show ${older.length - FOLDS_SHOWN} earlier ${older.length - FOLDS_SHOWN === 1 ? 'round' : 'rounds'}`}</button>`}
    </div>`}
  </section>`;
}
