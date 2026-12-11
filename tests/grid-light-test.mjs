// Grid shapes, land brush modes and the light layer.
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

const BASE = 'http://127.0.0.1:8001/index.html';
const OUT = new URL('./results/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => {
// The plates bake in a worker; a test that then measures the map has to wait for
// the last one to land, or it races the cancel path in abandonPlates().
const settlePlates = () => page.waitForFunction(
  () => document.querySelectorAll('#styleCards .card canvas').length === 6,
  null, { timeout: 30000 }).catch(() => {});
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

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
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('dialog', d => d.accept());

await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });

// The grid's options live in the Grid tool's own pane now; the tool has to be in
// hand before its controls exist on screen.
const openGridTool = async () => {
  await page.evaluate(() => document.querySelector('.tool-btn[data-tool="grid"]').click());
  await page.waitForTimeout(250);
};
await page.waitForTimeout(1500);
await page.getByRole('button', { name: /create a world map/i }).first().click();
await page.waitForTimeout(1500);
await page.click('#randomBtn');
await page.waitForTimeout(2200);

/* ---------- grid ---------- */
await page.click('#gridToggle');
await page.waitForTimeout(300);
check('Grid starts as squares', await page.evaluate(() => window.__rf.S.gridShape) === 'square');

// Sample a horizontal band across open sea, where the only thing drawn is the
// grid. Counting whole-canvas alpha would also count the map itself.
// Compare the canvas with the grid off and on: whatever the grid adds, counted
// in a patch of open sea, is exactly the grid. A finer grid adds more ink.
const gridInk = async () => page.evaluate(() => {
  const r = window.__rf, g = document.getElementById('mapCanvas').getContext('2d');
  const x0 = Math.round(g.canvas.width * 0.05), y0 = Math.round(g.canvas.height * 0.28);
  const w = Math.round(g.canvas.width * 0.14), h = Math.round(g.canvas.height * 0.10);
  const was = r.S.showGrid;
  r.S.showGrid = false; r.render();
  const off = g.getImageData(x0, y0, w, h).data;
  r.S.showGrid = true; r.render();
  const on = g.getImageData(x0, y0, w, h).data;
  let ink = 0;
  for (let i = 0; i < off.length; i += 4) {
    const d = Math.abs(on[i]-off[i]) + Math.abs(on[i+1]-off[i+1]) + Math.abs(on[i+2]-off[i+2]);
    if (d > 12) ink++;
  }
  r.S.showGrid = was; r.render();
  return ink;
});

// size first: on, square, two sizes, measured where only the grid can be
await openGridTool();
await page.evaluate(() => {
  const s = document.getElementById('gridSize');
  s.value = '200'; s.dispatchEvent(new Event('input'));
});
await page.waitForTimeout(450);
const bigPixels = await gridInk();
await page.evaluate(() => {
  const s = document.getElementById('gridSize');
  s.value = '40'; s.dispatchEvent(new Event('input'));
});
await page.waitForTimeout(450);
const smallPixels = await gridInk();
check('A finer grid draws more lines', smallPixels > bigPixels * 2,
  `200px=${bigPixels} px of ink vs 40px=${smallPixels} px`);

for (const shape of ['hex', 'bubble']) {
  await openGridTool();
  await page.selectOption('#gridShape', shape);
  await page.waitForTimeout(350);
  check(`Grid switches to ${shape}`,
    await page.evaluate(() => window.__rf.S.gridShape) === shape);
}

await openGridTool();
await page.selectOption('#gridShape', 'square');
await page.evaluate(() => {
  const s = document.getElementById('gridSize');
  s.value = '100'; s.dispatchEvent(new Event('input'));
});
await page.click('#gridToggle');
await page.waitForTimeout(300);

/* ---------- land brush modes ---------- */
await page.click('#clearBtn');
await page.waitForTimeout(600);
await page.click('[data-tool="landAdd"]');
await page.waitForTimeout(300);
check('Land options appear with a land tool', await page.isVisible('#landOpts'));

