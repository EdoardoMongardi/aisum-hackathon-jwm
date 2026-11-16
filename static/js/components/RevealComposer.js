// The gift-day reveal picture (V2): the photo with the gift (it never leaves the phone) or the
// card art, who the giver was and their ticket, and a ticket stub whose QR code opens Corgift's
// home page. 'story' is 9:16, 'post' is 3:4.
import { html, useEffect, useMemo, useRef, useState } from '../ui.js';
import {
  COLORS, FONT, VOICE, canvasToBlob, coverDraw, fontsReady, freeCanvas, loadImage, roundRect, wrapText,
} from './canvasKit.js';
import { SIZES, drawWordmark, italicFor, loadQr, paintSky, paper, ticketStub } from './shareArt.js';
import { homeShareUrl } from './brand.js';
import { money, tierLabel, tierText } from './tiers.js';
import { ShareButton } from './ShareButton.js';
import { personaName, t } from '../lib/i18n.js';

const MAX_SIDE = 1600;
// Where things sit: the wordmark [x, baseline, align], the polaroid [centre x, top, width, height],
// the first line of words, and the stub [x, y, width, height].
const LAYOUT = {
  post: { mark: [72, 112, 'left'], frame: [540, 150, 700, 720], words: 940, stub: [64, 1150, 952, 250] },
  story: { mark: [540, 300, 'center'], frame: [540, 340, 700, 740], words: 1150, stub: [88, 1360, 904, 250] },
};
const TILT = 2 * Math.PI / 180;

export function resultLine(reveal) {
  const parts = [reveal.giver_first_name];
  if (reveal.tier) parts.push(tierLabel(reveal.tier));   // "🥈 Silver Corgi", or "🥈 银柯基" in Chinese
  // A giver who never picked a ticket has no amount (null): leave that part out.
  if (reveal.amount !== null && reveal.amount !== undefined) parts.push(money(reveal.amount));
  return parts.join(' · ');
}

// The ticket line on the picture: "Silver Corgi · $45", without the emoji.
export function ticketLine(reveal) {
  const parts = [];
  if (reveal.tier) parts.push(tierText(reveal.tier));
  if (reveal.amount !== null && reveal.amount !== undefined) parts.push(money(reveal.amount));
  return parts.filter(Boolean).join(' · ');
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

// The polaroid: the photo (or, without one, the card art captioned with the Gift Personality) on
// paper, tilted a little. With a photo, the card art sits as a small card on its corner.
function drawPolaroid(ctx, photo, art, card, [cx, top, w, h]) {
  const inset = 28;
  const pw = w - inset * 2;
  const ph = h - inset - 104;
  const picture = photo || art;
  ctx.save();
  ctx.translate(cx, top + h / 2);
  ctx.rotate(TILT);
  paper(ctx, -w / 2, -h / 2, w, h, 14);
  ctx.save();
  roundRect(ctx, -w / 2 + inset, -h / 2 + inset, pw, ph, 6);
  ctx.clip();
  if (picture) coverDraw(ctx, picture, -w / 2 + inset, -h / 2 + inset, pw, ph);
  else { ctx.fillStyle = COLORS.haze; ctx.fillRect(-w / 2 + inset, -h / 2 + inset, pw, ph); }
  ctx.restore();
  if (!photo) {
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.paperInkSoft;
    const caption = personaName(card.type, card.persona_name);
    ctx.font = `${italicFor(caption)}500 36px ${VOICE}`;
    wrapText(ctx, caption, 0, h / 2 - 40, w - 80, 40, 1);
  }
  ctx.restore();
  if (photo && art) {
    const mw = 180;
    const mh = 240;
    ctx.save();
    ctx.translate(cx - w / 2 + 70, top + h - 120);
    ctx.rotate(-6 * Math.PI / 180);
    paper(ctx, -mw / 2 - 8, -mh / 2 - 8, mw + 16, mh + 16, 18);
    ctx.save();
    roundRect(ctx, -mw / 2, -mh / 2, mw, mh, 12);
    ctx.clip();
    coverDraw(ctx, art, -mw / 2, -mh / 2, mw, mh);
    ctx.restore();
    ctx.restore();
  }
}

export async function composeReveal(kind, photo, card, reveal) {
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
    const art = await loadImage(card.image_url);
    const sticker = await loadImage('/static/img/lofi-sticker.webp');
    drawPolaroid(ctx, photo, art, card, L.frame);
    const [cx, top, w, h] = L.frame;
    if (sticker) ctx.drawImage(sticker, cx + w / 2 - 150, top + h - 250, 220, 220);

    const x = L.stub[0];
    const width = W - x * 2;
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.haze;
    ctx.font = `500 30px ${FONT}`;
    ctx.fillText(t('Lofi kept the secret until now'), x, L.words);
    ctx.fillStyle = COLORS.moonlight;
    ctx.font = `600 58px ${VOICE}`;
    const last = wrapText(ctx, t('{name} was my giver', { name: reveal.giver_first_name }), x, L.words + 70, width, 64, 2);
    const ticket = ticketLine(reveal);
    if (ticket) {
      ctx.fillStyle = COLORS.ember;
      ctx.font = `600 34px ${FONT}`;
      wrapText(ctx, ticket, x, last + 56, width, 40, 1);
    }
    const [sx, sy, sw, sh] = L.stub;
    await ticketStub(ctx, { x: sx, y: sy, w: sw, h: sh, url: homeShareUrl(),
      title: t('Start your own gift exchange'), sub: t('Scan to light a campfire with Lofi') });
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
  const [failed, setFailed] = useState(false);  // the drawing failed: Try again draws it anew
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [blobs, setBlobs] = useState({ key: null, story: null, post: null });
  const line = reveal ? resultLine(reveal) : '';
  const generation = useMemo(() => ({}), [photo, card && card.image_url, card && card.persona_name, line, attempt]);
  const outputs = blobs.key === generation ? blobs : { story: null, post: null };
  useEffect(() => () => { uploadRef.current += 1; if (photoRef.current) freeCanvas(photoRef.current); }, []);

  useEffect(() => {
    if (!card || !reveal) return undefined;
    let live = true;
    setError('');
    setFailed(false);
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
    })().catch(() => {
      if (!live) return;
      setError(t('We couldn’t make the picture.'));   // with Try again beside it, and Skip photo above
      setFailed(true);
    }).finally(() => { if (snapshot) freeCanvas(snapshot); });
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

  function tryAgain() {
    setAttempt((n) => n + 1);
  }

  function skipPhoto() {
    uploadRef.current += 1;
    setAttempt((n) => n + 1);                  // draws anew, without a photo, even if there was none
    if (photoRef.current) freeCanvas(photoRef.current);
    photoRef.current = null;
    setPhoto(null);
    setError('');
    setBusy(false);
  }

  if (!card || !reveal) return null;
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
      ${error ? html`<p class="composer__error" role="alert">${error}${failed
        ? html` <button type="button" class="btn-link" onClick=${tryAgain}>${t('Try again')}</button>` : null}</p>` : null}
      <div class="composer__outputs">
        <div class="composer__output">
          <h3>${t('Story (9:16)')}</h3>
          <${ShareButton} blob=${outputs.story} filename="corgift-reveal-story.jpg" kind="reveal" />
        </div>
        <div class="composer__output">
          <h3>${t('Post (3:4)')}</h3>
          <${ShareButton} blob=${outputs.post} filename="corgift-reveal-post.jpg" kind="reveal" />
        </div>
      </div>
    </section>`;
}
