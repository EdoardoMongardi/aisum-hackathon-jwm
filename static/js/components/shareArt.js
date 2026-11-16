// What every share picture has in common, in the Moon & Ember look of the link previews
// (static/img/og): the night sky, the Corgift wordmark, paper keepsakes, and the ticket stub that
// carries the picture's link as a QR code.
// Sizes: 'post' is 3:4 (the Picture button), 'story' is 9:16 (IG Story). A story keeps its top
// 250 px and bottom 270 px free of words: Instagram draws its own bars there.
import { COLORS, FONT, VOICE, roundRect, wrapText } from './canvasKit.js';
import { SHARE_HOST } from './brand.js';

export const SIZES = { post: [1080, 1440], story: [1080, 1920] };

// The same stars on every picture: [x, y, radius, opacity], with x and y from 0 to 1.
const STARS = (() => {
  let seed = 7;
  const next = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  return Array.from({ length: 70 }, () => [next(), next() * 0.8, 0.8 + next() * 1.8, 0.25 + next() * 0.55]);
})();

export function paintSky(ctx, w, h) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, COLORS.midnight);
  sky.addColorStop(1, COLORS.dusk);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = COLORS.moonlight;
  for (const [x, y, r, a] of STARS) {
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(x * w, y * h, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const glow = ctx.createRadialGradient(w / 2, h * 1.05, 0, w / 2, h * 1.05, w * 0.85);   // the fire's warmth
  glow.addColorStop(0, 'rgba(255, 160, 56, 0.30)');
  glow.addColorStop(1, 'rgba(255, 160, 56, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
}

// "Corgift" with an ember for the dot of its i, like the app's header. y is the baseline.
export function drawWordmark(ctx, x, y, size, align = 'left', color = COLORS.moonlight) {
  const word = 'Corgıft';                     // a dotless ı: the ember is its dot
  ctx.font = `600 ${size}px ${VOICE}`;
  const left = align === 'center' ? x - ctx.measureText(word).width / 2 : x;
  ctx.textAlign = 'left';
  ctx.fillStyle = color;
  ctx.fillText(word, left, y);
  const dotX = left + ctx.measureText('Corg').width + ctx.measureText('ı').width / 2;
  ctx.fillStyle = COLORS.ember;
  ctx.beginPath();
  ctx.arc(dotX, y - size * 0.74, size * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

// Italic for Latin words only: Chinese has no italic, and a slanted fallback font looks broken.
export const italicFor = (text) => (/[\u3400-\u9fff]/.test(String(text || '')) ? '' : 'italic ');

// A paper keepsake: cream, rounded, with a soft shadow on the sky.
export function paper(ctx, x, y, w, h, r) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 24;
  ctx.fillStyle = COLORS.paper;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.restore();
}

// How many lines text takes in the current font (at most maxLines), without drawing it.
export function lineCount(ctx, text, maxWidth, maxLines) {
  const dry = { measureText: (s) => ctx.measureText(s), fillText() {} };
  return wrapText(dry, text, 0, 0, maxWidth, 1, maxLines) + 1;
}

// The ticket stub at the foot of every picture: paper with a notch in each side, the link as a QR
// code on the left, and on the right a line in Fraunces with a smaller line under it.
// The QR code library (qr.js and uqr) loads with the first picture, not with every page: every page
// loads the components index, and most never draw a picture. Each picture starts it early, beside
// its fonts and art; a failed load is forgotten, so drawing again tries again.
let qr = null;
export function loadQr() {
  if (!qr) qr = import('./qr.js').catch((e) => { qr = null; throw e; });
  return qr;
}

export async function ticketStub(ctx, { x, y, w, h, url, title, sub }) {
  const { drawQr } = await loadQr();
  paper(ctx, x, y, w, h, 28);
  ctx.save();                                 // a notch bitten out of each side, inside the paper only
  roundRect(ctx, x, y, w, h, 28);
  ctx.clip();
  ctx.fillStyle = COLORS.dusk;
  for (const nx of [x, x + w]) {
    ctx.beginPath();
    ctx.arc(nx, y + h / 2, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const pad = 20;
  const code = h - pad * 2;
  drawQr(ctx, url, x + pad, y + pad, code, { ink: COLORS.paperInk, paper: COLORS.paper });
  const tx = x + pad + code + 40;
  ctx.strokeStyle = COLORS.paperLine;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(tx - 20, y + 28);
  ctx.lineTo(tx - 20, y + h - 28);
  ctx.stroke();
  ctx.setLineDash([]);
  const width = x + w - 36 - tx;
  ctx.font = `600 44px ${VOICE}`;
  const titleLines = lineCount(ctx, title, width, 2);
  ctx.font = `500 28px ${FONT}`;
  const subLines = lineCount(ctx, sub, width, 2);
  // From the top of the title to the bottom of the last line: ascent, lines, gaps, descent.
  const block = 38 + (titleLines - 1) * 52 + 46 + (subLines - 1) * 36 + 8 + (SHARE_HOST ? 42 : 0);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.paperInk;
  ctx.font = `600 44px ${VOICE}`;
  let base = wrapText(ctx, title, tx, y + (h - block) / 2 + 38, width, 52, 2);
  ctx.fillStyle = COLORS.paperInkSoft;
  ctx.font = `500 28px ${FONT}`;
  base = wrapText(ctx, sub, tx, base + 46, width, 36, 2);
  if (SHARE_HOST) {                            // a short address people can type (brand.js)
    ctx.fillStyle = COLORS.paperInk;
    ctx.font = `600 28px ${FONT}`;
    ctx.fillText(SHARE_HOST, tx, base + 42);
  }
}
