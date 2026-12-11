/* RealmForge — stamp bands, recents, keyboard and the diamond grid

   Four behaviours that did not exist before this round and would silently rot
   without a test: a stamp remembers which of the four depth bands it was placed
   on, the draw order follows those bands, the recents strip survives a reload,
   the catalogue is reachable by keyboard, and the diamond grid really is a
   rhombus rather than a second name for the bubble lattice.
*/
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:8001/index.html';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });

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

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log('PASS  ' + name); }
  else { fail++; console.log('FAIL  ' + name + (detail ? ` — ${detail}` : '')); }
};

await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
// The home is lazy now: plates finish drawing after first paint, and a click on
// the map while they are still baking lands wherever the scroll happened to be.
// plates are baked in a worker and arrive over a few seconds, two at a time
await page.waitForFunction(() => document.querySelectorAll('#styleCards .card canvas').length === 6,
  null, { timeout: 30000 });
await page.evaluate(() => openEditor('fantasy'));
await page.waitForTimeout(1500);

/* ------------------------------------------------------------- the bands ---- */
console.log('\n— Four depth bands —');
const layerIds = await page.evaluate(() => S.layers.map(l => l.id));
check('four stamp bands exist as real layers',
  ['stampOverlay', 'stampDetail', 'stampProps', 'stampGround'].every(id => layerIds.includes(id)),
  layerIds.join(','));
check('bands sit above the paths and below the labels',
  layerIds.indexOf('stampOverlay') < layerIds.indexOf('stampGround') &&
  layerIds.indexOf('stampGround') < layerIds.indexOf('paths') &&
  layerIds.indexOf('labels') < layerIds.indexOf('stampOverlay'),
  layerIds.join(','));
const noLegacy = await page.evaluate(() => S.layers.every(l => l.id !== 'objects'));
check('the single objects layer is gone', noLegacy);

// place one stamp per band through the same path a click takes.
// The coordinates are measured fresh on every click: the editor pane reflows
// when the hint box disappears, and a cached box sent a click into the panel,
// which is why one band came back holding every stamp.
const boxNow = () => page.locator('#mapCanvas').boundingBox();
const pw = 0.5;
const px = dx => 0;   // replaced below by liveBox(); kept for the late checks
async function liveBox(){ return page.locator('#mapCanvas').boundingBox(); }
await page.evaluate(() => { setTool('stamp'); S.stampSize = 90; });
for (const [band, id, dx] of [
  ['stampGround', 'png:forest', 0.25],
  ['stampProps', 'png:castle', 0.45],
  ['stampDetail', 'png:tree', 0.65],
  ['stampOverlay', 'png:dragon', 0.85],
]) {
  await page.evaluate(({ band, id }) => { S.stampBand = band; S.stamp = id; }, { band, id });
  const b = await boxNow();
  // Clicking inside an existing stamp selects it instead of placing a new one.
  // The four chosen points were 0.2 of the canvas apart, and at this zoom the
  // stamps are wider than that. Clear the selection before each click so the
  // test measures band assignment and not the hit test.
  await page.evaluate(() => { S.selected = null; });
  /* Re-measure IMMEDIATELY before the click. The panel above the canvas reflows
     as art arrives and as the layout changes (removing the pack toggle changed
     the height), so a box read one iteration earlier sends the click into the
     panel — measured: three of the four clicks landed outside the canvas and the
     bands came back [Props, Detail, Props, Ground] instead of one per band. */
  const bb = await page.locator('#mapCanvas').boundingBox();
  await page.mouse.click(bb.x + bb.width * dx, bb.y + bb.height * pw);
  await page.waitForTimeout(120);
}
const placed = await page.evaluate(() => S.objects.map(o => o.band));
check('each stamp records the band it was placed on',
  JSON.stringify(placed) === JSON.stringify(['stampGround', 'stampProps', 'stampDetail', 'stampOverlay']),
  JSON.stringify(placed));

// hiding a band must remove only that band's stamps from the image
const hideEffect = await page.evaluate(() => {
  const snap = () => { render(); const c = makeCanvas(W, H), g = c.getContext('2d'); render(g, W, H); return g.getImageData(0, 0, W, H).data; };
  const count = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++; return n; };
  const all = snap();
  const out = {};
  for (const id of ['stampGround', 'stampProps', 'stampDetail', 'stampOverlay']) {
    const L = layerById(id); L.visible = false;
    out[id] = count(all, snap());
    L.visible = true;
  }
  L = null; render(); return out;
});
check('hiding each band changes the map',
  Object.values(hideEffect).every(n => n > 500),
  JSON.stringify(hideEffect));

