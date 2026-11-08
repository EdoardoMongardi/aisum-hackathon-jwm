// Fixed colors for saved pictures (the same as theme.css), so a picture looks
// the same on every phone, dark mode or not.
export const COLORS = {
  bg: '#FAF8F5', surface: '#FFFFFF', ink: '#242423', inkSoft: '#5F5E59',
  accent: '#B94735', corgiSoft: '#F9D9B8', line: '#E5E2DC',
};
export const FONT = '"Inter", ui-rounded, system-ui, sans-serif';

// Waits for the heading font (at most 1.5 s), so pictures don't use a fallback font.
export async function fontsReady() {
  if (!document.fonts || !document.fonts.load) return;
  const load = Promise.all([document.fonts.load('700 64px Inter'), document.fonts.load('600 36px Inter')]);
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

// Draws text in lines that fit maxWidth, at most maxLines (the last one ends with …).
// Returns the baseline of the last line drawn.
export function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) { line = next; continue; }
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
