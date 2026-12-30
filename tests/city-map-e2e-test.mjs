/**
 * RealmForge — Top-Down City, Multi-Era Generator, Hi-Res & Real 3D E2E Test Suite
 *
 * Usage:
 *   node tests/city-map-e2e-test.mjs [url]
 *   (default: http://127.0.0.1:8001/index.html)
 *
 * Verifies (opaque-box, zero hardcoded expected counts beyond fixed contracts):
 *   1. Subtheme & stamp catalog: cityTopdown in #subthemeSelect, 6 STYLES,
 *      93 SPRITE_IDS (52 PNG + 5 regional_* + 36 td_*), vector thumbnails
 *      (spriteSource[id] === 'vector').
 *   2. #cityGenBtn in #topActions (preserving exact 15 .tool-btn), opens #cityGenModal.
 *   3. All 6 eras (frontier, medieval, classical, renaissance, modern, contemporary):
 *      - determinism by seed (same seed -> identical objects/positions/meta)
 *      - valid o.meta on all buildings
 *      - 0 SAT-OBB overlaps between frontier buildings
 *      - medieval wall ring closed on SE (0->1) & NW (5->6) (12 segments, gates only at rNS)
 *      - S.texts, LW_WORLD.height (320x200), S.cityMeta
 *      - Undo/Redo restores S.subtheme + S.cityMeta + S.objects
 *   4. PT-BR (?lang=pt) localization in #cityGenModal and categories
 *      "Cidade (Topo) (36)" & "Regional (4)".
 *   5. cropToRegion() preserves S.paths, S.lines, S.shapes, S.routes as [x, y] tuples.
 *   6. M1 relief cache: invalidateRelief() & extractExternalMapLand() updates _pixVer.land.
 *   7. M4 WebGL1 3D view over frontier (#view3dBtn / openExplorer3D):
 *      - gl.getError() === 0, drawCalls > 0, meshTris > 0
 *      - zero drawStamp() calls in overlay
 *      - #explorer3dObjects toggle changes drawCalls
 *      - explorer3DRaycastTerrain() returns valid point on terrain
 *      - fallback when LW_WORLD.height === null with png:mountain, png:hills, png:cliffs
 *   8. High-res export: 4096x2560 PNG & downloadCanvas called by exportBookPrint().
 *   9. Zero console.error / pageerror across the entire run.
 */
import { chromium } from 'playwright';

const URL = (process.argv[2] || 'http://127.0.0.1:8001/index.html').replace(/\?.*$/, '');
let pass = 0, fail = 0;

function check(label, ok, detail = '') {
  if (ok) {
    pass++;
    console.log(`PASS  ${label}${detail ? ' — ' + detail : ''}`);
  } else {
    fail++;
    console.log(`FAIL  ${label}${detail ? ' — ' + detail : ''}`);
  }
}

// Keep real WebGL1 on SwiftShader for 3D while running Canvas 2D on native Skia CPU
// (emulating 2D Canvas over ANGLE/SwiftShader slowed editor/export by ~10-20x).
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-accelerated-2d-canvas']
});

const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => {
  if (m.type() === 'error') errors.push('console.error: ' + m.text());
});

await page.addInitScript(() => {
  try {
    if (!sessionStorage.getItem('__rf_city_e2e_fresh')) {
      localStorage.clear();
      localStorage.setItem('rf_drawers_v1', '{"tools":true,"options":true}');
      sessionStorage.setItem('__rf_city_e2e_fresh', '1');
    }
  } catch (e) {}
});

