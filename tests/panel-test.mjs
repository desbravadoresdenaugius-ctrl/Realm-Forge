import { chromium } from 'playwright';

// The side panel is the part of the app a user actually lives in, so it gets its
// own suite: every tool must show its own options, and no tool may show another
// tool's controls.

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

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
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
let pass = 0, fail = 0;
const check = (name, ok, extra='') => { ok ? pass++ : fail++; console.log(`${ok?'PASS':'FAIL'}  ${name}${extra?' — '+extra:''}`); };
// The plates bake in a worker. Opening a door is safe while they are in flight —
// the door cancels them — but a test that then measures *the map* has to wait for
// the last plate to land, or it races the cancel path.
// Gate on the app's own count of outstanding plate work, not on a clock: six
// plates are ~9 s of generation here and a 30 s timeout is a coin toss when the
// machine is busy. The long timeout is only a safety net for a wedged worker.
const settlePlates = () => page.waitForFunction(
  () => window.platesState && window.platesState().painted === 6,
  null, { timeout: 120000 }).catch(() => {});

// 'load' rather than 'networkidle': the page keeps fetching stamp art,
// so networkidle waits for 100+ requests and can time out.
await page.goto('http://127.0.0.1:8001/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1300);
await settlePlates();
await page.click('text=Create a world map');
await page.waitForTimeout(1300);

const sections = () => page.evaluate(() =>
  [...document.querySelectorAll('#pane-tool .tsec.on')].map(s => s.dataset.for));

// --- the panel follows the toolbar ---
// The stamp history is deliberately shared: it is the one block that answers
// "what is on this map and on which layer", which is exactly the question you
// have with the Select tool in your hand, not only with Stamp.
const expectations = {
  // `select pan` came out of Select and `pan` got its own section: the Pan tool
  // used to open the stamp history, and Select was opening the pan note. The
  // stamp history stays in Select on purpose — Select is how you revisit a stamp
  // you placed. `pan` is checked on its own below.
  select:  ['select stamp', 'select'],
  landAdd: ['landAdd landSub'],
  brush:   ['brush erase'],
  stamp:   ['select stamp', 'stamp'],
  text:    ['text'],
  road:    ['road'],
  river:   ['river line'],
  shape:   ['shape'],
  light:   ['light lightErase'],
  pan:     ['pan']
};
for (const [tool, want] of Object.entries(expectations)) {
  await page.click(`.tool-btn[data-tool="${tool}"]`);
  await page.waitForTimeout(260);
  const got = await sections();
  check(`${tool} shows only its own options`, JSON.stringify(got) === JSON.stringify(want),
    got.join(',') || 'nothing');
}

// --- the opening state is not an empty panel ---
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1200);
await page.click('text=Create a world map');
await page.waitForTimeout(1200);
check('Panel opens on the starting tool, not empty', (await sections()).length > 0);

// --- the three tabs are exclusive ---
await page.locator('.pane-tab[data-pane="map"]').click();
await page.waitForTimeout(200);
const tabState = await page.evaluate(() => ({
  tool: !document.getElementById('pane-tool').hidden,
  map: !document.getElementById('pane-map').hidden,
  scene: !document.getElementById('pane-scene').hidden,
  layers: document.querySelectorAll('.layer-row').length
}));
check('Map tab shows layers only', tabState.map && !tabState.tool && !tabState.scene,
  JSON.stringify(tabState));
check('Map tab actually renders the layer list', tabState.layers === 10, `${tabState.layers} rows`);

await page.locator('.pane-tab[data-pane="scene"]').click();
await page.waitForTimeout(200);
check('Scene tab shows style and export',
  await page.evaluate(() => !document.getElementById('pane-scene').hidden
    && document.getElementById('pane-tool').hidden));

// --- choosing a tool returns the panel to the Tool tab ---
await page.locator('.pane-tab[data-pane="scene"]').click();
await page.waitForTimeout(150);
await page.click('.tool-btn[data-tool="stamp"]');
await page.waitForTimeout(300);
check('Picking a tool brings its options back',
  await page.evaluate(() => !document.getElementById('pane-tool').hidden));

