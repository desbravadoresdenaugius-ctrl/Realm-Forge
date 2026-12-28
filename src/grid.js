/* RealmForge — grid
   Square, hex and bubble grids plus the border frame.
   Spliced into index.html by tools/build.py; do not edit the built file. */

/* ---------- grid ---------- */
// Four grids, one line weight, one colour. Squares are the cartographer's
// ruling; hexes suit overland hexcrawls; diamond is that same ruling turned 45°,
// which is the classic coordinate grid on a portolan chart. Bubble is the odd
// one out: a lattice of overlapping circles, never a polygon. It used to be
// listed here as "the round grid that does not cut the parchment with straight
// lines", which read as a promise of a diamond and delivered arcs. The shape a
// cartographer calls a rhombus now exists under its own name.
function drawGrid(g){
  const step = Math.max(12, S.gridSize || 100);
  const shape = S.gridShape || 'square';
  g.save();
  g.strokeStyle = 'rgba(255,255,255,.16)';
  g.lineWidth = 1;
  if(shape === 'square'){
    g.beginPath();
    for(let x=0;x<=W;x+=step){ g.moveTo(x,0); g.lineTo(x,H); }
    for(let y=0;y<=H;y+=step){ g.moveTo(0,y); g.lineTo(W,y); }
    g.stroke();
  } else if(shape === 'diamond'){
    // A square lattice rotated 45°: two families of parallel lines at ±45°,
    // clipped to the sheet so no stroke wanders off the paper.
    g.save();
    g.beginPath(); g.rect(0,0,W,H); g.clip();
    // Diagonal pitch. A diamond whose diagonal is `step` has sides of
    // step/sqrt(2), so this keeps one cell at roughly the same footprint as one
    // square cell at the same slider value.
    const d = step / Math.SQRT2;
    // Each family starts at x = -H and runs to x = W + H: that is exactly the
    // span of offsets whose line still crosses the sheet. One loop, both
    // directions, no separate counts to get wrong.
    g.beginPath();
    for(let x=-H; x<=W+H; x+=d){
      g.moveTo(x,0); g.lineTo(x+H,H);   // ↘
      g.moveTo(x,0); g.lineTo(x-H,H);   // ↙
    }
    g.stroke();
    g.restore();
  } else if(shape === 'hex'){
    // pointy-top hexes: a full honeycomb, offset by half a row each line
    const rad = step / Math.sqrt(3);          // edge length from centre spacing
    const hw  = rad * Math.sqrt(3);           // horizontal centre distance
    const vh  = rad * 1.5;                    // vertical centre distance
    const rows = Math.ceil(H / vh) + 2;
    const cols = Math.ceil(W / hw) + 2;
    g.beginPath();
    for(let r=-1;r<rows;r++){
      for(let c=-1;c<cols;c++){
        const cx = c*hw + (r&1 ? hw/2 : 0);
        const cy = r*vh;
        for(let k=0;k<6;k++){
          const a = -Math.PI/2 + k*Math.PI/3;
          const px = cx + Math.cos(a)*rad, py = cy + Math.sin(a)*rad;
          k ? g.lineTo(px,py) : g.moveTo(px,py);
        }
        g.closePath();
      }
    }
    g.stroke();
  }
  g.restore();
}

/* The cartography that belongs to the chart area and must be inside its clip:
   the rhumb web and the rose. Split out of drawFrame() because the margin rules
   have to be drawn after the clip is released, and the two used to be one
   function — which is why the rhumb lines first drew straight across the paper
   border. */
function drawChartCartography(g){
  if(!S.showCompass) return;
  const m = frameMetrics(W,H);
  // compassState() has already clamped x/y to the chart window: the rose has to
  // sit inside the paper's window or its ring runs under the lip.
  const C = compassState();
  const atlas = (typeof activeAtlasPreset === 'function') ? activeAtlasPreset() : null;
  const cStyle = (atlas && atlas.compassStyle) || 'gold';
  const cAlpha = (atlas && typeof atlas.compassAlpha === 'number') ? atlas.compassAlpha : 1;
  const cx = C.x * W, cy = C.y * H;
  if (C.rhumb) drawRhumbLines(g, cx, cy, W, H, 32, { style: cStyle, alpha: cStyle === 'engraved' ? 0.12 : cStyle === 'silver' ? 0.08 : 0.20 });
  drawCompassRose(g, cx, cy, C.r * W, { rot: C.rot, style: cStyle, alpha: cAlpha });
}
/* The compass properties, resolved with defaults so a map saved before E4b — or
   one that never touched the compass — still draws. */
