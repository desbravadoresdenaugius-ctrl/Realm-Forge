/* frame-test — E4b: the frame is optional and has several models, the rose can
   be moved/resized/turned, and a label can be rewritten.

   Why each check exists, in the user's terms:
     · "a moldura deve ser opcional" — so there must be a model with NO band at
       all, measured as zero paper: the sea runs to the edge.
     · "com mais modelos" — the models must actually differ, not be four names
       for one drawing. Measured as the band width, the paper tone and the rule's
       darkness, which is what the eye reads at a glance.
     · "a rosa é enorme e não posicionável" — its size must obey the slider, its
       angle must obey the dial, and after moving it must still be inside the
       frame (the clamp), which is what broke the first time it was dragged.
     · "reescrever o texto" — the label editor must be reachable both from the
       panel and by double-clicking the label on the map, and both must write
       through to the state.
*/
import { chromium } from 'playwright';
// Served over HTTP, not file://: a file:// page taints the canvas and every
// getImageData in this test throws a SecurityError.
const URL = 'http://127.0.0.1:8001/index.html';

let pass = 0, fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  ok ? pass++ : fail++;
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1050 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(URL, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1200);

const result = await page.evaluate(async () => {
  openEditor('fantasy');
  await new Promise(r => setTimeout(r, 600));
  generateWorld(8811, { silent: true });
  document.getElementById('mapName').value = 'The Shattered Coast';
  const out = { frames: {}, compass: {}, text: {}, dbl: {}, drag: {} };

  /* --- the four models, measured on the rendered sheet ------------------- */
  for (const id of ['gold', 'ink', 'plate', 'none']) {
    setFrame(id);
    await new Promise(r => setTimeout(r, 40));
    const cv = makeCanvas(700, 450), g = cv.getContext('2d');
    render(g, 700, 450);
    const d = g.getImageData(0, 0, 700, 450).data;
    const lum = (x, y) => { const i = (y * 700 + x) * 4; return 0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2]; };
    const mm = frameMetrics(700, 450);
    const cy = 225;
    let ruleMin = 255;
    if (!mm.none) for (let x = Math.max(0, mm.band - 3); x < mm.band + 4; x++) ruleMin = Math.min(ruleMin, lum(x, cy));
    out.frames[id] = {
      none: mm.none,
      band: mm.band,
      edge: Math.round((lum(2, cy) + lum(3, cy) + lum(4, cy)) / 3),
      paper: mm.none ? null : Math.round(lum(Math.max(1, Math.floor(mm.band / 2)), cy)),
      ruleMin: Math.round(ruleMin),
    };
  }
  setFrame('gold');

  /* --- the rose: size, angle, and the move ------------------------------ */
  const c0 = compassState();
  const sizeEl = document.getElementById('compassSize');
  sizeEl.value = 15; sizeEl.dispatchEvent(new Event('input', { bubbles: true }));
  const cSize = compassState();
  const rotEl = document.getElementById('compassRot');
  rotEl.value = 40; rotEl.dispatchEvent(new Event('input', { bubbles: true }));
  const cRot = compassState();
  // put it on the open sea, then shove it hard at the corner to test the clamp
  document.getElementById('compassPlace').click();
  await new Promise(r => setTimeout(r, 60));
  const cPlace = compassState();
  S.compass.x = 3.0; S.compass.y = -2.0;          // deliberately absurd
  const cv = makeCanvas(700, 450), g = cv.getContext('2d');
  render(g, 700, 450);
  const mm = frameMetrics(700, 450);
  const cs = compassState();
  // compassState() clamps against the LIVE sheet (W=1600 here). The probe is
  // 700 px wide, so the same clamp is re-applied at the probe's scale — the
  // point of the check is that a shoved rose cannot leave the window, and that
  // is a property of the clamp, not of one particular width.
  const need = cs.r * 700 * 1.42;
  const cx = cs.x * 700, cy = cs.y * 450;
  out.compass = {
    r0: c0.r, rSize: cSize.r, rot: cRot.rot,
    placeX: +cPlace.x.toFixed(3), placeY: +cPlace.y.toFixed(3),
    clamped: { x: +cs.x.toFixed(4), y: +cs.y.toFixed(4), r: cs.r,
               needPctOfWidth: +(cs.r * 1.42).toFixed(4) },
    cx: Math.round(cx), cy: Math.round(cy), x0: mm.x0, y0: mm.y0,
    inside: cx - need >= mm.x0 - 2 && cx + need <= 700 - mm.x0 + 2 &&
            cy - need >= mm.y0 - 2 && cy + need <= 450 - mm.y0 + 2,
  };

  /* --- the label editor -------------------------------------------------- */
  S.texts = [{ text: 'Old Name', x: 700, y: 500, size: 30, font: 'Georgia', color: '#2b2118' }];
  S.selectedText = 0; syncSelectionUI();
  out.text.panelShown = document.getElementById('textProps').style.display === 'block';
  out.text.prefilled = document.getElementById('editText').value;
  const et = document.getElementById('editText');
  et.value = 'New Name'; et.dispatchEvent(new Event('input', { bubbles: true }));
  const es = document.getElementById('editTextSize');
  es.value = 64; es.dispatchEvent(new Event('input', { bubbles: true }));
  const ec = document.getElementById('editTextColor');
  ec.value = '#a02020'; ec.dispatchEvent(new Event('input', { bubbles: true }));
  out.text.text = S.texts[0].text;
  out.text.size = S.texts[0].size;
  out.text.color = S.texts[0].color;

  /* --- double-click on the label, with nothing selected ------------------ */
  S.texts = [{ text: 'Pick Me', x: 700, y: 500, size: 40, font: 'Georgia', color: '#2b2118' }];
  S.selectedText = null; S.selected = null; S.tool = 'select';
  out.dbl.opened = editLabelAt({ x: 700, y: 500 });
  out.dbl.selectedIdx = S.selectedText;
  out.dbl.panel = document.getElementById('textProps').style.display === 'block';
  out.dbl.focused = document.activeElement ? document.activeElement.id : '';
  // and a click on empty ground must NOT open it
  out.dbl.missMisses = editLabelAt({ x: 60, y: 60 }) === false;

  /* --- dragging the rose with the pointer, tool = select ---------------- */
  S.tool = 'select';
  S.texts = []; S.selectedText = null;      // the label tests left one on the map
  S.objects = [];
  S.compass = { x: 0.72, y: 0.66, r: 0.088, rot: 0, rhumb: true };
  syncSelectionUI(); render();
  const cvEl = document.getElementById('mapCanvas');
  const box = cvEl.getBoundingClientRect();
  const at = (fx, fy) => ({ x: box.left + fx * box.width, y: box.top + fy * box.height });
  // Grab the RING, not the middle: the open centre of the rose belongs to the
  // map so that a ship under it stays selectable.
  const ring = 0.088 * 0.90;                     // r * ~0.9, inside the ring band
  const a = at(0.72 + ring, 0.66), z = at(0.05, 0.05);
  const ev = (t, q) => new PointerEvent(t, { clientX: q.x, clientY: q.y, pointerId: 1, bubbles: true, pointerType: 'mouse' });
  cvEl.dispatchEvent(ev('pointerdown', a));
  out.drag.grabbed = dragCompass === true;
  cvEl.dispatchEvent(ev('pointermove', z));
  cvEl.dispatchEvent(ev('pointerup', z));
  await new Promise(r => setTimeout(r, 80));
  const movedC = compassState();
  const mm2 = frameMetrics(W, H), need2 = movedC.r * W * 1.42;
  out.drag.moved = { x: +movedC.x.toFixed(4), y: +movedC.y.toFixed(4) };
  out.drag.limit = { x: +((mm2.x0 + need2) / W).toFixed(4), y: +((mm2.y0 + need2) / H).toFixed(4) };
  out.drag.leftHome = Math.abs(movedC.x - 0.72) > 0.05;
  out.drag.atLimit = Math.abs(movedC.x - (mm2.x0 + need2) / W) < 0.003 &&
                     Math.abs(movedC.y - (mm2.y0 + need2) / H) < 0.003;
  return out;
});

