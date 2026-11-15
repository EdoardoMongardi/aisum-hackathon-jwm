// The giver's mystery friend (H1): who they're gifting (their Gift Personality only, never the name
// before the reveal), Lofi's clues and gift ideas, Ask Lofi, the name reveal (H4) and, on their own
// gift day, the way into their gift-day reveal. On a phone it fits one screen: a deck of ideas,
// steering chips, and Ask Lofi pinned to the bottom. On a laptop: the friend on the left, all three
// ideas in the middle, Ask Lofi on the right. The friend's name shows only once the server sends it.
import { html, useEffect, useState } from '../ui.js';
import { api } from '../api.js';
import { personaVibe, t } from '../lib/i18n.js';
import { ErrorBox, Loading } from './shared.js';
import { DeskHead, NightHead } from './campfire.js';
import { personaFor, useMeta } from './hooks.js';
import { useWide } from './sheet.js';
import { Clues, WhoDesk, WhoMini } from './friendcard.js';
import { useRounds } from './rounds.js';
import { PhoneIdeas, SavedPill, WideIdeas } from './deck.js';
import { EarlierRounds, SavedSheet } from './saved.js';
import { SteerSheet } from './steer.js';
import { AskLofi } from './ask.js';
import { NameReveal, useNamed } from './namereveal.js';
import { GiftDayEntry, GiftDayScreen, useGiftDay } from './reveal.js';

export function Recipient({ ex, onBack }) {
  const id = ex.exchange_id;
  const wide = useWide();
  const [r, setR] = useState(null);
  const [error, setError] = useState(null);
  const [sheet, setSheet] = useState(null);         // 'saved' or 'steer'
  const [savedRound, setSavedRound] = useState(null);
  const [view, setView] = useState('friend');       // 'friend' or 'giftday'
  const g = useRounds(ex);
  const gift = useGiftDay(ex);
  const named = useNamed(id);
  const { meta } = useMeta();
  const load = () => {
    setError(null);
    api.get(`/api/exchanges/${id}/recipient`).then(setR, setError);
  };
  useEffect(() => {
    load();
    const wake = () => {
      if (document.visibilityState !== 'visible') return;
      load();
      gift.load();
    };
    document.addEventListener('visibilitychange', wake);
    return () => document.removeEventListener('visibilitychange', wake);
  }, [id]);

  const go = (next) => {
    setView(next);
    window.scrollTo(0, 0);
  };
  const openSaved = (round = null) => {
    setSavedRound(round);
    setSheet('saved');
  };
  const head = html`<${NightHead} title=${t('Your mystery friend')} onBack=${onBack} aside=${wide
    ? html`<span class="mf-head__camp">${ex.name}</span><${DeskHead} card=${ex.me.card} />`
    : r && html`<${SavedPill} g=${g} onOpen=${() => openSaved()} />`} />`;
  const cls = wide ? 'mf mf--wide' : 'mf';
  if (!r) {
    return html`<section class=${cls}><div class="stars" aria-hidden="true"></div>${head}
      <div class="mf-wait">${error ? html`<${ErrorBox} error=${error} onRetry=${load} />` : html`<${Loading} text=${t('Lofi is fetching your mystery friend…')} />`}</div>
    </section>`;
  }

  const ticket = ex.me.ticket;
  const showName = Boolean(r.name) && named.seen;   // behind the reveal sheet, the name stays hidden
  const away = view === 'giftday';                   // the friend stays mounted, so nothing is lost
  const close = () => setSheet(null);
  const entry = html`<${GiftDayEntry} gift=${gift} onOpen=${() => go('giftday')} />`;
  const layers = !away && html`
    ${sheet === 'saved' && html`<${SavedSheet} g=${g} round=${savedRound} onClose=${close} />`}
    ${sheet === 'steer' && html`<${SteerSheet} g=${g} onClose=${close} />`}
    ${r.name && !named.seen && html`<${NameReveal} r=${r} onDone=${named.done} />`}`;
  const giftDay = away && html`<${GiftDayScreen} gift=${gift} onBack=${() => go('friend')} />`;
  if (wide) {
    const persona = personaFor(meta, r.persona.type);
    return html`<section class=${cls} hidden=${away}>
      <div class="stars" aria-hidden="true"></div>
      ${head}
      <div class="mf-cols">
        <aside class="mf-side" aria-label=${t("Who you're gifting")}>
          ${entry}
          <${WhoDesk} r=${r} ticket=${ticket} named=${showName} vibe=${persona ? personaVibe(r.persona.type, persona.vibe) : ''} />
          <${Clues} r=${r} inline=${false} />
        </aside>
        <${WideIdeas} g=${g} onSaved=${() => openSaved()} />
        <aside class="mf-right" aria-label=${t('Ask Lofi')}>
          <${AskLofi} ex=${ex} summary=${r.summary} wide=${true} />
          <${EarlierRounds} g=${g} onOpen=${openSaved} />
        </aside>
      </div>
      ${layers}
    </section>${giftDay}`;
  }
  return html`<section class=${cls} hidden=${away}>
    <div class="stars" aria-hidden="true"></div>
    ${head}
    ${entry}
    <${WhoMini} r=${r} ticket=${ticket} named=${showName} />
    <${Clues} r=${r} inline=${true} />
    <${PhoneIdeas} g=${g} onSay=${() => setSheet('steer')} />
    <${AskLofi} ex=${ex} summary=${r.summary} wide=${false} />
    ${layers}
  </section>${giftDay}`;
}
