import { chromium } from 'playwright';

/* object-panel-test — INK1: the list of everything on the map.

   The canvas answers "where". A generated world has ninety stamps and no way to
   ask "which" — which bridge, which ships are on the overlay band, what did I
   call this one. This panel is that answer, and it only works if the list and
   the canvas agree in both directions.

   What is pinned here:
     1. every stamp is in the list, and the count agrees with S.objects;
     2. the name shown is the same name the menu and the property panel use;
     3. clicking a row selects that stamp AND centres the view on it — the row is
        how you find something off screen;
     4. the search finds by name, by type, and in the default type-derived name;
     5. the band filter narrows to one band and the counts in the filter are right;
     6. the lock button in the row locks the stamp, and a locked row says so;
     7. the list is a listbox with one Tab stop and arrows inside it (a11y);
     8. the list follows the set: placing a stamp updates it without a manual
        call, and generating a world replaces it;
     9. an empty result says why it is empty instead of showing a blank box.

   Run: node tests/object-panel-test.mjs   (needs a server on 8001)
*/
const BASE = 'http://127.0.0.1:8001/index.html';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });

let pass = 0, fail = 0;
const check = (name, ok, extra = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};

await page.addInitScript(() => {
  try {
    if (!sessionStorage.getItem('__rf_fresh')) { localStorage.clear(); localStorage.setItem('rf_drawers_v1','{"tools":true,"options":true}'); sessionStorage.setItem('__rf_fresh', '1'); }
  } catch (e) {}
});
await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(700);
await page.evaluate(() => openEditor('fantasy'));
await page.waitForTimeout(600);

/* A known set, so the numbers in the assertions are readable — and the labels and
   paths are cleared with it. The inventory now lists all three kinds of thing on
   the map (stamps, labels, roads), which is the point of this suite; a set that
   set only S.objects left the editor's own labels in the list and every count
   below was off by them. */
await page.evaluate(() => {
  S.objects = [
    newObj({ type: 'png:ship', x: 400, y: 300, size: 70, rot: 0, flip: false, band: 'stampProps' }),
    newObj({ type: 'png:ship', x: 600, y: 300, size: 70, rot: 0, flip: false, band: 'stampProps', name: 'The Salt Reach' }),
    newObj({ type: 'png:tree', x: 900, y: 500, size: 60, rot: 0, flip: false, band: 'stampGround' }),
    newObj({ type: 'png:castle', x: 1200, y: 700, size: 90, rot: 0, flip: false, band: 'stampDetail' }),
  ];
  S.texts = []; S.paths = [];
  objListKey = null;
  paneSetTab('map'); buildObjectPanel(); render();
});
await page.waitForTimeout(400);
await page.click('.pane-tab[data-pane="map"]').catch(() => {});
await page.waitForTimeout(300);

/* ---------- 1. everything is in the list ------------------------------- */
console.log('\n— The list is the map —');
const listed = await page.evaluate(() => ({
  rows: [...document.querySelectorAll('#objectList .obj-row')].length,
  objects: S.objects.length,
  count: document.getElementById('objCount').textContent,
}));
check('every stamp has a row', listed.rows === listed.objects && listed.rows === 4, `${listed.rows} rows / ${listed.objects} objects`);
check('the header counts them', /4 of 4/.test(listed.count), listed.count);

const shownNames = await page.evaluate(() =>
  [...document.querySelectorAll('#objectList .obj-row')].map(r => r.querySelector('.obj-name').textContent));
const engineNames = await page.evaluate(() => S.objects.map(o => objName(o)));
check('the row shows the same name the menu shows', JSON.stringify(shownNames) === JSON.stringify(engineNames), shownNames.join(' | '));
check('a typed name is shown as typed', shownNames.includes('The Salt Reach'));

/* ---------- 2. click selects and centres ------------------------------- */
console.log('\n— Clicking a row finds the stamp —');
const picked = await page.evaluate(async () => {
  const rows = [...document.querySelectorAll('#objectList .obj-row')];
  const target = rows[3];                      // the castle, far from centre
  const id = +target.dataset.id;
  target.click();
  await new Promise(r => setTimeout(r, 60));
  const o = S.objects.find(x => x.id === id);
  return {
    id, selectedIsIt: S.selected === S.objects.indexOf(o),
    tool: S.tool, selectedClass: target.classList.contains('sel'),
    centredX: Math.round(S.view.panX + o.x), centredY: Math.round(S.view.panY + o.y),
    W, H,
  };
});
check('clicking a row selects that stamp', picked.selectedIsIt, `id ${picked.id}`);
check('…and switches to the Select tool', picked.tool === 'select', picked.tool);
check('…and centres the view on it', Math.abs(picked.centredX - picked.W / 2) < 2 && Math.abs(picked.centredY - picked.H / 2) < 2,
  `${picked.centredX},${picked.centredY} vs ${picked.W / 2},${picked.H / 2}`);
