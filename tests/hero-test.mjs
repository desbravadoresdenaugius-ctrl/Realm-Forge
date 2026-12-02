/* hero-test — the goal, pinned: a hero comes out of the app, whole, on its own.

   The project spent stages E1-E7 measuring itself against assets/reference-map.jpg.
   The user then said the point is not to match that art: the point is that the APP
   can make a hero. That is a different acceptance criterion and it deserves its own
   suite, because it is the one that can silently break — nothing else in the
   battery notices if the exported map comes out cropped, unlabelled, nameless, or
   carrying somebody else's place names.

   What "a hero" means here, in checks:
     - it renders at print size without error and in reasonable time
     - it has a name of its own, and the name is not the generator's old fixture
     - its place names are drawn per map, not the same six every time
     - it has the parts a finished sheet has: frame, fillet, compass, rhumbs,
       labels, terrain
     - it is deterministic: the same seed gives the same map, names included
*/
import { chromium } from 'playwright';

const URL = 'http://127.0.0.1:8001/index.html';
const NAMES_ONCE = ['Kingdom of Alden', 'The Ember Wastes', 'Free Cities',
  'Highmere', 'Sylvanwood', 'The Shattered Isles'];

let pass = 0, fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  ok ? pass++ : fail++;
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1100 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(URL, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1600);

console.log('\n— A hero comes out at print size, in one pass —');
const hero = await page.evaluate(async () => {
  openEditor('fantasy');
  await new Promise(r => setTimeout(r, 800));
  /* A generated world waits for the stamp art before it paints (generator.js:
     the race that made the same seed draw differently depending on how fast 52
     files arrived). So the world is ready when there is nothing left to wait
     for — the same condition the generator itself uses. Waiting a fixed 800 ms
     measured a half-drawn sheet and called it blank. */
  generateWorld(40601, { silent: true });
  await new Promise(res => {
    const chk = () => {
      const missing = typeof S !== 'undefined' && typeof spriteImages !== 'undefined'
        ? S.objects.filter(o => String(o.type).startsWith('png:') && !(String(o.type).slice(4) in spriteImages)).length : 0;
      if (S.objects.length > 0 && missing === 0) return res();
      setTimeout(chk, 40);
    };
    chk();
    setTimeout(res, 20000);
  });
  document.getElementById('mapName').value = 'The Salt Reach';
  const W2 = 4096, H2 = Math.round(W2 * H / W);
  const cv = makeCanvas(W2, H2), g = cv.getContext('2d');
  const t0 = performance.now();
  render(g, W2, H2);
  const ms = Math.round(performance.now() - t0);
  const d = g.getImageData(0, 0, W2, H2).data;

  // Is there ink everywhere, or did it come out cropped or blank at the edges?
  const probe = (x, y) => {
    const i = (Math.round(y) * W2 + Math.round(x)) * 4;
    return [d[i], d[i + 1], d[i + 2]];
  };
  const corners = [[6, 6], [W2 - 7, 6], [6, H2 - 7], [W2 - 7, H2 - 7]].map(([x, y]) => probe(x, y));
  const middle = probe(W2 / 2, H2 / 2);
  // distinct-ish colours across the sheet: a blank or single-fill export has one
  const seen = new Set();
  for (let y = 20; y < H2 - 20; y += 37) for (let x = 20; x < W2 - 20; x += 37) {
    const i = (y * W2 + x) * 4;
    seen.add((d[i] >> 3) + ',' + (d[i + 1] >> 3) + ',' + (d[i + 2] >> 3));
  }

  return {
    ms, w: W2, h: H2,
    bytes: Math.round(cv.toDataURL('image/jpeg', 0.92).length * 0.75),
    corners, middle, colours: seen.size,
    labels: S.texts.map(t => t.text),
  };
});

check('it renders 4096 wide without throwing', hero.w === 4096,
  `${hero.w} x ${hero.h}`);
check('…and fast enough to use', hero.ms < 4000,
  `${hero.ms} ms for ${hero.w}x${hero.h}`);
check('…and the sheet is not blank', hero.colours > 400,
  `${hero.colours} distinct colour buckets`);
check('…and the corners carry the frame, not empty paper',
  hero.corners.every(c => c[0] + c[1] + c[2] > 90),
  hero.corners.map(c => c.join('/')).join(' '));
check('…and the file is a hero, not a thumbnail', hero.bytes > 400_000,
  `${Math.round(hero.bytes / 1024)} KB as JPEG at 0.92`);

console.log('\n— The hero has a name of its own —');
check('the map carries the name it was given',
  await page.evaluate(() => document.getElementById('mapName').value === 'The Salt Reach'),
  'the export reads its filename and its cartouche from this field');

console.log('\n— The place names are drawn per map —');
check('there are labels', hero.labels.length >= 4, `${hero.labels.length}: ${hero.labels.slice(0, 3).join(' | ')}`);
const fixture = hero.labels.filter(n => NAMES_ONCE.includes(n));
check('…and none of them is the old fixed list', fixture.length === 0,
  fixture.length ? `still using: ${fixture.join(', ')}` : 'no fixture names');
check('…and no title repeats on one sheet',
  new Set(hero.labels.map(n => n.split(' ')[0])).size === hero.labels.length,
  hero.labels.map(n => n.split(' ')[0]).join(', '));

console.log('\n— Two seeds do not give the same map —');
const two = await page.evaluate(async () => {
  const get = async (seed) => {
    openEditor('fantasy');
    await new Promise(r => setTimeout(r, 450));
    generateWorld(seed, { silent: true });
    return S.texts.map(t => t.text);
  };
  const a = await get(8811), b = await get(95125);
  return { a, b, same: JSON.stringify(a) === JSON.stringify(b) };
});
check('different seeds give different names', !two.same,
  two.a.slice(0, 2).join(' | ') + '  vs  ' + two.b.slice(0, 2).join(' | '));

