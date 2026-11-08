// Splits a text/event-stream buffer into parsed JSON events. Pure, so node can test it.
// Returns the events and the unfinished tail to keep for the next chunk.
export function parseSse(buffer) {
  const blocks = buffer.replace(/\r\n/g, '\n').split('\n\n');
  const rest = blocks.pop();
  const events = [];
  for (const block of blocks) {
    const data = block.split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).replace(/^ /, ''))
      .join('\n');
    if (!data) continue;
    try {
      events.push(JSON.parse(data));
    } catch {
      // A broken event is skipped; the round's final "done" event still arrives.
    }
  }
  return { events, rest };
}
