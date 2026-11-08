// Which occasions to offer. A preset whose date is today can't be a gift day (it must be
// tomorrow or later), so it's hidden. Custom has no date and is always offered.
export function pickableOccasions(occasions, today) {
  return occasions.filter((o) => o.key === 'custom' || (o.suggested_gift_day && o.suggested_gift_day > today));
}

export function nextOccasion(occasions, today) {
  const upcoming = pickableOccasions(occasions, today)
    .filter((o) => o.key !== 'custom')
    .sort((a, b) => (a.suggested_gift_day < b.suggested_gift_day ? -1 : 1));
  return upcoming[0] || null;
}
