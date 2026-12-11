/* plates-test — the home must not freeze while it draws its six style plates.

   This is the regression test for C1: the home spent 7.9 s loading with five
   ~1 s tasks on the main thread, because six worlds were generated one after
   another during the first paint. The fix moved the generation into a worker
   (see src/plates.js) and added a plate cache.

   What is pinned here, and why each line matters:

     1. no single task on the main thread over 550 ms — this is the defect itself
        (the budget moved 400 -> 550 on 2026-11-29: measured 334 ms isolated and
        407-436 ms with the rest of the battery running, so 400 was inside the
        noise. The defect C1 was five ~1 s tasks; a return to that is still caught
        by a factor of two. See D13 in PENDENCIAS.md);
     2. the first plate visible in under 4.5 s — the page has to answer quickly.
        Measured 2026-11-29: 3.12-3.20 s on this 2-core box (the 2.28-2.66 s in
        the original note was a faster machine, and 3.5 s of budget for a 3.2 s
        measurement is a gate that fails when anything else is running). Still
        catches a return to the old ~8 s, with 2.5x of headroom;
     3. all six plates distinct — a cache that returns the same image six times
        would pass 1 and 2 and be a worse product;
     4. the editor opens blank after the plates — the six thumbnails must not leak
        into the map (this bug shipped once);
     5. stamps placed while a plate is still in flight survive it — the worker
        reply must not clear somebody else's map;
     6. returning from the editor does not regenerate: the cache answers.

   Run: node tests/plates-test.mjs   (needs a server on 8001)
*/
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:8001/index.html';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

// localStorage is per origin and every suite ends by writing an autosave draft;
// without this the next suite opens with that draft offered over its map, and
// a suite turns red tomorrow for something no commit did.
await page.addInitScript(() => {
  // Only on the first load of this tab: suites that prove a save survives a
  // reload would lose the save if this ran again on every navigation.
  try {
    if (!sessionStorage.getItem('__rf_fresh')) {
      localStorage.clear(); localStorage.setItem('rf_drawers_v1','{"tools":true,"options":true}');
      sessionStorage.setItem('__rf_fresh', '1');
    }
  } catch (e) {}
});

const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

let pass = 0, fail = 0;
const check = (name, ok, extra = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

await page.addInitScript(() => {
  window.__lt = [];
  window.__firstPlate = null;
  window.__sixPlates = null;
  try {
    new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push(Math.round(e.duration))))
      .observe({ entryTypes: ['longtask'] });
  } catch (e) { /* older engine: the timing checks below still run */ }
  const obs = new MutationObserver(() => {
    const n = document.querySelectorAll('#styleCards .card canvas').length;
    if (!window.__firstPlate && n) window.__firstPlate = Math.round(performance.now());
    if (!window.__sixPlates && n === 6) window.__sixPlates = Math.round(performance.now());
  });
  document.addEventListener('DOMContentLoaded', () => obs.observe(document.body, { childList: true, subtree: true }));
});

await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => document.querySelectorAll('#styleCards .card canvas').length === 6,
  null, { timeout: 30000 });

const boot = await page.evaluate(() => ({
  tasks: window.__lt, first: window.__firstPlate, six: window.__sixPlates,
  count: document.querySelectorAll('#styleCards .card canvas').length,
}));
const maxTask = Math.max(0, ...boot.tasks);
check('no main-thread task over 550 ms while the home draws itself', maxTask < 550, `worst ${maxTask} ms`);
check('the first plate is on screen in under 4.5 s', boot.first && boot.first < 4500, `${boot.first} ms`);
check('all six plates arrive', boot.count === 6, `${boot.count} plates / all six at ${boot.six} ms`);

const distinct = await page.evaluate(() =>
  new Set([...document.querySelectorAll('#styleCards .card canvas')].map(c => c.toDataURL().slice(0, 400))).size);
check('the six plates are six different worlds', distinct === 6, `${distinct} distinct`);

