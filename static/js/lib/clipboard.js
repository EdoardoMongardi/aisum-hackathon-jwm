// Copy and share that work inside in-app browsers too. Call these straight from a tap.
// The phone's share menu only ever gets a link alone or a picture alone: WeChat refuses shared
// text, and apps keep only one part when they get a picture and text together.

// Returns true only when the copy really worked.
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // WeChat and some webviews refuse; try the old way below.
  }
  try {
    const box = document.createElement('textarea');
    box.value = text;
    box.setAttribute('readonly', '');
    box.style.position = 'fixed';
    box.style.opacity = '0';
    document.body.appendChild(box);
    box.select();
    box.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    box.remove();
    return ok;
  } catch {
    return false;
  }
}

export function canShare() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

// The old invite screens still share text this way; Task 10 removes it with them.
export async function shareText(text) {
  if (!canShare()) return 'unsupported';
  try {
    await navigator.share({ text });
    return 'shared';
  } catch (e) {
    return e && e.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

// The share menu with only a link. Chat apps show the page's preview card for it.
// 'shared' | 'cancelled' | 'failed' | 'unsupported'
export async function shareLink(url) {
  if (!canShare()) return 'unsupported';
  try {
    await navigator.share({ url });
    return 'shared';
  } catch (e) {
    return e && e.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

export function canShareFile(file) {
  try {
    return canShare() && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

// The share menu with only a picture. 'shared' | 'cancelled' | 'failed' | 'unsupported'
export async function shareFile(file) {
  if (!canShareFile(file)) return 'unsupported';
  try {
    await navigator.share({ files: [file] });
    return 'shared';
  } catch (e) {
    return e && e.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

// A picture as a data: address. WeChat's own browser saves a data: picture on a long press; a
// blob: one may not work there.
export function readAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('The picture could not be read'));
    reader.readAsDataURL(blob);
  });
}
