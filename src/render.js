/* RealmForge — render
   Layer compositing: water, land, terrain, paths, objects, labels, light.
   Spliced into index.html by tools/build.py; do not edit the built file. */

/* ---------- render (fixed view system) ---------- */
function drawWorld(g){
  // E4 — the sheet. Paper goes down first, then everything the map draws is
  // clipped to the window inside the margin, then the rules and corner ornaments
  // are drawn on top of the clip edge. Without the clip the sea runs over the
  // margin and the frame reads as a picture pasted onto a background instead of
  // a chart printed on paper.
  const rMode = (typeof RENDER_MODES !== 'undefined' && RENDER_MODES[S.renderMode]) ? S.renderMode : 'vivid';
  const rCfg = (typeof RENDER_MODES !== 'undefined' && RENDER_MODES[rMode]) ? RENDER_MODES[rMode] : null;
  const rFilter = (rCfg && rCfg.filter && rCfg.filter !== 'none') ? rCfg.filter : '';
  const drawCarto = () => {
    if(rFilter){ g.save(); g.filter = rFilter; drawChartCartography(g); g.restore(); }
    else drawChartCartography(g);
  };
  const noFrame = (typeof frameMetrics === 'function') && frameMetrics(W, H).none;
  if (typeof drawPaperMargin === 'function' && !noFrame) {
    if(rMode === 'ink'){ g.save(); g.filter = 'grayscale(1)'; drawPaperMargin(g, W, H); g.restore(); }
    else drawPaperMargin(g, W, H);
    const m = frameMetrics(W, H);
    // The chart area is clipped for the layers AND for the cartography that
    // belongs to the chart: the rhumb lines radiate to the edge of the sheet and
    // would otherwise draw over the paper margin. Measured on the first version:
    // the web was visible across the border on all four sides.
    const freeCompass = (typeof compassState === 'function') && compassState().free;
    g.save();
    g.beginPath();
    g.rect(m.x0, m.y0, m.x1 - m.x0, m.y1 - m.y0);
    g.clip();
    drawLayers(g);
    if(!freeCompass) drawCarto();
    g.restore();
    // The margin rules and corner blocks sit ON the boundary, so they are drawn
    // after the clip is released.
    if(rMode === 'ink'){ g.save(); g.filter = 'grayscale(1)'; drawMarginRules(g); g.restore(); }
    else drawMarginRules(g);
    if(freeCompass) drawCarto();
  } else {
    drawLayers(g);
    drawCarto();
  }
  if(rMode === 'ink'){ g.save(); g.filter = 'grayscale(1)'; drawFrame(g); g.restore(); }
  else drawFrame(g);
}
/* The layer stack, unchanged and now separable from the margin, which has to be
   drawn underneath it. */
function drawRenderModeOverlay(g, mode){
  const cfg = (typeof RENDER_MODES !== 'undefined' && RENDER_MODES[mode]) ? RENDER_MODES[mode] : null;
  if(!cfg || mode === 'vivid') return;
  g.save();
  if(cfg.wash){
    g.fillStyle = cfg.wash;
    g.fillRect(0, 0, W, H);
  }
  if(cfg.hatch){
    g.strokeStyle = 'rgba(28,22,16,.075)';
    g.lineWidth = 1;
    g.beginPath();
    for(let y = 0; y < H; y += 7){
      g.moveTo(0, y); g.lineTo(W, y);
    }
    g.stroke();
  }
  g.restore();
}

