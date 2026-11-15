// "Lofi by the fire": Corgift's own lo-fi loop, made live with the Web Audio API, so there is no
// file to download and nothing to license. 72 beats a minute, swung: warm electric-piano chords
// (Fmaj9, Em7, Dm9, Cmaj9, then the same walk down with a turnaround), a soft round bass on the
// roots, brushed drums, vinyl and campfire crackle, a few kalimba notes every four bars (one
// little tune, varied each time it comes back) and a little room reverb.
// createMusic(ctx, out) builds it on any AudioContext. start() and stop() run a look-ahead
// scheduler (every 25 ms, about 120 ms ahead); render(seconds) schedules a stretch at once, for an
// OfflineAudioContext. No Preact and no window here.

export const BPM = 72;
const STEP = 60 / BPM / 4;     // one 16th note, in seconds
const SWING = 0.2 * STEP;      // the off 16ths land a little late (about 60/40)
const BAR = 16;                // 16ths in a bar
const CYCLE = BAR * 8;         // the eight-bar progression
const LOOKAHEAD = 0.12;
const TICK_MS = 25;

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// Eight bars, one chord each: [bass note, piano voicing], in MIDI note numbers.
const CHORDS = [
  [41, [57, 60, 64, 67]],   // Fmaj9
  [40, [59, 62, 64, 67]],   // Em7
  [38, [57, 60, 64, 65]],   // Dm9
  [36, [55, 59, 62, 64]],   // Cmaj9
  [41, [53, 57, 60, 64]],   // Fmaj7
  [40, [52, 55, 59, 62]],   // Em7
  [38, [53, 57, 60, 62]],   // Dm7
  [43, [53, 57, 62, 64]],   // G13sus4, back home to F
];
// The piano in a bar: [step, length in steps, how hard]. Soft hits leave the lowest note out.
const COMP = [
  [[0, 9, 0.9], [10, 6, 0.55]],
  [[0, 15, 0.85]],
  [[0, 6, 0.85], [7, 3, 0.42], [10, 6, 0.58]],
  [[0, 13, 0.8], [14, 2, 0.4]],
];
// The bass in a bar: [step, length in steps, interval above the root, how hard].
const BASS = [
  [[0, 6, 0, 0.9], [7, 2, 0, 0.5], [10, 4, 0, 0.75], [14, 2, 7, 0.45]],
  [[0, 9, 0, 0.9], [10, 3, 12, 0.45], [13, 3, 7, 0.55]],
];
// Drums, one character per 16th: a digit is how hard (1 to 9), a dot is a rest.
const KICK = ['9......5..8.....', '9..4......8...4.', '9......5..8..6..'];
const SNARE = ['....8.......8...', '....8....2..8..2', '....8.......8.43'];
const HATS = ['5.324.325.324.32', '5.324.325.324.3.'];
// The kalimba's keys, C major pentatonic from C5 to A6: every one sits well on every chord.
const KEYS = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93];
// Little tunes: [step from the start, scale steps from the first note, how hard].
const TUNES = [
  [[0, 0, 0.8], [3, 1, 0.6], [6, 2, 0.7], [10, 1, 0.55], [16, 0, 0.5]],
  [[0, 2, 0.75], [2, 1, 0.55], [4, 0, 0.7], [8, -1, 0.6], [12, 0, 0.55]],
  [[0, 0, 0.7], [4, 2, 0.75], [6, 1, 0.5], [8, 2, 0.55], [14, 4, 0.65]],
];
const PLAN = [0, 0, 1, 0, 2, 0, 1, 2];   // which tune each four-bar block plays: A A B A C A B C

// A small seeded random source, so the same seed always plays the same variations.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The tune for one four-bar block: its base tune, sometimes turned upside down, moved up or
// down a key, pushed off the beat or with a note left out. Answers end on C, E or G.
function tuneFor(block, seed) {
  const r = seeded(seed * 7919 + block * 104729);
  let notes = TUNES[PLAN[block % PLAN.length]].map((n) => n.slice());
  const answer = block % 2 === 1;
  let first = answer ? 4 : 2;
  if (r() < 0.3) notes = notes.map(([s, d, v]) => [s, -d, v]);
  if (r() < 0.4) first += r() < 0.5 ? 1 : -1;
  if (r() < 0.3) notes = notes.map(([s, d, v], i) => [i && r() < 0.4 ? s + 1 : s, d, v]);
  if (r() < 0.25) notes.splice(1 + Math.floor(r() * (notes.length - 2)), 1);
  const out = notes.map(([s, d, v]) => [s, Math.min(KEYS.length - 1, Math.max(0, first + d)), v]);
  if (answer) {
    const last = out[out.length - 1];
    while (last[1] > 0 && ![0, 4, 7].includes(KEYS[last[1]] % 12)) last[1] -= 1;
  }
  return out.map(([s, k, v]) => [s, KEYS[k], v]);
}