console.log('\n— The frame is optional —');
check('there is a model with no frame at all',
  result.frames.none.none === true && result.frames.none.band === 0,
  `"none": band ${result.frames.none.band} px, edge lum ${result.frames.none.edge} (the sea runs to the edge)`);
check('the framed models do draw a band of paper',
  ['gold', 'ink', 'plate'].every(k => !result.frames[k].none && result.frames[k].band > 4),
  Object.entries(result.frames).filter(([k]) => k !== 'none')
    .map(([k, v]) => `${k} ${v.band} px`).join(', '));

console.log('\n— ...and there are several models, which actually differ —');
const f = result.frames;
check('the paper tone separates the models',
  new Set([f.gold.paper, f.ink.paper, f.plate.paper]).size >= 2,
  `paper lum: gold ${f.gold.paper}, ink ${f.ink.paper}, plate ${f.plate.paper}`);
check('each draws its own rule',
  ['gold', 'ink', 'plate'].every(k => f[k].ruleMin < 200),
  ['gold', 'ink', 'plate'].map(k => `${k} darkest ${f[k].ruleMin}`).join(', '));
check('the band widths differ, so the models are not one drawing renamed',
  new Set([f.gold.band, f.ink.band, f.plate.band]).size === 3,
  `gold ${f.gold.band} px, ink ${f.ink.band} px, plate ${f.plate.band} px`);

console.log('\n— The rose can be sized, turned and moved —');
check('the size dial drives the rose', result.compass.rSize > result.compass.r0,
  `r ${result.compass.r0} → ${result.compass.rSize} at 15%`);
