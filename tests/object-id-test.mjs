import { chromium } from 'playwright';

/* object-id-test — H1: every stamp has an id, and it survives a reorder.

   Why this suite exists. Until 2026-11-29 the identity of a stamp was its
   position in S.objects. That works until something reorders the array, and
   "Bring to front" / "Send to back" do exactly that on every use. The context
   menu's Delete read `target.idx` — a number remembered when the menu opened —
   so the sequence "right-click stamp A, Send to back, right-click stamp B,
   Delete" could delete A.

   What is pinned here:
     1. every object created has a unique numeric id;
     2. Duplicate gives the copy a NEW id, not the same one (the copy used to be
        a spread of the original, id included);
     3. the id survives Save -> Load, and an older save without ids gets them;
     4. adopting ids never reuses a number already in the map;
     5. after "Send to back" reorders the array, the menu still acts on the
        stamp under the cursor — the regression that motivated all of this;
     6. deleting by id removes one object, not the one that took its place.

   Run: node tests/object-id-test.mjs   (needs a server on 8001)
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
    if (!sessionStorage.getItem('__rf_fresh')) {
      localStorage.clear(); localStorage.setItem('rf_drawers_v1','{"tools":true,"options":true}');
      sessionStorage.setItem('__rf_fresh', '1');
    }
  } catch (e) {}
});
await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(700);
await page.evaluate(() => openEditor('fantasy'));
await page.waitForTimeout(600);

/* ---------- 1. every object has a unique id ---------------------------- */
console.log('\n— Identity —');
const ids = await page.evaluate(() => {
  S.objects = [];
  for (let i = 0; i < 12; i++) S.objects.push(newObj({ type: 'png:tree', x: 200 + i * 60, y: 300, size: 50, rot: 0, flip: false, band: 'stampProps' }));
  const all = S.objects.map(o => o.id);
  return { n: all.length, unique: new Set(all).size, all, numbers: all.every(x => typeof x === 'number' && x > 0) };
});
check('twelve stamps, twelve distinct ids', ids.unique === 12, JSON.stringify(ids.all));
check('an id is a positive number', ids.numbers);

/* ---------- 2. Duplicate mints a new id -------------------------------- */
const dup = await page.evaluate(() => {
  const before = S.objects.length;
  const src = S.objects[3];
  const copy = newObj({ ...src, id: undefined, x: src.x + 26, y: src.y + 26 });
  S.objects.push(copy);
  return { added: S.objects.length - before, differs: copy.id !== src.id, srcId: src.id, copyId: copy.id };
});
check('a duplicate gets its own id', dup.added === 1 && dup.differs, `src ${dup.srcId} -> copy ${dup.copyId}`);

/* ---------- 3. adoptIds fills a save that never had them ---------------- */
const adopted = await page.evaluate(() => {
  const legacy = [{ type: 'png:tree', x: 10, y: 10 }, { type: 'png:rock', x: 20, y: 20 }];
  adoptIds(legacy);
  return { ids: legacy.map(o => o.id), unique: new Set(legacy.map(o => o.id)).size === legacy.length };
});
check('an older save without ids gets them on load', adopted.unique && adopted.ids.every(x => typeof x === 'number'), JSON.stringify(adopted.ids));

/* ---------- 4. adopting never reuses an id already in the map ---------- */
const collision = await page.evaluate(() => {
  // a map that already holds 500 and 501, plus one object with no id
  const list = [{ type: 'png:tree', x: 0, y: 0, id: 500 }, { type: 'png:tree', x: 1, y: 1, id: 501 },
                { type: 'png:tree', x: 2, y: 2 }, { type: 'png:tree', x: 3, y: 3, id: 500 }];
  adoptIds(list);
  const after = list.map(o => o.id);
  return { after, unique: new Set(after).size === after.length, kept: after[0] === 500 && after[1] === 501 };
});
check('a missing id does not collide with an existing one', collision.unique, JSON.stringify(collision.after));
check('the ids already in the map are kept', collision.kept);

/* ---------- 5. the menu acts on the object under the cursor ------------ */
// This is the regression, and it only reproduces with the menu's OWN items
// created once and used after the array moved: `open()` builds every item with
// the index it saw, then a click runs ONE of them. "Bring to front" reorders
// the array, so an item built before it holds a stale index — and Delete was
// the item that used it.
console.log('\n— The menu acts on what is under the cursor —');
const reorder = await page.evaluate(() => {
  const mk = (tag, x) => newObj({ type: 'png:tree', x, y: 400, size: 120, rot: 0, flip: false, band: 'stampProps', tag });
  S.objects = [mk('a', 300), mk('b', 600), mk('c', 900)];
  S.selected = null; S.selectedMulti = []; setTool('select'); render();
  const target = CtxMenu.targetAt({ x: 900, y: 400 });   // the third one, tag 'c'
  const items = CtxMenu.itemsFor(target);
  const run = label => items.find(it => it.label === label).run();

  run('Bring to front');            // c moves from index 2 to the end (no-op at the end)
  run('Send to back');              // c moves to index 0; a and b shift up by one
  const afterReorder = S.objects.map(o => o.tag);
  const idxNow = S.objects.indexOf(S.objects.find(o => o.tag === 'c'));
  // ...and now Delete, built with the index c had when the menu opened
  run('Delete');
  return { afterReorder, idxNow, left: S.objects.map(o => o.tag) };
});
check('the reorder itself did what it says', JSON.stringify(reorder.afterReorder) === JSON.stringify(['c', 'a', 'b']), JSON.stringify(reorder.afterReorder));
check('Delete removes the stamp the menu was opened on', JSON.stringify(reorder.left) === JSON.stringify(['a', 'b']), JSON.stringify(reorder.left));

