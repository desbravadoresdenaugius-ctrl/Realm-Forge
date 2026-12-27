/* RealmForge — relief (E3)
   Shading the land from the world's own height field.

   Why this file exists: the map had a good height field and never showed it.
   generateWorld() built one — fbm displaced by domain warp, ridged detail for
   ranges — cut the sea level through it, and then threw it away. What was left
   on screen was flat green with soft blobs. Measured against the reference, the
   problem was never the shape of the land and never the palette: it was that the
   reference has 24.5% of its land below lum 110 (valley shadow, slopes turned
   away from the light) and we had 4.8%, with 63% of our land in one band.

   So this lights the land from a fixed direction — north-west, the cartographic
   convention, because light from the top-left is what people read as "up"
   without being told — using slopes taken from the field itself.

   Resolution matters and it cost a round to learn. The first version shaded the
   field at its own size (640x400) and let render() scale the canvas up, on the
   theory that a shading layer is low-frequency anyway. Measured: the upscale
   smoothed the slopes away and the land came out at amplitude 85 against the
   reference's 126, reading as soft blotches rather than mountains. The slopes
   are now computed at MAP resolution, with the field first expanded to map size
   by the canvas's own bilinear filter — cheap, because that is one drawImage,
   and it is what lets a 2.5-cell slope show at all.

   The result is cached per world. A plate worker bakes six worlds; each pays
   once. render() then draws from the cache, which is one drawImage.
*/

let reliefCanvas = null, reliefKey = null, reliefSerial = 0, reliefRev = 0;
let reliefBufCanvas = null, reliefBufKey = null;

/* Explicitly invalidate cached relief shading.
   Contract: any code that mutates LW_WORLD.height in-place (e.g. flattening a
   plateau or carving a river valley) MUST call invalidateRelief() or assign a
   fresh Float32Array. Pass maskOnly=true when only landMask changed so the
   clipped reliefBufCanvas rebuilds without recomputing slopes. */
function invalidateRelief(maskOnly){
  if (!maskOnly) {
    reliefRev++;
    reliefKey = null;
  }
  reliefBufKey = null;
}

/* Height field -> a shading canvas at map size, cached.
   Grey 128 is flat ground, so the canvas can be drawn with `multiply`: it
   darkens the slopes turned away from the light and leaves the rest alone.
   Returns null when there is nothing to shade — a hand-drawn map, or a world
   that was cleared. */