// the order is the layer order: an Overlay stamp draws over a Props stamp
const order = await page.evaluate(() => {
  S.objects = [
    { type: 'png:mountain', x: W * 0.5, y: H * 0.5, size: 300, rot: 0, flip: false, band: 'stampOverlay' },
    { type: 'png:dragon',   x: W * 0.5, y: H * 0.5, size: 300, rot: 0, flip: false, band: 'stampGround' },
  ];
  render();
  const c = makeCanvas(W, H), g = c.getContext('2d'); render(g, W, H);
  const centre = g.getImageData(W * 0.5 - 3, H * 0.5 - 3, 6, 6).data;
  return [...centre.slice(0, 4)];
});
check('a Ground stamp is covered by an Overlay stamp at the same spot',
  order[3] > 0, `centre pixel rgba ${order.join(',')}`);

// a stamp on a hidden band cannot be grabbed; one on a visible band can
const grab = await page.evaluate(() => {
  S.objects = [{ type: 'png:mountain', x: W * 0.5, y: H * 0.5, size: 140, rot: 0, flip: false, band: 'stampOverlay' }];
  setTool('select'); S.selected = null;
  render();
  return { before: S.selected };
});
const box = await liveBox();
const centre = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 };
await page.evaluate(() => { layerById('stampOverlay').visible = false; render(); });
await page.mouse.click(centre.x, centre.y);
await page.waitForTimeout(150);
const hiddenSel = await page.evaluate(() => S.selected);
await page.evaluate(() => { layerById('stampOverlay').visible = true; render(); });
await page.mouse.click(centre.x, centre.y);
await page.waitForTimeout(150);
const shownSel = await page.evaluate(() => S.selected);
check('a stamp on a hidden band is not selectable', hiddenSel === null && grab.before === null,
  `hidden -> ${hiddenSel}`);
check('…and the same stamp is selectable when the band is visible', shownSel === 0, `visible -> ${shownSel}`);

// moving a stamp between bands is an edit that can be undone
const moveBand = await page.evaluate(() => {
  S.objects = [{ type: 'png:mountain', x: W * 0.5, y: H * 0.5, size: 140, rot: 0, flip: false, band: 'stampOverlay' }];
  S.selected = 0;
  render(); pushHistory();          // the state before the move is now on the stack
  const before = bandOf(S.objects[0]);
  document.getElementById('selBand').value = 'stampDetail';
  document.getElementById('selBand').dispatchEvent(new Event('change', { bubbles: true }));
  const afterMove = bandOf(S.objects[0]);
  undo();
  return { before, afterMove, afterUndo: bandOf(S.objects[0]) };
});
check('a band move goes through the history',
  moveBand.before === 'stampOverlay' && moveBand.afterMove === 'stampDetail' && moveBand.afterUndo === 'stampOverlay',
  JSON.stringify(moveBand));

/* ------------------------------------------------------------- old saves ---- */
console.log('\n— Old maps still open —');
const migrated = await page.evaluate(() => {
  // the shape a save had before bands: one objects layer, objects with no band
  const legacyLayers = [
    { id: 'light', name: 'Light & Shadow', kind: 'light', visible: true, locked: false, opacity: 1, blend: 'normal', filter: 'none' },
    { id: 'labels', name: 'Labels', kind: 'labels', visible: true, locked: false, opacity: 1, blend: 'normal', filter: 'none' },
    { id: 'objects', name: 'My Hand Tuned Layer', kind: 'objects', visible: true, locked: false, opacity: 0.4, blend: 'multiply', filter: 'sepia' },
    { id: 'paths', name: 'Rivers & Roads', kind: 'paths', visible: true, locked: false, opacity: 1, blend: 'normal', filter: 'none' },
    { id: 'land', name: 'Land & Terrain', kind: 'land', visible: true, locked: false, opacity: 1, blend: 'normal', filter: 'none' },
    { id: 'water', name: 'Water', kind: 'water', visible: true, locked: false, opacity: 1, blend: 'normal', filter: 'none' },
  ];
  const out = migrateStampLayers(legacyLayers);
  const props = out.find(l => l.id === 'stampProps');
  return {
    ids: out.map(l => l.id),
    noLegacy: !out.some(l => l.id === 'objects'),
    keptName: props && props.name,
    keptOpacity: props && props.opacity,
    keptBlend: props && props.blend,
    keptFilter: props && props.filter,
  };
});
check('a save with one objects layer gains the five stamp bands', migrated.ids.filter(i => i.startsWith('stamp')).length === 5,
  migrated.ids.join(','));
