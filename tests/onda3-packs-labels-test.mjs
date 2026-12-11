import { chromium } from 'playwright';
import fs from 'fs';
import os from 'os';
import path from 'path';

/* RealmForge — Onda 3 (part 2):
 * - Custom Stamp Packs: upload/pixel-editor -> Export Pack JSON -> Import Pack JSON (UI + validation)
 * - Style Presets: Export Preset JSON -> custom palette + frame + scale + grid -> Import Preset JSON + Ctrl+Z Undo
 * - PT-BR localization for all new pack & preset controls
 * - Living World -> Editor collision-free label placement on small islands (5 seeds) & continent */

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
const failed404 = [];
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
page.on('response', res => { if (res.status() === 404) failed404.push(res.url()); });

let pass = 0, fail = 0;
const check = (name, ok, extra = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

await page.goto('http://127.0.0.1:8001/index.html?lang=en', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.platesState && window.platesState().painted === 6, null, { timeout: 15000 }).catch(() => {});
await page.click('text=Create a world map');
await page.waitForTimeout(700);

/* -------- 1. Custom Stamp Packs (Upload + Pixel Editor + Export + Import) -------- */
const emptyPack = await page.evaluate(() => window.__rf.exportStampPack({ noDownload: true }));
check('Export Pack returns null safely when no custom stamps exist', emptyPack === null);

// Generate a small deterministic PNG for #spriteUpload
const samplePngUrl = await page.evaluate(() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#dd8600'; g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#283b47'; g.fillRect(24, 16, 16, 32);
  return c.toDataURL('image/png');
});
const tmpSpritePng = path.join(os.tmpdir(), `rf-golden_obelisk-${Date.now()}.png`);
fs.writeFileSync(tmpSpritePng, Buffer.from(samplePngUrl.split(',')[1], 'base64'));

// Open Stamps tool pane and upload custom sprite
await page.click('.tool-btn[data-tool="stamp"]');
await page.waitForTimeout(150);
await page.setInputFiles('#spriteUpload', tmpSpritePng);
await page.waitForTimeout(250);
try { fs.unlinkSync(tmpSpritePng); } catch (e) {}

// Also draw and save one stamp via Pixel Editor
await page.click('#pixelEditorBtn');
await page.waitForTimeout(120);
const pxBox = await page.locator('#pixelCanvas').boundingBox();
await page.mouse.click(pxBox.x + pxBox.width * 0.5, pxBox.y + pxBox.height * 0.5);
await page.click('#pixelSave');
await page.waitForTimeout(250);

const afterCustom = await page.evaluate(() => {
  const customKeys = Object.keys(window.__rf.customSprites);
  const catOpts = [...document.querySelectorAll('#spriteCat option')].map(o => o.textContent);
  return { customKeys, catOpts, selectedStamp: window.__rf.S.stamp };
});
check('Uploaded + Pixel Editor sprites register in customSprites & Custom category',
  afterCustom.customKeys.length === 2 && afterCustom.catOpts.some(t => /^Custom \(2\)$/.test(t)),
  `keys=${afterCustom.customKeys.join(',')}`);

// Place the custom stamp on canvas to verify zero 404 requests from hiResFor/smallFor
const mapBox = await page.locator('#mapCanvas').boundingBox();
await page.mouse.click(mapBox.x + mapBox.width * 0.5, mapBox.y + mapBox.height * 0.5);
await page.waitForTimeout(200);
check('Placing custom stamp causes zero 404 sprite requests',
  failed404.length === 0, failed404.join(', ') || '0 404s');

// Export stamp pack JSON
const exportedPackJson = await page.evaluate(() => window.__rf.exportStampPack({ noDownload: true, name: 'Naugius Custom Kit' }));
const parsedPack = JSON.parse(exportedPackJson || '{}');
check('Export Pack produces valid realmforge-stamp-pack v1 JSON with 2 PNG stamps',
  parsedPack.format === 'realmforge-stamp-pack' && parsedPack.version === 1 &&
  Array.isArray(parsedPack.stamps) && parsedPack.stamps.length === 2 &&
  parsedPack.stamps.every(s => s.dataUrl.startsWith('data:image/png;base64,')),
  `name=${parsedPack.name}, count=${parsedPack.stamps?.length}`);

