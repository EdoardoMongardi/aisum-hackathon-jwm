// The sound switch: one speaker button for Lofi's campfire music and the little sounds together,
// off until someone turns it on (lib/sound.js remembers the choice on this device). It sits at
// the end of each header. The first time Lofi's welcome shows and sound was never set, it hops
// once to invite a tap (never under reduced motion).
import { html, useEffect, useState } from '../ui.js';
import { isSoundOn, onSoundChange, onSoundInvite, toggleSound } from '../lib/sound.js';
import { t } from '../lib/i18n.js';

// A speaker with its waves when on, crossed out when off.
function Speaker({ on }) {
  return html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"
    stroke-linejoin="round" aria-hidden="true"><path d="M4.6 9.4h2.6l4.3-3.8v12.8l-4.3-3.8H4.6a1 1 0 0 1-1-1v-3.2a1 1 0 0 1 1-1z"></path>
    ${on
      ? html`<path d="M15.2 9.3a3.9 3.9 0 0 1 0 5.4"></path><path d="M17.9 6.7a7.6 7.6 0 0 1 0 10.6"></path>`
      : html`<path d="M3.8 3.8 20.2 20.2"></path>`}</svg>`;
}

export function SoundButton() {
  const [on, setOn] = useState(isSoundOn);
  const [hop, setHop] = useState(false);
  useEffect(() => onSoundChange(setOn), []);
  useEffect(() => {
    let timer = null;
    const stop = onSoundInvite(() => {
      setHop(true);
      timer = setTimeout(() => setHop(false), 2400);   // its wait and its hop (layout.css), then never again
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, []);
  const label = on ? t('Turn sound off') : t('Turn sound on');
  const tap = () => {
    setHop(false);
    toggleSound();
  };
  return html`<button type="button" class=${`icon-btn sound-btn${on ? ' is-on' : ''}${hop ? ' is-inviting' : ''}`}
    aria-pressed=${on ? 'true' : 'false'} aria-label=${label} title=${label} onClick=${tap}><${Speaker} on=${on} /></button>`;
}
