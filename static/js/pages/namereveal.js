// The name reveal (H4), once per phone: the first time the server sends the name, a sheet opens
// with six sparkles; tap Reveal and they scramble into the name (React Bits: Decrypted Text),
// blipping faintly, with a chime when it lands. Until it's closed, the page behind keeps the
// name hidden.
import { html, useEffect, useRef, useState } from '../ui.js';
import { Sparks } from '../components/index.js';
import { daysBetween, formatDay, todayISO } from '../lib/dates.js';
import { play } from '../lib/sound.js';
import { personaName, t } from '../lib/i18n.js';
import { readFlag, useAuth, writeFlag } from './hooks.js';
import { calm, gap, Sheet } from './sheet.js';

const SEALED = '✶✶✶✶✶✶';
const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz';

// seen: this phone already had the moment. done(): remember it.
export function useNamed(exchangeId) {
  const { user } = useAuth();
  const key = `corgift:named:${exchangeId}:${user ? user.uid : 'signed-out'}`;
  const [seen, setSeen] = useState(() => readFlag(key));
  useEffect(() => setSeen(readFlag(key)), [key]);
  return {
    seen,
    done: () => {
      writeFlag(key);
      setSeen(true);
    },
  };
}

// Whole sentences, so each language keeps its own word order.
function afterWords(r) {
  const n = daysBetween(todayISO(), r.due_date);
  const mail = r.style === 'mailing';
  const vars = { name: r.name, day: formatDay(r.due_date) };
  const give = n === 0 ? t(mail ? 'Mail your gift to {name} so it arrives today.' : 'Give your gift to {name} today.', vars)
    : n > 0 ? t(mail ? 'Mail your gift to {name} so it arrives by {day}.' : 'Give your gift to {name} by {day}.', vars)
      : t(mail ? 'Mail your gift to {name} so it arrives soon.' : 'Give your gift to {name} soon.', vars);
  return gap(t('{give} {name} finds out it was you when they open their own reveal.', { give, name: r.name }));
}

export function NameReveal({ r, onDone }) {
  const [phase, setPhase] = useState('sealed');   // sealed | decoding | shown
  const [shown, setShown] = useState(SEALED);
  const timer = useRef(null);
  const gotIt = useRef(null);
  useEffect(() => () => clearInterval(timer.current), []);
  useEffect(() => {
    if (phase === 'shown' && gotIt.current) gotIt.current.focus({ preventScroll: true });
  }, [phase]);

  function decode() {
    if (phase !== 'sealed') return;
    const target = Array.from(r.name);
    if (calm()) {
      setShown(r.name);
      setPhase('shown');
      play('named');
      return;
    }
    setPhase('decoding');
    play('scramble');
    let t = 0;
    timer.current = setInterval(() => {
      t += 1;
      const fixed = Math.max(0, t - 12);
      if (fixed >= target.length) {
        clearInterval(timer.current);
        setShown(r.name);
        setPhase('shown');
        play('named');
        return;
      }
      play('scramble');
      const len = Math.max(target.length, 6 - Math.floor(t / 3));
      let out = '';
      for (let i = 0; i < len; i += 1) out += i < fixed ? target[i] : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      setShown(out);
    }, 55);
  }

  const today = daysBetween(todayISO(), r.due_date) === 0;
  const decodeCls = phase === 'decoding' ? 'decode is-scrambling' : phase === 'shown' ? 'decode is-shown' : 'decode is-sealed';
  return html`<${Sheet} label=${t("Your mystery friend's name")} onClose=${onDone} dismiss=${false} cls="mf-reveal">
    <div class="reveal">
      <p class="reveal__kicker">${today ? t('Gift day morning') : t('Name reveal')}</p>
      <span class="holo mf-reveal__card"><span class="holo__art"><img src=${r.persona.image_url} alt=${personaName(r.persona.type, r.persona.persona_name)} /><span class="holo__sheen"></span></span></span>
      <p class="reveal__lead">${t('Your mystery friend is')}</p>
      <p class=${decodeCls} aria-hidden="true">${shown}</p>
      <p class="sr-only" aria-live="polite">${phase === 'shown' ? r.name : ''}</p>
      ${phase === 'shown'
        ? html`<span class="spark-host mf-reveal__cta"><button type="button" class="btn btn--ember cta-in" ref=${gotIt} onClick=${onDone}>${t('Got it')}</button><${Sparks} style="top:-42px" /></span>
          <p class="reveal__note">${afterWords(r)}</p>`
        : html`<span class="spark-host mf-reveal__cta"><button type="button" class="btn btn--ember" onClick=${decode}>${t('Reveal the name')}</button></span>
          <p class="reveal__note">${today ? t('Lofi kept it secret until this morning.') : t('Lofi kept it secret until now.')}</p>`}
    </div>
  </${Sheet}>`;
}
