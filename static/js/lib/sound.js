// Corgift's sound: Lofi's campfire music and the little sounds, with one switch for both. It is
// off until someone turns it on, and the choice is remembered on this device ('corgift:sound').
// Everything is made live with the Web Audio API (the music is lib/music.js, downloaded only
// once sound is on, so a first visit stays light), so there are no audio files. The audio starts only inside a tap or a key press, never by itself; it fades in
// and out, rests while the tab is hidden and keeps playing from page to page. On an iPhone it is
// "ambient" audio: the silent switch mutes it and it mixes with the person's own music.
// play('pick') and the rest do nothing while sound is off, and nothing here touches the page
// without a window, so node tests can import every module that plays a sound.
const KEY = 'corgift:sound';
const INVITED = 'corgift:sound-invited';
export const MUSIC_LEVEL = 0.26;   // well under the effects
export const FX_LEVEL = 1;
const W = typeof window !== 'undefined' ? window : null;
const D = typeof document !== 'undefined' ? document : null;
const QUIET = Object.freeze({ stop() {}, finish() {} });   // what play() hands back when nothing sounds
const GAP = { scratch: 0.05, scramble: 0.075, tap: 0.25 };   // the least time between two of a kind (else 0.04 s)
const DUCK = { hold: 1.4, 'hatch.flare': 4.9, scramble: 0.9, named: 2.4 };   // how long the music steps back

function read(key) {
  try {
    return W.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    W.localStorage.setItem(key, value);
  } catch {
    // private mode: the choice lasts for this visit
  }
}

const saved = read(KEY);
let choice = saved === 'on' || saved === 'off' ? saved : null;   // null: never chosen
let invited = read(INVITED) === '1';
let ctx = null;
let out = null;          // the output chain: { fx, level, duck }
let music = null;
let epoch = 0;           // bumps on every wake and sleep, so a late callback knows it's stale
let duckUntil = 0;
let duckTimer = null;
let calls = 0;
const counts = {};       // play() calls by name, for the read-only debug hook
const heard = {};        // the ones that made a sound
const last = {};
const changes = new Set();
const invites = new Set();
const hidden = () => Boolean(D && D.visibilityState === 'hidden');

// The music engine (lib/music.js), fetched the first time sound is on; a failed fetch tries
// again on the next tap. Someone who keeps sound on gets it while the page loads.
let musicCode = null;
function musicModule() {
  if (!musicCode) {
    musicCode = import('./music.js').catch(() => {
      musicCode = null;
      return null;
    });
  }
  return musicCode;
}
if (W && choice === 'on') musicModule();

// ---------- the effects: small voices, each gone within about a second ----------
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const rnd = (lo, hi) => lo + Math.random() * (hi - lo);
const noises = new WeakMap();
function noise(c) {
  if (!noises.has(c)) {
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    noises.set(c, b);
  }
  return noises.get(c);
}