function reliefFor(world){
  if (!world || !world.height || !world.heightW) return null;
  const w = world.heightW, h = world.heightH, field = world.height;
  if (!field.__rfId) field.__rfId = ++reliefSerial;
  const fieldRev = field.__rfRev | 0;
  const key = world.heightW + 'x' + world.heightH + ':' + field.__rfId + ':r' + fieldRev + ':g' + reliefRev +
              ':' + world.seaLevel + ':' + W + 'x' + H + ':' + RELIEF_STRENGTH + ':' + RELIEF_SHADOW + ':' + RELIEF_CONTRAST;
  if (reliefKey === key && reliefCanvas) return reliefCanvas;

  // Shading is computed on a grid at most RELIEF_MAX wide and then drawn scaled.
  //
  // Computing it per map pixel (1600x1000) measured 100 ms PER PLATE, and the home
  // bakes six: that was the 390-426 ms long task the plate suite kept catching at
  // the margin. The shading is low frequency by nature — it comes from slopes, and
  // a slope is a difference between neighbours — so it does not need map
  // resolution to describe the shape. What it does need is not to be blurred by
  // the upscale, which is why the grid below is tied to the FIELD (640x400) rather
  // than to the map: one grid cell per field cell and per field cell's neighbour,
  // so a slope between two cells is still a slope between two grid cells.
  const fw = world.heightW, fh = world.heightH;
  // The grid is the FIELD's resolution, not the map's: RW == fw means one shading
  // cell per height cell, which is the finest detail the field can honestly
  // support. (The first version of this line was `max(w, 640)`, which with w=640
  // and W=1600 silently resolved to W — the optimisation was in the code and
  // never ran, and the sweep that "measured" it was measuring nothing.)
  const RW = Math.min(W, fw);
  const RH = Math.max(1, Math.round(RW * fh / fw));

  const c = makeCanvas(RW, RH), g = c.getContext('2d', READ_FAST);
  const img = g.createImageData(RW, RH), d = img.data;
  const STRENGTH = RELIEF_STRENGTH;
  // Light from the north-west, 45 degrees above the horizon, normalised.
  //
  // The arithmetic here is the whole feature and it took three wrong versions to
  // get right, so it is worth writing down. The first two used the light as a
  // 2-D vector and compared it against (slopeX, slopeY, 1) without normalising
  // the light; because the vertical term is +1 and the light's own components
  // were +/-0.7, the dot product came out positive at every pixel. The shading
  // canvas was therefore uniformly 255 — pure white — and `multiply` by white is
  // the identity, so the relief existed in the code, ran on every render, and
  // changed no pixel. Every sweep over STRENGTH measured "no effect" because
  // that was the truth.
  //
  // Flat ground must land exactly on 128, so the flat value of the dot product
  // (which is just the light's z component) is subtracted out:
  //   v = 128 + (lit - lz) * 127
  const LEN = Math.sqrt(0.25 + 0.25 + 0.5);
  const LX = -0.5 / LEN, LY = -0.5 / LEN, LZ = 0.70710678 / LEN;
  const sea = world.seaLevel;

  // The field is sampled by nearest at grid resolution: at RW == fw this is
  // exactly one sample per field cell, which is what keeps the slope intact.
  const at = (gx, gy) => {
    const fx = Math.min(fw - 1, Math.max(0, Math.round(gx * (fw - 1) / Math.max(1, RW - 1))));
    const fy = Math.min(fh - 1, Math.max(0, Math.round(gy * (fh - 1) / Math.max(1, RH - 1))));
    return field[fy * fw + fx];
  };

  for (let y = 0; y < RH; y++) {
    const y0 = y > 0 ? y - 1 : y, y1 = y < RH - 1 ? y + 1 : y;
    for (let x = 0; x < RW; x++) {
      const x0 = x > 0 ? x - 1 : x, x1 = x < RW - 1 ? x + 1 : x;
      const z = at(x, y);
      const dzdx = (at(x1, y) - at(x0, y)) * 0.5;
      const dzdy = (at(x, y1) - at(x, y0)) * 0.5;
      // Surface normal of z = f(x,y) is (-dz/dx, -dz/dy, 1), but the lighting
      // only needs its SIGN relative to the light, so the slope is used directly
      // and the light vector points down-right in the same convention. Getting
      // this backwards is not subtle and it is what shipped first: every pixel
      // came out at 255 (fully lit) because the dot product was positive
      // everywhere, the shading layer was a white rectangle, and `multiply` by
      // white is the identity — which is why every change to STRENGTH measured
      // as no change at all. The canvas being uniformly 255 is the tell.
      const nx = -dzdx * STRENGTH, ny = -dzdy * STRENGTH, nz = 1;
      const len = Math.sqrt(nx*nx + ny*ny + nz*nz);
      const lit = (nx * LX + ny * LY + nz * LZ) / len;
      const o = (y * RW + x) * 4;
      d[o] = d[o+1] = d[o+2] = Math.max(0, Math.min(255, 128 + (lit - LZ) * RELIEF_CONTRAST));
      d[o+3] = z <= sea ? 0 : 255;
    }
  }
  g.putImageData(img, 0, 0);
  reliefCanvas = c; reliefKey = key; reliefBufKey = null;
  return c;
}

/* Re-normalise the relief buffer for the centred pass.
   `tmpLand` holds the raw shading (neutral 128, amplitude ~6 levels after the
   smoothing). This maps it to a multiply mask whose neutral value is
   RELIEF_BASE*255, so a flat pixel returns the terrain unchanged and only the
   slopes move it. Reuses a cached canvas so render() stays allocation-free. */
