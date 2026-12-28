import { chromium } from 'playwright';

// Losing a map because a tab closed is the worst failure an editor can have.
// These checks prove the draft is written, offered, and restored intact.

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
let pass = 0, fail = 0;
const check = (n, ok, x='') => { ok ? pass++ : fail++; console.log(`${ok?'PASS':'FAIL'}  ${n}${x?' — '+x:''}`); };

const openEditor = async () => {
  // 'load' rather than 'networkidle': the page keeps fetching stamp art,
// so networkidle waits for 100+ requests and can time out.
await page.goto('http://127.0.0.1:8001/index.html', { waitUntil: 'load', timeout: 120000 });
  await page.waitForTimeout(1400);
  await page.getByRole('button', { name: /create a world map/i }).first().click();
  await page.waitForTimeout(1500);
};

await openEditor();

// --- the draft is written and survives a reload ---
await page.click('#genMenuBtn'); await page.click('#randomBtn');
/* Randomize waits for the stamp art before it paints a world (generator.js), so
   the number of objects is the state to wait on, not a stopwatch: the fixed
   2400 ms used to be more than enough and is now a coin flip on a cold page — a
   draft written before the world lands records a blank map, and the restore
   checks below then fail on a product that is working. */
await page.waitForFunction(() => window.__rf && window.__rf.S && window.__rf.S.objects.length > 40,
  null, { timeout: 30000 });
await page.waitForTimeout(400);   // and the paint that follows the placement
await page.fill('#mapName', 'Autosave Probe');
const objectsBefore = await page.evaluate(() => window.__rf.S.objects.length);
check('Autosave writes a draft', await page.evaluate(() => autosaveWrite(true)));
const info = await page.evaluate(() => autosaveInfo());
check('Draft records the map name', info && info.name === 'Autosave Probe', info && info.name);
check('Draft has a timestamp', info && info.at > 0);
check('Draft has real content', info && info.size > 50000, info && `${(info.size/1024|0)} KB`);

// --- on reopen, the draft is offered rather than forced ---
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1400);
await page.getByRole('button', { name: /create a world map/i }).first().click();
await page.waitForTimeout(1500);
/* The card's own world is generated on the way in, and it is ASYNCHRONOUS now
   (generator.js waits for the stamp art). Restoring the draft while that world
   is still pending means the pending generation lands afterwards and paints
   over the restored map — measured: restore put 93 objects and the right name
   on screen, and a second later the card's map replaced them. Wait for the card
   to finish its own world before asking the person's draft to take over. */
await page.waitForFunction(() => window.__rf && window.__rf.S && window.__rf.S.objects.length > 40
  && !(typeof worldPending === 'function' && worldPending()), null, { timeout: 30000 }).catch(() => {});
check('Recovery bar appears', await page.locator('#autosaveBar').isVisible());
check('Recovery bar names the map',
  (await page.locator('#autosaveMsg').textContent()).includes('Autosave Probe'));
check('The map is not overwritten before consent',
  (await page.locator('#mapName').inputValue()) !== 'Autosave Probe');

await page.click('#autosaveRestoreBtn');
// Wait for the land to be painted rather than sleeping a fixed 1200 ms: a
// restore decodes the stored canvas as a data URL, and on a busy box that can
// take longer than the sleep — the check then measures a half-restored map and
// blames the product.
const painted = () => page.evaluate(() => {
  const d = window.__rf.landCtx.getImageData(0, 0, window.__rf.W, window.__rf.H).data;
  let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 128) n++;
  return n;
});
const landPixels = await page.waitForFunction(
  () => {
    const d = window.__rf.landCtx.getImageData(0, 0, window.__rf.W, window.__rf.H).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 128) n++;
    return n > 20000 ? n : false;
  }, null, { timeout: 10000 }).then(h => h.jsonValue()).catch(() => page.evaluate(() => 0));
check('Restore brings the name back', (await page.locator('#mapName').inputValue()) === 'Autosave Probe');
const objectsAfter = await page.evaluate(() => window.__rf.S.objects.length);
check('Restore brings the map back', objectsAfter === objectsBefore, `${objectsBefore} -> ${objectsAfter}`);
check('Restore brings the painted land back', !!landPixels, `${landPixels} painted pixels`);

