// The organizer's reminder message for the group chat (S2). No names: nobody gets called out.
export function reminderText(ex, link, waitingCount) {
  if (waitingCount === 0) return `🐾 Everyone's in for "${ex.name}"! Names get drawn soon.\n${link}`;
  const who = waitingCount === 1 ? '1 of us still needs' : `${waitingCount} of us still need`;
  return `🐾 Corgift reminder for "${ex.name}": ${who} to finish joining (about 2 minutes) ` +
    `before we can draw names. Open in Safari or Chrome:\n${link}`;
}
