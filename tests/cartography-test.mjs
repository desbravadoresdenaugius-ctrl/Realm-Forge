/* cartography-test — the sheet, the frame and the rose, measured against the
   reference the way the rest of the E stage is.

   Why this file exists: E1a, E1b, E1c, E0.5 and E2 were all measured against the
   project's own output, because tools/make_hero.py overwrote assets/hero-map.jpg
   and that file had been the reference. Everything in this stage is now measured
   against assets/reference-map.jpg, and the numbers that shaped E3 and E4 are
   pinned here so a later change cannot quietly undo them.

   What is measured, and why each one is the right measurement:

     1. the paper margin. The reference keeps a band of bare paper between the
        image edge and the chart: luminance rising to ~180 and colour
        rgb(214,176,117). The generated map had NO margin — the outer 8 px were
        near-black and the sea started at the edge. The check is the width of the
        band and its lightness, in both, at the same proportions.
     2. the frame rules. A dark rule sits at the inner edge of that band
        (luminance drops to 57 at 34 px on the reference). Without it the paper
        is a mat, not a frame.
     3. the rose. Measured as the share of its box that reads as gold
        (r>g+8>b+8, light) and the spread of luminance in that box: the reference
        is 15.0% gold with sd 47.3. A cream disc with a red lozenge — what this
        used to draw — came out at 0.4% gold and sd 13.3, which is how the old
        compass failed to read as a compass at all.
     4. the rose's size. The reference's rose spans ~20% of the sheet. Ours is
        drawn from that ratio; the check holds it within a few points.
     5. the rhumb web. Lines radiate from the rose across the chart and stop at
        the paper: measured as extra strokes in open water far from the rose,
        and as NOTHING on the margin itself — the first version drew the web
        straight across the border.

   Run: node tests/cartography-test.mjs   (needs a server on 8001)
*/
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:8001/index.html';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

let pass = 0, fail = 0;
const check = (name, ok, extra = '') => {
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
};
const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

await page.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(900);
await page.evaluate(() => openEditor('fantasy'));
await page.waitForTimeout(800);

/* Reads the rendered sheet back as pixel statistics. Everything below measures
   the OUTPUT, not the code: a frame that is computed but clipped away, or a rose
   drawn under the water layer, would pass a code check and fail a person. */