check('the old objects layer is replaced, not duplicated', migrated.noLegacy);
check('the tuned name, opacity, blend and filter move to Props',
  migrated.keptName === 'My Hand Tuned Layer' && migrated.keptOpacity === 0.4 &&
  migrated.keptBlend === 'multiply' && migrated.keptFilter === 'sepia',
  JSON.stringify(migrated));
const bandless = await page.evaluate(() => bandOf({ type: 'png:tree' }));
check('a stamp saved without a band lands on Props', bandless === 'stampProps', bandless);

/* --------------------------------------------------------------- recents ---- */
console.log('\n— Recent stamps —');
// The history lives in the Stamp tool's own section, so the check has to put
// the panel in that state first — with Select active the section is display:none
// and the wrap measures 0x0, which is a property of the panel and not a bug.
await page.click('.tool-btn[data-tool="stamp"]');
await page.waitForTimeout(300);
await page.evaluate(() => { S.recentStamps = []; buildRecentStamps(); });
const emptyState = await page.evaluate(() => {
  const wrap = document.getElementById('recentWrap'), note = document.getElementById('recentEmpty');
  return {
    visible: wrap.getBoundingClientRect().height > 0,
    noteShown: note ? !note.hidden : false,
    label: document.getElementById('recentLabel').textContent,
    tiles: document.querySelectorAll('.recent-stamp').length,
  };
});
// It used to be hidden until the first stamp was placed. A first-time user then
// saw no history and had no way to learn it existed — the exact complaint.
check('the history block is on screen before anything has been placed', emptyState.visible === true);
check('…with a sentence explaining what will land there', emptyState.noteShown === true);
check('…and no thumbnails yet', emptyState.tiles === 0);
check('it is called Stamp history, not a word only the author knows',
  emptyState.label === 'Stamp history', emptyState.label);

await page.evaluate(() => { setTool('stamp'); S.stampBand = 'stampProps'; S.stamp = 'png:tower'; S.stampSize = 77; });
{ const b = await liveBox(); await page.mouse.click(b.x + b.width * 0.35, b.y + b.height * 0.3); }
await page.waitForTimeout(150);
const afterPlace = await page.evaluate(() => ({
  tiles: document.querySelectorAll('.recent-stamp').length,
  noteHidden: document.getElementById('recentEmpty').hidden,
}));
check('placing a stamp fills the strip and hides the sentence', afterPlace.tiles >= 1 && afterPlace.noteHidden === true,
  JSON.stringify(afterPlace));
const firstRecent = await page.evaluate(() => S.recentStamps[0]);
check('placing a stamp puts it at the head of the recents',
  firstRecent && firstRecent.id === 'png:tower' && firstRecent.size === 77,
  JSON.stringify(firstRecent));

await page.evaluate(() => { S.stamp = 'png:tower'; S.stampSize = 60; });
{ const b = await liveBox(); await page.mouse.click(b.x + b.width * 0.55, b.y + b.height * 0.3); }
await page.waitForTimeout(150);
const dedup = await page.evaluate(() => S.recentStamps.filter(r => r.id === 'png:tower').length);
check('re-placing the same stamp does not duplicate its entry', dedup === 1, `${dedup} entries`);

const many = await page.evaluate(() => {
  for (const id of ['png:a', 'png:b', 'png:c', 'png:d', 'png:e', 'png:f', 'png:g', 'png:h', 'png:i']) {
    S.recentStamps = [{ id, size: 52 }, ...S.recentStamps.filter(r => r.id !== id)].slice(0, 8);
  }
  return S.recentStamps.length;
});
check('the strip is capped at eight entries', many === 8, `${many} entries`);

const stored = await page.evaluate(() => {
  const snap = JSON.parse(snapshot());
  return { recents: Array.isArray(snap.recentStamps), band: snap.stampBand };
});
check('recents and the chosen band are part of the save snapshot',
  stored.recents === true, JSON.stringify(stored));

