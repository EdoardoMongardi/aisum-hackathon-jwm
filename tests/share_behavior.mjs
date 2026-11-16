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

// --- the card picture: both sizes, the name, Lofi's line and the stub -------------------------------
const card={card_id:'abcdefghjk',type:'academic_weapon',persona_name:'Academic Weapon',
  image_url:'/static/img/personas/academic_weapon.webp',personal_line:'One chapter ahead',mbti:'INTJ',zodiac:'Leo'};
const {renderCardImage}=await f.module('static/js/components/cardImage.js');
f.text.length=0;
assert.equal((await renderCardImage(card,'post')).type,'image/jpeg');
assert.equal((await renderCardImage(card,'story')).type,'image/jpeg');
assert.deepEqual(f.outputs.slice(-2),[[1080,1440],[1080,1920]]);
assert.ok(f.canvases.every(canvas=>canvas.width===0&&canvas.height===0),'every canvas is freed');
assert.ok(f.text.includes('Academic Weapon'));
assert.ok(f.text.some(line=>line.startsWith('“One chapter ahead')));
assert.ok(f.text.includes("What's your Gift Personality?"));
assert.ok(f.text.includes('MY GIFT PERSONALITY'),'the story has its kicker');
const drawnAt=[];                     // for each square painted, how many pictures were made by then
f.ctx.fillRect=()=>drawnAt.push(f.outputs.length);
const madeBefore=f.outputs.length;
await renderCardImage(card,'post');
await settle();
delete f.ctx.fillRect;
assert.ok(drawnAt.length>100,'the QR code is painted');
assert.ok(drawnAt.every(n=>n===madeBefore),'every square goes on before the picture is made');

// --- the invite picture: only what the public invitation shows ---------------------------------
const {renderInviteImage,budgetWords,inviteFacts}=await f.module('static/js/components/inviteImage.js');
const invite={exchange_id:'mnpqrstuvw',name:'Dorm 7 Secret Santa',organizer_first_name:'Mia',occasion_label:'Christmas',
  gift_day:'2026-12-12',budget:{mode:'lucky',floor:20,ladders:null,classic_amount:null},
  member_first_names:['Mia','SECRETNAME'],member_count:3};
f.text.length=0;
await renderInviteImage(invite,'post');
await renderInviteImage(invite,'story');
assert.deepEqual(f.outputs.slice(-2),[[1080,1440],[1080,1920]]);
assert.ok(f.canvases.every(canvas=>canvas.width===0&&canvas.height===0));
assert.ok(f.text.includes('Mia invites you to'));
assert.ok(f.text.includes('Dorm 7 Secret Santa'));
assert.ok(f.text.includes('From $20'));
assert.ok(f.text.includes('3 friends by the fire'));
assert.ok(f.text.includes('Scan to join the campfire'));
assert.ok(!f.text.some(line=>line.includes('SECRETNAME')),'never anyone but the host');
assert.equal(budgetWords({mode:'classic',classic_amount:30}),'$30 each');
assert.equal(inviteFacts({...invite,member_count:0}).at(-1),'Be the first by the fire');
assert.equal(inviteFacts({...invite,member_count:1}).at(-1),'1 friend by the fire');
const inviteSquares=[];
f.ctx.fillRect=()=>inviteSquares.push(f.outputs.length);
const invitesBefore=f.outputs.length;
await renderInviteImage(invite,'post');
await settle();
delete f.ctx.fillRect;
assert.ok(inviteSquares.length>100 && inviteSquares.every(n=>n===invitesBefore),'its QR code goes on before the picture is made');

// --- the share bar on a phone (iPhone Safari) ----------------------------------------------------
const {ShareBar}=await f.module('static/js/components/ShareBar.js');
const post=new Blob(['post'],{type:'image/jpeg'});
const story=new Blob(['story'],{type:'image/jpeg'});
const url='https://corgift.test/c/abcdefghjk';
const bar=(props={})=>f.render(ShareBar,{kind:'card',url,pictures:{post,story},...props});
const SEND=0,STORY=1,PICTURE=2,COPY=3;
const shared=[];
f.sandbox.navigator.userAgent=SAFARI;
f.sandbox.navigator.canShare=()=>true;
f.sandbox.navigator.share=async data=>{shared.push(data);};

await handlers(bar())[SEND]();
assert.deepEqual(Object.keys(shared.at(-1)),['url'],'Send link shares the link alone');
assert.equal(shared.at(-1).url,url);

await handlers(bar())[PICTURE]();
assert.deepEqual(Object.keys(shared.at(-1)),['files'],'Picture shares the picture alone');
assert.equal(shared.at(-1).files[0].name,'corgift-card.jpg');

await handlers(bar())[STORY]();
assert.equal(copied.at(-1),url,'IG Story copies the link for the Link sticker');
assert.deepEqual(Object.keys(shared.at(-1)),['files']);
assert.equal(shared.at(-1).files[0].name,'corgift-card-story.jpg');
assert.match(content(bar()),/add a Link sticker and paste it/);
assert.deepEqual(await names(f),['card_link_shared','card_shared','card_story_shared']);

f.sandbox.navigator.share=async()=>{const e=new Error('closed');e.name='AbortError';throw e;};
const quiet=f.events.length;
await handlers(bar())[SEND]();
assert.equal(f.events.length,quiet,'closing the share menu says and sends nothing');
assert.equal(content(bar()).includes('Link copied'),false);

