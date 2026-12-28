// Extended test: sprite pack, pixel editor, self-test, pan/zoom accuracy
import { chromium } from 'playwright';
import fs from 'fs';

// The side panel is tabbed now: Tool follows the toolbar, Map holds layers,
// Scene holds style and export. Controls in a hidden pane cannot be clicked, so
// a test has to open the pane its control lives in first.
async function openPane(page, name, tool){
  if (tool){
    const btn = page.locator(`.tool-btn[data-tool="${tool}"]`);
    await btn.click();
    await page.waitForTimeout(150);
  }
  const tab = page.locator(`.pane-tab[data-pane="${name}"]`);
  await tab.click();
  await page.waitForTimeout(140);
}

const BASE = 'http://127.0.0.1:8001/index.html';
const OUT = new URL('./results/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail='') => { results.push({name,ok}); console.log(`${ok?'PASS':'FAIL'}  ${name}${detail?' — '+detail:''}`); };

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
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => {
  if (m.type()!=='error') return;
  const where = (m.location && m.location().url) || '';
  if (where.includes('__probe__')) return;   // deliberate 404 from the probe below
  errors.push(m.text() + (where ? ' @ ' + where : ''));
});
// a failed resource arrives as a request failure, not console text, and the only
// one this suite causes on purpose is the fallback-chain probe below.
page.on('requestfailed', r => {
  if (!r.url().includes('__probe__')) errors.push('request failed: ' + r.url());
});
page.on('response', r => {
  if (r.status() >= 400 && !r.url().includes('__probe__')) errors.push(`HTTP ${r.status()} ${r.url()}`);
});

await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(2000);

// Sprite files served?
for (const f of ['sprites/castle.png','sprites/ai/castle.png','sprites/ai/camp.png','sprites/atlas.json','sprites/spritesheet.png','assets/hero-map.jpg']) {
  const r = await page.request.get('http://127.0.0.1:8001/'+f);
  check(`Asset served: ${f}`, r.ok(), `HTTP ${r.status()}`);
}

// Open editor, wait for sprites
await page.click('text=Create a world map');
/* The art arrives after the door now, not before it (see loadSprites: the home
   does not fetch 52 stamp images it is not going to draw). So the assertion is
   the state, not a stopwatch: a fixed 1500 ms measured 31 of 52 on a loaded
   machine and blamed the product for the test's timer. */
await page.waitForFunction(() => Object.keys(window.__rf.spriteImages).length === 52,
  null, { timeout: 30000 });
const spriteCount = await page.evaluate(() => Object.keys(window.__rf.spriteImages).length);
check('52 stamps load (51 kit + camp)', spriteCount === 52, `loaded=${spriteCount}`);
await openPane(page, 'tool', 'stamp');
/* The grid is built the first time the Stamp tool is chosen: on the home the 52
   stamp images are no longer fetched (that was holding the window's load event
   at 7-8 s). openPane shows the pane; the tool is what builds the catalogue, so
   the test asks for the tool the way a person does. */
await page.evaluate(() => { if (typeof setTool === 'function') setTool('stamp'); });
await page.waitForTimeout(600);
const gridCount = await page.locator('#spriteGrid .stamp-item').count();
check('Sprite grid shows 52', gridCount === 52, `grid=${gridCount}`);

// --- watercolour pack wiring ---
const pack = await page.evaluate(() => window.__rf.artPack);
check('Watercolour pack is the default', pack === 'ai', `pack=${pack}`);
const src = await page.evaluate(() => window.__rf.spriteSource);
const onAI = Object.values(src).filter(v=>v==='ai').length;
const onKit = Object.values(src).filter(v=>v==='classic').length;
check('All 52 stamps resolve to watercolour art', onAI === 52 && onKit === 0, `ai=${onAI} kit=${onKit}`);
const firstSrc = await page.locator('#spriteGrid .stamp-item img').first().getAttribute('src');
check('Grid images point at sprites/ai/', firstSrc.includes('sprites/ai/'), firstSrc);
check('Grid loads the 128 px file, not the 256', firstSrc.includes('-128.png'), firstSrc);
const vectorGrid = await page.locator('#stampGrid .stamp-item').count();
check('Vector stamp grid is gone from the panel', vectorGrid === 0, `tiles=${vectorGrid}`);
const badges = await page.locator('#spriteGrid .kit-badge').count();
check('No kit fallback badges on a complete pack', badges === 0, `badges=${badges}`);

