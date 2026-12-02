/* tone-test — E6: the sheet's tone, measured against the reference.

   Why this suite exists. Every number below was taken off `assets/reference-map.jpg`
   and the map failed all of them before E6, while every existing suite was green:
   the suites check what the code INTENDS (a band of paper, a gold rose, a grain
   of grass) and none of them checked whether the whole sheet has the range of
   tone the reference has. Measured, ours sat at luminance 56/68/78 (p25/p50/p75)
   against 91/122/148 — a dark plate with a bright frame around it.

   The numbers this pins:
     - the sheet's spread, p25..p75, which is what "flat and dark" means numerically
     - open sea at 110-130, because that is where the reference's sea sits
     - land a little brighter than sea, as in the reference
     - the relief pass centred: flat ground must not lose its colour

   Each check states the reference value so a failure says how far off it is. */
import { chromium } from 'playwright';

const URL = 'http://127.0.0.1:8001/index.html';
let pass = 0, fail = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  ok ? pass++ : fail++;
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(URL, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(1500);

const probe = await page.evaluate(async () => {
  openEditor('fantasy');
  await new Promise(r => setTimeout(r, 700));
  /* generateWorld holds a generated world off the screen until the stamp art it
     will draw is in memory (generator.js). Rendering before it lands measured an
     empty map — and, later in this probe, reliefFor() returned null and took the
     whole suite down with "Cannot read properties of null (reading
     'getContext')". Wait for the world the way the generator itself does. */
  generateWorld(8811, { silent: true });
  await new Promise(res => {
    const chk = () => {
      const missing = S.objects.filter(o => String(o.type).startsWith('png:') && !(String(o.type).slice(4) in spriteImages)).length;
      if (S.objects.length > 0 && missing === 0) return res();
      setTimeout(chk, 40);
    };
    chk();
    setTimeout(res, 20000);
  });
  const f = makeCanvas(1200, 750), g = f.getContext('2d');
  render(g, 1200, 750);
  const inside = g.getImageData(0, 0, 1200, 750).data;
  const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

  // the sheet, margins excluded
  const all = [];
  for (let y = 40; y < 710; y += 2) for (let x = 40; x < 1160; x += 2) {
    all.push(lum(inside, (y * 1200 + x) * 4));
  }
  all.sort((a, b) => a - b);
  const q = f => Math.round(all[Math.floor(f * (all.length - 1))]);

  // open sea: points far enough from any land that the sample cannot be a coast
  const seaPts = [];
  for (let gy = 60; gy < 690; gy += 25) for (let gx = 60; gx < 1140; gx += 25) {
    const mx = Math.round(gx * W / 1200), my = Math.round(gy * H / 750);
    let open = true;
    for (let dy = -60; dy <= 60 && open; dy += 20) for (let dx = -60; dx <= 60 && open; dx += 20)
      if (isLand(mx + dx, my + dy)) open = false;
    if (!open) continue;
    const i = (gy * 1200 + gx) * 4;
    seaPts.push(lum(inside, i));
  }
  seaPts.sort((a, b) => a - b);
  const seaMedian = seaPts.length ? Math.round(seaPts[Math.floor(seaPts.length / 2)]) : 0;

  // land: a patch well inside the silhouette
  const landLum = [];
  for (let y = 150; y < 600; y += 7) for (let x = 150; x < 900; x += 7) {
    const mx = Math.round(x * W / 1200), my = Math.round(y * H / 750);
    if (!isLand(mx, my)) continue;
    landLum.push(lum(inside, (y * 1200 + x) * 4));
  }
  const landMedian = landLum.length ? Math.round(landLum.sort((a, b) => a - b)[landLum.length >> 1]) : 0;

  /* The centred relief pass. A flat patch of terrain must come out close to its
     own terrpain colour: the old `multiply` at 0.9 halved it (149,153,89 landed
     at 91,92,51) and that halving was the whole of "the map is dark". */
  // A FLAT patch, found by asking the relief buffer rather than by hoping: scan
  // for a land pixel whose shading is closest to the buffer's neutral 128.
  const rs = reliefFor(LW_WORLD);
  const rg = rs.getContext('2d');
  let flat = { x: Math.round(W * 0.5), y: Math.round(H * 0.5) }, best = 999;
  for (let y = Math.round(H * 0.15); y < H * 0.85; y += 6)
    for (let x = Math.round(W * 0.10); x < W * 0.72; x += 6) {
      if (!isLand(x, y)) continue;
      const v = rg.getImageData(Math.round(x * rs.width / W), Math.round(y * rs.height / H), 1, 1).data;
      if (v[3] < 128) continue;
      const d = Math.abs(v[0] - 128);
      if (d < best) { best = d; flat = { x, y }; }
    }
  // MEANS over a patch, not single pixels: a castle, a tree or a label sitting on
  // the sample point is not the terrain, and a one-pixel probe reported 126% for
  // this pass before it was measured properly.
  const sc = 1200 / W;
  const blobMean = (ctx2, size) => {
    const n = Math.max(1, Math.round(size * sc));
    const d = ctx2.getImageData(Math.round(flat.x * sc), Math.round(flat.y * sc), n, n).data;
    let R = 0, G = 0, B = 0, k = 0;
    for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; k++; }
    return [R / k, G / k, B / k];
  };
  const tmean = blobMean(terrainCtx, 9);
  const layers = makeCanvas(1200, 750), lg = layers.getContext('2d');
  lg.setTransform(1, 0, 0, 1, 0, 0);
  drawLayers(lg);
  const dmean = blobMean(lg, 9);
  const terrainLum = 0.299 * tmean[0] + 0.587 * tmean[1] + 0.114 * tmean[2];
  const drawnLum = 0.299 * dmean[0] + 0.587 * dmean[1] + 0.114 * dmean[2];

  return {
    p25: q(.25), p50: q(.50), p75: q(.75),
    seaMedian, seaN: seaPts.length,
    landMedian,
    terrainLum: Math.round(terrainLum), drawnLum: Math.round(drawnLum),
    flatAt: flat, flatDeviation: best,
    spread: Math.round(drawnLum / Math.max(1, terrainLum) * 100),
  };
});

