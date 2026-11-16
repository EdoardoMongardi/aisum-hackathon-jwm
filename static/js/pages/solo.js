// Get my card, the end of a "just me" campfire: the card you made with Lofi, the way into a
// real gift exchange (Lofi offers this card there, so the questions are skipped), and the
// card's share bar. Starting an exchange is the one ember button, so the share bar is quiet.
import { html } from '../ui.js';
import { navigate } from '../router.js';
import { CardShare, PersonaCard } from '../components/index.js';
import { t } from '../lib/i18n.js';
import { personaFor, useMeta } from './hooks.js';
import { DeskHead, NightHead, Says } from './campfire.js';
import { Button, Loading } from './shared.js';

export function SoloView({ ex, card }) {
  const { meta } = useMeta();
  const mine = card || ex.me.card;
  if (!mine) return html`<${Loading} />`;
  return html`<section class="night-page night-page--glow card-page">
    <${DeskHead} card=${mine} />
    <div class="stars"></div>
    <${NightHead} title=${t('Your Gift Personality')} />
    <${Says} named=${true} detail=${t("Bring it to a gift exchange. I'll remember it, so you skip the questions.")}>
      ${t("All done, thank you! Here's your Gift Personality.")}</${Says}>
    <div class="card-moment">
      <${PersonaCard} card=${mine} persona=${personaFor(meta, mine.type)} />
      <div class="card-moment__tools">
        <${Button} onClick=${() => navigate('/new')}>${t('Start a gift exchange with this card')}</${Button}>
        <${CardShare} card=${mine} quiet=${true} />
      </div>
    </div>
  </section>`;
}
