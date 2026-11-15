// Every Chinese line, merged from the area files. Loaded only when the page is in Chinese
// (lib/i18n.js), so English visitors never download it.
import terms from './zh-terms.js';
import common from './zh-common.js';
import campfire from './zh-campfire.js';
import quiz from './zh-quiz.js';
import friend from './zh-friend.js';
import home from './zh-home.js';

export default { ...common, ...campfire, ...quiz, ...friend, ...home, ...terms };
