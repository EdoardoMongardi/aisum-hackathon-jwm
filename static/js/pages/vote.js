// The private budget pick (J2, J3), asked by Lofi inside the chat: Chill, Spicy or Wild, each
// meaning "up to" that ladder. Everyone's in for Chill. Only this person sees the pick, and it
// can change until the draw.
import { html, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { LADDER_LABELS, pickToVote, voteToPick } from '../lib/ladders.js';
import { Button, ErrorBox } from './shared.js';
import { ChatShell } from './chat.js';
import { OptionCards } from './createfields.js';

export function BudgetQuestion({ ex, onSaved, inChat = false }) {
  const [pick, setPick] = useState(voteToPick(ex.me.vote));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const floor = ex.budget.floor;
  const tops = ex.budget.ladders || {};
  const options = ['chill', 'spicy', 'wild'].filter((k) => tops[k] != null)
    .map((k) => [k, LADDER_LABELS[k], `Gifts from $${floor} up to $${tops[k]}`]);

  async function save() {
    if (busy || !pick) return;
    setBusy(true);
    setError(null);
    try {
      const next = await api.put(`/api/exchanges/${ex.exchange_id}/vote`, pickToVote(pick));
      track('voted', ex.exchange_id);
      onSaved(next);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return html`<div class="chat-q">
      <p class="chat-q__text chat-q__text--long">${inChat ? 'Two little things before I make your card. First, gift budgets! ' : ''}How high are you OK going? Everyone's in for Chill, and I'll go as high as everyone's OK with.</p>
      <p class="chat-q__help">Tap one. Only you see your pick, and you can change it until the draw.</p>
    </div>
    <${OptionCards} name="budget" label="How high you're OK going" value=${pick} options=${options}
      onChange=${setPick} />
    <${ErrorBox} error=${error} />
    <${Button} onClick=${save} busy=${busy} busyText="Saving…" disabled=${!pick}>That's my pick</${Button}>`;
}

// On its own: changing the pick later, or someone who finished the chat without one.
export function VoteStep({ ex, onSaved, onBack }) {
  return html`<${ChatShell} step=${8} total=${8} label="Your budget pick" emote="gift" onBack=${onBack} short=${true} talkKey="vote">
    <${BudgetQuestion} ex=${ex} onSaved=${onSaved} />
  </${ChatShell}>`;
}
