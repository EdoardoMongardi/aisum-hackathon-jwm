// The share bar under a Gift Personality card or an invite (K3, C7): Send link, IG Story, Picture
// and Copy link, each acting on the first tap. A link goes out alone, as a link (WeChat refuses
// text); a picture goes out alone too and carries its link as a QR code. Sharing starts straight
// from the tap, as iPhones require.
import { html, useEffect, useState } from '../ui.js';
import { t } from '../lib/i18n.js';
import { MOUSE } from '../lib/pointer.js';
import { detectInApp } from '../inapp.js';
import { copyText, readAsDataUrl, shareFile, shareLink } from '../lib/clipboard.js';
import { track } from './track.js';

const icon = (paths) => html`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const SendIcon = () => icon(html`<path d="M20.5 3.5 10.2 13.8"></path><path d="M20.5 3.5 14 20.5l-3.8-6.7L3.5 10z"></path>`);
const StoryIcon = () => icon(html`<rect x="6.5" y="3" width="11" height="18" rx="3"></rect><circle cx="12" cy="11" r="2.8"></circle><path d="M10 17.5h4"></path>`);
const QrIcon = () => icon(html`<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"></rect><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"></rect><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"></rect><path d="M13.5 13.5h2.5v2.5h-2.5zM17.5 17.5H20V20h-2.5z"></path>`);
const CopyIcon = () => icon(html`<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"></rect><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"></path>`);
const WECHAT = /MicroMessenger/i;

// Draws a share's two pictures one after the other (phones have little memory): 'post' (3:4) for
// Picture, then 'story' (9:16) for IG Story. key changes whenever a picture would; '' draws nothing.
export function usePictures(draw, key) {
  const [state, setState] = useState({ key: '', post: null, story: null, error: '' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setState({ key, post: null, story: null, error: '' });
    if (key) {
      (async () => {
        const post = await draw('post');
        if (!live) return;
        setState((s) => ({ ...s, post }));
        const story = await draw('story');
        if (live) setState((s) => ({ ...s, story }));
      })().catch(() => {
        if (live) setState((s) => ({ ...s, error: t('We couldn’t make the picture.') }));
      });
    }
    return () => { live = false; };
  }, [key, attempt]);
  const mine = state.key === key ? state : { post: null, story: null, error: '' };
  return { post: mine.post, story: mine.story, error: mine.error, retry: () => setAttempt((n) => n + 1) };
}

function saveFile(blob, filename) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