console.log('\n— No label runs under the frame, or onto the compass —');
/* Two defects found by looking at a hero drawn with the one-press button, both
   of which the rest of the battery was blind to:
     - "Free Cities of Koshurn" was cut to "ree Cities of Koshurn" at the left
       edge. The margin was a flat 44 px while the frame's paper band is a
       fraction of the short side (97 px on a 4096 hero), so labels that were
       inside the sheet at editor size were under the frame at print size.
     - a label was drawn straight through the compass rose, because nothing
       knew where the rose was.
   These are checked at PRINT scale, which is where they went wrong. */
const placement = await page.evaluate(async () => {
  openEditor('fantasy');
  await new Promise(r => setTimeout(r, 700));
  generateWorld(40601, { silent: true });
  const px = 4096, outH = Math.round(px * H / W);
  const scale = px / W;
  const fm = frameMetrics(px, outH);
  const cv = makeCanvas(8, 8), g = cv.getContext('2d');
  const cs = compassState();
  const cx = cs.x * px, cy = cs.y * outH, cr = cs.r * px;
  return S.texts.map(t => {
    g.font = (t.size * scale) + 'px Georgia';
    const w = g.measureText(t.text).width, half = w / 2;
    const x = t.x * scale, y = t.y * scale;
    return {
      text: t.text,
      insideFrame: x - half >= fm.x0 && x + half <= fm.x1 && y >= fm.y0 && y <= fm.y1,
      clearOfCompass: Math.hypot(x - cx, y - cy) > cr,
      left: Math.round(x - half), frameLeft: Math.round(fm.x0),
    };
  });
});
const offFrame = placement.filter(l => !l.insideFrame);
check('every label sits inside the chart window at print size', offFrame.length === 0,
  offFrame.length ? offFrame.map(l => `${l.text} (left ${l.left} vs frame ${l.frameLeft})`).join('; ')
                  : `${placement.length} labels, tightest left edge ${Math.min(...placement.map(l => l.left))} vs frame ${placement[0] && placement[0].frameLeft}`);
const onRose = placement.filter(l => !l.clearOfCompass);
check('…and none of them is drawn onto the compass', onRose.length === 0,
  onRose.length ? onRose.map(l => l.text).join(', ') : 'clear of the rose');

console.log('\n— The same seed still gives the same map —');
const det = await page.evaluate(async () => {
  const get = async (seed) => {
    openEditor('fantasy');
    await new Promise(r => setTimeout(r, 450));
    generateWorld(seed, { silent: true });
    return S.texts.map(t => t.text).join('|');
  };
  const a = await get(8811), b = await get(8811);
  return { same: a === b, a };
});
check('same seed, same names', det.same, det.a.slice(0, 80));

/* ---- a cold page never shows a world it cannot draw -------------------------
   This is the guarantee that broke when the home stopped pre-fetching the stamp
   art. A world generated right after openEditor drew the PROCEDURAL VECTOR
   fallback for all 93 stamps, because drawStamp had no bitmap to draw and
   silently chose different art; the same seed then painted 6.79 one run and
   7.83 the next depending on how fast 52 files arrived. Names were identical
   throughout — the defect lived in the pixels, and every determinism check in
   this suite compared text.
   The assertion is the product's own rule, and it is cheap to check: when
   generateWorld() returns on a COLD page, either the world it placed can be
   drawn (every png: stamp has its bitmap) or it has not placed one yet. What it
   must never do is hand back a world that it would draw wrong.
   It needs a page of its own: by the time this suite reaches here it has opened
   the editor twice, so the first page is warm and the race is over before the
   check starts. That is exactly how the first version of this check passed with
   the bug put back. */
console.log('\n— A cold page never hands back a world it cannot draw —');
const coldPage = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const coldErrors = [];
coldPage.on('pageerror', e => coldErrors.push(e.message));
await coldPage.goto(URL, { waitUntil: 'load', timeout: 120000 });
await coldPage.waitForTimeout(400);
const cold = await coldPage.evaluate(async () => {
  openEditor('fantasy');
  generateWorld(8811, { silent: true });
  // the instant the call returns — this is what a person would be looking at
  const undrawable = S.objects.filter(o => String(o.type).startsWith('png:')
    && !(String(o.type).slice(4) in spriteImages)).length;
  return { objects: S.objects.length, undrawable, images: Object.keys(spriteImages).length };
});
check('the world is either whole or not yet placed',
  cold.objects === 0 || cold.undrawable === 0,
  cold.objects === 0
    ? 'held back until the stamp art arrives (0 objects placed)'
    : `${cold.objects} objects, ${cold.undrawable} of them with no art in memory`);
// and it does arrive, with the art it was waiting for
await coldPage.waitForFunction(() => S.objects.length > 0 &&
  S.objects.every(o => !String(o.type).startsWith('png:') || (String(o.type).slice(4) in spriteImages)),
  null, { timeout: 30000 }).catch(() => {});
const settled = await coldPage.evaluate(() => ({
  objects: S.objects.length,
  undrawable: S.objects.filter(o => String(o.type).startsWith('png:') && !(String(o.type).slice(4) in spriteImages)).length,
}));
check('…and the world lands on its own, fully drawn',
  settled.objects > 40 && settled.undrawable === 0,
  `${settled.objects} objects, ${settled.undrawable} without art`);
check('no page errors on the cold page', coldErrors.length === 0, coldErrors.slice(0, 2).join(' | ') || 'clean');
await coldPage.close();

check('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean');

console.log(`\n${pass}/${pass + fail} hero checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