function drawLayers(g){
  const rMode = (typeof RENDER_MODES !== 'undefined' && RENDER_MODES[S.renderMode]) ? S.renderMode : 'vivid';
  const rCfg = (typeof RENDER_MODES !== 'undefined' && RENDER_MODES[rMode]) ? RENDER_MODES[rMode] : null;
  const rFilter = (rCfg && rCfg.filter && rCfg.filter !== 'none') ? rCfg.filter : '';
  // Layers render child->parent through the stack (top of list = front).
  for(let li=S.layers.length-1; li>=0; li--){
    if(S.layers[li].kind==='light') continue;      // composited after the stack
    const L=S.layers[li];
    if(!L.visible || L.kind==='group') continue;
    g.save();
    g.globalAlpha=Math.max(0,Math.min(1,L.opacity));
    if(L.blend==='multiply') g.globalCompositeOperation='multiply';
    else if(L.blend==='screen') g.globalCompositeOperation='screen';
    else if(L.blend==='overlay') g.globalCompositeOperation='overlay';
    else if(L.blend==='darken') g.globalCompositeOperation='darken';
    const layerFilter = (L.filter && L.filter!=='none') ? (LAYER_FILTERS[L.filter]||'') : '';
    const atlasObjFilter = (L.kind==='objects' && typeof S!=='undefined' && S.atlasPreset==='engraved')
      ? 'sepia(0.84) saturate(0.42) contrast(1.08) brightness(0.90)' : '';
    const baseFilter = [layerFilter, rFilter].filter(Boolean).join(' ');
    if(atlasObjFilter && typeof makeCanvas === 'function'){
      const tm = (typeof g.getTransform === 'function') ? g.getTransform() : null;
      const sxRaw = Math.max(1, tm ? Math.hypot(tm.a, tm.b) : 1);
      const syRaw = Math.max(1, tm ? Math.hypot(tm.c, tm.d) : 1);
      const maxDim = 4096;
      const cap = Math.min(1, maxDim / (W * sxRaw), maxDim / (H * syRaw));
      const scW = Math.max(1, Math.round(W * sxRaw * cap));
      const scH = Math.max(1, Math.round(H * syRaw * cap));
      if(!drawLayers._scratch || drawLayers._scratch.width !== scW || drawLayers._scratch.height !== scH){
        drawLayers._scratch = makeCanvas(scW, scH);
      }
      const sc = drawLayers._scratch, sg = sc.getContext('2d');
      sg.imageSmoothingEnabled = true;
      if('imageSmoothingQuality' in sg) sg.imageSmoothingQuality = 'high';
      sg.setTransform(1,0,0,1,0,0); sg.clearRect(0,0,scW,scH);
      sg.setTransform(scW/W,0,0,scH/H,0,0);
      drawLayerKind(sg, L.kind, L.id);
      g.filter = [baseFilter, atlasObjFilter].filter(Boolean).join(' ');
      g.drawImage(sc, 0, 0, W, H);
    } else {
      if(baseFilter) g.filter = baseFilter;
      if(L.kind==='labels') drawMountainMistPass(g);
      drawLayerKind(g,L.kind,L.id);
    }
    if(L.kind==='water') drawSeaLanesPass(g);
    // Rivers are water, not routes. They belong to the Water layer — the same
    // place as the Land− that carves them — but they have to sit on top of the
    // land, so they are painted right after the land pass and gated on the
    // Water layer's own visibility. Hiding Water now hides the rivers with it.
    if(L.kind==='land'){ drawRegionBordersPass(g); drawRiversPass(g); }
    g.restore();
  }
  drawPathSelection(g);
  drawMultiSelection(g);
  drawMarquee(g);
  // Light sits on top of everything it is meant to affect, but under the frame
  // and the ageing, so a glow never bleeds onto the border.
  const LL = layerById('light');
  if(LL && LL.visible){
    g.save();
    g.globalAlpha = Math.max(0, Math.min(1, LL.opacity));
    if(lightC){ g.globalCompositeOperation='screen';   g.drawImage(lightC,0,0); }
    if(shadeC){ g.globalCompositeOperation='multiply'; g.drawImage(shadeC,0,0); }
    g.restore();
  }
  if(S.refImage && S.refImage.img && S.refImage.visible){
    const isExport = (typeof ctx !== 'undefined' && g !== ctx);
    if(!isExport || S.refImage.includeExport){
      const img = S.refImage.img;
      const sc = Math.min(W / img.width, H / img.height);
      const dw = img.width * sc, dh = img.height * sc;
      const dx = (W - dw) / 2, dy = (H - dh) / 2;
      g.save();
      g.globalAlpha = Math.max(0.05, Math.min(1, S.refImage.opacity ?? 0.45));
      g.drawImage(img, dx, dy, dw, dh);
      g.restore();
    }
  }
  if(S.subtheme === 'cityTopdown' && typeof drawCityAtmosphere === 'function'){
    drawCityAtmosphere(g, W, H, { fog: 0.10, vignette: 0.11, grain: 0.22 });
  }
  drawRenderModeOverlay(g, rMode);
  if(rMode === 'ink'){
    g.save();
    g.filter = 'grayscale(1)';
    drawAgedOverlay(g);
    g.restore();
  } else {
    drawAgedOverlay(g);
  }
}
/* Rivers ride on the Water layer but are drawn above the land it sits under,
   so they get their own pass instead of a slot in the layer loop. */
/* The selection ring for a path. It is drawn in map space, over the stroke, with
   the same dashed yellow the shapes and stamps use — one visual language for
   "this is the thing you picked", whatever kind of thing it is. */
/* Every stamp in a multi-selection gets the ring, and the one the property
   panel is editing gets it brighter — otherwise "select 12 trees" has no
   on-screen answer to which one the Scale slider will move. */
