// Sharing (K3, C7): the QR code, the share pictures and the share bar, with fake hooks and a fake
// page. No network, no real share menu.
import {assert,fixture,handlers,content} from './frontend_harness.mjs';

const SAFARI='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const WECHAT='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40(0x18002831) NetType/WIFI Language/zh_CN';
const settle=async()=>{for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));};
const names=async f=>Promise.all(f.events.map(async body=>JSON.parse(await body.text()).name));
const copied=[];
const clipboard={writeText:async text=>{copied.push(text);}};

const f=fixture();
f.sandbox.window.isSecureContext=true;
f.sandbox.navigator.clipboard=clipboard;

// --- the QR code: uqr's squares, painted whole-pixel on paper ------------------------------------
const {qrSquares,drawQr}=await f.module('static/js/components/qr.js');
const {encode}=await f.module('static/js/vendor/uqr.js');
const link='https://corgift.test/c/abcdefghjk';
const rows=qrSquares(link);
assert.deepEqual(rows,encode(link,{ecc:'M',border:0}).data);
const rects=[];
f.ctx.fillRect=(...box)=>rects.push(box);
const cell=drawQr(f.ctx,link,10,20,252);
delete f.ctx.fillRect;
assert.equal(cell,Math.floor(252/(rows.length+8)));
assert.deepEqual(rects[0],[10,20,252,252],'the paper comes first');
assert.equal(rects.length-1,rows.flat().filter(Boolean).length,'one square per dark module');
const start=Math.floor((252-cell*(rows.length+8))/2)+cell*4;
assert.ok(rects.slice(1).every(([x,y,w,h])=>w===cell&&h===cell&&x>=10+start&&y>=20+start),'inside the quiet zone');