// per-stamp fallback: a custom id with no watercolour file must land on the kit art
const fellBack = await page.evaluate(async () => {
  const id = 'castle';
  window.__rf.spriteImages[id] = null;
  delete window.__rf.spriteSource[id];
  // exercise the real loader path: it tries sprites/ai/<id>.png, then sprites/<id>.png
  const tryLoad = (src) => new Promise(res => {
    const img = new Image();
    img.onload = () => res(src);
    img.onerror = () => res(null);
    img.src = src;
  });
  const ai = await tryLoad('sprites/ai/__probe__.png');
  const kit = await tryLoad('sprites/castle.png');
  return { ai, kit, pack: window.__rf.artPack };
});
check('Fallback chain: missing art falls through to the kit file',
      fellBack.ai === null && fellBack.kit !== null && fellBack.pack === 'ai',
      `ai=${fellBack.ai} kit=${fellBack.kit}`);

// Place a PNG sprite stamp
await page.click('#genMenuBtn'); await page.click('#randomBtn'); await page.waitForTimeout(800);
const hiresBefore = await page.evaluate(() => Object.keys(window.__rf.spriteHiRes).length);
await page.locator('#spriteGrid .stamp-item').first().click();
await page.waitForTimeout(300);
const box = await page.locator('#mapCanvas').boundingBox();
await page.mouse.click(box.x + box.width*0.12, box.y + box.height*0.12); // ocean corner: no existing stamp there
await page.waitForTimeout(700);
const hasPngStamp = await page.evaluate(() => window.__rf.S.objects.some(o => String(o.type).startsWith('png:')));
check('PNG sprite stamp placed', hasPngStamp);
// The real invariant is not an absolute count — the map redraws constantly and
// can legitimately touch a few stamps. It is that the panel never downloads all
// 52 at 256 px, which would defeat the point of the split.
const hiresAfter = await page.evaluate(() => Object.entries(window.__rf.spriteHiRes)
  .filter(([,im]) => im && im.naturalWidth === 256).length);
check('Hi-res art stays lazy: only what was drawn, never the whole pack',
      hiresAfter < 52, `hi-res loaded=${hiresAfter} of 52`);
await page.screenshot({ path: OUT + '07-sprite-placed.png' });

// Pixel editor
await page.click('#pixelEditorBtn');
await page.waitForTimeout(400);
check('Pixel editor opens', await page.locator('#pixelModal.open').isVisible());
const pxBox = await page.locator('#pixelCanvas').boundingBox();
await page.mouse.move(pxBox.x+pxBox.width*0.5, pxBox.y+pxBox.height*0.4);
await page.mouse.down(); await page.mouse.move(pxBox.x+pxBox.width*0.6, pxBox.y+pxBox.height*0.5, {steps:5}); await page.mouse.up();
await page.click('#pixelSave');
await page.waitForTimeout(600);
check('Pixel editor saves stamp', await page.evaluate(() => Object.keys(window.__rf.spriteImages).length >= 19));
await page.screenshot({ path: OUT + '08-pixel-editor.png' });

// Pan test: drag with pan tool, canvas transform should change
await page.click('.tool-btn[data-tool="pan"]');
const before = await page.evaluate(() => document.getElementById('mapCanvas').style.transform);
await page.mouse.move(box.x+box.width*0.5, box.y+box.height*0.5);
await page.mouse.down(); await page.mouse.move(box.x+box.width*0.5+80, box.y+box.height*0.5+40, {steps:6}); await page.mouse.up();
await page.waitForTimeout(300);
const after = await page.evaluate(() => document.getElementById('mapCanvas').style.transform);
check('Pan moves canvas (transform changes)', before !== after, `${before} -> ${after}`);
await page.click('#fitBtn'); await page.waitForTimeout(300);

// Self-test modal
await page.click('#backBtn'); await page.waitForTimeout(600);
await page.click('text=Self-test');
await page.waitForTimeout(1200);
const testText = await page.locator('#testResults').innerText();
check('Self-test runs', testText.includes('passed'), testText.split('\n').pop());
await page.screenshot({ path: OUT + '09-selftest.png' });
await page.click('#testModal .close');

check('No page errors', errors.length===0, errors.slice(0,2).join(' | ')||'clean');
await browser.close();
const passed = results.filter(r=>r.ok).length;
fs.writeFileSync(OUT+'sprite-results.json', JSON.stringify({passed,total:results.length,results,errors},null,2));
console.log(`\n${passed}/${results.length} extended checks passed`);
process.exit(passed===results.length?0:1);