// Every voice: up to `g` in `a` seconds and gone by `a + d`, panned, some of it sent to the room.
function voice(c, bus, t, { a, d, g = 0.1, pan = 0, wet = 0 }) {
  const v = c.createGain();
  v.gain.value = 0;   // silent before t too: a start between two samples must not click
  v.gain.setValueAtTime(0, t);
  v.gain.linearRampToValueAtTime(g, t + a);
  v.gain.setTargetAtTime(0, t + a, d / 5);
  let end = v;
  if (pan && c.createStereoPanner) {
    end = c.createStereoPanner();
    end.pan.value = pan;
    v.connect(end);
  }
  end.connect(bus.dry);
  if (wet) {
    const s = c.createGain();
    s.gain.value = wet;
    end.connect(s);
    s.connect(bus.wet);
  }
  return v;
}
function tone(c, bus, t, o) {
  const { f, to = 0, glide = 0.04, type = 'sine', a = 0.003, d = 0.2 } = o;
  const osc = c.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(f, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + glide);
  osc.connect(voice(c, bus, t, { ...o, a, d }));
  osc.start(t);
  osc.stop(t + a + d + 0.05);
}
function hiss(c, bus, t, o) {
  const { f, to = 0, q = 1, type = 'bandpass', a = 0.002, d = 0.1 } = o;
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const fl = c.createBiquadFilter();
  fl.type = type;
  fl.Q.value = q;
  fl.frequency.setValueAtTime(f, t);
  if (to) fl.frequency.exponentialRampToValueAtTime(to, t + a + d);
  src.connect(fl);
  fl.connect(voice(c, bus, t, { ...o, a, d }));
  src.start(t, Math.random() * 1.5);
  src.stop(t + a + d + 0.05);
}
// A bell: a clear note with a faint shimmer above it that fades first.
function bell(c, bus, t, midi, g, { d = 0.7, pan = 0, wet = 0.4 } = {}) {
  tone(c, bus, t, { f: hz(midi), a: 0.002, d, g, pan, wet });
  tone(c, bus, t, { f: hz(midi) * 2.76, a: 0.001, d: d * 0.25, g: g * 0.18, pan, wet });
}
// Sparkles: tiny high pings scattered over `spread` seconds.
function sparkle(c, bus, t, count, spread, g) {
  for (let k = 0; k < count; k += 1) {
    tone(c, bus, t + Math.random() * spread, { f: rnd(2400, 5000), a: 0.001, d: rnd(0.08, 0.18),
      g: g * rnd(0.5, 1), pan: rnd(-0.6, 0.6), wet: 0.6 });
  }
}

// Hold to start the draw: a warm chord swells up with the fire's crackle while the button is held.
// stop(): let go early, it fades at once. finish(): the fire catches, then it fades.
function swell(c, bus, t) {
  const RISE = 1.2;
  const g = c.createGain();
  g.gain.value = 0.0001;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.2, t + RISE);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 0.8;
  lp.frequency.setValueAtTime(240, t);
  lp.frequency.exponentialRampToValueAtTime(2400, t + RISE);
  lp.connect(g);
  g.connect(bus.dry);
  const send = c.createGain();
  send.gain.value = 0.35;
  g.connect(send);
  send.connect(bus.wet);
  const oscs = [48, 55, 60, 64].map((m, i) => {
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = hz(m);
    o.detune.setValueAtTime(i * 3 - 70, t);
    o.detune.linearRampToValueAtTime(i * 3 - 4, t + RISE);
    const level = c.createGain();
    level.gain.value = 0.22;
    o.connect(level);
    level.connect(lp);
    o.start(t);
    o.stop(t + 6);   // never longer than this, whatever happens
    return o;
  });
  const crackle = c.createGain();
  crackle.connect(bus.dry);
  for (let k = 0; k < 24; k += 1) {
    const x = k / 24;   // more and more often as the fire grows
    hiss(c, { dry: crackle, wet: bus.wet }, t + RISE * Math.sqrt(x) + rnd(0, 0.03), { type: 'highpass', f: rnd(1800, 4300),
      q: 0.7, a: 0.0006, d: rnd(0.012, 0.03), g: (0.03 + 0.07 * x) * rnd(0.5, 1), pan: rnd(-0.4, 0.4) });
  }
  let over = false;
  const end = (fade) => {
    over = true;
    const now = c.currentTime;
    const level = 0.0001 * 2000 ** Math.min(1, Math.max(0, (now - t) / RISE));   // where the swell is now
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(level, now);
    g.gain.linearRampToValueAtTime(0, now + fade);
    crackle.gain.setValueAtTime(1, now);
    crackle.gain.linearRampToValueAtTime(0, now + Math.min(fade, 0.1));
    oscs.forEach((o) => o.stop(now + fade + 0.05));
  };
  return {
    stop() {
      if (!over) end(0.12);
    },
    finish() {
      if (over) return;
      hiss(c, bus, c.currentTime, { type: 'lowpass', f: 400, to: 1800, q: 0.6, a: 0.06, d: 0.45, g: 0.1, wet: 0.4 });
      end(0.55);
    },
  };
}

