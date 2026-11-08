import {fixture, handlers, content, assert} from './frontend_harness.mjs';

function attributes(node, name) {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(n=>attributes(n,name));
  const values=[];
  for(let i=0;i<(node.values||[]).length;i++) {
    if(node.strings[i].trimEnd().endsWith(name+'=')) values.push(node.values[i]);
    values.push(...attributes(node.values[i],name));
  }
  return values;
}
const f=fixture();
const {ScaleInput,MultiInput}=await f.module('static/js/pages/quizinputs.js');
const sent=[];
const props={q:{step:2,version:2,low_label:'Familiar',high_label:'New'},busy:false,
  onAnswer:(...args)=>sent.push(args)};
let view=f.render(ScaleInput,props);
assert.equal(handlers(view,'onChange').length,10);
assert.equal(attributes(view,'disabled').at(-1),true,'No rating is preselected');
assert.equal(attributes(view,'checked').filter(Boolean).length,0);
handlers(view,'onChange')[0]();
view=f.render(ScaleInput,props);
handlers(view).at(-1)();
assert.equal(sent.at(-1)[0],1);
handlers(view,'onChange')[9]();
view=f.render(ScaleInput,props);
handlers(view).at(-1)();
assert.equal(sent.at(-1)[0],10);
handlers(view)[0]();
view=f.render(ScaleInput,props);
assert.equal(attributes(view,'checked').filter(Boolean).length,0);
handlers(view).at(-1)();
assert.equal(sent.at(-1)[0],'depends');
assert(!content(view).includes('Level 0'));

f.reset();
const interests={q:{step:1,version:2,choices:['Games','Music','Making things'],max_choices:2},
  busy:false,onAnswer:props.onAnswer};
view=f.render(MultiInput,interests);
handlers(view)[0](); view=f.render(MultiInput,interests);
handlers(view)[1](); view=f.render(MultiInput,interests);
assert.equal(attributes(view,'disabled')[2],true);
handlers(view)[2](); view=f.render(MultiInput,interests);
handlers(view).at(-1)();
assert.deepEqual(Array.from(sent.at(-1)[0]),['Games','Music']);

f.reset();
const exclusions={q:{step:14,version:2,choices:['Scented things','No restrictions'],
  exclusive_choice:'No restrictions',allow_free_text:true},busy:false,onAnswer:props.onAnswer};
view=f.render(MultiInput,exclusions);
handlers(view)[0](); view=f.render(MultiInput,exclusions);
handlers(view)[1](); view=f.render(MultiInput,exclusions);
handlers(view).at(-1)();
assert.deepEqual(Array.from(sent.at(-1)[0]),['No restrictions']);
handlers(view,'onInput')[0]({target:{value:'wool'}});
view=f.render(MultiInput,exclusions); handlers(view).at(-1)();
assert.deepEqual(Array.from(sent.at(-1)[0]),['wool']);
console.log('Questionnaire controls: integer bounds, empty state, Depends, limits and exclusive exclusions passed.');