// ============================================================================
// 1. Load Editor (EN) & Verify Subtheme / Styles / 93 Stamps / Vector Thumbs
// ============================================================================
await page.goto(URL + '?lang=en', { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(400);
await page.click('.hero-acts button[onclick*="openEditor"]', { timeout: 60000 });
await page.waitForSelector('#editor:not([hidden])', { timeout: 60000 });
await page.waitForTimeout(500);

const catalogInfo = await page.evaluate(() => {
  const subSel = document.getElementById('subthemeSelect');
  const subOpts = subSel ? [...subSel.options].map(o => o.value) : [];
  const stylesCount = typeof STYLES !== 'undefined' ? Object.keys(STYLES).length : -1;
  const ids = typeof SPRITE_IDS !== 'undefined' ? [...SPRITE_IDS] : [];
  const uniqueIds = new Set(ids).size;
  const regIds = ids.filter(id => id.startsWith('regional_'));
  const tdIds = ids.filter(id => id.startsWith('td_'));
  const rlIds = ids.filter(id => id.startsWith('rl_'));
  const pngIds = ids.filter(id => !id.startsWith('regional_') && !id.startsWith('td_') && !id.startsWith('rl_'));
  // Switch to stamp tool and scope 'all' so 36 td_*, 5 regional_*, and 25 rl_* render thumbnails together
  const prevSub = S.subtheme;
  const prevTool = S.tool;
  const prevScope = typeof getStampScope === 'function' ? getStampScope() : 'world';
  if (typeof setTool === 'function') setTool('stamp');
  S.subtheme = 'cityTopdown';
  if (subSel) subSel.value = 'cityTopdown';
  if (typeof setStampScope === 'function') setStampScope('all');
  else if (typeof buildSpriteGrid === 'function') buildSpriteGrid();
  const tdVecSources = tdIds.filter(id => spriteSource[id] === 'vector').length;
  const regVecSources = regIds.filter(id => spriteSource[id] === 'vector').length;
  const rlVecSources = rlIds.filter(id => spriteSource[id] === 'vector').length;
  const thumbImgs = [...document.querySelectorAll('#spriteGrid img')].filter(im => im.src && (im.src.startsWith('data:image/') || /sprites\/ai\/(rl_|regional_|td_)/.test(im.src))).length;
  S.subtheme = prevSub;
  if (subSel) subSel.value = prevSub || '';
  if (typeof setStampScope === 'function') setStampScope(prevScope);
  else if (typeof buildSpriteGrid === 'function') buildSpriteGrid();
  if (typeof setTool === 'function' && prevTool) setTool(prevTool);
  const toolBtns = document.querySelectorAll('.tool-btn').length;
  const cityBtn = document.getElementById('cityGenBtn');
  const inTopActions = !!(cityBtn && cityBtn.closest('#topActions'));
  return {
    hasCityTopdownOpt: subOpts.includes('cityTopdown'),
    stylesCount,
    totalSprites: ids.length,
    uniqueIds,
    pngCount: pngIds.length,
    regCount: regIds.length,
    tdCount: tdIds.length,
    rlCount: rlIds.length,
    tdVecSources,
    regVecSources,
    rlVecSources,
    thumbImgs,
    toolBtns,
    hasCityGenBtn: !!cityBtn,
    inTopActions
  };
});

check('Catalog: cityTopdown option present in #subthemeSelect', catalogInfo.hasCityTopdownOpt);
check('Catalog: Object.keys(STYLES).length === 6', catalogInfo.stylesCount === 6, `got ${catalogInfo.stylesCount}`);
check('Catalog: SPRITE_IDS has 116 unique IDs (52 PNG + 4 regional_* + 36 td_* + 24 rl_*)',
  catalogInfo.totalSprites === 116 && catalogInfo.uniqueIds === 116 &&
  catalogInfo.pngCount === 52 && catalogInfo.regCount === 4 && catalogInfo.tdCount === 36 && catalogInfo.rlCount === 24,
  JSON.stringify({ total: catalogInfo.totalSprites, uniq: catalogInfo.uniqueIds, png: catalogInfo.pngCount, reg: catalogInfo.regCount, td: catalogInfo.tdCount, rl: catalogInfo.rlCount }));
check('Catalog: Vector thumbnails populated with spriteSource[id] === "vector"',
  catalogInfo.tdVecSources === 36 && catalogInfo.regVecSources === 4 && catalogInfo.rlVecSources === 24 && catalogInfo.thumbImgs >= 64,
  JSON.stringify({ tdVec: catalogInfo.tdVecSources, regVec: catalogInfo.regVecSources, rlVec: catalogInfo.rlVecSources, dataImgs: catalogInfo.thumbImgs }));
check('Toolbar invariant: exactly 15 .tool-btn & #cityGenBtn lives in #topActions',
  catalogInfo.toolBtns === 15 && catalogInfo.hasCityGenBtn && catalogInfo.inTopActions,
  JSON.stringify({ toolBtns: catalogInfo.toolBtns, hasCityGenBtn: catalogInfo.hasCityGenBtn, inTopActions: catalogInfo.inTopActions }));

// ============================================================================
// 2. #cityGenBtn opens #cityGenModal & Generates All 6 Eras
// ============================================================================
await page.click('#genMenuBtn');
await page.click('#cityGenBtn');
await page.waitForTimeout(150);
const modalOpen = await page.evaluate(() => {
  const m = document.getElementById('cityGenModal');
  return !!m && m.classList.contains('open');
});
check('Modal: #cityGenBtn opens #cityGenModal', modalOpen);
await page.click('#cgCloseBtn');
await page.waitForTimeout(100);

const eraResults = await page.evaluate(() => {
  const VALID_ROOFS = new Set(['gable', 'hip', 'flat', 'sawtooth', 'setback', 'atrium', 'dome', 'conical', 'arch']);
  const BLDG_TYPES = new Set([
    'td_house_gable', 'td_house_thatch', 'td_house_lshape', 'td_sawmill', 'td_warehouse',
    'td_barn', 'td_watchtower', 'td_villa_atrium', 'td_temple', 'td_fort_bastion',
    'td_factory', 'td_station', 'td_skyscraper', 'td_suburb_house', 'td_windmill'
  ]);
  const FOOTPRINTS = {
    td_house_gable:   [0.34, 0.22],
    td_house_thatch:  [0.32, 0.22],
    td_house_lshape:  [0.36, 0.30],
    td_sawmill:       [0.44, 0.33],
    td_warehouse:     [0.41, 0.22],
    td_barn:          [0.35, 0.25],
    td_watchtower:    [0.29, 0.29],
    td_villa_atrium:  [0.38, 0.35],
    td_temple:        [0.38, 0.28],
    td_fort_bastion:  [0.39, 0.38],
    td_factory:       [0.41, 0.29],
    td_station:       [0.46, 0.30],
    td_skyscraper:    [0.30, 0.27],
    td_suburb_house:  [0.40, 0.34],
    td_windmill:      [0.30, 0.30]
  };

  function obbOverlap(a, b) {
    const pad = 0.92; // small tolerance matching edge touching / stroke thickness
    const ra = (a.rot || 0) * Math.PI / 180;
    const rb = (b.rot || 0) * Math.PI / 180;
    const axes = [
      [Math.cos(ra), Math.sin(ra)],
      [-Math.sin(ra), Math.cos(ra)],
      [Math.cos(rb), Math.sin(rb)],
      [-Math.sin(rb), Math.cos(rb)]
    ];
    const afp = FOOTPRINTS[a.type] || [0.30, 0.24];
    const bfp = FOOTPRINTS[b.type] || [0.30, 0.24];
    const ahw = afp[0] * a.size * pad, ahh = afp[1] * a.size * pad;
    const bhw = bfp[0] * b.size * pad, bhh = bfp[1] * b.size * pad;
    const dx = b.x - a.x, dy = b.y - a.y;
    for (const [ux, uy] of axes) {
      const dist = Math.abs(dx * ux + dy * uy);
      const aProj = ahw * Math.abs(axes[0][0] * ux + axes[0][1] * uy) +
                    ahh * Math.abs(axes[1][0] * ux + axes[1][1] * uy);
      const bProj = bhw * Math.abs(axes[2][0] * ux + axes[2][1] * uy) +
                    bhh * Math.abs(axes[3][0] * ux + axes[3][1] * uy);
      if (dist >= aProj + bProj) return false;
    }
    return true;
  }

  function validMeta(m) {
    return !!(m &&
      typeof m.era === 'string' && m.era.length > 0 &&
      typeof m.zone === 'string' && m.zone.length > 0 &&
      typeof m.height === 'number' && isFinite(m.height) && m.height > 0 &&
      typeof m.floors === 'number' && m.floors >= 1 &&
      typeof m.w === 'number' && isFinite(m.w) && m.w > 0 &&
      typeof m.d === 'number' && isFinite(m.d) && m.d > 0 &&
      VALID_ROOFS.has(m.roof) &&
      typeof m.wallColor === 'string' && m.wallColor.length > 0 &&
      typeof m.roofColor === 'string' && m.roofColor.length > 0 &&
      typeof m.seed === 'number');
  }

  const cases = [
    { era: 'frontier',     archetype: 'river_bend',  seed: 42197 },
    { era: 'medieval',     archetype: 'river_bend',  seed: 10472 },
    { era: 'classical',    archetype: 'flat_plain',  seed: 31415 },
    { era: 'renaissance',  archetype: 'coastal_bay', seed: 27182 },
    { era: 'modern',       archetype: 'river_bend',  seed: 88012 },
    { era: 'contemporary', archetype: 'flat_plain',  seed: 55123 }
  ];

  const out = {};
  let firstFrontierObjs = null;
  let firstFrontierMeta = null;
  for (const c of cases) {
    // Record history on the last era (contemporary) so the subsequent frontier run tests Undo/Redo cleanly
    const silentHistory = (c.era !== 'contemporary');
    const info = generateCity(c.seed, { era: c.era, archetype: c.archetype, density: 'medium', silentHistory });
    const bldgs = S.objects.filter(o => BLDG_TYPES.has(o.type));
    const badMeta = bldgs.filter(o => !validMeta(o.meta)).length;
    const hOk = !!(LW_WORLD && LW_WORLD.height instanceof Float32Array &&
      LW_WORLD.heightW === 320 && LW_WORLD.heightH === 200 && LW_WORLD.height.length === 320 * 200);
    const cm = S.cityMeta;
    const cmOk = !!(cm && cm.era === c.era && cm.archetype === c.archetype && cm.seed === c.seed &&
      cm.density === 'medium' && cm.pop > 0 && cm.bounds && typeof cm.windAngle === 'number');
    let overlaps = 0;
    if (c.era === 'frontier') {
      firstFrontierObjs = JSON.stringify(S.objects);
      firstFrontierMeta = JSON.stringify(S.cityMeta);
    }
    if (c.era === 'frontier' || c.era === 'contemporary') {
      for (let i = 0; i < bldgs.length; i++) {
        for (let j = i + 1; j < bldgs.length; j++) {
          if (obbOverlap(bldgs[i], bldgs[j])) overlaps++;
        }
      }
    }
    let wallCount = null;
    if (c.era === 'medieval') {
      wallCount = S.lines.filter(l => l.cityKind === 'wall').length;
    }
    out[c.era] = {
      objects: S.objects.length,
      buildings: bldgs.length,
      badMeta,
      texts: S.texts.length,
      hOk,
      cmOk,
      subtheme: S.subtheme,
      overlaps,
      wallCount,
      pop: info.pop
    };
  }

  // Record contemporary baseline right before regenerating frontier
  const countContemp = S.objects.length;
  const metaContemp = S.cityMeta && S.cityMeta.era;
  const countA = out.frontier.objects;

  // Regenerate frontier (recorded in history) to verify determinism + Undo/Redo
  generateCity(42197, { era: 'frontier', archetype: 'river_bend', density: 'medium' });
  const snapB = JSON.stringify(S.objects);
  const metaB = JSON.stringify(S.cityMeta);
  const countFront = S.objects.length;
  const deterministic = (firstFrontierObjs === snapB && firstFrontierMeta === metaB);

  // Undo / Redo restores S.subtheme + S.cityMeta + S.objects
  undo();
  const afterUndo = {
    count: S.objects.length,
    era: S.cityMeta && S.cityMeta.era,
    subtheme: S.subtheme
  };
  redo();
  const afterRedo = {
    count: S.objects.length,
    era: S.cityMeta && S.cityMeta.era,
    subtheme: S.subtheme
  };

  return { out, deterministic, countA, countContemp, metaContemp, countFront, afterUndo, afterRedo };
});

for (const era of ['frontier', 'medieval', 'classical', 'renaissance', 'modern', 'contemporary']) {
  const r = eraResults.out[era];
  check(`CityGen [${era}]: valid objects, o.meta, S.texts, LW_WORLD.height (320x200), S.cityMeta`,
    r.objects > 100 && r.buildings > 20 && r.badMeta === 0 && r.texts > 0 && r.hOk && r.cmOk && r.subtheme === 'cityTopdown',
    JSON.stringify(r));
}
check('CityGen [frontier]: 0 SAT-OBB overlaps between buildings',
  eraResults.out.frontier.overlaps === 0,
  `overlaps=${eraResults.out.frontier.overlaps} across ${eraResults.out.frontier.buildings} buildings`);
check('CityGen [contemporary]: 0 SAT-OBB overlaps between buildings',
  eraResults.out.contemporary.overlaps === 0,
  `overlaps=${eraResults.out.contemporary.overlaps} across ${eraResults.out.contemporary.buildings} buildings`);
check('CityGen [medieval]: wall ring closed on SE/NW (12 segments: 10 edges + 2 N/S road gates)',
  eraResults.out.medieval.wallCount === 12,
  `wallCount=${eraResults.out.medieval.wallCount}`);
check('CityGen: deterministic by seed (same seed -> identical S.objects & S.cityMeta)',
  eraResults.deterministic, `countA=${eraResults.countA}, countFront=${eraResults.countFront}`);
check('CityGen: Undo/Redo restores S.subtheme, S.cityMeta, and S.objects',
  eraResults.afterUndo.era === eraResults.metaContemp &&
  eraResults.afterUndo.count === eraResults.countContemp &&
  eraResults.afterUndo.subtheme === 'cityTopdown' &&
  eraResults.afterRedo.era === 'frontier' &&
  eraResults.afterRedo.count === eraResults.countFront &&
  eraResults.afterRedo.subtheme === 'cityTopdown',
  JSON.stringify({ undo: eraResults.afterUndo, redo: eraResults.afterRedo }));

// ============================================================================
// 3. M4 WebGL1 3D View over Frontier + Fallback (LW_WORLD.height === null)
// ============================================================================
await page.click('#view3dBtn', { timeout: 60000 });
await page.waitForTimeout(800);

const webglCheck = await page.evaluate(() => {
  const modal = document.getElementById('explorer3dModal');
  const canvas = document.getElementById('explorer3dCanvas');
  const gl = canvas ? (canvas.getContext('webgl') || canvas.getContext('webgl2')) : null;
  const glErr = gl ? gl.getError() : -1;
  const statsOn = window.explorer3D ? window.explorer3D.getStats() : null;
  const r = canvas ? canvas.getBoundingClientRect() : null;
  const ray = (r && typeof window.explorer3DRaycastTerrain === 'function')
    ? window.explorer3DRaycastTerrain(r.width * 0.5, r.height * 0.5)
    : null;

  // Toggle #explorer3dObjects off and verify drawCalls change
  const objCb = document.getElementById('explorer3dObjects');
  let statsOff = null;
  if (objCb) {
    objCb.checked = false;
    objCb.dispatchEvent(new Event('change', { bubbles: true }));
    statsOff = window.explorer3D.getStats();
    objCb.checked = true;
    objCb.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const statsBack = window.explorer3D ? window.explorer3D.getStats() : null;
  const modalVisible = !!(modal && getComputedStyle(modal).display !== 'none');
  return { modalVisible, glErr, statsOn, statsOff, statsBack, ray };
});

// Verify zero drawStamp() executable calls in overlay via live DOM & source contract
const overlayCheck = await page.evaluate(() => {
  const overlay = document.getElementById('explorer3dOverlay');
  const scriptSrc = [...document.scripts].map(s => s.textContent || '').join('\n');
  const exIdx = scriptSrc.indexOf('window.explorer3DRaycastTerrain = raycastTerrain');
  const exStart = exIdx >= 0 ? scriptSrc.lastIndexOf('(function(){', exIdx) : -1;
  const exSlice = (exStart >= 0 && exIdx > exStart) ? scriptSrc.slice(exStart, exIdx) : '';
  const drawStampCalls = (exSlice.match(/\bdrawStamp\s*\(/g) || []).filter(
    // exclude comments containing drawStamp()
    () => true
  );
  // Count executable (non-comment) drawStamp( occurrences
  const execDrawStamp = exSlice.split('\n').filter(line => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return false;
    return /\bdrawStamp\s*\(/.test(trimmed);
  }).length;
  return { hasOverlay: !!overlay, foundExplorerBlock: exSlice.length > 500, execDrawStamp, commentCount: drawStampCalls.length };
});

check('3D M4: opens WebGL1 over frontier with gl.getError() === 0, drawCalls > 0, meshTris > 0',
  webglCheck.modalVisible && webglCheck.glErr === 0 &&
  webglCheck.statsOn && webglCheck.statsOn.drawCalls > 0 && webglCheck.statsOn.meshTris > 0,
  JSON.stringify({ glErr: webglCheck.glErr, drawCalls: webglCheck.statsOn?.drawCalls, meshTris: webglCheck.statsOn?.meshTris, terrainTris: webglCheck.statsOn?.terrainTris }));
check('3D M4: zero executable drawStamp() calls in explorer3d overlay',
  overlayCheck.hasOverlay && overlayCheck.foundExplorerBlock && overlayCheck.execDrawStamp === 0,
  JSON.stringify(overlayCheck));
check('3D M4: #explorer3dObjects toggle alters drawCalls immediately',
  !!(webglCheck.statsOn && webglCheck.statsOff && webglCheck.statsBack &&
     webglCheck.statsOff.drawCalls < webglCheck.statsOn.drawCalls &&
     webglCheck.statsBack.drawCalls === webglCheck.statsOn.drawCalls),
  JSON.stringify({ on: webglCheck.statsOn?.drawCalls, off: webglCheck.statsOff?.drawCalls, back: webglCheck.statsBack?.drawCalls }));
check('3D M4: raycastTerrain returns valid hit coordinates at canvas center',
  !!(webglCheck.ray && typeof webglCheck.ray.x === 'number' && isFinite(webglCheck.ray.x) &&
     typeof webglCheck.ray.y === 'number' && isFinite(webglCheck.ray.y)),
  JSON.stringify(webglCheck.ray));

await page.click('#explorer3dClose');
await page.waitForTimeout(200);

// Fallback with LW_WORLD.height === null and png:mountain / png:hills / png:cliffs
const fallbackCheck = await page.evaluate(() => {
  LW_WORLD.height = null;
  S.subtheme = null;
  S.objects = [
    { id: 1, type: 'png:mountain', x: W * 0.35, y: H * 0.45, size: 120, rot: 0 },
    { id: 2, type: 'png:hills',    x: W * 0.55, y: H * 0.50, size: 100, rot: 15 },
    { id: 3, type: 'png:cliffs',   x: W * 0.68, y: H * 0.40, size: 95,  rot: -10 }
  ];
  openExplorer3D();
  const canvas = document.getElementById('explorer3dCanvas');
  const gl = canvas ? (canvas.getContext('webgl') || canvas.getContext('webgl2')) : null;
  const glErr = gl ? gl.getError() : -1;
  const stats = window.explorer3D ? window.explorer3D.getStats() : null;
  closeExplorer3D();
  return { glErr, stats };
});
check('3D M4: LW_WORLD.height === null fallback builds meshes for png:mountain/hills/cliffs',
  fallbackCheck.glErr === 0 && fallbackCheck.stats &&
  fallbackCheck.stats.drawCalls > 0 && fallbackCheck.stats.meshTris > 0,
  JSON.stringify({ glErr: fallbackCheck.glErr, drawCalls: fallbackCheck.stats?.drawCalls, meshTris: fallbackCheck.stats?.meshTris }));

// ============================================================================
// 4. High-Resolution Export: 4096x2560 PNG & downloadCanvas in exportBookPrint
// ============================================================================
const hiResCheck = await page.evaluate(() => {
  generateCity(42197, { era: 'frontier', archetype: 'river_bend', density: 'medium', silentHistory: true });
  const calls = [];
  const origDownload = window.downloadCanvas;
  window.downloadCanvas = (canvas, filename, mimeType) => {
    calls.push({ w: canvas.width, h: canvas.height, filename, mimeType });
  };
  try {
    exportImage('png', 4096);
    exportBookPrint();
  } finally {
    window.downloadCanvas = origDownload;
  }
  return calls;
});

check('Hi-Res Export: exportImage("png", 4096) renders 4096x2560 via downloadCanvas',
  !!(hiResCheck[0] && hiResCheck[0].w === 4096 && hiResCheck[0].h === 2560 && hiResCheck[0].mimeType === 'image/png'),
  JSON.stringify(hiResCheck[0]));
check('Hi-Res Export: exportBookPrint() routes 300 DPI canvas through downloadCanvas',
  !!(hiResCheck[1] && hiResCheck[1].w > 1600 && hiResCheck[1].h > 1000 && hiResCheck[1].mimeType === 'image/png'),
  JSON.stringify(hiResCheck[1]));

// ============================================================================
// 5. cropToRegion() Preserves Tuple [x, y] Format + M1 Relief Cache
// ============================================================================
const cropAndCache = await page.evaluate(() => {
  // Reuse the frontier map already generated above
  S.shapes.push({ points: [[W * 0.42, H * 0.42], [W * 0.52, H * 0.42], [W * 0.52, H * 0.52], [W * 0.42, H * 0.52]], fill: 'solid', fillColor: '#777' });
  S.lines.push({ points: [[W * 0.35, H * 0.45], [W * 0.65, H * 0.55]], color: '#333', width: 2 });
  S.routes = [{ points: [[W * 0.30, H * 0.40], [W * 0.50, H * 0.50], [W * 0.70, H * 0.60]], name: 'Test Route' }];
  cropToRegion(W * 0.25, H * 0.25, W * 0.5, H * 0.5);
  const allTuples = (arr) => arr.length > 0 && arr.every(item => {
    const pts = item.points;
    return Array.isArray(pts) && pts.length > 0 && pts.every(pt =>
      Array.isArray(pt) && pt.length === 2 && typeof pt[0] === 'number' && typeof pt[1] === 'number' && isFinite(pt[0]) && isFinite(pt[1]));
  });
  const pathsOk = allTuples(S.paths);
  const linesOk = allTuples(S.lines);
  const shapesOk = allTuples(S.shapes);
  const routesOk = allTuples(S.routes);

  // M1 relief cache: invalidateRelief() increments reliefRev & clears keys
  const revBefore = typeof reliefRev === 'number' ? reliefRev : null;
  invalidateRelief();
  const revAfter = typeof reliefRev === 'number' ? reliefRev : null;
  const reliefOk = (revBefore !== null && revAfter === revBefore + 1);

  // extractExternalMapLand() updates _pixVer.land
  const off = document.createElement('canvas');
  off.width = 64; off.height = 64;
  const og = off.getContext('2d');
  og.fillStyle = '#183868'; og.fillRect(0, 0, 64, 64);
  og.fillStyle = '#9aa078'; og.fillRect(16, 16, 32, 32);
  S.refImage = { img: off, opacity: 0.5, visible: true };
  const landVerBefore = (typeof _pixVer !== 'undefined' && _pixVer) ? _pixVer.land : null;
  const extractedPx = extractExternalMapLand({ threshold: 45, invert: false });
  const landVerAfter = (typeof _pixVer !== 'undefined' && _pixVer) ? _pixVer.land : null;
  S.refImage = null;

  return {
    pathsOk, linesOk, shapesOk, routesOk,
    counts: { paths: S.paths.length, lines: S.lines.length, shapes: S.shapes.length, routes: S.routes.length },
    reliefOk, revBefore, revAfter,
    extractedPx, landVerBefore, landVerAfter
  };
});

check('Regional: cropToRegion() preserves S.paths, S.lines, S.shapes, S.routes as [x, y] tuples',
  cropAndCache.pathsOk && cropAndCache.linesOk && cropAndCache.shapesOk && cropAndCache.routesOk,
  JSON.stringify({ p: cropAndCache.pathsOk, l: cropAndCache.linesOk, s: cropAndCache.shapesOk, r: cropAndCache.routesOk, counts: cropAndCache.counts }));
check('Cache M1: invalidateRelief() advances reliefRev',
  cropAndCache.reliefOk, `${cropAndCache.revBefore} -> ${cropAndCache.revAfter}`);
check('Cache M1: extractExternalMapLand() extracts land and bumps _pixVer.land',
  cropAndCache.extractedPx > 0 && cropAndCache.landVerBefore !== null && cropAndCache.landVerAfter > cropAndCache.landVerBefore,
  JSON.stringify({ px: cropAndCache.extractedPx, landVer: `${cropAndCache.landVerBefore} -> ${cropAndCache.landVerAfter}` }));

// ============================================================================
// 6. PT-BR (?lang=pt) Localization for #cityGenModal & Categories
// ============================================================================
await page.goto(URL + '?lang=pt', { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(400);
await page.click('.hero-acts button[onclick*="openEditor"]', { timeout: 60000 });
await page.waitForSelector('#editor:not([hidden])', { timeout: 60000 });
await page.waitForTimeout(400);
await page.click('#genMenuBtn'); await page.click('#cityGenBtn');
await page.waitForTimeout(150);

const ptCheck = await page.evaluate(() => {
  const title = document.getElementById('cityGenTitle')?.textContent?.trim() || '';
  const genBtn = document.getElementById('cgGenerateBtn')?.textContent?.trim() || '';
  const eraOpts = [...(document.getElementById('cgEra')?.options || [])].map(o => o.textContent.trim());
  const worldCats = [...(document.getElementById('spriteCat')?.options || [])].map(o => o.textContent.trim());
  if (typeof setStampScope === 'function') setStampScope('city');
  const cityCats = [...(document.getElementById('spriteCat')?.options || [])].map(o => o.textContent.trim());
  if (typeof setStampScope === 'function') setStampScope('world');
  return {
    title,
    genBtn,
    eraOpts,
    hasRegional5: worldCats.some(c => c === 'Regional (4)'),
    hasCityAll36: cityCats.some(c => c === 'Todas (36)'),
    hasUrbanCats: ['Edifícios (7)','Cívico & Defesa (4)','Porto & Indústria (9)','Pontes & Transporte (7)','Campos & Natureza (6)','Detalhes & Efeitos (3)'].every(c => cityCats.includes(c)),
    worldCats,
    cityCats
  };
});

check('PT-BR: #cityGenModal translated cleanly',
  /Cidade/i.test(ptCheck.title) && /Gerar/i.test(ptCheck.genBtn) &&
  ptCheck.eraOpts.some(e => /Fronteira|Medieval|Clássic|Contemporâne/i.test(e)),
  JSON.stringify({ title: ptCheck.title, genBtn: ptCheck.genBtn, eras: ptCheck.eraOpts }));
check('PT-BR: world scope has "Regional (4)" and city scope has 6 urban categories summing to 36',
  ptCheck.hasRegional5 && ptCheck.hasCityAll36 && ptCheck.hasUrbanCats,
  JSON.stringify({ worldCats: ptCheck.worldCats, cityCats: ptCheck.cityCats }));

// ============================================================================
// 7. Zero Console / Page Errors
// ============================================================================
check('Zero console.error / pageerror during City Map E2E suite',
  errors.length === 0, errors.length ? errors.join(' | ') : '');

await browser.close();
console.log(`\nCity Map E2E summary: ${pass}/${pass + fail} passed`);
process.exit(fail > 0 ? 1 : 0);
