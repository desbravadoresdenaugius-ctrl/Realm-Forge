import { chromium } from 'playwright';
import fs from 'fs';
import os from 'os';
import path from 'path';

/* RealmForge — scale bar (P3), JSON round-trip, frame persistence, Living World
 * mobile actions drawer, Reset zoom, and L7 PT-BR polish. */

async function openPane(page, name, tool){
  if (tool){
    await page.locator(`.tool-btn[data-tool="${tool}"]`).click();
    await page.waitForTimeout(140);
  }
  await page.locator(`.pane-tab[data-pane="${name}"]`).click();
  await page.waitForTimeout(140);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

await page.addInitScript(() => {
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
const check = (n, ok, extra='') => {
  ok ? pass++ : fail++;
  console.log(`${ok?'PASS':'FAIL'}  ${n}${extra?' — '+extra:''}`);
};

const settlePlates = () => page.waitForFunction(
  () => document.querySelectorAll('#styleCards .card canvas').length === 6,
  null, { timeout: 30000 }).catch(() => {});

await page.goto('http://127.0.0.1:8001/index.html?lang=en', { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1200);
await settlePlates();
await page.click('text=Create a world map');
await page.waitForTimeout(1200);
await page.click('#randomBtn');
await page.waitForTimeout(800);

/* 1. Scale bar (P3) */
await openPane(page, 'scene');
const scaleInit = await page.evaluate(() => ({
  show: window.__rf.S.showScale,
  hidden: document.getElementById('scaleBlock').hidden,
}));
check('Scale bar is opt-in (off by default)', scaleInit.show === false && scaleInit.hidden === true);

const scaleDiff = await page.evaluate(() => {
  const sampleLowerLeft = () => {
    const c = makeCanvas(800, 500), g = c.getContext('2d');
    render(g, 800, 500);
    return g.getImageData(0, 380, 320, 120).data;
  };
  const before = sampleLowerLeft();
  document.getElementById('showScale').click();
  const after = sampleLowerLeft();
  let changed = 0;
  for (let i = 0; i < before.length; i += 4) {
    if (Math.abs(before[i] - after[i]) + Math.abs(before[i+1] - after[i+1]) + Math.abs(before[i+2] - after[i+2]) > 15) changed++;
  }
  return {
    changed,
    show: window.__rf.S.showScale,
    blockVisible: !document.getElementById('scaleBlock').hidden,
  };
});
check('Enabling scale bar reveals its controls', scaleDiff.show && scaleDiff.blockVisible);
check('Scale bar paints onto the lower-left sheet', scaleDiff.changed > 800, `${scaleDiff.changed} px changed`);

await page.fill('#scaleWidth', '2400');
await page.selectOption('#scaleUnit', 'km');
await page.waitForTimeout(200);
const scaleState = await page.evaluate(() => ({
  w: window.__rf.S.scaleWidth,
  u: window.__rf.S.scaleUnit,
}));
check('Scale width and unit update state', scaleState.w === 2400 && scaleState.u === 'km', JSON.stringify(scaleState));

/* 2. Save JSON + Load JSON round-trip + frame & scale persistence */
await page.selectOption('#frameSelect', 'ink');
await page.fill('#mapName', 'Aurelia Prime');
await page.waitForTimeout(250);
const origCount = await page.evaluate(() => window.__rf.S.objects.length);

const dlPromise = page.waitForEvent('download', { timeout: 20000 });
await page.click('#exportJsonBtn');
const dl = await dlPromise;
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rf-json-'));
const savedPath = path.join(tmpDir, 'project.json');
await dl.saveAs(savedPath);
check('Save JSON exports valid snapshot file', fs.existsSync(savedPath) && fs.statSync(savedPath).size > 500);

// Mutate state away before loading the JSON back
await page.selectOption('#frameSelect', 'none');
await page.click('#showScale');
await page.fill('#mapName', 'Temporary Blank');
await page.evaluate(() => { window.__rf.S.objects = []; render(); });
await page.waitForTimeout(200);

await page.setInputFiles('#importJsonInput', savedPath);
await page.waitForTimeout(700);
const restored = await page.evaluate(() => ({
  objs: window.__rf.S.objects.length,
  frame: frameStyle(),
  frameSel: document.getElementById('frameSelect').value,
  showScale: window.__rf.S.showScale,
  scaleWidth: window.__rf.S.scaleWidth,
  scaleUnit: window.__rf.S.scaleUnit,
  name: document.getElementById('mapName').value,
}));
check('Load JSON restores objects', restored.objs === origCount && origCount > 0, `${restored.objs}/${origCount}`);
check('Load JSON restores frame style & select UI', restored.frame === 'ink' && restored.frameSel === 'ink', `${restored.frame}/${restored.frameSel}`);
check('Load JSON restores scale bar & map name',
  restored.showScale === true && restored.scaleWidth === 2400 && restored.scaleUnit === 'km' && restored.name === 'Aurelia Prime',
  JSON.stringify(restored));

// Invalid JSON shows helpful toast without corrupting current objects
const badPath = path.join(tmpDir, 'bad.json');
fs.writeFileSync(badPath, '{"not":"a map"}');
await page.setInputFiles('#importJsonInput', badPath);
await page.waitForTimeout(300);
const afterBad = await page.evaluate(() => ({
  objs: window.__rf.S.objects.length,
  toast: document.getElementById('toast')?.textContent || '',
}));
check('Invalid JSON is rejected safely with recovery guidance',
  afterBad.objs === origCount && /export/i.test(afterBad.toast), afterBad.toast);
fs.rmSync(tmpDir, { recursive: true, force: true });

/* 3. Reset zoom in Pan panel updates CSS & zoom label */
await page.evaluate(() => { setZoom(1.8); window.__rf.S.view.panX = 120; applyView(); });
await openPane(page, 'tool', 'pan');
await page.click('text=Reset zoom');
await page.waitForTimeout(200);
const zoomRes = await page.evaluate(() => ({
  scale: window.__rf.S.view.scale,
  panX: window.__rf.S.view.panX,
  label: document.getElementById('zoomLabel').textContent,
  cssW: document.getElementById('mapCanvas').style.width,
  W: window.__rf.W,
}));
check('Reset zoom updates view, zoom label, and canvas width',
  zoomRes.scale === 1 && zoomRes.panX === 0 && zoomRes.label === '100%' && zoomRes.cssW === zoomRes.W + 'px',
  JSON.stringify(zoomRes));

/* 4. Toolbar shortcut consistency & Shape panel deduplication */
const uiPolish = await page.evaluate(() => {
  const light = document.querySelector('.tool-btn[data-tool="light"]').getAttribute('title') || '';
  const grid = document.querySelector('.tool-btn[data-tool="grid"]').getAttribute('title') || '';
  const shapePs = [...document.querySelectorAll('.tsec[data-for="shape"] p')].map(p => p.textContent.trim());
  const themeParent = document.querySelector('label[for="lwTheme"]')?.closest('.lw-acc')?.dataset.acc;
  const selectParent = document.getElementById('lwTheme')?.closest('.lw-acc')?.dataset.acc;
  return { light, grid, shapePs, themeParent, selectParent };
});
check('Light tooltip advertises (G) and Grid does not claim (G)',
  uiPolish.light.includes('(G)') && !uiPolish.grid.includes('(G)'), `${uiPolish.light} | ${uiPolish.grid}`);
check('Shape panel has one clean instruction without stale Line hint',
  uiPolish.shapePs.length === 1 && !uiPolish.shapePs[0].includes('Line:'), uiPolish.shapePs.join(' || '));
check('Living World lwTheme label sits in the same accordion as #lwTheme',
  uiPolish.themeParent === 'history' && uiPolish.selectParent === 'history', `${uiPolish.themeParent}/${uiPolish.selectParent}`);

/* 5. Living World mobile Actions drawer (#lwActions / #lwMoreBtn) + PT-BR localization */
const mob = await browser.newPage({ viewport: { width: 390, height: 844 } });
mob.on('pageerror', e => errors.push('MOB PAGEERROR: ' + e.message));
mob.on('console', m => { if (m.type() === 'error') errors.push('MOB CONSOLE: ' + m.text()); });
await mob.goto('http://127.0.0.1:8001/index.html?lang=pt', { waitUntil: 'load', timeout: 120000 });
await mob.waitForTimeout(1000);
await mob.evaluate(() => openLivingWorld());
await mob.waitForTimeout(500);
await mob.click('#lwMenuBtn');
await mob.waitForTimeout(250);
const lwMob = await mob.evaluate(() => {
  const act = document.getElementById('lwActions');
  const heads = [...document.querySelectorAll('#lwRight h5')].map(h => h.textContent.trim());
  const dock = [...document.querySelectorAll('#lwDock span')].map(s => s.textContent.trim());
  return {
    open: !!(act && act.classList.contains('open')),
    shareVis: document.getElementById('lwShareBtn')?.getBoundingClientRect().height > 30,
    heads,
    dock,
  };
});
check('Living World mobile Actions drawer opens #lwActions', lwMob.open && lwMob.shareVis, JSON.stringify({ open: lwMob.open, shareVis: lwMob.shareVis }));
check('Living World right panel headings & dock are localized in PT-BR',
  lwMob.heads.includes('Etapas da geração') && lwMob.heads.includes('Heráldica') && lwMob.dock.includes('Ações'),
  JSON.stringify({ heads: lwMob.heads, dock: lwMob.dock }));

await mob.click('#lwRightBtn');
await mob.waitForTimeout(300);
const lwRightMob = await mob.evaluate(() => {
  const r = document.getElementById('lwRight');
  const box = r.getBoundingClientRect();
  const z = Number(getComputedStyle(r).zIndex || 0);
  const vz = Number(getComputedStyle(document.getElementById('lwVeil')).zIndex || 0);
  return { open: r.classList.contains('open'), x: Math.round(box.x), w: Math.round(box.width), z, vz };
});
check('Living World mobile Povos drawer slides in above veil',
  lwRightMob.open && lwRightMob.x < 390 && lwRightMob.w > 200 && lwRightMob.z > lwRightMob.vz,
  JSON.stringify(lwRightMob));
await mob.close();

check('No console or page errors', errors.length === 0, errors.length ? errors.slice(0, 3).join(' | ') : 'clean');

console.log(`\n${pass}/${pass + fail} scale/json/polish checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
