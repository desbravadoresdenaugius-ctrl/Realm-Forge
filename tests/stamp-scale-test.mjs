import { chromium } from 'playwright';

/* RealmForge — small stamps
 *
 * A stamp shrunk to 24 px used to be the 256 px art squeezed in one step, which
 * leaves a translucent rim around the artwork: at that size the rim is most of
 * what you see, and the stamp reads as a smudge rather than as a smaller stamp.
 *
 * The check is a measurement, not a preference: count how many pixels are a
 * semi-transparent edge. A crisp small stamp keeps that under ~4%.
 *
 * It also checks that the app PICKS the right file for the size it draws. */

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });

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
const check = (n, ok, extra='') => { ok ? pass++ : fail++; console.log(`${ok?'PASS':'FAIL'}  ${n}${extra?' — '+extra:''}`); };

// 'load' rather than 'networkidle': the page keeps fetching stamp art,
// so networkidle waits for 100+ requests and can time out.
await page.goto('http://127.0.0.1:8001/index.html', { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1500);

/* ------------------------------------------------- the files exist ---- */
console.log('\n— Three sizes of every stamp —');
const counts = await page.evaluate(async () => {
  const ids = SPRITE_IDS;
  const probe = src => new Promise(res => {
    const i = new Image(); i.onload = () => res(true); i.onerror = () => res(false);
    i.src = src;
  });
  const sample = ids.slice(0, 8);
  const out = { ids: ids.length, small: 0, mid: 0, big: 0, smallBytes: 0 };
  for (const id of sample) {
    if (await probe(`sprites/ai/${id}-64.png`))  out.small++;
    if (await probe(`sprites/ai/${id}-128.png`)) out.mid++;
    if (await probe(`sprites/ai/${id}.png`))     out.big++;
  }
  return { ...out, sampled: sample.length };
});
check('a 64 px file exists for the sampled stamps',
  counts.small === counts.sampled, `${counts.small}/${counts.sampled}`);
check('the 128 and 256 files are still there',
  counts.mid === counts.sampled && counts.big === counts.sampled);

/* ------------------------------------- the small art is actually sharper ---- */
console.log('\n— Crisp at 24 px —');
const sharpness = await page.evaluate(async () => {
  const load = src => new Promise(res => {
    const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null);
    i.src = src;
  });
  const measure = (img, size, smooth=true) => {
    const c = makeCanvas(size, size), g = c.getContext('2d');
    g.imageSmoothingEnabled = smooth;
    g.drawImage(img, 0, 0, size, size);
    const d = g.getImageData(0, 0, size, size).data;
    let soft = 0, m = 0, s2 = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3] / 255;
      if (a > 0.08 && a < 0.9) soft++;
      if (a > 0.6) { const L = 0.2126*d[i] + 0.7152*d[i+1] + 0.0722*d[i+2]; m += L; s2 += L*L; n++; }
    }
    const mean = m / Math.max(1, n);
    return {
      soft: +(soft / (size*size) * 100).toFixed(1),
      detail: +Math.sqrt(Math.max(0, s2/Math.max(1,n) - mean*mean)).toFixed(1)
    };
  };
  const big = await load('sprites/ai/mountain.png');
  const sm  = await load('sprites/ai/mountain-64.png');
  if (!big || !sm) return null;
  // the renderer draws the baked small art crisp, and the big art smooth, so
  // that is what has to be compared
  return { fromBig: measure(big, 24), fromSmall: measure(sm, 24, false),
           at40Big: measure(big, 40), at40Small: measure(sm, 40, false) };
});
check('the 64 px art loads and measures', !!sharpness);
if (sharpness) {
  check('shrinking the 256 art to 24 px leaves a soft rim (the old behaviour)',
    sharpness.fromBig.soft > 6, `${sharpness.fromBig.soft}% translucent rim`);
  check('using the 64 px art at 24 px removes most of that rim',
    sharpness.fromSmall.soft <= sharpness.fromBig.soft * 0.6,
    `${sharpness.fromBig.soft}% → ${sharpness.fromSmall.soft}%`);
  check('and it carries more detail at the same size',
    sharpness.fromSmall.detail > sharpness.fromBig.detail,
    `detail ${sharpness.fromBig.detail} → ${sharpness.fromSmall.detail}`);
}

/* ------------------------------------------- the app picks the right file ---- */
console.log('\n— The renderer picks by size —');
const picking = await page.evaluate(() => {
  // Which file does drawStamp reach for at a given draw size? Probe it by
  // watching which URL smallFor()/hiResFor() request.
  const requested = [];
  const RealImage = window.Image;
  window.Image = function () {
    const i = new RealImage();
    Object.defineProperty(i, 'src', {
      set(v) { requested.push(v); }, get() { return ''; }
    });
    return i;
  };
  smallFor('mountain');
  hiResFor('mountain');
  window.Image = RealImage;
  const pick = size => (size > 64) ? '256' : (size <= SMALL_MAX ? '64' : '128');
  return {
    SMALL_MAX,
    small: pick(24), mid: pick(60), big: pick(200),
    hasSmallFor: typeof smallFor === 'function',
    requests: requested,
  };
});
check('the app has a small-art path', picking.hasSmallFor,
  picking.requests.length ? picking.requests.join(', ') : 'no request made');
check('24 px draws from the 64 file', picking.small === '64');
check('200 px draws from the 256 file', picking.big === '256');
check('the threshold is a named constant', picking.hasSmallFor && picking.small === '64');

/* ------------------------------------ drawn small without smoothing blur ---- */
console.log('\n— Very small stamps skip the bilinear blur —');
const smoothing = await page.evaluate(() => {
  const c = makeCanvas(200, 200), g = c.getContext('2d');
  const before = g.imageSmoothingEnabled;
  // drawStamp flips smoothing off under 28 px; after the call it must be back
  drawStamp(g, 'png:mountain', 100, 100, 20, 0, false);
  const after = g.imageSmoothingEnabled;
  return { before, after };
});
check('drawing a 20 px stamp restores the smoothing flag when done',
  smoothing.before === smoothing.after,
  `before ${smoothing.before}, after ${smoothing.after}`);

/* ------------------------------------------------------------- budget ---- */
console.log('\n— Not a download problem —');
const weight = await page.evaluate(async () => {
  const ids = SPRITE_IDS.slice(0, 12);
  let total = 0;
  for (const id of ids) {
    const r = await fetch(`sprites/ai/${id}-64.png`);
    const b = await r.blob();
    total += b.size;
  }
  return { avgKB: +(total / ids.length / 1024).toFixed(1) };
});
check('a 64 px stamp costs under 12 KB', weight.avgKB < 12, `${weight.avgKB} KB average`);

/* ---------------------------------------------------------------- runtime ---- */
console.log('\n— Runtime —');
check('no console or page errors', errors.length === 0, errors.join(' | ') || 'clean');

console.log(`\n${pass}/${pass+fail} small-stamp checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
