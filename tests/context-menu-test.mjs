/* context-menu-test — the object's verbs, next to the object.

   Taken from Inkarnate's editor, where a right-click on a placed stamp opens
   Select / Flip / Rename / Duplicate / Copy / Lock / Move / Flatten / Delete. The
   useful idea is not the item list, it is that the verbs go where the object is,
   so the tool panel does not have to hold every action for every kind of thing.

   Three rules this suite pins, each of which a context menu gets wrong by default:

   1. IT ONLY OFFERS WHAT CAN BE DONE. A label has no Flip and a river has no
      Rename, so the menu is built from the target rather than being one fixed
      list. A menu full of greyed-out items is a menu nobody reads.
   2. IT RUNS THE SAME OPERATIONS AS THE REST OF THE APP. Nothing here is a second
      implementation; Duplicate copies the object, Delete removes it and says how
      to undo, and both push history like their keyboard equivalents.
   3. IT CAN BE DISMISSED. Escape and a click outside both close it. A menu with
      no way out, on a canvas with no other escape, is a trap.
*/
import { chromium } from 'playwright';

const URL = 'http://127.0.0.1:8001/index.html';
let pass = 0, fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  ok ? pass++ : fail++;
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(URL, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1800);
await page.evaluate(() => { openEditor('fantasy'); setTool('stamp'); });
await page.waitForTimeout(900);

const r = await page.evaluate(async () => {
  const tick = (ms = 20) => new Promise(r => setTimeout(r, ms));
  const box = canvas.getBoundingClientRect();
  const down = (fx, fy) => {
    const o = { clientX: box.left + box.width * fx, clientY: box.top + box.height * fy,
                pointerId: 1, bubbles: true, pointerType: 'mouse' };
    canvas.dispatchEvent(new PointerEvent('pointerdown', o));
    canvas.dispatchEvent(new PointerEvent('pointerup', o));
  };
  const right = (fx, fy) => canvas.dispatchEvent(new MouseEvent('contextmenu', {
    clientX: box.left + box.width * fx, clientY: box.top + box.height * fy,
    bubbles: true, cancelable: true,
  }));
  const items = () => [...document.querySelectorAll('.ctx-menu .ctx-item')]
    .map(b => b.querySelector('span').textContent);
  const pick = (label) => [...document.querySelectorAll('.ctx-menu .ctx-item')]
    .find(b => b.querySelector('span').textContent === label).click();

  const out = {};
  S.objects.length = 0; S.texts.length = 0; S.paths.length = 0;
  S.stamp = 'png:mountain'; S.stampSize = 80; S.stampJitter = 0;

  // --- a stamp
  down(0.40, 0.40);
  out.placed = S.objects.length;
  right(0.40, 0.40);
  out.stampItems = items();
  pick('Duplicate'); await tick();
  out.afterDuplicate = S.objects.length;
  out.closedAfterAction = !document.querySelector('.ctx-menu');
  out.duplicateIsOffset = Math.round(S.objects[1].x - S.objects[0].x);
  out.duplicateSameType = S.objects[1].type === S.objects[0].type;

  // --- flip actually flips.
  // Right-click hits the TOPMOST stamp, which after Duplicate is the copy at
  // index 1 — so read the flag off the object the menu actually selected, not off
  // index 0. The first version of this check read objects[0], which the menu had
  // never touched, and reported a working Flip as broken.
  right(0.40, 0.40);
  const flipIdx = S.selected;
  out.flipTarget = flipIdx;
  out.flipBefore = S.objects[flipIdx].flip;
  pick('Flip horizontally'); await tick();
  out.flipAfter = S.objects[flipIdx].flip;

  // --- a label offers different verbs
  S.texts.push({ text:'A place', x:box.width * 0.02 + W * 0.30, y:H * 0.72, size:30, font:'Georgia', color:'#000' });
  render();
  const t = S.texts[S.texts.length - 1];
  const tfx = (t.x / W), tfy = (t.y / H);
  right(tfx, tfy);
  out.labelItems = items();
  CtxMenu.close();

  // --- empty ground still says something
  right(0.05, 0.94);
  out.emptyItems = items();
  CtxMenu.close();

  // --- Escape closes
  right(0.40, 0.40);
  out.openedForEsc = !!document.querySelector('.ctx-menu');
  document.dispatchEvent(new KeyboardEvent('keydown', { key:'Escape', bubbles:true }));
  await tick();
  out.escClosed = !document.querySelector('.ctx-menu');

  // --- a click outside closes
  right(0.40, 0.40);
  out.reopened = !!document.querySelector('.ctx-menu');
  document.body.dispatchEvent(new PointerEvent('pointerdown', { clientX:4, clientY:4, pointerId:7, bubbles:true }));
  await tick();
  out.outsideClosed = !document.querySelector('.ctx-menu');

  // --- Delete from the menu removes and is undoable
  right(0.40, 0.40);
  const before = S.objects.length;
  pick('Delete'); await tick();
  out.deleted = before - S.objects.length;
  out.historyPushed = S.history.length > 0;
  return out;
});

