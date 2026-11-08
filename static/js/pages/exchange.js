// "/x/{id}": one page for everything about an exchange. The server's state picks the step
// (lib/steps.js); the page polls it every 5 s while visible, so a refresh, the Back button or
// another phone always lands on the right step.
import { html, useCallback, useEffect, useRef, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { formatDay } from '../lib/dates.js';
import { pickStep } from '../lib/steps.js';
import { readFlag, useAuth, usePolling, writeFlag } from './hooks.js';
import { ErrorBox, Loading } from './shared.js';
import { Closed } from './closed.js';
import { PreviewView } from './preview.js';
import { VoteStep } from './vote.js';
import { QuizOrReuse } from './reuse.js';
import { CardStep } from './cardstep.js';
import { Waiting } from './waiting.js';
import { GroupResult, Observer, Pile, Scratch } from './drawnight.js';
import { Recipient } from './recipient.js';
import { EditExchange } from './edit.js';
import { GiftDayReveal } from './reveal.js';

const POLL_MS = 5000;

function Head({ ex }) {
  return html`<header class="ex-head">
    <h1>${ex.name}</h1>
    <p class="muted">${ex.occasion_label} · gift day ${formatDay(ex.gift_day)}</p>
  </header>`;
}

export function ExchangePage({ id }) {
  const auth = useAuth();
  const uid = auth.user ? auth.user.uid : null;
  const scratchKey = `corgift:scratched:${id}:${uid}`;
  const [ex, setEx] = useState(null);
  const [preview, setPreview] = useState(null);
  const [closed, setClosed] = useState(null);   // not_found | removed | drawn | full
  const [error, setError] = useState(null);
  const [local, setLocal] = useState({ changingVote: false, cardJustMade: null, scratched: readFlag(scratchKey) });
  const wasMember = useRef(false);
  const seq = useRef(0);   // newer answers win over older polls
  const set = (patch) => setLocal((old) => ({ ...old, ...patch }));

  useEffect(() => {
    // Auth changes remount the page; that does not mean the invite was opened again.
    const visit = `${id}:${performance.timeOrigin}`;
    try {
      if (window.history.state?.corgiftLinkVisit === visit) return;
      window.history.replaceState({ ...window.history.state, corgiftLinkVisit: visit }, '');
    } catch { /* tracking must never block the page */ }
    track('link_opened', id);
  }, [id]);

  useEffect(() => {
    wasMember.current = false;
  }, [uid]);

  // A fresh ExchangeOut from an action (join, vote, remove, draw) beats any poll in flight.
  const accept = (next) => {
    seq.current += 1;
    wasMember.current = true;
    setEx(next);
  };

  const load = useCallback(async () => {
    if (closed) return;
    const mine = ++seq.current;
    const knewMember = wasMember.current;
    try {
      if (uid) {
        try {
          const full = await api.get(`/api/exchanges/${id}`);
          if (mine === seq.current) {
            wasMember.current = true;
            setEx(full);
            setError(null);
          }
          return;
        } catch (e) {
          if (e.code !== 'NOT_MEMBER') throw e;
          if (knewMember) {
            if (mine === seq.current) setClosed('removed');
            return;
          }
        }
      }
      const pre = await api.get(`/api/exchanges/${id}/preview`);
      if (mine === seq.current) {
        setEx(null);
        setPreview(pre);
        setError(null);
      }
    } catch (e) {
      if (mine !== seq.current) return;
      if (e.code === 'NOT_FOUND') {
        setClosed('not_found');
        return;
      }
      setError(e);
      throw e;   // usePolling backs off
    }
  }, [id, uid, closed]);
  usePolling(load, POLL_MS, [load]);
  const reload = () => load();

  if (closed) return html`<${Closed} why=${closed} />`;
  if (!ex && !preview) {
    return error
      ? html`<${ErrorBox} error=${error} onRetry=${() => reload().catch(() => {})} />`
      : html`<${Loading} />`;
  }
  if (!ex) {
    return html`<${PreviewView} preview=${preview} user=${auth.user} onJoined=${accept} onClosed=${setClosed} />`;
  }

  const step = pickStep(ex, local);
  const views = {
    vote: () => html`<${VoteStep} ex=${ex} onSaved=${(next) => { accept(next); set({ changingVote: false }); }} />`,
    quiz: () => html`<${QuizOrReuse} ex=${ex} onDone=${(card) => { set({ cardJustMade: card }); reload().catch(() => {}); }} />`,
    card: () => html`<${CardStep} card=${local.cardJustMade} onContinue=${async () => {
      accept(await api.get(`/api/exchanges/${id}`));
      set({ cardJustMade: null });
    }} />`,
    waiting: () => html`<${Waiting} ex=${ex} onEx=${accept} onChangeVote=${() => set({ changingVote: true })} />`,
    observer: () => html`<${Observer} ex=${ex} />`,
    pile: () => html`<${Pile} ex=${ex} reload=${reload} />`,
    scratch: () => html`<${Scratch} ex=${ex} onDone=${() => { writeFlag(scratchKey); set({ scratched: true }); }} />`,
    recipient: () => html`<div class="stack"><${GroupResult} ex=${ex} /><${Recipient} ex=${ex} /></div>`,
  };
  return html`<div class="stack">
    <${Head} ex=${ex} />
    ${error && html`<p class="notice-soft" role="status">Reconnecting…</p>`}
    ${ex.status === 'drawn' && ex.me.in_draw && html`<${GiftDayReveal} ex=${ex} />`}
    ${views[step]()}
    ${ex.is_organizer && html`<${EditExchange} ex=${ex} onEx=${accept} />`}
  </div>`;
}