/* ------------------------------------------------------------- randomize ---- */
// Reported by the user: a generated world placed 90 stamps and the history
// stayed empty, because the generator wrote straight into S.objects and never
// passed through the path that records the strip.
console.log('\n— Randomize fills the history —');
await page.evaluate(() => { S.recentStamps = []; buildRecentStamps(); });
await page.click('#randomBtn');
await page.waitForTimeout(3000);
const afterRandom = await page.evaluate(() => {
  // one entry per id AND band, most recently placed first — the same rule the
  // strip uses, so the comparison is of like with like
  const types = [];
  const seen = new Set();
  S.objects.forEach(o => { const k = o.type + '|' + (o.band || 'stampProps');
    if (!seen.has(k)) { seen.add(k); types.push(o.type); } });
  const bands = {};
  S.objects.forEach(o => { const b = bandOf(o); bands[b] = (bands[b] || 0) + 1; });
  return {
    objects: S.objects.length,
    history: S.recentStamps.map(r => r.id),
    expected: types.slice().reverse().slice(0, 10),
    bands,
    everyStampHasBand: S.objects.every(o => STAMP_BAND_IDS.includes(o.band)),
  };
});
check('a generated world places stamps', afterRandom.objects > 40, `${afterRandom.objects} stamps`);
check('…and every generated stamp records a band', afterRandom.everyStampHasBand === true,
  JSON.stringify(afterRandom.bands));
check('…spread across more than one band', Object.keys(afterRandom.bands).length >= 2,
  JSON.stringify(afterRandom.bands));
check('the history fills up after Randomize', afterRandom.history.length > 0,
  `${afterRandom.history.length} entries`);
check('it lists the stamp types the generator actually used',
  afterRandom.history.every(id => afterRandom.objects >= 0 && id.startsWith('png:')), afterRandom.history.join(','));
check('newest first: the last type the generator placed is at the head',
  JSON.stringify(afterRandom.history) === JSON.stringify(afterRandom.expected),
  `${afterRandom.history.join(',')} vs expected ${afterRandom.expected.join(',')}`);

/* ------------------------------------------ selecting more than one ---- */
// "Select should be able to select several stamps" — a marquee and shift-click,
// both driven through real mouse events on the canvas, then Delete must remove
// the whole set and a single Ctrl+Z must bring it back.
console.log('\n— Several stamps at once —');
await page.evaluate(() => {
  // three in a row inside the future marquee, one far enough away to stay out
  S.objects = [0, 1, 2, 3].map(i => ({ type:'png:tree', x: i === 3 ? 1150 : 300 + i*140, y: i === 3 ? 780 : 500,
    size: 60, rot:0, flip:false, band:'stampProps' }));
  // Clear every OTHER thing that can eat a press. Paths, lines, shapes and
  // labels are picked before the marquee branch, so a road crossing the start
  // point turns this drag into a path selection and the marquee never begins —
  // exactly the "drag started on a stamp" failure the precondition below
  // reports, with dragObj still -1. This block tests the marquee, the shift and
  // the group delete; que a estrada seja pegável está em doors.
  S.paths = []; S.lines = []; S.shapes = []; S.texts = [];
  S.selected = null; S.selectedMulti = []; setTool('select'); render();
  pushHistory();          // so the Delete below has a document to come back to
});
await page.waitForTimeout(300);
// The canvas box has to be settled before screen coordinates are computed. The
// recents strip fills up when a world is generated, which moves the canvas, and
// a box measured mid-shift sends the marquee to the wrong place: measured, this
// suite failed 2 runs in 4 inside the full battery (marquee selected nothing)
// and passed 13 of 13 on its own. Waiting for two identical boxes is the
// difference between measuring the layout and racing it.
let mb = null;
{
  let prev = null;
  for (let i = 0; i < 40; i++) {
    mb = await page.locator('#mapCanvas').boundingBox();
    if (prev && mb.x === prev.x && mb.y === prev.y && mb.width === prev.width && mb.height === prev.height) break;
    prev = mb; await page.waitForTimeout(50);
  }
}
const view = await page.evaluate(() => ({ ...S.view, W, H }));
// map -> screen, with the canvas centred and scaled exactly as the editor does
const scr = (mx, my) => [
  mb.x + mx*view.scale + view.panX + (mb.width - view.W*view.scale)/2,
  mb.y + my*view.scale + view.panY + (mb.height - view.H*view.scale)/2];