// No share menu on this phone: Send link copies, Picture shows full size to press and hold.
delete f.sandbox.navigator.share;
await handlers(bar())[SEND]();
assert.equal(copied.at(-1),url);
assert.match(content(bar()),/Link copied. Paste it in any chat./);
await handlers(bar())[PICTURE]();
assert.match(content(bar()),/Press and hold the picture to save or send it./);

// Copy blocked: the link shows, to copy by hand.
f.sandbox.navigator.clipboard={writeText:async()=>{throw new Error('blocked');}};
await handlers(bar())[COPY]();
assert.match(content(bar()),/Copy is blocked here/);
f.sandbox.navigator.clipboard=clipboard;

// Inside WeChat: never the share menu; the link is copied with WeChat's own way to send a page.
f.sandbox.navigator.userAgent=WECHAT;
f.sandbox.navigator.share=async data=>{shared.push(data);};
const before=shared.length;
await handlers(bar())[SEND]();
assert.equal(shared.length,before);
assert.match(content(bar()),/tap ··· at the top right/);
f.sandbox.navigator.userAgent=SAFARI;

// Still drawing, then a failed drawing with Try again.
assert.match(content(bar({pictures:{post:null,story:null}})),/Getting your pictures ready/);
let retried=0;
const failed=bar({pictures:{post:null,story:null},error:'We couldn’t make the picture.',onRetry:()=>{retried++;}});
handlers(failed)[COPY+1]();
assert.equal(retried,1);

// Pictures that can't come (the invitation didn't load): no "Getting your pictures ready…" forever.
const none=content(bar({pictures:{post:null,story:null},drawing:false}));
assert.equal(none.includes('Getting your pictures ready'),false);
assert.match(none,/Send link works in WeChat/);

// --- the share bar on a laptop: pictures download --------------------------------------------------
const g=fixture();
g.sandbox.window.isSecureContext=true;
g.sandbox.navigator.clipboard=clipboard;
const {ShareBar:Desk}=await g.module('static/js/components/ShareBar.js',{'../lib/pointer.js':{MOUSE:true}});
const desk=(props={})=>g.render(Desk,{kind:'invite',url,pictures:{post,story},message:'Join us!',...props});
await handlers(desk())[PICTURE]();
assert.equal(g.downloads.length,1);
await handlers(desk())[STORY]();
assert.equal(g.downloads.length,2);
assert.match(content(desk()),/add a Link sticker/);
await handlers(desk())[COPY+1]();
assert.equal(copied.at(-1),'Join us!');
assert.match(content(desk()),/Invite message copied./);
assert.deepEqual(await names(g),['invite_picture_saved']);
// A laptop with a share menu (Safari on a Mac, Chrome or Edge on Windows): the pictures still
// download, and Send link still opens the menu.
const deskShared=[];
g.sandbox.navigator.canShare=()=>true;
g.sandbox.navigator.share=async data=>{deskShared.push(data);};
await handlers(desk())[PICTURE]();
await handlers(desk())[STORY]();
assert.equal(g.downloads.length,4);
assert.deepEqual(deskShared,[]);
await handlers(desk())[SEND]();
assert.deepEqual(Object.keys(deskShared.at(-1)),['url']);

// --- the card's share bar draws both pictures, one after the other ---------------------------------
const h=fixture();
const {CardShare}=await h.module('static/js/components/CardShare.js');
h.render(CardShare,{card});h.flush();await settle();
const drawn=h.render(CardShare,{card});
const pictures=drawn.values.find(value=>value&&typeof value==='object'&&'post' in value&&'story' in value);
assert.ok(pictures.post instanceof Blob&&pictures.story instanceof Blob);
assert.deepEqual(h.outputs,[[1080,1440],[1080,1920]],'Picture first, then the story');

// --- the invite's share bar: quiet where the page's ember button is something else, and no
// pictures promised when the invitation didn't load ------------------------------------------------
const prop=(node,name)=>node.values[node.strings.findIndex(s=>s.trimEnd().endsWith(name+'='))];
const m=fixture();
const {InviteShare}=await m.module('static/js/components/InviteShare.js');
let inviteBar=m.render(InviteShare,{exchangeId:'mnpqrstuvw',invite:null,quiet:true,failed:true});
assert.equal(prop(inviteBar,'quiet'),true);
assert.equal(prop(inviteBar,'drawing'),false);
inviteBar=m.render(InviteShare,{exchangeId:'mnpqrstuvw',invite:null});
assert.equal(prop(inviteBar,'quiet'),false);
assert.equal(prop(inviteBar,'drawing'),true);

// --- right after lighting a campfire: if the invitation doesn't load, its share bar knows --------
const named=(name)=>({[name]:function(){}})[name];
let reachable=false;
const n=fixture();
const {InviteScreen}=await n.module('static/js/pages/invite.js',{
  '../api.js':{api:{get:async()=>{if(!reachable)throw new Error('offline');return invite;}}},
  '../router.js':{navigate(){}},
  '../components/index.js':{InviteShare:named('InviteShare')},
  './shared.js':{ErrorBox:named('ErrorBox')},
  './campfire.js':{DeskHead:named('DeskHead'),NightHead:named('NightHead'),Says:named('Says')},
});
const created={exchange_id:'mnpqrstuvw',invite_text:'Join us!'};
n.render(InviteScreen,{created,takesPart:true});n.flush();await settle();
let lit=n.render(InviteScreen,{created,takesPart:true});
assert.equal(prop(lit,'failed'),true);
reachable=true;
prop(lit,'onRetry')();                // the error box's Try again
await settle();
lit=n.render(InviteScreen,{created,takesPart:true});
assert.equal(prop(lit,'failed'),false);