check('the dial turns the rose', result.compass.rot === 40, `rotation ${result.compass.rot}°`);
check('it can be placed on the open sea', result.compass.placeX !== 0.72 || result.compass.placeY !== 0.66,
  `moved to ${result.compass.placeX}, ${result.compass.placeY}`);
check('and it is held inside the frame when shoved at the corner',
  result.compass.inside,
  `clamped to x ${result.compass.clamped.x}, y ${result.compass.clamped.y} with ` +
  `r ${result.compass.clamped.r} (the rose needs ${100 * result.compass.clamped.needPctOfWidth}% ` +
  `of the width), inside the ${result.compass.x0} px margin`);

console.log('\n— A label can be rewritten —');
check('selecting a label opens the editor, prefilled',
  result.text.panelShown && result.text.prefilled === 'Old Name',
  `field held "${result.text.prefilled}"`);
check('typing rewrites the label', result.text.text === 'New Name');
check('the editor also sets size and colour',
  result.text.size === 64 && result.text.color === '#a02020',
  `size ${result.text.size}, colour ${result.text.color}`);
check('double-clicking the label opens it with nothing selected beforehand',
  result.dbl.opened && result.dbl.selectedIdx === 0 && result.dbl.panel,
  `opened ${result.dbl.opened}, selected #${result.dbl.selectedIdx}, focus on "${result.dbl.focused}"`);
check('double-clicking empty ground does not', result.dbl.missMisses);

console.log('\n— The rose can be dragged with the pointer —');
check('a press on the rose starts a rose drag, with Select active',
  result.drag.grabbed, 'the hit test runs before the tool branch');
check('the drag moves it', result.drag.leftHome,
  `now at ${result.drag.moved.x}, ${result.drag.moved.y} (was 0.72, 0.66)`);
check('and it stops exactly at the window, not short of it', result.drag.atLimit,
  `stopped at ${result.drag.moved.x}, ${result.drag.moved.y}; the limit is ${result.drag.limit.x}, ${result.drag.limit.y}`);

check('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean');

/* ---------- the frame is optional, and a new map has none ---------- */
// Reported: "a moldura ainda continua fixa, deve ser opcional". Every new map was
// born with a gold frame. The first version of this check set S.frame to
// undefined and then asked frameStyle() — which still answered 'none' with the
// bug restored, because the bug was in the DEFAULTS (S.border: 'gold'), not in
// the resolver. So this one reads how the state is actually born, and what a
// brand-new editor shows before anybody touches the Frame select.
console.log('\n— No frame unless you ask for one —');
const born = await page.evaluate(() => {
  // how the app initialises: the literal S is built from
  const defaults = (() => {
    const src = [...document.scripts].map(s => s.textContent || '').join('\n');
    const m = src.match(/border:\s*'([a-z]+)'/);
    return m ? m[1] : 'not found';
  })();
  return { defaultBorder: defaults };
});
check('a new map is born with no border', born.defaultBorder === 'none', `S.border defaults to '${born.defaultBorder}'`);

const freshOpen = await page.evaluate(() => {
  document.getElementById('editor').hidden = true;
  document.getElementById('dashboard').style.display = '';
  openEditor('fantasy');
  const cv = makeCanvas(1400, 900), g = cv.getContext('2d');
  render(g, 1400, 900);
  const d = g.getImageData(3, 3, 1, 1).data;
  return { style: frameStyle(), frame: S.frame, border: S.border,
           select: document.getElementById('frameSelect').value,
           corner: [d[0], d[1], d[2]].join(','), paper: frameSpec().paper };
});
check('…the editor opens with no frame and the Frame select says so',
  freshOpen.style === 'none' && freshOpen.select === 'none',
  `frameStyle=${freshOpen.style}, select=${freshOpen.select}`);
check('…and the corner of the sheet is sea, not paper', !freshOpen.paper,
  `paper band ${freshOpen.paper}px, corner ${freshOpen.corner}`);

const all = await page.evaluate(() => {
  const out = {};
  ['gold', 'ink', 'plate', 'none'].forEach(id => {
    setFrame(id);
    const cv = makeCanvas(1400, 900), g = cv.getContext('2d');
    render(g, 1400, 900);
    const d = g.getImageData(3, 3, 1, 1).data;
    out[id] = { resolved: frameStyle(), border: S.border, corner: [d[0], d[1], d[2]].join(','), paper: frameSpec().paper };
  });
  return out;
});
check('all four styles can still be chosen', ['gold','ink','plate','none'].every(k => all[k].resolved === k),
  JSON.stringify(Object.keys(all)));
check('…none of them collapses to another', new Set(['gold','ink','plate','none'].map(k => all[k].paper)).size >= 3,
  JSON.stringify(Object.fromEntries(Object.entries(all).map(([k,v]) => [k, v.paper]))));
check('ink is not saved as gold', all.ink.border === 'thin' && all.plate.border === 'gold',
  `ink -> ${all.ink.border}, plate -> ${all.plate.border}`);

console.log(`\n${pass}/${pass + fail} frame checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