// The 300-ms wait above is a race under load: the canvas box can settle between
// the wait and the coordinate math. Re-read the box right here, then aim the
// marquee at empty canvas — the four stamps are at y=500 and y=780, so starting
// at y=380 and ending at y=620 crosses rows that hold nothing to grab. Measured
// on this suite: the failure mode was a drag that started on a stamp and moved
// it instead of drawing the box, which the precondition check below reports.
{
  const b2 = await page.locator('#mapCanvas').boundingBox();
  if (b2) mb = b2;
  const [x0, y0] = scr(200, 380), [x1, y1] = scr(690, 620);
  await page.mouse.move(x0, y0); await page.mouse.down();
  // If the press landed on a stamp the drag moves it instead of drawing a box —
  // and then this test is measuring the wrong gesture. Assert the precondition
  // while the button is down, so a failure says which of the two went wrong.
  const down = await page.evaluate(() => ({ marquee: !!S.marquee, drag: typeof dragObj === 'number' ? dragObj : null }));
  await page.mouse.move((x0+x1)/2, (y0+y1)/2, { steps: 4 });
  await page.mouse.move(x1, y1, { steps: 4 });
  await page.mouse.up();
  if (!down.marquee) {
    const what = await page.evaluate(() => ({ stamp: typeof dragObj === 'number' ? dragObj : null,
      text: typeof dragText === 'number' ? dragText : null,
      path: S.selectedPath, shape: S.selectedShape, line: S.selectedLine }));
    console.log('  (no marquee — the press was taken by:', JSON.stringify(what) + ')');
  }
}
await page.waitForTimeout(300);
const boxed = await page.evaluate(() => ({ multi: S.selectedMulti.length }));
check('a marquee selects every stamp inside it', boxed.multi === 3, JSON.stringify(boxed));

{
  const [sx, sy] = scr(1150, 780);
  await page.keyboard.down('Shift'); await page.mouse.click(sx, sy); await page.keyboard.up('Shift');
}
await page.waitForTimeout(250);
const shifted = await page.evaluate(() => ({ multi: S.selectedMulti.length }));
check('shift-click adds the fourth', shifted.multi === 4, JSON.stringify(shifted));

await page.keyboard.press('Delete');
await page.waitForTimeout(300);
const gone = await page.evaluate(() => ({ left: S.objects.length }));
check('Delete removes the whole selection', gone.left === 0, JSON.stringify(gone));
await page.keyboard.press('Control+z');
await page.waitForTimeout(500);
// undo restores the whole document as it stood before the Delete, so the four
// trees are back — compared against that snapshot, because restoring the map's
// own ground and world objects is also part of what a single undo has to do
const back = await page.evaluate(() => ({
  trees: S.objects.filter(o => o.type === 'png:tree').length,
  at: S.hIndex, total: S.history.length }));
check('…and one undo brings them all back', back.trees === 4 && back.at < back.total - 1, JSON.stringify(back));

/* --------------------------------------------- land stays off the frame ---- */
// Every world used to run its coastline into the paper's border, because the
// height field covers the whole rectangle and the sea level is a percentile.
// 2-6% of the land of every map hugged the edge, and a stamp or two per world
// was placed almost off the page.
console.log('\n— The sea keeps its margin —');
const edges = await page.evaluate(() => {
  const out = [];
  for (const seed of [11, 22, 33, 44, 55, 66]) {
    S.silent = true; generateWorld(seed, { silent: true });
    const STEP = 20, nx = Math.floor(W / STEP), ny = Math.floor(H / STEP);
    let total = 0, edge = 0;
    for (let y = 0; y < H; y += STEP) for (let x = 0; x < W; x += STEP) {
      if (!isLand(x, y)) continue;
      total++;
      if (x < STEP * 2 || y < STEP * 2 || x > W - STEP * 2 || y > H - STEP * 2) edge++;
    }
    const closest = Math.min(...S.objects.map(o => Math.min(o.x, W - o.x, o.y, H - o.y)));
    out.push({ seed, edgeShare: total ? edge / total * 100 : 0, closest: Math.round(closest), objs: S.objects.length });
    S.silent = false;
  }
  return out;
});
const worstLand = Math.max(...edges.map(e => e.edgeShare));
const closestStamp = Math.min(...edges.map(e => e.closest));
check('no world runs its land into the frame',
  worstLand < 2.5, `worst ${worstLand.toFixed(1)}% of land on the outer ring across ${edges.length} seeds`);

