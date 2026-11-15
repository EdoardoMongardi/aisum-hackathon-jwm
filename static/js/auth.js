// Google sign-in on AISUM's Firebase project (A1). The config comes from
// /api/firebase-config, never from this file. Pages read the state with useAuth().
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut as firebaseSignOut, onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js';
import { t } from './lib/i18n.js';

let auth = null;
let state = { ready: false, user: null, error: null };
const listeners = new Set();

function update(patch) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn(state));
}

function toUser(u) {
  const first = (u.displayName || u.email || '').split(/[\s@]/)[0];
  return { uid: u.uid, email: u.email || '', firstName: first || t('there') };
}

async function start() {
  try {
    const res = await fetch('/api/firebase-config');
    if (!res.ok) throw new Error(`config ${res.status}`);
    auth = getAuth(initializeApp(await res.json()));
    onAuthStateChanged(auth,
      (u) => update({ ready: true, user: u ? toUser(u) : null }),
      () => update({ ready: true, user: null, error: "Sign-in couldn't start. Refresh the page." }));
  } catch (e) {
    console.warn('[auth] start', e);
    update({ ready: true, error: "Sign-in couldn't load. Check your connection and refresh the page." });
  }
}
start();

export function authState() {
  return state;
}

export function onAuth(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function getToken() {
  return auth && auth.currentUser ? auth.currentUser.getIdToken() : null;
}

export class SignInError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;   // inapp | closed | domain | network | not-ready | other
  }
}

const IN_APP_CODES = ['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment',
  'auth/web-storage-unsupported'];
const CLOSED_CODES = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'];

// Worded at tap time, when the page's language is set. (The startup errors above can come before
// the Chinese words load, so app.js shows them through t().)
function explain(e) {
  const code = (e && e.code) || '';
  if (IN_APP_CODES.includes(code)) return new SignInError('inapp', t('This browser blocked the Google sign-in window.'));
  if (CLOSED_CODES.includes(code)) return new SignInError('closed', t('Sign-in was closed. Tap the button to try again.'));
  if (code === 'auth/unauthorized-domain') {
    return new SignInError('domain', t("Sign-in isn't allowed on {host} yet. Tell the Corgift team.", { host: window.location.host }));
  }
  if (code === 'auth/network-request-failed') return new SignInError('network', t('Sign-in needs a connection. Check it and try again.'));
  return new SignInError('other', t("Google sign-in didn't finish. Try again."));
}

// Call this as the FIRST thing in a tap handler: iPhone Safari blocks popups opened later.
export function signIn() {
  if (!auth) return Promise.reject(new SignInError('not-ready', t('Sign-in is still loading. Try again in a second.')));
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider).then(
    (result) => toUser(result.user),
    (e) => {
      console.warn('[auth] sign-in', e && e.code);
      throw explain(e);
    });
}

export function signOut() {
  return auth ? firebaseSignOut(auth) : Promise.resolve();
}
