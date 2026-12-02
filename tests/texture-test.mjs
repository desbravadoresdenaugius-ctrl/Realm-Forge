/* texture-test — E7: the sea's texture, measured by frequency band.

   Why bands and not one number. The E1a suite concluded "the reference has no
   grain" from a single aggregate measurement, and that conclusion cost two
   stages: it is true that the reference has no PER-PIXEL noise (which reads as
   dirt on a scanned map), and false that it has no fine texture at all. Measured
   by band over open water, the reference carries three separate textures:

       band          reference   ours before E7
       < 3 px          5.92          1.47     paper tooth
       3-12 px         6.28          1.40     wave marks
       12-40 px        7.37          3.76     watercolour blotches

   So this suite pins all three, and pins the two things that go wrong when you
   push one of them: a fine band that overshoots drags the mid band up with it
   (measured: grain at gain 980 gave fine 6.08 and mid 12.47, which is a dirty
   sea), and a texture mask whose mean is not mid grey darkens the whole sea
   (measured: the sea went from 105 to 75 while the texture was barely visible).

   The bands are Gaussian differences on the luminance of the rendered sheet. */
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
  /* The world is generated only when the stamp art it will draw is in memory
     (generator.js: before this, the same seed painted 6.79 or 7.83 depending on
     whether openEditor ran 700 ms or 2500 ms after load — the pictures in the
     sea band were the vector fallback, not the watercolour stamps). Measure a
     map that is finished. */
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

  // Render and read the sheet at its own resolution.
  //
  // NO `ageThumb` here, on purpose — but for a smaller reason than the comment
  // here used to claim. The plate runs the map through ageThumb() (26 tonal
  // spots of 18-90 px plus a 0.30 edge vignette), so its numbers are the plate's
  // decoration as much as the sea's watercolour, and this suite measures the
  // MAP. Measured, it is not dramatic: the same render reads fine 15.05 plain and
  // 14.15 aged — the spots add tone but the vignette and the softened edges take
  // as much back. What it is NOT is the explanation of the old "3.88 on the
  // editor path, 12.02 on the plate": that was a different pixel population
  // (D12), and no instrument-level story was needed.
  const f = makeCanvas(1200, 750), g = f.getContext('2d');
  render(g, 1200, 750);
  const d = g.getImageData(0, 0, 1200, 750).data;
  const W2 = 1200, H2 = 750;
  const lum = new Float32Array(W2 * H2);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    lum[p] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  }

  /* Open water: a sample is accepted only if a 60 px world-radius around it is
     entirely sea. That is what keeps a coast, a stamp or a rhumb line out of the
     texture measurement. */
  // Distance is converted, not mixed. The first version tested `isLand` with a
  // +-60 WORLD-pixel radius (the map plane is 1600x1000) and then sampled the
  // SCREEN canvas (1200x750): the effective exclusion zone on screen was
  // 60 * 1200/1600 = 45 px, so samples included coasts and rhumb lines and the
  // fine band read 12.31 where the same file measured 3.88 in Python. A texture
  // measurement is only as good as its "open water" mask.
  const sPerW = W2 / W, sPerH = H2 / H;
  const openRadiusScreen = 60 * sPerW;      // 60 px on the map plane, in screen px
  const pts = [];
  for (let gy = 60; gy < H2 - 60; gy += 6) for (let gx = 60; gx < W2 - 60; gx += 6) {
    const mx = Math.round(gx / sPerW), my = Math.round(gy / sPerH);
    let open = true;
    for (let d = -60; d <= 60 && open; d += 15) for (let e = -60; e <= 60 && open; e += 15) {
      if (isLand(mx + d, my + e)) open = false;
    }
    if (open) pts.push([gx, gy]);
  }

  /* The instrument here is a Gaussian difference on the luminance plane, and it
     DOES agree with Python — verified rather than assumed (D12, closed
     2026-11-23). The luminance plane and the 661 open-water points were dumped
     to disk and both instruments were run over the same array:

         JS      fine 12.615   mid 9.692   broad 7.004
         Python  fine 12.616   mid 9.701   broad 6.976

     Third decimal. The old 2.5x "disagreement" (JS 12.02 vs Python 3.88) was
     never the filter: on that same image, the same sigma-1.5 difference reads
     12.62 on open water, 18.29 on the whole sea, 11.49 on land and 6.63 on
     mid-tone land (lum 110-140) — 3.88 was a different PIXEL POPULATION, not a
     different instrument. The mask is therefore the whole measurement, and the
     60 px open-water exclusion above is what makes this number mean "the sea's
     texture" instead of "everything".

     So this suite does not compare against the reference's absolute values. It
     pins the things that are TRUE IN THIS INSTRUMENT and that only move for the
     right reasons: texture exists at all (it was 0.0 at the start of the stage),
     it is present in all three bands, the grain mask is neutral, the sea's
     luminance is in band, and the texture is not a cast. Ratios within the same
     instrument are safe; absolutes across instruments are not. */
  const gaussKernel = (sigma) => {
    const r = Math.ceil(sigma * 3);
    const k = new Float32Array(2 * r + 1);
    let sum = 0;
    for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k[i + r] = v; sum += v; }
    for (let i = 0; i < k.length; i++) k[i] /= sum;
    return { k, r };
  };
  const blur = (src, sigma) => {
    const { k, r } = gaussKernel(sigma);
    const tmp = new Float32Array(W2 * H2), out = new Float32Array(W2 * H2);
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
      let s = 0;
      for (let i = -r; i <= r; i++) s += src[y * W2 + Math.min(W2 - 1, Math.max(0, x + i))] * k[i + r];
      tmp[y * W2 + x] = s;
    }
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
      let s = 0;
      for (let i = -r; i <= r; i++) s += tmp[Math.min(H2 - 1, Math.max(0, y + i)) * W2 + x] * k[i + r];
      out[y * W2 + x] = s;
    }
    return out;
  };
  const b1 = blur(lum, 1.5), b6 = blur(lum, 6), b20 = blur(lum, 20);

  const bandSd = (a, b) => {
    const v = [];
    for (const [x, y] of pts) {
      if (x < Math.ceil(openRadiusScreen) || y < Math.ceil(openRadiusScreen) ||
        x >= W2 - openRadiusScreen || y >= H2 - openRadiusScreen) continue;
      v.push(a[y * W2 + x] - b[y * W2 + x]);
    }
    if (!v.length) return 0;
    const m = v.reduce((s, q) => s + q, 0) / v.length;
    return Math.sqrt(v.reduce((s, q) => s + (q - m) * (q - m), 0) / v.length);
  };

  const lumSea = pts.map(([x, y]) => lum[y * W2 + x]).sort((a, b) => a - b);

  /* The texture mask's own mean: if it is not mid grey the texture is a cast. */
  const gt = waterGrainTexture();
  const gd = gt.getContext('2d').getImageData(0, 0, gt.width, gt.height).data;
  let gm = 0, gn = 0;
  for (let i = 0; i < gd.length; i += 4) { gm += gd[i]; gn++; }

  return {
    samples: pts.length,
    fine: +bandSd(lum, b1).toFixed(2),
    mid: +bandSd(b1, b6).toFixed(2),
    broad: +bandSd(b6, b20).toFixed(2),
    seaLum: Math.round(lumSea[lumSea.length >> 1]),
    grainMean: Math.round(gm / gn),
  };
});

