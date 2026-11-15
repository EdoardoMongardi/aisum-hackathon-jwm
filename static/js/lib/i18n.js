// Corgift speaks English and Simplified Chinese. Which one, first match wins: the person's own
// choice on this device (the switch), a ?lang= hint in the link they opened (links shared from
// Chinese carry ?lang=zh, since the group chat they land in probably reads Chinese), any zh* in
// the browser's languages (WeChat reports zh_CN), else English.
// Text is keyed by its English wording: t('Hi {name}!', { name }) looks it up in the Chinese
// dictionary and falls back to English, so a missing line never breaks a page. The dictionary
// only downloads for Chinese, so English pages load exactly as before. No Preact here, so node
// tests can import every module that uses t(); there it always answers in English.
export const LANGS = ['en', 'zh'];
const KEY = 'corgift:lang';
let lang = 'en';
let dict = {};

function stored() {
  try {
    const v = window.localStorage.getItem(KEY);
    return LANGS.includes(v) ? v : null;
  } catch {
    return null;
  }
}

function fromLink() {
  try {
    const v = new URLSearchParams(window.location.search).get('lang');
    return LANGS.includes(v) ? v : null;
  } catch {
    return null;
  }
}

function fromBrowser() {
  try {
    const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    return list.some((l) => /^zh\b/i.test(String(l || ''))) ? 'zh' : null;
  } catch {
    return null;
  }
}

export function detectLang() {
  if (typeof window === 'undefined') return 'en';
  return stored() || fromLink() || fromBrowser() || 'en';
}

export const getLang = () => lang;
export const isZh = () => lang === 'zh';

// Once, before the first render (app.js): pick the language and load its words.
export async function startLang() {
  lang = detectLang();
  if (lang === 'zh') {
    try {
      dict = (await import('../i18n/zh.js')).default;
    } catch {
      lang = 'en';
      dict = {};
    }
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en';
  return lang;
}

// The switch: remembered on this device, then the page starts again in the new language.
export function setLang(next) {
  if (!LANGS.includes(next)) return;
  try {
    window.localStorage.setItem(KEY, next);
  } catch {
    // private mode: the choice lasts for this page load only
  }
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('lang');
    window.location.replace(url.toString());
  } catch {
    window.location.reload();
  }
}

function fill(text, vars) {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (all, key) => (key in vars ? String(vars[key]) : all));
}

// t('Your egg is ready to hatch.'), t('{name} just finished', { name }). A word with two
// meanings in Chinese carries a hint after "|": t('Save|gift') reads "Save" in English and
// 收藏 in Chinese, while t('Save') on a form reads 保存.
export function t(en, vars) {
  const zh = lang === 'zh' ? dict[en] : undefined;
  const hint = en.indexOf('|');
  return fill(typeof zh === 'string' ? zh : hint > 0 ? en.slice(0, hint) : en, vars);
}

// Counting words: tn(n, '{n} ticket', '{n} tickets'). Chinese has one form; both keys map to it.
export function tn(n, one, many, vars = {}) {
  return t(n === 1 ? one : many, { n, ...vars });
}

// Names the server sends in English, looked up by their stable key in Chinese.
function named(group, key, field, fallback) {
  if (lang !== 'zh') return fallback;
  const entry = dict[group] && dict[group][key];
  if (!entry) return fallback;
  return (typeof entry === 'string' ? entry : entry[field]) || fallback;
}
export const personaName = (type, fallback) => named('$personas', type, 'name', fallback);
export const personaVibe = (type, fallback) => named('$personas', type, 'vibe', fallback);
export const tierName = (tier, fallback) => named('$tiers', tier, 'name', fallback);
export const tierLine = (tier, fallback) => named('$tiers', tier, 'line', fallback);
export const ladderName = (key, fallback) => named('$ladders', key, 'name', fallback);
// Occasion labels come as text (a custom one is the host's own words, kept as typed).
export const occasionName = (label) => named('$occasions', label, 'name', label);
// Star signs come as their English names (MBTI letters are never translated).
export const zodiacName = (sign) => named('$zodiac', sign, 'name', sign);

// Links shared from Chinese carry the hint, so the friends who open them start in Chinese.
export function withLang(url) {
  if (lang !== 'zh') return url;
  try {
    const u = new URL(url);
    u.searchParams.set('lang', 'zh');
    return u.toString();
  } catch {
    return url;
  }
}
