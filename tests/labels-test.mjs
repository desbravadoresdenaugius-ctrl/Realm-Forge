/* labels-test — what the generated map's labels actually land on.

   The generator places 6 labels per map and, before this suite, checked them
   against three things: the frame, the compass, and each other's CENTRE. That
   left three real defects invisible, all measured over 20 seeds:

     - 14 of 20 seeds had a label sitting on a STAMP. The loop never looked at
       S.objects: "Realm of Remitask" over a mountain, "Kingdom of Skouriland"
       over a tree, "Isles of Draichoth" over another;
     - 6 of 20 had two labels whose BOXES overlapped while their centres were
       the required 192 px apart ("The Veki, Marches" x 685-1066 against "Free
       Cities of Brukumesk" x 234-777 on seed 8) — a centre distance is not a
       box distance once a name runs long;
     - 2 of 20 began OUTSIDE the sheet, first letter on the frame (seed 4:
       "Free Cities of Letaitheth" left edge at x = -14; seed 8: "Duchy of
       Stouloumest" at x = -11), because the fits() check measured the string in
       REGULAR Georgia while render.js draws labels with `700 ${size}px`, and
       bold runs 12-16% wider (390 -> 449 px at 33 px).

   Contrast was never the problem: the light halo under dark ink measured
   171-184 of 255 in every seed.

   The suite pins the three defects that were found, so they cannot come back
   quietly. Everything is measured on the world S.texts/S.objects, and box
   widths use the same bold font the renderer paints with — measuring regular
   here would repeat the very mistake the fix is about. */
import { chromium } from 'playwright';

const URL = process.env.URL || 'http://127.0.0.1:8001/index.html';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(URL, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1500);

let pass = 0, total = 0;
const check = (name, ok, detail) => {
  total++;
  if (ok) pass++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};

/* One warm-up generation so the stamp art is in memory; the per-seed waits below
   are then for the world, not for the art. */
await page.evaluate(async () => {
  openEditor('fantasy');
  await new Promise(r => setTimeout(r, 700));
  generateWorld(1, { silent: true });
  await new Promise(res => {
    const chk = () => {
      const m = S.objects.filter(o => String(o.type).startsWith('png:') && !(String(o.type).slice(4) in spriteImages)).length;
      if (S.objects.length > 0 && m === 0) return res();
      setTimeout(chk, 40);
    };
    chk(); setTimeout(res, 25000);
  });
});

const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20];
const results = [];
for (const seed of seeds) {
  results.push(await page.evaluate(async (seed) => {
    generateWorld(seed, { silent: true });
    await new Promise(res => {
      const chk = () => {
        const m = S.objects.filter(o => String(o.type).startsWith('png:') && !(String(o.type).slice(4) in spriteImages)).length;
        if (S.objects.length > 0 && m === 0) return res();
        setTimeout(chk, 40);
      };
      chk(); setTimeout(res, 20000);
    });
    const c = document.createElement('canvas').getContext('2d');
    const box = t => {
      c.font = `700 ${t.size}px ${t.font}`;          // the renderer's own font
      const w = c.measureText(t.text).width;
      return { l: t.x - w / 2, r: t.x + w / 2, t: t.y - t.size * 0.62, b: t.y + t.size * 0.62, txt: t.text };
    };
    const boxes = S.texts.map(box);
    const overlaps = [];
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], d = boxes[j];
      if (a.l < d.r && d.l < a.r && a.t < d.b && d.t < a.b) overlaps.push(`${a.txt} × ${d.txt}`);
    }
    const fm = frameMetrics(W, H);
    const ML = fm.x0 + 12, MR = W - fm.x1 + 12, MT = fm.y0 + 10, MB = H - fm.y1 + 10;
    const outside = boxes.filter(bx => bx.l < ML || bx.r > W - MR || bx.t < MT || bx.b > H - MB).map(bx => bx.txt);
    const onStamp = S.texts.filter(t => S.objects.some(o => {
      const sz = (o.s || 40) * 0.5;
      return Math.abs(o.x - t.x) < sz + t.size * 0.6 && Math.abs(o.y - t.y) < sz * 0.6 + t.size * 0.8;
    })).map(t => t.text);
    return { seed, n: S.texts.length, overlaps, outside, onStamp,
      objects: S.objects.length, land: S.texts.filter(t => isLand(t.x, t.y)).length };
  }, seed));
}

console.log('\n— 16 generated maps: what the labels land on —');
const withOverlap = results.filter(r => r.overlaps.length);
check('no two labels overlap', withOverlap.length === 0,
  withOverlap.length ? withOverlap.map(r => `seed ${r.seed}: ${r.overlaps.join(', ')}`).join(' | ')
    : '16 seeds, 0 pairs (a centre distance of 192 px used to allow "The Veki, Marches" over "Free Cities of Brukumesk")');
const withOutside = results.filter(r => r.outside.length);
check('every label is inside the chart window', withOutside.length === 0,
  withOutside.length ? withOutside.map(r => `seed ${r.seed}: ${r.outside.join(', ')} ran off the sheet`).join(' | ')
    : '16 seeds — measured in the bold font the renderer paints with (seed 4 and 8 used to start at x = -14 and -11)');
const withStamp = results.filter(r => r.onStamp.length);
check('no label sits on a stamp', withStamp.length === 0,
  withStamp.length ? withStamp.map(r => `seed ${r.seed}: ${r.onStamp.join(', ')}`).join(' | ')
    : '16 seeds — 14 of 20 used to (the placement loop never looked at S.objects)');

console.log('\n— and the maps still look like maps —');
const counts = results.map(r => r.n);
const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
check('every map has labels', Math.min(...counts) >= 2, `${counts.join(',')} (min ${Math.min(...counts)})`);
check('a map averages four or more labels', avg >= 4.0,
  `average ${avg.toFixed(1)} over 16 seeds — the three vetoes above cost labels (4.1 at 600 placement attempts), 1800 attempts brought it back to ${avg.toFixed(1)}`);
check('every map has a world under the labels', results.every(r => r.objects > 40 && r.land > 0),
  `objects ${Math.min(...results.map(r => r.objects))}-${Math.max(...results.map(r => r.objects))}`);

console.log('\n— Runtime —');
check('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean');

console.log(`\n${pass}/${total} label checks passed`);
await browser.close();
process.exit(pass === total ? 0 : 1);