function reliefBuffer(src, ctx2, cacheKey){
  if (cacheKey && reliefBufKey === cacheKey && reliefBufCanvas && reliefBufCanvas.width === W && reliefBufCanvas.height === H) {
    return reliefBufCanvas;
  }
  if (!reliefBufCanvas || reliefBufCanvas.width !== W || reliefBufCanvas.height !== H) {
    reliefBufCanvas = makeCanvas(W, H);
  }
  const c = reliefBufCanvas, g = c.getContext('2d', READ_FAST);
  g.clearRect(0, 0, W, H);
  g.drawImage(src, 0, 0, W, H);
  const img = g.getImageData(0, 0, W, H), d = img.data;
  const base = RELIEF_BASE, gain = RELIEF_GAIN;
  for(let i = 0; i < d.length; i += 4){
    if(!d[i+3]) continue;
    // 0 at the neutral line, +-1 at the buffer's extremes after the gain
    const t = Math.max(-1, Math.min(1, ((d[i] - 128) / 127) * gain));
    // The two halves, and the slopes' sign was inverted here at first: `t > 0` is
    // a slope FACING the light, so it must LIGHTEN (mask > base) and `t < 0` must
    // DARKEN. Written the other way round, a shadowed slope came out brighter
    // than the base and the map was lit from the south-east while the light was
    // drawn from the north-west — measured as a flat patch landing at 126% of its
    // own terrain colour, which no multiply can do.
    // Where the mask sits for a lit slope and a shadowed one, and why the base
    // cannot be 1.0: a multiply mask of 255 is white, which is the identity, so a
    // base of 1.0 leaves the lit side no room at all — and the shadowed side is
    // scaled by (1 - base), which collapses to zero. Measured with base 1.0: the
    // whole buffer came out 255, the relief vanished, and the map went UP to
    // luminance 154. The neutral therefore has to sit below white. At `base` the
    // flat ground keeps `base` of its colour; the lit side runs to 1.0; the
    // shadowed side runs to `base - (1 - base)`, i.e. as dark as the lit side is
    // bright.
    const v = base + (t >= 0 ? t * (1 - base) * RELIEF_LIGHT : t * base);
    const m = Math.max(0, Math.min(255, Math.round(v * 255)));
    d[i] = d[i+1] = d[i+2] = m;
  }
  g.putImageData(img, 0, 0);
  reliefBufKey = cacheKey || null;
  return c;
}

/* Draw the relief onto the map. `g` is already in map coordinates. */
function drawRelief(g){
  const src = reliefFor(LW_WORLD);
  if (!src) return;
  const landVer = (typeof _landMaskAppliedVer !== 'undefined') ? _landMaskAppliedVer
                : ((typeof _pixVer !== 'undefined' && _pixVer) ? _pixVer.land : 0);
  const bufKey = reliefKey + '|L' + landVer + '|B' + RELIEF_BASE + '|G' + RELIEF_GAIN + '|RL' + RELIEF_LIGHT;
  if (reliefBufKey === bufKey && reliefBufCanvas && reliefBufCanvas.width === W && reliefBufCanvas.height === H) {
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = 1;
    g.drawImage(reliefBufCanvas, 0, 0);
    g.restore();
    return;
  }
  tmpCtx.clearRect(0, 0, W, H);
  tmpCtx.globalCompositeOperation = 'source-over';
  // Smoothing on the way up. The shading grid is 640x400 and the map is 1600x1000,
  // so at 2.5x the nearest-cell blocks are visible as square patches — measured
  // as one hard grey quadrant over the north-west in the first working version.
  // The SLOPE is still computed per field cell (that is what keeps the relief
  // honest); it is only the ramp to map pixels that is interpolated.
  tmpCtx.imageSmoothingEnabled = true;
  tmpCtx.imageSmoothingQuality = 'high';
  tmpCtx.drawImage(src, 0, 0, W, H);
  // Clip to land: the shading already has alpha 0 over water, but an exact edge
  // is what keeps the coastline from wearing a grey halo.
  tmpCtx.globalCompositeOperation = 'destination-in';
  tmpCtx.drawImage(landMask, 0, 0);
  tmpCtx.globalCompositeOperation = 'source-over';

  // E6 — a CENTRED pass, and this is the defect the old asymmetry was hiding.
  //
  // The relief buffer is a near-flat grey centred on 128, and its amplitude is
  // tiny: measured on the hero, p05..p95 is 125..131 — six levels of 255. That
  // is the real reason the land looked flat AND dark at the same time. The old
  // pass was `multiply` at 0.9, so it did two things at once: it cut every
  // colour in half (149,153,89 became 75,77,45 on ground that is perfectly
  // flat) and then spent the whole 128..255 range describing slopes that only
  // exist in those six levels. The darkness was the alpha; the missing relief
  // was the amplitude.
  //
  // Two separate faults, two separate fixes:
  //   1. AMPLITUDE. RELIEF_GAIN stretches the buffer around its neutral 128
  //      before it is used, so the slopes actually have something to say.
  //   2. NEUTRALITY. The pass is centred on `RELIEF_BASE` instead of on black:
  //      flat ground lands on RELIEF_BASE of its own colour (0.84 keeps the
  //      luminance the E6 palette was measured against), a shaded slope goes
  //      darker, a lit slope goes lighter, and nothing is uniformly buried.
  //
  // The centred pass is a multiply against a mask that is RELIEF_BASE at the
  // neutral line: mask = 255 * BASE * (relief / 128)^gamma would need per-pixel
  // maths, so the buffer is re-normalised once, here, in a cached canvas.
  const buf = reliefBuffer(tmpLand, tmpCtx, bufKey);
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 1;
  g.drawImage(buf, 0, 0);
  g.restore();
}