// kind: 'card' or 'invite' (file and event names). url: the link. pictures: { post, story } Blobs,
// null while they draw. drawing: false when they can't come (the invitation didn't load). error and
// onRetry: when drawing failed. message: the invite's long text. quiet: Send link as a quiet button,
// where the page's ember button is something else.
export function ShareBar({ kind, url, pictures, drawing = true, error = '', onRetry, message = '', quiet = false }) {
  const [note, setNote] = useState('');
  const [manual, setManual] = useState('');   // text to copy by hand when copying is blocked
  const [shown, setShown] = useState(null);   // { src }: a picture shown full size, to save by hand
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  const inApp = Boolean(detectInApp(ua));     // WeChat's or Instagram's own browser: no share menu
  const name = (size) => `corgift-${kind}${size === 'story' ? '-story' : ''}.jpg`;
  const asFile = (blob, size) => new File([blob], name(size), { type: blob.type || 'image/jpeg' });
  const tip = t('Link copied. In Instagram, add a Link sticker and paste it.');

  function clear() {
    setNote('');
    setManual('');
    setShown(null);
  }

  async function copied(text) {
    const ok = await copyText(text);
    if (!ok) setManual(text);
    return ok;
  }

  async function show(blob) {
    let src;
    try {
      src = await readAsDataUrl(blob);
    } catch {
      src = URL.createObjectURL(blob);
    }
    setShown({ src });
  }

  async function sendLink() {
    clear();
    if (!inApp) {
      const result = await shareLink(url);
      if (result === 'shared') { track(`${kind}_link_shared`); return; }
      if (result === 'cancelled') return;
    }
    if (await copied(url)) {
      track('share_link_copied');
      setNote(WECHAT.test(ua)
        ? t('Link copied. Paste it in a chat, or tap ··· at the top right and send this page to a friend.')
        : t('Link copied. Paste it in any chat.'));
    }
  }

  async function story() {
    clear();
    if (!pictures.story) return;
    const copying = copied(url);              // starts in this tap; the share menu doesn't wait for it
    if (!inApp && !MOUSE) {                   // a phone: the share menu. A laptop downloads it.
      const result = await shareFile(asFile(pictures.story, 'story'));
      if (result === 'cancelled') return;
      if (result === 'shared') {
        track(`${kind}_story_shared`);
        if (await copying) setNote(tip);
        return;
      }
    }
    if (MOUSE && !inApp) saveFile(pictures.story, name('story'));
    else await show(pictures.story);
    if (await copying) setNote(tip);
  }

  async function picture() {
    clear();
    if (!pictures.post) return;
    if (!inApp && !MOUSE) {                   // a phone: the share menu. A laptop downloads it.
      const result = await shareFile(asFile(pictures.post, 'post'));
      if (result === 'cancelled') return;
      if (result === 'shared') { track(kind === 'card' ? 'card_shared' : `${kind}_picture_shared`); return; }
    }
    if (MOUSE && !inApp) {
      saveFile(pictures.post, name('post'));
      track(kind === 'card' ? 'card_saved' : `${kind}_picture_saved`);
      setNote(t('Saved to your downloads.'));
    } else {
      await show(pictures.post);
    }
  }

  async function copyLink() {
    clear();
    if (await copied(url)) {
      track('share_link_copied');
      setNote(t('Link copied.'));
    }
  }

  async function copyMessage() {
    clear();
    if (await copied(message)) setNote(t('Invite message copied.'));
  }

  const ready = pictures.post && pictures.story;
  const hint = error ? '' : ready || !drawing ? t('Send link works in WeChat, Messages, WhatsApp and Instagram DMs.')
    : t('Getting your pictures ready…');
  return html`<div class="sharebar">
    <button type="button" class=${quiet ? 'btn btn--ghost sharebar__main' : 'btn btn--primary sharebar__main'}
      onClick=${sendLink}><${SendIcon} />${t('Send link')}</button>
    <div class="sharebar__row">
      <button type="button" class="sharebar__tool" disabled=${!pictures.story} onClick=${story}><${StoryIcon} /><span>${t('IG Story')}</span></button>
      <button type="button" class="sharebar__tool" disabled=${!pictures.post} onClick=${picture}><${QrIcon} /><span>${t('Picture')}</span></button>
      <button type="button" class="sharebar__tool" onClick=${copyLink}><${CopyIcon} /><span>${t('Copy link')}</span></button>
    </div>
    ${hint ? html`<p class="sharebar__hint">${hint}</p>` : null}
    ${error ? html`<p class="sharebar__error" role="alert">${error}
      <button type="button" class="btn-link" onClick=${onRetry}>${t('Try again')}</button></p>` : null}
    ${message ? html`<button type="button" class="btn-link sharebar__more" onClick=${copyMessage}>${t('Copy the full invite message')}</button>` : null}
    <p class="sharebar__note" aria-live="polite">${note}</p>
    ${manual ? html`<div class="sharebar__manual">
      <textarea readonly rows=${manual.includes('\n') ? 5 : 2} value=${manual} onFocus=${(e) => e.target.select()}></textarea>
      <p>${t('Copy is blocked here. Press and hold the text above, then tap Copy.')}</p>
    </div>` : null}
    ${shown ? html`<figure class="sharebar__shown">
      <img src=${shown.src} alt=${t('Your picture, ready to save')} />
      <figcaption>${MOUSE ? t('Right-click the picture to save it.') : t('Press and hold the picture to save or send it.')}</figcaption>
    </figure>` : null}
  </div>`;
}