// --- the brush size is a real control, not decoration ---
await page.click('.tool-btn[data-tool="brush"]');
await page.waitForTimeout(220);
await page.evaluate(() => {
  const s = document.getElementById('brushSize2');
  s.value = '150'; s.dispatchEvent(new Event('input'));
});
await page.waitForTimeout(150);
check('Brush size slider writes the setting',
  await page.evaluate(() => window.__rf.S.brushSize) === 150);
check('Brush size mirrors into the other tools',
  await page.evaluate(() => document.getElementById('brushSize').value) === '150');

// --- every control in the visible section is usable ---
// Only the open section counts: a control inside a collapsed tab is meant to
// have no size. What must never happen is a control on screen that measures
// zero and therefore cannot be clicked.
const dead = await page.evaluate(() => {
  const out = [];
  document.querySelectorAll('#pane-tool .tsec.on input, #pane-tool .tsec.on select, #pane-tool .tsec.on button')
    .forEach(el => {
      if (el.type === 'file' || el.disabled) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) out.push(el.id || el.className);
    });
  return out;
});
check('Every control on screen has a real size', dead.length === 0, dead.join(','));

/* ------------------------------------------- the four repairs of 2026-11-24 ---- */
console.log('\n— Layer in the history, deletable strokes, the grid as a tool —');

// 1. the Stamp history is on screen with Select in hand, and names its layer
await page.evaluate(() => { openEditor('fantasy'); });
await page.waitForTimeout(500);
await page.click('#randomBtn');
await page.waitForTimeout(2200);
await page.evaluate(() => setTool('select'));
await page.waitForTimeout(300);
const history = await page.evaluate(() => {
  const w = document.getElementById('recentWrap').getBoundingClientRect();
  return {
    visibleWithSelect: w.width > 0 && w.height > 0,
    entries: S.recentStamps.length,
    everyEntryHasBand: S.recentStamps.every(r => STAMP_BAND_IDS.includes(r.band)),
    badges: [...document.querySelectorAll('#recentStamps .recent-band')].map(e => e.textContent).join(''),
  };
});
check('the stamp history is visible with Select in hand', history.visibleWithSelect);
check('…and every entry records the layer it sits on',
  history.entries > 0 && history.everyEntryHasBand, `${history.entries} entries`);
check('…and the layer is shown on the chip',
  history.badges.length === history.entries && /^[GPDO]+$/.test(history.badges), history.badges);

// clicking an entry puts the band back in the selector
const reuse = await page.evaluate(() => {
  // seed one Ground entry, so this check does not depend on what the generator
  // happened to place on a given run
  rememberStamp('png:forest', 40, 'stampGround', { x: 300, y: 300 });
  const idx = S.recentStamps.findIndex(r => r.band === 'stampGround');
  if (idx < 0) return { skipped: true };
  document.getElementById('stampBand').value = 'stampOverlay';
  document.querySelectorAll('#recentStamps .recent-stamp')[idx].click();
  return { band: S.stampBand, select: document.getElementById('stampBand').value };
});
check('reusing a Ground entry restores its layer',
  reuse.skipped || (reuse.band === 'stampGround' && reuse.select === 'stampGround'), JSON.stringify(reuse));

