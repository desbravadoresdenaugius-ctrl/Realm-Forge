/**
 * RealmForge — Fase 4 World Upgrade E2E Test Suite
 *
 * Covers:
 *   1. Startup PT-BR na Home: 0 hero-map.jpg, 0 plate-*.jpg, 0 .ttf, <= 6 requests,
 *      #cityShowcase com 6 eras, openCityEditor(), openCityGeneratorFromHome().
 *   2. openEditor('fantasy') < 200 ms (registra tempo exato; meta ideal < 140 ms).
 *   3. #stampScopeSwitch: world (57 incl. Regional), city (36 td_* em 6 categorias PT-BR),
 *      all (93), spriteSource[id] === 'vector'.
 *   4. Hi-Bit Pixel Art: CITY_PIXEL_TIERS cobre 36/36 td_* (9x96, 18x128, 9x192),
 *      meta.vectorFallback === true gera saída diferente, imageSmoothingEnabled restaurado
 *      de true e false, _cityPixelCache funciona, td_* manual propaga era.
 *   5. Atlas 4 presets (engraved, atlas_biomes, illustrated, continental):
 *      RENDER_MODES intacto, defaults conservadores, synthesizeAtlasTerrain() micro-grão,
 *      varredura 1D rain-shadow (maxP > minP * 5), LW.rivers invertido (alto -> baixo),
 *      seaLane só em água e excluído de drawRiversPass(), applyAtlasPreset() + Undo/Redo
 *      (incluindo LW_WORLD.atlasPreset), exportStylePreset()/importStylePreset(),
 *      lwShareEncode()/lwShareDecode(), drawLayers._scratch escala em 4K e limita em 8K,
 *      #objSearch traduzido em PT-BR.
 *   6. Invariantes: 15 .tool-btn, DESKTOP_ONLY === true, 0 console/page errors.
 *
 * Usage:
 *   node tests/world-upgrade-e2e-test.mjs [url]
 *   (default: http://127.0.0.1:8001/index.html)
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

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-accelerated-2d-canvas']
});

const errors = [];

try {
  // ============================================================================
  // 1. Startup PT-BR na Home + City Showcase
  // ============================================================================
  const homeCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const homePage = await homeCtx.newPage();
  const homeRequests = [];
  homePage.on('pageerror', e => errors.push('home pageerror: ' + e.message));
  homePage.on('console', m => {
    if (m.type() === 'error') errors.push('home console.error: ' + m.text());
  });
  homePage.on('request', req => {
    homeRequests.push(req.url());
  });
  await homePage.addInitScript(() => {
    try { localStorage.clear(); } catch (e) {}
  });

  await homePage.goto(URL + '?lang=pt', { waitUntil: 'load', timeout: 60000 });
  await homePage.waitForTimeout(300);

  const heroEnReqs = homeRequests.filter(u => /\/hero-map\.jpg(\?|$)/i.test(u));
  const plateReqs = homeRequests.filter(u => /plate-[^/]*\.jpg(\?|$)/i.test(u));
  const ttfReqs = homeRequests.filter(u => /\.ttf(\?|$)/i.test(u));
  const reqNames = homeRequests.map(u => {
    try { return new globalThis.URL(u).pathname; } catch { return u; }
  });

  check('Home PT: 0 requests para hero-map.jpg', heroEnReqs.length === 0, `found=${heroEnReqs.length}`);
  check('Home PT: 0 requests para plate-*.jpg', plateReqs.length === 0, `found=${plateReqs.length}`);
  check('Home PT: 0 requests para .ttf', ttfReqs.length === 0, `found=${ttfReqs.length}`);
  check('Home PT: <= 6 requests totais', homeRequests.length <= 6, `count=${homeRequests.length} [${reqNames.join(', ')}]`);

  const showcase = await homePage.evaluate(() => {
    const el = document.getElementById('cityShowcase');
    const styleCards = document.getElementById('styleCards');
    const eraBtns = el ? [...el.querySelectorAll('.city-era-btn')].map(b => b.getAttribute('data-era')) : [];
    const defTitle = typeof S !== 'undefined' ? S.showTitle : null;
    const defLegend = typeof S !== 'undefined' ? S.showLegend : null;
    const defBorders = typeof S !== 'undefined' ? S.showRegionBorders : null;
    const modes = typeof RENDER_MODES !== 'undefined' ? Object.keys(RENDER_MODES) : [];
    const desktopOnly = typeof DESKTOP_ONLY !== 'undefined' ? DESKTOP_ONLY : null;
    const objSearchPh = document.getElementById('objSearch')?.placeholder || '';
    return {
      hasShowcase: !!el,
      hasStyleCards: !!(styleCards && styleCards.querySelectorAll('.card').length > 0),
      eraBtns,
      defTitle, defLegend, defBorders,
      modes, desktopOnly, objSearchPh
    };
  });

  const EXPECTED_ERAS = ['frontier', 'medieval', 'classical', 'renaissance', 'modern', 'contemporary'];
  check(
    'Home PT: #cityShowcase presente com 6 eras',
    showcase.hasShowcase && !showcase.hasStyleCards && EXPECTED_ERAS.every(e => showcase.eraBtns.includes(e)) && showcase.eraBtns.length === 6,
    `eras=${showcase.eraBtns.join(',')} oldCards=${showcase.hasStyleCards}`
  );
  check(
    'Invariante: RENDER_MODES intacto',
    ['vivid', 'ink', 'engraved', 'parchment', 'atlas'].every(m => showcase.modes.includes(m)) && showcase.modes.length === 5,
    `modes=${showcase.modes.join(',')}`
  );
  check(
    'Defaults conservadores (showTitle/showLegend/showRegionBorders === false)',
    showcase.defTitle === false && showcase.defLegend === false && showcase.defBorders === false,
    `showTitle=${showcase.defTitle} showLegend=${showcase.defLegend} showRegionBorders=${showcase.defBorders}`
  );
  check('Invariante: DESKTOP_ONLY === true', showcase.desktopOnly === true, `value=${showcase.desktopOnly}`);
  check(
    '#objSearch placeholder traduzido em PT-BR',
    showcase.objSearchPh.length > 0 && !/find a stamp/i.test(showcase.objSearchPh),
    `"${showcase.objSearchPh}"`
  );

  // Test openCityEditor() from Home
  const cityEdRes = await homePage.evaluate(() => {
    openCityEditor();
    const edVisible = !document.getElementById('editor').hidden;
    const sub = S.subtheme;
    const scope = typeof getStampScope === 'function' ? getStampScope() : null;
    const toolBtns = document.querySelectorAll('.tool-btn').length;
    return { edVisible, sub, scope, toolBtns };
  });
  check(
    'Home: openCityEditor() abre em cityTopdown com escopo city',
    cityEdRes.edVisible && cityEdRes.sub === 'cityTopdown' && cityEdRes.scope === 'city',
    `visible=${cityEdRes.edVisible} subtheme=${cityEdRes.sub} scope=${cityEdRes.scope}`
  );
  check('Invariante: exatamente 15 .tool-btn', cityEdRes.toolBtns === 15, `count=${cityEdRes.toolBtns}`);

  await homeCtx.close();

  // Test openCityGeneratorFromHome() on fresh Home page
  const cgCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const cgPage = await cgCtx.newPage();
  cgPage.on('pageerror', e => errors.push('cg pageerror: ' + e.message));
  cgPage.on('console', m => {
    if (m.type() === 'error') errors.push('cg console.error: ' + m.text());
  });
  await cgPage.goto(URL + '?lang=pt', { waitUntil: 'load', timeout: 60000 });
  await cgPage.waitForTimeout(250);
  const cgRes = await cgPage.evaluate(() => {
    openCityGeneratorFromHome('medieval');
    const modal = document.getElementById('cityGenModal');
    const eraSel = document.getElementById('cgEra');
    return {
      edVisible: !document.getElementById('editor').hidden,
      modalOpen: !!(modal && !modal.hidden),
      era: eraSel ? eraSel.value : null,
      sub: S.subtheme
    };
  });
  check(
    'Home: openCityGeneratorFromHome("medieval") abre #cityGenModal com era medieval',
    cgRes.edVisible && cgRes.modalOpen && cgRes.era === 'medieval' && cgRes.sub === 'cityTopdown',
    `ed=${cgRes.edVisible} modal=${cgRes.modalOpen} era=${cgRes.era} sub=${cgRes.sub}`
  );
  await cgCtx.close();

  // ============================================================================
  // 2. openEditor('fantasy') < 200 ms (meta ideal < 140 ms)
  // ============================================================================
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('main pageerror: ' + e.message));
  page.on('console', m => {
    if (m.type() === 'error') errors.push('main console.error: ' + m.text());
  });
  await page.addInitScript(() => {
    try {
      localStorage.clear();
      localStorage.setItem('rf_drawers_v1', '{"tools":true,"options":true}');
    } catch (e) {}
  });
  await page.goto(URL + '?lang=pt', { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(300);

  const openEdMs = await page.evaluate(() => {
    const t0 = performance.now();
    openEditor('fantasy');
    return +(performance.now() - t0).toFixed(2);
  });
  check(
    `openEditor('fantasy') < 200 ms`,
    openEdMs < 200,
    `${openEdMs} ms (meta ideal < 140 ms: ${openEdMs < 140 ? 'OK' : 'acima'})`
  );
  await page.waitForTimeout(400);

  // Wait for async PNG sprites to finish loading so #spriteGrid displays all 52 PNG + 5 regional + 36 td
  await page.waitForFunction(() => {
    const ids = [...SPRITE_IDS].filter(id => !id.startsWith('td_') && !id.startsWith('regional_'));
    return ids.every(id => spriteImages[id] || spriteSource[id] === 'missing');
  }, { timeout: 15000 }).catch(() => {});

  // ============================================================================
  // 3. #stampScopeSwitch (world 57, city 36 em 6 categorias PT-BR, all 93)
  // ============================================================================
  const scopeInfo = await page.evaluate(() => {
    const readScope = sc => {
      setStampScope(sc);
      const cats = [...document.querySelectorAll('#spriteCat option')].map(o => o.textContent.trim());
      const items = [...document.querySelectorAll('#spriteGrid .stamp-item')];
      const ids = items.map(el => el.dataset.stampId || '');
      return { activeScope: getStampScope(), cats, count: items.length, ids };
    };
    const world = readScope('world');
    const city = readScope('city');
    const all = readScope('all');
    const idsAll = [...SPRITE_IDS];
    const tdIds = idsAll.filter(id => id.startsWith('td_'));
    const regIds = idsAll.filter(id => id.startsWith('regional_'));
    const rlIds = idsAll.filter(id => id.startsWith('rl_'));
    const tdVecOk = tdIds.filter(id => spriteSource[id] === 'vector').length;
    const regVecOk = regIds.filter(id => spriteSource[id] === 'vector').length;
    const rlVecOk = rlIds.filter(id => spriteSource[id] === 'vector').length;
    return { world, city, all, tdTotal: tdIds.length, regTotal: regIds.length, rlTotal: rlIds.length, tdVecOk, regVecOk, rlVecOk };
  });

  check(
    '#stampScopeSwitch world: 80 estampas incl. Regional (4) e 24 rl_*',
    scopeInfo.world.count === 80 && scopeInfo.rlTotal === 24 && scopeInfo.world.cats.some(c => /^Regional\s*\(4\)$/.test(c)),
    `count=${scopeInfo.world.count} rl=${scopeInfo.rlTotal} cats=[${scopeInfo.world.cats.join(', ')}]`
  );
  const PT_URBAN_CATS = [
    'Edifícios',
    'Cívico & Defesa',
    'Porto & Indústria',
    'Pontes & Transporte',
    'Campos & Natureza',
    'Detalhes & Efeitos'
  ];
  const cityCatsOk = PT_URBAN_CATS.every(name => scopeInfo.city.cats.some(c => c.startsWith(name + ' (')));
  check(
    '#stampScopeSwitch city: 36 td_* nas 6 categorias urbanas em PT-BR',
    scopeInfo.city.count === 36 && cityCatsOk,
    `count=${scopeInfo.city.count} cats=[${scopeInfo.city.cats.join(', ')}]`
  );
  check(
    '#stampScopeSwitch all: 116 estampas e spriteSource === "vector"',
    scopeInfo.all.count === 116 && scopeInfo.tdVecOk === 36 && scopeInfo.regVecOk === 4 && scopeInfo.rlVecOk === 24,
    `count=${scopeInfo.all.count} tdVec=${scopeInfo.tdVecOk}/36 regVec=${scopeInfo.regVecOk}/4 rlVec=${scopeInfo.rlVecOk}/24`
  );

  // ============================================================================
  // 4. Hi-Bit Pixel Art (CITY_PIXEL_TIERS, vectorFallback, smoothing, cache, era)
  // ============================================================================
  const pixelInfo = await page.evaluate(() => {
    const tdIds = [...SPRITE_IDS].filter(id => id.startsWith('td_'));
    const tiers = CITY_PIXEL_TIERS || {};
    const tierKeys = tdIds.filter(id => tiers[id] !== undefined);
    const counts = { 96: 0, 128: 0, 192: 0, other: 0 };
    tierKeys.forEach(id => {
      const v = tiers[id];
      if (v === 96 || v === 128 || v === 192) counts[v]++;
      else counts.other++;
    });

    // Compare pixel art vs meta.vectorFallback === true
    const makeOff = () => {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      return c;
    };
    const cPix = makeOff(), gPix = cPix.getContext('2d');
    gPix.save(); gPix.translate(64, 64);
    drawCityStamp(gPix, 'td_house_gable', 96, { era: 'medieval', seed: 1234 });
    gPix.restore();

    const cVec = makeOff(), gVec = cVec.getContext('2d');
    gVec.save(); gVec.translate(64, 64);
    drawCityStamp(gVec, 'td_house_gable', 96, { era: 'medieval', seed: 1234, vectorFallback: true });
    gVec.restore();

    const dPix = gPix.getImageData(0, 0, 128, 128).data;
    const dVec = gVec.getImageData(0, 0, 128, 128).data;
    let diffBytes = 0;
    for (let i = 0; i < dPix.length; i++) {
      if (dPix[i] !== dVec[i]) diffBytes++;
    }

    // imageSmoothingEnabled restore from true AND false
    const cSm = makeOff(), gSm = cSm.getContext('2d');
    gSm.imageSmoothingEnabled = true;
    gSm.save(); gSm.translate(64, 64);
    drawCityPixelStamp(gSm, 'td_temple', 96, { era: 'classical', seed: 42 });
    gSm.restore();
    const afterTrue = gSm.imageSmoothingEnabled;

    gSm.imageSmoothingEnabled = false;
    gSm.save(); gSm.translate(64, 64);
    drawCityPixelStamp(gSm, 'td_temple', 96, { era: 'classical', seed: 42 });
    gSm.restore();
    const afterFalse = gSm.imageSmoothingEnabled;

    // _cityPixelCache miss/hit behavior
    clearCityPixelCache();
    getCityPixelSprite('td_barn', 'frontier', 0, 128);
    const s1 = getCityPixelCacheStats();
    getCityPixelSprite('td_barn', 'frontier', 0, 128);
    const s2 = getCityPixelCacheStats();

    // Check cache Map instance
    const hasMap = _cityPixelCache instanceof Map && _cityPixelCache.size === 1;

    return {
      covered: tierKeys.length,
      tdTotal: tdIds.length,
      counts,
      diffBytes,
      afterTrue,
      afterFalse,
      s1, s2, hasMap
    };
  });

  check(
    'Hi-Bit: CITY_PIXEL_TIERS cobre 36/36 td_* (9x96, 18x128, 9x192)',
    pixelInfo.covered === 36 && pixelInfo.counts[96] === 9 && pixelInfo.counts[128] === 18 && pixelInfo.counts[192] === 9 && pixelInfo.counts.other === 0,
    `covered=${pixelInfo.covered}/${pixelInfo.tdTotal} 96=${pixelInfo.counts[96]} 128=${pixelInfo.counts[128]} 192=${pixelInfo.counts[192]}`
  );
  check(
    'Hi-Bit: meta.vectorFallback === true gera saída diferente',
    pixelInfo.diffBytes > 1000,
    `diffBytes=${pixelInfo.diffBytes}`
  );
  check(
    'Hi-Bit: imageSmoothingEnabled restaurado de true e false',
    pixelInfo.afterTrue === true && pixelInfo.afterFalse === false,
    `fromTrue=${pixelInfo.afterTrue} fromFalse=${pixelInfo.afterFalse}`
  );
  check(
    'Hi-Bit: _cityPixelCache registra miss e hit reais',
    pixelInfo.hasMap && pixelInfo.s1.misses === 1 && pixelInfo.s1.hits === 0 && pixelInfo.s2.misses === 1 && pixelInfo.s2.hits === 1,
    `s1=${JSON.stringify(pixelInfo.s1)} s2=${JSON.stringify(pixelInfo.s2)}`
  );

  // Manual td_* placement propagates S.cityMeta.era via real interaction
  const manualEra = await page.evaluate(() => {
    S.subtheme = 'cityTopdown';
    S.cityMeta = Object.assign({}, S.cityMeta, { era: 'renaissance' });
    setStampScope('city');
    S.tool = 'stamp';
    S.stamp = 'png:td_house_gable';
    S.objects = [];
    const before = S.objects.length;
    const cv = document.getElementById('mapCanvas');
    const r = cv.getBoundingClientRect();
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * 0.5;
    cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: cx, clientY: cy, button: 0, bubbles: true, cancelable: true, pointerId: 1 }));
    cv.dispatchEvent(new PointerEvent('pointerup', { clientX: cx, clientY: cy, button: 0, bubbles: true, cancelable: true, pointerId: 1 }));
    const placed = S.objects.slice(before);
    return {
      placedCount: placed.length,
      type: placed[0]?.type || null,
      era: placed[0]?.meta?.era || null,
      seed: placed[0]?.meta?.seed || null
    };
  });
  check(
    'Hi-Bit: colocação manual de td_* propaga S.cityMeta.era',
    manualEra.placedCount >= 1 && (manualEra.type === 'png:td_house_gable' || manualEra.type === 'td_house_gable') && manualEra.era === 'renaissance' && typeof manualEra.seed === 'number',
    JSON.stringify(manualEra)
  );

  // ============================================================================
  // 5. Atlas 4 Presets, Rain-Shadow, Rivers, SeaLanes, Undo/Redo, Presets, Share, 4K Scratch
  // ============================================================================
  const atlasCheck = await page.evaluate(async () => {
    const presetKeys = Object.keys(ATLAS_PRESETS || {});
    const expectedPresets = ['engraved', 'atlas_biomes', 'illustrated', 'continental'];

    // Generate a real Living World with seed 424242
    openLivingWorld();
    document.getElementById('lwSeed').value = 424242;
    document.getElementById('lwAtlasPreset').value = 'engraved';
    document.getElementById('lwShowLegend').checked = true;
    document.getElementById('lwShowBorders').checked = true;
    await lwGenerate();
    await lwToEditor();

    // 1. Rain-shadow precipitation ratio on LW.precip
    const P = LW.precip;
    let minP = Infinity, maxP = -Infinity;
    for (let i = 0; i < P.length; i++) {
      if (LW.height[i] > LW.seaLevel) {
        if (P[i] < minP) minP = P[i];
        if (P[i] > maxP) maxP = P[i];
      }
    }
    const rainShadowOk = isFinite(minP) && isFinite(maxP) && maxP > minP * 5;

    // 2. Micro-grain pass in synthesizeAtlasTerrain()
    const tmpC = document.createElement('canvas');
    tmpC.width = 1600; tmpC.height = 1000;
    const tmpG = tmpC.getContext('2d');
    let grainCalls = 0, patternCalls = 0;
    const origGrain = window.waterGrainTexture;
    const origPat = tmpG.createPattern.bind(tmpG);
    window.waterGrainTexture = () => { grainCalls++; return origGrain(); };
    tmpG.createPattern = (...a) => { patternCalls++; return origPat(...a); };
    try {
      synthesizeAtlasTerrain(tmpG, 'engraved', LW_WORLD, 1600, 1000);
    } finally {
      window.waterGrainTexture = origGrain;
      tmpG.createPattern = origPat;
    }

    // 3. LW.rivers reversed when transferred to S.paths (high -> low elevation)
    const sampleH = (px, py) => {
      const gx = Math.max(0, Math.min(LW_WORLD.heightW - 1, Math.round((px / W) * LW_WORLD.heightW)));
      const gy = Math.max(0, Math.min(LW_WORLD.heightH - 1, Math.round((py / H) * LW_WORLD.heightH)));
      return LW_WORLD.height[gy * LW_WORLD.heightW + gx];
    };
    const riverPaths = S.paths.filter(p => p.tapered && p.kind !== 'road' && p.kind !== 'seaLane' && p.points && p.points.length >= 2);
    let riversHighToLow = 0, validRivers = 0;
    riverPaths.forEach(p => {
      const h0 = sampleH(p.points[0][0], p.points[0][1]);
      const h1 = sampleH(p.points[p.points.length - 1][0], p.points[p.points.length - 1][1]);
      if (isFinite(h0) && isFinite(h1)) {
        validRivers++;
        if (h0 >= h1) riversHighToLow++;
      }
    });

    // 4. seaLane strictly over water (<= seaLevel) AND excluded from drawRiversPass()
    const seaLanes = S.paths.filter(p => p.kind === 'seaLane');
    let totalLanePts = 0, landLanePts = 0, nonFiniteLanePts = 0;
    seaLanes.forEach(p => {
      (p.points || []).forEach(([x, y]) => {
        totalLanePts++;
        const h = sampleH(x, y);
        if (!isFinite(h)) nonFiniteLanePts++;
        else if (h > LW_WORLD.seaLevel) landLanePts++;
      });
    });

    // Check drawRiversPass() draws nothing when only seaLane paths exist
    const savedPaths = S.paths;
    let riverStrokesForSeaLane = 0;
    const rC = document.createElement('canvas'); rC.width = 400; rC.height = 250;
    const rG = rC.getContext('2d');
    const origStroke = rG.stroke.bind(rG);
    rG.stroke = () => { riverStrokesForSeaLane++; return origStroke(); };
    try {
      S.paths = seaLanes.length ? seaLanes.slice(0, 2) : [{ kind: 'seaLane', points: [[100, 100], [200, 100], [300, 150]], width: 2 }];
      drawRiversPass(rG);
    } finally {
      S.paths = savedPaths;
      rG.stroke = origStroke;
    }

    // 5. applyAtlasPreset() + Undo/Redo syncs S.atlasPreset and LW_WORLD.atlasPreset
    applyAtlasPreset('engraved');
    const apStart = { s: S.atlasPreset, lw: LW_WORLD.atlasPreset };
    applyAtlasPreset('illustrated');
    const apAfter = { s: S.atlasPreset, lw: LW_WORLD.atlasPreset };
    undo();
    const apUndo = { s: S.atlasPreset, lw: LW_WORLD.atlasPreset };
    redo();
    const apRedo = { s: S.atlasPreset, lw: LW_WORLD.atlasPreset };

    // 6. exportStylePreset() / importStylePreset() round-trip
    S.atlasPreset = 'continental';
    S.titleStyle = 'scroll';
    S.showLegend = true;
    S.showRegionBorders = true;
    const exportedJson = exportStylePreset({ noDownload: true, name: 'TestAtlas' });
    const exportedObj = JSON.parse(exportedJson);
    S.atlasPreset = 'engraved';
    S.titleStyle = 'box';
    S.showLegend = false;
    S.showRegionBorders = false;
    const importOk = importStylePreset(exportedJson);
    const importState = {
      ok: importOk,
      atlasPreset: S.atlasPreset,
      titleStyle: S.titleStyle,
      showLegend: S.showLegend,
      showRegionBorders: S.showRegionBorders
    };

    // 7. lwShareEncode() / lwShareDecode() round-trip
    document.getElementById('lwAtlasPreset').value = 'atlas_biomes';
    document.getElementById('lwShowBorders').checked = true;
    document.getElementById('lwShowLegend').checked = false;
    const shareCode = lwShareEncode();
    document.getElementById('lwAtlasPreset').value = 'engraved';
    document.getElementById('lwShowBorders').checked = false;
    document.getElementById('lwShowLegend').checked = true;
    const decodeOk = lwShareDecode(shareCode);
    const shareState = {
      ok: decodeOk,
      prefix: shareCode.slice(0, 4),
      atlasPreset: document.getElementById('lwAtlasPreset').value,
      showBorders: document.getElementById('lwShowBorders').checked,
      showLegend: document.getElementById('lwShowLegend').checked
    };

    // 8. drawLayers._scratch scales in 4K and caps at 4096 in 8K (active on 'engraved' filter path)
    S.atlasPreset = 'engraved';
    const measureScratch = (scaleX, scaleY) => {
      const c = document.createElement('canvas');
      c.width = Math.round(W * scaleX);
      c.height = Math.round(H * scaleY);
      const g = c.getContext('2d');
      g.setTransform(scaleX, 0, 0, scaleY, 0, 0);
      drawLayers(g);
      return drawLayers._scratch ? [drawLayers._scratch.width, drawLayers._scratch.height] : null;
    };
    const s1 = measureScratch(1, 1);
    const s4k = measureScratch(3840 / W, 2400 / H);
    const s8k = measureScratch(7680 / W, 4800 / H);
    const sBack = measureScratch(1, 1);

    return {
      presetKeys,
      expectedPresets,
      minP: Math.round(minP), maxP: Math.round(maxP), rainShadowOk,
      grainCalls, patternCalls,
      riverCount: riverPaths.length, validRivers, riversHighToLow,
      seaLaneCount: seaLanes.length, totalLanePts, landLanePts, nonFiniteLanePts,
      riverStrokesForSeaLane,
      apStart, apAfter, apUndo, apRedo,
      exportedFields: {
        atlasPreset: exportedObj.atlasPreset,
        titleStyle: exportedObj.titleStyle,
        showLegend: exportedObj.showLegend,
        showRegionBorders: exportedObj.showRegionBorders
      },
      importState,
      shareState,
      s1, s4k, s8k, sBack
    };
  });

  check(
    'Atlas: 4 presets (engraved, atlas_biomes, illustrated, continental)',
    atlasCheck.expectedPresets.every(k => atlasCheck.presetKeys.includes(k)) && atlasCheck.presetKeys.length === 4,
    `presets=[${atlasCheck.presetKeys.join(', ')}]`
  );
  check(
    'Atlas: synthesizeAtlasTerrain() executa micro-grão (waterGrainTexture)',
    atlasCheck.grainCalls >= 1 && atlasCheck.patternCalls >= 1,
    `grainCalls=${atlasCheck.grainCalls} patternCalls=${atlasCheck.patternCalls}`
  );
  check(
    'Atlas: varredura 1D rain-shadow (maxP > minP * 5)',
    atlasCheck.rainShadowOk,
    `minP=${atlasCheck.minP} maxP=${atlasCheck.maxP}`
  );
  check(
    'Atlas: LW.rivers invertido (alto -> baixo)',
    atlasCheck.validRivers > 0 && atlasCheck.riversHighToLow === atlasCheck.validRivers,
    `${atlasCheck.riversHighToLow}/${atlasCheck.validRivers} alto->baixo (total=${atlasCheck.riverCount})`
  );
  check(
    'Atlas: seaLane só em água e excluído de drawRiversPass()',
    atlasCheck.seaLaneCount > 0 && atlasCheck.nonFiniteLanePts === 0 && atlasCheck.landLanePts === 0 && atlasCheck.riverStrokesForSeaLane === 0,
    `lanes=${atlasCheck.seaLaneCount} pts=${atlasCheck.totalLanePts} landPts=${atlasCheck.landLanePts} nonFinite=${atlasCheck.nonFiniteLanePts} riverStrokes=${atlasCheck.riverStrokesForSeaLane}`
  );
  check(
    'Atlas: applyAtlasPreset() + Undo/Redo sincroniza S e LW_WORLD',
    atlasCheck.apStart.s === 'engraved' && atlasCheck.apStart.lw === 'engraved'
      && atlasCheck.apAfter.s === 'illustrated' && atlasCheck.apAfter.lw === 'illustrated'
      && atlasCheck.apUndo.s === 'engraved' && atlasCheck.apUndo.lw === 'engraved'
      && atlasCheck.apRedo.s === 'illustrated' && atlasCheck.apRedo.lw === 'illustrated',
    `start=${JSON.stringify(atlasCheck.apStart)} after=${JSON.stringify(atlasCheck.apAfter)} undo=${JSON.stringify(atlasCheck.apUndo)} redo=${JSON.stringify(atlasCheck.apRedo)}`
  );
  check(
    'Atlas: exportStylePreset()/importStylePreset() round-trip',
    atlasCheck.importState.ok
      && atlasCheck.importState.atlasPreset === 'continental'
      && atlasCheck.importState.titleStyle === 'scroll'
      && atlasCheck.importState.showLegend === true
      && atlasCheck.importState.showRegionBorders === true,
    JSON.stringify(atlasCheck.importState)
  );
  check(
    'Atlas: lwShareEncode()/lwShareDecode() round-trip',
    atlasCheck.shareState.ok
      && atlasCheck.shareState.prefix === 'RF2-'
      && atlasCheck.shareState.atlasPreset === 'atlas_biomes'
      && atlasCheck.shareState.showBorders === true
      && atlasCheck.shareState.showLegend === false,
    JSON.stringify(atlasCheck.shareState)
  );
  check(
    'Atlas: drawLayers._scratch escala em 4K e limita em 8K',
    atlasCheck.s1?.[0] === 1600 && atlasCheck.s1?.[1] === 1000
      && atlasCheck.s4k?.[0] === 3840 && atlasCheck.s4k?.[1] === 2400
      && atlasCheck.s8k?.[0] === 4096 && atlasCheck.s8k?.[1] === 2560
      && atlasCheck.sBack?.[0] === 1600 && atlasCheck.sBack?.[1] === 1000,
    `1x=${JSON.stringify(atlasCheck.s1)} 4K=${JSON.stringify(atlasCheck.s4k)} 8K=${JSON.stringify(atlasCheck.s8k)} back=${JSON.stringify(atlasCheck.sBack)}`
  );

  await ctx.close();
} finally {
  await browser.close();
}

check('Zero erros de console e página', errors.length === 0, errors.length ? errors.join(' | ') : '');

console.log(`\n${pass}/${pass + fail} passed`);
if (fail > 0) process.exit(1);
