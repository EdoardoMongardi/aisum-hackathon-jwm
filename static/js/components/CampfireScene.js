// The campfire night: the scene picture with Lofi by the fire (his expression can change, and
// his mouth moves while his line types out), the 16 grass seats with eggs or faces, embers
// rising from the fire, the occasion's weather, and the Hatch. Display only: which seat shows
// what comes from lib/campfire.js. Each picture loads the first time it's needed, and a new
// face only shows once its picture is ready, so the scene never goes blank.
import { html, useEffect, useState } from '../ui.js';
import { t } from '../lib/i18n.js';

const BASE = '/static/img/campfire/';
const SCENES = { wave: 'scene-wave.jpg', bow: 'scene-bow.jpg', joy: 'scene-joy.jpg',
  smile: 'scene-smile.jpg', open: 'scene-talk.jpg' };
const EGGS = { intact: 'egg-intact.png', hairline: 'egg-hairline.png', partial: 'egg-partial.png',
  ready: 'egg-ready.png' };
const LABEL = 'A campfire at night: Lofi the corgi by the fire, with grass seats in a circle';
const SPARKS = [[146, 214, 0], [160, 206, 0.08], [136, 226, 0.14], [170, 222, 0.05], [152, 232, 0.18], [178, 236, 0.11],
  [128, 240, 0.2]];
const SNOW = [[12, 3, 0, 14, 9, -1], [38, 5, 1, -10, 7, -4], [66, 3, 0, 18, 10, -6], [94, 4, 0, 8, 8, -2.5],
  [120, 2.5, 0, -12, 11, -8], [150, 4, 1, 16, 7.5, -5], [178, 3, 0, -6, 9.5, -3], [204, 5, 1.5, 12, 6.5, -1.5],
  [232, 3, 0, -16, 10.5, -7], [258, 4, 0, 10, 8.5, -4.5], [286, 2.5, 0, -8, 9, -0.5], [312, 4, 1, 14, 7, -6.5],
  [338, 3, 0, -14, 10, -3.5], [362, 5, 1.5, 6, 8, -5.5], [380, 3, 0, -18, 11, -2]];
const LEAVES = [[30, '#E8893A', 9, -2], [92, '#C9583A', 11, -7], [150, '#E5B34A', 10, -4], [214, '#E8893A', 12, -9],
  [270, '#C9583A', 9.5, -1], [330, '#E5B34A', 10.5, -6], [368, '#E8893A', 11.5, -3]];
const cq = (px) => `${(px / 3.9).toFixed(3)}cqw`;   // design px on the 390-wide scene, as a share of its width

export const isTalking = (expression) => expression === 'talk' || expression === 'talk2';
const restingFace = (expression) => (isTalking(expression) ? 'smile' : SCENES[expression] ? expression : 'wave');
const picturesFor = (expression) => (isTalking(expression) ? ['smile', 'open'] : [restingFace(expression)]);

// The occasion lightly sets the weather (PRD C2): snow for the winter holidays, leaves in the fall.
export function weatherFor(label) {
  const words = String(label || '').toLowerCase();
  if (/christmas|hanukkah|new year|holiday|winter|santa/.test(words)) return 'snow';
  if (/thanksgiving|friendsgiving|black friday|autumn|fall/.test(words)) return 'leaves';
  return null;
}

function Weather({ kind }) {
  if (kind === 'snow') {
    return html`<div class="weather weather--snow" aria-hidden="true">
      ${SNOW.map(([x, s, b, sx, dur, delay], i) => html`<i key=${i} style=${`left:${cq(x)};--s:${cq(s)};--b:${b}px;--sx:${cq(sx)};animation-duration:${dur}s;animation-delay:${delay}s`}></i>`)}
    </div>`;
  }
  if (kind === 'leaves') {
    return html`<div class="weather weather--leaves" aria-hidden="true">
      ${LEAVES.map(([x, c, dur, delay], i) => html`<i key=${i} style=${`left:${cq(x)};--c:${c};animation-duration:${dur}s;animation-delay:${delay}s`}></i>`)}
    </div>`;
  }
  return null;
}