check('…and the row is marked selected', picked.selectedClass);

/* ---------- 3. search -------------------------------------------------- */
console.log('\n— Finding one among many —');
const search = await page.evaluate(async () => {
  const box = document.getElementById('objSearch');
  const count = () => [...document.querySelectorAll('#objectList .obj-row')].length;
  const out = {};
  box.value = 'salt'; box.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 50));
  out.byName = count();
  box.value = 'tree'; box.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 50));
  out.byType = count();
  box.value = 'ship'; box.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 50));
  out.byDefaultName = count();
  box.value = 'zzz'; box.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 50));
  out.empty = count();
  out.emptyMsg = document.getElementById('objEmpty').hidden ? '' : document.getElementById('objEmpty').textContent;
  box.value = ''; box.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 50));
  out.restored = count();
  return out;
});
check('search by typed name', search.byName === 1, `${search.byName} row`);
check('search by type', search.byType === 1, `${search.byType} row`);
check('search finds the type-derived names too', search.byDefaultName === 2, `${search.byDefaultName} rows`);
check('a search with no match says so', search.empty === 0 && /Nothing matches/.test(search.emptyMsg), search.emptyMsg);
check('clearing the search brings them all back', search.restored === 4, `${search.restored} rows`);

/* ---------- 4. band filter -------------------------------------------- */
console.log('\n— One band at a time —');
const filt = await page.evaluate(async () => {
  const sel = document.getElementById('objBandFilter');
  const options = [...sel.options].map(o => o.textContent);
  sel.value = 'stampProps'; sel.dispatchEvent(new Event('change', { bubbles: true }));
  await new Promise(r => setTimeout(r, 50));
  const props = [...document.querySelectorAll('#objectList .obj-row')].length;
  const bandsShown = [...document.querySelectorAll('#objectList .obj-band')].map(e => e.textContent);
  sel.value = 'all'; sel.dispatchEvent(new Event('change', { bubbles: true }));
  await new Promise(r => setTimeout(r, 50));
  return { options, props, bandsShown, all: [...document.querySelectorAll('#objectList .obj-row')].length };
});
check('the filter carries the count per band', filt.options.some(o => /Props \(2\)/.test(o)) && filt.options.some(o => /Ground \(1\)/.test(o)), filt.options.join(' | '));
check('filtering to Props shows the two ships', filt.props === 2 && filt.bandsShown.every(b => b === 'Props'), `${filt.props} rows: ${filt.bandsShown.join(',')}`);
check('…and every option says how many there are', filt.options[0].includes('All bands (4)'), filt.options[0]);

/* ---------- 5. the lock in the row ------------------------------------ */
console.log('\n— The lock is in the row —');
const locking = await page.evaluate(async () => {
  const rows = [...document.querySelectorAll('#objectList .obj-row')];
  const row = rows[1];                          // 'The Salt Reach'
  const id = +row.dataset.id;
  row.querySelector('.icobtn').click();
  await new Promise(r => setTimeout(r, 60));
  const o = S.objects.find(x => x.id === id);
  const fresh = [...document.querySelectorAll('#objectList .obj-row')].find(r => +r.dataset.id === id);
  return { locked: o.locked, label: fresh.querySelector('.icobtn').getAttribute('aria-label'),
           nameClass: fresh.querySelector('.obj-name').className,
           title: fresh.querySelector('.icobtn').title };
});
check('the lock button locks the stamp', locking.locked === true);
check('a locked row says so in words a screen reader gets', /Unlock The Salt Reach/.test(locking.label), locking.label);
check('…and looks locked', /is-locked/.test(locking.nameClass), locking.nameClass);

