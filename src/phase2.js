/* RealmForge — Phase 2 smart cartography & RPG/book studio
   F2a: Relief-following rivers (valley-snapping downhill from source to sea)
   F2b: Fog of War layer (reveal/cover brush, GM translucent vs Player opaque view)
   F2c: Book Print Studio (300 DPI presets: A4, 6x9", Double Spread + spine fold guide, B&W interior)
   Spliced into index.html by tools/build.py; do not edit the built file. */

/* ---------- F2a: Valley-snapping relief rivers ---------- */
function sampleElevationAt(px, py){
  if(typeof LW_WORLD !== 'undefined' && LW_WORLD.height && LW_WORLD.heightW > 1 && LW_WORLD.heightH > 1){
    const fx = Math.max(0, Math.min(LW_WORLD.heightW - 1.001, px / W * (LW_WORLD.heightW - 1)));
    const fy = Math.max(0, Math.min(LW_WORLD.heightH - 1.001, py / H * (LW_WORLD.heightH - 1)));
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = fx - x0, ty = fy - y0;
    const h = LW_WORLD.height, hw = LW_WORLD.heightW;
    const h00 = h[y0 * hw + x0], h10 = h[y0 * hw + x0 + 1];
    const h01 = h[(y0 + 1) * hw + x0], h11 = h[(y0 + 1) * hw + x0 + 1];
    return (h00 * (1 - tx) + h10 * tx) * (1 - ty) + (h01 * (1 - tx) + h11 * tx) * ty;
  }
  // Fallback for hand-sculpted maps without a heightfield: radial distance to sea + smooth FBM
  let minD = 260;
  for(let a = 0; a < 12; a++){
    const ang = a * Math.PI / 6;
    for(let d = 14; d <= 260; d += 18){
      if(!isLand(px + Math.cos(ang) * d, py + Math.sin(ang) * d)){
        if(d < minD) minD = d;
        break;
      }
    }
  }
  return (minD / 260) * 0.8 + fbm(px * 0.008 + 7, py * 0.008 + 13, 3) * 0.25;
}

function chaikinSmoothPts(pts, passes){
  let cur = pts;
  for(let p = 0; p < (passes || 2); p++){
    if(cur.length < 3) break;
    const next = [cur[0]];
    for(let i = 0; i < cur.length - 1; i++){
      const a = cur[i], b = cur[i + 1];
      next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      next.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    next.push(cur[cur.length - 1]);
    cur = next;
  }
  return cur;
}

function traceReliefRiver(sx, sy){
  if(!isLand(sx, sy)){
    toast(t('toast.k.river_start_on_land'));
    return null;
  }
  const STEP = 14;
  const MAX_STEPS = 160;
  const pts = [[sx, sy]];
  const visited = new Set([Math.round(sx / STEP) + ',' + Math.round(sy / STEP)]);
  let cx = sx, cy = sy;
  let prevAng = null;
  const DIRS = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [0.707, 0.707], [-0.707, 0.707], [0.707, -0.707], [-0.707, -0.707]
  ];
  for(let s = 0; s < MAX_STEPS; s++){
    let bestPt = null, bestScore = Infinity;
    for(const [dx, dy] of DIRS){
      const nx = cx + dx * STEP;
      const ny = cy + dy * STEP;
      if(nx < 4 || nx > W - 4 || ny < 4 || ny > H - 4){
        bestPt = [Math.max(0, Math.min(W, nx)), Math.max(0, Math.min(H, ny)), true];
        break;
      }
      const key = Math.round(nx / STEP) + ',' + Math.round(ny / STEP);
      if(visited.has(key)) continue;
      if(!isLand(nx, ny)){
        // Reached the sea or a lake: land cleanly just past the shore
        bestPt = [nx, ny, true];
        break;
      }
      const elev = sampleElevationAt(nx, ny);
      const ang = Math.atan2(dy, dx);
      // Gentle forward momentum + organic meander wobble prevents unnatural zigzags
      let mom = 0;
      if(prevAng != null){
        let da = Math.abs(ang - prevAng);
        if(da > Math.PI) da = 2 * Math.PI - da;
        mom = da * 0.025;
      }
      const meander = (fbm(nx * 0.015 + s * 0.07, ny * 0.015 + 31, 2) - 0.5) * 0.035;
      const score = elev + mom + meander;
      if(score < bestScore){
        bestScore = score;
        bestPt = [nx, ny, false, ang];
      }
    }
    if(!bestPt) break;
    cx = bestPt[0]; cy = bestPt[1];
    pts.push([cx, cy]);
    visited.add(Math.round(cx / STEP) + ',' + Math.round(cy / STEP));
    if(bestPt[2]) break; // hit sea or edge
    prevAng = bestPt[3];
  }
  if(pts.length < 2) return null;
  const smooth = chaikinSmoothPts(pts, 2);
  const wEl = document.getElementById('lsWidthLine');
  const baseW = Math.max(3, Math.min(10, Number(wEl && wEl.value) || 5));
  const river = {
    points: smooth,
    kind: 'river',
    color: '#3a7ca5',
    width: baseW,
    tapered: true,
    dash: false
  };
  S.paths.push(river);
  render();
  pushHistory();
  toast(t('toast.k.river_traced', { pts: pts.length }));
  return river;
}