// --- discarding actually clears it ---
/* Force a draft of the world that IS on screen, then reload and come back. The
   force used to sit right before Randomize, so it stored the map as it was at
   that instant — and once Randomize became asynchronous, that instant was an
   empty map. The suite was writing the blank draft itself and then blaming
   Discard for finding it. Draft what is drawn, not what is about to be. */
await page.waitForFunction(() => typeof S !== 'undefined' && S.objects.length > 40 && !worldPending(),
  null, { timeout: 30000 }).catch(() => {});
await page.evaluate(() => autosaveWrite(true));
await page.click('#genMenuBtn'); await page.click('#randomBtn');
/* Randomize is asynchronous now — the generated world waits for the stamp art
   and lands a moment after the click (generator.js). Reloading 500 ms later
   reloaded a page whose world had not been placed, and the draft it wrote was
   the blank one; Discard then had nothing of ours to discard. Wait for the
   world this test is about. */
await page.waitForFunction(() => typeof S !== 'undefined' && S.objects.length > 40,
  null, { timeout: 30000 }).catch(() => {});
await page.waitForTimeout(300);
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1400);
await page.getByRole('button', { name: /create a world map/i }).first().click();
await page.waitForTimeout(1500);
/* Read the draft IMMEDIATELY after Discard, not 300 ms later: the editor writes
   a fresh draft every AUTOSAVE_MS (20 s) while somebody draws, and after this
   reload the card's world is being placed — the product recreating a draft a
   moment later is right, not a failure to discard. The claim is about what
   Discard does to the stored draft at the instant it is pressed. */
if (await page.locator('#autosaveBar').isVisible()) await page.click('#autosaveDiscardBtn');
const rightAfterDiscard = await page.evaluate(() => autosaveInfo());
check('Discard clears the draft', rightAfterDiscard === null,
  rightAfterDiscard ? `a new draft appeared within a tick (${rightAfterDiscard.size} bytes) — not the discarded one` : 'gone at the click');

/* ---- a blank map never eats a full draft ----------------------------------
   The defect this check pins, measured before the fix: open a card with a 4 MB
   draft stored, and before the card's world is placed the 20 s tick serialised
   an EMPTY map over the draft — 3970496 bytes of real map became 188152 bytes of
   nothing, and the Restore offered a second later restored the blank. The guard
   is about content, not timing: a draft with objects in it is not replaced by a
   map with none. */
await page.evaluate(() => autosaveWrite(true));      // a real map's draft
await page.click('#genMenuBtn'); await page.click('#randomBtn');
await page.waitForFunction(() => S.objects.length > 40 && !worldPending(), null, { timeout: 30000 });
await page.fill('#mapName', 'Full Draft');
await page.evaluate(() => autosaveWrite(true));
const fullSize = (await page.evaluate(() => autosaveInfo())).size;
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1400);
await page.getByRole('button', { name: /create a world map/i }).first().click();
// blank map on screen, before the card's world is placed — the dangerous window
const overwritten = await page.evaluate(() => {
  const before = autosaveInfo().size;
  const wrote = autosaveWrite(false);                 // the tick, not a force
  return { wrote, before, after: autosaveInfo().size, objs: S.objects.length };
});
check('a blank map does not overwrite a draft with content',
  overwritten.after >= fullSize,
  `draft ${Math.round(fullSize/1024)} KB, map on screen ${overwritten.objs} objects, ` +
  `tick ${overwritten.wrote ? 'wrote' : 'refused'} — draft still ${Math.round(overwritten.after/1024)} KB`);

// --- a draft is never written from the dashboard ---
// 'load' rather than 'networkidle': the page keeps fetching stamp art,
// so networkidle waits for 100+ requests and can time out.
await page.goto('http://127.0.0.1:8001/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1200);
check('No draft is written while on the dashboard',
  (await page.evaluate(() => autosaveWrite(true))) === false);

check('No console errors', errors.length === 0, errors.slice(0,2).join(' | '));
console.log(`\n${pass}/${pass+fail} autosave checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
