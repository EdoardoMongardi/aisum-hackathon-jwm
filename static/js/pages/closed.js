// Friendly dead ends, each with "Start your own exchange" so the visit still counts.
import { html } from '../ui.js';
import { Screen } from './shared.js';

const TEXT = {
  not_found: ["We can't find this exchange",
    'The link may be cut off or mistyped. Ask for it again, or start your own.'],
  drawn: ['Names are already drawn',
    'This exchange has drawn names, so nobody else can join. Start your own in a minute.'],
  full: ['This exchange is full',
    'It already has 16 people, the most an exchange can have. Start one for your own group!'],
  removed: ["You're not in this exchange",
    "The organizer took you off this exchange. If that's a mistake, ask them. Or start your own."],
};

export function Closed({ why, name, children }) {
  const [title, body] = TEXT[why] || TEXT.not_found;
  return html`<${Screen} title=${title}>
    ${name && html`<p class="muted">${name}</p>`}
    <p>${body}</p>
    ${children}
  </${Screen}>`;
}