/* ---------- 6. a11y: one Tab stop, arrows inside ---------------------- */
console.log('\n— Reachable by keyboard —');
const keys = await page.evaluate(async () => {
  // a fresh set of several rows: the section above left one stamp locked, and a
  // one-row list cannot show that arrows move between rows
  S.objects = [
    newObj({ type: 'png:ship', x: 300, y: 300, size: 60, rot: 0, flip: false, band: 'stampProps' }),
    newObj({ type: 'png:ship', x: 500, y: 300, size: 60, rot: 0, flip: false, band: 'stampProps' }),
    newObj({ type: 'png:tree', x: 700, y: 300, size: 60, rot: 0, flip: false, band: 'stampGround' }),
  ];
  objListKey = null; syncObjectList();
  await new Promise(r => setTimeout(r, 80));
  const el = document.getElementById('objectList');
  const rows = [...el.querySelectorAll('.obj-row')];
  const tabStops = [...el.querySelectorAll('.obj-row')].filter(r => r.tabIndex === 0).length;
  const first = el.querySelector('.obj-row');
  first.focus();
  const before = document.activeElement;
  before.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  await new Promise(r => setTimeout(r, 30));
  const afterDown = document.activeElement;
  afterDown.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
  await new Promise(r => setTimeout(r, 30));
  const afterEnd = document.activeElement;
  return {
    tabStops, role: el.getAttribute('role'), rowRole: first.getAttribute('role'),
    movedDown: afterDown !== before && afterDown.classList.contains('obj-row'),
    jumpedEnd: afterEnd === [...el.querySelectorAll('.obj-row')].pop(),
    // a failing keyboard check on a headless box is usually "focus never landed",
    // which is a different bug from "the handler does nothing" — say which
    focusedFirst: before === first,
    downMoved: rows.indexOf(afterDown), endMoved: rows.indexOf(afterEnd),
    rows: rows.length,
  };
});
check('the whole list is one Tab stop', keys.tabStops === 1, `${keys.tabStops} rows with tabindex 0`);
check('it is a listbox of options', keys.role === 'listbox' && keys.rowRole === 'option', `${keys.role}/${keys.rowRole}`);
check('arrow keys walk the rows', keys.movedDown, `focus on first: ${keys.focusedFirst}, then index ${keys.downMoved} of ${keys.rows}`);
check('End jumps to the last row', keys.jumpedEnd, `index ${keys.endMoved}`);

/* ---------- 6b. the list follows the canvas -------------------------- */
// The other direction: click a stamp on the map and its row must be marked AND
// scrolled into view. A highlight below the fold is the same as no highlight.
console.log('\n— And the canvas drives the list —');
const driven = await page.evaluate(async () => {
  S.objects = Array.from({ length: 40 }, (_, i) =>
    newObj({ type: 'png:ship', x: 200 + i * 25, y: 300, size: 40, rot: 0, flip: false, band: 'stampProps' }));
  objListKey = null; syncObjectList();
  await new Promise(r => setTimeout(r, 80));
  const el = document.getElementById('objectList');
  const scrollBefore = el.scrollTop;
  S.selected = 30; syncSelectionUI(); paintObjSelection();
  await new Promise(r => setTimeout(r, 80));
  const row = el.querySelector('.obj-row.sel');
  const idx = row ? [...el.querySelectorAll('.obj-row')].indexOf(row) : -1;
  /* Compare client rects, not offsetTop: the row's offsetParent here is not the
     scrolling element (the list is a flex column inside a padded pane), so
     offsetTop measures from somewhere else and a correctly scrolled row reads as
     "off screen". The rects are what the eye gets. */
  const rb = row ? row.getBoundingClientRect() : null;
  const eb = el.getBoundingClientRect();
  const visible = !!rb && rb.top >= eb.top - 2 && rb.bottom <= eb.bottom + 2;
  return { idx, visible, scrolled: el.scrollTop > scrollBefore, scrollTop: Math.round(el.scrollTop) };
});
check('selecting on the canvas marks the row', driven.idx === 30, `row ${driven.idx}`);
check('…and scrolls it into view', driven.visible && driven.scrolled, `scrollTop ${driven.scrollTop}`);

