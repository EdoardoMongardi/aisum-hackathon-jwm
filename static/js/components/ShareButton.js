import { html, useEffect, useMemo, useState } from '../ui.js';
import { track } from './track.js';
import { MOUSE } from '../lib/pointer.js';
import { t } from '../lib/i18n.js';

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Some in-app browsers block the clipboard API; the old way still works there.
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    area.remove();
    return ok;
  }
}

function download(href, filename) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function ShareButton({ blob, url, text, filename = 'corgift.jpg', kind = 'card' }) {
  const [msg, setMsg] = useState('');
  const [previewState, setPreview] = useState(null);
  const preview = previewState && previewState.blob === blob ? previewState.href : null;

  useEffect(() => {
    if (!blob) { setPreview(null); return undefined; }
    const href = URL.createObjectURL(blob);
    setPreview({ blob, href });
    return () => URL.revokeObjectURL(href);
  }, [blob]);

  const file = useMemo(
    () => (blob ? new File([blob], filename, { type: blob.type || 'image/jpeg' }) : null),
    [blob, filename]);

  // Runs straight from the tap: no slow work before navigator.share (iOS needs that).
  async function onShare() {
    setMsg('');
    const message = url ? `${text} ${url}` : text;
    try {
      if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: message });
        setMsg(t('Shared!'));
        track(kind === 'reveal' ? 'reveal_picture_shared' : 'card_shared');
        return;
      }
      if (!preview) throw new Error('Picture is not ready');
      download(preview, filename);
      setMsg(t('Saved to your downloads.'));
      track(kind === 'reveal' ? 'reveal_picture_saved' : 'card_saved');
    } catch (e) {
      if (e && e.name === 'AbortError') return;   // they closed the share sheet
      setMsg(MOUSE ? t('Sharing didn’t work here. Right-click the picture below to save it.')
        : t('Sharing didn’t work here. Press and hold the picture below to save it.'));
    }
  }

  async function onCopy() {
    setMsg((await copyText(url)) ? t('Link copied.') : t('Copy this link: {url}', { url }));
  }

  return html`
    <div class="share">
      <button type="button" class="btn btn--primary" disabled=${!blob} onClick=${onShare}>
        ${blob ? t('Save or share') : t('Getting your picture ready…')}</button>
      ${url ? html`<button type="button" class="btn btn--ghost" onClick=${onCopy}>${t('Copy link')}</button>` : null}
      <p class="share__msg" aria-live="polite">${msg}</p>
      ${preview
        ? html`<figure class="share__preview">
            <img src=${preview} alt=${t('Your picture, ready to save')} />
            <figcaption>${MOUSE ? t('Or right-click the picture to save it.') : t('Or press and hold the picture to save it.')}</figcaption>
          </figure>`
        : null}
    </div>`;
}
