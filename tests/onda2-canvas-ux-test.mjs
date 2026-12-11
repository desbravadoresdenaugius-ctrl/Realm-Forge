import { chromium } from 'playwright';

/* RealmForge — Onda 2 canvas UX & history performance:
 * 1. Incremental / cached pixel-layer history (zero PNG re-encode on object edits,
 *    synchronous fast restore, and accurate pixel undo/redo on Land+ strokes)
 * 2. Lightweight #overlayCanvas + live stamp ghost preview (never leaks to exports)
 * 3. Direct on-canvas transform gizmo (scale handle, rotate handle + Shift 15° snap,
 *    synced with panel sliders, single undo step, hidden on locked stamps)
 * 4. Presentation / Zen Mode (F key, #zenBtn, #zenExitBtn, Escape exit, PT-BR labels) */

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
const check = (name, ok, extra = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

const settlePlates = () => page.waitForFunction(
  () => document.querySelectorAll('#styleCards .card canvas').length === 6,
  null, { timeout: 30000 }).catch(() => {});

const mapToScreen = async (mx, my) => page.evaluate(([x, y]) => {
  const r = document.getElementById('mapCanvas').getBoundingClientRect();
  return { x: r.left + x / window.__rf.W * r.width, y: r.top + y / window.__rf.H * r.height };
}, [mx, my]);

const overlayAlphaBox = async (mx, my, half = 36) => page.evaluate(([x, y, h]) => {
  const oc = window.__rf.overlayCanvas;
  const g = oc.getContext('2d');
  const x0 = Math.max(0, Math.floor(x - h)), y0 = Math.max(0, Math.floor(y - h));
  const w = Math.min(oc.width - x0, h * 2), ht = Math.min(oc.height - y0, h * 2);
  const d = g.getImageData(x0, y0, w, ht).data;
  let nz = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 12) nz++;
  return nz;
}, [mx, my, half]);

await page.goto('http://127.0.0.1:8001/index.html?lang=en', { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1000);
await settlePlates();
await page.click('text=Create a world map');
await page.waitForTimeout(800);

/* Ensure clean blank canvas + deterministic sprites ready */
await page.evaluate(() => {
  const { S, landCtx, terrainCtx, lightCtx, shadeCtx, W, H, render } = window.__rf;
  landCtx.clearRect(0, 0, W, H);
  terrainCtx.clearRect(0, 0, W, H);
  lightCtx.clearRect(0, 0, W, H);
  shadeCtx.clearRect(0, 0, W, H);
  S.objects = []; S.texts = []; S.paths = []; S.lines = []; S.shapes = [];
  S.selected = null; S.selectedText = null; S.selectedMulti = [];
  S.stamp = 'png:castle';
  S.stampSize = 110;
  S.placeMany = false;
  render();
});

/* -------- 1. Live stamp ghost preview on #overlayCanvas -------- */
await page.locator('.tool-btn[data-tool="stamp"]').click();
await page.waitForTimeout(120);

const ghostPt = await mapToScreen(520, 420);
await page.mouse.move(ghostPt.x, ghostPt.y);
await page.waitForTimeout(120);

const ghostInfo = await page.evaluate(() => {
  const oc = window.__rf.overlayCanvas;
  const g = oc.getContext('2d');
  const d = g.getImageData(450, 350, 140, 140).data;
  let nz = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 10) nz++;
  const curDisp = getComputedStyle(document.getElementById('brushCursor')).display;
  // Export path must never include overlay ghost
  const exp = document.createElement('canvas');
  exp.width = 400; exp.height = 250;
  const eg = exp.getContext('2d');
  window.__rf.render(eg, 400, 250);
  const bgA = eg.getImageData(Math.round(520 / 4), Math.round(420 / 4), 1, 1).data;
  return { nz, curDisp, objects: window.__rf.S.objects.length, bgA: [...bgA] };
});
check('Stamp ghost renders on #overlayCanvas during mouse hover', ghostInfo.nz > 250, `alpha px=${ghostInfo.nz}`);
check('Brush cursor ring hides during Stamp ghost preview', ghostInfo.curDisp === 'none', `display=${ghostInfo.curDisp}`);

