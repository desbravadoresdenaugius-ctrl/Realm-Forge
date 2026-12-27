/* RealmForge — terrain
   Water painting and coastal shading.
   Spliced into index.html by tools/build.py; do not edit the built file. */

/* ---------- water ---------- */
/* ---------- the shallow shelf -----------------------------------------------
   Looked at from close up, the reference's coast is not outlined in ink: it is
   a band of deeper-water colour that follows the shore for 10-30 px and is
   ragged along both edges. Measured with the same probe the suite uses (step
   seaward, find how far the colour is darker than open sea), the reference has
   ink depth p75 = 10 px and 29% of samples at 6 px or more; the shaded bands
   along its coasts are what those numbers are picking up.

   So this draws a shelf, not a hatch: a ring of `waterDeep` around every coast,
   built from the land mask itself so it follows every bay, with the width
   varying along the shore. Drawn onto the WATER layer, before the land is
   painted over it, so it can never bleed onto land.

   Cost is the reason this is a coarse grid with two lifts: a per-pixel distance
   transform over 1600x1000 would be 1.6 M iterations in JS on every generate. */
function paintShelf(){
  const st = activeStyle();
  // STEP 6, not 4: the transform is O(cells x passes) and at 4 px it cost
  // 200 ms per generation even with the fbm lattice. At 6 the grid is 267x167,
  // and the upscale blur hides the coarser quantisation completely.
  const STEP = 6;
  const nx = Math.ceil(W/STEP), ny = Math.ceil(H/STEP);
  // distance (in grid cells) from each sea cell to the nearest land
  const D = new Float32Array(nx*ny).fill(255);
  for(let gy=0;gy<ny;gy++) for(let gx=0;gx<nx;gx++){
    if(isLand(gx*STEP, gy*STEP)) D[gy*nx+gx] = 0;
  }
  // chamfer passes: cheap, and the grid quantisation is hidden by the blur
  for(let pass=0;pass<1;pass++){
    for(let gy=0;gy<ny;gy++) for(let gx=0;gx<nx;gx++){
      const i = gy*nx+gx;
      if(D[i]===0) continue;
      let m = D[i];
      if(gx>0) m = Math.min(m, D[i-1]+1);
      if(gy>0) m = Math.min(m, D[i-nx]+1);
      if(gx<nx-1) m = Math.min(m, D[i+1]+1);
      if(gy<ny-1) m = Math.min(m, D[i+nx]+1);
      D[i] = m;
    }
    for(let gy=ny-1;gy>=0;gy--) for(let gx=nx-1;gx>=0;gx--){
      const i = gy*nx+gx;
      if(D[i]===0) continue;
      let m = D[i];
      if(gx>0) m = Math.min(m, D[i-1]+1);
      if(gy>0) m = Math.min(m, D[i-nx]+1);
      if(gx<nx-1) m = Math.min(m, D[i+1]+1);
      if(gy<ny-1) m = Math.min(m, D[i+nx]+1);
      D[i] = m;
    }
  }
  // the width wanders along the shore: a shelf of constant width reads as a
  // stroke; the reference's wanders between roughly 1 and 3 brush widths.
  //
  // The wander is precomputed on a coarse lattice and interpolated. Calling fbm()
  // once per grid cell cost 244 ms per generation (measured: 1058 ms with the
  // shelf, 814 without), which was enough to push the test battery into
  // timeouts further down the line — two suites started failing intermittently
  // on the same afternoon. On an 8-cell lattice the fbm calls drop by 64x and
  // the result is indistinguishable at this scale, because the lattice is
  // smoother than the blur that follows it.
  const LAT = 8, lx = Math.ceil(nx/LAT)+2, ly = Math.ceil(ny/LAT)+2;
  const lattice = new Float32Array(lx*ly);
  for(let j=0;j<ly;j++) for(let i=0;i<lx;i++) lattice[j*lx+i] = 22 + 28*fbm(i*LAT*0.045, j*LAT*0.045, 3);
  const wanderAt = (gx, gy) => {
    const fx = gx/LAT, fy = gy/LAT;
    const i0 = Math.floor(fx), j0 = Math.floor(fy);
    const tx = fx-i0, ty = fy-j0;
    const a = lattice[j0*lx+i0], b = lattice[j0*lx+i0+1];
    const c = lattice[(j0+1)*lx+i0], d2 = lattice[(j0+1)*lx+i0+1];
    const sx = tx*tx*(3-2*tx), sy = ty*ty*(3-2*ty);
    return (a + (b-a)*sx) + ((c + (d2-c)*sx) - (a + (b-a)*sx))*sy;
  };
  const c = makeCanvas(nx, ny), g = c.getContext('2d');
  const img = g.createImageData(nx, ny);
  const deepHex = (st.waterDeep || '#1b3a4b').replace('#', '');
  const deepR = parseInt(deepHex.slice(0, 2), 16) || 0;
  const deepG = parseInt(deepHex.slice(2, 4), 16) || 0;
  const deepB = parseInt(deepHex.slice(4, 6), 16) || 0;
  for(let gy=0;gy<ny;gy++) for(let gx=0;gx<nx;gx++){
    const i = gy*nx+gx, d = D[i]*STEP;              // back to pixels
    if(d<=0 || d>90) continue;
    const wander = wanderAt(gx, gy);
    const t = d / wander;
    if(t >= 1) continue;
    // strongest at the shore, fading out: a solid disc of colour, not a
    // gradient to transparent (a gradient to rgba(0,0,0,0) fades through black)
    const a = Math.round(255 * (1-t) * 0.20);
    img.data[i*4]   = deepR;
    img.data[i*4+1] = deepG;
    img.data[i*4+2] = deepB;
    img.data[i*4+3] = a;
  }
  g.putImageData(img,0,0);
  waterCtx.save();
  waterCtx.imageSmoothingEnabled = true;
  if('imageSmoothingQuality' in waterCtx) waterCtx.imageSmoothingQuality = 'high';
  waterCtx.globalAlpha = 0.60;
  waterCtx.drawImage(c, 0, 0, W, H);
  waterCtx.restore();
}
/* The broad wash: a noise field at 1/16 resolution, scaled up with smoothing.
   This is the difference between a wash and a disc — a disc has an edge you can
   point at, and a wash has a tide. Cost is one small ImageData and one scaled
   drawImage, per generation. */
