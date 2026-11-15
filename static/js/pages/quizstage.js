// Small helpers for Lofi's chat: whether the laptop layout is showing, how Lofi reacts to what
// you pick (a question mark while he asks, a heart that pops again with every pick, his happiest
// face when a set is complete), and the row under each answer. Light on purpose, so the node
// tests can load it.
import { html, useEffect, useState } from '../ui.js';

const WIDE = '(min-width: 900px)';
const wideNow = () => typeof matchMedia === 'function' && matchMedia(WIDE).matches;

// True while the window is laptop wide, so the big campfire stage only loads where it shows.
export function useWide() {
  const [wide, setWide] = useState(wideNow);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return undefined;
    const query = matchMedia(WIDE);
    const change = () => setWide(query.matches);
    change();
    if (query.addEventListener) query.addEventListener('change', change);
    else query.addListener(change);
    return () => (query.removeEventListener ? query.removeEventListener('change', change) : query.removeListener(change));
  }, []);
  return wide;
}

// id: the screen being answered (a question, or the budget pick). asking: the emote before a pick.
// Returns [mood, tell]; call tell({ picked, joy }) after every tap that changes the answer.
export function useMood(id, asking = 'question') {
  const [seen, setSeen] = useState({ id: null, picked: false, joy: false, n: 0 });
  const fresh = seen.id === id;
  const mood = { emote: fresh && seen.picked ? 'heart' : asking, key: seen.n, joy: fresh && seen.joy };
  const tell = ({ picked = false, joy = false } = {}) => setSeen((old) => ({ id, picked, joy, n: old.n + 1 }));
  return [mood, tell];
}

// The ember answer button with Skip: Skip under it on a phone, beside it on a laptop. A plain
// function, not a component, so both buttons stay in the caller's own template.
export function goRow(button, skip = null) {
  return html`<div class="lc-go">${button && html`<span class="spark-host">${button}</span>`}${skip}</div>`;
}