// Each effect: (context, bus, start time, options). Exported so a preview can render them offline.
export const EFFECTS = {
  // Your egg lands on its seat: a soft plop, then a tiny sparkle.
  egg(c, b, t) {
    tone(c, b, t, { f: 300, to: 125, glide: 0.08, d: 0.16, g: 0.26 });
    tone(c, b, t, { f: 190, to: 95, glide: 0.06, type: 'triangle', d: 0.1, g: 0.08 });
    [88, 91, 96].forEach((m, i) => tone(c, b, t + 0.07 + i * 0.05, { f: hz(m), a: 0.002, d: 0.22, g: 0.035, pan: i * 0.25 - 0.25, wet: 0.5 }));
  },
  // A friend just finished: one gentle ding.
  ding(c, b, t) {
    bell(c, b, t, 81, 0.13, { d: 0.9, wet: 0.35 });
    tone(c, b, t, { f: hz(69), a: 0.008, d: 0.5, g: 0.04 });
  },
  hold: swell,
  // The Hatch: the fire flares (a whoosh), the eggs shake (a soft rattle) and crack (a few crisp
  // cracks), everyone hatches (a bright chime with sparkles) and sits down (a warm chord).
  'hatch.flare'(c, b, t) {
    hiss(c, b, t, { f: 320, to: 2600, q: 0.9, a: 0.28, d: 0.42, g: 0.16, wet: 0.35 });
    tone(c, b, t, { f: 72, to: 110, glide: 0.5, a: 0.2, d: 0.45, g: 0.1 });
  },
  'hatch.shake'(c, b, t) {
    for (let k = 0; k < 9; k += 1) {
      const at = t + k * 0.1 + rnd(0, 0.02);
      const o = { a: 0.001, g: 0.09 + k * 0.012, pan: k % 2 ? 0.35 : -0.35 };
      hiss(c, b, at, { ...o, f: rnd(1300, 2200), q: 5, d: 0.025 });
      tone(c, b, at, { ...o, f: rnd(380, 500), d: 0.045, g: o.g * 0.5 });
    }
  },
  'hatch.crack'(c, b, t) {
    [[0, -0.4], [0.12, 0.35], [0.2, -0.1], [0.34, 0.25]].forEach(([at, pan]) => {
      hiss(c, b, t + at, { type: 'highpass', f: 2400, q: 0.8, a: 0.0005, d: 0.018, g: 0.08, pan, wet: 0.2 });
      hiss(c, b, t + at + 0.007, { f: 3500, q: 2, a: 0.0005, d: 0.01, g: 0.05, pan });
      tone(c, b, t + at, { f: rnd(2200, 3400), a: 0.0005, d: 0.03, g: 0.03, pan });
    });
  },
  'hatch.hatch'(c, b, t) {
    [72, 76, 79, 84, 88].forEach((m, i) => bell(c, b, t + i * 0.075, m, 0.1 - i * 0.008, { d: 0.65, pan: i * 0.2 - 0.4, wet: 0.5 }));
    sparkle(c, b, t + 0.1, 7, 0.75, 0.025);
  },
  'hatch.done'(c, b, t) {
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1500;
    lp.connect(b.dry);
    const warm = { dry: lp, wet: b.wet };
    [48, 55, 59, 62, 64].forEach((m, i) => [-6, 6].forEach((cents) => tone(c, warm, t + i * 0.022,
      { f: hz(m) * 2 ** (cents / 1200), type: 'triangle', a: 0.05, d: 1, g: 0.04, wet: 0.4 })));
  },
  // Gift tickets: the one you pick lifts (a whoosh), its stub tears off (a paper rip), and
  // "Scratch my ticket" arrives (a small tick).
  lift(c, b, t) {
    hiss(c, b, t, { f: 500, to: 2400, q: 1.1, a: 0.12, d: 0.22, g: 0.18, wet: 0.2 });
    tone(c, b, t, { f: 330, to: 660, glide: 0.3, a: 0.08, d: 0.24, g: 0.045 });
  },
  tear(c, b, t) {
    for (let k = 0; k < 26; k += 1) {
      const x = k / 26;
      hiss(c, b, t + x * 0.26 + rnd(0, 0.006), { f: rnd(1800, 4400), q: 1.4, a: 0.0008, d: rnd(0.006, 0.014),
        g: 0.4 * Math.sin(Math.PI * Math.min(1, x * 1.4 + 0.1)) * rnd(0.5, 1), pan: x * 0.5 - 0.1 });
    }
    hiss(c, b, t, { type: 'lowpass', f: 1600, q: 0.5, a: 0.02, d: 0.22, g: 0.1, pan: 0.15 });
  },
  tick(c, b, t) {
    tone(c, b, t, { f: 1760, a: 0.001, d: 0.05, g: 0.06 });
    tone(c, b, t, { f: 2637, a: 0.001, d: 0.03, g: 0.022 });
  },
  // Scratching the foil (d: how far the finger just moved, in px), then "ta-da".
  scratch(c, b, t, { d = 8 } = {}) {
    hiss(c, b, t, { f: rnd(2200, 5000), q: rnd(0.8, 1.8), a: 0.012, d: 0.07,
      g: 0.09 + 0.1 * Math.min(1, d / 14), pan: rnd(-0.15, 0.15) });
  },
  tada(c, b, t) {
    tone(c, b, t, { f: hz(79), type: 'triangle', a: 0.003, d: 0.1, g: 0.075 });
    [84, 88, 91].forEach((m, i) => bell(c, b, t + 0.14 + i * 0.012, m, 0.08, { d: 0.75, pan: (i - 1) * 0.3, wet: 0.4 }));
    sparkle(c, b, t + 0.2, 4, 0.4, 0.02);
  },
  // Quiz picture tiles: a pop that climbs with each pick (n: how many are picked now), a lower
  // pop to unpick, a gentle "no" when the set is full. The warmth bar: a soft mallet note that
  // rises with the level.
  pick(c, b, t, { n = 1 } = {}) {
    const f = hz([72, 76, 79, 81, 84, 86][Math.min(Math.max(n, 1), 6) - 1]);
    tone(c, b, t, { f: f * 0.7, to: f, glide: 0.035, a: 0.002, d: 0.12, g: 0.14 });
    tone(c, b, t + 0.01, { f: f * 2, a: 0.001, d: 0.05, g: 0.025 });
  },
  unpick(c, b, t) {
    tone(c, b, t, { f: hz(74), to: hz(64), glide: 0.06, a: 0.002, d: 0.1, g: 0.11 });
  },
  nope(c, b, t) {
    tone(c, b, t, { f: hz(64), type: 'triangle', a: 0.004, d: 0.08, g: 0.12 });
    tone(c, b, t + 0.12, { f: hz(61), type: 'triangle', a: 0.004, d: 0.11, g: 0.11 });
  },
  level(c, b, t, { level = 5 } = {}) {
    const f = hz([60, 62, 64, 67, 69, 72, 74, 76, 79, 81][Math.min(10, Math.max(1, level)) - 1]);
    tone(c, b, t, { f, a: 0.002, d: 0.3, g: 0.12 });
    tone(c, b, t, { f: f * 4, a: 0.001, d: 0.05, g: 0.02 });
  },
  // The gift deck: save (a heart boop on its way to Saved), pass (a soft swish to the left), a
  // new round asked for (a sparkle sweep), its cards arriving (three quick deal ticks).
  save(c, b, t) {
    tone(c, b, t, { f: hz(67), to: hz(74), glide: 0.05, a: 0.003, d: 0.15, g: 0.16, pan: 0.2 });
    tone(c, b, t + 0.07, { f: hz(79), a: 0.002, d: 0.22, g: 0.045, pan: 0.35, wet: 0.45 });
  },
  pass(c, b, t) {
    hiss(c, b, t, { f: 1900, to: 500, q: 0.8, a: 0.05, d: 0.2, g: 0.24, pan: -0.45 });
  },
  sweep(c, b, t) {
    [84, 86, 88, 91, 93, 96, 98].forEach((m, i) => tone(c, b, t + i * 0.045,
      { f: hz(m), a: 0.002, d: 0.22, g: 0.06 - i * 0.004, pan: i * 0.16 - 0.5, wet: 0.55 }));
    hiss(c, b, t, { type: 'highpass', f: 3000, to: 7000, q: 0.6, a: 0.18, d: 0.2, g: 0.035, wet: 0.3 });
  },
  deal(c, b, t) {
    [0.12, 0.22, 0.32].forEach((at, i) => {
      hiss(c, b, t + at, { f: 2700, q: 1.6, a: 0.001, d: 0.025, g: 0.17, pan: (i - 1) * 0.25 });
      tone(c, b, t + at, { f: 190, to: 120, glide: 0.03, a: 0.002, d: 0.05, g: 0.11, pan: (i - 1) * 0.25 });
    });
  },
  // The name reveal: faint blips while the letters scramble, a chime when the name lands.
  scramble(c, b, t) {
    tone(c, b, t, { f: hz([84, 86, 88, 91, 93][Math.floor(Math.random() * 5)]), type: 'triangle', a: 0.001, d: 0.04,
      g: 0.04, pan: rnd(-0.3, 0.3) });
  },
  named(c, b, t) {
    [79, 84, 88, 91].forEach((m, i) => bell(c, b, t + i * 0.07, m, 0.085, { d: 0.85, pan: i * 0.2 - 0.3, wet: 0.5 }));
    sparkle(c, b, t + 0.2, 5, 0.5, 0.025);
  },
  // A main ember button: a very quiet tick. Sound just turned on: two soft notes.
  tap(c, b, t) {
    tone(c, b, t, { f: 1250, to: 900, glide: 0.02, a: 0.001, d: 0.035, g: 0.035 });
  },
  on(c, b, t) {
    bell(c, b, t, 76, 0.07, { d: 0.35, wet: 0.3 });
    bell(c, b, t + 0.09, 81, 0.06, { d: 0.45, wet: 0.35 });
  },
};

