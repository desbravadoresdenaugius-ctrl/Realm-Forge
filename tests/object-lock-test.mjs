import { chromium } from 'playwright';

/* object-lock-test — INK6a/b/c: lock and name per object.

   Lock exists because the layer lock answers a different question. "Do not
   touch anything on the Props band" is not the same as "this one castle stays
   where I put it". A lock that only hides verbs is decoration: this suite checks
   that a locked stamp cannot be grabbed, dragged, scaled, renamed or deleted,
   that the menu offers exactly two verbs for it, and that it can be let go
   again — from the menu and from the keyboard, which is the only way out if the
   map is reordered under you.

   Run: node tests/object-lock-test.mjs   (needs a server on 8001)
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

/* ---------- 1. names ---------------------------------------------------- */
console.log('\n— A stamp can be called something —');
const names = await page.evaluate(() => {
  S.objects = [
    newObj({ type: 'png:ship', x: 300, y: 300, size: 60, rot: 0, flip: false, band: 'stampProps' }),
    newObj({ type: 'png:ship', x: 500, y: 300, size: 60, rot: 0, flip: false, band: 'stampProps' }),
    newObj({ type: 'png:tree', x: 700, y: 300, size: 60, rot: 0, flip: false, band: 'stampProps' }),
  ];
  return S.objects.map(o => objName(o));
});
check('a stamp without a name gets one from its type and place', names[0] === 'Ship #1' && names[1] === 'Ship #2', JSON.stringify(names));
check('the count is per type, not global', names[2] === 'Tree #1', JSON.stringify(names));

const renamed = await page.evaluate(() => {
  S.objects[0].name = 'The Salt Reach';
  S.objects[0].name = S.objects[0].name;                       // what the input does on blur
  const a = objName(S.objects[0]);
  S.objects[2].name = 'Aurea';                                  // a different type, same idea
  return { a, b: objName(S.objects[2]), c: objName(S.objects[1]) };
});
check('a typed name wins over the derived one', renamed.a === 'The Salt Reach', renamed.a);
check('the other stamps of that type keep theirs', renamed.c === 'Ship #2', renamed.c);

/* ---------- 2. the menu offers Lock, not two verbs' worth of nothing --- */
console.log('\n— Lock is a verb —');
const menuLocked = await page.evaluate(() => {
  S.selected = 0; S.selectedMulti = []; setTool('select'); render();
  const t = CtxMenu.targetAt({ x: 300, y: 300 });
  const labels = CtxMenu.itemsFor(t).filter(i => !i.sep).map(i => i.label);
  return { labels, hasLock: labels.includes('Lock') };
});
check('the menu offers Lock', menuLocked.hasLock, menuLocked.labels.join(' | '));

const afterLock = await page.evaluate(() => {
  const t = CtxMenu.targetAt({ x: 300, y: 300 });
  CtxMenu.itemsFor(t).find(i => i.label === 'Lock').run();
  const o = S.objects[0];
  const t2 = CtxMenu.targetAt({ x: 300, y: 300 });
  const labels = t2 ? CtxMenu.itemsFor(t2).filter(i => !i.sep).map(i => i.label) : [];
  return { locked: o.locked, selectedCleared: S.selected === null, labels, targetKind: t2 && t2.kind };
});
check('locking sets the flag and clears the selection', afterLock.locked === true && afterLock.selectedCleared, JSON.stringify({ locked: afterLock.locked, cleared: afterLock.selectedCleared }));
check('a locked stamp still answers the right-click — otherwise it could never be unlocked', afterLock.targetKind === 'stamp');
check('a locked stamp offers exactly Select and Unlock', JSON.stringify(afterLock.labels) === JSON.stringify(['Select', 'Unlock']), afterLock.labels.join(' | '));

/* ---------- 3. the lock actually blocks ------------------------------- */
console.log('\n— A locked stamp does not move —');
const blocked = await page.evaluate(() => {
  const before = { x: S.objects[0].x, y: S.objects[0].y, size: S.objects[0].size };
  // the Select tool must not grab it
  const t = CtxMenu.targetAt({ x: 300, y: 300 });
  const labels = CtxMenu.itemsFor(t).filter(i => !i.sep).map(i => i.label);
  const offersTransform = labels.some(l => /Flip|Rotate|Scale|Duplicate|Delete|Bring|Send/.test(l));
  return { before, offersTransform };
});
check('no transform verb is offered on a locked stamp', !blocked.offersTransform);

