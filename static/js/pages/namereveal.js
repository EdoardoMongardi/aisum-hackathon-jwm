// The name-reveal moment (H4): shown once, the first time the server sends the name.
import { html, useState } from '../ui.js';
import { readFlag, useAuth, writeFlag } from './hooks.js';

export function NameReveal({ exchangeId, name }) {
  const { user } = useAuth();
  const key = `corgift:named:${exchangeId}:${user ? user.uid : "signed-out"}`;
  const [seen, setSeen] = useState(readFlag(key));
  if (!name || seen) return null;
  const close = () => {
    writeFlag(key);
    setSeen(true);
  };
  return html`<div class="card reveal-moment stack" role="status">
    <p class="eyebrow">Name reveal</p>
    <h2>Your mystery recipient is ${name}!</h2>
    <p>Lofi kept the secret until now. Time to get that gift ready.</p>
    <button class="btn btn-primary" onClick=${close}>Got it</button>
  </div>`;
}
