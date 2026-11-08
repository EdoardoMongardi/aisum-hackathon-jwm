// Funnel events (M1): an event name and, if any, the exchange id. Never anything personal.
// Uses sendBeacon so it still arrives when the page is closing. Never breaks the page.
export function track(name, exchangeId) {
  try {
    const body = JSON.stringify(exchangeId ? { name, exchange_id: exchangeId } : { name });
    const blob = new Blob([body], { type: 'application/json' });
    if (navigator.sendBeacon && navigator.sendBeacon('/api/events', blob)) return;
    fetch('/api/events', {
      method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' },
    }).catch(() => {});
  } catch {
    // tracking is optional
  }
}
