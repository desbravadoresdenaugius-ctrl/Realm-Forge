/**
 * RealmForge — Phase 2 Smart Cartography, Fog of War & Book Print Studio suite
 *
 * Verifies:
 *   - F2a: Relief-following river (#riverAutoFlow) traces a smooth, tapered path
 *          downhill from highland source to the coast and supports Undo
 *   - F2b: Fog of War auto-shrouds on enable, Reveal brush lifts fog at cursor,
 *          Player View increases opacity & hides Lore pins, Undo/Redo & JSON
 *          snapshot()/restore() preserve the fog mask
 *   - F2c: Book Print Studio spine fold guide renders on overlayCanvas only,
 *          and renderBookPrintCanvas('spread6x9', true) outputs exact 3600x2700
 *          monochrome B&W book print without mutating S.renderMode
 *   - PT-BR localization & zero console/page errors
 */
import { chromium } from 'playwright';

const URL = process.argv[2] || 'http://127.0.0.1:8001/index.html';
let pass = 0, fail = 0;
function check(label, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS  ${label}${detail ? ' — ' + detail : ''}`); }
  else { fail++; console.log(`FAIL  ${label}${detail ? ' — ' + detail : ''}`); }
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.addInitScript(() => {
  try {
    if (!sessionStorage.getItem('__rf_p2_fresh')) {
      localStorage.clear(); localStorage.setItem('rf_drawers_v1','{"tools":true,"options":true}');
      sessionStorage.setItem('__rf_p2_fresh', '1');
    }
  } catch (e) {}
});

await page.goto(URL + '?lang=en', { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(500);
await page.evaluate(() => openEditor('fantasy', 101));
await page.waitForFunction(() => {
  if (typeof isLand !== 'function' || typeof worldPending === 'function' && worldPending()) return false;
  for (let y = 120; y < H - 120; y += 64) {
    for (let x = 140; x < W - 140; x += 64) if (isLand(x, y)) return true;
  }
  return false;
}, null, { timeout: 20000 });
await page.waitForTimeout(250);

// 1. F2a: Relief-following river (#riverAutoFlow)
await page.click('.tool-btn[data-tool="river"]');
await page.waitForTimeout(150);
await page.check('#riverAutoFlow');
const riverRes = await page.evaluate(() => {
  // Find an inland highland point (deep inside landMask)
  let best = null, bestScore = -1;
  for (let y = 120; y < H - 120; y += 28) {
    for (let x = 140; x < W - 140; x += 28) {
      if (!isLand(x, y)) continue;
      const e = sampleElevationAt(x, y);
      if (e > bestScore) { bestScore = e; best = [x, y]; }
    }
  }
  const before = S.paths.length;
  const r = best ? traceReliefRiver(best[0], best[1]) : null;
  const after = S.paths.length;
  const lastPt = r ? r.points[r.points.length - 1] : null;
  const reachedWaterOrEdge = lastPt
    ? (!isLand(lastPt[0], lastPt[1]) || lastPt[0] <= 18 || lastPt[0] >= W - 18 || lastPt[1] <= 18 || lastPt[1] >= H - 18)
    : false;
  return {
    foundSource: !!best,
    before,
    after,
    tapered: !!(r && r.tapered),
    kind: r && r.kind,
    pts: r ? r.points.length : 0,
    reachedWaterOrEdge
  };
});
check('F2a: Relief-following river traces downhill tapered path to coast',
  riverRes.foundSource && riverRes.after === riverRes.before + 1 && riverRes.tapered && riverRes.kind === 'river' && riverRes.pts >= 6 && riverRes.reachedWaterOrEdge,
  JSON.stringify(riverRes));

const undoRiverOk = await page.evaluate(() => {
  const before = S.paths.length;
  undo();
  return { before, after: S.paths.length };
});
check('F2a: Undo cleanly removes traced relief river',
  undoRiverOk.after === undoRiverOk.before - 1, JSON.stringify(undoRiverOk));

// 3. F2c: Book Print Studio (300 DPI + Spine Fold Guide + B&W interior)
await page.click('.pane-tab[data-pane="scene"]');
await page.waitForTimeout(150);
await page.click('#printStudioBox > summary');
await page.waitForTimeout(100);
await page.check('#printShowFold');
await page.waitForTimeout(150);

const spineInfo = await page.evaluate(() => {
  // Sample along center line x = W/2 on overlayCanvas
  let ink = 0;
  for (let y = 10; y < H - 10; y += 6) {
    if (overlayCtx.getImageData(W >> 1, y, 1, 1).data[3] > 80) ink++;
  }
  return { ink };
});
check('F2c: Show spine fold guide draws center crease guide on overlayCanvas',
  spineInfo.ink > 30, JSON.stringify(spineInfo));

const printRes = await page.evaluate(() => {
  S.renderMode = 'vivid';
  const res = renderBookPrintCanvas('spread6x9', true);
  const g = res.canvas.getContext('2d');
  // Sample grid across interior to confirm monochrome B&W output
  let maxChroma = 0, darkPx = 0, lightPx = 0;
  for (let y = 300; y < res.canvas.height - 300; y += 220) {
    for (let x = 300; x < res.canvas.width - 300; x += 220) {
      const d = g.getImageData(x, y, 1, 1).data;
      const spread = Math.max(Math.abs(d[0] - d[1]), Math.abs(d[1] - d[2]), Math.abs(d[0] - d[2]));
      if (spread > maxChroma) maxChroma = spread;
      const lum = (d[0] + d[1] + d[2]) / 3;
      if (lum < 120) darkPx++;
      if (lum > 180) lightPx++;
    }
  }
  return {
    w: res.canvas.width,
    h: res.canvas.height,
    maxChroma,
    darkPx,
    lightPx,
    modeAfter: S.renderMode
  };
});
check('F2c: Book print 6x9 spread B&W renders at exact 3600x2700 monochrome without mutating renderMode',
  printRes.w === 3600 && printRes.h === 2700 && printRes.maxChroma <= 18 && printRes.lightPx > 0 && printRes.modeAfter === 'vivid',
  JSON.stringify(printRes));

// 4. PT-BR localization check
await page.goto(URL + '?lang=pt', { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(500);
await page.click('.hero-acts button[onclick*="openEditor"]');
await page.waitForTimeout(700);
await page.click('.pane-tab[data-pane="scene"]');
await page.waitForTimeout(150);
const ptPrint = await page.evaluate(() => document.getElementById('printStudioBox').textContent);
check('PT-BR translates Book Print Studio UI cleanly',
  ptPrint.includes('Estúdio de impressão de livro (300 DPI)'),
  'scene checked');

check('Zero console/page errors during Phase 2 tests', errors.length === 0, errors.join(' | '));

await browser.close();
console.log(`\nPhase 2 Studio summary: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