// ---------- the output: effects and music meet in a soft safety limiter ----------
// A gain that fades along a smooth curve and always knows where it is (not every browser reports
// a fading gain's current value).
function fader(c, start) {
  const g = c.createGain();
  g.gain.value = start;
  let from = start;
  let to = start;
  let t0 = 0;
  let span = 0;
  const shape = (x, up) => (up ? x * x : 1 - (1 - x) * (1 - x));
  const at = (t) => (span ? from + (to - from) * shape(Math.min(1, Math.max(0, (t - t0) / span)), to > from) : to);
  g.fade = (target, seconds) => {
    const now = c.currentTime;
    const v = at(now);
    from = v;
    to = target;
    t0 = now + 0.01;
    span = seconds;
    const curve = new Float32Array(32);
    for (let i = 0; i < curve.length; i += 1) curve[i] = v + (target - v) * shape(i / 31, target > v);
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(v, now);
    g.gain.setValueCurveAtTime(curve, t0, seconds);
  };
  return g;
}

// Linear up to 0.7, then rounded off, so even stacked sounds can never clip.
function safetyCurve() {
  const c = new Float32Array(2048);
  for (let i = 0; i < c.length; i += 1) {
    const x = (i / (c.length - 1)) * 2 - 1;
    const m = Math.abs(x);
    c[i] = Math.sign(x) * (m <= 0.7 ? m : 0.7 + 0.3 * Math.tanh((m - 0.7) / 0.3));
  }
  return c;
}