function paintWashField(){
  const GW = Math.ceil(W/16), GH = Math.ceil(H/16);
  /* fbm2, like vnoise, does NOT return a field centred on 0.5. Measured over the
     100x63 field this wash actually uses: min 0.099, max 0.497, mean 0.232. So
     `(n - 0.5) * 3.2` was negative in every single pixel and the clamp turned the
     whole mask to alpha 0 — the wash was attached to paintWater and drew nothing,
     which is why three rounds of raising its alphas moved the broad band by 0.00
     and why the magenta probe never appeared. (The same mistake as the grain tile,
     in the same function, from the same assumption.)
     The field is normalised to its own measured range instead, so the wash spans
     "no ink" to "full ink" across the sea, centred on the field's mean. */
  const FB_MEAN = 0.232, FB_MIN = 0.099, FB_MAX = 0.497;
  const norm = (n) => (n - FB_MIN) / (FB_MAX - FB_MIN);   // 0..1 over the field
  const tint = (seedX, seedY, freq, rgb, alpha) => {
    const c = makeCanvas(GW, GH), g = c.getContext('2d');
    const img = g.createImageData(GW, GH), d = img.data;
    for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){
      const n = fbm2(x*freq+seedX, y*freq+seedY, 3);
      const o = (y*GW+x)*4;
      d[o] = rgb[0]; d[o+1] = rgb[1]; d[o+2] = rgb[2];
      // full strength above the field's mean, nothing below it: one flat side is
      // what lets the pale wash read as watercolour LIFTING where the dark one
      // does not, instead of the two cancelling.
      d[o+3] = Math.round(Math.max(0, norm(n) - 0.5) * 2 * alpha);
    }
    g.putImageData(img,0,0);
    return c;
  };
  const up = makeCanvas(W,H), ug = up.getContext('2d');
  ug.imageSmoothingEnabled = true; ug.imageSmoothingQuality = 'high';
  // a deep tide and, over it, a pale one from a different field — one field
  // alone reads as a single blob, and the two together are what a wash does
  // The two washes have to be laid UNDOCTORED (darker in some places, paler in
  // others), not stacked. Measured: two counters that nearly cancel — dark ink
  // and pale ink at equal strength — leave the BROAD band at 4.49 and moving both
  // their alphas by 36% changes it by 0.00, because each cancels what the other
  // added. The broad band needs tonal VARIATION, so the pale wash is now only
  // half the strength of the dark one: the field leans dark-or-pale rather than
  // dark-then-pale, and the sea gets blotches instead of a uniform tint.
  ug.drawImage(tint(0, 0, 0.055, [18,46,52], 190), 0, 0, W, H);
  ug.drawImage(tint(31.7, 11.3, 0.075, [214,236,232], 110), 0, 0, W, H);
  waterCtx.drawImage(up, 0, 0);
}