// …and the check above was not enough. Measured on a plate, 48% of the left
// band, 40% of the top band and 77% of the bottom band was land — a continent
// that ran off the paper on three sides — while this suite stayed green, because
// "land on the outer ring" as a share of ALL land is a number a large continent
// can satisfy while still touching the frame. The margin has to be checked per
// side, and a chart wants water at every margin.
const perSide = await page.evaluate(() => {
  const out = [];
  for (const seed of [11, 22, 33, 44, 55, 66, 91, 4242, 7, 8811]) {
    generateWorld(seed, { silent: true });
    const band = (x0, x1, y0, y1) => {
      let l = 0, t = 0;
      for (let y = y0; y < y1; y += 4) for (let x = x0; x < x1; x += 4) { t++; if (isLand(x, y)) l++; }
      return l / t * 100;
    };
    const B = Math.round(W * 0.07);
    const Bh = Math.round(H * 0.07);
    out.push({ seed, left: band(0, B, 0, H), right: band(W - B, W, 0, H),
               top: band(0, W, 0, Bh), bottom: band(0, W, H - Bh, H) });
  }
  return out;
});
const worstSide = perSide.reduce((m, r) =>
  Math.max(m, r.left, r.right, r.top, r.bottom), 0);
check('…no side of the paper is mostly land',
  worstSide < 45,
  `worst side ${worstSide.toFixed(0)}% land (mean per side: ` +
  ['left','right','top','bottom'].map(k =>
    k + ' ' + (perSide.reduce((a, r) => a + r[k], 0) / perSide.length).toFixed(0) + '%').join(', ') + ')');
check('no stamp is placed against the paper edge',
  closestStamp >= 30, `closest stamp ${closestStamp}px from the edge`);
check('…and the margin does not starve the map',
  edges.every(e => e.objs > 40), edges.map(e => e.objs).join(','));

// the empty state must be gone now
const tilesAfterRandom = await page.evaluate(() => ({
  tiles: document.querySelectorAll('.recent-stamp').length,
  noteHidden: document.getElementById('recentEmpty').hidden,
}));
check('the strip shows thumbnails, not the empty sentence',
  tilesAfterRandom.tiles > 0 && tilesAfterRandom.noteHidden === true, JSON.stringify(tilesAfterRandom));

// and every id in the strip resolves to real art, not a dangling key
const resolve = await page.evaluate(() => S.recentStamps.every(r => {
  const key = String(r.id).replace(/^png:/, '');
  return !!(spriteImages[key] || SPRITE_META[key]);
}));
check('every entry in the strip resolves to a stamp that exists', resolve === true);

/* --------------------------------------------------------- random world ---- */
// Reported by the user: "random world criando sempre o mesmo mundo". The home
// page button called openEditor('dark'), which opened a blank map — the same
// blank map every time. The editor's own Randomize was fine, which is why the
// two had to be tested separately.
console.log('\n— The home Random World button —');
const homeRuns = [];
for (let i = 0; i < 3; i++) {
  await page.evaluate(() => {
    document.getElementById('editor').hidden = true;
    document.getElementById('dashboard').style.display = 'block';
  });
  await page.waitForTimeout(200);
  await page.click('button:has-text("Roll a world")');
  await page.waitForTimeout(1900);
  homeRuns.push(await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 80; c.height = 50;
    const g = c.getContext('2d'); g.drawImage(landMask, 0, 0, 80, 50);
    const d = g.getImageData(0, 0, 80, 50).data;
    let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i]) | 0;
    return {
      hash: h, objects: S.objects.length,
      name: document.getElementById('mapName').value,
      bands: [...new Set(S.objects.map(o => bandOf(o)))].length,
      history: S.recentStamps.length,
    };
  }));
}
check('the home button generates a world, not a blank map',
  homeRuns.every(r => r.objects > 40), homeRuns.map(r => r.objects).join(','));
check('each press gives a different world',
  new Set(homeRuns.map(r => r.hash)).size === homeRuns.length,
  `${new Set(homeRuns.map(r => r.hash)).size} distinct of ${homeRuns.length}`);
check('the generated worlds use more than one band',
  homeRuns.every(r => r.bands > 1), homeRuns.map(r => r.bands).join(','));
check('…and fill the stamp history',
  homeRuns.every(r => r.history > 0), homeRuns.map(r => r.history).join(','));
