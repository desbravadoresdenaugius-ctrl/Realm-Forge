import { chromium } from 'playwright';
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
const check = (name, ok, extra='') => { ok ? pass++ : fail++; console.log(`${ok?'PASS':'FAIL'}  ${name}${extra?' — '+extra:''}`); };
// The plates bake in a worker. Opening a door is safe while they are in flight —
// the door cancels them — but a test that then measures *the map* has to wait for
// the last plate to land, or it races the cancel path.
const settlePlates = () => page.waitForSelector('#cityShowcase', { timeout: 15000 }).catch(() => {});

// 'load' rather than 'networkidle': the page keeps fetching stamp art,
// so networkidle waits for 100+ requests and can time out.
await page.goto('http://127.0.0.1:8001/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1200);
await settlePlates();
await page.click('text=Create a world map');
await page.waitForTimeout(1200);
await page.click('#genMenuBtn'); await page.click('#randomBtn');
await page.waitForTimeout(800);

// panel present
await openPane(page, 'map');
check('Layer panel renders 10 layers (water, land, paths, 5 stamp bands, labels, light)', await page.locator('.layer-row').count() === 10);

// click a layer -> props visible
await page.locator('.layer-row').first().click();
await page.waitForTimeout(200);
check('Selected layer shows opacity slider', await page.locator('.layer-row.sel .layer-props input[type=range]').isVisible());
check('Default top layer is Light & Shadow', (await page.locator('.layer-row').first().locator('.lyr-name').textContent()) === 'Light & Shadow');

// change opacity of objects layer
// The single Objects / Sprites row became four depth bands. These checks use
// Props, which is the band every new stamp lands on by default.
const objRow = page.locator('.layer-row', { hasText: 'Stamps: Props' });
await objRow.click(); await page.waitForTimeout(150);
await objRow.locator('input[type=range]').fill('30');
await page.waitForTimeout(300);
check('Opacity set to 30%', (await page.evaluate(() => window.__rf && window.__rf.S ? window.__rf.S.layers.find(l=>l.id==='stampProps').opacity : null)) === 0.3, JSON.stringify(await page.evaluate(() => window.__rf && window.__rf.S ? window.__rf.S.layers.find(l=>l.id==='stampProps').opacity : null)));

// blend mode
await objRow.locator('select').first().selectOption('multiply');
await page.waitForTimeout(200);
check('Blend set to multiply', (await page.evaluate(() => window.__rf.S.layers.find(l=>l.id==='stampProps').blend)) === 'multiply');

// hide water
const waterRow = page.locator('.layer-row', { hasText: 'Water' });
await waterRow.locator('input[type=checkbox]').uncheck();
await page.waitForTimeout(200);
check('Water layer hidden', (await page.evaluate(() => window.__rf.S.layers.find(l=>l.id==='water').visible)) === false);
await waterRow.locator('input[type=checkbox]').check();

// lock objects layer, then try to place stamp
await objRow.locator('button.icobtn').click(); await page.waitForTimeout(150);
check('Objects layer locked', (await page.evaluate(() => window.__rf.S.layers.find(l=>l.id==='stampProps').locked)) === true);
const before = await page.evaluate(() => window.__rf.S.objects.length);
await page.click('.tool-btn[data-tool="stamp"]');
const box = await page.locator('#mapCanvas').boundingBox();
await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.3);
await page.waitForTimeout(300);
const after = await page.evaluate(() => window.__rf.S.objects.length);
check('Locked layer blocks stamp placement', before === after, `${before} -> ${after}`);
await openPane(page, 'map');
await objRow.locator('button.icobtn').click();

// rename layer
const labelsRow = page.locator('.layer-row', { hasText: 'Labels' });
await labelsRow.locator('.lyr-name').dblclick();
await page.waitForTimeout(150);
await page.locator('.layer-row input[type=text]').fill('Territory names');
await page.keyboard.press('Enter');
await page.waitForTimeout(200);
check('Layer renamed', (await page.evaluate(() => window.__rf.S.layers.find(l=>l.id==='labels').name)) === 'Territory names');

// add + delete layer
await page.click('#addLayerBtn'); await page.waitForTimeout(200);
check('Add layer works', await page.locator('.layer-row').count() === 11);
await page.click('#delLayerBtn'); await page.waitForTimeout(200);
check('Delete layer works', await page.locator('.layer-row').count() === 10);

// save/load persists layers
await page.evaluate(() => { window.__rf.S.layers.find(l=>l.id==='stampProps').opacity = 0.66; });
await page.click('#fileMenuBtn'); await page.click('#saveBtn'); await page.waitForTimeout(200);
await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1000);
await page.click('text=Create a world map'); await page.waitForTimeout(1000);
await page.click('#fileMenuBtn'); await page.click('#loadBtn'); await page.waitForTimeout(800);
check('Layers persist through save/load', Math.abs((await page.evaluate(() => window.__rf.S.layers.find(l=>l.id==='stampProps').opacity)) - 0.66) < 0.01);

await page.screenshot({ path: 'tests/results/16-layers.png' });
console.log(`\n${pass}/${pass+fail} layer checks passed`);
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
else console.log('No console/page errors');
await browser.close();
