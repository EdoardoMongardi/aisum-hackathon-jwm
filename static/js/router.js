// Path routing with history.pushState. No Preact here, so node can test matchRoute.
const ID = '([a-z0-9]{4,40})';
const ROUTES = [
  ['landing', /^\/$/],
  ['create', /^\/new\/?$/],
  ['exchange', new RegExp(`^/x/${ID}/?$`)],
  ['card', new RegExp(`^/c/${ID}/?$`)],
];
const listeners = new Set();

export function matchRoute(path) {
  const clean = (path || '/').split(/[?#]/)[0];
  for (const [name, re] of ROUTES) {
    const found = clean.match(re);
    if (found) return { name, id: found[1] || null };
  }
  return { name: 'not_found', id: null };
}

export function currentPath() {
  return window.location.pathname;
}

export function navigate(path, { replace = false } = {}) {
  if (replace) window.history.replaceState(null, '', path);
  else window.history.pushState(null, '', path);
  window.scrollTo(0, 0);
  listeners.forEach((fn) => fn(currentPath()));
}

// Calls fn(path) on every route change; returns a function that stops listening.
export function onRouteChange(fn) {
  const onPop = () => fn(currentPath());
  listeners.add(fn);
  window.addEventListener('popstate', onPop);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('popstate', onPop);
  };
}
