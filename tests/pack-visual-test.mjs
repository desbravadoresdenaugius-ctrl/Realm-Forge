// Visual proof: place the whole watercolour pack on a real map and screenshot it.
import { chromium } from 'playwright';
import fs from 'fs';
const BASE = 'http://127.0.0.1:8001/index.html';
const OUT = new URL('./results/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (n, ok, d='') => { results.push({n,ok}); console.log(`${ok?'PASS':'FAIL'}  ${n}${d?' — '+d:''}`); };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });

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
page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });

await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
// the plates arrive from the worker, and abandonPlates() clears the map on the way
// through the door; placing stamps while a plate is still landing loses half of them
await page.waitForFunction(() => document.querySelectorAll('#styleCards .card canvas').length === 6,
  null, { timeout: 30000 });
await page.getByRole('button',{name:/create a world map/i}).first().click();
await page.waitForTimeout(1800);

// A spread of stamps from every category, laid out in rows so the pack reads as one set.
const layout = [
  ['castle', .20, .28], ['town', .32, .24], ['village', .43, .29], ['city', .55, .22], ['hamlet', .66, .28],
  ['mountain', .22, .48], ['snowpeak', .34, .50], ['volcano', .46, .47], ['mesa', .58, .51], ['canyon', .70, .46],
  ['forest', .24, .68], ['jungle', .36, .70], ['mangrove', .48, .67], ['swamp', .60, .71], ['oasis', .72, .66],
  ['ship', .80, .40], ['dragon', .14, .60], ['waterfall', .84, .58], ['lighthouse', .88, .30], ['compass', .90, .72],
];
for (const [id, fx, fy] of layout) {
  await page.evaluate(([id, fx, fy]) => {
    const rf = window.__rf, box = document.getElementById('mapCanvas').getBoundingClientRect();
    rf.S.objects.push({ type: 'png:'+id, x: fx*1600, y: fy*1000, size: 150, rot: 0, flip: false,
                        layer: rf.S.activeLayer, id: 'vis-'+id });
    rf.render();
  }, [id, fx, fy]);
}
await page.waitForTimeout(900);
const placed = await page.evaluate(() => window.__rf.S.objects.filter(o => String(o.type).startsWith('png:')).length);
check('20 watercolour stamps placed', placed === 20, String(placed));

// confirm every one of them actually has decoded artwork behind it
const missing = await page.evaluate(() => {
  const out = [];
  window.__rf.S.objects.filter(o => String(o.type).startsWith('png:')).forEach(o => {
    const id = o.type.slice(4);
    const img = window.__rf.spriteImages[id];
    if (!img || !img.complete || img.naturalWidth === 0) out.push(id);
  });
  return out;
});
check('Every placed stamp has decoded art', missing.length === 0, missing.join(',') || 'none');

await page.screenshot({ path: OUT + '36-pack-in-map.png', fullPage: false });
await page.locator('#mapCanvas').screenshot({ path: OUT + '36-pack-map-canvas.png' });

console.log(`\n${results.filter(r=>r.ok).length}/${results.length} visual checks passed`);
console.log('errors:', errors.length ? errors.slice(0,3) : 'clean');
await browser.close();
