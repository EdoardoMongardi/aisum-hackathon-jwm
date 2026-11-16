// Get my card: what Lofi offers under a shared Gift Personality card, and where the tap leads.
// No Preact and no page, so node can test it (tests/test_frontend.py).

// signedIn: someone is signed in. mine: their newest card (the `card` in GET /api/me/card's
// answer), undefined until it answers, null when they have none. cardId: the card on this page.
// 'get': Get my card. 'see': See my card. 'start': Start a gift exchange with this card.
// 'wait': still finding out.
export function cardAsk({ signedIn, mine, cardId }) {
  if (!signedIn) return 'get';
  if (mine === undefined) return 'wait';
  if (!mine) return 'get';
  return mine.card_id === cardId ? 'start' : 'see';
}

// Where Get my card goes: someone who turns out to have a card already goes to it, so nobody
// takes the quiz twice; anyone else gets their "just me" campfire, where the chat starts (or
// picks up where they left it).
export async function myCardPath(api, timezone) {
  const yours = await api.get('/api/me/card');
  if (yours) return `/c/${yours.card.card_id}`;
  const solo = await api.post('/api/me/solo', { timezone });
  return `/x/${solo.exchange_id}`;
}
