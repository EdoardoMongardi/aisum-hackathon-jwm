// The private budget pick (J2, J3), asked by Lofi inside the chat: Chill, Spicy or Wild, each
// meaning "up to" that ladder, each with its flame patch. Everyone's in for Chill. Only this
// person sees the pick, and it can change until the draw.
import { html, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { ladderLabel, pickToVote, voteToPick } from '../lib/ladders.js';
import { MOUSE } from '../lib/pointer.js';
import { t } from '../lib/i18n.js';
import { Button, ErrorBox } from './shared.js';
import { ChatShell } from './chat.js';
import { Patch, Tick } from './patches.js';
import { goRow, useMood } from './quizstage.js';

export function BudgetQuestion({ ex, onSaved, inChat = false, onMood = null }) {
  const [pick, setPick] = useState(voteToPick(ex.me.vote));
  const [bounce, setBounce] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const floor = ex.budget.floor;
  const tops = ex.budget.ladders || {};
  const options = ['chill', 'spicy', 'wild'].filter((k) => tops[k] != null)
    .map((k) => [k, ladderLabel(k), t('Gifts from ${low} up to ${high}', { low: floor, high: tops[k] })]);

  function choose(key) {
    setPick(key);
    setBounce((b) => (b === 'jellyA' ? 'jellyB' : 'jellyA'));
    if (onMood) onMood({ picked: true });
  }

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

  return html`<div class="q">
      ${inChat && html`<p class="q__title">${t('Two little things before I make your card')}</p>`}
      <p class="q__text">${inChat ? t('First, gift budgets! How high are you OK going?') : t('How high are you OK going?')}</p>
      <p class="q__help">${t("Everyone's in for Chill, and I'll go as high as everyone's OK with.")}</p>
      <p class="q__help">${MOUSE ? t('Click one. Only you see your pick, and you can change it until the draw.')
        : t('Tap one. Only you see your pick, and you can change it until the draw.')}</p>
    </div>
    <div class="answers">
      <div class="tiles" role="radiogroup" aria-label=${t("How high you're OK going")}>
        ${options.map(([key, name, help]) => html`<label key=${key}
          class=${['tile tile--wide tile--budget', pick === key && 'is-on', pick === key && bounce].filter(Boolean).join(' ')}>
          <input type="radio" class="tile__radio" name="budget" value=${key} checked=${pick === key} onChange=${() => choose(key)} />
          <span class="tile__pic"><${Patch} art=${key} /><${Tick} /></span>
          <span class="tile__words">${name}<span class="tile__sub">${help}</span></span>
        </label>`)}
      </div>
      <${ErrorBox} error=${error} />
      ${goRow(html`<${Button} onClick=${save} busy=${busy} busyText=${t('Saving…')} disabled=${!pick}>${t("That's my pick")}</${Button}>`)}
    </div>`;
}

// On its own: changing the pick later, or someone who finished the chat without one.
export function VoteStep({ ex, onSaved, onBack }) {
  const [mood, tell] = useMood('budget', 'gift');
  return html`<${ChatShell} ex=${ex} label="Your budget pick" onBack=${onBack} mood=${mood}>
    <div class="lc-chat"><${BudgetQuestion} ex=${ex} onSaved=${onSaved} onMood=${tell} /></div>
  </${ChatShell}>`;
}