// The effects' small room: about a second of decaying noise, darker as it fades.
function shortRoom(c) {
  const len = Math.floor(c.sampleRate * 1.1);
  const b = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const d = b.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i += 1) {
      const t = i / c.sampleRate;
      lp += (0.12 + 0.5 * Math.exp(-t / 0.3)) * ((Math.random() * 2 - 1) - lp);
      d[i] = lp * Math.exp(-t / 0.2);
    }
  }
  return b;
}

// fx: where effects play ({ dry, wet }). level: the music's fade. duck: the music steps back.
export function outputChain(c) {
  const safe = c.createWaveShaper();
  safe.curve = safetyCurve();
  safe.connect(c.destination);
  const fx = c.createGain();
  fx.gain.value = FX_LEVEL;
  fx.connect(safe);
  const room = c.createConvolver();
  room.buffer = shortRoom(c);
  const wet = c.createGain();
  wet.gain.value = 0.5;
  room.connect(wet);
  wet.connect(fx);
  const level = fader(c, 0);
  level.connect(safe);
  const duck = fader(c, 1);
  duck.connect(level);
  return { fx: { dry: fx, wet: room }, level, duck };
}

// ---------- starting, resting and the switch ----------
function ensure() {
  if (ctx) return true;
  const AC = W && (W.AudioContext || W.webkitAudioContext);
  if (!AC) return false;
  try {
    if (W.navigator && W.navigator.audioSession) W.navigator.audioSession.type = 'ambient';
  } catch {
    // only Safari has it
  }
  try {
    ctx = new AC();
    out = outputChain(ctx);
  } catch {
    ctx = null;
    return false;
  }
  return true;
}

