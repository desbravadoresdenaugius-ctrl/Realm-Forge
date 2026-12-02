/* stamp-place-test — the three placement behaviours taken from Inkarnate's
   Stamp Tool, each of which changes what a drawn range looks like.

   From the screenshots of their editor:
     - Place: Many  — drag to lay a run of stamps in one movement
     - Rotation jitter — every stamp lands at a slightly different angle
     - Auto Select  — the stamp you placed is selected, ready to be adjusted

   Before this, stamping placed one identical stamp per click at rot: 0 and
   selected it, so a dragged line of mountains could not be drawn at all and a
   clicked range was nine clones at one angle. Measured on a placed row of nine:
   1 rotation, and a drag laid exactly 1 stamp.

   The trap in the implementation, worth a check of its own: a stamp is placed at
   pointerdown and never sets S.drawing, and the pointermove handler returns early
   on `if(!S.drawing)`. The Place: Many branch had to be moved ABOVE that guard —
   the first version of it measured 8 moves and 1 stamp. */
import { chromium } from 'playwright';

const URL = 'http://127.0.0.1:8001/index.html';
let pass = 0, fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  ok ? pass++ : fail++;
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(URL, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1800);
await page.evaluate(() => { openEditor('fantasy'); setTool('stamp'); });
await page.waitForTimeout(900);

const r = await page.evaluate(() => {
  const box = canvas.getBoundingClientRect();
  const ev = (type, fx, fy) => new PointerEvent(type, {
    clientX: box.left + box.width * fx, clientY: box.top + box.height * fy,
    pointerId: 1, bubbles: true, pointerType: 'mouse',
  });
  const out = {};
  S.stampJitter = 0;

  S.placeMany = false; S.objects.length = 0;
  canvas.dispatchEvent(ev('pointerdown', 0.3, 0.3)); canvas.dispatchEvent(ev('pointerup', 0.3, 0.3));
  out.oneClick = S.objects.length;

  S.placeMany = true; S.objects.length = 0;
  canvas.dispatchEvent(ev('pointerdown', 0.20, 0.50));
  for (let i = 1; i <= 8; i++) canvas.dispatchEvent(ev('pointermove', 0.20 + i * 0.06, 0.50));
  canvas.dispatchEvent(ev('pointerup', 0.68, 0.50));
  out.dragMany = S.objects.length;

  S.placeMany = false; S.objects.length = 0;
  canvas.dispatchEvent(ev('pointerdown', 0.25, 0.62));
  for (let i = 1; i <= 5; i++) canvas.dispatchEvent(ev('pointermove', 0.25 + i * 0.06, 0.62));
  canvas.dispatchEvent(ev('pointerup', 0.55, 0.62));
  out.dragNormal = S.objects.length;

  S.stampJitter = 7; S.objects.length = 0;
  for (let i = 0; i < 14; i++) {
    canvas.dispatchEvent(ev('pointerdown', 0.15 + i * 0.05, 0.22));
    canvas.dispatchEvent(ev('pointerup', 0.15 + i * 0.05, 0.22));
  }
  out.distinctRot = new Set(S.objects.map(o => o.rot.toFixed(5))).size;
  out.placedWithTilt = S.objects.length;
  out.maxTiltDeg = Math.max(...S.objects.map(o => Math.abs(o.rot))) * 180 / Math.PI;

  S.stampJitter = 0; S.objects.length = 0;
  for (let i = 0; i < 4; i++) {
    canvas.dispatchEvent(ev('pointerdown', 0.15 + i * 0.05, 0.75));
    canvas.dispatchEvent(ev('pointerup', 0.15 + i * 0.05, 0.75));
  }
  out.tiltOffAllZero = S.objects.every(o => o.rot === 0);

  // a drag with Many is one undo step, not one per stamp
  pushHistory(); S.placeMany = true; S.objects.length = 0;
  const before = S.history.length;
  canvas.dispatchEvent(ev('pointerdown', 0.20, 0.40));
  for (let i = 1; i <= 6; i++) canvas.dispatchEvent(ev('pointermove', 0.20 + i * 0.06, 0.40));
  canvas.dispatchEvent(ev('pointerup', 0.56, 0.40));
  out.undoSteps = S.history.length - before;
  out.stampsInStroke = S.objects.length;
  return out;
});

console.log('\n— One press places one stamp —');
check('a click places exactly one stamp', r.oneClick === 1, `${r.oneClick}`);

console.log('\n— Place: many lays a run in one movement —');
check('a drag lays several stamps', r.dragMany >= 6, `${r.dragMany} stamps in one drag`);
check('…and only when Place: many is on', r.dragNormal === 1, `${r.dragNormal} with it off`);
check('…and the whole run is one undo step', r.undoSteps === 1,
  `${r.undoSteps} history entries for ${r.stampsInStroke} stamps`);

console.log('\n— Every stamp lands at its own angle —');
check('tilt gives each stamp a different rotation', r.distinctRot === r.placedWithTilt,
  `${r.distinctRot} distinct of ${r.placedWithTilt}`);
check('…and the tilt stays subtle', r.maxTiltDeg > 0.5 && r.maxTiltDeg <= 7.5,
  `worst ${r.maxTiltDeg.toFixed(1)}° (Inkarnate's scatter look, not a pinwheel)`);
check('…and it can be turned off', r.tiltOffAllZero, 'all four at rot 0');

check('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean');

console.log(`\n${pass}/${pass + fail} stamp placement checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
