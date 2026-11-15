// How the gift ideas look. On a phone: one card at a time in a little deck; pass sends it away,
// the heart saves it and it flies up to the Saved pill (React Bits: Stack, Bounce Cards). On a
// laptop: all three at once, with pass and save on each picture. Passing is only for this visit.
import { html, useEffect, useRef, useState } from '../ui.js';
import { ProductCard } from '../components/index.js';
import { play } from '../lib/sound.js';
import { t } from '../lib/i18n.js';
import { Portrait } from './campfire.js';
import { Problems, NoRoundYet } from './rounds.js';
import { calm, Cross, Paw, SolidHeart } from './sheet.js';
import { Chips, SteerWide } from './steer.js';

const AGAIN = ['', 'See it again', 'See these two again', 'See these three again'];

// Three quick "deal" ticks when the cards of a round Lofi was asked for arrive (not on page load).
function useDealSound(g) {
  const before = useRef(undefined);   // the newest round's number when the ask began
  const number = g.newest ? g.newest.number : 0;
  useEffect(() => {
    if (g.busy) before.current = number;
    else if (before.current !== undefined) {
      if (number !== before.current) play('deal');
      before.current = undefined;
    }
  }, [Boolean(g.busy), number]);
}

export function SavedPill({ g, wide = false, onOpen }) {
  const n = g.saved.length;
  const hop = g.bumps ? (g.bumps % 2 ? ' bumpA' : ' bumpB') : '';
  return html`<button type="button" class=${`saved-pill${hop}`} aria-haspopup="dialog" onClick=${onOpen}
    aria-label=${t('Saved gifts and earlier rounds: {n} saved', { n })}><${SolidHeart} />${wide ? t('{n} saved', { n }) : n}</button>`;
}

// Lofi's search as a live trail of the steps the server streams (React Bits: Thought Line).
function Thinking({ g }) {
  return html`<div class="mf-think">
    <p class="mf-think__head"><span class="paws" aria-hidden="true"><${Paw} /><${Paw} /><${Paw} /></span>${g.sniffing}</p>
    ${g.steps.length > 0 && html`<div class="thought" role="status" aria-live="polite">
      ${g.steps.map((s, i) => html`<p key=${i} class="thought__step"><span class="thought__dot"></span>${s}</p>`)}
    </div>`}
  </div>`;
}

function Nothing() {
  return html`<div class="mf-done"><${Portrait} size="lg" />
    <p class="mf-done__line">${t("I couldn't find gifts that fit this time.")}</p>
    <p class="mf-done__sub">${t("Tell me what to try next, and I'll go sniffing again.")}</p></div>`;
}