// A silent blip inside the tap: older iPhones only open the audio this way.
function unlock() {
  try {
    const s = ctx.createBufferSource();
    s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    s.connect(ctx.destination);
    s.start(0);
  } catch {
    // nothing to open
  }
}

// Starts or brings back the sound: inside a tap or key press, or when the tab shows again.
// Resolves true once the music is fading in.
function wake() {
  if (!ensure()) return Promise.resolve(false);
  const my = (epoch += 1);
  const live = () => my === epoch && choice === 'on' && !hidden() && ctx.state === 'running';
  const fadeIn = () => {
    if (music && !music.playing) music.start();
    out.level.fade(MUSIC_LEVEL, 2);
    return true;
  };
  const go = () => {
    if (!live()) return false;
    if (music) return fadeIn();
    return musicModule().then((code) => {
      if (!live()) return false;
      if (!music && code) {
        try {
          music = code.createMusic(ctx, out.duck);
        } catch {
          music = null;
        }
      }
      return fadeIn();
    });
  };
  unlock();
  if (ctx.state === 'running') return Promise.resolve(go());
  try {
    return Promise.resolve(ctx.resume()).then(go, () => false);
  } catch {
    return Promise.resolve(false);
  }
}

// Fades the music out (0.6 s), then rests the audio, so a hidden tab or a muted app costs nothing.
function sleep() {
  if (!ctx) return;
  const my = (epoch += 1);
  out.level.fade(0, 0.6);
  setTimeout(() => {
    if (my !== epoch) return;
    if (music) music.stop();
    try {
      ctx.suspend();
    } catch {
      // already resting
    }
  }, 700);
}

// Steps the music back for a big moment (the Hatch, the name reveal), then brings it back slowly.
function duck(seconds) {
  if (!out) return;
  const now = Date.now();
  if (now + seconds * 1000 <= duckUntil) return;
  if (duckUntil < now) out.duck.fade(0.3, 0.25);
  duckUntil = now + seconds * 1000;
  clearTimeout(duckTimer);
  duckTimer = setTimeout(() => {
    duckUntil = 0;
    out.duck.fade(1, 1.2);
  }, seconds * 1000);
}

