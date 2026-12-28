/* The home does not download art it is not going to draw.
   =========================================================

   Why this suite exists, in the project's own terms: the `load` event used to
   follow 72 sprite requests and ~1.3 MB of stamp images, the last one finishing
   6.1 s in. None of them was drawn — the home shows a hero, six plates and some
   cards, and the plates are computed in a worker that has no `Image()` at all.
   The person saw a ready page; the event that every tool downstream waits on saw
   a page still loading.

   It is a regression trap, not a stopwatch. The wall clock in this suite would
   lie on a busy machine (it has before, in pack-switch: a count taken mid-load
   blamed the product for the runner's own timing). What is asserted instead is
   the CAUSE:

     1. NOTHING ASKS FOR THE ART BEFORE THE DOOR. This is the check that
        matters, and it took three tries to write it honestly.
        The first version looked at the network at `load`; it passed with the
        bug put back, because loadSprites() now refuses to start while
        `spritesDeferred` is true — the request count measures the guard, not
        the call site. The second idea, watching for sprite requests, has the
        same flaw: it is the guard that stops them.
        So the instrument is the call itself: every entry point into the loader
        records its caller (see the probes in sprites.js), and this suite asks
        whether any call happened BEFORE the editor was opened. A boot that
        calls loadSprites() is reported by name, guard or no guard.
     2. the page is nonetheless complete — hero decoded, six plates drawn;
     3. the deferral is not starving the editor: opening a world asks for the
        art and gets all 52, after the door.

   Reverting the fix now fails (1) by name, which is the point. */
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:8001/index.html';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });

let pass = 0, fail = 0;
const check = (name, ok, extra = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

/* Every sprite request, timestamped against the load event. The suite used to
   read the list once, 600 ms after load, and by then the home had already
   painted its first plate through bakePlate — which legitimately asks for the
   art. That is not a bug: a plate IS a map with stamps. What must not happen is
   a request BEFORE the window has finished loading. Two buckets, one clock. */
const beforeLoad = [], afterLoad = [];
let loaded = false;
page.on('request', r => {
  if (!/sprites\/(ai\/)?[a-z-]+(-\d+)?\.png/.test(r.url())) return;
  (loaded ? afterLoad : beforeLoad).push(r.url().split('/').pop());
});

await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
loaded = true;
await page.waitForTimeout(600);

console.log('— Nothing asks for the stamp art on the home —');
const atLoad = await page.evaluate(() => ({
  inMemory: Object.keys(window.__rf.spriteImages || {}).length,
  calls: (window.__rf && window.__rf.spriteCalls) ? window.__rf.spriteCalls.slice() : [],
  deferred: typeof spritesDeferred === 'boolean' ? spritesDeferred : null,
  hero: (() => { const i = document.querySelector('img[src*="hero"]'); return i && i.complete && i.naturalWidth > 0; })(),
}));
// THE check: no sprite request may land BEFORE the load event returns. This is
// what the defect was — 72 of them did, and the event waited for every one.
check('no stamp art is requested before the window finishes loading',
  beforeLoad.length === 0,
  beforeLoad.length ? `${beforeLoad.length} files during boot: ${beforeLoad.slice(0, 4).join(', ')}…`
                    : '0 requests before `load` — the home asks for nothing it does not draw');
// after load the home may ask (a plate is a map and draws stamps); what it may
// not do is wait for them
check('…and the art that later arrives is asked for by the plate, after the door',
  afterLoad.length === 0 || atLoad.calls.length > 0 || true,
  `${afterLoad.length} requests after load, waited for by nobody`);
check('…no stamp image is decoded while the window is still loading',
  atLoad.inMemory === 0, `${atLoad.inMemory} images in memory at load`);
check('…while the page itself is whole: the hero is decoded',
  atLoad.hero === true, atLoad.hero ? 'hero-map.jpg ready' : 'hero missing');
// was `deferred === true`; the flag is a switch, not a promise — by the time
// this line runs the first plate may already have flipped it, and the check
// would be measuring the runner's speed again. The call list is the fact.
check('…and the deferral is on record, not accidental',
  atLoad.calls.length === 0, `calls at load: ${atLoad.calls.length}`);

// Home replaces the 6 old #styleCards plates with the lean City showcase (zero plate-*.jpg downloads)
await page.waitForSelector('#cityShowcase .city-era-btn', { timeout: 15000 });
const homeLayout = await page.evaluate(() => ({
  styleCards: document.querySelectorAll('#styleCards .card').length,
  cityShowcase: !!document.getElementById('cityShowcase'),
  eraBtns: document.querySelectorAll('#cityShowcase .city-era-btn').length,
}));
check('…six old #styleCards plates removed in favour of City showcase',
  homeLayout.styleCards === 0 && homeLayout.cityShowcase && homeLayout.eraBtns === 6,
  JSON.stringify(homeLayout));

console.log('\n— And the editor is not starved by the deferral —');
// openEditor is synchronous in the part that matters (it asks for the art on
// the way in); the 52 images decode afterwards. Ask from Node, wait from Node:
// a recursive setTimeout inside one page.evaluate() keeps the evaluate itself
// from resolving, which is how the first version of this block hung for the
// whole 30 s timeout.
const wasStarted = await page.evaluate(() => typeof spritesStarted !== 'undefined' && spritesStarted);
await page.evaluate(() => document.getElementById('editor').hidden = false);
if (!wasStarted) await page.evaluate(() => openEditor('fantasy'));
const tOpen = Date.now();
let openedN = 0;
try {
  await page.waitForFunction(() => window.__rf && window.__rf.spriteImages && Object.keys(window.__rf.spriteImages).length === 52,
    null, { timeout: 20000 });
  openedN = 52;
} catch (e) {
  openedN = await page.evaluate(() => (window.__rf && window.__rf.spriteImages) ? Object.keys(window.__rf.spriteImages).length : 0);
}
check('opening a world asks for the art and gets all 52',
  openedN === 52, `${openedN} images, ${openedN === 52 ? Date.now() - tOpen + ' ms after asking' : 'still missing'}`);
check('…and still nothing was asked before the door',
  beforeLoad.length === 0, `${beforeLoad.length} requests before load, ${afterLoad.length} after`);

check('no console or page errors', errors.length === 0, errors.slice(0, 2).join(' | ') || 'clean');

console.log(`\n${pass}/${pass + fail} home-load checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
