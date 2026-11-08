// The private budget vote (J2, J3), asked by Lofi inside the chat: tick every ladder that
// feels comfy, or "None of these". Only this person sees it, and it can change until the draw.
import { html, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { LADDER_LABELS } from '../lib/ladders.js';
import { Button, ErrorBox } from './shared.js';
import { ChatShell } from './chat.js';

const NONE = { chill: false, spicy: false, wild: false };

function Tick({ on }) {
  return html`<span class="ladder__tick" aria-hidden="true">${on ? '✓' : ''}</span>`;
}

export function BudgetQuestion({ ex, onSaved, inChat = false }) {
  const saved = ex.me.vote;
  const [value, setValue] = useState(saved || NONE);
  const [none, setNone] = useState(Boolean(saved && !saved.chill && !saved.spicy && !saved.wild));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const floor = ex.budget.floor;
  const tops = ex.budget.ladders || {};
  const picked = value.chill || value.spicy || value.wild;

  async function save() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await api.put(`/api/exchanges/${ex.exchange_id}/vote`, none ? NONE : value);
      track('voted', ex.exchange_id);
      onSaved(next);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  const tick = (key) => {
    setValue({ ...value, [key]: !value[key] });
    setNone(false);
  };

  return html`<div class="chat-q">
      <p class="chat-q__text chat-q__text--long">${inChat ? 'Two little things before I make your card. First, gift budgets! ' : ''}Tick every one that feels comfy, and I'll go with the biggest one everybody ticked.</p>
      <p class="chat-q__help">The smallest budget is $${floor}. Only you see your ticks, and you can change them until the draw.</p>
    </div>
    <div class="ladders" role="group" aria-label="Gift budgets you're comfy with">
      ${['chill', 'spicy', 'wild'].filter((k) => tops[k] != null).map((k) => html`<button key=${k} type="button"
        class=${`ladder${value[k] ? ' is-on' : ''}`} aria-pressed=${value[k] ? 'true' : 'false'} onClick=${() => tick(k)}>
        <span class="ladder__text"><span class="ladder__name">${LADDER_LABELS[k]}</span>
          <span class="ladder__range">Gifts from $${floor} up to $${tops[k]}</span></span>
        <${Tick} on=${value[k]} />
      </button>`)}
      <button type="button" class=${`ladder${none ? ' is-on' : ''}`} aria-pressed=${none ? 'true' : 'false'}
        onClick=${() => { setValue(NONE); setNone(!none); }}>
        <span class="ladder__text"><span class="ladder__name">None of these</span>
          <span class="ladder__range">That's okay! If our ticks don't line up, everyone simply gives $${floor}.</span></span>
        <${Tick} on=${none} />
      </button>
    </div>
    <${ErrorBox} error=${error} />
    <${Button} onClick=${save} busy=${busy} busyText="Saving…" disabled=${!picked && !none}>That's my pick</${Button}>`;
}

// On its own: changing the ticks later, or someone who finished the chat without them.
export function VoteStep({ ex, onSaved, onBack }) {
  return html`<${ChatShell} step=${8} total=${8} label="Your budget ticks" emote="gift" onBack=${onBack} short=${true} talkKey="vote">
    <${BudgetQuestion} ex=${ex} onSaved=${onSaved} />
  </${ChatShell}>`;
}
