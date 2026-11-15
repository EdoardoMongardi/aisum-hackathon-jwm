// Who just moved forward while you watch the fire: between two looks at the member list, the
// friends who finished get a toast (with a gentle ding) and a little hop of their egg, and the
// ready count rolls up like an odometer. Only the member list's own flags are used, as
// everywhere before the draw.
import { html, useEffect, useRef, useState } from '../ui.js';
import { EGG_SEATS, eggSeats } from '../lib/campfire.js';
import { play } from '../lib/sound.js';
import { isFinished, participants } from '../lib/steps.js';
import { t } from '../lib/i18n.js';
import { readyCount } from './campfire.js';

const SHOW_MS = 4500;

export function useProgress(ex) {
  const seen = useRef(null);
  const timer = useRef(null);
  const [news, setNews] = useState(null);   // {name, ref, from, key}
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const done = new Set(participants(ex).filter((m) => isFinished(ex, m)).map((m) => m.ref));
    const before = seen.current;
    seen.current = done;
    if (!before) return;
    const fresh = participants(ex).find((m) => !m.is_me && done.has(m.ref) && !before.has(m.ref));
    if (!fresh) return;
    setNews({ name: fresh.first_name, ref: fresh.ref, from: before.size, key: Date.now() });
    play('ding');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNews(null), SHOW_MS);
  }, [ex]);
  return news;
}

// The eggs, with the friend who just finished hopping. mineReady: your egg is done already.
export function progressSeats(ex, news, mineReady = false) {
  const seats = eggSeats(ex);
  const order = participants(ex);
  const at = news ? order.findIndex((m) => m.ref === news.ref) : -1;
  return seats.map((s, i) => {
    if (!s) return s;
    if (s.mine && mineReady) return { ...s, state: 'ready' };
    if (at >= 0 && i === EGG_SEATS[at]) return { ...s, justReady: true };
    return s;
  });
}

// "4 of 6 ready", the number rolling up from the count before the news. The words go around
// the number, wherever the language puts it.
export function ReadyCount({ ex, news }) {
  const [done, all] = readyCount(ex);
  const rolled = news && news.from < done;
  const [before, after] = t('{done} of {all} ready', { all }).split('{done}');
  return html`<span>${before}${rolled
    ? html`<span class="odo" aria-hidden="true"><span key=${news.key} class="odo__col"><span>${news.from}</span><span>${done}</span></span></span><span class="sr-only">${done}</span>`
    : done}${after}</span>`;
}

export function Toast({ news }) {
  if (!news) return null;
  return html`<p key=${news.key} class="toast" role="status"><img src="/static/img/campfire/egg-ready.png" alt="" />${t('{name} just finished chatting with Lofi', { name: news.name })}</p>`;
}
