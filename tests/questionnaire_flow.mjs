import {fixture, assert} from './frontend_harness.mjs';

function values(node, name) {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(child => values(child, name));
  const found = [];
  for (let i = 0; i < (node.values || []).length; i++) {
    if (node.strings[i].trimEnd().endsWith(name + '=')) found.push(node.values[i]);
    found.push(...values(node.values[i], name));
  }
  return found;
}
const f = fixture();
f.sandbox.window.scrollTo = () => {};
const requests = [], cards = [], events = [], changes = [];
const placeholder = () => null;
const {Quiz} = await f.module('static/js/pages/quiz.js', {
  '../api.js': {api: {post(path, body) {
    return new Promise((resolve, reject) => requests.push({path, body, resolve, reject}));
  }}},
  '../components/track.js': {track: (...event) => events.push(event)},
  './shared.js': {ErrorBox: placeholder, Loading: placeholder},
  './quizinputs.js': {QuizInput: placeholder},
  './chat.js': {ChatShell: placeholder},
  './vote.js': {BudgetQuestion: placeholder},
});
const ex = {exchange_id: 'ex1', budget: {mode: 'lucky'}, me: {vote: null}};
const props = {ex, onDone: card => cards.push(card), onEx: value => changes.push(value)};
const question = {step: 5, version: 2, total: 15, estimated_minutes: 5,
  kind: 'text', text: 'What makes an object worth keeping?'};
let view = f.render(Quiz, props);
f.flush();
assert.equal(requests.length, 1);
assert.equal(requests[0].body.version, 2);
requests[0].resolve({question});
await Promise.resolve();
view = f.render(Quiz, props);
f.flush();
const answer = values(view, 'onAnswer')[0];
const first = answer('A small handmade mug', 'A small handmade mug');
await answer('Duplicate tap', 'Duplicate tap');
assert.equal(requests.length, 2, 'Only one save may be in flight');
view = f.render(Quiz, props);
assert.equal(values(view, 'q')[0].step, 5, 'Keep the input mounted during save');
assert.equal(values(view, 'busy').at(-1), true);
assert.equal(requests[1].body.answer, 'A small handmade mug');
requests[1].reject(new Error('Temporary network failure'));
await first;
view = f.render(Quiz, props);
assert.equal(values(view, 'q')[0].step, 5);
assert.equal(values(view, 'busy').at(-1), false);
assert.equal(values(view, 'error')[0].message, 'Temporary network failure');
const retry = values(view, 'onAnswer')[0]('A small handmade mug', 'A small handmade mug');
assert.equal(requests.length, 3);
requests[2].resolve({question: {...question, step: 15, kind: 'date'}});
await retry;
view = f.render(Quiz, props);
assert.equal(values(view, 'inChat')[0], true, 'The existing budget component runs before the date');
values(view, 'onSaved')[0]({...ex, me: {vote: {chill: true}}});
assert.equal(changes.length, 1);
props.ex = changes[0];
view = f.render(Quiz, props);
const finish = values(view, 'onAnswer')[0](null, 'Keep the group date');
requests[3].resolve({card: {card_id: 'fixture-card'}});
await finish;
assert.equal(cards[0].card_id, 'fixture-card');
assert.equal(events[0][0], 'quiz_finished');
assert.equal(requests[3].body.version, 2);

f.reset();
requests.length = 0;
view = f.render(Quiz, props);
f.flush();
requests[0].resolve({question: {...question, step: 3, version: 1, total: 8}});
await Promise.resolve();
view = f.render(Quiz, props);
const legacy = values(view, 'onAnswer')[0]('Chill', 'Chill');
assert.equal(requests[1].body.version, 1, 'A resumed legacy quiz sends its own version');
requests[1].resolve({question: {...question, step: 4, version: 1, total: 8}});
await legacy;
console.log('Questionnaire flow: retry, input retention, duplicate taps, budget handoff, card completion and legacy version passed.');