/* Paper grain: correlated noise in a 256x256 tile.
   `vnoise` lives in land.js; it is a function declaration, so it is hoisted and
   callable from terrain.js even though that file is spliced in first. The noise
   is deliberately NOT per-pixel random: two octaves at 0.55 and 1.70 cells per
   pixel give structure over two or three pixels, which reads as the tooth of
   the paper. White noise at the same amplitude measured 2.6-3.4 at every window
   size in E1a and read as dirt on the water. */
let waterGrainCache = null;
// measured on the tile itself, see the comment at the point of use
const GRAIN_MEAN = 0.25, GRAIN_GAIN = 700;
function waterGrainTexture(){
  if(waterGrainCache) return waterGrainCache;
  const N = 384, c = makeCanvas(N,N), g = c.getContext('2d');
  const img = g.createImageData(N,N), d = img.data;
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){
    // 4 octaves on a CONTINUOUS domain, and the tile is sampled from a domain
    // much larger than itself (TILE_DOMAIN). Two octaves of `vnoise` at 0.55 and
    // 1.70 gave a visible checkerboard: vnoise interpolates between integer
    // lattice points, so at those frequencies the lattice is 2-6 px and the
    // trilinear smoothstep makes it read as a grid, which at 55% overlay on a
    // flat sea was unmistakable. Adding octaves and jittering each one's origin
    // hides the lattice; the larger domain keeps the tile from repeating.
    // FREQUENCY, measured. The first attempt used 0.03-0.29 cells/px and the fine
    // band FELL from 2.8 to 1.2: at those frequencies every octave is broader than
    // 3 px, so the texture moved into the broad band and the fine band got nothing.
    // Grain at 2-3 px needs the top octave around 0.6-0.9 cells/px; the lowest one
    // then sits near 0.1, which is what gives the fine band its teeth without a
    // visible lattice. Lattice is hidden by the per-octave origin jitter.
    // THREE octaves starting higher, measured. With a base of 0.105 and four
    // octaves the lowest one had a wavelength near 9 px — right in the 3-12 px
    // band — and it drove the mid band to 11.59 against the reference's 6.28
    // while the fine band was already correct. Starting at 0.18 and growing by
    // 2.0 puts every octave at 5.5 px or finer: 0.18 / 0.36 / 0.72, wavelengths
    // 5.5 / 2.8 / 1.4 px. Nothing in the grain is broad enough to pollute the
    // wave-mark band any more.
    let n = 0, amp = 0.5, f = 0.18, norm = 0;
    for(let o=0;o<3;o++){
      n += vnoise(x*f + o*17.31, y*f + o*7.77) * amp;
      norm += amp; amp *= 0.55; f *= 2.0;
    }
    n /= norm;
    // `vnoise` does NOT return 0..1 centred on 0.5 — measured on a 384x384 tile
    // its output spans roughly 0.03..0.46, mean 0.25, so every mask built from it
    // is dark and darkens whatever it touches. (That is what took the sea from
    // luminance 105 to 75 while the texture was barely visible.) The texture is
    // built from the DEVIATION from its own mean, which makes the mean exactly
    // mid grey and leaves the colour alone.
    const v = Math.round(128 + (n - GRAIN_MEAN) * GRAIN_GAIN);
    const o = (y*N+x)*4;
    d[o] = d[o+1] = d[o+2] = Math.max(0, Math.min(255, v));
    d[o+3] = 255;
  }
  g.putImageData(img,0,0);
  waterGrainCache = c;
  return c;
}

