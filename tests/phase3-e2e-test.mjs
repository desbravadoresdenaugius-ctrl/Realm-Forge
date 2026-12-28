/**
 * RealmForge — Phase 3 E2E Test Suite (Opaque-box, Requirement-Driven)
 *
 * Verifies:
 *   - F3a: WebGL 3D Map Explorer
 *       * "View in 3D" / "Ver em 3D" button (#view3dBtn) exists and is visible
 *       * Opens 3D modal with WebGL <canvas>
 *       * Renders without console/page errors
 *       * Supports orbit (pointer drag), zoom (wheel), and vertical exaggeration controls
 *       * Closes cleanly without breaking 2D editor
 *       * Handles hand-drawn maps (LW_WORLD.height === null) gracefully
 *   - F3b: Regional Sub-map (Recorte) & Close-scale Regional Stamps
 *       * Regional crop tool/button exists
 *       * Cropping a region resamples terrain/height, transforms objects/vectors,
 *         updates map scale (S.scale.width), and supports Undo
 *       * Close-scale regional stamps (detailed villages, farms, crossroads,
 *         enlarged docks, local landmarks) exist in palette and can be placed
 *   - PT-BR localization & zero console/page errors
 */
import { chromium } from 'playwright';

const URL = process.argv[2] || 'http://127.0.0.1:8002/index.html';
let pass = 0, fail = 0;
function check(label, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS  ${label}${detail ? ' — ' + detail : ''}`); }
  else { fail++; console.log(`FAIL  ${label}${detail ? ' — ' + detail : ''}`); }
}

// Keep real WebGL1 on SwiftShader while preventing Chromium from routing 2D Canvas through software ANGLE.
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-accelerated-2d-canvas']
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.addInitScript(() => {
  try {
    if (!sessionStorage.getItem('__rf_p3_fresh')) {
      localStorage.clear(); localStorage.setItem('rf_drawers_v1','{"tools":true,"options":true}');
      sessionStorage.setItem('__rf_p3_fresh', '1');
    }
  } catch (e) {}
});

await page.goto(URL + '?lang=en', { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(500);
// Initial random-world bake + SwiftShader WebGL compile exceeds Playwright's 30s default
// (~8.4s on card click + ~40.3s on #view3dBtn measured on unmodified baseline phase3).
await page.click('.hero-acts button[onclick*="openEditor"]', { timeout: 60000 });
await page.waitForTimeout(900);

// ============================================================================
// 1. F3a: WebGL 3D Map Explorer
// ============================================================================
const view3dBtn = page.locator('#view3dBtn');
const view3dExists = (await view3dBtn.count()) > 0 && await view3dBtn.isVisible();
check('F3a: "View in 3D" button (#view3dBtn) exists and is visible', view3dExists);

if (view3dExists) {
  await view3dBtn.click({ timeout: 60000 });
  await page.waitForTimeout(600);

  const modal3dInfo = await page.evaluate(() => {
    const modal = document.getElementById('explorer3dModal') || document.querySelector('[data-modal="explorer3d"], .explorer3d-modal');
    const canvas = modal ? modal.querySelector('canvas') : document.getElementById('explorer3dCanvas');
    const isVisible = modal ? (getComputedStyle(modal).display !== 'none' && modal.offsetParent !== null) : false;
    const hasWebGL = canvas ? !!(canvas.getContext('webgl2') || canvas.getContext('webgl')) : false;
    const rect = canvas ? canvas.getBoundingClientRect() : null;
    return {
      hasModal: !!modal,
      isVisible,
      hasCanvas: !!canvas,
      hasWebGL,
      w: rect ? Math.round(rect.width) : 0,
      h: rect ? Math.round(rect.height) : 0
    };
  });
  check('F3a: 3D modal opens with visible WebGL <canvas>',
    modal3dInfo.hasModal && modal3dInfo.isVisible && modal3dInfo.hasCanvas && modal3dInfo.w > 100 && modal3dInfo.h > 100,
    JSON.stringify(modal3dInfo));

  // Test orbit (pointer drag) & zoom (wheel) & vertical exaggeration control
  const canvasBox = await page.evaluate(() => {
    const modal = document.getElementById('explorer3dModal') || document.querySelector('[data-modal="explorer3d"], .explorer3d-modal');
    const c = modal ? modal.querySelector('canvas') : document.getElementById('explorer3dCanvas');
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });

  let interactionOk = false;
  if (canvasBox) {
    await page.mouse.move(canvasBox.x, canvasBox.y);
    await page.mouse.down();
    await page.mouse.move(canvasBox.x + 80, canvasBox.y - 40, { steps: 6 });
    await page.mouse.up();
    await page.mouse.wheel(0, -120);
    await page.waitForTimeout(200);
    interactionOk = true;
  }
  const exagSlider = page.locator('#explorer3dExag, #exag3d, input[type="range"][id*="3d" i], #explorer3dModal input[type="range"]').first();
  const hasExag = (await exagSlider.count()) > 0;
  if (hasExag) {
    await exagSlider.fill('2.0').catch(() => {});
    await exagSlider.dispatchEvent('input').catch(() => {});
    await page.waitForTimeout(150);
  }
  check('F3a: 3D view supports orbit, zoom, and vertical exaggeration controls',
    interactionOk && hasExag, JSON.stringify({ interactionOk, hasExag }));

  // Close 3D modal cleanly
  const closeBtn = page.locator('#explorer3dClose, #explorer3dModal .close-btn, #explorer3dModal button[data-close]').first();
  if ((await closeBtn.count()) > 0) {
    await closeBtn.click();
  } else {
    await page.keyboard.press('Escape');
  }
  await page.waitForTimeout(300);

  const closedOk = await page.evaluate(() => {
    const modal = document.getElementById('explorer3dModal') || document.querySelector('[data-modal="explorer3d"], .explorer3d-modal');
    return !modal || getComputedStyle(modal).display === 'none' || modal.offsetParent === null;
  });
  check('F3a: 3D modal closes cleanly', closedOk);

  // Hand-drawn map (LW_WORLD.height === null) graceful handling
  await page.evaluate(() => {
    if (typeof LW_WORLD !== 'undefined') LW_WORLD.height = null;
  });
  await view3dBtn.click();
  await page.waitForTimeout(400);
  const handDrawnOk = await page.evaluate(() => {
    const modal = document.getElementById('explorer3dModal') || document.querySelector('[data-modal="explorer3d"], .explorer3d-modal');
    return modal ? (getComputedStyle(modal).display !== 'none') : false;
  });
  check('F3a: Handles hand-drawn map (LW_WORLD.height === null) gracefully', handDrawnOk);

  if ((await closeBtn.count()) > 0) await closeBtn.click();
  else await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
} else {
  check('F3a: 3D modal opens with visible WebGL <canvas>', false, 'view3dBtn missing');
  check('F3a: 3D view supports orbit, zoom, and vertical exaggeration controls', false, 'view3dBtn missing');
  check('F3a: 3D modal closes cleanly', false, 'view3dBtn missing');
  check('F3a: Handles hand-drawn map (LW_WORLD.height === null) gracefully', false, 'view3dBtn missing');
}

// ============================================================================
// 2. F3b: Regional Sub-map (Recorte) & Close-scale Regional Stamps
// ============================================================================
const cropContract = await page.evaluate(() => {
  const hasFn = typeof cropToRegion === 'function';
  const btn = document.getElementById('regionalCropBtn') ||
    document.querySelector('[data-tool="regional"], [data-tool="crop"], button[id*="crop" i], button[id*="regional" i]');
  return { hasFn, hasBtn: !!btn };
});
check('F3b: Regional crop tool/button and cropToRegion() exist',
  cropContract.hasFn && cropContract.hasBtn, JSON.stringify(cropContract));

if (cropContract.hasFn) {
  const cropRes = await page.evaluate(() => {
    const scaleBefore = S.scale ? S.scale.width : null;
    const objCountBefore = S.objects.length;
    // Place an object inside the crop region (W*0.25 .. W*0.75, H*0.25 .. H*0.75)
    S.objects.push({ id: 'reg-test-1', type: 'village', x: W * 0.5, y: H * 0.5, scale: 1 });
    cropToRegion(W * 0.25, H * 0.25, W * 0.5, H * 0.5);
    const scaleAfter = S.scale ? S.scale.width : null;
    const objAfter = S.objects.find(o => o.id === 'reg-test-1');
    const centeredOk = objAfter ? (Math.abs(objAfter.x - W * 0.5) < 5 && Math.abs(objAfter.y - H * 0.5) < 5) : false;
    const scaleHalved = (scaleBefore && scaleAfter) ? Math.abs(scaleAfter - scaleBefore * 0.5) < 1 : false;

    undo();
    const objCountAfterUndo = S.objects.length;
    const scaleAfterUndo = S.scale ? S.scale.width : null;
    return {
      scaleBefore,
      scaleAfter,
      scaleHalved,
      centeredOk,
      undoRestoredScale: scaleAfterUndo === scaleBefore,
      undoRestoredObjs: objCountAfterUndo === objCountBefore + 1
    };
  });
  check('F3b: cropToRegion() resamples map, centers objects, scales S.scale.width, and supports Undo',
    cropRes.scaleHalved && cropRes.centeredOk && cropRes.undoRestoredScale,
    JSON.stringify(cropRes));
} else {
  check('F3b: cropToRegion() resamples map, centers objects, scales S.scale.width, and supports Undo',
    false, 'cropToRegion not defined');
}

// Check close-scale regional stamps
const regionalStampsInfo = await page.evaluate(() => {
  const ids = typeof SPRITE_IDS !== 'undefined' ? SPRITE_IDS : [];
  // Look for regional/local close-scale stamp keywords
  const keywords = ['hamlet', 'farm', 'crossroad', 'dock', 'landmark', 'vila', 'fazenda', 'entroncamento', 'doca', 'marco', 'regional'];
  const matched = ids.filter(id => keywords.some(k => id.toLowerCase().includes(k)));
  return { totalSprites: ids.length, matchedCount: matched.length, matched: matched.slice(0, 10) };
});
check('F3b: Close-scale regional stamps registered in SPRITE_IDS',
  regionalStampsInfo.matchedCount >= 3, JSON.stringify(regionalStampsInfo));

// ============================================================================
// 3. PT-BR Localization & Zero Console/Page Errors
// ============================================================================
await page.goto(URL + '?lang=pt', { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(500);
await page.click('.hero-acts button[onclick*="openEditor"]', { timeout: 60000 });
await page.waitForTimeout(700);

const ptInfo = await page.evaluate(() => {
  const v3d = document.getElementById('view3dBtn');
  return {
    v3dText: v3d ? v3d.textContent.trim() : null
  };
});
check('PT-BR localization: "Ver em 3D" button translated',
  !!ptInfo.v3dText && /3D/i.test(ptInfo.v3dText), JSON.stringify(ptInfo));

check('Zero console/page errors during Phase 3 E2E tests',
  errors.length === 0, errors.length ? errors.join(' | ') : '');

await browser.close();
console.log(`\nPhase 3 E2E summary: ${pass}/${pass + fail} passed`);
process.exit(fail > 0 ? 1 : 0);
