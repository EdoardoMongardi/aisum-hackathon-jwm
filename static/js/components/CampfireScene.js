// The campfire night: the scene picture with Lofi by the fire (his expression can change),
// the 16 grass seats with eggs or figures, and a few sparkles while Lofi talks.
// Display only: which seat shows what comes from lib/campfire.js. Each picture loads the
// first time it's needed, so a screen that never changes Lofi's face downloads one.
import { html, useEffect, useState } from '../ui.js';

const BASE = '/static/img/campfire/';
const SCENES = { wave: 'scene-wave.jpg', bow: 'scene-bow.jpg', joy: 'scene-joy.jpg',
  smile: 'scene-smile.jpg', open: 'scene-talk.jpg' };
const EGGS = { intact: 'egg-intact.png', hairline: 'egg-hairline.png', partial: 'egg-partial.png',
  ready: 'egg-ready.png' };
// Centers of the 16 grass rings in the 390 x 414 scene, clockwise from the back-left ring.
const RINGS = [
  [124.0, 162.1], [181.5, 155.8], [242.9, 158.5], [300.0, 174.3],
  [338.3, 197.4], [351.8, 230.4], [354.5, 267.7], [323.4, 302.7],
  [263.7, 322.2], [196.0, 334.4], [128.3, 326.5], [68.6, 306.7],
  [37.5, 273.0], [31.2, 239.0], [41.5, 205.3], [73.8, 176.6],
];
const LABEL = 'A campfire at night: Lofi the corgi by the fire, with grass seats in a circle';

const isTalking = (expression) => expression === 'talk' || expression === 'talk2';

// Talking flips between the smile and the open-mouth picture, then rests on the smile.
function layersFor(expression) {
  if (isTalking(expression)) return ['smile', 'open'];
  return [SCENES[expression] ? expression : 'wave'];
}

function star(cx, cy, r) {
  const k = r * 0.2;
  return `M${cx} ${cy - r} C${cx + k} ${cy - k} ${cx + k} ${cy - k} ${cx + r} ${cy} C${cx + k} ${cy + k} ${cx + k} ${cy + k} ${cx} ${cy + r} ` +
    `C${cx - k} ${cy + k} ${cx - k} ${cy + k} ${cx - r} ${cy} C${cx - k} ${cy - k} ${cx - k} ${cy - k} ${cx} ${cy - r} Z`;
}

function Sparkles() {
  return html`<svg class="campfire__sparkles" viewBox="0 0 390 414" aria-hidden="true">
    <path d=${star(206, 180, 5)} fill="#FFE7A3" />
    <path d=${star(308, 190, 6)} fill="#FFE7A3" />
    <path d=${star(198, 262, 4.5)} fill="#FFFFFF" />
  </svg>`;
}

function Seat({ seat, index, pop }) {
  const [x, y] = RINGS[index];
  const scale = 0.7 + 0.3 * Math.min(1, Math.max(0, (y - 155) / 180));
  const style = `left:${((x - 28) / 3.9).toFixed(2)}%;top:${((y - 52) / 4.14).toFixed(2)}%;` +
    `z-index:${Math.round(10 + y)};--s:${scale.toFixed(2)};--d:${(index * 0.12).toFixed(2)}s`;
  if (seat.kind === 'face') {
    return html`<div class=${`seat seat--face${pop ? ' seat--pop' : ''}`} style=${style}>
      <span class="seat__shadow"></span>
      <span class=${`seat__badge${seat.mine ? ' is-mine' : ''}`}>
        <img src=${seat.img} alt="" decoding="async" />
      </span>
      ${seat.mine && html`<span class="seat__you">You</span>`}
    </div>`;
  }
  const glow = seat.state === 'ready' || seat.fresh;
  return html`<div class=${`seat seat--${seat.state}${seat.fresh ? ' seat--fresh' : ''}`} style=${style}>
    ${glow && html`<span class="seat__glow"></span>`}
    <img class="seat__egg" src=${BASE + EGGS[seat.state]} alt="" decoding="async" />
    ${glow && html`<svg class="seat__sparkle" viewBox="0 0 56 64" aria-hidden="true">
      <path d=${star(8, 28, 5)} fill="#FFE7A3" />
      <path d=${star(48, 22, 4)} fill="#FFFFFF" />
    </svg>`}
    ${seat.mine && html`<span class="seat__you">You</span>`}
  </div>`;
}

export function CampfireScene({ seats = [], expression = 'wave', talking = true, pop = false, label = LABEL }) {
  const [used, setUsed] = useState(() => layersFor(expression));
  const [loaded, setLoaded] = useState(() => new Set());
  const [onScreen, setOnScreen] = useState(null);
  useEffect(() => {
    setUsed((now) => [...new Set([...now, ...layersFor(expression)])]);
  }, [expression]);
  const speaking = isTalking(expression);
  const shown = speaking ? 'smile' : (SCENES[expression] ? expression : 'wave');
  // A new face shows once its picture has loaded; until then the last one stays up.
  const visible = loaded.has(shown) || !onScreen ? shown : onScreen;
  useEffect(() => {
    if (visible !== onScreen) setOnScreen(visible);
  }, [visible]);
  const markLoaded = (key) => setLoaded((now) => (now.has(key) ? now : new Set([...now, key])));
  const flap = speaking ? (expression === 'talk2' ? ' is-talking-b' : ' is-talking-a') : '';
  return html`<div class="campfire" role="img" aria-label=${label}>
    ${used.map((key) => html`<img key=${key} src=${BASE + SCENES[key]} alt="" decoding="async"
      onLoad=${() => markLoaded(key)}
      class=${`campfire__bg${key === visible ? ' is-on' : ''}${key === 'open' ? flap : ''}`} />`)}
    ${talking && html`<${Sparkles} />`}
    ${seats.map((seat, i) => seat && html`<${Seat} key=${i} seat=${seat} index=${i} pop=${pop} />`)}
  </div>`;
}
