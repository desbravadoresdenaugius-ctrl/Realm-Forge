import { chromium } from 'playwright';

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

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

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
const check = (n, ok, extra='') => { ok ? pass++ : fail++; console.log(`${ok?'PASS':'FAIL'}  ${n}${extra?' — '+extra:''}`); };
// The plates bake in a worker. Opening a door is safe while they are in flight —
// the door cancels them — but a test that then measures *the map* has to wait for
// the last plate to land, or it races the cancel path.
const settlePlates = () => page.waitForFunction(
  () => document.querySelectorAll('#styleCards .card canvas').length === 6,
  null, { timeout: 30000 }).catch(() => {});

// 'load' rather than 'networkidle': the page keeps fetching stamp art,
// so networkidle waits for 100+ requests and can time out.
await page.goto('http://127.0.0.1:8001/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1500);
await settlePlates();
await page.click('text=Create a world map');
await page.waitForTimeout(2500);
await page.click('#randomBtn'); await page.waitForTimeout(800);

const loaded = await page.evaluate(() => [...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family));
check('4 fantasy fonts load', ['Cinzel','IMFellEnglish','UncialAntiqua','PirataOne'].every(f=>loaded.includes(f)), loaded.join(','));

await openPane(page, 'tool', 'text');
const opts = await page.locator('#fontSelect option').allTextContents();
check('Font select lists 6 faces', opts.length === 6, String(opts.length));

// place a label in Cinzel
await openPane(page, 'tool');
await page.selectOption('#fontSelect', 'Cinzel');
await page.waitForTimeout(200);
await page.click('.tool-btn[data-tool="text"]');
const box = await page.locator('#mapCanvas').boundingBox();
await page.mouse.click(box.x + box.width*0.5, box.y + box.height*0.5);
await page.waitForTimeout(300);
const labelFont = await page.evaluate(() => window.__rf.S.texts[window.__rf.S.texts.length-1].font);
check('Label saved with Cinzel', labelFont === 'Cinzel', labelFont);

// layer filter: water sepia
await openPane(page, 'map');
const waterRow = page.locator('.layer-row', { hasText: 'Water' });
await waterRow.click(); await page.waitForTimeout(200);
await waterRow.locator('select').nth(1).selectOption('sepia');
await page.waitForTimeout(400);
check('Water filter set to sepia', await page.evaluate(() => window.__rf.S.layers.find(l=>l.id==='water').filter) === 'sepia');

// check the canvas actually rendered (non-blank pixel sample)
const sample = await page.evaluate(() => {
  const c = document.querySelector('#mapCanvas');
  const g = c.getContext('2d');
  const d = g.getImageData(10, 10, 1, 1).data;
  return [d[0], d[1], d[2], d[3]];
});
check('Canvas paints pixels', sample[3] === 255, JSON.stringify(sample));

// filter persists save/load
await page.click('#saveBtn'); await page.waitForTimeout(200);
await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1200);
await page.click('text=Create a world map'); await page.waitForTimeout(1500);
await page.click('#loadBtn'); await page.waitForTimeout(1000);
check('Filter persists through save', await page.evaluate(() => window.__rf.S.layers.find(l=>l.id==='water').filter) === 'sepia');

// export with filter active (no crash)
await openPane(page, 'scene');
await page.selectOption('#exportSize', '2048');
const dl = page.waitForEvent('download', {timeout: 20000});
await page.click('#exportBtn');
const d = await dl;
await d.saveAs('/tmp/filter-export.png');
check('Export works with layer filters', true);

await page.click('.tool-btn[data-tool="select"]');
await page.waitForTimeout(300);
await page.screenshot({ path: 'tests/results/20-fonts-filters.png' });
console.log(`\n${pass}/${pass+fail} font & filter checks passed`);
if (errors.length) { console.log('ERRORS:\n'+errors.join('\n')); process.exit(1); } else console.log('No console/page errors');
await browser.close();