// Gentle tape saturation: unchanged when quiet, rounder near the top.
function tapeCurve(drive) {
  const c = new Float32Array(1024);
  for (let i = 0; i < c.length; i += 1) c[i] = Math.tanh(drive * ((i / 1023) * 2 - 1)) / drive;
  return c;
}

// The tail end of a looped buffer fades into its start, so the loop has no seam.
function seamless(d, fade) {
  const n = d.length - fade;
  for (let i = 0; i < fade; i += 1) d[i] = d[i] * (i / fade) + d[n + i] * (1 - i / fade);
  return n;
}

function whiteNoise(ctx, seconds, r) {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = r() * 2 - 1;
  return b;
}

// A small warm room: decaying noise that darkens as it fades, after a few early reflections.
function roomBuffer(ctx, seconds, decay, r) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const pre = Math.floor(sr * 0.012);
  const b = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch += 1) {
    const d = b.getChannelData(ch);
    let lp = 0;
    for (let i = pre; i < len; i += 1) {
      const t = (i - pre) / sr;
      lp += (0.08 + 0.6 * Math.exp(-t / 0.5)) * ((r() * 2 - 1) - lp);
      d[i] = lp * Math.exp(-t / decay);
    }
    for (const [ms, a] of [[7, 0.5], [13, 0.35], [19, 0.3], [31, 0.2]]) {
      d[pre + Math.floor((sr * (ms + ch * 2)) / 1000)] += ch ? -a : a;
    }
  }
  return b;
}

// Vinyl: a soft hiss with little clicks, mostly close together, sometimes a gap.
function vinylBuffer(ctx, r) {
  const sr = ctx.sampleRate;
  const b = ctx.createBuffer(1, Math.floor(sr * 5.3), sr);
  const d = b.getChannelData(0);
  let lp = 0;
  for (let i = 0; i < d.length; i += 1) {
    lp += 0.25 * ((r() * 2 - 1) - lp);
    d[i] = lp * 0.035;
  }
  for (let i = Math.floor(sr * 0.05); i < d.length - 8;) {
    const a = 0.08 + r() ** 3 * 0.55;
    for (let k = 0; k < 6; k += 1) d[i + k] += a * (k % 2 ? -0.6 : 1) * Math.exp(-k / 1.5);
    i += Math.floor(sr * (0.02 + r() * r() * 0.5));
  }
  return [b, seamless(d, Math.floor(sr * 0.05)) / sr];
}

// The campfire: a low breathing rumble, and snaps that come in little clusters.
function fireBuffer(ctx, r) {
  const sr = ctx.sampleRate;
  const b = ctx.createBuffer(1, Math.floor(sr * 7.3), sr);
  const d = b.getChannelData(0);
  let lo = 0;
  for (let i = 0; i < d.length; i += 1) {
    const t = i / sr;
    lo += 0.02 * ((r() * 2 - 1) - lo);
    d[i] = lo * (0.6 + 0.25 * Math.sin(2 * Math.PI * 0.23 * t) + 0.15 * Math.sin(2 * Math.PI * 0.61 * t + 1)) * 0.7;
  }
  for (let t = 0.1; t < 7.0; t += 0.08 + r() * 0.5) {
    let u = t;
    for (let k = 0, n = 1 + Math.floor(r() * 4); k < n; k += 1) {
      const at = Math.floor(u * sr);
      const len = Math.floor(sr * (0.002 + r() * 0.008));
      const a = (k ? 0.12 : 0.3) * (0.4 + r());
      let prev = 0;
      for (let j = 0; j < len && at + j < d.length; j += 1) {
        const x = r() * 2 - 1;
        d[at + j] += (x - prev) * 0.5 * a * Math.exp(-j / (len / 3));
        prev = x;
      }
      u += 0.015 + r() * 0.09;
    }
  }
  return [b, seamless(d, Math.floor(sr * 0.08)) / sr];
}

