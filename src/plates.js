/* RealmForge — plates
   Generates the home's style plates off the main thread.

   Why this file exists: generating one world costs about 860 ms, and 536 ms of
   that is the height field — 15 octaves of fbm over 256,000 cells — before a
   single pixel is drawn. Four of the six plates sit in the first fold at
   1440x900, so the home froze for over three seconds on every load, and the same
   work was paid again on every return from the editor until the plate cache
   landed. Shrinking the canvas does not help (measured: 881 ms at 1600x1000,
   715 ms at 640x400); the field is the cost, so the field moves to a worker.

   Division of labour, and it is deliberately lopsided:
     worker          generates the world and hands back its data — the land and
                     terrain pixels, the water, and the list of stamps
     main thread     draws the 420x260 plate from that data, because that is
                     where the sprite art already lives
   So the worker never needs an image, never fetches anything, and the handover
   is three transferred buffers (zero-copy) plus a few hundred small objects.

   Fallback: if the worker cannot start — which is the case when index.html is
   opened from disk, where a module worker is refused — the main thread bakes the
   plate exactly as it did before. The worker is an optimisation, never a
   requirement.
*/
const PLATE_W = 420, PLATE_H = 260;

// What the plates need from a generated world. S.objects and S.texts are plain
// data; the land and terrain masks are canvases and cannot cross to a worker, so
// they travel as raw pixels and the main thread rebuilds the canvases.
function plateFromCurrentWorld(style, seed){
  const objects = S.objects.map(o => ({
    type: o.type, x: o.x, y: o.y, size: o.size, rot: o.rot,
    flip: o.flip, band: o.band, heraldry: o.heraldry || null,
  }));
  const texts = S.texts.map(t => ({
    text: t.text, x: t.x, y: t.y, size: t.size, font: t.font, color: t.color,
  }));
  const paths = S.paths.map(p => ({
    kind: p.kind, color: p.color, width: p.width, roadClass: p.roadClass,
    points: p.points.map(pt => [pt[0], pt[1]]),
  }));
  // Pre-composite the heavy pixel layers (water, land shadow, terrain, relief,
  // rivers) at plate size (420x260) right here in the worker. That shrinks the
  // handover from ~20 MB of full-size masks to a single 436 KB buffer and keeps
  // the main thread's painting pass under ~40 ms per plate.
  const baseCv = makeCanvas(PLATE_W, PLATE_H), bg = baseCv.getContext('2d', READ_FAST);
  bg.setTransform(PLATE_W / W, 0, 0, PLATE_H / H, 0, 0);
  drawLayerKind(bg, 'water');
  drawLayerKind(bg, 'land');
  drawRiversPass(bg);
  bg.setTransform(1, 0, 0, 1, 0, 0);
  const base = bg.getImageData(0, 0, PLATE_W, PLATE_H).data.buffer;
  return {
    style, seed, w: W, h: H, ratio: MAP_RATIO, objW: PLATE_W, objH: PLATE_H,
    base, objects, texts, paths,
  };
}

/* The bundle in the worker is not the whole app: the UI modules stay behind, so
   helpers the generator calls defensively are simply absent. It asks for them by
   name with `typeof x === 'function'` guards, and a bare `typeof` check on a name
   that was never declared is safe; calling it would not be. These stubs answer
   the two the generator asks for, so a plate never dies on a missing function
   that only exists to update a panel the worker does not have. */
if (typeof rememberStampCatalogue !== 'function') {
  globalThis.rememberStampCatalogue = function(){};
}
if (typeof pushHistory !== 'function') {
  globalThis.pushHistory = function(){};
}
if (typeof toast !== 'function') {
  globalThis.toast = function(){};
}

function thumbPixels(style, seed){
  // Reuse the worker's scratch canvases across plates instead of reallocating
  // seven 1600x1000 buffers (45 MB) per plate.
  if (!landMask) allocateCanvases();
  S.style = style; S.silent = true;
  generateWorld(seed, { silent: true });
  return plateFromCurrentWorld(style, seed);
}

if (typeof importScripts === 'function' && typeof document === 'undefined'){
  // ---------------- inside a Worker ----------------
  self.onmessage = (ev) => {
    const msg = ev.data || {};
    if (msg.type === 'textures'){
      // The eleven terrain tiles, sent once. They are identical for every plate
      // and for every seed, so making the page build its own copy was pure
      // duplication — 2.5 s of main-thread work the first time a plate landed,
      // measured as the 370-580 ms long tasks the plate suite catches. The tile
      // is 1024x1024 RGBA, so all eleven are 46 MB; they are transferred, not
      // copied, and the worker rebuilds its own on the next bake.
      try {
        const out = {};
        for (const k of Object.keys(TERRAINS)) {
          const cv = getTexCanvas(k);
          out[k] = { w: cv.width, pixels: cv.getContext('2d')
            .getImageData(0, 0, cv.width, cv.height).data.buffer };
        }
        self.postMessage({ type: 'textures', tiles: out },
          Object.values(out).map(t => t.pixels));
      } catch (err) {
        self.postMessage({ type: 'textures', tiles: null, reason: String(err) });
      }
      return;
    }
    if (msg.type !== 'bake') return;
    try {
      if (msg.lang && typeof _lang !== 'undefined') _lang = msg.lang;
      const payload = thumbPixels(msg.style, msg.seed);
      self.postMessage({ type: 'plate', payload }, [payload.base]);
    } catch (err) {
      self.postMessage({ type: 'plate-failed', reason: String(err && err.message || err),
        stack: String(err && err.stack || '').split('\n').slice(0, 6).join(' | ') });
    }
  };
}