const probe = await page.evaluate(() => {
  S.silent = true;
  /* The frame is optional and the default is none (2026-11-23: "a moldura ainda
     continua fixa, deve ser opcional"). This suite is about the sheet WITH a
     frame — the paper band, the rule, the rose — so it asks for one, the way a
     person would in the Scene tab. Without this line the suite measured an
     unframed map and reported the absence of a frame it had just turned off. */
  setFrame('gold');
  generateWorld(8811, { silent: true });
  document.getElementById('mapName').value = 'The Shattered Coast';
  render();
  const cv = makeCanvas(1400, 900), g = cv.getContext('2d');
  render(g, 1400, 900);
  const d = g.getImageData(0, 0, 1400, 900).data;
  const W = 1400, H = 900;
  const lum = (x, y) => {
    const i = (y * W + x) * 4;
    return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  };
  const rgb = (x, y) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const m = frameMetrics(W, H);

  /* ---- 1. the paper margin --------------------------------------------- */
  // the band is measured where the chart is not: down the left edge at mid height
  const colLum = [];
  for (let x = 0; x < m.x0 + 4; x++) colLum.push(lum(x, H >> 1));
  const outer = (colLum[1] + colLum[2] + colLum[3]) / 3;
  // the lip: the paper between the rule and the chart. Reading it at `paper - 3`
  // measured the middle of the band, which is paper; the thing worth checking is
  // that there is STILL paper after the dark rule, because the first version had
  // the sea there.
  const inner = (colLum[m.x0 - 2] + colLum[m.x0 - 1]) / 2;
  const bandPx = m.paper / Math.min(W, H);

  /* ---- 2. the rule at the inner edge ----------------------------------- */
  // scan across the boundary looking for the darkest row of the transition
  let ruleMin = 255;
  for (let x = Math.max(0, m.paper - 6); x < m.x0 + 2; x++)
    ruleMin = Math.min(ruleMin, lum(x, H >> 1));

  /* ---- 3 and 4. the rose ----------------------------------------------- */
  // The rose is movable now, so the box follows the live state rather than a
  // hard-coded corner of the sheet: measuring at 0.74/0.68 after the default
  // moved to 0.72/0.66 shifted the box off the rose and deflated its gold share
  // from 16.6% to 13.9% without anything about the rose changing.
  const cstate = compassState();
  const cx = Math.round(W * cstate.x), cy = Math.round(H * cstate.y);
  const r = Math.round(W * cstate.r);
  const rx0 = Math.max(0, cx - r), ry0 = Math.max(0, cy - r);
  const rw = Math.min(W - rx0, r * 2), rh = Math.min(H - ry0, r * 2);
  let gold = 0, n = 0, sum = 0, sum2 = 0;
  for (let y = ry0; y < ry0 + rh; y++) for (let x = rx0; x < rx0 + rw; x++) {
    const [R, G, B] = rgb(x, y);
    const l = 0.299 * R + 0.587 * G + 0.114 * B;
    if (R > G + 8 && G > B + 8 && l > 110) gold++;
    sum += l; sum2 += l * l; n++;
  }
  const goldPct = 100 * gold / n;
  const roseSd = Math.sqrt(sum2 / n - (sum / n) ** 2);

  /* ---- 5. the rhumb web, and that it stops at the paper ----------------- */
  // strokes in open water far from the rose: count pixels that differ from the
  // local water tone along a horizontal line well above the rose
  const waterRow = Math.round(H * 0.30);
  let strokes = 0;
  for (let x = Math.round(W * 0.80); x < Math.round(W * 0.94); x++) {
    const l = lum(x, waterRow);
    const ref = lum(x, waterRow - 6);
    if (Math.abs(l - ref) > 5) strokes++;
  }
  // and the margin must be clean: the same scan across the paper band
  let marginStrokes = 0;
  for (let y = 4; y < m.paper - 2; y++) {
    const l = lum(W >> 1, y);
    if (l < 90) marginStrokes++;
  }

  return {
    paperPx: m.paper, bandPct: +(100 * bandPx).toFixed(1), outer: Math.round(outer),
    inner: Math.round(inner), ruleMin: Math.round(ruleMin),
    goldPct: +goldPct.toFixed(1), roseSd: +roseSd.toFixed(1),
    rosePctOfWidth: +(200 * r / W).toFixed(1),
    strokes, marginStrokes,
    title: !!document.getElementById('mapName').value,
    fold: (() => {
      /* ---- 6. the fold is a fold, not a ruled line (D7) ------------------- */
      // The aged sheet is a texture over a full map: elevation, labels, fences.
      // Measuring the aged render alone, the column average still swings ±5
      // levels on flat paper with NO fold at all, and the first version of this
      // check called that swing a lit face. So the probe renders the sheet twice
      // — aged and plain — and subtracts. What survives is the overlay and
      // nothing else, which is exactly the thing under test.
      //
      // Reading the difference curve, the two versions are fingerprints:
      //   old pen line  : -10, -10, +6    three columns and silence around them
      //   v2 asymetric  : -1 .. -9 over 15 px, then +8 .. 0 over 13 px
      // So the checks are WIDTH and SHAPE, not global contrast: a ruled line has
      // plenty of contrast. It just has it all in one place.
      const shot = (aged) => {
        S.aged = aged; generateWorld(8811, { silent: true });
        const cv = makeCanvas(1400, 900), cg = cv.getContext('2d');
        render(cg, 1400, 900);
        const x0 = Math.round(1400 * 0.33), bw = 61;
        const band = cg.getImageData(x0 - 30, Math.round(900 * 0.22), bw, Math.round(900 * 0.78) - Math.round(900 * 0.22)).data;
        const cols = [];
        for (let dx = 0; dx < bw; dx++) {
          let s = 0, n = 0;
          for (let y = 0; y < Math.round(900 * 0.78) - Math.round(900 * 0.22); y += 2) {
            const i = (y * bw + dx) * 4;
            s += 0.299 * band[i] + 0.587 * band[i + 1] + 0.114 * band[i + 2]; n++;
          }
          cols.push(s / n);
        }
        return cols;
      };
      const aged = shot(true), plain = shot(false);
      S.aged = true;
      const diff = aged.map((v, i) => +(v - plain[i]).toFixed(2));
      const crease = diff.indexOf(Math.min(...diff));    // darkest column = the crease
      const lit = diff.indexOf(Math.max(...diff));       // lightest = the lit face
      // The far field is NOT zero: the multiply and the vignette sit a level apart
      // at the two ends of the band, so every threshold is relative to the LOCAL
      // baseline, never to 0. (Twice this probe was wrong because a signed value
      // went into a one-sided comparison: diff[crease]*0.15 is -1.34, not +1.34.)
      const near = (diff[0] + diff[diff.length - 1]) / 2;
      const amplitude = near - diff[crease];             // positive: how deep it gets
      // reach of the shading: consecutive columns left of the crease that are
      // still a full level below the far-field baseline
      let shadeReach = 0;
      for (let i = crease - 1; i >= 0; i--) {
        if (diff[i] > near - 1.0) break;
        shadeReach = crease - i;
      }
      // reach of the light: columns right of the peak still above baseline + 0.5
      let lightReach = 0;
      for (let i = lit + 1; i < diff.length; i++) {
        if (diff[i] < near + 0.5) break;
        lightReach = i - lit;
      }
      return {
        creaseDx: crease - 30, litDx: lit - 30,
        crease: diff[crease], lit: diff[lit],
        amplitude: +amplitude.toFixed(2),
        shadeReach, lightReach,
      };
    })(),
  };
});

