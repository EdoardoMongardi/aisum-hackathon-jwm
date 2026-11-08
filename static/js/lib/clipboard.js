// Copy and share that work inside in-app browsers too. Call these straight from a tap.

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

// 'shared' | 'cancelled' | 'failed' | 'unsupported'
export async function shareText(text) {
  if (!canShare()) return 'unsupported';
  try {
    await navigator.share({ text });
    return 'shared';
  } catch (e) {
    return e && e.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}