/* ---------- F2b: Fog of War (RPG table mist) ---------- */
function fillFog(){
  if(!fogCtx) return;
  fogCtx.save();
  fogCtx.globalCompositeOperation = 'source-over';
  fogCtx.fillStyle = '#1b262e';
  fogCtx.fillRect(0, 0, W, H);
  fogCtx.restore();
  if(typeof markPixelsDirty === 'function') markPixelsDirty('fog');
}

function clearFog(){
  if(!fogCtx) return;
  fogCtx.clearRect(0, 0, W, H);
  if(typeof markPixelsDirty === 'function') markPixelsDirty('fog');
}

function paintFog(x, y, mode){
  if(!fogCtx) return;
  const isReveal = (mode || S.fogMode || 'reveal') === 'reveal';
  const r = Math.max(20, Number(S.fogBrushSize) || 110) * 0.5;
  fogCtx.save();
  fogCtx.globalCompositeOperation = isReveal ? 'destination-out' : 'source-over';
  const gr = fogCtx.createRadialGradient(x, y, r * 0.25, x, y, r);
  if(isReveal){
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(0.7, 'rgba(0,0,0,0.82)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
  } else {
    gr.addColorStop(0, 'rgba(27,38,46,1)');
    gr.addColorStop(0.7, 'rgba(27,38,46,0.85)');
    gr.addColorStop(1, 'rgba(27,38,46,0)');
  }
  fogCtx.fillStyle = gr;
  fogCtx.beginPath();
  fogCtx.arc(x, y, r, 0, Math.PI * 2);
  fogCtx.fill();
  fogCtx.restore();
  if(typeof markPixelsDirty === 'function') markPixelsDirty('fog');
}

function syncFogUI(){
  const cb = document.getElementById('fogEnableCheck');
  const box = document.getElementById('fogControls');
  const pv = document.getElementById('fogPlayerCheck');
  const rev = document.getElementById('fogRevealBtn');
  const cov = document.getElementById('fogCoverBtn');
  const sz = document.getElementById('fogBrushSize');
  const szV = document.getElementById('fogBrushSizeVal');
  if(cb) cb.checked = !!S.fogEnabled;
  if(box) box.hidden = !S.fogEnabled;
  if(pv) pv.checked = !!S.fogPlayerView;
  if(rev) rev.classList.toggle('active', S.tool === 'fog' && S.fogMode === 'reveal');
  if(cov) cov.classList.toggle('active', S.tool === 'fog' && S.fogMode === 'cover');
  if(sz) sz.value = String(S.fogBrushSize || 110);
  if(szV) szV.textContent = String(S.fogBrushSize || 110);
}

/* ---------- F2c: Book Print Studio (300 DPI + Spine Fold Guide) ---------- */
const PRINT_PRESETS = {
  a4:        { w: 3508, h: 2480, spread: false, label: 'A4 (300 DPI)' },
  book6x9:   { w: 1800, h: 2700, spread: false, label: '6×9" Single (300 DPI)' },
  spread6x9: { w: 3600, h: 2700, spread: true,  label: '6×9" Spread (300 DPI)' },
  a5:        { w: 2480, h: 1748, spread: false, label: 'A5 (300 DPI)' }
};

function renderBookPrintCanvas(presetKey, bwInterior){
  const key = PRINT_PRESETS[presetKey] ? presetKey : 'spread6x9';
  const pr = PRINT_PRESETS[key];
  const out = makeCanvas(pr.w, pr.h);
  const g = out.getContext('2d');
  // Paper bleed background
  g.fillStyle = bwInterior ? '#fbfaf6' : '#f2e3d0';
  g.fillRect(0, 0, pr.w, pr.h);

  const prevMode = S.renderMode;
  if(bwInterior) S.renderMode = 'vivid';
  try {
    // Fit full map cleanly inside print trim with 3% bleed margin
    const pad = Math.round(Math.min(pr.w, pr.h) * 0.03);
    const aw = pr.w - pad * 2, ah = pr.h - pad * 2;
    const sc = Math.min(aw / W, ah / H);
    const dw = Math.round(W * sc), dh = Math.round(H * sc);
    const dx = Math.round((pr.w - dw) / 2), dy = Math.round((pr.h - dh) / 2);
    const mapCv = makeCanvas(dw, dh);
    const mg = mapCv.getContext('2d');
    render(mg, dw, dh);
    if(bwInterior){
      // Single-pass high-contrast book B&W luminance conversion (50x faster than 10 per-layer 300 DPI CSS filters)
      const img = mg.getImageData(0, 0, dw, dh);
      const d = img.data;
      for(let i = 0; i < d.length; i += 4){
        const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
        let v = ((lum - 128) * 1.42 + 128) * 1.08;
        v = v * 0.88 + 255 * 0.12;
        if(v < 0) v = 0; else if(v > 255) v = 255;
        d[i] = d[i + 1] = d[i + 2] = v;
      }
      mg.putImageData(img, 0, 0);
    }
    g.drawImage(mapCv, dx, dy);
    // Subtle crop/spine fold ticks on outer margin for double-page book spreads
    if(pr.spread){
      const cx = pr.w / 2;
      g.strokeStyle = bwInterior ? 'rgba(30,30,30,.55)' : 'rgba(60,44,24,.45)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx, 0); g.lineTo(cx, Math.max(12, pad * 0.7));
      g.moveTo(cx, pr.h); g.lineTo(cx, pr.h - Math.max(12, pad * 0.7));
      g.stroke();
    }
  } finally {
    S.renderMode = prevMode;
  }
  return { canvas: out, preset: pr, key };
}

function exportBookPrint(){
  const presetKey = document.getElementById('printPreset')?.value || 'spread6x9';
  const bw = !!document.getElementById('printBwCheck')?.checked;
  const res = renderBookPrintCanvas(presetKey, bw);
  const slug = ((document.getElementById('mapName')?.value || 'realmforge').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'realmforge');
  const a = document.createElement('a');
  a.download = `${slug}-print-${res.key}-300dpi.png`;
  a.href = res.canvas.toDataURL('image/png');
  a.click();
  toast(t('toast.k.print_exported', { w: res.preset.w, h: res.preset.h }));
  return res;
}

/* ---------- Wire Phase 2 UI controls ---------- */
if(HAS_DOM){
  const raf = document.getElementById('riverAutoFlow');
  if(raf) raf.addEventListener('change', e => { S.riverAutoFlow = !!e.target.checked; });

  const fogEn = document.getElementById('fogEnableCheck');
  if(fogEn) fogEn.addEventListener('change', e => {
    const on = !!e.target.checked;
    S.fogEnabled = on;
    // If enabling fog for the first time on a clean canvas, shroud the map automatically
    if(on && fogCtx){
      const probe = fogCtx.getImageData(W >> 1, H >> 1, 1, 1).data[3];
      const probe2 = fogCtx.getImageData(10, 10, 1, 1).data[3];
      if(probe === 0 && probe2 === 0) fillFog();
    }
    syncFogUI();
    render();
    if(typeof renderOverlay === 'function') renderOverlay();
    pushHistory();
  });

  const fogPv = document.getElementById('fogPlayerCheck');
  if(fogPv) fogPv.addEventListener('change', e => {
    S.fogPlayerView = !!e.target.checked;
    syncFogUI();
    render();
    if(typeof renderOverlay === 'function') renderOverlay();
  });

  const fogRev = document.getElementById('fogRevealBtn');
  if(fogRev) fogRev.addEventListener('click', () => {
    S.fogEnabled = true; S.fogMode = 'reveal'; S.tool = 'fog';
    syncFogUI();
    if(canvas) canvas.style.cursor = 'crosshair';
    toast(t('toast.k.fog_reveal_ready'));
  });

  const fogCov = document.getElementById('fogCoverBtn');
  if(fogCov) fogCov.addEventListener('click', () => {
    S.fogEnabled = true; S.fogMode = 'cover'; S.tool = 'fog';
    syncFogUI();
    if(canvas) canvas.style.cursor = 'crosshair';
    toast(t('toast.k.fog_cover_ready'));
  });

  const fogSz = document.getElementById('fogBrushSize');
  if(fogSz) fogSz.addEventListener('input', e => {
    S.fogBrushSize = +e.target.value;
    const v = document.getElementById('fogBrushSizeVal');
    if(v) v.textContent = e.target.value;
  });

  const fogFill = document.getElementById('fogFillAllBtn');
  if(fogFill) fogFill.addEventListener('click', () => {
    S.fogEnabled = true; fillFog(); syncFogUI(); render(); pushHistory();
  });

  const fogClr = document.getElementById('fogClearAllBtn');
  if(fogClr) fogClr.addEventListener('click', () => {
    clearFog(); render(); pushHistory();
  });

  const foldCb = document.getElementById('printShowFold');
  if(foldCb) foldCb.addEventListener('change', e => {
    S.showPrintFold = !!e.target.checked;
    if(typeof renderOverlay === 'function') renderOverlay();
  });

  const printBtn = document.getElementById('printExportBtn');
  if(printBtn) printBtn.addEventListener('click', exportBookPrint);
}
