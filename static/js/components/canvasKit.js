// The drawing kit for share pictures. Colors and fonts are fixed, so a picture looks the same on
// every phone, dark mode or not: the Moon & Ember colors of static/css/theme.css.
export const COLORS = {
  midnight: '#0D1130', dusk: '#171E4C', moonlight: '#F2F0FA', haze: '#B3B8DE',
  ember: '#FFB547', ribbon: '#E5545B', ribbonDeep: '#B8323C',
  paper: '#FFFCF6', paperLine: '#E6DDCC', paperInk: '#1D1830', paperInkSoft: '#5A556E',
};
// Chinese letters come from the Chinese fonts after the Latin ones; English text never reaches them.
const CJK_FONTS = '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei"';
export const FONT = `"Instrument Sans", ${CJK_FONTS}, system-ui, sans-serif`;   // the interface
export const VOICE = `"Fraunces", ${CJK_FONTS}, Georgia, serif`;               // names, titles, Lofi

// Waits for the picture fonts (at most 1.5 s), so pictures don't use a fallback font.
export async function fontsReady() {
  if (!document.fonts || !document.fonts.load) return;
  const load = Promise.all([
    document.fonts.load('600 64px Fraunces'),
    document.fonts.load('italic 500 36px Fraunces'),
    document.fonts.load('500 30px "Instrument Sans"'),
    document.fonts.load('600 30px "Instrument Sans"'),
  ]);
  let timer;
  await Promise.race([load, new Promise((r) => { timer = setTimeout(r, 1500); })])
    .catch(() => {}).finally(() => clearTimeout(timer));
}

// Loads one of our own images. Images from other sites would block saving the picture.
export async function loadImage(src) {
  if (typeof src !== 'string' || !src.startsWith('/static/')) return null;
  const resolved = new URL(src, location.origin);
  if (resolved.origin !== location.origin || !resolved.pathname.startsWith('/static/')) return null;
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  let timer;
  try {
    await Promise.race([img.decode(), new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Image loading timed out')), 8000);
    })]);
    return img;
  } catch {
    img.src = '';
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Draws an image to fill the box, cropping the edges (like CSS object-fit: cover).
export function coverDraw(ctx, img, x, y, w, h) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Chinese has no spaces and may break between any two characters, so each Chinese character is a
// piece of its own, glued to the one before. A closing mark (，。！？” and the like) never starts a
// line: it hangs at the end of the line before.
const CJK = '\u3000-\u303f\u3400-\u9fff\uf900-\ufaff\uff00-\uffef';
const PIECE = new RegExp(`[${CJK}]|[^${CJK}]+`, 'g');
const NO_START = /^[，。！？、；：）》」』”’…—～]/;

function pieces(text) {
  const out = [];   // [piece, glued]: a glued piece follows the one before without a space
  for (const word of String(text || '').split(/\s+/).filter(Boolean)) {
    word.match(PIECE).forEach((piece, i) => out.push([piece, i > 0]));
  }
  return out;
}

// Draws text in lines that fit maxWidth, at most maxLines (the last one ends with …).
// Returns the baseline of the last line drawn.
export function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const lines = [];
  let line = '';
  for (const [word, glued] of pieces(text)) {
    const next = line ? `${line}${glued ? '' : ' '}${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || (line && glued && NO_START.test(word))) { line = next; continue; }
    if (line) { lines.push(line); line = ''; }
    for (const char of Array.from(word)) {
      if (line && ctx.measureText(line + char).width > maxWidth) { lines.push(line); line = ''; }
      line += char;
    }
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, maxLines);
  if (lines.length > maxLines && shown.length) {
    let last = shown[shown.length - 1];
    while (last && ctx.measureText(last + '…').width > maxWidth) last = Array.from(last).slice(0, -1).join('');
    shown[shown.length - 1] = last + '…';
  }
  shown.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
  return y + (Math.max(shown.length, 1) - 1) * lineHeight;
}

export function canvasToBlob(canvas, type = 'image/jpeg', quality = 0.9) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), type, quality);
  });
}

// Frees a canvas's memory right away (phones have little).
export function freeCanvas(canvas) {
  canvas.width = 0;
  canvas.height = 0;
}