export function createMusic(ctx, out, seed = 7) {
  const r = seeded(seed);
  const gain = (v, to) => {
    const g = ctx.createGain();
    g.gain.value = v;
    if (to) g.connect(to);
    return g;
  };
  const filter = (type, f, q, to) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    if (to) b.connect(to);
    return b;
  };
  const panner = (p, to) => {
    if (!ctx.createStereoPanner) return gain(1, to);
    const s = ctx.createStereoPanner();
    s.pan.value = p;
    s.connect(to);
    return s;
  };
  const lfo = (rate, depth, param) => {
    const o = ctx.createOscillator();
    o.frequency.value = rate;
    o.connect(gain(depth, param));
    o.start();
  };

  // The lo-fi master: no rumble, a soft top, a touch of tape.
  const tape = ctx.createWaveShaper();
  tape.curve = tapeCurve(1.4);
  tape.connect(out);
  const mix = filter('highpass', 32, 0.5, filter('lowpass', 7200, 0.4, tape));
  const room = ctx.createConvolver();
  room.buffer = roomBuffer(ctx, 2.1, 0.3, r);
  room.connect(gain(0.5, mix));
  const send = (amount, from) => from.connect(gain(amount, room));

  // Electric piano: through two slightly different tape wobbles, one on each side.
  const keys = gain(0.55);
  for (const [side, base, rate] of [[-0.55, 0.017, 0.57], [0.55, 0.021, 0.61]]) {
    const wow = ctx.createDelay(0.05);
    wow.delayTime.value = base;
    lfo(rate, 0.0008, wow.delayTime);
    lfo(0.13, 0.0009, wow.delayTime);
    keys.connect(wow);
    wow.connect(panner(side, mix));
  }
  send(0.3, keys);
  const wave = ctx.createPeriodicWave(new Float32Array(8), new Float32Array([0, 1, 0.42, 0.16, 0.08, 0.035, 0.018, 0.01]));
  const bass = filter('lowpass', 420, 0.7, mix);
  const drums = filter('lowpass', 4800, 0.5, mix);
  const hats = filter('highpass', 6500, 0.6, panner(0.2, mix));
  const snareRoom = gain(0.12, room);
  // The kalimba, with a soft echo a dotted eighth later on the other side.
  const kal = gain(1, panner(0.22, mix));
  send(0.45, kal);
  const echo = ctx.createDelay(1);
  echo.delayTime.value = STEP * 3;
  const echoTone = filter('lowpass', 2600, 0.5, gain(0.3, echo));
  kal.connect(echo);
  echo.connect(echoTone);
  echoTone.connect(gain(0.5, panner(-0.35, mix)));
  const noise = whiteNoise(ctx, 2, r);

  // One enveloped voice: up in `a` seconds, then a fall with time constant `fall`.
  function env(t, a, peak, fall, to) {
    const g = gain(0, to);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(0, t + a, fall);
    return g;
  }
  function osc(type, f, t, end, to) {
    const o = ctx.createOscillator();
    if (type === 'piano') o.setPeriodicWave(wave);
    else o.type = type;
    o.frequency.value = f;
    o.connect(to);
    o.start(t);
    o.stop(end);
    return o;
  }
  function hiss(t, dur, type, f, q, peak, to, a = 0.002) {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.connect(filter(type, f, q, env(t, a, peak, dur / 4, to)));
    s.start(t, r() * 1.5);
    s.stop(t + a + dur + 0.05);
  }

  function piano(voicing, t, len, vel) {
    const tone = filter('lowpass', 1500 + 1400 * vel, 0.6, keys);
    tone.frequency.setTargetAtTime(1100, t + 0.05, 0.9);
    const notes = vel < 0.6 ? voicing.slice(1) : voicing;
    notes.forEach((n, k) => {
      const at = t + k * 0.016 + (r() - 0.5) * 0.006;
      const v = vel * (0.85 + r() * 0.2) * 0.075;
      const body = gain(0, tone);
      body.gain.setValueAtTime(0, at);
      body.gain.linearRampToValueAtTime(v, at + 0.035);
      body.gain.setTargetAtTime(v * 0.5, at + 0.035, 0.6);
      body.gain.setTargetAtTime(0, at + len, 0.16);
      for (const cents of [-5, 5]) osc('piano', hz(n), at, at + len + 1.1, body).detune.value = cents;
      osc('sine', hz(n) * 3, at, at + 0.6, env(at, 0.004, v * 0.35 * vel, 0.06, tone));   // the tine
    });
  }
  function bassNote(n, t, len, vel) {
    const v = 0.095 * vel;
    const body = gain(0, bass);
    body.gain.setValueAtTime(0, t);
    body.gain.linearRampToValueAtTime(v, t + 0.018);
    body.gain.setTargetAtTime(v * 0.7, t + 0.018, 0.4);
    body.gain.setTargetAtTime(0, t + len - 0.02, 0.05);
    osc('sine', hz(n), t, t + len + 0.4, body);
    osc('triangle', hz(n), t, t + len + 0.4, gain(0.6, body));   // the overtones a phone can play
  }
  function kick(t, vel) {
    const o = osc('sine', 118, t, t + 0.45, env(t, 0.004, 0.42 * vel, 0.08, drums));
    o.frequency.setValueAtTime(118, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.11);
    hiss(t, 0.012, 'lowpass', 1000, 0.7, 0.12 * vel, drums);
  }
  function snare(t, vel) {
    const brush = env(t, 0.008, 0.5 * vel, 0.065, drums);
    brush.connect(snareRoom);
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.connect(filter('bandpass', 2300, 0.7, brush));
    s.start(t, r() * 1.5);
    s.stop(t + 0.4);
    hiss(t + 0.004, 0.18, 'highpass', 5200, 0.5, 0.12 * vel, hats, 0.02);
    osc('triangle', 190, t, t + 0.2, env(t, 0.002, 0.1 * vel, 0.03, drums));
  }
  const hat = (t, vel, open) => hiss(t, open ? 0.22 : 0.045, 'highpass', 7800, 0.8, 0.2 * vel, hats, 0.001);
  function kalimba(n, t, vel) {
    const v = 0.24 * vel;
    for (const [ratio, level, fall, life] of [[1, 1, 0.32, 1.6], [3, 0.12, 0.08, 0.5], [5.4, 0.16, 0.025, 0.2]]) {
      osc('sine', hz(n) * ratio, t, t + life, env(t, 0.003, v * level, fall, kal));
    }
  }

  const tunes = new Map();
  const tune = (block) => {
    if (!tunes.has(block)) tunes.set(block, tuneFor(block, seed));
    return tunes.get(block);
  };
  const hit = (ch, fn) => {
    if (ch && ch !== '.') fn(Number(ch) / 9);
  };
  const jitter = () => (r() - 0.5) * 0.008;

  // Everything that starts on one 16th. The first bar after a (re)start is just the piano and
  // the crackle, the bass, brushes and hats come in on the second, the kick on the third.
  function playStep(i, t0, first) {
    const bar = Math.floor(i / BAR);
    const s = i % BAR;
    const since = bar - first;
    const t = t0 + (s % 2 ? SWING : 0);
    const [root, voicing] = CHORDS[bar % CHORDS.length];
    const fill = bar % 8 === 7;
    for (const [at, len, v] of COMP[(bar + Math.floor(bar / 8)) % COMP.length]) if (at === s) piano(voicing, t, len * STEP, v);
    if (since < 1) return;
    for (const [at, len, iv, v] of BASS[bar % 2]) if (at === s) bassNote(root + iv, t, len * STEP, v);
    hit(SNARE[fill ? 2 : bar % 4 === 1 ? 1 : 0][s], (v) => snare(t + jitter(), since < 2 ? v * 0.6 : v));
    hit(HATS[fill ? 1 : 0][s], (v) => hat(t + jitter(), v, false));
    if (fill && s === 14) hat(t, 0.4, true);
    if (since >= 2 && bar % 16 !== 15) hit(KICK[fill ? 2 : bar % 2][s], (v) => kick(t + jitter(), v));
    if (bar % 4 >= 2) for (const [at, n, v] of tune(Math.floor(bar / 4))) if (at === (bar % 4 - 2) * BAR + s) kalimba(n, t, v);
  }

  let step = 0;
  let next = 0;
  let first = 0;
  let timer = null;
  let beds = false;
  function startBeds(t) {
    if (beds) return;
    beds = true;
    for (const [[buf, loopEnd], level, low] of [[vinylBuffer(ctx, r), 0.5, 900], [fireBuffer(ctx, r), 0.55, 120]]) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopEnd = loopEnd;
      src.connect(filter('highpass', low, 0.5, gain(level, mix)));
      src.start(t);
    }
  }
  // Picks up at the top of the next eight bars, so a (re)start always begins on Fmaj9.
  function prime(t) {
    step = Math.ceil(step / CYCLE) * CYCLE;
    first = step / BAR;
    next = t;
    startBeds(t);
  }
  function scheduleUntil(end) {
    while (next < end) {
      if (next >= ctx.currentTime - 0.01) playStep(step, next, first);   // a late 16th is skipped, never bunched
      next += STEP;
      step += 1;
    }
  }

  return {
    start() {
      if (timer) return;
      prime(ctx.currentTime + 0.08);
      scheduleUntil(ctx.currentTime + LOOKAHEAD);
      timer = setInterval(() => scheduleUntil(ctx.currentTime + LOOKAHEAD), TICK_MS);
    },
    stop() {
      clearInterval(timer);
      timer = null;
    },
    render(seconds) {
      prime(0.05);
      scheduleUntil(seconds);
    },
    get playing() {
      return timer !== null;
    },
  };
}