console.log('\n— The sheet —');
check('there is a band of bare paper around the chart',
  probe.paperPx >= 24 && probe.bandPct >= 2.5,
  `${probe.paperPx} px = ${probe.bandPct}% of the short side (reference: 32 px at 1408 wide = 2.3%)`);
check('…and it is bright paper, not the sea running to the edge',
  probe.outer > 150 && probe.inner > 110,
  `outer lum ${probe.outer}, inner ${probe.inner} (reference: 253 at the edge, 180 inside)`);
check('…with a dark rule at its inner edge',
  probe.ruleMin < 110, `darkest lum across the boundary ${probe.ruleMin} (reference: 57)`);

console.log('\n— The rose —');
check('the rose reads as gold, not as a cream disc',
  probe.goldPct >= 10,
  `${probe.goldPct}% of its box is gold (reference 15.0%; a cream disc measured 0.4%)`);
check('…and has the tonal spread of an engraved star',
  probe.roseSd >= 30,
  `sd ${probe.roseSd} (reference 47.3; a cream disc measured 13.3)`);
check('…at the reference scale',
  probe.rosePctOfWidth >= 16 && probe.rosePctOfWidth <= 24,
  `${probe.rosePctOfWidth}% of the sheet width (reference ~20%)`);

console.log('\n— The rhumb web —');
check('rhumb lines cross the open water', probe.strokes >= 8, `${probe.strokes} stroke pixels`);
check('…and none of them are on the paper margin', probe.marginStrokes === 0,
  `${probe.marginStrokes} dark pixels in the band`);

console.log('\n— The cartouche —');
const cart = await page.evaluate(() => {
  const cv = makeCanvas(700, 450), g = cv.getContext('2d');
  render(g, 700, 450);
  const d = g.getImageData(0, 0, 700, 450).data;
  // the plate sits low and centred; look for a bright plate there
  let bright = 0, n = 0;
  const y0 = Math.round(450 * 0.84), y1 = Math.round(450 * 0.96);
  for (let y = y0; y < y1; y++) for (let x = 250; x < 450; x++) {
    const i = (y * 700 + x) * 4;
    if (d[i] > 200 && d[i + 1] > 190) bright++;
    n++;
  }
  return { pct: +(100 * bright / n).toFixed(1) };
});
check('the name sits on a plate, not bare on the map', cart.pct > 20,
  `${cart.pct}% of the plate area is paper-bright`);

console.log('\n— The fold —');
check('one face of the fold is shaded and the other catches the light',
  probe.fold.crease < -4 && probe.fold.lit > 4 && probe.fold.litDx > probe.fold.creaseDx,
  `the aged overlay runs ${probe.fold.crease} at its darkest (x ${probe.fold.creaseDx}) and ` +
  `${probe.fold.lit > 0 ? '+' : ''}${probe.fold.lit} at its lightest (x ${probe.fold.litDx}) — ` +
  `measured against the same sheet un-aged, so the map's own relief cancels out`);
check('…the shading ramps over a distance instead of landing as a ruled line',
  probe.fold.shadeReach >= 8,
  `still ${probe.fold.amplitude} levels down at the crease, and a level or more below baseline ` +
  `for ${probe.fold.shadeReach} px to its left ` +
  `(the old 2 px pen line measured 0 px — nothing outside the stroke)`);
check('…and the lit face decays away instead of stopping dead',
  probe.fold.lightReach >= 6,
  `above baseline for ${probe.fold.lightReach} px past the crease ` +
  `(the old cream thread was gone within 3)`);

check('no console or page errors', errors.length === 0, errors.slice(0, 2).join(' | ') || 'clean');

await browser.close();
console.log(`\n${pass}/${pass + fail} cartography checks passed`);
process.exit(fail ? 1 : 0);