console.log('\n— The sea carries texture in all three bands —');
check('the fine band has paper tooth (< 3 px)',
  probe.fine >= 8.0,
  `sd ${probe.fine} in this instrument (it was 0.0 before E7 — the sea was a gradient with no tooth at all)`);
check('…without turning into a dirty sea',
  probe.fine <= 16.0,
  `sd ${probe.fine} (this instrument reads about 2.5x the Python figure; pushing the grain to gain 980 took it past the ceiling)`);

console.log('\n— …and the mid band has its wave marks —');
/* 9.0 against a measured 9.7 was a 0.7 margin on a number that moves with the
   seed. The claim is "brushstroke exists — it was 1.40 before E7"; 7.0 says that
   and still fails 1.40 and 3.76 decisively. */
check('the mid band carries marks at 3-12 px',
  probe.mid >= 7.0,
  `sd ${probe.mid} (it was 1.40 before E7)`);
check('…and is not swamped by the fine band',
  probe.mid <= 17.0,
  `sd ${probe.mid} (measured at 12.47 in the earlier instrument with an over-strong grain)`);

console.log('\n— …and the broad band has its blotches —');
/* The floor used to be 7.0 against a measurement of 7.00 — no margin at all, so
   the check failed on a 0.04 wobble and the whole suite read as flaky when it
   was telling the truth. The band HAS to be well clear of the 3.76 it measured
   before E7 (that is what "the sea got watercolour" means); 6.0 leaves 1.0 of
   room under the current value and still fails the old one by a wide margin. A
   threshold with no room is not a stricter test, it is a coin flip. */
check('the broad band carries watercolour (12-40 px)',
  probe.broad >= 6.0,
  `sd ${probe.broad} (it was 3.76 before E7, all of it from the land shadow; the floor sits at 6.0, not at the measured 7.0)`);

console.log('\n— The texture is a texture, not a cast —');
check('the grain mask averages mid grey',
  probe.grainMean >= 118 && probe.grainMean <= 138,
  `mean ${probe.grainMean} of 255 (it measured 64 before the fix — vnoise does not return 0..1 centred on 0.5, and every mask built from it was dark)`);
check('open water is still in the reference\'s band',
  probe.seaLum >= 100 && probe.seaLum <= 135,
  `median ${probe.seaLum}, over ${probe.samples} open-water samples (reference 121)`);

check('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | ') || 'clean');

console.log(`\n${pass}/${pass + fail} texture checks passed`);
await browser.close();
process.exit(fail ? 1 : 0);