const grab = await page.evaluate(() => {
  // drive the real pointerdown path on the Select tool, aimed at the locked stamp
  const canvas = document.getElementById('mapCanvas');
  const r = canvas.getBoundingClientRect();
  const v = S.view;
  const scr = (mx, my) => ({
    x: r.left + mx * v.scale + v.panX + (r.width - W * v.scale) / 2,
    y: r.top + my * v.scale + v.panY + (r.height - H * v.scale) / 2,
  });
  const pt = scr(300, 300);
  setTool('select');
  S.selected = null; S.selectedMulti = [];
  canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: pt.x, clientY: pt.y, bubbles: true, pointerId: 1, isPrimary: true, button: 0 }));
  const grabbed = dragObj;
  canvas.dispatchEvent(new PointerEvent('pointerup', { clientX: pt.x, clientY: pt.y, bubbles: true, pointerId: 1, isPrimary: true, button: 0 }));
  return { grabbed: typeof grabbed === 'number' ? grabbed : null, selected: S.selected };
});
check('a locked stamp cannot be grabbed by the Select tool', grab.selected === null, `selected ${JSON.stringify(grab.selected)}`);

/* ---------- 4. Delete respects the lock ------------------------------- */
const del = await page.evaluate(() => {
  const n0 = S.objects.length;
  const o = S.objects[0];
  // force it "selected" the way a stale panel could, then press Delete
  S.selected = 0;
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
  return { n0, n1: S.objects.length, stillThere: S.objects.includes(o) };
});
check('Delete leaves a locked stamp alone', del.n1 === del.n0 && del.stillThere, `${del.n0} -> ${del.n1}`);

const delMulti = await page.evaluate(() => {
  S.selected = null; S.selectedMulti = [0, 1, 2];   // 0 is locked, 1 and 2 are not
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
  return { left: S.objects.length, tags: S.objects.map(o => objName(o)) };
});
check('a multi-delete skips the locked one and takes the rest', delMulti.left === 1, JSON.stringify(delMulti.tags));

/* ---------- 5. keyboard is the way out -------------------------------- */
console.log('\n— And the way out —');
const kb = await page.evaluate(() => {
  S.objects = [newObj({ type: 'png:castle', x: 300, y: 300, size: 70, rot: 0, flip: false, band: 'stampProps', locked: true }),
               newObj({ type: 'png:tree', x: 600, y: 300, size: 50, rot: 0, flip: false, band: 'stampProps' })];
  // a locked object cannot be selected by clicking; the map still has to offer a
  // route, which is: select something else, or use the menu. Here: the menu.
  const t = CtxMenu.targetAt({ x: 300, y: 300 });
  const unlock = CtxMenu.itemsFor(t).find(i => i.label === 'Unlock');
  unlock.run();
  const afterMenu = S.objects[0].locked;
  // and the keyboard, for the case where the array moved and no menu is open
  S.selected = 0;
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', bubbles: true }));
  return { afterMenu, afterKey: S.objects[0].locked };
});
check('Unlock in the menu lets the stamp go', kb.afterMenu === false);
check('L on the keyboard locks it again', kb.afterKey === true, JSON.stringify(kb));

const unlockKey = await page.evaluate(() => {
  S.selected = 0;
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', bubbles: true }));
  return S.objects[0].locked;
});
check('L unlocks a locked stamp', unlockKey === false);

/* ---------- 6. locks survive a save ----------------------------------- */
const saved = await page.evaluate(() => {
  S.objects[0].locked = true;
  S.objects[0].name = 'Pinned Keep';
  const snap = JSON.parse(snapshot());
  const back = snap.objects[0];
  return { locked: back.locked, name: back.name };
});
check('a lock and a name survive the save file', saved.locked === true && saved.name === 'Pinned Keep', JSON.stringify(saved));

/* ---------- 7. no console or page errors ------------------------------ */
console.log('\n— Runtime —');
check('no console or page errors', errors.length === 0, errors.join(' | ') || 'clean');

await browser.close();
console.log(`\n${pass}/${pass + fail} object-lock checks passed`);
process.exit(fail ? 1 : 0);