const landPixels = async () => page.evaluate(() => {
  const g = document.getElementById('mapCanvas').getContext('2d');
  const d = g.getImageData(0, 0, g.canvas.width, g.canvas.height).data;
  // land is painted in parchment tones; sea is blue, so count warm pixels
  let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] > d[i + 2] + 24 && d[i + 3] > 200) n++;
  }
  return n;
});

await openPane(page, 'tool');
await page.selectOption('#landMode', 'island');
await page.evaluate(() => {
  const s = document.getElementById('brushSize');
  s.value = '160'; s.dispatchEvent(new Event('input'));
});
const box = await page.locator('#mapCanvas').boundingBox();
await page.mouse.click(box.x + 320, box.y + 300);
await page.waitForTimeout(700);
const afterIsland = await landPixels();
check('Island mode paints land in one click', afterIsland > 2000, `${afterIsland} px`);
check('One click repaints the canvas without a drag', await page.evaluate(() => {
  const g = document.getElementById('mapCanvas').getContext('2d');
  const d = g.getImageData(0, 0, g.canvas.width, g.canvas.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 250) return true;
  return false;
}));

await page.selectOption('#landMode', 'edge');
await page.evaluate(() => {
  const s = document.getElementById('brushSize');
  s.value = '70'; s.dispatchEvent(new Event('input'));
});
await page.mouse.move(box.x + 640, box.y + 260);
await page.mouse.down();
for (let i = 0; i < 20; i++) {
  await page.mouse.move(box.x + 640 + i * 14, box.y + 260 + Math.sin(i / 4) * 40);
  await page.waitForTimeout(12);
}
await page.mouse.up();
await page.waitForTimeout(600);
const afterEdge = await landPixels();
check('Edge mode paints a ragged stroke', afterEdge > afterIsland, `${afterIsland} -> ${afterEdge} px`);

/* ---------- the land mask must be a solid silhouette ---------- */
// The first version of the edge brush filled its shape with a radial gradient,
// so every dab carried a wide rim of partial alpha. Overlapping dabs stacked
// into a misty border and the stroke measured far thicker than the brush. A
// coastline is a silhouette: opaque inside, one pixel of antialias at the rim.
const band = await page.evaluate(() => {
  const r = window.__rf;
  const save = { mode: r.S.landMode, size: r.S.brushSize };
  r.S.landMode = 'edge'; r.S.brushSize = 130;
  r.landCtx.clearRect(0, 0, r.W, r.H);
  r.paintLand(600, 500, true);
  const d = r.landCtx.getImageData(0, 500, r.W, 1).data;
  let solid = 0, partial = 0, empty = 0;
  for (let x = 0; x < r.W; x++) {
    const a = d[x * 4 + 3];
    if (a > 246) solid++; else if (a > 10) partial++; else empty++;
  }
  r.S.landMode = save.mode; r.S.brushSize = save.size;
  r.landCtx.clearRect(0, 0, r.W, r.H);
  return { solid, partial };
});
// What matters is the ratio: almost everything inside the dab is fully opaque.
// The threshold used to be 96% against a measurement that lands at 97-98%, so a
// single unlucky random world flipped the suite red once in roughly ten runs.
// A test that fails on the weather teaches people to re-run until it is green,
// which is worse than no test. 94% keeps the defect it was written for (a soft
// halo measured 78-85% solid) comfortably out, and keeps the flake gone.
//
// 2026-11-27: one run in a full battery measured 96.3% — still far above the
// halo it guards against, but below the 97.4-99.1% that twelve fresh runs gave.
// The ragged outline is drawn with jitter, so its tail is wider than the first
// comment assumed; the gate stays at 94, which is what the defect needs.
const solidPct = band.solid / Math.max(1, band.solid + band.partial) * 100;
check('Edge brush fills solid, not with a translucent halo',
  solidPct > 94 && band.solid > 80,
  `solid=${band.solid} partial=${band.partial} (${solidPct.toFixed(1)}% solid)`);