function compassState(){
  const c = S.compass || {};
  const r = typeof c.r === 'number' ? c.r : 0.088;
  const rot = typeof c.rot === 'number' ? c.rot : 0;
  // The position is clamped HERE rather than only where the rose is painted.
  // Painted-only clamping left the state holding numbers off the sheet (a drag
  // could store x = 3.0), so the rose looked right while every other reader —
  // the export, the drag itself, any measurement — got a different answer. The
  // ring plus the four letters is what has to fit: `need`.
  // `r` is a fraction of the width; the rose's radius in pixels is r * W on BOTH
  // axes, so `need` is in pixels too. Writing `r * 1.42` here (a fraction) and
  // comparing it against m.x0 and W (pixels) made need vanish — the clamp then
  // pinned the rose at 46 px from the edge instead of 389.
  const need = r * W * 1.42;
  const m = frameMetrics(W, H);
  // The margin is expressed in PIXELS on the short side, so it does not shrink
  // with the width. Clamping against `need / W` and `need / H` separately let
  // the rose cross the window on a sheet that is not square: measured on a
  // 1600x1050 sheet with r = 0.15, the centre landed at x = 0.9999 and the ring
  // ran 100 px past the right rule. The bound is the window itself.
  const free = !!c.free;
  const loX = free ? 0.02 : (m.x0 + need) / W, hiX = free ? 0.98 : (W - m.x0 - need) / W;
  const loY = free ? 0.02 : (m.y0 + need) / H, hiY = free ? 0.98 : (H - m.y0 - need) / H;
  const clamp = (v, lo, hi) => lo > hi ? (lo + hi) / 2 : Math.min(Math.max(v, lo), hi);
  return {
    x: clamp(typeof c.x === 'number' ? c.x : 0.72, loX, hiX),
    y: clamp(typeof c.y === 'number' ? c.y : 0.66, loY, hiY),
    r, rot,
    rhumb: c.rhumb !== false,
    free,
  };
}
/* Just the rules and the corner blocks: drawn on the boundary, after the chart
   clip is released. */
function drawMarginRules(g){
  const m = frameMetrics(W,H);
  const spec = frameSpec();
  if(m.none) return;
  drawFrameRules(g, W, H);
  // Only the gold frame carries a scroll corner; `ink` draws ticks in
  // drawFrameRules and `plate` draws none, which is the point of four models.
  if(spec.ornament){
    drawCorner(g, m.x0, m.y0, m.corner, 1, 1);
    drawCorner(g, m.x1, m.y0, m.corner, -1, 1);
    drawCorner(g, m.x0, m.y1, m.corner, 1, -1);
    drawCorner(g, m.x1, m.y1, m.corner, -1, -1);
  }
}
function drawFrame(g){
  if(S.showGrid) drawGrid(g);
  if(S.showLegend && typeof drawCartoLegend === 'function'){
    drawCartoLegend(g, W, H);
  }
  if(S.showTitle){
    // the plate worker draws the frame too, and has no page to read a name from
    const nameEl = typeof document !== 'undefined' ? document.getElementById('mapName') : null;
    const title = (nameEl && nameEl.value) || 'Untitled Realm';
    if(S.titleStyle === 'scroll' && typeof drawScrollBanner === 'function'){
      drawScrollBanner(g, W, H, title);
    } else {
      drawCartouche(g, W, H, title);
    }
  }
  if(S.showScale && typeof drawScaleBar === 'function'){
    drawScaleBar(g, W, H);
  }
}
function render(targetCtx, tw, th){
  // A worker has no map canvas: render(g,w,h) draws offscreen, but generateWorld()
  // ends with a plain render() and there is nothing here to draw into. This guard
  // is what lets a plate be baked in a worker at all; the worker draws the plate
  // itself from the payload.
  if(!targetCtx && !ctx) return;
  if(targetCtx){
    // export / thumbnail: scaled render with proper clear
    targetCtx.save();
    targetCtx.imageSmoothingEnabled = true;
    if('imageSmoothingQuality' in targetCtx) targetCtx.imageSmoothingQuality = 'high';
    targetCtx.setTransform(1,0,0,1,0,0);
    targetCtx.clearRect(0,0,tw,th);
    targetCtx.setTransform(tw/W,0,0,th/H,0,0);
    drawWorld(targetCtx);
    targetCtx.restore();
    return;
  }
  if(typeof syncDisplayCanvasResolution === 'function') syncDisplayCanvasResolution();
  ctx.imageSmoothingEnabled = true;
  if('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  drawWorld(ctx);
  if(typeof renderOverlay==='function') renderOverlay();
  updateStatus();
}
allocateCanvases();

