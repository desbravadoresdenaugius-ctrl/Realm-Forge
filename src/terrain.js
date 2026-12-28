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
  const atlas = (typeof activeAtlasPreset === 'function') ? activeAtlasPreset() : null;
  const rippleStyle = (atlas && atlas.rippleStyle) || 'classic';
  // Use finer grid for engraved wave contours so concentric rings stay crisp instead of blurring
  const STEP = rippleStyle === 'engraved' ? 4 : 6;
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
  for(let j=0;j<ly;j++) for(let i=0;i<lx;i++) lattice[j*lx+i] = 22 + 28*fbm(i*LAT*0.045*(STEP/6), j*LAT*0.045*(STEP/6), 3);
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
  const parseHex = (h, fb) => {
    const clean = String(h || fb || '#1b3a4b').replace('#', '');
    return [parseInt(clean.slice(0,2),16)||0, parseInt(clean.slice(2,4),16)||0, parseInt(clean.slice(4,6),16)||0];
  };
  const [deepR, deepG, deepB] = parseHex(st.waterDeep, '#1b3a4b');

  if(rippleStyle === 'engraved'){
    // Aram-Qaru style: dark coastal occlusion + 5 crisp concentric engraved wave rings alternating dark sepia ink & pale etched highlight
    const [inR, inG, inB] = parseHex('#2e2418', '#2e2418');
    const hiR = 224, hiG = 208, hiB = 176;
    const ringCenters = [10, 23, 38, 55, 74];
    const ringAlphas  = [0.64, 0.50, 0.39, 0.28, 0.17];
    const hiCenters   = [16, 30, 46, 64];
    const hiAlphas    = [0.28, 0.22, 0.16, 0.10];
    for(let gy=0;gy<ny;gy++) for(let gx=0;gx<nx;gx++){
      const i = gy*nx+gx, d = D[i]*STEP;
      if(d<=0 || d>96) continue;
      const wob = (wanderAt(gx, gy) - 36) * 0.16;
      const dw = d + wob;
      let darkA = 0, lightA = 0;
      if(dw < 12){
        darkA = Math.max(darkA, (1 - dw/12) * 0.44);
      }
      for(let ri=0; ri<ringCenters.length; ri++){
        const distToRing = Math.abs(dw - ringCenters[ri]);
        const halfW = 2.6 + ri * 0.22;
        if(distToRing < halfW){
          const prof = 1 - distToRing / halfW;
          darkA = Math.max(darkA, Math.pow(prof, 1.45) * ringAlphas[ri]);
        }
      }
      for(let ri=0; ri<hiCenters.length; ri++){
        const distToHi = Math.abs(dw - hiCenters[ri]);
        const halfW = 2.2 + ri * 0.18;
        if(distToHi < halfW){
          const prof = 1 - distToHi / halfW;
          lightA = Math.max(lightA, Math.pow(prof, 1.5) * hiAlphas[ri]);
        }
      }
      if(darkA <= 0.002 && lightA <= 0.002) continue;
      if(darkA >= lightA){
        img.data[i*4]   = inR;
        img.data[i*4+1] = inG;
        img.data[i*4+2] = inB;
        img.data[i*4+3] = Math.round(Math.min(1, darkA) * 255);
      } else {
        img.data[i*4]   = hiR;
        img.data[i*4+1] = hiG;
        img.data[i*4+2] = hiB;
        img.data[i*4+3] = Math.round(Math.min(1, lightA) * 255);
      }
    }
    g.putImageData(img,0,0);
    waterCtx.save();
    waterCtx.imageSmoothingEnabled = true;
    if('imageSmoothingQuality' in waterCtx) waterCtx.imageSmoothingQuality = 'high';
    waterCtx.globalAlpha = 0.96;
    waterCtx.drawImage(c, 0, 0, W, H);
    waterCtx.restore();
    return;
  }

  if(rippleStyle === 'halo'){
    // Aldara style: crisp thin pale coastal halo hugging every coastline and islet
    const [inR, inG, inB] = parseHex(atlas.shelfInner || '#a2c2c6', '#a2c2c6');
    const [outR, outG, outB] = parseHex(atlas.shelfOuter || '#709096', '#709096');
    for(let gy=0;gy<ny;gy++) for(let gx=0;gx<nx;gx++){
      const i = gy*nx+gx, d = D[i]*STEP;
      if(d<=0 || d>58) continue;
      const w = wanderAt(gx, gy) * 0.56;
      const t = d / Math.max(12, w);
      if(t >= 1) continue;
      const mix = Math.min(1, t * 1.4);
      const ease = (1 - t);
      const a = ease * ease * 0.72 + (t < 0.22 ? (1 - t/0.22) * 0.28 : 0);
      img.data[i*4]   = Math.round(inR + (outR - inR) * mix);
      img.data[i*4+1] = Math.round(inG + (outG - inG) * mix);
      img.data[i*4+2] = Math.round(inB + (outB - inB) * mix);
      img.data[i*4+3] = Math.round(Math.min(1, a) * 255);
    }
    g.putImageData(img,0,0);
    waterCtx.save();
    waterCtx.imageSmoothingEnabled = true;
    if('imageSmoothingQuality' in waterCtx) waterCtx.imageSmoothingQuality = 'high';
    waterCtx.globalAlpha = 0.88;
    waterCtx.drawImage(c, 0, 0, W, H);
    waterCtx.restore();
    return;
  }

  if(rippleStyle === 'shelf'){
    // Eldoria / Macro Continental style: wide luminous 2-band turquoise continental shelf (#4a9da8 / #2c728f) fading into deep ocean
    const [inR, inG, inB] = parseHex(atlas.shelfInner || '#4a9da8', '#4a9da8');
    const [outR, outG, outB] = parseHex(atlas.shelfOuter || '#2c728f', '#2c728f');
    const glowR = Math.min(255, inR + 46), glowG = Math.min(255, inG + 44), glowB = Math.min(255, inB + 38);
    for(let gy=0;gy<ny;gy++) for(let gx=0;gx<nx;gx++){
      const i = gy*nx+gx, d = D[i]*STEP;
      if(d<=0 || d>190) continue;
      const wMax = wanderAt(gx, gy) * 2.65;
      const t = d / Math.max(30, wMax);
      if(t >= 1) continue;
      let r, gg, b, a;
      if(t < 0.16){
        // Bright aqua shoreline glow hugging beaches & islets
        const k = t / 0.16;
        r = Math.round(glowR + (inR - glowR) * k);
        gg = Math.round(glowG + (inG - glowG) * k);
        b = Math.round(glowB + (inB - glowB) * k);
        a = 0.90 - k * 0.08;
      } else if(t < 0.48){
        // Band 1: vivid shallow turquoise shelf (#4a9da8)
        const k = (t - 0.16) / 0.32;
        const cMix = k * 0.35;
        r = Math.round(inR + (outR - inR) * cMix);
        gg = Math.round(inG + (outG - inG) * cMix);
        b = Math.round(inB + (outB - inB) * cMix);
        a = 0.82 - k * 0.22;
      } else {
        // Band 2: broader outer coastal teal shelf (#2c728f) easing into deep sea
        const k = (t - 0.48) / 0.52;
        const cMix = Math.min(1, 0.35 + k * 0.65);
        r = Math.round(inR + (outR - inR) * cMix);
        gg = Math.round(inG + (outG - inG) * cMix);
        b = Math.round(inB + (outB - inB) * cMix);
        a = 0.60 * Math.pow(1 - k, 1.38);
      }
      img.data[i*4]   = r;
      img.data[i*4+1] = gg;
      img.data[i*4+2] = b;
      img.data[i*4+3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
    }
    g.putImageData(img,0,0);
    waterCtx.save();
    waterCtx.imageSmoothingEnabled = true;
    if('imageSmoothingQuality' in waterCtx) waterCtx.imageSmoothingQuality = 'high';
    waterCtx.globalAlpha = 0.92;
    waterCtx.drawImage(c, 0, 0, W, H);
    waterCtx.restore();
    return;
  }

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
function paintWashField(targetCtx){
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
  const ug = targetCtx || waterCtx;
  ug.save();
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
  ug.restore();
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
function _periodicVnoise(x, y, px, py, seed){
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const wrap = (v, p) => ((v % p) + p) % p;
  const h = (a, b) => {
    const wa = wrap(a, px), wb = wrap(b, py);
    let n = (wa * 374761393 + wb * 668265263 + seed * 1442695040) | 0;
    n = (n ^ (n >> 13)) * 1274126177 | 0;
    return ((n ^ (n >> 16)) >>> 0) / 4294967295;
  };
  const u = xf*xf*(3-2*xf), v = yf*yf*(3-2*yf);
  const a = h(xi,yi), b = h(xi+1,yi), c = h(xi,yi+1), d = h(xi+1,yi+1);
  return (a*(1-u)+b*u)*(1-v) + (c*(1-u)+d*u)*v;
}
function waterGrainTexture(){
  if(waterGrainCache) return waterGrainCache;
  const N = 384, c = makeCanvas(N,N), g = c.getContext('2d');
  const img = g.createImageData(N,N), d = img.data;
  // Integer lattice periods so x=0 matches x=N and y=0 matches y=N seamlessly (zero tile seam)
  const octaves = [
    { period: 64,  amp: 0.50, seed: 1337 },
    { period: 128, amp: 0.275, seed: 2917 },
    { period: 256, amp: 0.151, seed: 4723 }
  ];
  const raw = new Float32Array(N*N);
  let sum = 0;
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){
    let n = 0, norm = 0;
    for(let o=0;o<octaves.length;o++){
      const oc = octaves[o];
      n += _periodicVnoise(x * oc.period / N, y * oc.period / N, oc.period, oc.period, oc.seed) * oc.amp;
      norm += oc.amp;
    }
    n /= norm;
    raw[y*N+x] = n;
    sum += n;
  }
  const mean = sum / (N*N);
  for(let i=0;i<N*N;i++){
    const v = Math.round(128 + (raw[i] - mean) * (GRAIN_GAIN * 0.52));
    const o = i*4;
    d[o] = d[o+1] = d[o+2] = Math.max(0, Math.min(255, v));
    d[o+3] = 255;
  }
  g.putImageData(img,0,0);
  waterGrainCache = c;
  return c;
}

const _waterBaseCache = new Map();

function paintWater(){
  const st = activeStyle();
  const atlas = (typeof activeAtlasPreset === 'function') ? activeAtlasPreset() : null;
  const rippleStyle = (atlas && atlas.rippleStyle) || 'classic';
  const presetKey = (S.atlasPreset || '') + ':' + rippleStyle;
  const key = `${W}x${H}|${presetKey}|${st.waterTop}|${st.waterBot}|${st.waterDeep}`;
  const cached = _waterBaseCache.get(key);
  if(cached){
    waterCtx.clearRect(0, 0, W, H);
    waterCtx.drawImage(cached, 0, 0);
    return;
  }
  const baseC = makeCanvas(W, H);
  const bc = baseC.getContext('2d');
  const grad = bc.createLinearGradient(0,0,W,H);
  grad.addColorStop(0,st.waterTop); grad.addColorStop(.55,st.waterBot); grad.addColorStop(1,st.waterDeep);
  bc.fillStyle=grad; bc.fillRect(0,0,W,H);
  // Subtle mottled oceanic washes (muted for engraved sepia parchment & slate biome atlas)
  if(rippleStyle === 'engraved'){
    const r = mulberry32(107);
    const tones = ['#7d705c','#5d503f','#988a72','#4b3f30'];
    for(let i=0;i<200;i++){
      bc.fillStyle = tones[Math.floor(r()*tones.length)];
      bc.globalAlpha = 0.05 + r()*0.11;
      bc.beginPath(); bc.arc(r()*W, r()*H, 36 + r()*190, 0, 7); bc.fill();
    }
    bc.globalAlpha = 1;
    // Fine stippled parchment water grain
    bc.save();
    bc.globalCompositeOperation = 'soft-light';
    bc.globalAlpha = 0.72;
    bc.fillStyle = bc.createPattern(waterGrainTexture(), 'repeat');
    bc.fillRect(0,0,W,H);
    bc.restore();
    // Engraved warm sepia edge vignette
    const vg = bc.createRadialGradient(W/2,H/2,H*.32,W/2,H/2,W*.74);
    vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(36,28,18,.28)');
    bc.fillStyle=vg; bc.fillRect(0,0,W,H);
  } else if(rippleStyle === 'halo'){
    paintWashField(bc);
    const r = mulberry32(73);
    const wash = [st.waterTop, st.waterBot, st.waterDeep];
    for(let i=0;i<120;i++){
      bc.fillStyle = wash[Math.floor(r()*wash.length)];
      bc.globalAlpha = 0.05 + r()*0.09;
      bc.beginPath(); bc.arc(r()*W, r()*H, 48 + r()*200, 0, 7); bc.fill();
    }
    bc.globalAlpha = 1;
    bc.save();
    bc.globalCompositeOperation = 'soft-light';
    bc.globalAlpha = 0.45;
    bc.fillStyle = bc.createPattern(waterGrainTexture(), 'repeat');
    bc.fillRect(0,0,W,H);
    bc.restore();
    const vg = bc.createRadialGradient(W/2,H/2,H*.36,W/2,H/2,W*.74);
    vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(14,24,28,.22)');
    bc.fillStyle=vg; bc.fillRect(0,0,W,H);
  } else if(rippleStyle === 'shelf'){
    paintWashField(bc);
    const r = mulberry32(191);
    const wash = [st.waterTop, st.waterBot, st.waterDeep];
    for(let i=0;i<180;i++){
      bc.fillStyle = wash[Math.floor(r()*wash.length)];
      bc.globalAlpha = 0.07 + r()*0.14;
      bc.beginPath(); bc.arc(r()*W, r()*H, 42 + r()*210, 0, 7); bc.fill();
    }
    // Subtle deep-sea current swirls for Eldoria / Macro Continental
    bc.strokeStyle = 'rgba(130,196,214,0.08)';
    bc.lineCap = 'round';
    for(let i=0;i<26;i++){
      const sx = r()*W, sy = r()*H, len = 45 + r()*110, ang = (r()-0.5)*1.2;
      bc.lineWidth = 1.2 + r()*2.4;
      bc.beginPath();
      bc.moveTo(sx, sy);
      bc.bezierCurveTo(
        sx + Math.cos(ang)*len*0.35, sy + Math.sin(ang)*len*0.35 - 14 + r()*28,
        sx + Math.cos(ang)*len*0.68, sy + Math.sin(ang)*len*0.68 - 14 + r()*28,
        sx + Math.cos(ang)*len, sy + Math.sin(ang)*len
      );
      bc.stroke();
    }
    bc.globalAlpha = 1;
    bc.strokeStyle='rgba(218,242,248,0.65)'; bc.lineWidth=1.0;
    const waves = Math.round(W*H/11000);
    for(let i=0;i<waves;i++){
      const gx = r()*W, gy = r()*H;
      const l = 7 + r()*11;
      bc.globalAlpha = 0.06 + r()*0.09;
      bc.beginPath();
      bc.moveTo(gx, gy);
      bc.quadraticCurveTo(gx+l*0.5, gy-2.0-r()*1.8, gx+l, gy);
      bc.stroke();
    }
    bc.globalAlpha = 1;
    bc.save();
    bc.globalCompositeOperation = 'soft-light';
    bc.globalAlpha = 0.56;
    bc.fillStyle = bc.createPattern(waterGrainTexture(), 'repeat');
    bc.fillRect(0,0,W,H);
    bc.restore();
    const vg = bc.createRadialGradient(W/2,H/2,H*.34,W/2,H/2,W*.74);
    vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(4,16,26,.28)');
    bc.fillStyle=vg; bc.fillRect(0,0,W,H);
  } else {
    paintWashField(bc);
    const r = mulberry32(42);
    const wash = [st.waterTop, st.waterBot, st.waterDeep];
    for(let i=0;i<150;i++){
      const x=r()*W, y=r()*H, rad=50+r()*220;
      bc.fillStyle = wash[Math.floor(r()*wash.length)];
      bc.globalAlpha = .07 + r()*.13;
      bc.beginPath(); bc.arc(x,y,rad,0,7); bc.fill();
    }
    const gx = bc.createLinearGradient(0, 0, W, 0);
    gx.addColorStop(0, 'rgba(20,50,58,0.10)');
    gx.addColorStop(.5, 'rgba(20,50,58,0.00)');
    gx.addColorStop(1, 'rgba(255,250,235,0.06)');
    bc.fillStyle = gx; bc.fillRect(0,0,W,H);
    bc.globalAlpha=1;
    bc.strokeStyle='#ffffff'; bc.lineWidth=1.2;
    const waves = Math.round(W*H/7000);
    for(let i=0;i<waves;i++){
      const gx = r()*W, gy = r()*H;
      const n = 1 + Math.floor(r()*3);
      for(let k=0;k<n;k++){
        const x = gx + (r()-.5)*40, y = gy + (r()-.5)*20;
        const l = 8 + r()*12;
        bc.globalAlpha = .10 + r()*.12;
        bc.beginPath();
        bc.moveTo(x,y);
        bc.quadraticCurveTo(x+l*0.5, y-2.2-r()*2, x+l, y);
        bc.stroke();
      }
    }
    bc.globalAlpha=1;
    bc.save();
    bc.globalCompositeOperation = 'soft-light';
    bc.globalAlpha = 0.60;
    bc.fillStyle = bc.createPattern(waterGrainTexture(), 'repeat');
    bc.fillRect(0,0,W,H);
    bc.restore();
    const vg = bc.createRadialGradient(W/2,H/2,H*.35,W/2,H/2,W*.75);
    vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(10,26,30,.16)');
    bc.fillStyle=vg; bc.fillRect(0,0,W,H);
  }

  if(_waterBaseCache.size >= 8){
    const oldest = _waterBaseCache.keys().next().value;
    if(oldest !== undefined) _waterBaseCache.delete(oldest);
  }
  _waterBaseCache.set(key, baseC);
  waterCtx.clearRect(0, 0, W, H);
  waterCtx.drawImage(baseC, 0, 0);
}