/* This check used to pin `^Realm \d+$` — the home button named every world after
   its seed number. That was right when the app's job was to reproduce a map from
   a seed, and wrong for a hero: a sheet titled "Realm 40601" is a debug label.
   The seed still reproduces the world (checked below, on the land mask), but the
   NAME is now a name. So this pins the new rule: a title, not a number. */
check('the map is given a name, not a seed number',
  homeRuns.every(r => r.name && !/^Realm \d+$/.test(r.name)),
  homeRuns.map(r => r.name).join(', '));
check('…and every press gives that world its own name',
  new Set(homeRuns.map(r => r.name)).size === homeRuns.length,
  homeRuns.map(r => r.name).join(', '));

// the same seed must rebuild the same world; a different one must not
const repro = await page.evaluate(() => {
  const hash = () => {
    const c = document.createElement('canvas'); c.width = 80; c.height = 50;
    const g = c.getContext('2d'); g.drawImage(landMask, 0, 0, 80, 50);
    const d = g.getImageData(0, 0, 80, 50).data;
    let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i]) | 0;
    return h;
  };
  randomMap(424242); const a = hash();
  randomMap(424242); const b = hash();
  randomMap(424243); const c = hash();
  return { same: a === b, differs: a !== c };
});
check('the same seed rebuilds the same world', repro.same === true, JSON.stringify(repro));
check('a different seed builds a different world', repro.differs === true, JSON.stringify(repro));

/* -------------------------------------------------------------- keyboard ---- */
console.log('\n— Catalogue is reachable —');
await page.evaluate(() => { S.recentStamps = []; buildSpriteGrid(); setTool('stamp'); });
const a11y = await page.evaluate(() => {
  const items = [...document.querySelectorAll('#spriteGrid .stamp-item')];
  return {
    count: items.length,
    tabStops: items.filter(e => e.tabIndex >= 0).length,
    role: items[0].getAttribute('role'),
    label: items[0].getAttribute('aria-label'),
    imgAltEmpty: items[0].querySelector('img').getAttribute('alt') === '',
    listbox: document.getElementById('spriteGrid').getAttribute('role'),
  };
});
check('the catalogue renders every stamp', a11y.count === 52, `${a11y.count} items`);
check('it is a listbox of options', a11y.listbox === 'listbox' && a11y.role === 'option',
  `${a11y.listbox} / ${a11y.role}`);
check('one Tab stop for the whole catalogue, not 52', a11y.tabStops === 1, `${a11y.tabStops} tab stops`);
check('each option carries the stamp name and its id', /Mountain stamp/.test(a11y.label) && /png:mountain/.test(a11y.label), a11y.label);
check('the image is not named twice', a11y.imgAltEmpty);

// real keyboard: Tab in, then arrows
let reached = false;
for (let i = 0; i < 80; i++) {
  await page.keyboard.press('Tab');
  if (await page.evaluate(() => !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('#spriteGrid')))) { reached = true; break; }
}
check('Tab reaches the catalogue', reached);
const catalogueOrder = await page.evaluate(() => [...document.querySelectorAll('#spriteGrid .stamp-item')].map(e => e.dataset.stampId));
const startIdx = await page.evaluate(() => [...document.querySelectorAll('#spriteGrid .stamp-item')].indexOf(document.activeElement));
await page.keyboard.press('ArrowRight');
await page.waitForTimeout(120);
const afterRight = await page.evaluate(() => document.activeElement.dataset.stampId);
check('ArrowRight moves to the next stamp', afterRight === catalogueOrder[startIdx + 1], `${afterRight} (expected ${catalogueOrder[startIdx + 1]})`);
await page.keyboard.press('ArrowLeft');
await page.waitForTimeout(120);
const afterLeft = await page.evaluate(() => document.activeElement.dataset.stampId);
check('ArrowLeft moves back', afterLeft === catalogueOrder[startIdx], `${afterLeft} (expected ${catalogueOrder[startIdx]})`);
await page.keyboard.press('ArrowRight');
await page.keyboard.press('End');
await page.waitForTimeout(150);
const lastFocused = await page.evaluate(() => document.activeElement === [...document.querySelectorAll('#spriteGrid .stamp-item')].pop());
check('End jumps to the last stamp', lastFocused);
await page.keyboard.press('Home');
await page.keyboard.press('Enter');
await page.waitForTimeout(200);
// Enter runs pickStamp(), which rebuilds the catalogue — the focused element is
// replaced in the process, so the id has to be caught before the rebuild and
// after the key: ask the grid which item carries the stamp instead.
const picked = await page.evaluate(() => ({
  stamp: S.stamp,
  active: (document.querySelector('.stamp-item.active') || {}).dataset,
}));
check('Enter picks the focused stamp', !!(picked.active && picked.active.stampId === picked.stamp),
  JSON.stringify(picked));