// 2. a river can be picked and deleted
const box = await page.locator('#mapCanvas').boundingBox();
await page.evaluate(() => setTool('river'));
await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.75);
await page.mouse.down();
for (const t of [0.3, 0.4]) await page.mouse.move(box.x + box.width * t, box.y + box.height * 0.78, { steps: 4 });
await page.mouse.up();
await page.waitForTimeout(250);
const drawnRiver = await page.evaluate(() => S.paths.filter(p => p.kind === 'river').length);
await page.evaluate(() => setTool('select'));
// Click on a point the stroke actually stored, not on a fixed fraction of the
// canvas. The stroke is sampled at whatever resolution the mouse produced, so a
// fraction lands a few pixels off centre — inside the 9 px hit tolerance only by
// luck, which made this check flake by one pixel between runs.
const target = await page.evaluate(() => {
  const path = S.paths.find(p => p.kind === 'river');
  const r = document.getElementById('mapCanvas').getBoundingClientRect();
  /* The right question is not "is anything here?" but "does the picker point at
     THIS river here?". Stamps are picked before labels, and labels before
     paths, so any of them sitting on the stroke means a click selects that and
     the river stays unselected. This check used to ask only about stamps and
     went red about once in ten runs, always on a nine-point river — Randomize
     put a label on the last free point. Ask the picker, not a second copy of
     its rules. */
  const idx = S.paths.indexOf(path);
  const reachable = ([x, y]) => {
    const hit = CtxMenu.targetAt({ x, y });
    return !hit || (hit.kind === 'path' && hit.idx === idx);
  };
  let free = path.points.find(reachable);
  if (!free) {
    /* Randomize dropped stamps over every point of a short river. A buried
       river needing a zoom is a legitimate map, but it is not the subject of
       this check, so clear ONE point and say so. Only here, only for this. */
    const mid = path.points[Math.floor(path.points.length / 2)];
    S.objects = S.objects.filter(o => !objectHit(o, { x: mid[0], y: mid[1] }));
    S.texts = S.texts.filter(tx =>
      !(Math.abs(mid[0] - tx.x) < tx.size * tx.text.length * 0.3 && Math.abs(mid[1] - tx.y) < tx.size * 0.7));
    render();
    free = reachable(mid) ? mid : null;
  }
  free = free || path.points[Math.floor(path.points.length / 2)];
  // map → client: the inverse of toMap(), which stretches the whole map onto
  // the element's rect (the view transform is applied with CSS, already included)
  return { x: r.left + free[0] / W * r.width, y: r.top + free[1] / H * r.height, map: { x: free[0], y: free[1] } };
});
// `mouse.click` teleports from (0,0): the pointer crosses the side panel and
// fires the canvas's `pointerleave`, which finalises a pending marquee and eats
// the click. Move onto the canvas first, then press in place — the way a hand does.
await page.mouse.move(target.x, target.y);
await page.waitForTimeout(120);
await page.mouse.down();
await page.mouse.up();
// The click above is a real click, but the assertion below reads state that the
// browser may not have finished writing yet — and this check failed about once
// in ten runs, always with sel:-1, never with a wrong river. Rather than widen a
// sleep until it hides, ask the question the picker would answer: is there a
// river under that point, and did the app select a river? A point that has a
// river under it and a selection of -1 is a real bug; a point that has nothing
// under it is a stale coordinate, and says so.
const under = await page.evaluate(([x, y]) => {
  const hit = CtxMenu.targetAt({ x, y });
  return hit ? { kind: hit.kind, idx: hit.idx } : null;
}, [target.map.x, target.map.y]);
await page.waitForTimeout(250);
const picked = await page.evaluate(() => ({ sel: S.selectedPath, kind: S.selectedPath >= 0 ? S.paths[S.selectedPath].kind : null }));
await page.keyboard.press('Delete');
await page.waitForTimeout(250);
const afterDelete = await page.evaluate(() => S.paths.filter(p => p.kind === 'river').length);
// Two different failures used to look identical here. Split them: a point with no
// river under it means the test aimed wrong; a point with a river under it and
// nothing selected means the app failed. Only the second is a red check.
check('the point we click really has a river under it', under && under.kind === 'path',
  JSON.stringify(under) + ' at ' + JSON.stringify(target.map));
check('a river can be picked with Select', picked.kind === 'river',
  JSON.stringify(picked) + ' under=' + JSON.stringify(under));
check('…and Delete removes it', afterDelete === drawnRiver - 1, `${drawnRiver} -> ${afterDelete}`);
await page.keyboard.press('Control+z');
await page.waitForTimeout(300);
const afterUndo = await page.evaluate(() => S.paths.filter(p => p.kind === 'river').length);
check('…and undo brings it back', afterUndo === drawnRiver, `${afterDelete} -> ${afterUndo}`);