// Clear custom sprites in memory, then re-import via #importPackInput
await page.evaluate(() => {
  Object.keys(window.__rf.customSprites).forEach(k => {
    delete window.__rf.customSprites[k];
    delete window.__rf.spriteImages[k];
    delete window.__rf.spriteSource[k];
  });
});
const tmpPackFile = path.join(os.tmpdir(), `rf-pack-${Date.now()}.json`);
fs.writeFileSync(tmpPackFile, exportedPackJson, 'utf8');
await page.setInputFiles('#importPackInput', tmpPackFile);
await page.waitForTimeout(300);
try { fs.unlinkSync(tmpPackFile); } catch (e) {}

const afterImportPack = await page.evaluate(() => {
  const keys = Object.keys(window.__rf.customSprites);
  const allLoaded = keys.every(k => window.__rf.spriteImages[k] && window.__rf.spriteImages[k].naturalWidth > 0);
  return { count: keys.length, allLoaded, activeStamp: window.__rf.S.stamp };
});
check('Import Pack via #importPackInput restores all custom stamps ready to place',
  afterImportPack.count === 2 && afterImportPack.allLoaded && afterImportPack.activeStamp.startsWith('png:'),
  `count=${afterImportPack.count}, active=${afterImportPack.activeStamp}`);

const badPackRes = await page.evaluate(async () => {
  const a = await window.__rf.importStampPack('{"format":"wrong","stamps":[]}');
  const b = await window.__rf.importStampPack({
    format: 'realmforge-stamp-pack',
    stamps: [{ id: 'xss', name: 'Bad', dataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' }]
  });
  return { aErr: a.error, bErr: b.error, countAfter: Object.keys(window.__rf.customSprites).length };
});
check('Import Pack rejects invalid schemas and unsafe non-bitmap data URLs',
  badPackRes.aErr === true && badPackRes.bErr === true && badPackRes.countAfter === 2);

/* -------- 2. Style Presets (Export + Custom Palette Import + Ctrl+Z Undo) -------- */
await page.locator('.pane-tab[data-pane="scene"]').click();
await page.waitForTimeout(120);

const presetJson = await page.evaluate(() => {
  const S = window.__rf.S;
  S.style = 'vintage';
  S.frame = 'gold'; S.border = 'gold';
  S.aged = false;
  S.showScale = true; S.scaleWidth = 2400; S.scaleUnit = 'km';
  S.showGrid = true; S.gridShape = 'hex'; S.gridSize = 80;
  S.terrain = 'custom:#8f4a20';
  return window.__rf.exportStylePreset({ noDownload: true, name: 'Atlas Dourado' });
});
const presetObj = JSON.parse(presetJson || '{}');
check('Export Preset produces valid realmforge-style-preset v1 JSON',
  presetObj.format === 'realmforge-style-preset' && presetObj.version === 1 &&
  presetObj.style === 'vintage' && presetObj.frame === 'gold' &&
  presetObj.scaleWidth === 2400 && presetObj.scaleUnit === 'km' &&
  presetObj.grid?.shape === 'hex' && presetObj.terrainKey === 'custom:#8f4a20');

// Reset editor state back to default fantasy, then import preset with custom indigo palette
await page.evaluate(() => {
  const S = window.__rf.S;
  S.style = 'fantasy'; S.customPalette = null;
  S.frame = 'none'; S.border = 'none';
  S.aged = true; S.showScale = false; S.scaleWidth = 1000; S.scaleUnit = 'mi';
  S.showGrid = false; S.gridShape = 'square'; S.gridSize = 100;
  S.terrain = 'grass';
  document.getElementById('styleSelect').value = 'fantasy';
  window.__rf.render();
  pushHistory();
});

presetObj.palette = { waterTop: '#223355', waterBot: '#1a2844', waterDeep: '#10192e', border: '#e6b85c' };
const tmpPresetFile = path.join(os.tmpdir(), `rf-preset-${Date.now()}.json`);
fs.writeFileSync(tmpPresetFile, JSON.stringify(presetObj), 'utf8');
await page.setInputFiles('#importPresetInput', tmpPresetFile);
await page.waitForTimeout(250);
try { fs.unlinkSync(tmpPresetFile); } catch (e) {}

const afterPreset = await page.evaluate(() => {
  const S = window.__rf.S;
  const st = window.__rf.activeStyle();
  // Sample top-left water pixel from waterC via render
  const wPx = waterCtx.getImageData(10, 10, 1, 1).data;
  return {
    style: S.style, frame: S.frame, aged: S.aged, showScale: S.showScale,
    scaleWidth: S.scaleWidth, scaleUnit: S.scaleUnit,
    gridShape: S.gridShape, terrain: S.terrain,
    waterTop: st.waterTop, border: st.border,
    waterBlueDominant: wPx[2] > wPx[0] && wPx[0] < 70
  };
});
check('Import Preset via #importPresetInput applies custom palette, frame, scale, grid & terrain',
  afterPreset.style === 'vintage' && afterPreset.frame === 'gold' && afterPreset.aged === false &&
  afterPreset.showScale === true && afterPreset.scaleWidth === 2400 && afterPreset.scaleUnit === 'km' &&
  afterPreset.gridShape === 'hex' && afterPreset.terrain === 'custom:#8f4a20' &&
  afterPreset.waterTop === '#223355' && afterPreset.border === '#e6b85c' && afterPreset.waterBlueDominant,
  `waterTop=${afterPreset.waterTop}, blueDom=${afterPreset.waterBlueDominant}`);

// Undo reverts the imported style preset cleanly
await page.keyboard.press('Control+z');
await page.waitForTimeout(220);
const afterPresetUndo = await page.evaluate(() => ({
  style: window.__rf.S.style,
  customPalette: window.__rf.S.customPalette,
  scaleUnit: window.__rf.S.scaleUnit,
  frame: window.__rf.S.frame
}));
check('Ctrl+Z cleanly reverts imported Style Preset including custom palette',
  afterPresetUndo.style === 'fantasy' && afterPresetUndo.customPalette === null &&
  afterPresetUndo.scaleUnit === 'mi' && afterPresetUndo.frame === 'none',
  JSON.stringify(afterPresetUndo));

const badPreset = await page.evaluate(() => window.__rf.importStylePreset('{"format":"realmforge-style-preset","style":"nonexistent"}'));
check('Import Preset safely rejects unknown style or malformed JSON', badPreset === false);

/* -------- 3. PT-BR Localization for Pack & Preset controls -------- */
await page.selectOption('#editorLangSelect', 'pt');
await page.waitForTimeout(150);
const ptLabels = await page.evaluate(() => ({
  exportPack: document.getElementById('exportPackBtn')?.textContent.trim(),
  importPack: document.querySelector('label[for="importPackInput"]')?.textContent.trim(),
  exportPreset: document.getElementById('exportPresetBtn')?.textContent.trim(),
  importPreset: document.querySelector('label[for="importPresetInput"]')?.textContent.trim()
}));
check('Pack & Preset buttons translate cleanly to PT-BR',
  ptLabels.exportPack === 'Exportar pacote' && ptLabels.importPack === 'Importar pacote' &&
  ptLabels.exportPreset === 'Exportar preset' && ptLabels.importPreset === 'Importar preset',
  JSON.stringify(ptLabels));

/* -------- 4. Living World -> Editor Fine-Tuned Label Placement (Small Islands + Continent) -------- */
await page.click('#backBtn');
await page.waitForTimeout(200);
await page.click('text=Mundo vivo');
await page.waitForTimeout(200);

const testCases = [
  { scale: 'island', seed: 101 },
  { scale: 'island', seed: 202 },
  { scale: 'island', seed: 303 },
  { scale: 'island', seed: 424242 },
  { scale: 'island', seed: 7777 },
  { scale: 'continent', seed: 424242 }
];

let totalOverlaps = 0, totalOutOfFrame = 0, totalCompassHits = 0, missingRealms = 0;
const seedSummaries = [];

for (const tc of testCases) {
  await page.selectOption('#lwScale', tc.scale);
  await page.fill('#lwSeed', String(tc.seed));
  const prevSeq = await page.evaluate(() => LW.genSeq || 0);
  await page.click('#lwGenerateBtn');
  await page.waitForFunction((seq) => typeof LW !== 'undefined' && LW.complete === true && !LW.running && (LW.genSeq || 0) > seq, prevSeq, { timeout: 30000 });
  await page.click('#lwToEditorBtn');
  await page.waitForTimeout(350);

  const audit = await page.evaluate(() => {
    const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16;
    const g = cv.getContext('2d');
    const fm = frameMetrics(W, H);
    const cs = compassState();
    const compX = cs.x * W, compY = cs.y * H, compR = cs.r * W;
    const boxes = S.texts.map(t => {
      g.font = `700 ${t.size}px ${t.font || 'Georgia'}`;
      const hw = g.measureText(t.text).width / 2;
      const hh = t.size * 0.56;
      return { text: t.text, x: t.x, y: t.y, hw, hh, size: t.size };
    });
    let overlaps = 0, outOfFrame = 0, compassHits = 0;
    for (let i = 0; i < boxes.length; i++) {
      const a = boxes[i];
      if (a.x - a.hw < fm.x0 + 4 || a.x + a.hw > fm.x1 - 4 || a.y - a.hh < fm.y0 + 4 || a.y + a.hh > fm.y1 - 4) outOfFrame++;
      if (S.showCompass) {
        const dx = Math.max(0, Math.abs(a.x - compX) - a.hw);
        const dy = Math.max(0, Math.abs(a.y - compY) - a.hh);
        if (Math.hypot(dx, dy) < compR) compassHits++;
      }
      for (let j = i + 1; j < boxes.length; j++) {
        const b = boxes[j];
        if (Math.abs(a.x - b.x) < a.hw + b.hw && Math.abs(a.y - b.y) < a.hh + b.hh) overlaps++;
      }
    }
    const realmNames = LW.realms.filter(rm => LW.cultures[rm.id] && LW.cultures[rm.id].capital).map(rm => rm.name);
    const placedTexts = new Set(S.texts.map(t => t.text));
    const missing = realmNames.filter(n => !placedTexts.has(n)).length;
    return { labels: boxes.length, realms: realmNames.length, missing, overlaps, outOfFrame, compassHits };
  });

  totalOverlaps += audit.overlaps;
  totalOutOfFrame += audit.outOfFrame;
  totalCompassHits += audit.compassHits;
  missingRealms += audit.missing;
  seedSummaries.push(`${tc.scale}#${tc.seed}:lbl=${audit.labels}/rm=${audit.realms}/ov=${audit.overlaps}/oof=${audit.outOfFrame}/cmp=${audit.compassHits}`);

  // Return to Living World for next case
  if (tc !== testCases[testCases.length - 1]) {
    await page.click('#backBtn');
    await page.waitForTimeout(150);
    await page.click('text=Mundo vivo');
    await page.waitForTimeout(150);
  }
}

check('Living World -> Editor produces ZERO overlapping labels across 5 small-island seeds + continent',
  totalOverlaps === 0, seedSummaries.join(' | '));
check('Living World -> Editor keeps ALL labels inside chart frame margins',
  totalOutOfFrame === 0, `outOfFrame=${totalOutOfFrame}`);
check('Living World -> Editor keeps ALL labels clear of the compass rose',
  totalCompassHits === 0, `compassHits=${totalCompassHits}`);
check('Living World -> Editor places every realm label cleanly without dropping realms',
  missingRealms === 0, `missingRealms=${missingRealms}`);

check('Zero console/page errors across Onda 3 part 2 suite', errors.length === 0, errors.join(' | ') || 'clean');

await browser.close();
console.log(`\n${pass}/${pass + fail} onda3-packs-labels checks passed.`);
process.exit(fail ? 1 : 0);
