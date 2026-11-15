import { html, useEffect, useMemo, useRef, useState } from '../ui.js';
import {
  COLORS, FONT, canvasToBlob, coverDraw, fontsReady, freeCanvas, loadImage, roundRect, wrapText,
} from './canvasKit.js';
import { SITE_NAME, siteHost } from './brand.js';
import { money, tierLabel } from './tiers.js';
import { ShareButton } from './ShareButton.js';
import { personaName, t } from '../lib/i18n.js';

const MAX_SIDE = 1600;
const SIZES = { story: [1080, 1920], post: [1080, 1440] };
const PAD = 60;

export function resultLine(reveal) {
  const parts = [reveal.giver_first_name];
  if (reveal.tier) parts.push(tierLabel(reveal.tier));   // "🥈 Silver Corgi", or "🥈 银柯基" in Chinese
  // A giver who never picked a ticket has no amount (null): leave that part out.
  if (reveal.amount !== null && reveal.amount !== undefined) parts.push(money(reveal.amount));
  return parts.join(' · ');
}

// The photo as a canvas at most 1600 px on its longer side, or null if this browser can't read it.
export async function decodePhoto(file) {
  let source = null;
  let cleanup = () => {};
  if (window.createImageBitmap) {
    try {
      const bitmap = await createImageBitmap(file);
      source = bitmap;
      cleanup = () => bitmap.close();
    } catch {
      source = null;
    }
  }
  if (!source) {
    const href = URL.createObjectURL(file);
    const img = new Image();
    img.src = href;
    try {
      await img.decode();
      source = img;
    } catch {
      source = null;
    }
    cleanup = () => URL.revokeObjectURL(href);
  }
  if (!source) {
    cleanup();
    return null;
  }
  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  try {
    const context = canvas.getContext('2d');
    if (!context || !w || !h) throw new Error('This browser could not read the photo');
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  } catch (error) {
    freeCanvas(canvas);
    throw error;
  } finally {
    cleanup();
  }
}

export async function composeReveal(kind, photo, card, reveal) {
  await fontsReady();
  const [W, H] = SIZES[kind];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) { freeCanvas(canvas); throw new Error('Canvas is unavailable'); }
  try {
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, W, H);

    const art = await loadImage(card.image_url);
    const sticker = await loadImage('/static/img/lofi-sticker.webp');
    const boxW = W - 2 * PAD;
    const boxH = kind === 'story' ? 1180 : 860;

    // Top: the photo, or the card art when there is no photo.
    ctx.save();
    roundRect(ctx, PAD, PAD, boxW, boxH, 40);
    ctx.clip();
    if (photo) coverDraw(ctx, photo, PAD, PAD, boxW, boxH);
    else if (art) coverDraw(ctx, art, PAD, PAD, boxW, boxH);
    else { ctx.fillStyle = COLORS.corgiSoft; ctx.fillRect(PAD, PAD, boxW, boxH); }
    ctx.restore();

    let y = PAD + boxH + 70;
    // With a photo, the card art sits as a small card on the photo's bottom-left corner.
    if (photo && art) {
      const tw = 240;
      const th = 320;
      const tx = PAD + 30;
      const ty = PAD + boxH - th + 60;
      ctx.fillStyle = COLORS.surface;
      roundRect(ctx, tx - 8, ty - 8, tw + 16, th + 16, 24);
      ctx.fill();
      ctx.save();
      roundRect(ctx, tx, ty, tw, th, 18);
      ctx.clip();
      coverDraw(ctx, art, tx, ty, tw, th);
      ctx.restore();
      y += 60;
    }
    if (sticker) ctx.drawImage(sticker, W - PAD - 260, PAD + boxH - 200, 260, 260);

    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.inkSoft;
    ctx.font = `600 36px ${FONT}`;
    ctx.fillText(t('My Corgift reveal'), PAD, y);
    ctx.fillStyle = COLORS.ink;
    ctx.font = `700 64px ${FONT}`;
    y = wrapText(ctx, resultLine(reveal), PAD, y + 80, boxW, 76, 2);
    ctx.fillStyle = COLORS.inkSoft;
    ctx.font = `600 40px ${FONT}`;
    wrapText(ctx, personaName(card.type, card.persona_name), PAD, y + 60, boxW, 50, 1);
    ctx.fillStyle = COLORS.accent;
    ctx.font = `700 34px ${FONT}`;
    ctx.fillText(`${SITE_NAME} · ${siteHost()}`, PAD, H - PAD);

    return await canvasToBlob(canvas);
  } finally {
    freeCanvas(canvas);
  }
}