export function PhoneIdeas({ g, onSay }) {
  const newest = g.newest;
  const products = newest ? newest.products : [];
  const [idx, setIdx] = useState(0);
  const [out, setOut] = useState(null);   // the top card leaving: 'pass' or 'save'
  const timer = useRef(null);
  useEffect(() => {
    clearTimeout(timer.current);
    setIdx(0);
    setOut(null);
  }, [newest && newest.number]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useDealSound(g);
  const top = g.busy ? null : products[idx];
  const isSaved = (p) => g.favorites.includes(p.p_key);
  function act(kind) {
    if (out || !top) return;
    if (kind === 'save' && !isSaved(top)) g.toggleFavorite(top, true);
    play(kind);   // 'save': a heart boop, 'pass': a soft swish
    setOut(kind);
    timer.current = setTimeout(() => {
      setIdx((i) => i + 1);
      setOut(null);
    }, calm() ? 0 : 420);
  }
  const pos = (i) => {
    const d = i - idx;
    if (d < 0) return 'dcard gone';
    if (d === 0 && out) return `dcard out-${out}`;
    return `dcard pos-${Math.min(d, 2)}`;
  };
  const counter = g.busy ? t('Round {n} coming', { n: (newest ? newest.number : 0) + 1 })
    : top ? t('{i} of {n}', { i: idx + 1, n: products.length }) : products.length ? t('All {n} seen', { n: products.length }) : '';
  const aside = newest && g.aside(newest.number);
  let stage;
  if (g.busy) stage = html`<${Thinking} g=${g} />`;
  else if (!newest) stage = html`<${NoRoundYet} g=${g} />`;
  else if (!products.length) stage = html`<${Nothing} />`;
  else if (top) {
    stage = html`<div class="deck deck--new" key=${newest.number}>${products.map((p, i) => html`<div key=${p.p_key}
      class=${pos(i)} aria-hidden=${i === idx ? undefined : 'true'}><${ProductCard} layout="deck" product=${p} saved=${isSaved(p)} /></div>`)}</div>`;
  } else {
    stage = html`<div class="mf-done"><${Portrait} size="lg" />
      <p class="mf-done__line">${g.saved.length ? t("That's this round! You saved {n} so far.", { n: g.saved.length }) : t("That's this round! Nothing saved yet.")}</p>
      <p class="mf-done__sub">${t("Tell me what to try next, and I'll go sniffing again. Rounds never run out.")}</p>
      <button type="button" class="btn btn--quiet" onClick=${() => setIdx(0)}>${t(AGAIN[Math.min(products.length, 3)])}</button></div>`;
  }
  return html`<div class="mf-roundhead">
      <p class="mf-roundhead__label">${newest ? t('Round {n}', { n: newest.number }) : t("Lofi's gift ideas")}${aside && html` <span class="mf-roundhead__aside">${aside}</span>`}</p>
      ${counter && html`<p class="section__aside mf-roundhead__count" aria-live="polite">${counter}</p>`}
    </div>
    ${newest && newest.changed && !g.busy && html`<p class="mf-changed">${newest.changed}</p>`}
    <div class="mf-problems"><${Problems} g=${g} /></div>
    <div class=${top || g.busy ? 'mf-stage mf-stage--deck' : 'mf-stage'}>${stage}</div>
    ${top && html`<div class="deck-actions">
      <button type="button" class="round-btn" aria-label=${t('Not this one')} onClick=${() => act('pass')}><${Cross} /></button>
      <${ProductCard} layout="link" product=${top} />
      <button type="button" class="round-btn round-btn--save" aria-label=${isSaved(top) ? t('Saved, next idea') : t('Save|gift')}
        disabled=${!g.favoritesReady} onClick=${() => act('save')}><${SolidHeart} /></button>
    </div>`}
    <${Chips} g=${g} onSay=${onSay} />`;
}

export function WideIdeas({ g, onSaved }) {
  const newest = g.newest;
  const products = newest ? newest.products : [];
  const [passed, setPassed] = useState([]);
  const [fly, setFly] = useState(null);    // the heart flying to the Saved pill
  const grid = useRef(null);
  useEffect(() => setPassed([]), [newest && newest.number]);
  useDealSound(g);
  const on = (p) => g.favorites.includes(p.p_key);
  function pass(p, yes) {
    play(yes ? 'pass' : 'unpick');
    setPassed((list) => (yes ? [...list, p.p_key] : list.filter((k) => k !== p.p_key)));
    if (yes && on(p)) g.toggleFavorite(p, false);
  }
  function save(p, yes, i) {
    play(yes ? 'save' : 'unpick');
    g.toggleFavorite(p, yes);
    if (!yes) return;
    setPassed((list) => list.filter((k) => k !== p.p_key));
    const card = grid.current && grid.current.children[i];
    const pill = card && card.closest('.mf').querySelector('.saved-pill');
    if (!card || !pill) return;
    const c = card.getBoundingClientRect();
    const s = pill.getBoundingClientRect();
    setFly({ key: p.p_key, n: Date.now(), x: Math.round(s.left + 21 - (c.right - 30)), y: Math.round(s.top + s.height / 2 - (c.top + 30)) });
  }
  const round = newest ? t('Round {n}', { n: newest.number }) : '';
  const aside = newest ? g.aside(newest.number) : '';
  const label = g.busy ? t('Round {n}, coming up', { n: (newest ? newest.number : 0) + 1 })
    : aside ? t('{round}, {aside}', { round, aside }) : round;
  let stage;
  if (g.busy) stage = html`<${Thinking} g=${g} />`;
  else if (!newest) stage = html`<${NoRoundYet} g=${g} />`;
  else if (!products.length) stage = html`<${Nothing} />`;
  else {
    stage = html`<div class="dgrid dgrid--new" key=${newest.number} ref=${grid}>${products.map((p, i) => {
      const cls = `dgift${on(p) ? ' is-saved' : ''}${passed.includes(p.p_key) ? ' is-passed' : ''}`;
      return html`<div key=${p.p_key} class=${cls}>
        <${ProductCard} product=${p} saved=${on(p)} passed=${passed.includes(p.p_key)} onPass=${(yes) => pass(p, yes)}
          onSave=${g.favoritesReady ? (yes) => save(p, yes, i) : null} />
        ${fly && fly.key === p.p_key && html`<span key=${fly.n} class="fly-heart" aria-hidden="true"
          style=${`--fx:${fly.x}px;--fy:${fly.y}px`}><${SolidHeart} /></span>`}
      </div>`;
    })}</div>`;
  }
  return html`<section class="mf-ideas" aria-label=${t('Gift ideas')}>
    <div class="mf-ideas__head">
      <h2 class="section__title">${t("Lofi's gift ideas")}</h2>
      ${label && html`<span class="section__aside">${label}</span>`}
      <${SavedPill} g=${g} wide=${true} onOpen=${onSaved} />
    </div>
    ${newest && newest.changed && !g.busy && html`<p class="mf-changed">${newest.changed}</p>`}
    <div class="mf-problems"><${Problems} g=${g} /></div>
    <div class="mf-ideas__stage">${stage}</div>
    <${SteerWide} g=${g} />
  </section>`;
}
