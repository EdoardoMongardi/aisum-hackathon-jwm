// Spots in-app browsers (WeChat, Instagram, TikTok...) where Google sign-in fails (A3).
// No Preact here, so node can test it. Real Safari and Chrome must never be flagged.
import { isZh, t } from './lib/i18n.js';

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

// The app's name as people know it (WeChat is 微信 in Chinese). In a Chinese sentence a Latin
// name gets a space on each side ("在 Instagram 里"), a Chinese one none ("在微信里").
export function appName(app) {
  const name = t(app);
  return isZh() && /^[ -~]+$/.test(name) ? ` ${name} ` : name;
}

// The menu words match each app's own menu (WeChat in Chinese says 在Safari中打开).
export function openSteps(found) {
  const browser = found.platform === 'ios' ? 'Safari' : 'Chrome';
  if (found.app === 'WeChat') {
    return [t('Tap ··· in the top right corner.'),
      found.platform === 'ios' ? t('Choose "Open in Safari".') : t('Choose "Open in Browser".')];
  }
  if (found.app === 'LINE') return [t('Tap ··· at the top.'), t('Choose "Open in default browser".')];
  return [found.app ? t('Tap ··· or ⋮ at the top in {app}.', { app: appName(found.app) }) : t('Tap ··· or ⋮ at the top of this screen.'),
    t('Choose "Open in {browser}" or "Open in browser".', { browser })];
}
