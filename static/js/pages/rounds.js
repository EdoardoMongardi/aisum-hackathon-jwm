// Lofi's gift ideas (G1, G2, G8): the rounds, the saved gifts and asking for the next round.
// Round 1 starts by itself the first time this page opens with no rounds; later rounds need a
// tap (a chip like "Something cooler", or a few words), and they never run out (the server keeps
// spending in check). Each round streams Lofi's steps, then shows 3 products. Never retried
// automatically: each round costs model calls. Saved gifts are the server's favorites (G11);
// a save shows at once and is undone if the server says no.
import { html, useEffect, useRef, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { pastKeysEnd } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import { Button, ErrorBox, Loading, lofiRetired } from './shared.js';

// One-tap steering: the words sent to Lofi, and how the round reads afterwards. Both stay English
// in what's sent (the catalog is English); the page shows them in the reader's words.
export const CHIPS = [['Something cooler', 'cooler'], ['Cozier', 'cozier'], ['More practical', 'more practical']];

// Favorites across all rounds, each product once, with the round it came from (G11).
function savedProducts(rounds, favorites) {
  const found = new Map();
  for (const r of rounds) {
    for (const p of r.products) {
      if (favorites.includes(p.p_key) && !found.has(p.p_key)) found.set(p.p_key, { product: p, round: r.number });
    }
  }
  return [...found.values()];
}

export function useRounds(ex) {
  const id = ex.exchange_id;
  const path = `/api/exchanges/${id}/rounds`;
  const favoritesPath = `/api/exchanges/${id}/favorites`;
  const [rounds, setRounds] = useState(null);
  const [steps, setSteps] = useState([]);
  const [busy, setBusy] = useState(null);       // while a round streams: { word, first }
  const [error, setError] = useState(null);
  const [asides, setAsides] = useState({});     // round number -> what was asked for, this visit
  const [favorites, setFavorites] = useState([]);
  const [favoritesReady, setFavoritesReady] = useState(false);
  const [favoriteError, setFavoriteError] = useState(null);
  const [bumps, setBumps] = useState(0);        // the Saved pill hops once per save
  const streaming = useRef(false);

  const loadFavorites = () => {
    setFavoriteError(null);
    return api.get(favoritesPath).then((list) => {
      setFavorites(list);
      setFavoritesReady(true);
    }, setFavoriteError);
  };
  useEffect(() => { loadFavorites(); }, [favoritesPath]);

  // Saves go to the server one at a time, in order. `pending` keeps the ones still on their way
  // showing, so a quick save, save, unsave never flickers.
  const pending = useRef(new Map());
  const queue = useRef(Promise.resolve());
  const withPending = (list) => {
    const out = new Set(list);
    for (const [key, on] of pending.current) {
      if (on) out.add(key);
      else out.delete(key);
    }
    return [...out];
  };
  function toggleFavorite(product, saved) {
    const key = product.p_key;
    pending.current.set(key, saved);
    setFavorites((list) => withPending(list));
    setFavoriteError(null);
    if (saved) setBumps((n) => n + 1);
    const settle = () => {
      if (pending.current.get(key) === saved) pending.current.delete(key);
    };
    queue.current = queue.current.then(async () => {
      try {
        const list = await api.post(favoritesPath, { p_key: key, saved });
        settle();
        setFavorites(withPending(list));
      } catch (e) {
        settle();
        setFavorites((list) => withPending(saved ? list.filter((k) => k !== key) : [...list, key]));
        setFavoriteError(e);
      }
    });
  }

  const load = (clearError = true) => api.get(path).then((list) => {
    setRounds(list);
    if (clearError) setError(null);
  }, setError);
  useEffect(() => { load(); }, [path]);

  // feedback: the words sent to Lofi (a chip's words, or typed). word: the chip's short word.
  async function ask(feedback = '', word = null) {
    if (streaming.current) return;
    streaming.current = true;
    const text = feedback.trim();
    setBusy({ word, first: !(rounds && rounds.length) });
    setError(null);
    setSteps([]);
    track('round_requested', id);
    try {
      const round = await api.stream(path, { feedback: text || null }, (evt) => {
        if (evt.type === 'step') setSteps((s) => [...s, evt.text]);
      });
      setRounds((list) => [...(list || []).filter((x) => x.number !== round.number), round]);
      if (text) setAsides((a) => ({ ...a, [round.number]: word ? t('{word}, like you asked', { word: t(word) }) : t('like you asked') }));
    } catch (err) {
      setError(err);
      load(false);   // recover saved rounds without hiding the stream error
    } finally {
      streaming.current = false;
      setBusy(null);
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

  const list = rounds || [];
  const newest = list[list.length - 1] || null;
  const retired = lofiRetired(error);
  const sniffing = !busy ? '' : busy.word ? t('Sniffing out something {word}…', { word: t(busy.word) })
    : busy.first ? t('Sniffing out gifts for them…') : t('Sniffing out something new…');
  return {
    rounds, list, newest, older: list.slice(0, -1).reverse(), steps, busy, sniffing, error, retired,
    aside: (n) => asides[n] || '', saved: savedProducts(list, favorites), favorites, favoritesReady,
    favoriteError, bumps, ask, toggleFavorite, loadFavorites, load,
    canMore: Boolean(rounds) && list.length > 0 && !retired,
  };
}

// What went wrong, where the ideas show. A failed round never retries by itself.
export function Problems({ g }) {
  return html`<${ErrorBox} error=${g.error} onRetry=${g.rounds || g.retired ? null : () => g.load()} />
    <${ErrorBox} error=${g.favoriteError} onRetry=${g.loadFavorites} />`;
}

// The ideas area before there's a round to show: loading, or a button if round 1 didn't start.
export function NoRoundYet({ g }) {
  if (!g.rounds) return g.error ? null : html`<${Loading} text=${t('Checking for saved gift ideas…')} />`;
  if (g.retired) return null;
  return html`<div class="mf-start"><${Button} onClick=${() => g.ask()}>${t('Show me ideas')}</${Button}></div>`;
}