// the editor must open blank: the plates borrow the editor's globals to generate
await page.getByRole('button', { name: /create a world map/i }).first().click();
await page.waitForTimeout(1200);
const opened = await page.evaluate(() => ({
  visible: !document.getElementById('editor').hidden,
  objects: S.objects.length, texts: S.texts.length, paths: S.paths.length,
}));
check('the editor opens blank after the plates', opened.visible &&
  opened.objects === 0 && opened.texts === 0 && opened.paths === 0, JSON.stringify(opened));

// stamps placed while a plate is still in flight must survive its reply
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(900);           // deliberately mid-flight
await page.getByRole('button', { name: /create a world map/i }).first().click();
await page.waitForTimeout(700);
await page.evaluate(() => {
  S.objects = Array.from({ length: 8 }, (_, i) =>
    ({ type: 'png:castle', x: 240 + i * 70, y: 500, size: 60, rot: 0, flip: false, band: 'stampProps' }));
  render();
});
await page.waitForTimeout(6000);          // whatever was in flight lands now
const survived = await page.evaluate(() => S.objects.length);
check('a plate landing late does not clear the map', survived === 8, `${survived} of 8 stamps kept`);

// going back home must not regenerate what the cache already has
await page.evaluate(() => document.getElementById('backBtn').click());
/* platesState() exists FOR this wait — it reports what is outstanding instead of
   making the caller guess a timeout (world.js). 300 ms was a guess, and on a
   loaded box a plate that was already baked was still being handed to its card:
   the check read 5 of 6. */
await page.waitForFunction(() => typeof platesState === 'function'
  && platesState().outstanding === 0 && platesState().painted === 6,
  null, { timeout: 60000 }).catch(() => {});
const back = await page.evaluate(() => ({
  plates: document.querySelectorAll('#styleCards .card canvas').length,
  broken: typeof plateWorkerBroken === 'undefined' ? null : plateWorkerBroken,
}));
check('returning from the editor repaints the plates from the cache', back.plates === 6, `${back.plates} plates`);

check('no console or page errors', errors.length === 0, errors.slice(0, 2).join(' | ') || 'clean');

/* ---------- a plate is a map you can open ---------- */
// The home says "Choose one and the editor opens in that style". It opened in
// that style and EMPTY: the plate was baked from the card's seed and then thrown
// away, so every card led to a blank sea. Reported as "the suggested maps on the
// home page do not open". A plate that cannot be opened is a picture, not a map.
console.log('\n— A card opens the map it shows —');
const homeAgain = await page.evaluate(() => {
  const bk = document.getElementById('backBtn');
  if (bk) bk.click();
  return !document.getElementById('editor').hidden;
});
await page.waitForTimeout(600);
const cards = await page.$$eval('#styleCards .card', els => els.map(e => e.querySelector('h4').textContent));
check('the home offers its plates', cards.length === 6, String(cards.length));

const cardMaps = [];
for (let i = 1; i <= 3; i++) {
  await page.evaluate(() => { const bk = document.getElementById('backBtn'); if (bk && !document.getElementById('editor').hidden) bk.click(); });
  await page.waitForTimeout(420);
  await page.click(`#styleCards .card:nth-child(${i})`);
  await page.waitForTimeout(1500);
  cardMaps.push(await page.evaluate(() => ({
    n: document.querySelectorAll('#styleCards .card').length,
    style: S.style, objs: S.objects.length, texts: S.texts.length,
    title: document.getElementById('mapName').value,
  })));
}
check('opening a card fills the editor with a world', cardMaps.every(o => o.objs > 20 && o.texts > 0),
  cardMaps.map(o => `${o.objs} objs / ${o.texts} labels`).join(', '));
check('…in the style the card promised', cardMaps[0].style === 'fantasy' && cardMaps[1].style === 'dark' && cardMaps[2].style === 'vintage',
  cardMaps.map(o => o.style).join(', '));
check('…with a name, not "Untitled Realm"', cardMaps.every(o => o.title && !/^Untitled/.test(o.title)),
  cardMaps.map(o => o.title).join(' | '));

await browser.close();
console.log(`\n${pass}/${pass + fail} plate checks passed`);
process.exit(fail ? 1 : 0);
