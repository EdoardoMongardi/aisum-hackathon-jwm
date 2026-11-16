// Lofi's welcome by the campfire: your egg drops onto its seat, then Lofi talks you through the
// game one line per Next, his line typing out while his mouth moves, and a strip of six beats
// lights up as he goes. Ends with an invitation to the chat. Someone who already started the
// chat gets a short "welcome back" instead. After "Maybe later" (or on the way back), who's
// here, the invite and the welcome again are one tap away; the organizer can also edit.
import { html, useState } from '../ui.js';
import { INTRO_FACES, eggSeats, introLines } from '../lib/campfire.js';
import { t } from '../lib/i18n.js';
import { ReadyPill, ScenePage, Voice } from './campfire.js';
import { AroundFire, GroupTools } from './roster.js';
import { TypedLine, useEggDrop, useTyper } from './typer.js';
import { ChatIcon, CrackIcon, EggIcon, FlameIcon, GiftIcon, NextIcon, TicketIcon } from './icons.js';

const BEATS = [EggIcon, ChatIcon, CrackIcon, TicketIcon, GiftIcon, FlameIcon];
const LATER = "No rush! I'll be right here by the fire whenever you're ready for our chat.";
const BACK = 'Welcome back! Your egg has started to crack. Shall we finish our chat? Just a few more questions.';

export function IntroView({ ex, onChat, onEx }) {
  const started = ex.members.some((m) => m.is_me && m.quiz_started);
  const [step, setStep] = useState(0);
  const [later, setLater] = useState(false);
  const egg = useEggDrop(!started);
  const lines = introLines(ex);
  const last = lines.length - 1;
  const text = started ? t(BACK) : later ? t(LATER) : lines[step];
  const line = useTyper(text, step === 0 && !later && !started ? 1300 : 160);
  const face = started ? 'talk' : later ? 'smile' : INTRO_FACES[step];

  const fresh = !started;
  const seats = eggSeats(ex).map((s) => {
    if (!s || !s.mine) return s;
    if (fresh && egg.dropKey === 0) return null;   // your egg hasn't dropped in yet
    return { ...s, fresh };
  });
  const emote = egg.landed ? 'heart' : later || started ? null : step === 3 ? 'ticket' : step === 4 ? 'gift' : null;
  const next = () => {
    if (line.typing) line.finish();
    else if (step < last) setStep(step + 1);
  };
  const again = () => {
    setLater(false);
    setStep(0);
    egg.run();
  };

  const pill = html`<${ReadyPill} part=${ex.member_count} of=${ex.max_members}>${t('{n} of {max}', { n: ex.member_count, max: ex.max_members })}</${ReadyPill}>`;
  const scene = { seats, expression: face, typing: line.typing, emote, emoteKey: `${step}-${egg.dropKey}`,
    dropKey: egg.dropKey, landed: egg.landed, onMine: fresh ? egg.run : null };
  const tools = ['who', 'invite', ...(ex.is_organizer ? ['edit'] : []), ...(fresh ? ['replay'] : [])];
  const skip = !started && !later && step < last
    ? html`<button type="button" class="btn btn--quiet speaker__skip" onClick=${() => { setStep(last); }}>${t('Skip')}</button>` : null;

  return html`<${ScenePage} ex=${ex} scene=${scene} pill=${pill} aside=${html`<${AroundFire} ex=${ex} />`}>
    <${Voice} live=${true} aside=${skip}>
      <${TypedLine} text=${text} typed=${line.typed} typing=${line.typing} steady=${!started && !later} />
      ${started || later
        ? html`<button type="button" class="btn btn-primary" onClick=${onChat}>${later ? t("I'm ready, let's chat") : t("Let's keep chatting")}</button>
            <${GroupTools} ex=${ex} organizer=${ex.is_organizer} onEx=${onEx} tools=${tools} actions=${{ replay: again }} quiet=${true} />`
        : step < last
          ? html`<div class="intro-next">
              <div class="beats" aria-hidden="true">
                ${BEATS.map((Icon, i) => html`<span key=${i} class=${`beat${i < step ? ' is-done' : i === step ? ' is-now' : ''}`}><${Icon} /></span>`)}
              </div>
              <button type="button" class="btn btn-primary btn--auto" onClick=${next}>${t('Next')} <${NextIcon} /></button>
            </div>`
          : html`<div class="row">
              <button type="button" class="btn" onClick=${() => setLater(true)}>${t('Maybe later')}</button>
              <button type="button" class="btn btn-primary btn--wide" onClick=${onChat}>${t("Yes, let's chat")}</button>
            </div>`}
    </${Voice}>
  </${ScenePage}>`;
}