console.log('\n— Right-click on a stamp opens the object\'s menu —');
check('the menu opens on a placed stamp', r.stampItems.includes('Select'),
  `${r.stampItems.length} items: ${r.stampItems.join(', ')}`);
check('…and it offers the verbs a stamp has',
  ['Flip horizontally', 'Duplicate', 'Bring to front', 'Send to back', 'Delete']
    .every(x => r.stampItems.includes(x)),
  r.stampItems.join(', '));

console.log('\n— The items do what they say —');
check('Duplicate adds one stamp', r.afterDuplicate === r.placed + 1,
  `${r.placed} -> ${r.afterDuplicate}`);
check('…of the same type, offset so it is visible',
  r.duplicateSameType && r.duplicateIsOffset > 0, `offset ${r.duplicateIsOffset} px`);
check('Flip horizontally toggles the flag on the stamp it selected',
  r.flipBefore === false && r.flipAfter === true,
  `object ${r.flipTarget}: ${r.flipBefore} -> ${r.flipAfter}`);
check('Delete removes it', r.deleted === 1, `${r.deleted} removed, history pushed: ${r.historyPushed}`);
check('the menu closes once an item is used', r.closedAfterAction, 'no menu left open');

console.log('\n— A different object gets different verbs —');
check('a label does not offer Flip', !r.labelItems.includes('Flip horizontally'),
  r.labelItems.join(', '));
check('…but does offer its own', r.labelItems.includes('Bigger') && r.labelItems.includes('Delete'),
  r.labelItems.join(', '));
check('empty ground still has a menu', r.emptyItems.length > 0, r.emptyItems.join(', '));

console.log('\n— It can be dismissed —');
check('Escape closes it', r.openedForEsc && r.escClosed, `opened ${r.openedForEsc}, closed ${r.escClosed}`);
check('…and so does a click outside', r.reopened && r.outsideClosed,
  `opened ${r.reopened}, closed ${r.outsideClosed}`);

check('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean');

/* ---------- the verbs mean what they say ---------- */
// "Rotate 15°" added Math.PI/12 to a field every other reader treats as degrees,
// so the menu moved the stamp by a quarter of a degree while promising 15. The
// first version of this check re-did the arithmetic in the test — it passed with
// the bug restored, because it was measuring its own copy of the line. This one
// clicks the verb and reads the object.
console.log('\n— The numbers on the verbs —');
const rot = await page.evaluate(async () => {
  S.objects = [newObj({ type: 'png:castle', x: 800, y: 500, size: 90, rot: 0, flip: false, band: 'stampProps' })];
  S.selected = 0; render();
  setTool('select');
  const before = S.objects[0].rot;
  // the menu as the app builds it, called the way the click handler calls it
  const items = CtxMenu.itemsFor({ kind: 'stamp', idx: 0, id: S.objects[0].id, locked: false });
  const verb = items.find(it => /^Rotate/.test(it.label || ''));
  if (!verb) return { missing: true };
  verb.run();
  return { label: verb.label, before, after: S.objects[0].rot };
});
check('the menu offers a rotate verb', !rot.missing, rot.missing ? 'não achei' : rot.label);
check('Rotate 15° really is 15 degrees', Math.abs(rot.after - rot.before - 15) < 0.001,
  `${rot.before} -> ${rot.after} degrees`);
const rotUnit = await page.evaluate(() => {
  S.objects = [newObj({ type: 'png:castle', x: 800, y: 500, size: 90, rot: 0, flip: false, band: 'stampProps' })];
  S.selected = 0;
  const el = document.getElementById('stampRot');
  el.value = '45'; el.dispatchEvent(new Event('input'));
  return { slider: S.objects[0].rot };
});
check('…and the rotation slider and the menu speak the same unit', rotUnit.slider === 45,
  `slider 45 -> object ${rotUnit.slider}`);

console.log(`\n${pass}/${pass + fail} context menu checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