function drawMultiSelection(g){
  const multi = S.selectedMulti || [];
  if(multi.length < 2) return;
  g.save();
  multi.forEach(i=>{
    const o = S.objects[i]; if(!o) return;
    const primary = (i === S.selected);
    const r = o.size * (typeof STAMP_HIT==='number' ? STAMP_HIT : 0.62);
    g.beginPath(); g.arc(o.x, o.y, r, 0, 7);
    g.strokeStyle = primary ? '#ffd75a' : 'rgba(255,215,90,.55)';
    g.lineWidth = primary ? 2 : 1.5;
    g.setLineDash(primary ? [6,4] : [3,4]);
    g.stroke();
  });
  g.restore();
}
function drawMarquee(g){
  const m = S.marquee;
  if(!m || !m.active) return;
  const x0=Math.min(m.x0,m.x1), x1=Math.max(m.x0,m.x1);
  const y0=Math.min(m.y0,m.y1), y1=Math.max(m.y0,m.y1);
  g.save();
  g.fillStyle = 'rgba(255,215,90,.10)';
  g.strokeStyle = 'rgba(255,215,90,.95)';
  g.lineWidth = 1.5; g.setLineDash([5,4]);
  g.fillRect(x0,y0,x1-x0,y1-y0);
  g.strokeRect(x0,y0,x1-x0,y1-y0);
  g.restore();
}
function drawPathSelection(g){
  const i = S.selectedPath;
  const p = (i>=0) ? S.paths[i] : ((S.selectedLine>=0) ? S.lines[S.selectedLine] : null);
  if(!p || !p.points || p.points.length < 2) return;
  g.save();
  g.strokeStyle = '#ffd75a';
  g.lineWidth = Math.max(2, (p.width||3) + 2.5);
  g.setLineDash([7,5]);
  g.globalAlpha = 0.95;
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  p.points.forEach((pt,k)=> k?g.lineTo(pt[0],pt[1]):g.moveTo(pt[0],pt[1]));
  g.stroke();
  g.restore();
}
function _subdivideSmooth(pts, passes){
  let cur = pts;
  for(let p = 0; p < (passes || 1); p++){
    if(cur.length < 3) break;
    const out = [cur[0]];
    for(let i = 0; i < cur.length - 1; i++){
      const a = cur[i], b = cur[i + 1];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    out.push(cur[cur.length - 1]);
    cur = out;
  }
  return cur;
}

function drawSeaLanesPass(g){
  const lanes = S.paths.filter(p => p && p.kind === 'seaLane' && p.points && p.points.length >= 2);
  if(!lanes.length) return;
  const atlas = (typeof activeAtlasPreset === 'function') ? activeAtlasPreset() : null;
  if(atlas && atlas.seaLanes === false && !S.showSeaLanes) return;
  const color = (atlas && atlas.seaLaneColor) || 'rgba(242,232,208,0.62)';
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';
  lanes.forEach(p => {
    const pts = p.smooth ? _subdivideSmooth(p.points, 2) : p.points;
    g.save();
    g.globalAlpha *= (p.alpha != null ? p.alpha : 0.85);
    g.strokeStyle = p.color || color;
    g.lineWidth = p.width || (atlas && atlas.id === 'engraved' ? 1.8 : 1.5);
    g.setLineDash(Array.isArray(p.dash) ? p.dash : [2, 6.5]);
    g.beginPath();
    pts.forEach((pt, i) => i ? g.lineTo(pt[0], pt[1]) : g.moveTo(pt[0], pt[1]));
    g.stroke();
    g.restore();
  });
  g.restore();
}

function drawRegionBordersPass(g){
  if(!S.showRegionBorders || !Array.isArray(S.regionBorders) || !S.regionBorders.length) return;
  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';
  // Mask strictly to land so borders hug coastlines neatly without spilling into sea
  S.regionBorders.forEach(seg => {
    if(!seg || !seg.points || seg.points.length < 2) return;
    const w = seg.width || 3.4;
    const trace = () => {
      g.beginPath();
      seg.points.forEach((pt, i) => i ? g.lineTo(pt[0], pt[1]) : g.moveTo(pt[0], pt[1]));
    };
    g.save();
    g.globalAlpha *= (seg.alpha != null ? seg.alpha : 0.86);
    g.strokeStyle = 'rgba(18,22,24,0.72)';
    g.lineWidth = w + 2.2;
    g.setLineDash([10, 6]);
    trace(); g.stroke();
    g.strokeStyle = seg.color || '#f0e8c8';
    g.lineWidth = w;
    g.setLineDash([10, 6]);
    trace(); g.stroke();
    g.restore();
  });
  g.restore();
}

function drawMountainMistPass(g){
  const atlas = (typeof activeAtlasPreset === 'function') ? activeAtlasPreset() : null;
  if(!atlas || !atlas.mountainMist) return;
  const peaks = S.objects.filter(o => o && /snowpeak/.test(String(o.type || '')));
  if(peaks.length < 3) return;
  // Pick up to 3 distinct major snowpeak clusters (greedy farthest-first spacing)
  const anchors = [];
  for(let i = 0; i < peaks.length && anchors.length < 3; i++){
    const p = peaks[i];
    if(anchors.some(a => Math.hypot(a.x - p.x, a.y - p.y) < 220)) continue;
    let neighbors = 0;
    for(let j = 0; j < peaks.length; j++){
      if(Math.hypot(peaks[j].x - p.x, peaks[j].y - p.y) < 120) neighbors++;
    }
    if(neighbors >= 2) anchors.push({ x: p.x, y: p.y, sz: p.size || 64, n: neighbors });
  }
  if(!anchors.length) return;
  g.save();
  const pr = mulberry32(811);
  anchors.forEach(a => {
    const puffs = Math.min(6, 3 + Math.floor(a.n * 0.4));
    for(let k = 0; k < puffs; k++){
      const mx = a.x + (pr() - 0.5) * a.sz * 2.4;
      const my = a.y + (pr() - 0.5) * a.sz * 1.1;
      const rad = a.sz * (1.1 + pr() * 0.9);
      const gr = g.createRadialGradient(mx, my, rad * 0.08, mx, my, rad);
      const tint = atlas.id === 'illustrated' ? '248,242,216' : '236,240,242';
      gr.addColorStop(0, `rgba(${tint},${(0.14 + pr()*0.08).toFixed(3)})`);
      gr.addColorStop(0.55, `rgba(${tint},0.065)`);
      gr.addColorStop(1, `rgba(${tint},0)`);
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(mx, my, rad * 1.25, rad * 0.68, (pr() - 0.5) * 0.35, 0, Math.PI * 2);
      g.fill();
    }
  });
  g.restore();
}

function drawRiversPass(g){
  const WL = layerById('water');
  if(!WL || !WL.visible) return;
  const isRiver = p => p && p.kind !== 'road' && p.kind !== 'rail' && p.kind !== 'cliff' && p.kind !== 'seaLane';
  if(!S.paths.some(isRiver)) return;
  const atlas = (typeof activeAtlasPreset === 'function') ? activeAtlasPreset() : null;
  g.save();
  g.globalAlpha *= Math.max(0, Math.min(1, WL.opacity));
  g.lineCap='round'; g.lineJoin='round';
  S.paths.forEach(p=>{
    if(!isRiver(p) || !p.points || p.points.length < 2) return;
    g.save();
    g.globalAlpha *= (p.alpha != null ? p.alpha : 0.90);
    if(Array.isArray(p.dash)) g.setLineDash(p.dash);
    const pts = (p.smooth && p.points.length >= 3) ? _subdivideSmooth(p.points, 2) : p.points;
    const strokeCol = p.color || (atlas && atlas.riverColor) || '#3a7ca5';
    const bankCol = p.bankColor || (atlas && atlas.riverBankColor) || null;
    if(p.tapered && pts.length >= 4){
      const n = pts.length - 1;
      const baseW = p.width || 4.2;
      if(bankCol){
        g.strokeStyle = bankCol;
        for(let i = 0; i < n; i++){
          const frac = i / n;
          g.lineWidth = Math.max(2.0, baseW * (0.34 + frac * 0.94)) + 1.8;
          g.beginPath();
          g.moveTo(pts[i][0], pts[i][1]);
          g.lineTo(pts[i + 1][0], pts[i + 1][1]);
          g.stroke();
        }
      }
      g.strokeStyle = strokeCol;
      for(let i = 0; i < n; i++){
        const frac = i / n;
        g.lineWidth = Math.max(1.1, baseW * (0.32 + frac * 0.94));
        g.beginPath();
        g.moveTo(pts[i][0], pts[i][1]);
        g.lineTo(pts[i + 1][0], pts[i + 1][1]);
        g.stroke();
      }
    } else {
      const trace = () => {
        g.beginPath();
        if(p.smooth && p.points.length >= 3){
          g.moveTo(p.points[0][0], p.points[0][1]);
          for(let i=1;i<p.points.length-1;i++){
            const mx=(p.points[i][0]+p.points[i+1][0])*0.5;
            const my=(p.points[i][1]+p.points[i+1][1])*0.5;
            g.quadraticCurveTo(p.points[i][0], p.points[i][1], mx, my);
          }
          g.lineTo(p.points[p.points.length-1][0], p.points[p.points.length-1][1]);
        } else {
          p.points.forEach((pt,i)=> i?g.lineTo(pt[0],pt[1]):g.moveTo(pt[0],pt[1]));
        }
      };
      if(bankCol){
        g.strokeStyle = bankCol;
        g.lineWidth = (p.width || 3.4) + 1.8;
        trace(); g.stroke();
      }
      g.strokeStyle = strokeCol;
      g.lineWidth = p.width || 3.4;
      trace(); g.stroke();
    }
    g.restore();
  });
  g.restore();
}

const LAYER_FILTERS = {
  none:'none',
  sepia:'sepia(0.85) saturate(0.9)',
  grayscale:'grayscale(1) contrast(1.05)',
  vintage:'sepia(0.5) contrast(0.9) brightness(0.95)',
  cold:'saturate(0.8) hue-rotate(-18deg) brightness(1.02)',
  warm:'saturate(1.15) hue-rotate(12deg)',
  inky:'contrast(1.35) brightness(0.9)',
  faded:'opacity(0.75) saturate(0.7)',
  blur:'blur(2px)',
  night:'brightness(0.62) saturate(1.25) hue-rotate(-25deg)'
};
function drawLayerKind(g, kind, layerId){
  if(kind==='water'){
    g.drawImage(waterC,0,0);
    return;
  }
  if(kind==='land'){
    baseCtx.clearRect(0,0,W,H);
    baseCtx.drawImage(landMask,0,0);
    baseCtx.globalCompositeOperation='source-in';
    const pg = baseCtx.createLinearGradient(0,0,W,H);
    pg.addColorStop(0,'#efe3c2'); pg.addColorStop(1,'#e2d0a3');
    baseCtx.fillStyle=pg; baseCtx.fillRect(0,0,W,H);
    baseCtx.globalCompositeOperation='source-over';
    // A wide, soft shadow sits under the land like wet paper on a table. A hard
    // offset shadow with a tight blur stamps a crisp outline around the
    // silhouette, and a crisp outline is what makes a generated map look like a
    // cut-out shape rather than a coast.
    g.save();
    g.shadowColor='rgba(6,18,28,.38)'; g.shadowBlur=18; g.shadowOffsetY=6;
    g.drawImage(baseLand,0,0);
    g.restore();
    tmpCtx.clearRect(0,0,W,H);
    tmpCtx.drawImage(terrainC,0,0);
    tmpCtx.globalCompositeOperation='destination-in';
    tmpCtx.drawImage(landMask,0,0);
    tmpCtx.globalCompositeOperation='source-over';
    g.drawImage(tmpLand,0,0);
    // E3 — the world's own slopes, lit from the north-west. Inside the land
    // layer so it inherits the layer's opacity/visibility/blend, and before the
    // stamps so a castle stands on the hill instead of under its shadow.
    drawRelief(g);
    // The soft shelf is baked into the land texture (see the coastal wash in
    // generateWorld). Drawing an extra blurred composite here cost two seconds
    // per render and the dashboard renders nine thumbnails at startup.
    return;
  }
  if(kind==='paths'){
    S.lines.forEach(l=>{
      if(!l || !l.points || l.points.length < 2) return;
      if(l.cityKind === 'wall' || l.cityKind === 'aqueduct'){
        const w = Math.max(3, l.width || 8);
        const trace = (ox, oy) => {
          g.beginPath();
          l.points.forEach((pt,i)=> i ? g.lineTo(pt[0]+ox, pt[1]+oy) : g.moveTo(pt[0]+ox, pt[1]+oy));
        };
        g.save();
        g.lineCap = 'butt'; g.lineJoin = 'miter';
        // NW->SE cast wall shadow
        g.strokeStyle = 'rgba(6,8,16,0.44)'; g.lineWidth = w + 3.2;
        trace(w*0.55, w*0.68); g.stroke();
        // Outer ink casing
        g.strokeStyle = '#0c0d13'; g.lineWidth = w + 2.4;
        trace(0, 0); g.stroke();
        // Stone parapet body
        g.strokeStyle = l.color || '#6a6258'; g.lineWidth = w;
        trace(0, 0); g.stroke();
        if(l.cityKind === 'aqueduct'){
          // Top narrow stone water channel
          g.strokeStyle = '#34415b'; g.lineWidth = Math.max(1.5, w*0.42);
          trace(0, 0); g.stroke();
          g.strokeStyle = 'rgba(159,152,143,0.45)'; g.lineWidth = Math.max(0.8, w*0.14);
          trace(-w*0.26, -w*0.26); g.stroke();
          // Arch buttress ticks
          g.strokeStyle = '#0c0d13'; g.lineWidth = Math.max(1.2, w*0.22);
          g.setLineDash([Math.max(2, w*0.45), Math.max(7, w*1.55)]);
          trace(0, 0); g.stroke();
        } else {
          // Sunlit NW walkway rim + crenellation merlons
          g.strokeStyle = 'rgba(165,156,142,0.52)'; g.lineWidth = Math.max(1.2, w*0.36);
          trace(-w*0.12, -w*0.12); g.stroke();
          g.strokeStyle = '#27201c'; g.lineWidth = Math.max(1.2, w*0.26);
          g.setLineDash([Math.max(3, w*0.55), Math.max(3, w*0.55)]);
          trace(w*0.24, w*0.24); g.stroke();
        }
        g.restore();
        return;
      }
      g.save(); g.strokeStyle=l.color; g.lineWidth=l.width; g.lineCap='round'; g.lineJoin='round';
      if(l.stroke==='dashed') g.setLineDash([14,8]);
      else if(l.stroke==='dotted') g.setLineDash([2,7]);
      g.globalAlpha*=0.9;
      g.beginPath(); l.points.forEach((pt,i)=> i?g.lineTo(pt[0],pt[1]):g.moveTo(pt[0],pt[1]));
      g.stroke(); g.restore();
    });
    S.shapes.forEach(s=>{
      if(!s.points||s.points.length<3) return;
      if(s.cityKind==='field' && typeof drawCityPlowedField==='function'){
        drawCityPlowedField(g, s.points, s.angle, { spacing:s.spacing, seed:s.seed, fence:s.fence });
        if(S.selectedShape===S.shapes.indexOf(s)){
          g.save(); g.strokeStyle='#ffd75a'; g.setLineDash([6,4]); g.lineWidth=2;
          g.beginPath(); s.points.forEach((pt,i)=> i?g.lineTo(pt[0],pt[1]):g.moveTo(pt[0],pt[1])); g.closePath(); g.stroke(); g.restore();
        }
        return;
      }
      if(s.cityKind==='orchard' && typeof drawCityOrchard==='function'){
        drawCityOrchard(g, s.points, { spacing:s.spacing, treeRadius:s.treeRadius, angle:s.angle, seed:s.seed, fence:s.fence });
        if(S.selectedShape===S.shapes.indexOf(s)){
          g.save(); g.strokeStyle='#ffd75a'; g.setLineDash([6,4]); g.lineWidth=2;
          g.beginPath(); s.points.forEach((pt,i)=> i?g.lineTo(pt[0],pt[1]):g.moveTo(pt[0],pt[1])); g.closePath(); g.stroke(); g.restore();
        }
        return;
      }
      g.save(); g.globalAlpha*=Math.max(0,Math.min(1,(s.fillOp??0.45)));
      if(s.fill==='texture'){
        const pat=patternFor(g,s.tex||'grass');
        if(s.texScale){ pat.setTransform && pat.setTransform(new DOMMatrix([s.texScale/60,0,0,s.texScale/60,0,0])); }
        g.fillStyle=pat; g.beginPath(); s.points.forEach((pt,i)=> i?g.lineTo(pt[0],pt[1]):g.moveTo(pt[0],pt[1])); g.closePath(); g.fill();
      } else if(s.fill==='solid'){
        g.fillStyle=s.fillColor||'#7fae4c'; g.beginPath(); s.points.forEach((pt,i)=> i?g.lineTo(pt[0],pt[1]):g.moveTo(pt[0],pt[1])); g.closePath(); g.fill();
      }
      g.globalAlpha=1;
      if(s.stroke!=='none' && s.width>0){
        g.strokeStyle=s.color; g.lineWidth=s.width; g.lineJoin='round';
        if(s.stroke==='dashed') g.setLineDash([14,8]);
        else if(s.stroke==='dotted') g.setLineDash([2,7]);
        g.beginPath(); s.points.forEach((pt,i)=> i?g.lineTo(pt[0],pt[1]):g.moveTo(pt[0],pt[1])); g.closePath(); g.stroke();
      }
      if(s.__lead){
        g.save(); g.strokeStyle=s.color; g.lineWidth=Math.max(1,(s.width||3)*0.7); g.setLineDash([6,6]); g.globalAlpha=.7;
        g.beginPath();
        const last=s.points[s.points.length-1];
        g.moveTo(last[0],last[1]); g.lineTo(s.__lead[0],s.__lead[1]);
        if(s.points.length>1){ g.moveTo(s.__lead[0],s.__lead[1]); g.lineTo(s.points[0][0],s.points[0][1]); }
        g.stroke(); g.restore();
      }
      if(S.selectedShape===S.shapes.indexOf(s)){
        g.save(); g.strokeStyle='#ffd75a'; g.setLineDash([6,4]); g.lineWidth=2;
        g.beginPath(); s.points.forEach((pt,i)=> i?g.lineTo(pt[0],pt[1]):g.moveTo(pt[0],pt[1])); g.closePath(); g.stroke(); g.restore();
      }
      g.restore();
    });
    S.paths.forEach(p=>{
      if(!p || !p.points || p.points.length < 2) return;
      if(p.kind==='cliff' && typeof drawCityCliffBand==='function'){
        drawCityCliffBand(g, p.points, { width:p.width||28, tiers:p.tiers||3, side:p.side||1, seed:p.seed });
        return;
      }
      if((p.kind==='rail' || p.roadClass==='rail') && typeof drawCityDirtRoad==='function'){
        drawCityDirtRoad(g, p.points, p.width||10, { surface:'rail', seed:p.seed });
        return;
      }
      if(p.kind!=='road') return;             // rivers are painted by drawRiversPass
      if((S.subtheme==='cityTopdown' || p.surface || p.cityStyle) && typeof drawCityDirtRoad==='function'){
        const era = (S.cityMeta && S.cityMeta.era) || 'frontier';
        const defaultSurf = (era==='modern' || era==='contemporary') ? 'asphalt' : ((era==='classical' || era==='medieval' || era==='renaissance') ? 'cobble' : 'dirt');
        drawCityDirtRoad(g, p.points, p.width||10, { surface:p.surface || defaultSurf, seed:p.seed });
        return;
      }
      g.save(); g.lineCap='round'; g.lineJoin='round';
      const cls = ROAD_CLASSES[p.roadClass]||ROAD_CLASSES.road;

      // A road is drawn three times: a dark casing underneath, the road surface
      // on top, then traffic wear. One stroke of beige on green land disappears;
      // the casing is what makes a road read as a built thing.
      //
      // `wobble` offsets the centre line by a fraction of the width using a sine
      // of the path length, so a cart track meanders and a highway runs straight.
      // Without it every road is an identical ruled line, which was the complaint.
      const pts = [];
      let len = 0;
      for(let i=0;i<p.points.length;i++){
        const [x,y]=p.points[i];
        if(i>0){ const [px,py]=p.points[i-1]; len += Math.hypot(x-px,y-py); }
        const wob = (p.wobble!=null?p.wobble:cls.wobble);
        const w = wob * Math.sin(len/26 + (p.seed||0)) * (p.width*0.5 + 2.2);
        const n = p.points[Math.min(i+1,p.points.length-1)], q = p.points[Math.max(i-1,0)];
        const dx = n[0]-q[0], dy = n[1]-q[1], d = Math.hypot(dx,dy)||1;
        pts.push([x + (-dy/d)*w, y + (dx/d)*w]);
      }
      const trace = () => { g.beginPath(); pts.forEach((pt,i)=> i?g.lineTo(pt[0],pt[1]):g.moveTo(pt[0],pt[1])); };

      g.globalAlpha *= (p.alpha!=null?p.alpha:0.95);
      // casing: a rim, not a sleeve. Only the sides get it, so the road ends
      // flush instead of poking out of a dark tube.
      g.strokeStyle='rgba(43,33,24,.5)'; g.lineWidth=p.width+cls.casing*2; g.setLineDash([]);
      g.lineCap='round'; trace(); g.stroke();
      // surface
      g.strokeStyle=p.color; g.lineWidth=p.width;
      if(cls.dash) g.setLineDash(cls.dash); else g.setLineDash([]);
      trace(); g.stroke();
      // traffic wear: a lighter inner line on the busy roads only
      if(cls.traffic>0.4 && p.width>=3){
        g.setLineDash([]); g.strokeStyle='rgba(239,227,194,'+(0.10+cls.traffic*0.16).toFixed(2)+')';
        g.lineWidth=Math.max(1,p.width*0.28); trace(); g.stroke();
      }
      g.restore();
    });
    // Pinned travel routes (from Ruler M -> Pin route): dashed journey line + waypoints
    (S.routes || []).forEach(rt => {
      if(rt.visible === false || !rt.points || rt.points.length < 2) return;
      g.save();
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      rt.points.forEach((pt, idx) => idx ? g.lineTo(pt[0], pt[1]) : g.moveTo(pt[0], pt[1]));
      g.strokeStyle = 'rgba(242,227,208,.78)'; g.lineWidth = 6; g.setLineDash([]); g.stroke();
      g.strokeStyle = rt.color || '#9c3d12'; g.lineWidth = 3;
      g.setLineDash(Array.isArray(rt.dash) ? rt.dash : [10, 6]); g.stroke();
      g.setLineDash([]);
      rt.points.forEach((pt, idx) => {
        const end = (idx === 0 || idx === rt.points.length - 1);
        g.beginPath(); g.arc(pt[0], pt[1], end ? 5.5 : 3.5, 0, Math.PI * 2);
        g.fillStyle = end ? (rt.color || '#9c3d12') : '#f2e3d0'; g.fill();
        g.lineWidth = 1.6; g.strokeStyle = end ? '#f2e3d0' : (rt.color || '#9c3d12'); g.stroke();
      });
      g.restore();
    });
    return;
  }
  if(kind==='objects'){
    // Only the objects that belong to this band. `band` is not just a label for
    // the layer list: the draw order is the layer order, so an object must be
    // filtered here or a Ground stamp would ride on top of an Overlay one.
    // bandOf() falls back to Props, so every object placed before bands existed
    // keeps drawing exactly where it used to.
    S.objects.forEach((o,i)=>{
      if(layerId && bandOf(o)!==layerId) return;
      // A coat of arms is its own kind of object: vector, drawn at its own size,
      // no sprite file. It goes through the same band filter as a stamp so the
      // layer panel controls it, and through the same selection ring so it can be
      // picked, moved and deleted like anything else on the map.
      if(o.type==='heraldry' && o.heraldry){
        drawHeraldry(g, o.heraldry, o.x, o.y, o.size||34);
      } else {
        drawStamp(g,o.type,o.x,o.y,o.size,o.rot,o.flip,o.meta);
      }
      if(S.selected===i){
        // The ring is the hit area, so it has to be drawn from the same constant
        // the click tests against — STAMP_HIT — and follow the stamp's rotation.
        g.save(); g.strokeStyle='#ffd75a'; g.setLineDash([6,4]); g.lineWidth=2;
        g.translate(o.x,o.y); g.rotate((o.rot||0)*Math.PI/180);
        const r = o.size * (typeof STAMP_HIT==='number' ? STAMP_HIT : 0.62);
        g.beginPath(); g.ellipse(0,0,r,r,0,0,7); g.stroke();
        g.restore();
      }
    });
    return;
  }
  if(kind==='labels'){
    // Pinned route travel-time cartouches sit above stamps so mountains never hide them
    (S.routes || []).forEach(rt => {
      if(rt.visible === false || !rt.points || rt.points.length < 2) return;
      g.save();
      const midIdx = Math.floor((rt.points.length - 1) / 2);
      const a = rt.points[midIdx], b = rt.points[Math.min(midIdx + 1, rt.points.length - 1)];
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - 14;
      const modeLbl = (typeof t === 'function' && T && T['route.mode.' + (rt.mode || 'horse')])
        ? t('route.mode.' + (rt.mode || 'horse')) : (rt.mode || 'Horse');
      const badgeTxt = `${modeLbl} · ${rt.daysLabel || rt.distLabel || ''}`.trim();
      g.font = '700 13px Georgia, serif';
      const tw = g.measureText(badgeTxt).width;
      const bw = tw + 16, bh = 22;
      g.fillStyle = 'rgba(242,227,208,.94)';
      g.strokeStyle = rt.color || '#7c3908';
      g.lineWidth = 1.4;
      g.fillRect(mx - bw / 2, my - bh / 2, bw, bh);
      g.strokeRect(mx - bw / 2, my - bh / 2, bw, bh);
      g.fillStyle = '#241a10';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(badgeTxt, mx, my + 0.5);
      g.restore();
    });
    const _samplePolyline = (pts, dist) => {
      if(!pts || pts.length < 2){
        const p0 = (pts && pts[0]) || [0, 0];
        return { x: p0[0], y: p0[1], ang: 0 };
      }
      if(dist < 0){
        const ax = pts[0][0], ay = pts[0][1], bx = pts[1][0], by = pts[1][1];
        const seg = Math.hypot(bx - ax, by - ay);
        const ang = Math.atan2(by - ay, bx - ax);
        const k = seg > 1e-4 ? dist / seg : 0;
        return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, ang };
      }
      let acc = 0;
      for(let i = 0; i < pts.length - 1; i++){
        const ax = pts[i][0], ay = pts[i][1], bx = pts[i + 1][0], by = pts[i + 1][1];
        const seg = Math.hypot(bx - ax, by - ay);
        const isLast = (i === pts.length - 2);
        if(acc + seg >= dist || isLast){
          const k = seg > 1e-4 ? (isLast ? Math.max(0, (dist - acc) / seg) : Math.max(0, Math.min(1, (dist - acc) / seg))) : 0;
          return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, ang: Math.atan2(by - ay, bx - ax) };
        }
        acc += seg;
      }
      const p0 = pts[0];
      return { x: p0[0], y: p0[1], ang: 0 };
    };
    const _drawCurvedOrTracked = (t) => {
      const str = String(t.text || '');
      if(!str) return;
      const chars = Array.from(str);
      const track = Number(t.tracking) || 0;
      const widths = chars.map(ch => g.measureText(ch).width);
      const totalW = widths.reduce((a, b) => a + b, 0) + track * Math.max(0, chars.length - 1);
      const hasCurve = Array.isArray(t.curve) && t.curve.length >= 2;
      const arcVal = (typeof t.arc === 'number' && Math.abs(t.arc) > 0.5) ? t.arc : 0;
      g.lineJoin = 'round';
      if(hasCurve){
        let poly = t.curve;
        if(poly[0][0] > poly[poly.length - 1][0]) poly = poly.slice().reverse();
        let polyLen = 0;
        for(let i = 0; i < poly.length - 1; i++) polyLen += Math.hypot(poly[i+1][0]-poly[i][0], poly[i+1][1]-poly[i][1]);
        // Extend symmetrically along start/end tangents when text exceeds spine length
        let cursor = (polyLen - totalW) * 0.5;
        for(let pass = 0; pass < 2; pass++){
          let s = cursor;
          for(let ci = 0; ci < chars.length; ci++){
            const ch = chars[ci], cw = widths[ci];
            const samp = _samplePolyline(poly, s + cw * 0.5);
            g.save();
            g.translate(samp.x, samp.y);
            g.rotate(samp.ang);
            if(pass === 0) g.strokeText(ch, 0, 0);
            else g.fillText(ch, 0, 0);
            g.restore();
            s += cw + track;
          }
        }
        return;
      }
      if(arcVal){
        const span = Math.max(totalW * 1.05, 40);
        const startX = -totalW * 0.5;
        for(let pass = 0; pass < 2; pass++){
          let cur = startX;
          for(let ci = 0; ci < chars.length; ci++){
            const ch = chars[ci], cw = widths[ci];
            const mid = cur + cw * 0.5;
            const u = mid / (span * 0.5);
            const dy = -arcVal * (1 - u * u);
            const slope = (2 * arcVal * u) / (span * 0.5);
            g.save();
            g.translate(t.x + mid, t.y + dy);
            g.rotate(Math.atan(slope));
            if(pass === 0) g.strokeText(ch, 0, 0);
            else g.fillText(ch, 0, 0);
            g.restore();
            cur += cw + track;
          }
        }
        return;
      }
      // Straight with tracking
      const startX = t.x - totalW * 0.5;
      for(let pass = 0; pass < 2; pass++){
        let cur = startX;
        for(let ci = 0; ci < chars.length; ci++){
          const ch = chars[ci], cw = widths[ci];
          if(pass === 0) g.strokeText(ch, cur + cw * 0.5, t.y);
          else g.fillText(ch, cur + cw * 0.5, t.y);
          cur += cw + track;
        }
      }
    };
    S.texts.forEach((t,i)=>{
      g.save();
      const weight = t.weight || 700;
      const italic = t.italic ? 'italic ' : '';
      g.font = `${italic}${weight} ${t.size}px ${t.font || 'Georgia'}`;
      g.textAlign='center'; g.textBaseline='middle';
      g.lineJoin='round';
      g.lineWidth = t.haloWidth != null ? t.haloWidth : Math.max(3, t.size / 6.5);
      g.strokeStyle = t.halo || 'rgba(239,227,194,.85)';
      g.fillStyle = t.color || INK;
      const isRich = (Array.isArray(t.curve) && t.curve.length >= 2) || (typeof t.arc === 'number' && Math.abs(t.arc) > 0.5) || (Number(t.tracking) > 0);
      if(isRich){
        if(t.alpha != null) g.globalAlpha *= t.alpha;
        _drawCurvedOrTracked(t);
      } else {
        if(t.alpha != null) g.globalAlpha *= t.alpha;
        g.strokeText(t.text,t.x,t.y);
        g.fillText(t.text,t.x,t.y);
      }
      if(S.selectedText===i){ g.strokeStyle='#ffd75a'; g.setLineDash([6,4]); g.lineWidth=2; const w=g.measureText(t.text).width + Math.max(0,(t.tracking||0)*Math.max(0,String(t.text||'').length-1)); g.strokeRect(t.x-w/2-8,t.y-t.size/2-6,w+16,t.size+12); }
      g.restore();
    });
    return;
  }
  if(kind==='texture'){
    if(!g.__painted) return;
  }
}


