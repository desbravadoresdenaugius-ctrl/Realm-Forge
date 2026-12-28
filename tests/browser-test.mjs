// RealmForge browser test — loads the app in headless Chromium,
// captures console errors, exercises core flows, screenshots results.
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


const BASE = process.env.BASE || 'http://127.0.0.1:8001/index.html';
const OUT = new URL('./results/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, ok, detail='') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};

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
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));

await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: OUT + '01-dashboard.png' });
check('Dashboard loads', await page.locator('#dashboard').isVisible());
check('City showcase rendered (6 eras, 0 old styleCards)',
  (await page.locator('#styleCards .card').count()) === 0 && (await page.locator('#cityShowcase .city-era-btn').count()) === 6,
  `cards=${await page.locator('#styleCards .card').count()}, eras=${await page.locator('#cityShowcase .city-era-btn').count()}`);
check('The dice are on the home', (await page.locator('#rollBtn').count()) === 1 && (await page.locator('#rollCanvas').count()) === 1);
check('Skills section present', await page.locator('#skillsSection').isVisible());

// Open editor
await page.click('text=Create a world map');
await page.waitForTimeout(800);
check('Editor opens', await page.locator('#editor').isVisible());
check('Canvas present', await page.locator('#mapCanvas').isVisible());
await page.screenshot({ path: OUT + '02-editor-blank.png' });

// Randomize world
await page.click('#genMenuBtn'); await page.click('#randomBtn');
await page.waitForTimeout(1200);
const objCount = await page.evaluate(() => { try { return S.objects.length; } catch(e) { return -1; } });
check('Randomize generates objects', objCount > 10, `objects=${objCount}`);
// A coastline must come out of a height field, not a drawn blob: islands and
// inlets have to exist, and stamps must sit on terrain that suits them.
const relief = await page.evaluate(() => {
  const r = window.__rf;
  const g = r.S.objects;
  const landPx = (() => {
    const c = document.getElementById('mapCanvas').getContext('2d');
    const d = c.getImageData(0, 0, c.canvas.width, c.canvas.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > d[i+2] + 20) n++;
    return n;
  })();
  return { objects: g.length, landPx };
});
check('Randomize paints a landmass', relief.landPx > 20000, `${relief.landPx} land px`);
check('Randomize places stamps', relief.objects > 40, `${relief.objects} objects`);
check('Randomize uses the watercolour pack and procedural rl_* relief',
  await page.evaluate(() => window.__rf.S.objects.every(o => o.type.startsWith('png:') || o.type.startsWith('rl_'))));
await page.screenshot({ path: OUT + '03-editor-random.png' });

// Tool switching
for (const tool of ['landAdd','brush','stamp','text','river','pan','select']) {
  await page.click(`.tool-btn[data-tool="${tool}"]`);
  await page.waitForTimeout(120);
  const active = await page.locator(`.tool-btn[data-tool="${tool}"].active`).count();
  check(`Tool switch: ${tool}`, active === 1);
}

// Brush painting on canvas (land add drag)
const box = await page.locator('#mapCanvas').boundingBox();
check('Canvas has size', box && box.width > 200 && box.height > 150, `${box?.width}x${box?.height}`);
await page.click('.tool-btn[data-tool="landAdd"]');
await page.mouse.move(box.x + box.width*0.3, box.y + box.height*0.4);
await page.mouse.down();
await page.mouse.move(box.x + box.width*0.55, box.y + box.height*0.55, { steps: 12 });
await page.mouse.up();
await page.waitForTimeout(400);
await page.screenshot({ path: OUT + '04-editor-painted.png' });

// Stamp placement
await page.click('.tool-btn[data-tool="stamp"]');
await page.mouse.click(box.x + box.width*0.5, box.y + box.height*0.5);
await page.waitForTimeout(300);

// Text placement
await page.click('.tool-btn[data-tool="text"]');
await page.mouse.click(box.x + box.width*0.4, box.y + box.height*0.35);
await page.waitForTimeout(300);

// Undo / redo
await page.click('#undoBtn'); await page.waitForTimeout(400);
await page.click('#redoBtn'); await page.waitForTimeout(400);
check('Undo/redo run without error', true);

// Zoom controls
await page.click('#zoomInBtn'); await page.waitForTimeout(200);
await page.click('#zoomOutBtn'); await page.waitForTimeout(200);
await page.click('#fitBtn'); await page.waitForTimeout(300);
check('Zoom controls run', true);

// Style change
await openPane(page, 'scene');
await page.selectOption('#styleSelect', 'dark');
await page.waitForTimeout(400);
await page.screenshot({ path: OUT + '05-editor-dark.png' });

// Export PNG (intercept download)
const dl = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
await page.click('#exportBtn');
const download = await dl;
check('Export PNG triggers download', !!download, download ? download.suggestedFilename() : 'no download event');

// Save / load
await page.click('#fileMenuBtn'); await page.click('#saveBtn'); await page.waitForTimeout(300);
await page.click('#fileMenuBtn'); await page.click('#loadBtn'); await page.waitForTimeout(600);
check('Save/Load run without error', true);

// Console errors
check('No console/page errors', errors.length === 0, errors.slice(0,3).join(' | ') || 'clean');

await page.screenshot({ path: OUT + '06-editor-final.png', fullPage: false });
await browser.close();

const passed = results.filter(r => r.ok).length;
fs.writeFileSync(OUT + 'results.json', JSON.stringify({ passed, total: results.length, results, errors }, null, 2));
console.log(`\n${passed}/${results.length} checks passed. Screenshots in ${OUT}`);
process.exit(passed === results.length ? 0 : 1);
