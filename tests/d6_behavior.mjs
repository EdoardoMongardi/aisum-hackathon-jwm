import {assert,fixture,handlers,content} from './frontend_harness.mjs';
const f=fixture();
f.ui.useMemo=(factory,deps)=>{
  const [memo,set]=f.ui.useState(()=>({deps,value:factory()}));
  if(deps.some((value,index)=>value!==memo.deps[index])) {
    const next={deps,value:factory()};set(next);return next.value;
  }
  return memo.value;
};
let closed=0,failDrawing=0;
f.sandbox.createImageBitmap=async()=>({width:6400,height:4800,close(){closed++;}});
f.sandbox.window.createImageBitmap=f.sandbox.createImageBitmap;
const kit={COLORS:{},FONT:'Inter',VOICE:'Fraunces',fontsReady:async()=>{},loadImage:async()=>({width:900,height:1200}),
  freeCanvas:canvas=>{canvas.width=0;canvas.height=0;},roundRect(){},coverDraw(){},
  wrapText:(_ctx,_text,_x,y)=>y,
  canvasToBlob:async canvas=>{if(failDrawing>0){failDrawing-=1;throw new Error('offline');}
    f.outputs.push([canvas.width,canvas.height]);return new Blob(['picture'],{type:'image/jpeg'});}};
const overrides={
  './canvasKit.js':kit,'./brand.js':{SHARE_HOST:'',homeShareUrl:()=>'https://corgift.test/'},
  './tiers.js':{money:amount=>'$'+amount,tierLabel:tier=>tier,tierText:tier=>tier},
  './ShareButton.js':{ShareButton:()=>null},
};
const {resultLine,decodePhoto,composeReveal,RevealComposer}=await f.module('static/js/components/RevealComposer.js',overrides);
assert.equal(resultLine({giver_first_name:'Ana',amount:null}),'Ana');
assert.equal(resultLine({giver_first_name:'Ana',tier:'silver',amount:45}),'Ana · silver · $45');
const photo=await decodePhoto(new Blob(['local photo']));
assert.deepEqual([photo.width,photo.height],[1600,1200]);assert.equal(closed,1);
const card={persona_name:'Academic Weapon',image_url:'/static/img/personas/academic_weapon.webp'};
await composeReveal('story',photo,card,{giver_first_name:'Ana',amount:null});
await composeReveal('post',null,card,{giver_first_name:'Ana',amount:45});
assert.deepEqual(f.outputs,[[1080,1920],[1080,1440]]);
assert.ok(f.canvases.slice(1).every(canvas=>canvas.width===0&&canvas.height===0));
const original=f.sandbox.document.createElement;
f.sandbox.document.createElement=kind=>{const canvas=original(kind);canvas.getContext=()=>null;return canvas;};
await assert.rejects(()=>decodePhoto(new Blob(['local photo'])),/could not read/);
assert.equal(closed,2);assert.equal(f.canvases.at(-1).width,0);
await assert.rejects(()=>composeReveal('post',null,card,{giver_first_name:'Ana'}),/Canvas is unavailable/);
assert.equal(f.canvases.at(-1).width,0);

// Simulate stable memo dependencies and verify a prop change cannot expose an old JPEG.
f.sandbox.document.createElement=original;
f.reset();

const blobs=node=>{
  if(node instanceof Blob)return [node];
  if(Array.isArray(node))return node.flatMap(blobs);
  return node&&typeof node==='object'?(node.values||[]).flatMap(blobs):[];
};
const props={card,reveal:{giver_first_name:'Ana',amount:45}};
f.render(RevealComposer,props);f.flush();
for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve));
assert.equal(blobs(f.render(RevealComposer,props)).length,2);
assert.equal(blobs(f.render(RevealComposer,{card,reveal:{giver_first_name:'Ben',amount:25}})).length,0);

// The reveal picture's QR code (it loads with the first picture) goes on before the picture is made.
const squares=[];
f.ctx.fillRect=()=>squares.push(f.outputs.length);
const before=f.outputs.length;
await composeReveal('post',null,card,{giver_first_name:'Ana',amount:45});
for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));
delete f.ctx.fillRect;
assert.ok(squares.length>100 && squares.every(n=>n===before),'every square goes on before the picture is made');

// A picture that fails to draw (say the QR code library didn't load) can be drawn again.
f.reset();
failDrawing=1;
const cleo={card,reveal:{giver_first_name:'Cleo',amount:30}};
const turns=async()=>{for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));};
f.render(RevealComposer,cleo);f.flush();await turns();
let composer=f.render(RevealComposer,cleo);
assert.match(content(composer),/We couldn’t make the picture/);
assert.equal(blobs(composer).length,0);
handlers(composer).find(fn=>fn.name==='tryAgain')();
f.render(RevealComposer,cleo);f.flush();await turns();
composer=f.render(RevealComposer,cleo);
assert.equal(blobs(composer).length,2,'Try again draws both pictures');
assert.equal(content(composer).includes('We couldn’t make the picture'),false);

