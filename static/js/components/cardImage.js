import { useEffect, useState } from '../ui.js';
import { personaName, t, zodiacName } from '../lib/i18n.js';
import {
  COLORS, FONT, canvasToBlob, coverDraw, fontsReady, freeCanvas, loadImage, roundRect, wrapText,
} from './canvasKit.js';
import { SITE_NAME, siteHost } from './brand.js';

const W = 1080;
const H = 1440;
const PAD = 56;
const ART_H = 800;

function drawBadges(ctx, badges, cx, y) {
  ctx.font = `600 32px ${FONT}`;
  const padX = 24;
  const gap = 16;
  const h = 52;
  const widths = badges.map((b) => ctx.measureText(b).width + padX * 2);
  let x = cx - (widths.reduce((a, b) => a + b, 0) + gap * (badges.length - 1)) / 2;
  badges.forEach((b, i) => {
    ctx.fillStyle = COLORS.corgiSoft;
    roundRect(ctx, x, y - 38, widths[i], h, h / 2);
    ctx.fill();
    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = 'center';
    ctx.fillText(b, x + widths[i] / 2, y);
    x += widths[i] + gap;
  });
}

// The card as a JPEG Blob. `card` is a SharedCardOut or CardOut.
export async function renderCardImage(card) {
  await fontsReady();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) { freeCanvas(canvas); throw new Error('Canvas is unavailable'); }
  try {
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, W, H);

    const art = await loadImage(card.image_url);
    ctx.save();
    roundRect(ctx, PAD, PAD, W - 2 * PAD, ART_H, 44);
    ctx.clip();
    if (art) {
      coverDraw(ctx, art, PAD, PAD, W - 2 * PAD, ART_H);
    } else {
      ctx.fillStyle = COLORS.corgiSoft;
      ctx.fillRect(PAD, PAD, W - 2 * PAD, ART_H);
    }
    ctx.restore();

    const cx = W / 2;
    ctx.textAlign = 'center';
    let y = PAD + ART_H + 64;
    ctx.fillStyle = COLORS.inkSoft;
    ctx.font = `600 32px ${FONT}`;
    ctx.fillText(t('MY GIFT PERSONALITY'), cx, y);
    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 68px ${FONT}`;
    const name = personaName(card.type, card.persona_name);
    y = wrapText(ctx, name, cx, y + 80, W - 2 * PAD, 76, 2);
    if (name !== card.persona_name) {   // a Chinese card keeps the English name, small, under it
      ctx.fillStyle = COLORS.inkSoft;
      ctx.font = `600 30px ${FONT}`;
      y = wrapText(ctx, card.persona_name, cx, y + 50, W - 2 * PAD, 36, 1);
    }
    const badges = [card.mbti, card.zodiac && zodiacName(card.zodiac)].filter(Boolean);
    if (badges.length) {
      y += 70;
      drawBadges(ctx, badges, cx, y);
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.ink;
    ctx.font = `500 38px ${FONT}`;
    wrapText(ctx, `“${card.personal_line}”`, cx, y + 80, W - 2 * PAD - 40, 50, 3);
    ctx.fillStyle = COLORS.accent;
    ctx.font = `700 34px ${FONT}`;
    ctx.fillText(`${SITE_NAME} · ${siteHost()}`, cx, H - PAD);

    return await canvasToBlob(canvas);
  } finally {
    freeCanvas(canvas);
  }
}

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
