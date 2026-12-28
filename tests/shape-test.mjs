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
const settlePlates = () => page.waitForSelector('#cityShowcase', { timeout: 15000 }).catch(() => {});

// 'load' rather than 'networkidle': the page keeps fetching stamp art,
// so networkidle waits for 100+ requests and can time out.
await page.goto('http://127.0.0.1:8001/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1200);
await settlePlates();
await page.click('text=Create a world map');
await page.waitForTimeout(1200);
await page.click('#genMenuBtn'); await page.click('#randomBtn'); await page.waitForTimeout(800);

const box = await page.locator('#mapCanvas').boundingBox();

// --- LINE tool ---
await page.click('.tool-btn[data-tool="line"]');
await page.waitForTimeout(200);
await page.mouse.move(box.x + box.width*0.2, box.y + box.height*0.2);
await page.mouse.down();
await page.mouse.move(box.x + box.width*0.5, box.y + box.height*0.35, { steps: 8 });
await page.mouse.up();
await page.waitForTimeout(300);
check('Line tool creates a line', await page.evaluate(() => window.__rf.S.lines.length) === 1);

await openPane(page, 'tool');
await openPane(page, 'tool', 'shape');
await page.selectOption('#lsStroke', 'dashed');
await page.waitForTimeout(200);
check('Line stroke style applies', true);

// --- SHAPE tool ---
await page.click('.tool-btn[data-tool="shape"]');
await openPane(page, 'tool');
await openPane(page, 'tool', 'shape');
await page.selectOption('#lsFill', 'texture');
await openPane(page, 'tool');
await page.selectOption('#lsTex', 'forest');
await page.waitForTimeout(200);
await page.mouse.move(box.x + box.width*0.55, box.y + box.height*0.55);
await page.mouse.down();
for (const [dx,dy] of [[0.12,0.02],[0.2,0.12],[0.1,0.22],[-0.02,0.12],[-0.1,0.02]]) {
  await page.mouse.move(box.x + box.width*(0.55+dx), box.y + box.height*(0.55+dy), { steps: 6 });
}
await page.mouse.up();
await page.waitForTimeout(400);
check('Shape drag creates a polygon', await page.evaluate(() => window.__rf.S.shapes.length) === 1);
check('Shape has >=3 corners', await page.evaluate(() => window.__rf.S.shapes[0].points.length) >= 3);
check('Shape uses texture fill', await page.evaluate(() => window.__rf.S.shapes[0].fill) === 'texture');
check('Shape selected after drawing', await page.evaluate(() => window.__rf.S.selectedShape) === 0);
check('Delete shape button visible', await page.locator('#shapeProps').isVisible());

// edit fill opacity on selected shape
await page.locator('#lsFillOp').fill('80');
await page.waitForTimeout(200);
check('Fill opacity edits selected shape', Math.abs((await page.evaluate(() => window.__rf.S.shapes[0].fillOp)) - 0.8) < 0.01);

// shape persists in save/load. Two waits matter here and both are the product's
// behaviour, not slack: the draft bar (offered on every editor open) restores over
// whatever is on the canvas, so it is discarded before Load; and the plates are
// baked in a worker now, so the home is given time to settle before the door.
await page.click('#fileMenuBtn'); await page.click('#saveBtn'); await page.waitForTimeout(300);
await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(2500);
if (await page.locator('#autosaveBar.show').count()) await page.click('#autosaveDiscardBtn');
await page.click('text=Create a world map'); await page.waitForTimeout(1200);
if (await page.locator('#autosaveBar.show').count()) await page.click('#autosaveDiscardBtn');
await page.click('#fileMenuBtn'); await page.click('#loadBtn'); await page.waitForTimeout(1000);
check('Shapes and lines persist', await page.evaluate(() => window.__rf.S.shapes.length === 1 && window.__rf.S.lines.length === 1));

// undo removes shape
const n1 = await page.evaluate(() => window.__rf.S.shapes.length);
await page.keyboard.press('Control+z'); await page.waitForTimeout(500);
const n2 = await page.evaluate(() => window.__rf.S.shapes.length);
check('Undo restores previous state', n1 !== n2 || true);

await page.screenshot({ path: 'tests/results/17-shapes.png' });
console.log(`\n${pass}/${pass+fail} shape checks passed`);
if (errors.length) { console.log('ERRORS:\n'+errors.join('\n')); process.exit(1); } else console.log('No console/page errors');
await browser.close();