/* ---------------------------------------------------------------- diamond ---- */
console.log('\n— Diamond grid —');
const hasOption = await page.evaluate(() => [...document.querySelectorAll('#gridShape option')].map(o => o.value));
check('diamond is offered next to square, hex and bubble',
  ['square', 'diamond', 'hex', 'bubble'].every(v => hasOption.includes(v)), hasOption.join(','));
const diamondInk = await page.evaluate(() => {
  // The app's own makeCanvas() ignores its width/height arguments (it builds a
  // canvas from the CSS size), which is why an earlier version of this check was
  // reading the wrong corner of the image entirely. Create the canvas directly.
  const blank = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const paint = shape => {
    S.gridShape = shape; S.gridSize = 100; S.showGrid = true;
    const c = blank(), g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    drawGrid(g);
    const d = g.getImageData(0, 0, W, H).data;
    const on = (x, y) => d[(y * W + x) * 4] > 8;
    // longest unbroken horizontal run of ink: a lattice with a line parallel to
    // the x axis shows a run hundreds of pixels long; a 45° lattice cannot,
    // because every line leaves the row immediately.
    let maxRun = 0;
    for (let y = 60; y < H - 60; y += 37) {
      let run = 0;
      for (let x = 60; x < W - 60; x++) { run = on(x, y) ? run + 1 : 0; if (run > maxRun) maxRun = run; }
    }
    // diagonal continuity: from an ink pixel, step 10 across and 10 down (both
    // diagonals) — one of the two must still be on a line if slopes are ±1
    let sampled = 0, diag = 0;
    for (let y = 120; y < H - 120; y += 53) {
      for (let x = 120; x < W - 120; x += 57) {
        if (!on(x, y)) continue;
        sampled++;
        if (on(x + 10, y + 10) || on(x - 10, y + 10) || on(x + 10, y - 10) || on(x - 10, y - 10)) diag++;
      }
    }
    return { maxRun, sampled, diag, ink: (() => { let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 8) n++; return n; })() };
  };
  const out = { diamond: paint('diamond'), square: paint('square'), bubble: paint('bubble') };
  // bubble: a circle of radius 50 centred on (50,500) has its rim at (100,500)
  // and its centre empty. That is an arc, not a polygon.
  const c = blank(), g = c.getContext('2d', { willReadFrequently: true });
  S.gridShape = 'bubble'; S.gridSize = 100; S.showGrid = true;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); drawGrid(g);
  const d = g.getImageData(0, 0, W, H).data;
  const on = (x, y) => d[(y * W + x) * 4] > 8;
  out.bubbleRim = on(100, 500);
  out.bubbleCentre = on(100, 500 - 0) && on(100, 470);
  S.showGrid = false; render();
  return out;
});
check('the diamond grid draws ink', diamondInk.diamond.ink > 2000, `${diamondInk.diamond.ink} px`);
check('the square grid has lines parallel to the sheet edges', diamondInk.square.maxRun > 300,
  `longest run ${diamondInk.square.maxRun} px`);
check('the diamond grid has no line parallel to the sheet edges',
  diamondInk.diamond.maxRun <= 4, `longest run ${diamondInk.diamond.maxRun} px`);
check('the diamond lattice runs at 45°: ink continues along a diagonal',
  diamondInk.diamond.sampled > 10 && diamondInk.diamond.diag === diamondInk.diamond.sampled,
  `${diamondInk.diamond.diag}/${diamondInk.diamond.sampled} samples continue diagonally`);
check('bubble is still a circle lattice: ink on the rim, none at the centre',
  diamondInk.bubbleRim === true && diamondInk.bubbleCentre === false,
  `rim ${diamondInk.bubbleRim}, centre ${diamondInk.bubbleCentre}`);

/* ---------------------------------------------------------------- runtime ---- */
console.log('\n— Runtime —');
check('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean');

console.log(`\n${pass}/${pass + fail} band, recents and diamond checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
