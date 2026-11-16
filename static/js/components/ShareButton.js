// The reveal picture's Share button (V2). It shares the picture alone (apps keep only one part
// when they get a picture and text together), or saves it where the phone has no share menu. The
// picture's QR code is its link. The card and the invite use ShareBar.js instead.
import { html, useEffect, useMemo, useState } from '../ui.js';
import { track } from './track.js';
import { MOUSE } from '../lib/pointer.js';
import { t } from '../lib/i18n.js';
import { shareFile } from '../lib/clipboard.js';

function download(href, filename) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function ShareButton({ blob, filename = 'corgift.jpg', kind = 'card' }) {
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

  // Runs straight from the tap: nothing slow before the share menu opens (iPhones need that).
  async function onShare() {
    setMsg('');
    const result = file ? await shareFile(file) : 'unsupported';
    if (result === 'cancelled') return;      // they closed the share menu
    if (result === 'shared') {
      setMsg(t('Shared!'));
      track(kind === 'reveal' ? 'reveal_picture_shared' : 'card_shared');
      return;
    }
    if (result === 'unsupported' && preview) {
      download(preview, filename);
      setMsg(t('Saved to your downloads.'));
      track(kind === 'reveal' ? 'reveal_picture_saved' : 'card_saved');
      return;
    }
    setMsg(MOUSE ? t('Sharing didn’t work here. Right-click the picture below to save it.')
      : t('Sharing didn’t work here. Press and hold the picture below to save it.'));
  }

  return html`
    <div class="share">
      <button type="button" class="btn btn--primary" disabled=${!blob} onClick=${onShare}>
        ${blob ? t('Save or share') : t('Getting your picture ready…')}</button>
      <p class="share__msg" aria-live="polite">${msg}</p>
      ${preview
        ? html`<figure class="share__preview">
            <img src=${preview} alt=${t('Your picture, ready to save')} />
            <figcaption>${MOUSE ? t('Or right-click the picture to save it.') : t('Or press and hold the picture to save it.')}</figcaption>
          </figure>`
        : null}
    </div>`;
}