export function RevealComposer({ card, reveal }) {
  const photoRef = useRef(null);
  const uploadRef = useRef(0);
  const [photo, setPhoto] = useState(null);     // a small canvas that stays on the phone
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [blobs, setBlobs] = useState({ key: null, story: null, post: null });
  const line = reveal ? resultLine(reveal) : '';
  const generation = useMemo(() => ({}), [photo, card && card.image_url, card && card.persona_name, line]);
  const outputs = blobs.key === generation ? blobs : { story: null, post: null };
  useEffect(() => () => { uploadRef.current += 1; if (photoRef.current) freeCanvas(photoRef.current); }, []);

  useEffect(() => {
    if (!card || !reveal) return undefined;
    let live = true;
    setError('');
    const snapshot = photo ? document.createElement('canvas') : null;

    setBlobs({ key: generation, story: null, post: null });
    (async () => {
      if (snapshot) {
        snapshot.width = photo.width; snapshot.height = photo.height;
        const context = snapshot.getContext('2d');
        if (!context) throw new Error('Canvas is unavailable');
        context.drawImage(photo, 0, 0);
      }
      const story = await composeReveal('story', snapshot, card, reveal);   // one at a time
      if (!live) return;
      setBlobs((b) => ({ ...b, key: generation, story }));
      const post = await composeReveal('post', snapshot, card, reveal);
      if (live) setBlobs((b) => ({ ...b, key: generation, post }));
    })().catch(() => { if (live) setError(t('We couldn’t make the picture. Try again, or skip the photo.')); }).finally(() => { if (snapshot) freeCanvas(snapshot); });
    return () => { live = false; };
  }, [generation]);

  async function onFile(e) {
    const input = e.currentTarget;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    const revision = ++uploadRef.current;
    setError('');
    setBusy(true);
    try {
      if (file.size > 32 * 1024 * 1024) throw new Error('Photo is too large. Choose a photo under 32 MB, or skip it.');
      const canvas = await decodePhoto(file);
      if (revision !== uploadRef.current) { if (canvas) freeCanvas(canvas); return; }
      if (!canvas) throw new Error('This photo type does not work here. Pick a JPEG or PNG, or skip the photo.');
      if (photoRef.current) freeCanvas(photoRef.current);
      photoRef.current = canvas;
      setPhoto(canvas);
    } catch (e) {
      if (revision === uploadRef.current) setError(t(e.message || 'We could not read that photo. Try another, or skip it.'));
    } finally {
      if (revision === uploadRef.current) setBusy(false);
    }
  }

  function skipPhoto() {
    uploadRef.current += 1;
    if (photoRef.current) freeCanvas(photoRef.current);
    photoRef.current = null;
    setPhoto(null);
    setError('');
    setBusy(false);
  }

  if (!card || !reveal) return null;
  const text = t('My Corgift reveal: {line} 🐾', { line });
  return html`
    <section class="composer">
      <h2>${t('Make your reveal picture')}</h2>
      <p class="composer__note">${t('Add a photo with your gift if you like. It stays on your phone and is never uploaded.')}</p>
      <div class="composer__actions">
        <label class="btn btn--primary">
          ${photo ? t('Change photo') : t('Add a photo')}
          <input type="file" accept="image/*" class="sr-only" onChange=${onFile} />
        </label>
        ${photo || error ? html`<button type="button" class="btn btn--ghost" onClick=${skipPhoto}>${t('Skip photo')}</button>` : null}
      </div>
      ${busy ? html`<p class="composer__note" aria-live="polite">${t('Reading your photo…')}</p>` : null}
      ${error ? html`<p class="composer__error" role="alert">${error}</p>` : null}
      <div class="composer__outputs">
        <div class="composer__output">
          <h3>${t('Story (9:16)')}</h3>
          <${ShareButton} blob=${outputs.story} text=${text} filename="corgift-reveal-story.jpg" kind="reveal" />
        </div>
        <div class="composer__output">
          <h3>${t('Post (3:4)')}</h3>
          <${ShareButton} blob=${outputs.post} text=${text} filename="corgift-reveal-post.jpg" kind="reveal" />
        </div>
      </div>
    </section>`;
}