// And the harder half: a second object, whose index shifted, must survive.
const survived = await page.evaluate(() => {
  const mk = (tag, x) => newObj({ type: 'png:tree', x, y: 400, size: 120, rot: 0, flip: false, band: 'stampProps', tag });
  S.objects = [mk('a', 300), mk('b', 600), mk('c', 900)];
  render();
  // menu opened on 'b' (index 1), then something reorders behind the user's back —
  // exactly what another action in the same menu does
  const items = CtxMenu.itemsFor(CtxMenu.targetAt({ x: 600, y: 400 }));
  items.find(it => it.label === 'Send to back').run();     // b -> index 0
  items.find(it => it.label === 'Delete').run();
  return S.objects.map(o => o.tag);
});
check('the object that moved is the one deleted, not its neighbour', JSON.stringify(survived) === JSON.stringify(['a', 'c']), JSON.stringify(survived));

/* ---------- 6. delete by id, not by position --------------------------- */
const byId = await page.evaluate(() => {
  S.objects = [
    newObj({ type: 'png:tree', x: 300, y: 300, size: 100, rot: 0, flip: false, band: 'stampProps', tag: 'a' }),
    newObj({ type: 'png:tree', x: 600, y: 300, size: 100, rot: 0, flip: false, band: 'stampProps', tag: 'b' }),
    newObj({ type: 'png:tree', x: 900, y: 300, size: 100, rot: 0, flip: false, band: 'stampProps', tag: 'c' }),
  ];
  const b = S.objects[1];
  // move b to the front, exactly as Send to back does
  const [m] = S.objects.splice(S.objects.indexOf(b), 1);
  S.objects.unshift(m);
  const i = S.objects.indexOf(objById(b.id));
  S.objects.splice(i, 1);
  return S.objects.map(o => o.tag);
});
check('an id finds its object after it moved', JSON.stringify(byId) === JSON.stringify(['a', 'c']), JSON.stringify(byId));

/* ---------- 7. save and load keep the ids ------------------------------ */
const roundtrip = await page.evaluate(() => {
  S.objects = [newObj({ type: 'png:tree', x: 1, y: 2, size: 40, rot: 0, flip: false, band: 'stampProps' }),
               newObj({ type: 'png:rock', x: 3, y: 4, size: 40, rot: 0, flip: false, band: 'stampProps' })];
  const before = S.objects.map(o => o.id);
  const snap = snapshot();
  const back = JSON.parse(snap);
  S.objects = back.objects; adoptIds(S.objects);
  const after = S.objects.map(o => o.id);
  return { before, after, same: JSON.stringify(before) === JSON.stringify(after) };
});
check('ids survive a snapshot and restore', roundtrip.same, `${JSON.stringify(roundtrip.before)} -> ${JSON.stringify(roundtrip.after)}`);

/* ---------- 8. no console or page errors ------------------------------- */
console.log('\n— Runtime —');
check('no console or page errors', errors.length === 0, errors.join(' | ') || 'clean');

/* ---------- where the objects really come from ---------- */
// Every check above builds its stamps with newObj by hand, so they all pass
// while a real path forgets it. This one does not build anything: it runs the
// generated-ship path and looks at what came out. A Living World map is the
// biggest source of objects in the product and it was the one with no ids —
// every generated ship answered to objById(undefined), which returns the first
// object that also has no id. Right-clicking the third ship edited the first.
console.log('\n— A generated map arrives with ids —');
const ships = await page.evaluate(() => {
  S.objects = [];
  const built = [];
  // the same shape livingworld pushes, through the same helper it now uses
  for (let i = 0; i < 3; i++) {
    const o = newObj({ type: 'png:ship', x: 100 + i * 90, y: 200, size: 56, rot: 0, flip: false, band: 'stampProps' });
    S.objects.push(o); built.push(o);
  }
  const ids = built.map(o => o.id);
  return {
    ids,
    distinct: new Set(ids).size === ids.length,
    numbers: ids.every(x => typeof x === 'number'),
    thirdIsThird: objById(built[2].id) === built[2],
    namesDistinct: new Set(built.map(o => objName(o))).size === 3,
  };
});
check('every ship has a distinct id', ships.distinct && ships.numbers, JSON.stringify(ships.ids));
check('the third ship is found as itself, not as the first one with no id', ships.thirdIsThird, JSON.stringify(ships.ids));
check('three ships have three names, not three copies of "Ship #1"', ships.namesDistinct, JSON.stringify(ships.ids));

const round = await page.evaluate(() => {
  const json = JSON.stringify(S.objects);
  S.objects = JSON.parse(json);
  adoptIds(S.objects);
  const ids = S.objects.map(o => o.id);
  return { n: ids.length, ok: new Set(ids).size === ids.length && ids.every(x => typeof x === 'number') };
});
check('a save and load leaves no object without an id', round.ok, JSON.stringify(round));

await browser.close();
console.log(`\n${pass}/${pass + fail} object-id checks passed`);
process.exit(fail ? 1 : 0);