export const isSoundOn = () => choice === 'on';
export const soundChosen = () => choice !== null;

export function onSoundChange(fn) {
  changes.add(fn);
  return () => changes.delete(fn);
}
export function onSoundInvite(fn) {
  invites.add(fn);
  return () => invites.delete(fn);
}

// The switch. Call it from the tap itself: browsers only let audio start inside one.
export function setSound(on) {
  choice = on ? 'on' : 'off';
  write(KEY, choice);
  changes.forEach((fn) => fn(on));
  if (on) wake().then((ok) => ok && play('on'));
  else sleep();
}
export const toggleSound = () => setSound(choice !== 'on');

// One effect by name (see EFFECTS). Hands back { stop(), finish() } (only the hold swell uses
// them). Does nothing while sound is off, before the audio has started, or while the tab is hidden.
export function play(name, opts = {}) {
  calls += 1;
  counts[name] = (counts[name] || 0) + 1;
  const fx = EFFECTS[name];
  if (!fx || choice !== 'on' || !ctx || !out || ctx.state !== 'running' || hidden()) return QUIET;
  const now = ctx.currentTime;
  if (name in last && now - last[name] < (GAP[name] || 0.04)) return QUIET;
  last[name] = now;
  heard[name] = (heard[name] || 0) + 1;
  if (DUCK[name]) duck(DUCK[name]);
  try {
    return fx(ctx, out.fx, now + 0.005, opts) || QUIET;
  } catch {
    return QUIET;
  }
}

// The first time Lofi's welcome shows and sound was never set, the switch hops once.
export function inviteSound() {
  if (choice !== null || invited) return;
  invited = true;
  write(INVITED, '1');
  invites.forEach((fn) => fn());
}

// One listener for the whole visit: if sound was left on, the first tap or key press starts it.
// A finger's pointerdown doesn't open audio in every browser, so its pointerup and touchend count too.
function onGesture(e) {
  if (choice !== 'on' || hidden()) return;
  if (ctx && ctx.state === 'running' && music && music.playing) return;
  const el = e && e.target;
  if (el && el.closest && el.closest('.sound-btn')) return;   // the switch handles its own tap
  wake();
}
// The main ember buttons get a very quiet tick, unless the tap already made a sound of its own.
function onClick(e) {
  if (choice !== 'on' || !ctx) return;
  const el = e.target && e.target.closest ? e.target.closest('.btn--ember, .btn-primary') : null;
  if (!el || el.disabled || el.classList.contains('hold')) return;
  const before = calls;
  setTimeout(() => {
    if (calls === before) play('tap');
  }, 0);
}
function onVisibility() {
  if (!ctx || choice !== 'on') return;
  if (hidden()) sleep();
  else wake();
}

if (W && typeof W.addEventListener === 'function') {
  for (const type of ['pointerdown', 'pointerup', 'keydown', 'touchend']) {
    W.addEventListener(type, onGesture, { capture: true, passive: true });
  }
  W.addEventListener('click', onClick, true);
  if (D && typeof D.addEventListener === 'function') D.addEventListener('visibilitychange', onVisibility);
}

// Read-only, for checking in a browser: corgiftSound.state ('none' until the first start),
// .music (the loop is playing), .calls and .heard (play() calls by name, and the ones that sounded).
if (W) {
  try {
    Object.defineProperty(W, 'corgiftSound', {
      configurable: true,
      value: Object.freeze({
        get state() {
          return ctx ? ctx.state : 'none';
        },
        get music() {
          return Boolean(music && music.playing);
        },
        get calls() {
          return { ...counts };
        },
        get heard() {
          return { ...heard };
        },
      }),
    });
  } catch {
    // fine without it
  }
}
