// AISUM's required notice (A2, AGENTS.md hard rule 5). Do not reword it. In Chinese the English
// text stays exactly as it is, and a faithful translation follows it.
import { html } from '../ui.js';
import { isZh } from '../lib/i18n.js';

const FULL_ZH = '本应用为 AISUM 黑客松 2026 而建。登录会在 AISUM 运营的 Google Cloud 项目中创建一个账号。'
  + '你的搜索会发送到 AISUM 的服务以生成结果，并以本应用（而不是你的账号）的名义记录。开发本应用的团队可以看到你登录所用的邮箱。';
const LINE_ZH = '你的搜索会发送到 AISUM 的服务，并以本应用（而不是你的账号）的名义记录。开发本应用的团队可以看到你登录所用的邮箱。';

export const PRIVACY_URL = 'https://aisum-hackathon.web.app/privacy';

// Full text: right under every sign-in button.
export function FullNotice() {
  return html`<p class="notice-full">
    Built for AISUM Hackathon 2026. Signing in creates an account in a Google Cloud project
    AISUM operates. Your searches are sent to AISUM's services to produce results and are
    logged there against this app, not against your account. The team that built this app
    can see the email you sign in with.
    ${' '}<a href=${PRIVACY_URL} target="_blank" rel="noopener">Privacy notice</a>
  </p>
  ${isZh() && html`<p class="notice-full notice-zh" lang="zh-Hans">${FULL_ZH}${' '}<a href=${PRIVACY_URL} target="_blank" rel="noopener">隐私声明（英文）</a></p>`}`;
}

// Short line: inside the same box as every typing field, so it scrolls into view with the
// field when the phone keyboard opens. Never position: fixed.
export function NoticeLine() {
  return html`<p class="notice-line">
    Your searches are sent to AISUM's services and logged against this app, not against your
    account. The team that built this app can see the email you sign in with.
    ${' '}<a href=${PRIVACY_URL} target="_blank" rel="noopener">Privacy notice</a>
  </p>
  ${isZh() && html`<p class="notice-line notice-zh" lang="zh-Hans">${LINE_ZH}${' '}<a href=${PRIVACY_URL} target="_blank" rel="noopener">隐私声明（英文）</a></p>`}`;
}
