// Small hooks shared by the pages.
import { useEffect, useRef, useState } from '../ui.js';
import { api } from '../api.js';
import { authState, onAuth } from '../auth.js';

// {ready, user: {uid, email, firstName} | null, error}
export function useAuth() {
  const [state, setState] = useState(authState());
  useEffect(() => {
    setState(authState());
    return onAuth(setState);
  }, []);
  return state;
}

const MAX_DELAY_MS = 60000;

// Runs load() now, then every `ms` while the page is visible. When load throws, waits twice
// as long each time (up to 60 s). Restarts at once when the page comes back into view.
export function usePolling(load, ms, deps) {
  const latest = useRef(load);
  latest.current = load;
  useEffect(() => {
    let stopped = false;
    let running = false;
    let timer = null;
    let delay = ms;
    const schedule = () => {
      if (!stopped && !timer) timer = setTimeout(tick, delay);
    };
    async function tick() {
      timer = null;
      if (stopped || running || document.visibilityState === 'hidden') return;
      running = true;
      try {
        await latest.current();
        delay = ms;
      } catch {
        delay = Math.min(delay * 2, MAX_DELAY_MS);
      }
      running = false;
      schedule();
    }
    const wake = () => {
      if (document.visibilityState !== 'visible') return;
      clearTimeout(timer);
      timer = null;
      delay = ms;
      tick();
    };
    tick();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('pageshow', wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('pageshow', wake);
    };
  }, deps);
}

let metaRequest = null;

// GET /api/meta once per page load (personas, occasions, limits).
export function useMeta() {
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!metaRequest) {
      metaRequest = api.get('/api/meta').catch((e) => {
        metaRequest = null;
        throw e;
      });
    }
    let live = true;
    metaRequest.then((m) => live && setMeta(m), (e) => live && setError(e));
    return () => {
      live = false;
    };
  }, []);
  return { meta, error };
}

export function personaFor(meta, key) {
  return (meta && meta.personas.find((p) => p.key === key)) || null;
}

// Browser storage can throw in private mode; these never do.
export function readFlag(key) {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function writeFlag(key) {
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // Private mode: the flag lasts until the page closes, which is fine.
  }
}
