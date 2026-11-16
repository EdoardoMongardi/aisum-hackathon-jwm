// Corgift's single-page app: header, the page for the current path, the notice line.
// Pages load on demand, so the first screen only downloads what it shows (A5).
import { html, render, useEffect, useState } from './ui.js';
import { currentPath, matchRoute, onRouteChange } from './router.js';
import { setSignInHandler } from './api.js';
import { signOut } from './auth.js';
import { useAuth } from './pages/hooks.js';
import { ErrorBoundary, Link, Loading, Screen, Wordmark } from './pages/shared.js';
import { SignInButton } from './pages/signin.js';
import { NoticeLine } from './pages/notice.js';
import { OfflineBanner } from './pages/offline.js';
import { WrapUpBanner } from './pages/wrapup.js';
import { startLang, t } from './lib/i18n.js';

const FULL_SCREEN = ['landing', 'exchange', 'create'];

const PAGES = {
  landing: () => import('./pages/landing.js').then((m) => m.LandingPage),
  create: () => import('./pages/create.js').then((m) => m.CreatePage),
  exchange: () => import('./pages/exchange.js').then((m) => m.ExchangePage),
  card: () => import('./pages/cardpage.js').then((m) => m.CardPage),
};

function LazyPage({ route }) {
  const auth = useAuth();
  const [Page, setPage] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setPage(null);
    setFailed(false);
    const loader = PAGES[route.name];
    if (loader) loader().then((P) => live && setPage(() => P), () => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [route.name]);
  if (!PAGES[route.name]) {
    return html`<${Screen} title=${t('Nothing here')}><p>${t("This link doesn't go anywhere.")}</p></${Screen}>`;
  }
  if (failed) {
    return html`<${Screen} title=${t("This page didn't load")} startOwn=${false}>
      <p>${t('Check your connection, then refresh.')}</p>
      <button class="btn btn-primary" onClick=${() => window.location.reload()}>${t('Refresh')}</button>
    </${Screen}>`;
  }
  if (!Page) return html`<${Loading} />`;
  return html`<${Page} key=${`${route.id || route.name}:${auth.user ? auth.user.uid : "signed-out"}`} id=${route.id} />`;
}

function Header({ auth }) {
  return html`<header class="top">
    <${Link} href="/" class="wordmark"><${Wordmark} /></${Link}>
    ${auth.user && html`<span class="who">${auth.user.firstName}
      ${' '}<button class="btn-link" onClick=${() => signOut()}>${t('Sign out')}</button></span>`}
  </header>`;
}

// Exchange pages stay out of search results; the landing page doesn't.
function setRobots(hidden) {
  let tag = document.querySelector('meta[name="robots"]');
  if (!tag) {
    tag = document.createElement('meta');
    tag.name = 'robots';
    document.head.appendChild(tag);
  }
  tag.content = hidden ? 'noindex' : 'all';
}

function App() {
  const auth = useAuth();
  const [path, setPath] = useState(currentPath());
  const [needSignIn, setNeedSignIn] = useState(false);
  useEffect(() => onRouteChange(setPath), []);
  useEffect(() => setSignInHandler(() => setNeedSignIn(true)), []);
  useEffect(() => setNeedSignIn(false), [auth.user]);
  const route = matchRoute(path);
  useEffect(() => setRobots(route.name !== 'landing'), [route.name]);
  // The campfire pages draw their own header, and show the notice where people type.
  const bare = FULL_SCREEN.includes(route.name) && !needSignIn;
  return html`<div class=${bare ? 'page page--bare' : 'page'}>
    ${!bare && html`<${Header} auth=${auth} />`}
    <${OfflineBanner} />
    <${WrapUpBanner} />
    ${auth.error && html`<p class="error" role="alert">${t(auth.error)}</p>`}
    <main>
      <${ErrorBoundary} key=${path}>
        ${needSignIn
          ? html`<${Screen} title=${t('Please sign in')} startOwn=${false}>
              <p>${t('Your sign-in ended. Sign in again to keep going.')}</p><${SignInButton} />
            </${Screen}>`
          : html`<${LazyPage} route=${route} />`}
      </${ErrorBoundary}>
    </main>
    ${!bare && html`<footer class="foot"><${NoticeLine} /></footer>`}
  </div>`;
}

// The language comes first, so the first screen is already in the right words.
startLang().finally(() => {
  render(html`<${App} />`, document.getElementById('app'));
  const boot = document.getElementById('boot');
  if (boot) boot.remove();
});