// 3. the Grid is a tool, with its own options in the panel
await page.evaluate(() => setTool('brush'));
const gridAsTool = await page.evaluate(() => {
  document.querySelector('.tool-btn[data-tool="grid"]').click();
  const sec = document.querySelector('.tsec[data-for="grid"]');
  return { tool: S.tool, paneName: document.getElementById('paneToolName').textContent,
    sectionOn: sec && sec.classList.contains('on'),
    shapeVisible: document.getElementById('gridShape').getBoundingClientRect().width > 0 };
});
check('the Grid button selects a Grid tool', gridAsTool.tool === 'grid', JSON.stringify(gridAsTool));
check('…and its options come with it', gridAsTool.sectionOn && gridAsTool.shapeVisible && gridAsTool.paneName === 'Grid');

/* ------------------------------- the scale slider and the history list ---- */
console.log('\n— Scale, and every placement in the history —');

// the Scale slider on a selected stamp must move the stamp
await page.evaluate(() => {
  S.objects = [{ type:'png:tree', x: 700, y: 500, size: 60, rot:0, flip:false, band:'stampProps' }];
  setTool('select'); S.selected = 0; syncSelectionUI(); render();
});
await page.waitForTimeout(300);
const scaled = await page.evaluate(() => {
  const r = document.getElementById('stampScale');
  const out = [];
  for (const v of ['120', '260']) {
    r.value = v; r.dispatchEvent(new Event('input', { bubbles: true }));
    out.push({ slider: v, object: Math.round(S.objects[0].size), label: document.getElementById('stampScaleVal').textContent });
  }
  r.dispatchEvent(new Event('change', { bubbles: true }));
  return out;
});
check('the Scale slider changes the selected stamp',
  scaled.every(x => +x.slider === x.object), JSON.stringify(scaled));
check('…and the number follows the slider', scaled.every(x => x.label === x.slider));

// three trees are one line in the strip and three rows in its list
await page.evaluate(() => { S.objects = []; S.recentStamps = []; buildRecentStamps(); });
for (const [size, x] of [[40, 500], [40, 700], [120, 900]]) {
  await page.evaluate(({ size, x }) => {
    S.objects.push({ type:'png:tree', x, y: 500, size, rot:0, flip:false, band:'stampProps' });
    rememberStamp('png:tree', size, 'stampProps', { x, y: 500 });
  }, { size, x });
}
await page.waitForTimeout(200);
const hist = await page.evaluate(() => ({
  lines: S.recentStamps.length,
  count: S.recentStamps[0].count,
  sizes: (S.recentStamps[0].placements || []).map(p => p.size),
  badge: (document.querySelector('#recentStamps .recent-count') || {}).textContent,
}));
check('three placements of one stamp are one line, counted',
  hist.lines === 1 && hist.count === 3 && hist.badge === '\u00d73', JSON.stringify(hist));
check('…each placement keeps its own size',
  JSON.stringify(hist.sizes) === JSON.stringify([40, 40, 120]), JSON.stringify(hist.sizes));

// The click handler records through rememberStamp(), which keeps a placement
// list of its own; rebuild from the objects so the list is the three we placed.
await page.evaluate(() => rememberStampCatalogue(S.objects));
await page.waitForTimeout(200);
await page.click('#recentStamps .recent-stamp');
await page.waitForTimeout(250);
const rows = await page.evaluate(() => ({
  head: document.querySelector('.recent-detail-head')?.textContent,
  rows: document.querySelectorAll('.recent-detail-row').length,
  sized: [...document.querySelectorAll('.recent-detail-row .sz')].map(e => e.textContent),
}));
check('opening the line lists every placement, largest first',
  rows.rows === 3 && rows.sized[0] === '120 px' && /3 placements/.test(rows.head), JSON.stringify(rows));

const jumped = await page.evaluate(() => {
  document.querySelectorAll('.recent-detail-row')[0].click();
  return { selected: S.selected, size: S.objects[S.selected] ? S.objects[S.selected].size : null };
});
check('clicking a placement selects that exact stamp on the map',
  jumped.size === 120 && jumped.selected != null, JSON.stringify(jumped));

check('No console errors', errors.length === 0, errors.slice(0,2).join(' | '));

console.log(`\n${pass}/${pass+fail} panel checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
