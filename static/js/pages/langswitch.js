// The language switch: shows the other language ("中文" or "EN"); a tap remembers the choice on
// this device and starts the page again in that language (lib/i18n.js).
import { html } from '../ui.js';
import { getLang, setLang } from '../lib/i18n.js';

export function LangSwitch() {
  const other = getLang() === 'zh' ? 'en' : 'zh';
  return html`<button type="button" class="lang-switch" lang=${other === 'zh' ? 'zh-Hans' : 'en'}
    aria-label=${other === 'zh' ? '切换到简体中文' : 'Switch to English'} onClick=${() => setLang(other)}>
    ${other === 'zh' ? '中文' : 'EN'}</button>`;
}