function paintWater(){
  const st = activeStyle();
  const grad = waterCtx.createLinearGradient(0,0,W,H);
  grad.addColorStop(0,st.waterTop); grad.addColorStop(.55,st.waterBot); grad.addColorStop(1,st.waterDeep);
  waterCtx.fillStyle=grad; waterCtx.fillRect(0,0,W,H);
  // The wash goes straight after the gradient and before anything else: it IS the
  // sea's colour, a wash over paper, and every later pass (waves, grain, vignette)
  // sits on top of it. It was written in E7 and never called — measured
  // afterwards, the function was dead code and three rounds of tuning its alphas
  // moved the broad band by exactly 0.00 because nothing was drawing it.
  paintWashField();
  // E1a — the sea is not a flat fill.
  //
  // The measurement that matters is taken on the rendered map, in 24 px windows
  // that fall entirely on open water: it was 1.0, and the hero reference (which,
  // it turns out, this generator drew) is 0.9. So the target is not "as much
  // grain as a painted map" — no painted map has any. The target is to leave
  // the flat-fill regime without turning the sea into noise.
  //
  // What the hero's sea actually has, looked at closely: broad tonal patches
  // (a wash, not speckle), a few flecks, and sparse wave marks. Not dense grain.
  // That is what this draws: 44 large tonal patches of the water colours, a
  // light speck field, and the wave strokes kept sparse.
  const r = mulberry32(42);
  const st2 = activeStyle();
  const wash = [st2.waterTop, st2.waterBot, st2.waterDeep];
  // E6 — 44 pale discs at 5-10% gave the sea a local deviation of 1.8 in a 24 px
  // window; the reference's sea is 12.3 at the same size, and the E1a note above
  // is right that it is not grain. What it is, measured off the reference, is
  // BLOTCHES: patches tens of pixels across whose tone varies by a real step.
  // So: more discs, bigger, and with an alpha that actually moves the colour,
  // laid over the same gradient. The gradient itself also gains a second,
  // perpendicular axis below, so no two stretches of open sea are the same
  // weight.
  for(let i=0;i<150;i++){
    const x=r()*W, y=r()*H, rad=50+r()*220;
    // solid disc at low alpha, never a gradient to transparent: a gradient whose
    // far end is rgba(0,0,0,0) fades through black and darkens the whole sea
    waterCtx.fillStyle = wash[Math.floor(r()*wash.length)];
    waterCtx.globalAlpha = .07 + r()*.13;
    waterCtx.beginPath(); waterCtx.arc(x,y,rad,0,7); waterCtx.fill();
  }
  // A second axis: a broad horizontal tint that crosses the vertical gradient,
  // so a patch of open sea is cooler on one side of the sheet than the other.
  // This is what a wash does when the sheet is laid flat, and it is cheap.
  const gx = waterCtx.createLinearGradient(0, 0, W, 0);
  gx.addColorStop(0, 'rgba(20,50,58,0.10)');
  gx.addColorStop(.5, 'rgba(20,50,58,0.00)');
  gx.addColorStop(1, 'rgba(255,250,235,0.06)');
  waterCtx.fillStyle = gx; waterCtx.fillRect(0,0,W,H);
  waterCtx.globalAlpha=1;
  // No speck field. It was tried and it read as dirt on the water: measured, it
  // put the sea at 2.6-3.4 local deviation at every window size from 12 to 96 px
  // — white noise, scale-invariant — while the reference sea is 0.7-1.2 at the
  // same sizes. A painted sea is not grainy; it is smooth with MARKS on it.
  // Grain on open water is a smear, and the eye reads it as a dirty scan.
  // The waves are the sea's hand. They are what makes open water read as water
  // and not as a gradient, and the reference has them sparse, varied in length,
  // and sometimes doubled in a broken line. Counted: 0.9 waves per 10 000 px².
  // Slightly more here, in groups, so a stretch of open sea is never bare.
  // The wave marks are the MID band's only honest source. Measured: with the
  // grain alone the 3-12 px band sits at 8.2 against the reference's 6.28, and
  // switching the waves off entirely changes the number by 0.00 — the marks were
  // so short and so faint that the band could not see them, so all of the mid
  // band was the grain's own spill. Grain cannot be pushed into the fine band
  // without spilling (it is noise: its spectrum is flat), so the mid band has to
  // come from drawn marks. Longer (8-20 px), a little heavier (1.2 px) and
  // denser, which is what the reference's zoom shows: short curved dashes, often
  // doubled, that read at 1:1 without looking like decoration.
  waterCtx.strokeStyle='#ffffff'; waterCtx.lineWidth=1.2;
  const waves = Math.round(W*H/7000);
  for(let i=0;i<waves;i++){
    const gx = r()*W, gy = r()*H;
    const n = 1 + Math.floor(r()*3);              // a broken line, not one stroke
    for(let k=0;k<n;k++){
      const x = gx + (r()-.5)*40, y = gy + (r()-.5)*20;
      const l = 8 + r()*12;                        // 8-20 px: inside 3-12 px band and just past it
      waterCtx.globalAlpha = .10 + r()*.12;
      waterCtx.beginPath();
      waterCtx.moveTo(x,y);
      waterCtx.quadraticCurveTo(x+l*0.5, y-2.2-r()*2, x+l, y);
      waterCtx.stroke();
    }
  }
  waterCtx.globalAlpha=1;
  // 3. FINE — paper grain: correlated noise, not speckle, laid with `overlay` so
  //    a mid grey leaves the colour untouched and only the texture shows.
  //    Amplitude and correlation were both measured; see waterGrainTexture().
  waterCtx.save();
  // `soft-light`, not `overlay`. Overlay is asymmetric about mid grey and the
  // asymmetry bites hardest on a dark base: measured, the sea lost 21 levels of
  // luminance (105 -> 75) before the texture was even visible, because on a value
  // near 0.4 the darkening half of overlay is stronger than the lightening half.
  // Soft-light is the symmetric one: same texture, no cast.
  waterCtx.globalCompositeOperation = 'soft-light';
  waterCtx.globalAlpha = 0.60;
  waterCtx.fillStyle = waterCtx.createPattern(waterGrainTexture(), 'repeat');
  waterCtx.fillRect(0,0,W,H);
  waterCtx.restore();
  // E6 — the vignette was the single biggest darkener on the sheet. A black
  // 0.28 corner wash took the sea's own median from 117 to 94 before the land
  // was even drawn, on top of a palette that was already too dark. It stays,
  // because a sheet does darken at the edges, but lighter (0.16) and mixed from
  // the deep water colour instead of black, so it darkens TOWARDS the map's own
  // shadow rather than towards a hole.
  const vg = waterCtx.createRadialGradient(W/2,H/2,H*.35,W/2,H/2,W*.75);
  vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(10,26,30,.16)');
  waterCtx.fillStyle=vg; waterCtx.fillRect(0,0,W,H);
}