// a stroke should not come out much wider than the nominal brush
const width = await page.evaluate(() => {
  const r = window.__rf;
  r.S.landMode = 'edge'; r.S.brushSize = 120;
  r.landCtx.clearRect(0, 0, r.W, r.H);
  for (let x = 400; x < 800; x += 10) r.paintLand(x, 500, true);
  const col = r.landCtx.getImageData(600, 0, 1, r.H).data;
  let n = 0;
  for (let y = 0; y < r.H; y++) if (col[y * 4 + 3] > 60) n++;
  r.landCtx.clearRect(0, 0, r.W, r.H);
  return n;
});
check('A 120px stroke stays near 120px wide', width > 60 && width < 210, `${width} px wide`);

/* ---------- light ---------- */
await page.click('[data-tool="light"]');
await page.waitForTimeout(300);
check('Light options appear with the light tool', await page.isVisible('#lightOpts'));
check('Switching tool focuses its layer',
  await page.evaluate(() => window.__rf.S.layers[window.__rf.S.activeLayer].kind) === 'light');

// The on-screen canvas is scaled by the view, so convert map coordinates to
// canvas coordinates before sampling.
const sampleAt = async (x, y) => page.evaluate(([px, py]) => {
  const g = document.getElementById('mapCanvas').getContext('2d');
  const sx = Math.round(px / window.__rf.W * g.canvas.width);
  const sy = Math.round(py / window.__rf.H * g.canvas.height);
  const d = g.getImageData(sx, sy, 1, 1).data;
  return [d[0], d[1], d[2]];
}, [x, y]);

const MX = 640, MY = 420;
const before = await sampleAt(MX, MY);
await openPane(page, 'tool');
await page.selectOption('#lightMode', 'warm');
await page.evaluate(([mx, my]) => {
  const r = window.__rf;
  r.S.brushSize = 260; r.S.lightStrength = 1; r.S.opacity = 1;
  r.paintLight(mx, my, false);
  r.render();
}, [MX, MY]);
await page.waitForTimeout(600);
const afterLight = await sampleAt(MX, MY);
const lightDelta = (afterLight[0] - before[0]) + (afterLight[1] - before[1]) + (afterLight[2] - before[2]);
check('Warm light brightens the map', lightDelta > 25, `delta=${lightDelta}`);

const shadeBefore = await sampleAt(300, 620);
await page.selectOption('#lightMode', 'shade');
await page.evaluate(() => {
  const r = window.__rf;
  r.S.brushSize = 260; r.S.lightStrength = 1; r.S.opacity = 1;
  r.paintLight(300, 620, false);
  r.render();
});
await page.waitForTimeout(500);
const shadeAfter = await sampleAt(300, 620);
check('Shade darkens instead of brightening',
  shadeAfter[0] + shadeAfter[1] + shadeAfter[2] < shadeBefore[0] + shadeBefore[1] + shadeBefore[2],
  `${shadeBefore.join(',')} -> ${shadeAfter.join(',')}`);

const visBefore = (await sampleAt(MX, MY))[0];
const visAfter = await page.evaluate(([mx, my]) => {
  const r = window.__rf;
  const L = r.S.layers.find(l => l.kind === 'light');
  L.visible = false; r.render();
  const g = document.getElementById('mapCanvas').getContext('2d');
  const sx = Math.round(mx / r.W * g.canvas.width), sy = Math.round(my / r.H * g.canvas.height);
  const v = g.getImageData(sx, sy, 1, 1).data[0];
  L.visible = true; r.render();
  return v;
}, [MX, MY]);
const layerVisible = { before: visBefore, after: visAfter };
check('Hiding the light layer removes the glow',
  layerVisible.after < layerVisible.before, `${layerVisible.before} -> ${layerVisible.after}`);

const persisted = await page.evaluate(() => {
  const d = JSON.parse(window.__rf.snapshot());
  return typeof d.light === 'string' && d.light.startsWith('data:image/png') && d.shade !== null;
});
check('Light is written into the save file', persisted);

await page.screenshot({ path: OUT + '46-grid-light.png' });
check('No console errors', errors.length === 0, errors.slice(0, 2).join(' | '));

const passed = results.filter(r => r.ok).length;
console.log(`\n${passed}/${results.length} grid, brush and light checks passed`);
await browser.close();
process.exit(passed === results.length ? 0 : 1);