const emoteArt = {
  heart: () => html`<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.1A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 2.3C19.5 15.4 12 20 12 20z"></path></svg>`,
  question: () => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 9.2a3 3 0 1 1 4.4 2.7c-.9.5-1.4 1.2-1.4 2.2v.4"></path><path d="M12 17.8v.2"></path></svg>`,
  ticket: () => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.5a2 2 0 0 0 2-2h12a2 2 0 0 0 2 2v7a2 2 0 0 0-2 2H6a2 2 0 0 0-2-2z"></path><path d="M9.5 7v10" stroke-dasharray="1.6 2.2"></path></svg>`,
  gift: () => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="9" width="16" height="11" rx="2"></rect><path d="M3.5 9h17M12 9v11"></path><path d="M12 9c-1.5-3.5-5-4-5-1.8C7 9 12 9 12 9s5 0 5-1.8C17 5 13.5 5.5 12 9z"></path></svg>`,
};

// A small bubble over Lofi's head: heart, question, ticket or gift.
export function SceneEmote({ kind }) {
  const art = emoteArt[kind];
  if (!art) return null;
  return html`<span class=${`scene-emote scene-emote--${kind}`} aria-hidden="true">${art()}</span>`;
}

const SPARK_RAYS = [0, 1, 2, 3, 4, 5, 6, 7];
export function Sparks({ style = '' }) {
  return html`<span class="sparks" style=${style} aria-hidden="true">${SPARK_RAYS.map((i) => html`<i key=${i}></i>`)}</span>`;
}

function EggSeat({ seat, index, delay, onMine, landed }) {
  const cls = ['seat', `s${index}`, seat.state === 'ready' && 'is-ready', seat.mine && 'is-mine',
    seat.fresh && 'seat--fresh', seat.justReady && 'seat--justready'].filter(Boolean).join(' ');
  const body = html`<span class="seat__ring"></span><span class="burst"></span>
    <img class="seat__egg" src=${BASE + EGGS[seat.state]} alt="" decoding="async" />
    ${seat.mine && html`<span class="seat__you you-egg">${t('You')}</span>`}
    ${seat.mine && landed && html`<${Sparks} style="top:12.8cqw" />`}`;
  const style = `--d:${delay}s`;
  if (seat.mine && onMine) {
    return html`<button type="button" class=${cls} style=${style} onClick=${onMine}
      aria-label=${t('Your egg. Tap it to see it land again.')}>${body}</button>`;
  }
  return html`<div class=${cls} style=${style}>${body}</div>`;
}

function FaceSeat({ seat, index, delay }) {
  return html`<div class=${`seat seat--face s${index}`} style=${`--d:${delay}s`}>
    <span class=${seat.mine ? 'seat__face is-mine' : 'seat__face'}><img src=${seat.img} alt="" decoding="async" /></span>
    ${seat.mine && html`<span class="seat__you">${t('You')}</span>`}
  </div>`;
}

// seats: 16 places, each null, an egg ({kind:'egg', state, mine, fresh}) or a face ({kind:'face', img, mine}).
// faces: for the Hatch, the faces that appear where the eggs were (phase: ready, flare, shake,
// crack, hatch, done). dropKey restarts your egg's landing; onMine makes your egg a button.
// label: in English, shown through t().
export function CampfireScene({ seats = [], faces = null, expression = 'wave', typing = false, phase = null,
  holding = false, weather = null, emote = null, emoteKey = '', dropKey = 0, landed = false, onMine = null,
  label = LABEL, children }) {
  const [used, setUsed] = useState(() => [...picturesFor(expression), ...(phase ? ['bow'] : [])]);
  const [loaded, setLoaded] = useState(() => new Set());
  const [onScreen, setOnScreen] = useState(null);
  useEffect(() => {
    setUsed((now) => [...new Set([...now, ...picturesFor(expression), ...(phase ? ['bow'] : [])])]);
  }, [expression, Boolean(phase)]);
  const wanted = restingFace(expression);
  const shown = loaded.has(wanted) || !onScreen ? wanted : onScreen;
  useEffect(() => {
    if (shown !== onScreen && loaded.has(shown)) setOnScreen(shown);
  }, [shown, loaded]);
  const markLoaded = (key) => setLoaded((now) => (now.has(key) ? now : new Set([...now, key])));
  const talking = isTalking(expression) && shown === 'smile';
  const cls = ['scene', `expr-${talking ? 'talk' : shown}`, talking && typing && 'is-typing',
    phase && `hatch phase-${phase}`, holding && 'is-holding'].filter(Boolean).join(' ');
  const eggs = seats.map((seat, i) => (seat && seat.kind === 'egg' ? [seat, i] : null)).filter(Boolean);
  const people = (faces || seats).map((seat, i) => (seat && seat.kind === 'face' ? [seat, i] : null)).filter(Boolean);
  return html`<div class=${cls}>
    <span class="sr-only">${t(label)}</span>
    ${used.map((key) => html`<img key=${key} class=${`scene__img scene__img--x x-${key}`} src=${BASE + SCENES[key]}
      alt="" decoding="async" onLoad=${() => markLoaded(key)} />`)}
    ${phase && html`<div class="flare"></div>`}
    <div class="fire-embers" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <${Weather} kind=${weather} />
    <div class="scene__shade-top"></div>
    <div class="scene__shade-bottom"></div>
    ${eggs.map(([seat, i], n) => html`<${EggSeat} key=${seat.mine ? `mine-${dropKey}` : `egg-${i}`} seat=${seat} index=${i}
      delay=${(n * 0.15).toFixed(2)} onMine=${onMine} landed=${landed} />`)}
    ${people.map(([seat, i], n) => html`<${FaceSeat} key=${`face-${i}`} seat=${seat} index=${i} delay=${(n * 0.1).toFixed(2)} />`)}
    ${phase && SPARKS.map(([x, y, d], i) => html`<span key=${`spark-${i}`} class="spark" style=${`left:${cq(x)};top:${cq(y)};--d:${d}s`}></span>`)}
    ${emote && html`<${SceneEmote} key=${`${emote}-${emoteKey}`} kind=${emote} />`}
    ${children}
  </div>`;
}
