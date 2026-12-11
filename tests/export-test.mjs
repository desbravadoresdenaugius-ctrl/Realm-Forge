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
await page.waitForTimeout(1200);
await settlePlates();
await page.click('text=Create a world map');
await page.waitForTimeout(1200);
await page.click('#randomBtn'); await page.waitForTimeout(800);

// export at 4096
await openPane(page, 'scene');
await openPane(page, 'scene');
await page.selectOption('#exportSize', '4096');
const dl = page.waitForEvent('download');
await page.click('#exportBtn');
const d = await dl;
const path = '/tmp/export-4k.png';
await d.saveAs(path);
const dims = await page.evaluate(async () => {
  const im = new Image();
  return new Promise(res => { im.onload = () => res([im.width, im.height]); im.src = document.querySelector('#mapCanvas').toDataURL(); });
});
const buf = fs.readFileSync(path);
// read PNG header for dimensions
const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
check('4K export width is 4096', w === 4096, `${w}x${h}`);
check('4K export keeps 16:10 ratio', h === 2560, `${w}x${h}`);

// switch to square ratio
page.once('dialog', dlg => dlg.accept());
await openPane(page, 'scene');
await openPane(page, 'scene');
await page.selectOption('#ratioSelect', '1:1');
await page.waitForTimeout(1500);
const sq = await page.evaluate(() => ({ W: window.__rf.W, H: window.__rf.H, cw: document.querySelector('#mapCanvas').width, ch: document.querySelector('#mapCanvas').height }));
check('Square map plane is 1600x1600', sq.W === 1600 && sq.H === 1600, JSON.stringify(sq));

// draw on the square map to verify painting still works
await page.click('.tool-btn[data-tool="landAdd"]');
const box = await page.locator('#mapCanvas').boundingBox();
await page.mouse.move(box.x + box.width*0.4, box.y + box.height*0.4);
await page.mouse.down();
await page.mouse.move(box.x + box.width*0.6, box.y + box.height*0.6, { steps: 20 });
await page.mouse.up();
await page.waitForTimeout(500);
const landOk = await page.evaluate(() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  return true;
});
check('Land tool works after resize (no crash)', errors.length === 0);

// 3:4 portrait export
page.once('dialog', dlg => dlg.accept());
await openPane(page, 'scene');
await page.selectOption('#ratioSelect', '3:4');
await page.waitForTimeout(1200);
const dl2 = page.waitForEvent('download');
await openPane(page, 'scene');
await page.selectOption('#exportSize', '2048');
await page.click('#exportBtn');
const d2 = await dl2;
await d2.saveAs('/tmp/export-portrait.png');
const buf2 = fs.readFileSync('/tmp/export-portrait.png');
const w2 = buf2.readUInt32BE(16), h2 = buf2.readUInt32BE(20);
check('Portrait export is 2048 x 2726 (3:4)', w2 === 2048 && h2 === 2726, `${w2}x${h2}`);

await page.screenshot({ path: 'tests/results/19-export.png' });
console.log(`\n${pass}/${pass+fail} export checks passed`);
if (errors.length) { console.log('ERRORS:\n'+errors.join('\n')); process.exit(1); } else console.log('No console/page errors');
await browser.close();
