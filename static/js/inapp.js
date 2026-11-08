// Spots in-app browsers (WeChat, Instagram, TikTok...) where Google sign-in fails (A3).
// No Preact here, so node can test it. Real Safari and Chrome must never be flagged.
const APPS = [
  ['WeChat', /MicroMessenger/i],
  ['Messenger', /FBAN\/Messenger|FB_IAB\/MESSENGER|MessengerForiOS|\bMessenger\//i],
  ['Instagram', /Instagram/i],
  ['Facebook', /FBAN|FBAV|FB_IAB|FBIOS/i],
  ['LINE', /\bLine\/\d/i],
  ['TikTok', /musical_ly|Bytedance|TikTok|\btrill_|aweme/i],
  ['Snapchat', /Snapchat/i],
  ['Xiaohongshu', /xiaohongshu|xhsdiscover|\bdiscover\/\d/i],
  ['Weibo', /Weibo/i],
  ['QQ', /\sQQ\/\d/i],
  ['KakaoTalk', /KAKAOTALK/i],
];
const REAL_BROWSERS = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|SamsungBrowser|Firefox\//i;

export function platformOf(ua = '') {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

// Returns {app, platform} for an in-app browser (app is null for an unnamed one), else null.
export function detectInApp(ua = '') {
  for (const [app, re] of APPS) if (re.test(ua)) return { app, platform: platformOf(ua) };
  if (REAL_BROWSERS.test(ua)) return null;
  const platform = platformOf(ua);
  if (platform === 'android' && /;\s?wv\)/.test(ua)) return { app: null, platform };
  if (platform === 'ios' && /AppleWebKit/i.test(ua) && !/Safari\//i.test(ua)) return { app: null, platform };
  return null;
}

// The link to copy: this page without tracking parameters.
export function canonicalLink(href) {
  const url = new URL(href);
  return `${url.origin}${url.pathname}`;
}

// Android only: a link that asks the phone to open the page in Chrome.
export function chromeIntent(href) {
  const url = new URL(href);
  return `intent://${url.host}${url.pathname}#Intent;scheme=https;package=com.android.chrome;end`;
}

export function openSteps(found) {
  const browser = found.platform === 'ios' ? 'Safari' : 'Chrome';
  if (found.app === 'WeChat') {
    return ['Tap ··· in the top right corner.',
      found.platform === 'ios' ? 'Choose "Open in Safari".' : 'Choose "Open in Browser".'];
  }
  if (found.app === 'LINE') return ['Tap ··· at the top.', 'Choose "Open in default browser".'];
  const where = found.app ? `in ${found.app}` : 'of this screen';
  return [`Tap ··· or ⋮ at the top ${where}.`, `Choose "Open in ${browser}" or "Open in browser".`];
}
