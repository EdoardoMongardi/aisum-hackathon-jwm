// "/x/{id}": one page for everything about an exchange, around Lofi's campfire. The server's
// state picks the step (lib/steps.js); the page polls it every 5 s while visible, so a
// refresh, the Back button or another phone always lands on the right step.
import { html, useCallback, useEffect, useRef, useState } from '../ui.js';
import { track } from '../components/track.js';
import { api } from '../api.js';
import { navigate } from '../router.js';
import { pickStep } from '../lib/steps.js';
import { t } from '../lib/i18n.js';
import { readFlag, useAuth, usePolling, writeFlag } from './hooks.js';
import { ErrorBox, Loading } from './shared.js';
import { Closed } from './closed.js';
import { PreviewView } from './preview.js';
import { IntroView } from './intro.js';
import { VoteStep } from './vote.js';
import { QuizOrReuse } from './reuse.js';
import { CardView, WaitingView } from './waiting.js';
import { ObserverView, PileView, RevealView, Scratch } from './drawnight.js';
import { Recipient } from './recipient.js';
import { SoloView } from './solo.js';

const POLL_MS = 5000;

export function ExchangePage({ id }) {
  const auth = useAuth();
  const uid = auth.user ? auth.user.uid : null;
  const scratchKey = `corgift:scratched:${id}:${uid}`;
  const hatchKey = `corgift:hatched:${id}:${uid}`;
  const [ex, setEx] = useState(null);
  const [preview, setPreview] = useState(null);
  const [closed, setClosed] = useState(null);   // not_found | removed | drawn | full
  const [error, setError] = useState(null);
  const [local, setLocal] = useState({ chatting: false, changingVote: false, cardJustMade: null, justJoined: false,
    atFire: false, tearing: false, scratched: readFlag(scratchKey), revealSeen: readFlag(hatchKey) });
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
    // Until sign-in is back (a reload), a member would look like a visitor: ask nothing yet.
    if (closed || !auth.ready) return;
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
  }, [id, uid, closed, auth.ready]);
  usePolling(load, POLL_MS, [load]);
  const reload = () => load();

  if (closed) return html`<${Closed} why=${closed} />`;
  if (!ex && !preview) {
    return error
      ? html`<${ErrorBox} error=${error} onRetry=${() => reload().catch(() => {})} />`
      : html`<${Loading} />`;
  }
  if (!ex) {
    return html`<${PreviewView} preview=${preview} user=${auth.user} onClosed=${setClosed}
      onJoined=${(next) => { accept(next); set({ justJoined: true }); }} />`;
  }

  const step = pickStep(ex, local);
  // The back arrow after the draw: the campfire again, with everyone hatched.
  const toFire = () => {
    set({ atFire: true });
    window.scrollTo(0, 0);
  };
  const views = {
    intro: () => html`<${IntroView} ex=${ex} justJoined=${local.justJoined} onEx=${accept}
      onChat=${() => set({ chatting: true })} />`,
    quiz: () => html`<${QuizOrReuse} ex=${ex} onEx=${accept} onBack=${ex.solo ? () => navigate('/') : () => set({ chatting: false })}
      onDone=${(card) => { set({ cardJustMade: card, chatting: false }); reload().catch(() => {}); }} />`,
    vote: () => html`<${VoteStep} ex=${ex} onBack=${local.changingVote ? () => set({ changingVote: false }) : null}
      onSaved=${(next) => { accept(next); set({ changingVote: false }); }} />`,
    card: () => html`<${CardView} ex=${ex} card=${local.cardJustMade} onContinue=${async () => {
      accept(await api.get(`/api/exchanges/${id}`));
      set({ cardJustMade: null });
    }} />`,
    waiting: () => html`<${WaitingView} ex=${ex} onEx=${accept} onChangeVote=${() => set({ changingVote: true })} />`,
    observer: () => html`<${ObserverView} ex=${ex} onEx=${accept} />`,
    reveal: () => html`<${RevealView} ex=${ex} again=${local.revealSeen} scratched=${local.scratched} onEx=${accept}
      onDone=${() => { writeFlag(hatchKey); set({ revealSeen: true, atFire: false }); window.scrollTo(0, 0); }} />`,
    pile: () => html`<${PileView} ex=${ex} reload=${reload} onTearing=${(on) => set({ tearing: on })} />`,
    scratch: () => html`<${Scratch} ex=${ex} onBack=${toFire}
      onDone=${() => { writeFlag(scratchKey); set({ scratched: true }); window.scrollTo(0, 0); }} />`,
    recipient: () => html`<${Recipient} ex=${ex} onEx=${accept} onBack=${toFire} />`,
    solo: () => html`<${SoloView} ex=${ex} card=${local.cardJustMade} />`,
  };
  return html`<div class="exchange">
    ${error && html`<p class="notice-soft" role="status">${t('Reconnecting…')}</p>`}
    ${views[step]()}
  </div>`;
}
