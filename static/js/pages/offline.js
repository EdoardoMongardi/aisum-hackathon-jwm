// A thin banner while the phone is offline, so failed taps make sense.
import { html, useEffect, useState } from '../ui.js';
import { t } from '../lib/i18n.js';

export function OfflineBanner() {
  const [offline, setOffline] = useState(navigator.onLine === false);
  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  if (!offline) return null;
  return html`<p class="offline" role="status">${t("You're offline. Corgift catches up when you're back.")}</p>`;
}
