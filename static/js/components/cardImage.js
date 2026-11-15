// The Gift Personality card as a picture (K3): the paper card on the night sky, and a ticket stub
// whose QR code opens the card's page. 'post' is 3:4 (Picture), 'story' is 9:16 (IG Story).
import { useEffect, useState } from '../ui.js';
import { personaName, t, zodiacName } from '../lib/i18n.js';
import {
  COLORS, FONT, VOICE, canvasToBlob, coverDraw, fontsReady, freeCanvas, loadImage, roundRect, wrapText,
} from './canvasKit.js';
import { SIZES, drawWordmark, italicFor, paintSky, paper, ticketStub } from './shareArt.js';
import { cardShareUrl } from './brand.js';

// Where things sit: the wordmark [x, baseline, align], a kicker's baseline (story only), the card
// [centre x, top, width, height] and the stub [x, y, width, height].
const LAYOUT = {
  post: { mark: [72, 112, 'left'], card: [540, 150, 680, 880], stub: [64, 1080, 952, 292] },
  story: { mark: [540, 300, 'center'], kicker: 360, card: [540, 400, 700, 900], stub: [88, 1340, 904, 292] },
};
const TILT = -2.5 * Math.PI / 180;

// MBTI and star sign as outlined pills, left to right. Returns the pills' bottom edge.
function drawBadges(ctx, badges, left, top, s) {
  ctx.font = `600 ${19 * s}px ${FONT}`;
  const h = 38 * s;
  let x = left;
  ctx.textAlign = 'center';
  for (const badge of badges) {
    const text = String(badge).toUpperCase();
    const w = ctx.measureText(text).width + 30 * s;
    ctx.strokeStyle = COLORS.paperLine;
    ctx.lineWidth = 2 * s;
    roundRect(ctx, x, top, w, h, h / 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.paperInkSoft;
    ctx.fillText(text, x + w / 2, top + h * 0.66);
    x += w + 10 * s;
  }
  ctx.textAlign = 'left';
  return top + h;
}

// The paper card, drawn around its centre and tilted a little, like the card on screen: the art,
// the name (a Chinese card keeps the English name small under it), the badges, Lofi's line, and
// the foot with the wordmark.
function drawCard(ctx, card, art, [cx, top, w, h]) {
  const s = w / 680;
  const x = -w / 2;
  const y = -h / 2;
  const pad = 22 * s;
  const artH = 420 * s;
  ctx.save();
  ctx.translate(cx, top + h / 2);
  ctx.rotate(TILT);
  paper(ctx, x, y, w, h, 34 * s);
  ctx.save();
  roundRect(ctx, x + pad, y + pad, w - 2 * pad, artH, 24 * s);
  ctx.clip();
  if (art) coverDraw(ctx, art, x + pad, y + pad, w - 2 * pad, artH);
  else { ctx.fillStyle = COLORS.haze; ctx.fillRect(x + pad, y + pad, w - 2 * pad, artH); }
  ctx.restore();

  const left = x + pad + 10 * s;
  const width = w - 2 * pad - 20 * s;
  const en = card.persona_name || t('Gift Personality');
  const name = personaName(card.type, en);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.paperInk;
  ctx.font = `600 ${54 * s}px ${VOICE}`;
  let cursor = wrapText(ctx, name, left, y + pad + artH + 64 * s, width, 60 * s, 2);
  if (name !== en) {
    ctx.fillStyle = COLORS.paperInkSoft;
    ctx.font = `600 ${20 * s}px ${FONT}`;
    cursor = wrapText(ctx, en.toUpperCase(), left, cursor + 34 * s, width, 26 * s, 1);
  }
  const badges = [card.mbti, card.zodiac && zodiacName(card.zodiac)].filter(Boolean);
  if (badges.length) cursor = drawBadges(ctx, badges, left, cursor + 30 * s, s);
  const footTop = y + h - 74 * s;
  if (card.personal_line) {
    const first = cursor + 58 * s;
    const room = Math.floor((footTop - 18 * s - first) / (42 * s)) + 1;   // lines that fit above the foot
    if (room > 0) {
      ctx.fillStyle = COLORS.paperInk;
      ctx.font = `${italicFor(card.personal_line)}500 ${32 * s}px ${VOICE}`;
      wrapText(ctx, `“${card.personal_line}”`, left, first, width, 42 * s, Math.min(3, room));
    }
  }
  ctx.strokeStyle = COLORS.paperLine;
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(x + pad, footTop);
  ctx.lineTo(x + w - pad, footTop);
  ctx.stroke();
  drawWordmark(ctx, left, y + h - 30 * s, 28 * s, 'left', COLORS.paperInk);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.paperInkSoft;
  ctx.font = `600 ${17 * s}px ${FONT}`;
  ctx.fillText(t('GIFT PERSONALITY'), x + w - pad - 10 * s, y + h - 34 * s);
  ctx.restore();
}

// The card as a JPEG Blob. `card` is a SharedCardOut or CardOut.
export async function renderCardImage(card, kind = 'post') {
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
    if (L.kicker) {
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.haze;
      ctx.font = `600 26px ${FONT}`;
      ctx.fillText(t('MY GIFT PERSONALITY'), W / 2, L.kicker);
    }
    drawCard(ctx, card, await loadImage(card.image_url), L.card);
    const [x, y, w, h] = L.stub;
    ticketStub(ctx, { x, y, w, h, url: cardShareUrl(card),
      title: t("What's your Gift Personality?"), sub: t('Scan and chat with Lofi to find out') });
    return await canvasToBlob(canvas);
  } finally {
    freeCanvas(canvas);
  }
}

// The old CardShare still uses this hook; Task 9 removes it with the old CardShare.
// Prepare before a share tap, with an explicit failure state and retry action.
export function useCardImage(card) {
  const [state, setState] = useState({ blob: null, error: '' });
  const [attempt, setAttempt] = useState(0);
  const key = card ? JSON.stringify([card.card_id, card.type, card.image_url,
    card.persona_name, card.personal_line, card.mbti, card.zodiac]) : '';
  useEffect(() => {
    let live = true;
    setState({ blob: null, error: '', key });
    if (card) {
      renderCardImage(card).then((blob) => {
        if (live) setState({ blob, error: '', key });
      }).catch(() => {
        if (live) setState({ blob: null, error: t('We couldn’t prepare your picture. Try again, or copy the link.'), key });
      });
    }
    return () => { live = false; };
  }, [key, attempt]);
  return { ...state, blob: state.key === key ? state.blob : null, retry: () => setAttempt((n) => n + 1) };
}

export function useCardBlob(card) {
  return useCardImage(card).blob;
}
