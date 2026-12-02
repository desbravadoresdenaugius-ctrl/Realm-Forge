import { chromium } from 'playwright';
import fs from 'fs';
import os from 'os';
import path from 'path';

/* RealmForge — Onda 3 (part 1):
 * - P3 (part 2): Interactive distance & travel-time ruler (M / #measureBtn / #measureHud)
 * - P7: Import Heightmap (#importHeightInput -> landMask + elevation biomes + 3D relief + Undo)
 * - Living World stylized Peoples/Realms PNG export (#lwExportMapBtn / #lwExportPeoplesBtn / #lwExportRealmsBtn) */

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

await page.addInitScript(() => {
  try {
    if (!sessionStorage.getItem('__rf_fresh')) {
      localStorage.clear();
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

const toScr = async (mx, my) => page.evaluate(([x, y]) => {
  const r = document.getElementById('mapCanvas').getBoundingClientRect();
  return { x: r.left + x / window.__rf.W * r.width, y: r.top + y / window.__rf.H * r.height };
}, [mx, my]);

await page.goto('http://127.0.0.1:8001/index.html?lang=en', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.platesState && window.platesState().painted === 6, null, { timeout: 15000 }).catch(() => {});
await page.click('text=Create a world map');
await page.waitForTimeout(700);

/* -------- 1. P3 Interactive Distance & Travel-Time Ruler -------- */
await page.evaluate(() => {
  window.__rf.S.scaleWidth = 1600;
  window.__rf.S.scaleUnit = 'mi';
  window.__rf.render();
});

await page.keyboard.press('m');
await page.waitForTimeout(100);
const rulerOn = await page.evaluate(() => ({
  measuring: !!window.__rf.S.measuring,
  hudVisible: !document.getElementById('measureHud').hidden,
  btnPressed: document.getElementById('measureBtn').getAttribute('aria-pressed') === 'true'
}));
check('M shortcut activates distance ruler and shows #measureHud',
  rulerOn.measuring && rulerOn.hudVisible && rulerOn.btnPressed);

const p1 = await toScr(300, 400);
const p2 = await toScr(700, 400); // 400 px == 400 mi
const p3 = await toScr(700, 700); // +300 px == 700 mi total
await page.mouse.click(p1.x, p1.y);
await page.mouse.click(p2.x, p2.y);
await page.mouse.move(p3.x, p3.y);
await page.waitForTimeout(100);

const mInfo = await page.evaluate(() => ({
  stats: window.__rf.measureStats(),
  hud: document.getElementById('measureReadout').textContent,
  overlayNonZero: (() => {
    const g = window.__rf.overlayCanvas.getContext('2d');
    const d = g.getImageData(280, 380, 440, 340).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 10) n++;
    return n;
  })()
}));
check('Ruler computes multi-segment distance & travel times accurately',
  Math.abs(mInfo.stats.dist - 700) <= 6 && mInfo.hud.includes('mi') && mInfo.hud.includes('Foot') && mInfo.hud.includes('Ship'),
  `${mInfo.hud} (px=${mInfo.stats.px})`);
check('Ruler renders dashed path & segment labels on #overlayCanvas', mInfo.overlayNonZero > 400, `px=${mInfo.overlayNonZero}`);

// Switching unit to km updates readout
await page.evaluate(() => { window.__rf.S.scaleUnit = 'km'; window.__rf.renderOverlay(); });
const kmHud = await page.evaluate(() => document.getElementById('measureReadout').textContent);
check('Ruler respects active scaleUnit (km)', kmHud.includes('km'), kmHud);

// Clear button resets points; Escape exits ruler
await page.click('#measureClearBtn');
await page.waitForTimeout(60);
const clearedPts = await page.evaluate(() => window.__rf.measureStats().points);
await page.keyboard.press('Escape');
await page.waitForTimeout(80);
const rulerOff = await page.evaluate(() => ({
  measuring: !!window.__rf.S.measuring,
  hudHidden: document.getElementById('measureHud').hidden
}));
check('#measureClearBtn clears route and Escape exits ruler mode',
  clearedPts === 0 && !rulerOff.measuring && rulerOff.hudHidden);

/* -------- 2. P7 Import Heightmap -------- */
// Create a deterministic 320x200 grayscale heightmap PNG (dark sea edges, bright island center)
const hmDataUrl = await page.evaluate(() => {
  const c = document.createElement('canvas'); c.width = 320; c.height = 200;
  const g = c.getContext('2d');
  g.fillStyle = '#202020'; g.fillRect(0, 0, 320, 200);
  const gr = g.createRadialGradient(160, 100, 10, 160, 100, 95);
  gr.addColorStop(0, '#f5f5f5');
  gr.addColorStop(0.55, '#b0b0b0');
  gr.addColorStop(1, '#202020');
  g.fillStyle = gr; g.fillRect(0, 0, 320, 200);
  return c.toDataURL('image/png');
});
const tmpPng = path.join(os.tmpdir(), `rf-heightmap-${Date.now()}.png`);
fs.writeFileSync(tmpPng, Buffer.from(hmDataUrl.split(',')[1], 'base64'));

const histBeforeHm = await page.evaluate(() => window.__rf.S.history.length);
await page.locator('.pane-tab[data-pane="scene"]').click();
await page.waitForTimeout(100);
await page.setInputFiles('#importHeightInput', tmpPng);
await page.waitForTimeout(350);
try { fs.unlinkSync(tmpPng); } catch (e) {}

const hmRes = await page.evaluate(() => ({
  cornerAlpha: window.__rf.landCtx.getImageData(20, 20, 1, 1).data[3],
  centerAlpha: window.__rf.landCtx.getImageData(800, 500, 1, 1).data[3],
  centerTerrAlpha: window.__rf.terrainCtx.getImageData(800, 500, 1, 1).data[3],
  histLen: window.__rf.S.history.length
}));
check('Import Heightmap sculpts smooth island coastline & elevation terrain',
  hmRes.cornerAlpha === 0 && hmRes.centerAlpha > 200 && hmRes.centerTerrAlpha > 200,
  `cornerA=${hmRes.cornerAlpha}, centerA=${hmRes.centerAlpha}, terrA=${hmRes.centerTerrAlpha}`);
check('Import Heightmap pushes an undoable history step', hmRes.histLen === histBeforeHm + 1,
  `hist ${histBeforeHm}->${hmRes.histLen}`);

await page.keyboard.press('Control+z');
await page.waitForTimeout(260);
const hmUndoAlpha = await page.evaluate(() => window.__rf.landCtx.getImageData(800, 500, 1, 1).data[3]);
check('Undo cleanly reverts imported heightmap', hmUndoAlpha === 0, `centerAlpha=${hmUndoAlpha}`);

/* -------- 3. PT-BR localization for P3 + P7 -------- */
await page.selectOption('#editorLangSelect', 'pt');
await page.waitForTimeout(140);
const ptCheck = await page.evaluate(() => ({
  measureTitle: document.getElementById('measureBtn').getAttribute('title'),
  hmLabel: document.querySelector('label[for="importHeightInput"]').textContent.trim()
}));
check('Ruler & Import Heightmap labels translate to PT-BR',
  ptCheck.measureTitle === 'Medir distância (M)' && ptCheck.hmLabel === 'Importar mapa de altura',
  `${ptCheck.measureTitle} | ${ptCheck.hmLabel}`);

/* -------- 4. Living World Stylized Peoples & Realms PNG Export -------- */
await page.click('#backBtn');
await page.waitForTimeout(250);
await page.click('text=Mundo vivo');
await page.waitForTimeout(250);
await page.click('#lwGenerateBtn');
await page.waitForFunction(() => window.__rf && window.__rf.LW && window.__rf.LW.complete === true, null, { timeout: 30000 });
await page.waitForTimeout(200);

const lwExp = await page.evaluate(() => {
  const pUrl = window.__rf.lwExportStyledMap('peoples', { noDownload: true });
  const rUrl = window.__rf.lwExportStyledMap('realms', { noDownload: true });
  return {
    peoplesOk: typeof pUrl === 'string' && pUrl.startsWith('data:image/png;base64,') && pUrl.length > 50000,
    realmsOk: typeof rUrl === 'string' && rUrl.startsWith('data:image/png;base64,') && rUrl.length > 50000,
    distinct: pUrl !== rUrl,
    btnText: document.getElementById('lwExportPeoplesBtn').textContent.trim()
  };
});
check('Living World exports distinct stylized Peoples & Realms PNG maps',
  lwExp.peoplesOk && lwExp.realmsOk && lwExp.distinct && lwExp.btnText === 'Exportar povos (PNG)',
  `btn=${lwExp.btnText}`);

// 5. Brand identity + Living World Map Proportion (#lwScale) -> proportional relief, forests & compass
const brandCheck = await page.evaluate(() => {
  const logo = document.querySelector('#dashboard .logo-mark-full img');
  const brandHeading = document.querySelector('#dashboard .logo h1')?.textContent || '';
  return {
    brandOk: /Desbravadores de Naugius/i.test(brandHeading),
    logoLoaded: !!(logo && logo.complete && logo.naturalWidth >= 128)
  };
});
check('Official Desbravadores de Naugius — RealmForge brand logo & heading loaded',
  brandCheck.brandOk && brandCheck.logoLoaded,
  `brand=${brandCheck.brandOk}, logoLoaded=${brandCheck.logoLoaded}`);

await page.selectOption('#lwScale', 'island');
await page.waitForTimeout(250);
const scalePreset = await page.evaluate(() => ({
  scale: document.getElementById('lwScale')?.value,
  plates: +document.getElementById('lwPlates').value,
  land: +document.getElementById('lwLand').value
}));
check('Living World #lwScale updates tectonic plates & land presets for island proportion',
  scalePreset.scale === 'island' && scalePreset.plates === 7 && scalePreset.land === 24,
  `scale=${scalePreset.scale}, plates=${scalePreset.plates}, land=${scalePreset.land}`);

const prevSeq = await page.evaluate(() => LW.genSeq || 0);
await page.click('#lwGenerateBtn');
await page.waitForFunction((seq) => typeof LW !== 'undefined' && LW.complete === true && !LW.running && (LW.genSeq || 0) > seq, prevSeq, { timeout: 25000 });
await page.click('#lwToEditorBtn');
await page.waitForTimeout(500);
const lwEd = await page.evaluate(() => {
  const relief = S.objects.filter(o => /mountain|snowpeak|hills/.test(o.type)).length;
  const forests = S.objects.filter(o => /forest|jungle|pine|tree/.test(o.type)).length;
  return {
    mapScale: S.mapScale,
    scaleWidth: S.scaleWidth,
    compassR: S.compass?.r || 0,
    relief,
    forests,
    hasHeightField: !!(typeof LW_WORLD !== 'undefined' && LW_WORLD.height && LW_WORLD.height.length > 0)
  };
});
check('Living World -> Editor applies map proportion, 3D relief heightfield, mountain chains & forest clusters',
  lwEd.mapScale === 'island' && lwEd.scaleWidth === 120 && lwEd.hasHeightField && lwEd.relief >= 3 && lwEd.forests >= 5,
  `scale=${lwEd.mapScale}(${lwEd.scaleWidth}km), relief=${lwEd.relief}, forests=${lwEd.forests}`);
check('Living World -> Editor sizes compass proportionally and unobtrusively',
  lwEd.compassR > 0.04 && lwEd.compassR <= 0.072,
  `compassR=${lwEd.compassR}`);

check('Zero console/page errors across Onda 3 ruler/heightmap/LW-export suite', errors.length === 0, errors.join(' | '));

await browser.close();
console.log(`\n${pass}/${pass + fail} onda3-ruler-heightmap checks passed.`);
process.exit(fail ? 1 : 0);