console.log('\n— The sheet has the reference\'s range —');
check('the middle of the sheet is bright, not buried',
  probe.p50 >= 100 && probe.p50 <= 140,
  `p50 ${probe.p50} (reference 122; before E6 this was 68)`);
check('…and the range is wide, not a flat plate',
  probe.p75 - probe.p25 >= 30,
  `p25..p75 = ${probe.p25}..${probe.p75}, spread ${probe.p75 - probe.p25} (reference 91..148, spread 57; before E6 it was 56..78, spread 22)`);

console.log('\n— Open sea sits where the reference\'s sea sits —');
check('open water reads as water, not as a hole',
  probe.seaMedian >= 95 && probe.seaMedian <= 135,
  `median ${probe.seaMedian} over ${probe.seaN} open-water samples (reference 121; before E6 it was 64)`);

console.log('\n— Land sits a little brighter than the sea —');
check('land is brighter than the sea, as on the reference', probe.landMedian > probe.seaMedian,
  `land ${probe.landMedian}, sea ${probe.seaMedian} (reference 135 vs 121)`);
check('…and it is in the right region', probe.landMedian >= 105 && probe.landMedian <= 165,
  `land median ${probe.landMedian} (reference 135)`);

console.log('\n— The relief pass is centred, not a blanket darkener —');
check('flat ground keeps its colour through the relief pass',
  probe.spread >= 85 && probe.spread <= 112,
  `terrain ${probe.terrainLum} → drawn ${probe.drawnLum} (${probe.spread}%), mean of a 9 px patch at ${probe.flatAt.x},${probe.flatAt.y}. ` +
  `Before E6 the same patch went to 50% — that is the defect this check exists for`);

check('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean');

console.log(`\n${pass}/${pass + fail} tone checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