// Leave canvas -> ghost clears cleanly
await page.mouse.move(10, 10);
await page.waitForTimeout(100);
const ghostAfterLeave = await overlayAlphaBox(520, 420, 70);
check('Stamp ghost clears on pointerleave', ghostAfterLeave === 0, `alpha px=${ghostAfterLeave}`);

/* -------- 2. Place a stamp & test incremental / cached pixel history -------- */
const placePt = await mapToScreen(760, 480);
await page.mouse.move(placePt.x, placePt.y);
await page.mouse.click(placePt.x, placePt.y);
await page.waitForTimeout(140);

const afterPlace = await page.evaluate(() => ({
  count: window.__rf.S.objects.length,
  sel: window.__rf.S.selected,
  stats: window.__rf.historyStats(),
  histLen: window.__rf.S.history.length
}));
check('Click places a stamp and selects it', afterPlace.count === 1 && afterPlace.sel === 0);

// Move the stamp via Select tool — must NOT re-encode pixel canvases
await page.locator('.tool-btn[data-tool="select"]').click();
await page.waitForTimeout(100);
const statsBeforeObjEdits = await page.evaluate(() => window.__rf.historyStats());

const s0 = await mapToScreen(760, 480);
const s1 = await mapToScreen(860, 500);
await page.mouse.move(s0.x, s0.y);
await page.mouse.down();
await page.mouse.move(s1.x, s1.y, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(120);

const afterMove = await page.evaluate(() => ({
  x: Math.round(window.__rf.S.objects[0].x),
  y: Math.round(window.__rf.S.objects[0].y),
  stats: window.__rf.historyStats()
}));
check('Moving a stamp skips PNG re-encoding of unchanged pixel layers',
  afterMove.stats.encodes === statsBeforeObjEdits.encodes && afterMove.stats.hits > statsBeforeObjEdits.hits,
  `encodes ${statsBeforeObjEdits.encodes}->${afterMove.stats.encodes}, hits ${statsBeforeObjEdits.hits}->${afterMove.stats.hits}`);

// Undo & Redo move — must use synchronous fastRestore
await page.keyboard.press('Control+z');
await page.waitForTimeout(80);
const afterUndoMove = await page.evaluate(() => ({
  x: Math.round(window.__rf.S.objects[0].x),
  stats: window.__rf.historyStats()
}));
await page.keyboard.press('Control+y');
await page.waitForTimeout(80);
const afterRedoMove = await page.evaluate(() => ({
  x: Math.round(window.__rf.S.objects[0].x),
  stats: window.__rf.historyStats()
}));
check('Undo/Redo on object edit restores position synchronously (fastRestore)',
  Math.abs(afterUndoMove.x - 760) <= 4 && Math.abs(afterRedoMove.x - 860) <= 4 &&
  afterRedoMove.stats.fastRestores >= statsBeforeObjEdits.fastRestores + 2,
  `undo.x=${afterUndoMove.x}, redo.x=${afterRedoMove.x}, fastRestores=${afterRedoMove.stats.fastRestores}`);

/* -------- 3. Direct on-canvas transform gizmo -------- */
// Make sure stamp 0 is selected and visible
const gizmo0 = await page.evaluate(() => {
  const { S, stampGizmo, render } = window.__rf;
  S.selected = 0;
  S.objects[0].size = 100;
  S.objects[0].rot = 0;
  render();
  return stampGizmo(S.objects[0]);
});
check('Selected unlocked stamp computes transform gizmo handles',
  !!gizmo0 && typeof gizmo0.scale.x === 'number' && typeof gizmo0.rot.x === 'number');

const gizmoPixels = {
  scale: await overlayAlphaBox(gizmo0.scale.x, gizmo0.scale.y, 14),
  rot: await overlayAlphaBox(gizmo0.rot.x, gizmo0.rot.y, 14),
};
check('Transform gizmo renders scale & rotate handles on #overlayCanvas',
  gizmoPixels.scale > 15 && gizmoPixels.rot > 15,
  `scalePx=${gizmoPixels.scale}, rotPx=${gizmoPixels.rot}`);

// Drag scale handle outward to enlarge stamp
const histBeforeScale = await page.evaluate(() => window.__rf.S.history.length);
const scaleStart = await mapToScreen(gizmo0.scale.x, gizmo0.scale.y);
const scaleEnd = await mapToScreen(gizmo0.scale.x + 42, gizmo0.scale.y + 42);
await page.mouse.move(scaleStart.x, scaleStart.y);
await page.mouse.down();
await page.mouse.move(scaleEnd.x, scaleEnd.y, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(100);

const afterScale = await page.evaluate(() => ({
  size: window.__rf.S.objects[0].size,
  slider: Number(document.getElementById('stampScale').value),
  sliderVal: Number(document.getElementById('stampScaleVal').textContent),
  histLen: window.__rf.S.history.length
}));
check('Dragging scale gizmo resizes stamp, syncs slider, pushes 1 undo step',
  afterScale.size > 135 && afterScale.slider === afterScale.size &&
  afterScale.sliderVal === afterScale.size && afterScale.histLen === histBeforeScale + 1,
  `size=${afterScale.size}, slider=${afterScale.slider}, hist +${afterScale.histLen - histBeforeScale}`);

// Drag rotate handle with Shift held -> snaps to 15° multiple
const gizmo1 = await page.evaluate(() => window.__rf.stampGizmo(window.__rf.S.objects[0]));
const histBeforeRot = await page.evaluate(() => window.__rf.S.history.length);
const rotStart = await mapToScreen(gizmo1.rot.x, gizmo1.rot.y);
// Target roughly 45° clockwise from top: (+100, -100) from object center
const objCenter = await page.evaluate(() => ({ x: window.__rf.S.objects[0].x, y: window.__rf.S.objects[0].y }));
const rotEnd = await mapToScreen(objCenter.x + 110, objCenter.y - 110);

await page.mouse.move(rotStart.x, rotStart.y);
await page.keyboard.down('Shift');
await page.mouse.down();
await page.mouse.move(rotEnd.x, rotEnd.y, { steps: 6 });
await page.mouse.up();
await page.keyboard.up('Shift');
await page.waitForTimeout(100);

const afterRot = await page.evaluate(() => ({
  rot: window.__rf.S.objects[0].rot,
  slider: Number(document.getElementById('stampRot').value),
  histLen: window.__rf.S.history.length
}));
check('Dragging rotate gizmo with Shift snaps to 15° and syncs #stampRot',
  afterRot.rot > 0 && afterRot.rot % 15 === 0 && afterRot.slider === afterRot.rot &&
  afterRot.histLen === histBeforeRot + 1,
  `rot=${afterRot.rot}°, hist +${afterRot.histLen - histBeforeRot}`);

// Undo rotation -> returns to 0°
await page.keyboard.press('Control+z');
await page.waitForTimeout(80);
const rotAfterUndo = await page.evaluate(() => window.__rf.S.objects[0].rot);
check('Undo reverts gizmo rotation in a single step', rotAfterUndo === 0, `rot=${rotAfterUndo}`);

// Lock stamp -> gizmo disappears
await page.keyboard.press('l');
await page.waitForTimeout(80);
const lockedGizmo = await page.evaluate(() => ({
  locked: window.__rf.S.objects[0].locked,
  gizmo: window.__rf.stampGizmo(window.__rf.S.objects[0])
}));
check('Locked stamp hides transform gizmo', lockedGizmo.locked === true && lockedGizmo.gizmo === null);

/* -------- 4. Pixel-layer stroke Undo/Redo still works accurately -------- */
await page.locator('.tool-btn[data-tool="landAdd"]').click();
await page.waitForTimeout(100);
const statsBeforeLand = await page.evaluate(() => window.__rf.historyStats());
const landPt = await mapToScreen(320, 320);
await page.mouse.click(landPt.x, landPt.y);
await page.waitForTimeout(150);

const landPaintedAlpha = await page.evaluate(() =>
  window.__rf.landCtx.getImageData(320, 320, 1, 1).data[3]);
const statsAfterLand = await page.evaluate(() => window.__rf.historyStats());
check('Land+ stroke marks land dirty and paints landMask',
  landPaintedAlpha > 100 && statsAfterLand.encodes > statsBeforeLand.encodes,
  `alpha=${landPaintedAlpha}, encodes ${statsBeforeLand.encodes}->${statsAfterLand.encodes}`);

await page.keyboard.press('Control+z');
await page.waitForTimeout(260);
const landUndoAlpha = await page.evaluate(() =>
  window.__rf.landCtx.getImageData(320, 320, 1, 1).data[3]);
await page.keyboard.press('Control+y');
await page.waitForTimeout(260);
const landRedoAlpha = await page.evaluate(() =>
  window.__rf.landCtx.getImageData(320, 320, 1, 1).data[3]);
check('Undo/Redo accurately clears and restores painted land pixels',
  landUndoAlpha === 0 && landRedoAlpha > 100,
  `undoAlpha=${landUndoAlpha}, redoAlpha=${landRedoAlpha}`);

/* -------- 5. Presentation / Zen Mode (F key, button, Escape, PT-BR) -------- */
const beforeZen = await page.evaluate(() => ({
  wrapW: document.getElementById('canvasWrap').getBoundingClientRect().width,
  zen: document.body.classList.contains('zen-mode'),
  exitHidden: document.getElementById('zenExitBtn').hidden
}));
await page.keyboard.press('f');
await page.waitForTimeout(180);
const inZen = await page.evaluate(() => ({
  zen: document.body.classList.contains('zen-mode'),
  topbarHidden: getComputedStyle(document.querySelector('#editor .topbar')).display === 'none',
  toolbarHidden: getComputedStyle(document.querySelector('#editor .toolbar')).display === 'none',
  panelHidden: getComputedStyle(document.querySelector('#editor .panel')).display === 'none',
  statusHidden: getComputedStyle(document.querySelector('#editor .statusbar')).display === 'none',
  exitVisible: !document.getElementById('zenExitBtn').hidden && getComputedStyle(document.getElementById('zenExitBtn')).display !== 'none',
  wrapW: document.getElementById('canvasWrap').getBoundingClientRect().width,
  vpW: window.innerWidth
}));
check('F key activates Presentation / Zen Mode, hides chrome & expands canvas',
  !beforeZen.zen && inZen.zen && inZen.topbarHidden && inZen.toolbarHidden &&
  inZen.panelHidden && inZen.statusHidden && inZen.exitVisible && inZen.wrapW >= inZen.vpW - 4,
  `wrapW ${Math.round(beforeZen.wrapW)}->${Math.round(inZen.wrapW)}/${inZen.vpW}`);

await page.keyboard.press('Escape');
await page.waitForTimeout(160);
const afterEsc = await page.evaluate(() => ({
  zen: document.body.classList.contains('zen-mode'),
  exitHidden: document.getElementById('zenExitBtn').hidden,
  topbarVisible: getComputedStyle(document.querySelector('#editor .topbar')).display !== 'none'
}));
check('Escape exits Zen Mode and restores editor chrome',
  !afterEsc.zen && afterEsc.exitHidden && afterEsc.topbarVisible);

await page.click('#zenBtn');
await page.waitForTimeout(140);
const zenByBtn = await page.evaluate(() => document.body.classList.contains('zen-mode'));
await page.click('#zenExitBtn');
await page.waitForTimeout(140);
const exitByBtn = await page.evaluate(() => !document.body.classList.contains('zen-mode'));
check('#zenBtn enters and #zenExitBtn exits Zen Mode', zenByBtn && exitByBtn);

// PT-BR translation check
await page.selectOption('#editorLangSelect', 'pt');
await page.waitForTimeout(150);
const ptLabels = await page.evaluate(() => ({
  zenTitle: document.getElementById('zenBtn').getAttribute('title'),
  exitText: document.getElementById('zenExitBtn').textContent.trim()
}));
check('Zen Mode controls translate cleanly to PT-BR',
  ptLabels.zenTitle === 'Modo apresentação (F)' && ptLabels.exitText === 'Sair da apresentação (Esc)',
  `${ptLabels.zenTitle} | ${ptLabels.exitText}`);

check('Zero console/page errors during Onda 2 UX suite', errors.length === 0, errors.join(' | '));

await browser.close();
console.log(`\n${pass}/${pass + fail} onda2-canvas-ux checks passed.`);
process.exit(fail ? 1 : 0);