/* ---------- 7. the list follows the set ------------------------------- */
console.log('\n— It follows the map —');
const follows = await page.evaluate(async () => {
  const n = () => [...document.querySelectorAll('#objectList .obj-row')].length;
  const before = n();
  // place one the way the app does, then let the ordinary repaint run
  S.objects.push(newObj({ type: 'png:rock', x: 100, y: 100, size: 40, rot: 0, flip: false, band: 'stampProps' }));
  updateStatus();
  await new Promise(r => setTimeout(r, 60));
  const afterPlace = n();
  // generate a world: the whole set is replaced
  openEditor('fantasy');
  generateWorld(4242, { silent: true });
  paneSetTab('map');
  await new Promise(r => setTimeout(r, 120));
  const afterGenerate = n();
  return { before, afterPlace, afterGenerate,
    objects: S.objects.length, texts: S.texts.length, paths: S.paths.length };
});
check('placing a stamp adds its row without a manual refresh', follows.afterPlace === follows.before + 1, `${follows.before} -> ${follows.afterPlace}`);
/* The list holds stamps, labels and roads, so the row count is no longer the
   object count: a generated world has six labels on top of its stamps. The claim
   this check is making is "the list follows the map that was just generated", and
   that is what it now measures. */
const expectRows = follows.objects + follows.texts + follows.paths;
check('generating a world replaces the list with the new map',
  follows.afterGenerate === expectRows && follows.objects > 10,
  `${follows.afterGenerate} rows = ${follows.objects} stamps + ${follows.texts} labels + ${follows.paths} paths`);

/* ---------- 8. labels and roads are in the same inventory ------------- */
console.log('\n— Labels and roads are selectable from the inventory —');
const inventory = await page.evaluate(async () => {
  S.objects = [];
  S.texts = [{ text:'Harbor Reach', x:420, y:340, size:32, font:'Georgia', color:'#2b2118' }];
  S.paths = [
    { kind:'road', roadClass:'highway', points:[[260,420],[420,430],[580,450]] },
    { kind:'river', points:[[280,250],[330,300],[380,350]] },
  ];
  objListKey = null; syncObjectList();
  const count = () => [...document.querySelectorAll('#objectList .obj-row')].length;
  const rows = [...document.querySelectorAll('#objectList .obj-row')].map(r => ({id:r.dataset.id, name:r.querySelector('.obj-name')?.textContent, kind:r.dataset.kind}));
  const kinds = [...new Set(rows.map(r => r.kind))].sort().join(',');
  const filter = document.getElementById('objKindFilter');
  filter.value='text'; filter.dispatchEvent(new Event('change',{bubbles:true}));
  await new Promise(r=>setTimeout(r,40)); const textRows=count();
  filter.value='path'; filter.dispatchEvent(new Event('change',{bubbles:true}));
  await new Promise(r=>setTimeout(r,40)); const pathRows=count();
  filter.value='all'; filter.dispatchEvent(new Event('change',{bubbles:true}));
  await new Promise(r=>setTimeout(r,40));
  document.querySelector('.obj-row[data-id="text:0"]').click();
  const textSelected=S.selectedText===0;
  document.querySelector('.obj-row[data-id="path:0"]').click();
  const pathSelected=S.selectedPath===0;
  return {rows,kinds,textRows,pathRows,total:count(),textSelected,pathSelected};
});
check('the unified inventory contains one label and two roads/rivers', inventory.total===3 && inventory.kinds==='path,text', `${inventory.total} rows: ${inventory.rows.map(x=>x.id).join(', ')}`);
check('the kind filter isolates labels and paths', inventory.textRows===1 && inventory.pathRows===2, `${inventory.textRows} label / ${inventory.pathRows} paths`);
check('clicking a label row selects that label', inventory.textSelected);
check('clicking a road or river row selects that path', inventory.pathSelected);

/* ---------- 9. empty map says something ------------------------------- */
const emptyMap = await page.evaluate(async () => {
  S.objects = []; S.texts = []; S.paths = [];     // the row count IS all three kinds now
  objListKey = ''; syncObjectList();
  await new Promise(r => setTimeout(r, 60));
  return { rows: document.querySelectorAll('#objectList .obj-row').length,
           msg: document.getElementById('objEmpty').hidden ? '' : document.getElementById('objEmpty').textContent };
});
check('an empty map says how to put something on it', emptyMap.rows === 0 && /Nothing on the map yet/.test(emptyMap.msg), emptyMap.msg);

/* ---------- 9. no console or page errors ------------------------------ */
console.log('\n— Runtime —');
check('no console or page errors', errors.length === 0, errors.join(' | ') || 'clean');

await browser.close();
console.log(`\n${pass}/${pass + fail} object-panel checks passed`);
process.exit(fail ? 1 : 0);
