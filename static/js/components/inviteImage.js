// The invite as a picture (C7): the campfire with Lofi, a paper invitation with a wax seal, and a
// ticket stub whose QR code opens the invite. 'post' is 3:4 (Picture), 'story' is 9:16 (IG Story).
// It shows only what the public invitation shows (src/routes/cards.py invite_preview): the host's
// first name and never anyone else's, even though the invite data lists the other first names.
import { isZh, t, tn } from '../lib/i18n.js';
import { formatDay } from '../lib/dates.js';
import { occasionShort } from '../lib/occasions.js';
import {
  COLORS, FONT, VOICE, canvasToBlob, coverDraw, fontsReady, freeCanvas, loadImage, roundRect, wrapText,
} from './canvasKit.js';
import { SIZES, drawWordmark, loadQr, paintSky, paper, ticketStub } from './shareArt.js';
import { inviteShareUrl } from './brand.js';

const SCENE = '/static/img/campfire/scene-wave.jpg';   // Lofi waving by the fire
// Where things sit: the wordmark [x, baseline, align], the art, the invitation and the stub
// as [x, y, width, height].
const LAYOUT = {
  post: { mark: [72, 112, 'left'], art: [64, 150, 952, 430], card: [64, 550, 952, 480], stub: [64, 1080, 952, 292] },
  story: { mark: [540, 300, 'center'], art: [88, 350, 904, 470], card: [88, 780, 904, 510], stub: [88, 1340, 904, 292] },
};

// The invitation's budget words: "From $20" or "$30 each" (as the link preview says them).
export function budgetWords(budget) {
  if (!budget) return '';
  if (budget.mode === 'lucky' && budget.floor !== null && budget.floor !== undefined) {
    return t('From ${floor}', { floor: budget.floor });
  }
  if (budget.mode === 'classic' && budget.classic_amount !== null && budget.classic_amount !== undefined) {
    return t('${amount} each', { amount: budget.classic_amount });
  }
  return '';
}

// One line each: the occasion and gift day, the budget, and how many are in.
export function inviteFacts(invite) {
  const day = t('Gift day {day}', { day: formatDay(invite.gift_day) });
  const people = invite.member_count
    ? tn(invite.member_count, '{n} friend by the fire', '{n} friends by the fire')
    : t('Be the first by the fire');
  return [`${occasionShort(invite.occasion_label)} · ${day}`, budgetWords(invite.budget), people].filter(Boolean);
}

// The wax seal on the invitation, with a paw pressed into it.
function drawSeal(ctx, cx, cy, r) {
  ctx.save();
  ctx.fillStyle = COLORS.ribbonDeep;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.ribbon;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.ribbonDeep;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.16, r * 0.24, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [dx, dy] of [[-0.3, -0.12], [-0.11, -0.3], [0.11, -0.3], [0.3, -0.12]]) {
    ctx.beginPath();
    ctx.arc(cx + dx * r, cy + dy * r, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// invite: the public invitation (PreviewOut or ExchangeOut). Returns a JPEG Blob.
export async function renderInviteImage(invite, kind = 'post') {
  loadQr().catch(() => {});                  // starts now; ticketStub waits for it
  await fontsReady();
  const [W, H] = SIZES[kind];
  const L = LAYOUT[kind];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) { freeCanvas(canvas); throw new Error('Canvas is unavailable'); }
  try {
    paintSky(ctx, W, H);
    drawWordmark(ctx, L.mark[0], L.mark[1], kind === 'story' ? 58 : 50, L.mark[2]);
    const [ax, ay, aw, ah] = L.art;
    const scene = await loadImage(SCENE);
    ctx.save();
    roundRect(ctx, ax, ay, aw, ah, 36);
    ctx.clip();
    if (scene) coverDraw(ctx, scene, ax, ay, aw, ah);
    else { ctx.fillStyle = COLORS.dusk; ctx.fillRect(ax, ay, aw, ah); }
    ctx.restore();

    const [px, py, pw, ph] = L.card;
    paper(ctx, px, py, pw, ph, 32);
    const left = px + 48;
    const host = (invite.organizer_first_name || '').trim() || t('A friend');
    // In Chinese a Latin name keeps a space before 邀请 ("Mia 邀请你加入"); a Chinese one doesn't.
    const spaced = isZh() && /[0-9A-Za-z.]$/.test(host) ? `${host} ` : host;
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.paperInkSoft;
    ctx.font = `500 32px ${FONT}`;
    wrapText(ctx, t('{host} invites you to', { host: spaced }), left, py + 76, pw - 96, 40, 1);
    ctx.fillStyle = COLORS.paperInk;
    ctx.font = `600 70px ${VOICE}`;
    let cursor = wrapText(ctx, invite.name, left, py + 160, pw - 96, 78, 2) + 24;
    ctx.font = `500 32px ${FONT}`;
    for (const fact of inviteFacts(invite)) {
      cursor += 52;
      ctx.fillStyle = COLORS.ember;
      ctx.beginPath();
      ctx.arc(left + 7, cursor - 11, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.paperInk;
      wrapText(ctx, fact, left + 28, cursor, pw - 96 - 28 - 110, 40, 1);   // clear of the seal
    }
    drawSeal(ctx, px + pw - 96, py + ph - 92, 58);

    const [x, y, w, h] = L.stub;
    await ticketStub(ctx, { x, y, w, h, url: inviteShareUrl(invite.exchange_id),
      title: t('Scan to join the campfire'), sub: t('Lofi runs the gift swap') });
    return await canvasToBlob(canvas);
  } finally {
    freeCanvas(canvas);
  }
}
