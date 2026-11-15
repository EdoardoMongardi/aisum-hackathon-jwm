// Small motion helpers for Lofi: his line types out (React Bits: Text Type), and your egg
// drops onto its seat when you arrive (tap it to see it land again), with a soft plop.
import { html, useEffect, useRef, useState } from '../ui.js';
import { inviteSound, play } from '../lib/sound.js';

const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// The line typed so far. finish() shows it all at once (a tap while it types).
export function useTyper(text, pause = 160) {
  const [shown, setShown] = useState(calm() ? text.length : 0);
  const timers = useRef([]);
  const stop = () => {
    timers.current.forEach((t) => clearTimeout(t) || clearInterval(t));
    timers.current = [];
  };
  useEffect(() => {
    stop();
    if (calm()) {
      setShown(text.length);
      return stop;
    }
    setShown(0);
    let n = 0;
    timers.current.push(setTimeout(() => {
      const tick = setInterval(() => {
        n += 2;
        setShown(Math.min(n, text.length));
        if (n >= text.length) clearInterval(tick);
      }, 28);
      timers.current.push(tick);
    }, pause));
    return stop;
  }, [text]);
  const typing = shown < text.length;
  return { typed: text.slice(0, shown), typing, finish: () => { stop(); setShown(text.length); } };
}

// Lofi's line, typed out: the full line holds the space so the panel never jumps.
export function TypedLine({ text, typed, typing, steady = false }) {
  return html`<p class=${`voice__line typer${steady ? ' voice__line--steady' : ''}`}>
    <span class="typer__ghost" aria-hidden="true">${text}</span>
    <span class="typer__live" aria-hidden="true">${typed}${typing && html`<i class="caret"></i>`}</span>
    <span class="sr-only">${text}</span>
  </p>`;
}

// Your egg's landing: drop() restarts it (a new key remounts the egg), landed is true for a
// moment after it touches the grass (sparks, Lofi's heart and a plop). The first welcome also
// invites a tap on the sound switch, once.
export function useEggDrop(start = true) {
  const [drop, setDrop] = useState(0);
  const [landed, setLanded] = useState(false);
  const timers = useRef([]);
  const clear = () => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
  };
  const run = () => {
    clear();
    setDrop((d) => d + 1);
    setLanded(false);
    timers.current.push(setTimeout(() => {
      setLanded(true);
      play('egg');
    }, 520));
    timers.current.push(setTimeout(() => setLanded(false), 1600));
  };
  useEffect(() => {
    if (start) {
      timers.current.push(setTimeout(() => {
        run();
        inviteSound();
      }, 250));
    }
    return clear;
  }, []);
  return { dropKey: drop, landed, run };
}
