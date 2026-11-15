// Every call to our API. Adds the sign-in token and turns errors into ApiError
// {status, code, message}; the message is friendly and shown as it is.
import { getToken } from './auth.js';
import { parseSse } from './lib/sse.js';

export const GENERIC = 'Something went wrong on our side. Try again in a moment.';
const OFFLINE = "Can't reach Corgift. Check your connection and try again.";
const STREAM_LOST = 'Lofi lost the connection. Any finished round is saved below.';
const BUSY_WAIT_MS = 1000;   // one quiet retry when the server says BUSY
const LOFI_PATH = /\/(quiz|questions|rounds)(\/|$)/;   // calls that may spend a model call

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let onSignInNeeded = () => {};
export function setSignInHandler(fn) {
  onSignInNeeded = fn;
}

// Lofi answers in the page's language (lib/i18n.js sets <html lang> before the first render).
function pageLang() {
  return typeof document !== 'undefined' && document.documentElement.lang === 'zh-Hans' ? 'zh' : 'en';
}

async function headers(extra) {
  const out = { Accept: 'application/json', 'X-Lang': pageLang(), ...extra };
  const token = await getToken();
  if (token) out.Authorization = `Bearer ${token}`;
  return out;
}

async function toError(res) {
  let body = null;
  try {
    body = await res.json();
  } catch {
    // not JSON: use the status alone
  }
  if (res.status === 401) {
    onSignInNeeded();
    return new ApiError(401, 'SIGN_IN', 'Please sign in to keep going.');
  }
  const e = body && body.error;
  if (e && e.code) return new ApiError(res.status, e.code, e.message || GENERIC);
  if (res.status === 422) return new ApiError(422, 'VALIDATION', 'Something in the form needs another look.');
  return new ApiError(res.status, 'SERVER', GENERIC);
}

async function send(method, path, body, retried = false) {
  const init = { method, headers: await headers(body === undefined ? {} : { 'Content-Type': 'application/json' }) };
  if (body !== undefined) init.body = JSON.stringify(body);
  let res;
  try {
    res = await fetch(path, init);
  } catch {
    throw new ApiError(0, 'NETWORK', OFFLINE);
  }
  if (!res.ok) {
    const err = await toError(res);
    // One quiet retry on BUSY, but never for Lofi's calls: a model call may already be
    // paid for when the save failed, and the person can simply tap again.
    if (err.code === 'BUSY' && !retried && !LOFI_PATH.test(path)) {
      await wait(BUSY_WAIT_MS);
      return send(method, path, body, true);
    }
    throw err;
  }
  if (res.status === 204) return null;
  try {
    return await res.json();
  } catch {
    throw new ApiError(res.status, 'SERVER', GENERIC);
  }
}

// POST that answers with text/event-stream (gift rounds). EventSource can't send the token,
// so this reads the stream with fetch. Calls onEvent for each event; returns the done event's round.
async function stream(path, body, onEvent) {
  let res;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: await headers({ 'Content-Type': 'application/json', Accept: 'text/event-stream' }),
      body: JSON.stringify(body || {}),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', OFFLINE);
  }
  if (!res.ok) throw await toError(res);
  if (!res.body || !res.body.getReader) throw new ApiError(0, 'NETWORK', STREAM_LOST);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    let chunk;
    try {
      chunk = await reader.read();
    } catch {
      throw new ApiError(0, 'NETWORK', STREAM_LOST);
    }
    if (chunk.done) break;
    buffer += decoder.decode(chunk.value, { stream: true });
    const { events, rest } = parseSse(buffer);
    buffer = rest;
    for (const evt of events) {
      if (evt.type === 'error') throw new ApiError(200, evt.code || 'SERVER', evt.message || GENERIC);
      onEvent(evt);
      if (evt.type === 'done') {
        reader.cancel().catch(() => {});
        return evt.round;
      }
    }
  }
  throw new ApiError(0, 'STREAM_ENDED', STREAM_LOST);
}

export const api = {
  get: (path) => send('GET', path),
  post: (path, body) => send('POST', path, body ?? {}),
  put: (path, body) => send('PUT', path, body),
  patch: (path, body) => send('PATCH', path, body),
  del: (path) => send('DELETE', path),
  stream,
};
