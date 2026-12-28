/* RealmForge — interaction
   Pan, zoom and all pointer input.
   Spliced into index.html by tools/build.py; do not edit the built file. */

/* ---------- view: CSS zoom + transform pan + HiDPI/zoom backing scale ---------- */
function targetCanvasScale(){
  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? Math.min(2, window.devicePixelRatio) : 1;
  const z = (S && S.view && S.view.scale) ? S.view.scale : 1;
  const desired = Math.max(dpr, z * dpr);
  if(desired <= 1.05) return 1;
  const maxDim = 3200;
  const capped = Math.min(2.25, desired, maxDim / Math.max(W, H));
  return Math.max(1, Math.round(capped * 4) / 4);
}
function syncDisplayCanvasResolution(){
  if(!canvas || !W || !H) return 1;
  const ds = targetCanvasScale();
  const tw = Math.round(W * ds), th = Math.round(H * ds);
  if(canvas.width !== tw || canvas.height !== th){
    canvas.width = tw;
    canvas.height = th;
  }
  S._canvasScale = ds;
  return ds;
}
function applyView(){
  const w = (W*S.view.scale)+'px';
  const h = (H*S.view.scale)+'px';
  const tr = `translate(calc(-50% + ${S.view.panX}px), calc(-50% + ${S.view.panY}px))`;
  canvas.style.width = w;
  canvas.style.height = h;
  canvas.style.transform = tr;
  if(overlayCanvas){
    overlayCanvas.style.width = w;
    overlayCanvas.style.height = h;
    overlayCanvas.style.transform = tr;
  }
  document.getElementById('zoomLabel').textContent=Math.round(S.view.scale*100)+'%';
}
function fitView(){
  const wrapW=wrap.clientWidth, wrapH=wrap.clientHeight;
  // A hidden editor has no box to measure: clientWidth/clientHeight are 0, the
  // computed scale collapses to the 0.15 floor, and the canvas is resized to a
  // sliver. Two things call fitView while the editor is not on screen — the
  // self-test's view check, and the small-layout switch when the window is
  // resized on the home. Neither should touch the view.
  if(!wrapW || !wrapH) return;
  const small = document.body.classList.contains('small-ui');
  // The 48 px gutter keeps the map off the frame on a desktop. On a phone it is
  // 12% of the width, so the small layout gets a 16 px one instead.
  const pad = small ? 16 : 48;
  let scale = Math.min((wrapW-pad)/W, (wrapH-pad)/H);
  // Decided with the user (2026-11-27): on a phone the whole map is on screen,
  // title and compass included. It is small — 374×234 on a 390×844 — but nothing
  // is cropped and nothing is hidden. The cost is paid where it shows: the brush
  // is sized in map pixels, so at this scale an 80 px brush lands 19 px wide on
  // screen. `brushScreenPx` below converts back, so the slider keeps meaning
  // "this many pixels under my finger" no matter what the zoom is.
  S.view.scale = Math.max(.15, Math.min(4, scale));
  S.view.panX=0; S.view.panY=0;
  applyView(); render();
}
function setZoom(ns){
  S.view.scale=Math.max(.15,Math.min(4,ns));
  applyView(); render();
}
function pointInPoly(x,y,pts){
  let inside=false;
  if(!pts||pts.length<3) return false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const xi=pts[i][0],yi=pts[i][1],xj=pts[j][0],yj=pts[j][1];
    if(((yi>y)!==(yj>y)) && (x < (xj-xi)*(y-yi)/(yj-yi)+xi)) inside=!inside;
  }
  return inside;
}
function toMap(e){
  const rect = canvas.getBoundingClientRect();
  return { x:(e.clientX-rect.left)/rect.width*W, y:(e.clientY-rect.top)/rect.height*H };
}

/* ---------- pointer handling ---------- */
let dragObj=-1, dragText=-1, moved=false, dragCompass=false, dragGizmo=null;

/* ---------- lightweight overlay: stamp ghost preview & transform gizmo ---------- */
function stampGizmo(o){
  if(!o || objLocked(o)) return null;
  const band = bandOf(o);
  if(!isVisible(band) || layerLocked(band)) return null;
  const sc = Math.max(0.35, S.view.scale || 1);
  const hitFactor = typeof STAMP_HIT === 'number' ? STAMP_HIT : 0.62;
  const r = o.size * hitFactor;
  const rad = (o.rot || 0) * Math.PI / 180;
  const ca = Math.cos(rad), sa = Math.sin(rad);
  const toW = (lx, ly) => ({ x: o.x + lx * ca - ly * sa, y: o.y + lx * sa + ly * ca });
  const stem = toW(0, -r);
  const rot = toW(0, -(r + 26 / sc));
  const d = r * 0.70710678;
  const scale = toW(d, d);
  return {
    r, sc, rad, stem, rot, scale,
    hitR: Math.max(12, 13 / sc),
    visR: Math.max(5.5, 6.5 / sc)
  };
}
function activeGizmoTarget(){
  if(S.tool !== 'select' && S.tool !== 'stamp') return null;
  if((S.selectedMulti || []).length > 1) return null;
  if(S.selected == null || !S.objects[S.selected]) return null;
  const o = S.objects[S.selected];
  const g = stampGizmo(o);
  return g ? { idx: S.selected, obj: o, g } : null;
}
function gizmoHit(p){
  const t = activeGizmoTarget();
  if(!t) return null;
  if(Math.hypot(p.x - t.g.rot.x, p.y - t.g.rot.y) <= t.g.hitR) return { kind: 'rotate', idx: t.idx, obj: t.obj, g: t.g };
  if(Math.hypot(p.x - t.g.scale.x, p.y - t.g.scale.y) <= t.g.hitR) return { kind: 'scale', idx: t.idx, obj: t.obj, g: t.g };
  return null;
}
function renderOverlay(){
  if(!overlayCtx || !overlayCanvas) return;
  const ds = (S && S._canvasScale) || 1;
  const ow = Math.round(W * ds), oh = Math.round(H * ds);
  if(overlayCanvas.width !== ow || overlayCanvas.height !== oh){
    overlayCanvas.width = ow; overlayCanvas.height = oh;
  }
  const og = overlayCtx;
  og.setTransform(1,0,0,1,0,0);
  og.clearRect(0,0,ow,oh);
  og.setTransform(ow/W,0,0,oh/H,0,0);
  const sc = Math.max(0.35, S.view.scale || 1);

  // 1. Live stamp ghost preview (hovering with Stamp tool, mouse only, never exported)
  if(S.tool === 'stamp' && S._hoverPt && !S.panStart && !S.spaceDown && dragObj < 0 && !dragGizmo && !S._hoverGizmo && S.stamp){
    const band = STAMP_BAND_IDS.includes(S.stampBand) ? S.stampBand : 'stampProps';
    if(isVisible(band) && !layerLocked(band)){
      const sid = (typeof S.stamp === 'string' && !S.stamp.startsWith('png:') && SPRITE_IDS.includes(S.stamp))
        ? ('png:' + S.stamp) : S.stamp;
      const sz = S.stampSize || S.brushSize;
      const pt = S._hoverPt;
      og.save();
      og.globalAlpha = 0.54;
      const rawSid = (typeof sid === 'string' && sid.startsWith('png:')) ? sid.slice(4) : sid;
      const pvMeta = (typeof rawSid === 'string' && rawSid.startsWith('td_'))
        ? { era: (S.cityMeta && S.cityMeta.era) || 'frontier', seed: 1337 }
        : undefined;
      drawStamp(og, sid, pt.x, pt.y, sz, 0, !!S.stampFlip, pvMeta);
      og.restore();

      const r = sz * (typeof STAMP_HIT === 'number' ? STAMP_HIT : 0.62);
      og.save();
      og.beginPath(); og.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      og.strokeStyle = 'rgba(20,16,10,.55)';
      og.lineWidth = 3 / sc;
      og.stroke();
      og.strokeStyle = 'rgba(255,215,90,.88)';
      og.lineWidth = 1.4 / sc;
      og.setLineDash([5 / sc, 4 / sc]);
      og.stroke();
      og.restore();
    }
  }

  // 2. On-canvas transform gizmo for a single unlocked selected stamp
  const target = activeGizmoTarget();
  if(target){
    const { obj: o, g } = target;
    const hoverK = dragGizmo ? dragGizmo.kind : S._hoverGizmo;
    const lw = 1.8 / sc;

    // Rotation stem
    og.save();
    og.lineCap = 'round';
    og.beginPath(); og.moveTo(g.stem.x, g.stem.y); og.lineTo(g.rot.x, g.rot.y);
    og.strokeStyle = 'rgba(20,16,10,.82)'; og.lineWidth = 3.6 / sc; og.stroke();
    og.strokeStyle = '#ffd75a'; og.lineWidth = lw; og.stroke();

    // Rotate knob (circle)
    const rRad = g.visR * (hoverK === 'rotate' ? 1.18 : 1);
    og.beginPath(); og.arc(g.rot.x, g.rot.y, rRad, 0, Math.PI * 2);
    og.fillStyle = hoverK === 'rotate' ? '#2e2416' : '#1a140d';
    og.fill();
    og.lineWidth = 2 / sc;
    og.strokeStyle = hoverK === 'rotate' ? '#fff2b2' : '#ffd75a';
    og.stroke();
    og.beginPath(); og.arc(g.rot.x, g.rot.y, rRad * 0.34, 0, Math.PI * 2);
    og.fillStyle = '#ffd75a'; og.fill();

    // Scale handle (rotated crisp square on lower-right of ring)
    const sHalf = g.visR * (hoverK === 'scale' ? 1.12 : 0.94);
    og.save();
    og.translate(g.scale.x, g.scale.y);
    og.rotate(g.rad);
    og.fillStyle = hoverK === 'scale' ? '#2e2416' : '#1a140d';
    og.strokeStyle = hoverK === 'scale' ? '#fff2b2' : '#ffd75a';
    og.lineWidth = 2 / sc;
    og.fillRect(-sHalf, -sHalf, sHalf * 2, sHalf * 2);
    og.strokeRect(-sHalf, -sHalf, sHalf * 2, sHalf * 2);
    og.restore();

    // Live readout pill during active transform drag
    if(dragGizmo){
      const label = dragGizmo.kind === 'scale'
        ? (Math.round(o.size) + ' px')
        : (Math.round(o.rot || 0) + '\u00b0');
      const anchor = dragGizmo.kind === 'scale' ? g.scale : g.rot;
      const fs = Math.round(12 / sc);
      og.font = `700 ${fs}px Georgia, serif`;
      const tw = og.measureText(label).width;
      const px = 8 / sc, py = 4 / sc;
      const bw = tw + px * 2, bh = fs + py * 2;
      const bx = Math.max(6, Math.min(W - bw - 6, anchor.x - bw / 2));
      const by = Math.max(6, anchor.y - bh - 12 / sc);
      og.fillStyle = '#1a140d';
      og.strokeStyle = '#c9a86a';
      og.lineWidth = 1.4 / sc;
      og.fillRect(bx, by, bw, bh);
      og.strokeRect(bx, by, bw, bh);
      og.fillStyle = '#efe3c2';
      og.textAlign = 'center'; og.textBaseline = 'middle';
      og.fillText(label, bx + bw / 2, by + bh / 2);
    }
    og.restore();
  }

  // 3. Interactive distance & travel-time ruler (P3) — never exported
  if(S.measuring){
    const pts = (S.measurePts || []).slice();
    const live = !S.measureLocked && S._hoverPt && pts.length > 0;
    const all = live ? pts.concat([S._hoverPt]) : pts;
    if(all.length >= 1){
      og.save();
      og.lineCap = 'round'; og.lineJoin = 'round';
      // Path strokes (dark halo + gold dashed line)
      if(all.length >= 2){
        og.beginPath();
        all.forEach((pt, idx) => idx ? og.lineTo(pt.x, pt.y) : og.moveTo(pt.x, pt.y));
        og.strokeStyle = 'rgba(20,16,10,.82)'; og.lineWidth = 4.6 / sc; og.setLineDash([]); og.stroke();
        og.strokeStyle = '#ffd75a'; og.lineWidth = 2.2 / sc; og.setLineDash([8 / sc, 5 / sc]); og.stroke();
        og.setLineDash([]);

        // Segment midpoint labels
        const span = Math.max(10, Number(S.scaleWidth) || 1000);
        const unitKey = S.scaleUnit || 'mi';
        const unitLbl = typeof t === 'function' ? t('measure.unit.' + unitKey) : unitKey;
        const fs = Math.round(12 / sc);
        og.font = `700 ${fs}px Georgia, serif`;
        for(let i = 1; i < all.length; i++){
          const a = all[i - 1], b = all[i];
          const segPx = Math.hypot(b.x - a.x, b.y - a.y);
          if(segPx < 18 / sc) continue;
          const segVal = segPx / W * span;
          const segTxt = (segVal >= 100 ? Math.round(segVal) : segVal.toFixed(1)) + ' ' + unitLbl;
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          const tw = og.measureText(segTxt).width;
          const px = 6 / sc, py = 3 / sc;
          const bw = tw + px * 2, bh = fs + py * 2;
          og.fillStyle = '#1a140d'; og.strokeStyle = '#c9a86a'; og.lineWidth = 1.3 / sc;
          og.fillRect(mx - bw / 2, my - bh / 2, bw, bh);
          og.strokeRect(mx - bw / 2, my - bh / 2, bw, bh);
          og.fillStyle = '#efe3c2'; og.textAlign = 'center'; og.textBaseline = 'middle';
          og.fillText(segTxt, mx, my);
        }
      }
      // Waypoint pins
      const pinR = Math.max(4.5, 5.5 / sc);
      pts.forEach((pt, idx) => {
        og.beginPath(); og.arc(pt.x, pt.y, pinR, 0, Math.PI * 2);
        og.fillStyle = idx === 0 ? '#ffd75a' : '#1a140d'; og.fill();
        og.lineWidth = 2 / sc; og.strokeStyle = idx === 0 ? '#1a140d' : '#ffd75a'; og.stroke();
      });
      og.restore();
    }
    if(typeof updateMeasureHud === 'function') updateMeasureHud();
  }

  // 4. Lore Atlas pin indicators (visible on overlay when Lore tab is open; never exported)
  if(typeof PaneUI !== 'undefined' && PaneUI.tab === 'lore' && Array.isArray(S.lore) && S.lore.length){
    og.save();
    S.lore.forEach(entry => {
      if(!isFinite(entry.x) || !isFinite(entry.y)) return;
      const active = entry.id === S.selectedLore;
      const r = (active ? 10 : 6.5) / sc;
      og.beginPath();
      og.arc(entry.x, entry.y, r, 0, Math.PI * 2);
      og.fillStyle = active ? '#dd8600' : 'rgba(40,59,71,.88)';
      og.fill();
      og.lineWidth = (active ? 2.5 : 1.6) / sc;
      og.strokeStyle = active ? '#fff8e6' : '#dd8600';
      og.stroke();
      if(active && entry.title){
        const fs = Math.round(12 / sc);
        og.font = `700 ${fs}px Georgia, serif`;
        const tw = og.measureText(entry.title).width;
        const bw = tw + 14 / sc, bh = fs + 8 / sc;
        const by = entry.y - r - bh - 4 / sc;
        og.fillStyle = '#283b47';
        og.strokeStyle = '#dd8600';
        og.lineWidth = 1.4 / sc;
        og.fillRect(entry.x - bw / 2, by, bw, bh);
        og.strokeRect(entry.x - bw / 2, by, bw, bh);
        og.fillStyle = '#f2e3d0';
        og.textAlign = 'center'; og.textBaseline = 'middle';
        og.fillText(entry.title, entry.x, by + bh / 2);
      }
    });
    og.restore();
  }

  // 5. Book Print Studio center spine fold guide (never exported)
  if(S.showPrintFold){
    const cx = W / 2;
    const safeHalf = W * 0.022;
    og.save();
    og.fillStyle = 'rgba(221,134,0,.14)';
    og.fillRect(cx - safeHalf, 0, safeHalf * 2, H);
    og.strokeStyle = '#dd8600';
    og.lineWidth = 2 / sc;
    og.setLineDash([10 / sc, 6 / sc]);
    og.beginPath(); og.moveTo(cx, 0); og.lineTo(cx, H); og.stroke();
    og.setLineDash([]);
    const lbl = (typeof t === 'function' && T && T['print.spine_badge']) ? t('print.spine_badge') : 'Spine fold';
    const fs = Math.round(12 / sc);
    og.font = `700 ${fs}px Georgia, serif`;
    const tw = og.measureText(lbl).width;
    const bw = tw + 16 / sc, bh = fs + 8 / sc;
    og.fillStyle = '#283b47'; og.strokeStyle = '#dd8600'; og.lineWidth = 1.4 / sc;
    og.fillRect(cx - bw / 2, 14 / sc, bw, bh);
    og.strokeRect(cx - bw / 2, 14 / sc, bw, bh);
    og.fillStyle = '#f2e3d0'; og.textAlign = 'center'; og.textBaseline = 'middle';
    og.fillText(lbl, cx, 14 / sc + bh / 2);
    og.restore();
  }
}

function measureDistanceInfo(){
  const pts = (S.measurePts || []).slice();
  const live = S.measuring && !S.measureLocked && S._hoverPt && pts.length > 0;
  const all = live ? pts.concat([S._hoverPt]) : pts;
  let px = 0;
  for(let i = 1; i < all.length; i++) px += Math.hypot(all[i].x - all[i - 1].x, all[i].y - all[i - 1].y);
  const span = Math.max(10, Number(S.scaleWidth) || 1000);
  const unitKey = S.scaleUnit || 'mi';
  const dist = px / W * span;
  const miles = unitKey === 'km' ? dist / 1.60934 : unitKey === 'leagues' ? dist * 3 : dist;
  const fmtTime = (days, dayHours) => {
    if(days < 1){
      const hrs = Math.max(1, Math.round(days * dayHours));
      return typeof t === 'function' ? t('measure.hours', { n: hrs }) : (hrs + ' h');
    }
    const dStr = days < 10 ? (Math.round(days * 10) / 10).toString() : String(Math.round(days));
    return typeof t === 'function' ? t('measure.days', { n: dStr }) : (dStr + ' d');
  };
  return {
    points: pts.length,
    px: Math.round(px),
    dist,
    unit: unitKey,
    foot: fmtTime(miles / 24, 8),
    horse: fmtTime(miles / 45, 8),
    ship: fmtTime(miles / 90, 24)
  };
}
function updateMeasureHud(){
  const el = document.getElementById('measureReadout');
  if(!el) return;
  const info = measureDistanceInfo();
  if(info.px < 2){
    el.textContent = typeof t === 'function' ? t('measure.prompt') : 'Click points on the map to measure distance';
    return;
  }
  const distStr = info.dist >= 100 ? Math.round(info.dist).toLocaleString() : (Math.round(info.dist * 10) / 10).toString();
  const unitLbl = typeof t === 'function' ? t('measure.unit.' + info.unit) : info.unit;
  el.textContent = typeof t === 'function'
    ? t('measure.readout', { dist: distStr, unit: unitLbl, foot: info.foot, horse: info.horse, ship: info.ship })
    : `${distStr} ${unitLbl} · Foot ${info.foot} · Horse ${info.horse} · Ship ${info.ship}`;
}
/* The rose is draggable like anything else on the sheet (E4b). It is not in
   S.objects — it is a map property — so it needs its own hit test, and that test
   has to run before the stamp branch or a ship under the rose steals the drag.
   It also has to run whatever the tool is: in the first build the test sat
   inside the `stamp` branch, so with Select active the rose could not be moved
   at all, which is exactly the complaint ("não posicionável") it was meant to
   answer. */
function compassRingHit(p){
  if(!S.showCompass) return false;
  const C = compassState();
  const cx = C.x * W, cy = C.y * H;
  const rad = C.r * W;
  const d = Math.hypot(p.x - cx, p.y - cy);
  // Only the rose's RING takes the press, not the middle of the disc. A solid
  // radius meant a stamp sitting under the rose — a ship in the sea beside it,
  // which is exactly where ships go — could not be selected at all: the rose
  // ate the click. Measured: a test stamp 120 px from the centre, inside a
  // 162 px hit circle, stopped being clickable the day the rose became
  // draggable. The ring plus the four letters is the part that reads as "the
  // rose"; the open middle belongs to the map.
  if(d > rad * 1.18) return false;
  if(d < rad * 0.62) return false;
  return true;
}
function compassHit(p){
  if(!compassRingHit(p)) return false;
  const C = compassState();
  dragCompass = true;
  S._compassDrag = { dx: C.x * W - p.x, dy: C.y * H - p.y };
  canvas.style.cursor = 'grabbing';
  return true;
}
// Two fingers on the canvas mean one thing everywhere: zoom. The mouse gets
// this from the wheel and the trackpad from its pinch; a phone has neither, so
// before this a finger could only pan and the map could never be enlarged on
// the device where enlarging it matters most.
let pinchStart=null;
const livePointers = new Set();

/* A finger is not a mouse. Three differences matter here:
   - it has no hover, so the brush ring would freeze wherever the finger last
     was and look like a second cursor;
   - it covers ~40 px of what you are aiming at, so the ring is a lie about the
     size of the mark you are about to make;
   - it has no wheel, so Pan has to come from somewhere else: on a phone, one
     finger drags the map whatever tool is in hand, and drawing waits for the
     chosen tool to be a drawing tool you actually pressed with intent. That is
     the trade a phone editor has to make — the alternative is a map you cannot
     move without leaving the tool you wanted. */
function liveTouchCount(){ return livePointers.size; }

/* A touch gesture that turns into a pan must leave the map exactly as it found
   it. The tools write their result at pointerdown (a stamp is placed, a stroke
   is started), so by the time the finger has travelled 12 px the damage is
   already on the map. The snapshot at the top of the history is the map as it
   was before this gesture, so putting it back is one call — and it also puts
   the history cursor back, which a bare `S.objects.pop()` would not. */
function undoGestureStart(){
  S.drawing=false; S.lastPt=null; S.marquee=null;
  if(S.currentPath){ if(S.currentPath.points.length<2) S.paths.pop(); S.currentPath=null; }
  if(S.currentShape){ if(S.currentShape.points.length<2) S.shapes.pop(); S.currentShape=null; }
  if(typeof S._gestureSnap === 'number' && typeof S.history !== 'undefined' && S.history[S._gestureSnap]){
    restore(S.history[S._gestureSnap]);
    S.hIndex = S._gestureSnap;
  }
  S._gestureSnap = null;
}
// A marquee is a rectangle dragged on empty canvas with Select. It only begins
// after the pointer leaves a small dead zone, so a plain click still deselects.
/* Double-click on a label opens its editor (E4b). The handler runs after the
   pointer machinery has already selected whatever was under the cursor, so it
   only has to decide whether that selection is a label near the click. */
canvas.addEventListener('dblclick', e=>{
  if(S.measuring){
    if(S.measurePts && S.measurePts.length >= 2){
      // Avoid duplicate point from the second click of dblclick
      const n = S.measurePts.length;
      if(n >= 2 && Math.hypot(S.measurePts[n-1].x - S.measurePts[n-2].x, S.measurePts[n-1].y - S.measurePts[n-2].y) < 4)
        S.measurePts.pop();
      S.measureLocked = true;
      renderOverlay();
    }
    return;
  }
  if (typeof editLabelAt !== 'function') return;
  editLabelAt(toMap(e));
});
canvas.addEventListener('pointerdown', e=>{
  canvas.setPointerCapture(e.pointerId);
  const p=toMap(e); moved=false;
  // A second finger landing: remember the span and stop whatever the first
  // finger had started, or a pinch also paints a stroke across the map.
  if(e.pointerType) livePointers.add(e.pointerId);
  rememberTouch(e);
  if(e.pointerType==='touch' && liveTouchCount()>=2){
    pinchStart={ dist: pinchDistance(e), scale: S.view.scale };
    S.panStart=null; S.drawing=false; S.lastPt=null; S.marquee=null; S.currentPath=null;
    return;
  }
  // Middle button is pan, always, whatever tool is active. Every drawing app
  // does this and your hand expects it; without it you have to drop the tool,
  // switch to Pan, move, and switch back.
  if(e.button===1){ e.preventDefault(); S.panStart={x:e.clientX,y:e.clientY,panX:S.view.panX,panY:S.view.panY}; canvas.style.cursor='grabbing'; return; }
  if(S.spaceDown||S.tool==='pan'){ S.panStart={x:e.clientX,y:e.clientY,panX:S.view.panX,panY:S.view.panY}; return; }
  if(S.measuring){
    if(e.button === 2){
      if(S.measurePts && S.measurePts.length >= 2){ S.measureLocked = true; renderOverlay(); }
      return;
    }
    if(S.measureLocked){ S.measurePts = []; S.measureLocked = false; }
    S.measurePts = S.measurePts || [];
    S.measurePts.push({ x: p.x, y: p.y });
    S._hoverPt = p;
    renderOverlay();
    return;
  }
  // "Move on the map" (compass panel): arms ONE press that carries the rose
  // under any tool. Without it only the Select tool could move the rose, and
  // with a brush active the same press painted instead — which is why a user
  // could not find a way to reposition it.
  if(S._compassArm && e.button===0 && S.showCompass){
    S._compassArm = false;
    document.getElementById('compassMove')?.classList.remove('active');
    dragCompass = true; S._compassDrag = { dx:0, dy:0 };
    S.compass = Object.assign(compassState(), { x: p.x / W, y: p.y / H });
    moved = true; canvas.style.cursor = 'grabbing'; render(); return;
  }
  // On a phone there is no middle button and no space bar, and the page has no
  // scroll for the map to sit in. So one finger moves the map *until it has
  // moved far enough to mean business*: a tap still stamps, a drag pans. The
  // decision is made on the first move, not here — the same shape as the
  // marquee, and for the same reason (a click must stay a click).
  if(e.pointerType==='touch' && document.body.classList.contains('small-ui')){
    S._touchPan = { x0:e.clientX, y0:e.clientY, panX:S.view.panX, panY:S.view.panY, armed:true, decided:false };
    S._gestureSnap = typeof S.hIndex === 'number' ? S.hIndex : null;
  }
  if(S.tool==='select'||S.tool==='stamp'){
    const gh = gizmoHit(p);
    if(gh){
      dragGizmo = { kind: gh.kind, idx: gh.idx, startSize: gh.obj.size, startRot: gh.obj.rot || 0 };
      canvas.style.cursor = gh.kind === 'scale' ? 'nwse-resize' : 'grabbing';
      renderOverlay();
      return;
    }
  }
  if(S.tool==='select'){
    dragObj=-1; dragText=-1; dragCompass=false;
    // Shift already means "add to the selection"; remember it for the click.
    S._shift = !!e.shiftKey;
    // A drag that starts on empty canvas becomes a marquee. The decision is made
    // on the first move, not here, so a click on empty space still deselects.
    // Dragging an invisible stamp is the same mistake as painting an invisible
    // layer: the object moves, nothing shows, and the map is quietly wrong.
    // With four stamp bands the test is per band: a stamp on a hidden Overlay
    // layer must not be grabbable, while one on a visible Ground layer still is.
    for(let i=S.objects.length-1;i>=0;i--){
      const o=S.objects[i], b=bandOf(o);
      if(layerLocked(b) || !isVisible(b)) continue;
      // A locked stamp is drawn but not grabbable — that is the whole point of
      // locking it. Its layer can still be visible and unlocked; the object is
      // the thing that says no.
      if(objLocked(o)) continue;
      if(objectHit(o,p)){
        if(e.shiftKey){
          // Shift-click toggles a stamp in the selection and never starts a drag,
          // so building a selection can't nudge the map by two pixels. The stamp
          // the panel is already editing counts as selected even when the list is
          // empty, or shift-clicking the first one again would silently do nothing.
          const inSet = i => S.selectedMulti.includes(i) || (i === S.selected && S.selectedMulti.length === 0);
          if(inSet(i)){
            S.selectedMulti = S.selectedMulti.filter(k => k !== i);
            if(i === S.selected) S.selected = S.selectedMulti.length ? S.selectedMulti[S.selectedMulti.length-1] : null;
          } else {
            if(S.selected != null && !S.selectedMulti.includes(S.selected) && S.selectedMulti.length === 0) S.selectedMulti.push(S.selected);
            S.selectedMulti.push(i);
            S.selected = i;
            S.selectedText = null;
          }
          syncSelectionUI(); render(); return;
        }
        dragObj=i;S.selected=i;S.selectedText=null;
        if(!S._shift) S.selectedMulti=[];
        break;
      }
    }
    // Same box the menu uses, which is the box render() draws.
    if(dragObj<0&&!layerLocked('labels')&&isVisible('labels')) for(let i=S.texts.length-1;i>=0;i--){const t=S.texts[i]; if(labelHit(t,p)){dragText=i;S.selectedText=i;S.selected=null;break}}
    // Paths and shapes are picked in the same order the eye reads them: shapes
    // last drawn are on top, then the lines, then the paths.
    if(dragObj<0&&dragText<0){
      S.selectedPath=-1; S.selectedShape=null;
      S.selectedLine=-1;
      if(isVisible('paths') && !layerLocked('paths')){
        // Lines are their own collection (S.lines), drawn as a two-point stroke
        // with its own style; they are picked before paths because they sit on
        // top of them.
        for(let i=S.lines.length-1;i>=0;i--) if(pathHit(S.lines[i],p)>=0){ S.selectedLine=i; break; }
        if(S.selectedLine<0){
          for(let i=S.shapes.length-1;i>=0;i--) if(shapeHit(S.shapes[i],p)){ S.selectedShape=i; break; }
        }
        if(S.selectedLine<0 && S.selectedShape==null){
          for(let i=S.paths.length-1;i>=0;i--){
            const pt = S.paths[i];
            const visible = pt.kind==='road' ? (isVisible('paths')&&!layerLocked('paths'))
                                              : (isVisible('water')&&!layerLocked('water'));
            if(!visible || objLocked(pt)) continue;
            if(pathHit(pt,p)>=0){ S.selectedPath=i; break; }
          }
        }
      }
    } else { S.selectedPath=-1; S.selectedShape=null; S.selectedLine=-1; }
    // Stamps and labels are picked before the rose: a ship lying under the
    // rose must still be selectable, and the rose only takes a press on its
    // ring in empty water. (Testing the rose first broke shift-click on a stamp
    // beside it — the rose ate the click.)
    if(dragObj<0&&dragText<0&&S.selectedPath<0&&S.selectedShape==null&&S.selectedLine<0&&compassHit(p)) return;
    if(dragObj<0&&dragText<0&&S.selectedPath<0&&S.selectedShape==null&&S.selectedLine<0){
      // Empty canvas: a click deselects, a drag draws a marquee. `pending` is the
      // rectangle; it only becomes a real marquee on pointermove, so the click that
      // clears the selection doesn't also draw a zero-sized box.
      if(!e.shiftKey){ S.selected=null; S.selectedText=null; S.selectedMulti=[]; }
      S.marquee = { x0:p.x, y0:p.y, x1:p.x, y1:p.y, pending:true };
    }
    syncSelectionUI(); render(); return;
  }
  if(S.tool==='stamp'){
    const band = STAMP_BAND_IDS.includes(S.stampBand) ? S.stampBand : 'stampProps';
    if(layerLocked(band)||!isVisible(band)){ toast(t('toast.k.band_locked_hidden', {band: bandName(band)})); return; }
    // Belt and braces: if anything ever leaves S.stamp as a bare legacy id, snap
    // it to the matching PNG art rather than silently drawing the old vector kit.
    if(typeof S.stamp==='string' && !S.stamp.startsWith('png:') && SPRITE_IDS.includes(S.stamp))
      S.stamp = 'png:'+S.stamp;
    // With Place: many, a press on top of an existing stamp must place another,
    // not grab the one underneath: the run is being drawn, not edited.
    if(!S.placeMany)
      for(let i=S.objects.length-1;i>=0;i--){const o=S.objects[i]; if(objectHit(o,p)){dragObj=i;S.selected=i;syncSelectionUI();render();return}}
    /* Placement, learned from Inkarnate's Stamp Tool and not obvious from a
       screenshot: three small behaviours that decide whether a scatter of stamps
       reads as a hand-placed range or as a row of clones.

       1. ROTATION JITTER. Every stamp used to land at rot:0 — measured on a
          placed range of nine mountains, nine identical points at the identical
          angle, which is what makes a scatter look stamped. A small random tilt
          (about +-7 degrees, with S.stampJitter off meaning zero) is enough that
          the eye reads a range instead of a grid.
       2. CONTINUOUS PLACEMENT. Inkarnate's Place: Many lets you drag to lay a
          run of stamps in one movement. Dragging out a forest one click at a time
          is the single slowest thing in this editor.
       3. AUTO-ADVANCE. Selecting the stamp you just placed (Inkarnate's Auto
          Select) means the very next drag MOVES it instead of placing another,
          because a hit test lands on the stamp under the cursor before the
          placement branch. With Many on, the placed stamp is deliberately NOT
          selected, so the next press places a new one. */
    const jitter = S.stampJitter ?? 7;
    const n = S.objects.length;
    const last = n ? S.objects[n-1] : null;
    const sameStroke = S.placeDrag && last && last.type===S.stamp && last.band===band;
    const spacing = (S.stampSize||S.brushSize) * 0.55;
    if(!(sameStroke && Math.hypot(p.x-last.x, p.y-last.y) < spacing)){
      const rawType = (typeof S.stamp === 'string' && S.stamp.startsWith('png:')) ? S.stamp.slice(4) : S.stamp;
      const defaultTone = S.style === 'desert' ? 'arid' : (S.style === 'arctic' ? 'arctic' : (S.style === 'dark' ? 'volcanic' : 'temperate'));
      const objMeta = (typeof rawType === 'string' && rawType.startsWith('td_'))
        ? { era: (S.cityMeta && S.cityMeta.era) || 'frontier', seed: ((Math.random() * 0xffffffff) >>> 0) || 1337 }
        : ((typeof rawType === 'string' && rawType.startsWith('rl_'))
          ? { mirror: S.stampFlip ? false : (S.placeMany ? Math.random() < 0.45 : false), biomeTone: defaultTone }
          : undefined);
      S.objects.push(newObj({
        type:S.stamp, x:p.x, y:p.y, size:S.stampSize||S.brushSize,
        rot: jitter ? (Math.random()*2-1)*jitter : 0,
        flip:!!S.stampFlip, band,
        ...(objMeta ? { meta: objMeta } : {})
      }));
    }
    if(S.placeMany){
      // Place: Many — do not select, so the next press places again
      if(!S.placeDrag) S._strokeMark = S.hIndex;   // where this run begins in history
      S.placeDrag = true;
      S.selected = null;
    }else{
      S._strokeMark = null;
      S.selected = S.objects.length-1;
      S.placeDrag = false;
    }
    /* History on EVERY stamp, even inside a Place: many run. It looks redundant —
       endPointer pushes one entry for the whole stroke — and the first version did
       skip it, which broke a phone gesture in a way that took three runs of the
       responsive suite to believe: a one-finger drag is a pan, and the pan calls
       undoGestureStart(), which restores the snapshot taken at touch-down. With no
       history entry from the stamp, that snapshot predated the stamp, so the pan
       silently deleted the stamp the tap before it had placed. Measured: "1 before
       -> 0 after", every run. The extra entry costs one history slot; the missing
       one cost an object. */
    // Replace inside a stroke, push outside it: always an entry (the pan needs one
    // to restore), never more than one per stroke (undoing a run is one press).
    if(S.placeDrag) pushHistoryReplace(); else pushHistory();
    rememberStamp(S.stamp, S.objects[S.objects.length-1].size, band, {x:p.x, y:p.y});
    syncSelectionUI(); render(); return;
  }

  if(S.tool==='text'){
    const txt=document.getElementById('textInput').value.trim()||'Label';
    S.texts.push({text:txt,x:p.x,y:p.y,size:+document.getElementById('fontSize').value,font:document.getElementById('fontSelect').value,color:document.getElementById('textColor').value});
    S.selectedText=S.texts.length-1; pushHistory(); syncSelectionUI(); render(); return;
  }
  if(S.tool==='river'||S.tool==='road'){
    // A river is water, not a line. Rivers belong to the Water layer with the
    // land-subtract that carves them; roads stay on their own layer because a
    // road is a route, not a feature of the land.
    const wanted = S.tool==='river' ? 'water' : 'paths';
    if(layerLocked(wanted)||!isVisible(wanted)){ toast(t('toast.k.layer_locked_hidden', {layer: S.tool==='river' ? t('editor.layer.water') : t('editor.layer.paths')})); return; }
    // Rivers and roads are no longer the same object with a different colour.
    // A road carries a class, and the class decides width, colour, dash and
    // everything the renderer does with it.
    if(S.tool==='river'){
      if(S.riverAutoFlow && typeof traceReliefRiver==='function'){
        traceReliefRiver(p.x, p.y);
        return;
      }
      S.currentPath={points:[[p.x,p.y]],kind:'river',color:'#3a7ca5',width:5,dash:false};
    } else {
      const cls = ROAD_CLASSES[S.roadClass] || ROAD_CLASSES.road;
      const wob = document.getElementById('roadWobble');
      S.currentPath={points:[[p.x,p.y]],kind:'road',roadClass:S.roadClass,seed:Math.random()*6.28,
        wobble: (wob && !wob.checked) ? 0 : cls.wobble,
        color:cls.color,width:cls.width,dash:cls.dash};
    }
    S.paths.push(S.currentPath); S.drawing=true; return;
  }
  if(S.tool==='line'){
    if(layerLocked('paths')||!isVisible('paths')){ toast(t('toast.k.paths_layer_is_locked_or_hidden_ch')); return; }
    const st=document.getElementById('lsStroke').value;
    S.currentLine={points:[[p.x,p.y],[p.x,p.y]],color:document.getElementById('lsColor').value,width:+document.getElementById('lsWidth').value,
      stroke:st==='dashed'?'dashed':(st==='dotted'?'dotted':'solid')};
    S.lines.push(S.currentLine); S.drawing=true; return;
  }
  if(S.tool==='shape'){
    if(layerLocked('paths')||!isVisible('paths')){ toast(t('toast.k.paths_layer_is_locked_or_hidden_ch')); return; }
    // clicking inside an existing shape selects it
    for(let i=S.shapes.length-1;i>=0;i--){
      if(pointInPoly(p.x,p.y,S.shapes[i].points)){ S.selectedShape=i; syncSelectionUI(); render(); return; }
    }
    S.selectedShape=null;
    S.currentShape={points:[[p.x,p.y]],fill:document.getElementById('lsFill').value,tex:document.getElementById('lsTex').value,
      fillColor:document.getElementById('lsFillColor').value,fillOp:+document.getElementById('lsFillOp').value/100,
      color:document.getElementById('lsColor').value,width:+document.getElementById('lsWidth').value,
      stroke:document.getElementById('lsStroke').value,texScale:+document.getElementById('lstexScale').value};
    S.shapes.push(S.currentShape); S.drawing=true; return;
  }
  S.drawing=true; S.lastPt=p;
  applyBrush(p);
  // A single click paints but never moves, so no pointermove follows to repaint
  // the canvas. Without this, island mode — and any one-click dab of land —
  // appears to do nothing until the mouse is dragged somewhere else.
  render();
});
canvas.addEventListener('pointermove', e=>{
  const p=toMap(e);
  document.getElementById('statusPos').textContent=Math.round(p.x)+', '+Math.round(p.y);
  if(!dragCompass && !S.panStart && e.pointerType!=='touch'){
    if(S._compassArm) canvas.style.cursor='crosshair';
    else if(S.tool==='select' && compassRingHit(p)) canvas.style.cursor='grab';
    else if(canvas.style.cursor==='grab' || canvas.style.cursor==='crosshair') canvas.style.cursor='';
  }
  rememberTouch(e);
  if(pinchStart && e.pointerType==='touch'){
    const d = pinchDistance();
    if(d && pinchStart.dist) setZoom(pinchStart.scale * (d / pinchStart.dist));
    return;
  }
  if(S._touchPan && e.pointerType==='touch') S._touchPan.last = { x:e.clientX, y:e.clientY };
  const cur=document.getElementById('brushCursor');
  const wrapRect=wrap.getBoundingClientRect();
  // (the ring below is drawn at brushScreenPx, the same value the dabs use)
  // The ring belongs to a mouse. Under a finger — or while previewing a live stamp ghost —
  // it is hidden so it never doubles up with the stamp silhouette or sticks under touch.
  if(e.pointerType==='touch' || S.tool==='stamp' || dragGizmo){ cur.style.display='none'; }
  else {
    cur.style.display='block'; cur.style.left=(e.clientX-wrapRect.left)+'px'; cur.style.top=(e.clientY-wrapRect.top)+'px';
    const dispSize=S.brushSize*S.view.scale;
    cur.style.width=dispSize+'px'; cur.style.height=dispSize+'px';
  }
  if(S.panStart){
    S.view.panX=S.panStart.panX+(e.clientX-S.panStart.x);
    S.view.panY=S.panStart.panY+(e.clientY-S.panStart.y);
    const tr = `translate(calc(-50% + ${S.view.panX}px), calc(-50% + ${S.view.panY}px))`;
    canvas.style.transform = tr;
    if(overlayCanvas) overlayCanvas.style.transform = tr;
    return;
  }
  if(S._touchPan && S._touchPan.armed && e.pointerType==='touch'){
    const g = S._touchPan;
    g.last = { x:e.clientX, y:e.clientY };
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
    // 12 px, not 6: a finger wobbles more than a mouse before it means to move
    if(!g.decided && Math.hypot(dx, dy) > 12){
      g.decided = true;
      // Whatever the tool had begun, it stops here. A stroke that turns into a
      // pan halfway across the map is the classic phone-drawing bug.
      undoGestureStart();
      canvas.style.cursor='grabbing';
    }
    if(g.decided){
      S.view.panX = g.panX + dx;
      S.view.panY = g.panY + dy;
      const tr = `translate(calc(-50% + ${S.view.panX}px), calc(-50% + ${S.view.panY}px))`;
      canvas.style.transform = tr;
      if(overlayCanvas) overlayCanvas.style.transform = tr;
      return;
    }
  }
  if(dragGizmo){
    const o = S.objects[dragGizmo.idx];
    if(!o){ dragGizmo = null; renderOverlay(); return; }
    if(dragGizmo.kind === 'scale'){
      const hitFactor = typeof STAMP_HIT === 'number' ? STAMP_HIT : 0.62;
      const dist = Math.hypot(p.x - o.x, p.y - o.y);
      const next = Math.max(24, Math.min(320, Math.round(dist / hitFactor)));
      if(next !== o.size){
        o.size = next;
        const scEl = document.getElementById('stampScale'); if(scEl) scEl.value = next;
        const scVal = document.getElementById('stampScaleVal'); if(scVal) scVal.textContent = next;
        moved = true;
      }
    } else if(dragGizmo.kind === 'rotate'){
      let deg = Math.atan2(p.y - o.y, p.x - o.x) * 180 / Math.PI + 90;
      while(deg > 180) deg -= 360;
      while(deg < -180) deg += 360;
      deg = e.shiftKey ? Math.round(deg / 15) * 15 : Math.round(deg);
      if(deg === -180) deg = 180;
      if(deg !== (o.rot || 0)){
        o.rot = deg;
        const rEl = document.getElementById('stampRot'); if(rEl) rEl.value = deg;
        moved = true;
      }
    }
    scheduleRender();
    return;
  }
  // A pending marquee: past a 6 px dead zone it becomes one; on release it
  // selects every visible stamp whose centre falls inside the rectangle.
  if(S.marquee){
    const m = S.marquee;
    m.x1 = p.x; m.y1 = p.y;
    if(!m.active && (Math.abs(m.x1-m.x0) > 6 || Math.abs(m.y1-m.y0) > 6)) m.active = true;
    if(m.active){ scheduleRender(); return; }
    return;
  }
  if(dragCompass){
    // Store the raw pointer position; compassState() does the clamping, and it
    // is the only place that should. Clamping here as well double-applied the
    // bound: the drag already worked on a clamped centre, so the rose stopped
    // short of the edge by a whole `need` instead of reaching it.
    const d = S._compassDrag || {dx:0,dy:0};
    S.compass = Object.assign(compassState(), { x: (p.x + d.dx) / W, y: (p.y + d.dy) / H });
    moved = true; scheduleRender(); return;
  }
  if(dragObj>=0){ const o=S.objects[dragObj]; o.x=p.x; o.y=p.y; moved=true; scheduleRender(); return; }
  if(dragText>=0){ const t=S.texts[dragText]; t.x=p.x; t.y=p.y; moved=true; scheduleRender(); return; }
  /* Place: many. Stamping never set S.drawing (a stamp is placed at pointerdown
     and that is the whole gesture), so this branch has to come BEFORE the
     `if(!S.drawing) return;` guard — otherwise a drag lays exactly one stamp,
     which is what the first version of this measured: 8 moves, 1 stamp. */
  if(S.tool==='stamp' && S.placeMany && S.placeDrag){
    const band = STAMP_BAND_IDS.includes(S.stampBand) ? S.stampBand : 'stampProps';
    const n = S.objects.length;
    const last = n ? S.objects[n-1] : null;
    const spacing = (S.stampSize||S.brushSize) * 0.55;
    if(!last || Math.hypot(p.x-last.x, p.y-last.y) >= spacing){
      const jitter = S.stampJitter ?? 7;
      const rawType = (typeof S.stamp === 'string' && S.stamp.startsWith('png:')) ? S.stamp.slice(4) : S.stamp;
      const defaultTone = S.style === 'desert' ? 'arid' : (S.style === 'arctic' ? 'arctic' : (S.style === 'dark' ? 'volcanic' : 'temperate'));
      const objMeta = (typeof rawType === 'string' && rawType.startsWith('td_'))
        ? { era: (S.cityMeta && S.cityMeta.era) || 'frontier', seed: ((Math.random() * 0xffffffff) >>> 0) || 1337 }
        : ((typeof rawType === 'string' && rawType.startsWith('rl_'))
          ? { mirror: S.stampFlip ? false : (Math.random() < 0.45), biomeTone: defaultTone }
          : undefined);
      S.objects.push(newObj({
        type:S.stamp, x:p.x, y:p.y, size:S.stampSize||S.brushSize,
        rot: jitter ? (Math.random()*2-1)*jitter : 0,
        flip:!!S.stampFlip, band,
        ...(objMeta ? { meta: objMeta } : {})
      }));
      pushHistoryReplace();     // one step for the whole run; see history.js
      moved = true; scheduleRender();
    }
    return;
  }
  if(!S.drawing){
    if(e.pointerType !== 'touch'){
      S._hoverPt = p;
      if(S.measuring){
        const curEl = document.getElementById('brushCursor'); if(curEl) curEl.style.display='none';
        canvas.style.cursor = 'crosshair';
        renderOverlay();
        return;
      }
      const prevG = S._hoverGizmo || null;
      const gh = (S.tool === 'select' || S.tool === 'stamp') ? gizmoHit(p) : null;
      S._hoverGizmo = gh ? gh.kind : null;
      if(gh){
        canvas.style.cursor = gh.kind === 'scale' ? 'nwse-resize' : 'grab';
      } else if(prevG){
        canvas.style.cursor = S.spaceDown || S.tool === 'pan' ? 'grab' : (S.tool === 'select' ? 'default' : 'crosshair');
      }
      if(S.tool === 'stamp' || gh || prevG) renderOverlay();
    }
    return;
  }
  if(S.currentLine){ S.currentLine.points[1]=[p.x,p.y]; scheduleRender(); return; }
  if(S.currentShape){
    const pts=S.currentShape.points;
    // collect corners as you drag: add a point when you have moved far enough
    const last=pts[pts.length-1];
    if(Math.hypot(p.x-last[0],p.y-last[1])>55 && pts.length<40) pts.push([p.x,p.y]);
    // preview: shape with a translucent leading edge to the cursor
    S.currentShape.__lead=[p.x,p.y];
    scheduleRender(); return;
  }
  if(S.currentPath){ S.currentPath.points.push([p.x,p.y]); scheduleRender(); return; }
  if(S.lastPt){
    const dx=p.x-S.lastPt.x, dy=p.y-S.lastPt.y, dist=Math.hypot(dx,dy);
    // Sampling the stroke at a fixed interval lays down a ribbon of even width.
    // Real land tools scatter their dabs: the interval breathes, and each dab
    // is a little larger or smaller than its neighbour, so the painted mass has
    // an edge that swells and pinches instead of running parallel.
    if(S.tool==='landAdd'||S.tool==='landSub'){
      let travelled=0, guard=0;
      while(travelled<dist && guard++<80){
        const step=dist*Math.max(0.06, 0.22+rng()*0.34);
        travelled+=step;
        const f=Math.min(1,travelled/dist);
        const jitter=0.18;
        applyBrush({
          x:S.lastPt.x+dx*f+(rng()-0.5)*S.brushSize*jitter,
          y:S.lastPt.y+dy*f+(rng()-0.5)*S.brushSize*jitter
        });
        if(step<=0) break;
      }
    } else {
      const steps=Math.max(1,Math.floor(dist/(S.brushSize*.18)));
      for(let i=1;i<=steps;i++) applyBrush({x:S.lastPt.x+dx*i/steps, y:S.lastPt.y+dy*i/steps});
    }
  } else applyBrush(p);
  S.lastPt=p; scheduleRender();
});
let _renderRaf = 0;
function scheduleRender(){
  if(_renderRaf) return;
  _renderRaf = requestAnimationFrame(()=>{
    _renderRaf = 0;
    render();
  });
}
function cancelScheduledRender(){
  if(_renderRaf){
    cancelAnimationFrame(_renderRaf);
    _renderRaf = 0;
  }
}
function flushScheduledRender(){
  if(_renderRaf){
    cancelAnimationFrame(_renderRaf);
    _renderRaf = 0;
    render();
  }
}
function endPointer(e){
  const willRender = !S.panStart && !dragGizmo && (S.marquee || S.currentShape || S.currentLine);
  if(willRender) cancelScheduledRender();
  else flushScheduledRender();
  if(e && e.pointerId != null){ livePointers.delete(e.pointerId); touchPos.delete(e.pointerId); }
  if(pinchStart && liveTouchCount() < 2){ pinchStart = null; }
  // The pointer that started a touch gesture is not always the one that moves:
  // the browser can deliver the moves on a different id. So a gesture that
  // travelled far enough is judged here too — if it was a pan, whatever the
  // tool did on the way is undone before it is released.
  if(S._touchPan && !S._touchPan.decided && S._touchPan.armed && S._touchPan.last){
    const g = S._touchPan;
    const dx = g.last.x - g.x0, dy = g.last.y - g.y0;
    if(Math.hypot(dx, dy) > 12){
      g.decided = true;
      S.view.panX = g.panX + dx; S.view.panY = g.panY + dy;
      applyView();
      undoGestureStart();
    }
  }
  if(S._touchPan){ S._touchPan = null; canvas.style.cursor = S.tool==='pan'?'grab':(S.tool==='select'?'default':'crosshair'); }
  if(S.panStart){S.panStart=null;canvas.style.cursor=S.tool==='pan'?'grab':(S.tool==='select'?'default':'crosshair');return}
  if(dragGizmo){
    const didMove = moved;
    dragGizmo = null; moved = false;
    canvas.style.cursor = S.tool==='pan'?'grab':(S.tool==='select'?'default':'crosshair');
    if(didMove){ syncSelectionUI(); pushHistory(); }
    renderOverlay();
    return;
  }
  if(S.marquee){
    const m = S.marquee; S.marquee = null; S.drawing = false;
    if(!m.active){ render(); return; }        // a click, not a drag: leave the deselect alone
    const x0=Math.min(m.x0,m.x1), x1=Math.max(m.x0,m.x1);
    const y0=Math.min(m.y0,m.y1), y1=Math.max(m.y0,m.y1);
    const inside = [];
    S.objects.forEach((o,i)=>{
      const band = bandOf(o);
      if(layerLocked(band) || !isVisible(band)) return;
      // A locked stamp is not caught by the box. Dragging a marquee over a
      // pinned castle and deleting the selection is precisely the accident the
      // lock is there to prevent — so it is not in the set at all, rather than
      // filtered out at Delete time.
      if(objLocked(o)) return;
      if(o.x>=x0 && o.x<=x1 && o.y>=y0 && o.y<=y1) inside.push(i);
    });
    S.selectedMulti = inside;
    S.selected = inside.length ? inside[inside.length-1] : null;
    S.selectedText = null; S.selectedPath = -1; S.selectedShape = null; S.selectedLine = -1;
    syncSelectionUI(); render();
    if(inside.length) toast(inside.length + (inside.length===1?' stamp selected':' stamps selected') + ' — Delete removes them all');
    return;
  }
  if(S.currentShape){
    const s=S.currentShape; delete s.__lead;
    if(s.points.length<3){ S.shapes.pop(); S.selectedShape=null; }
    else { S.selectedShape=S.shapes.length-1; }
    S.currentShape=null; S.drawing=false; syncSelectionUI(); render(); pushHistory(); return;
  }
  if(S.currentLine){
    const l=S.currentLine;
    if(Math.hypot(l.points[1][0]-l.points[0][0],l.points[1][1]-l.points[0][1])<6) S.lines.pop();
    S.currentLine=null; S.drawing=false; render(); pushHistory(); return;
  }
  // A continuous run of stamps is ONE undo step, not one per stamp: the whole
  // point of Place: Many is that dragging out a forest is a single movement, and
  // it would be a joke if undoing it took forty presses.
  if(S.placeDrag){ S.placeDrag=false; S._strokeMark=null; }
  if(S.drawing){ S.drawing=false; S.lastPt=null; pushHistory(); }
  if(S.currentPath){ S.currentPath=null; pushHistory(); }
  if((dragObj>=0||dragText>=0||dragCompass)&&moved){ pushHistory(); }
  if(dragCompass){ S._compassDrag=null; canvas.style.cursor=''; if(typeof syncFrameUI==='function') syncFrameUI(); }
  dragObj=-1; dragText=-1; moved=false; dragCompass=false;
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', e=>{
  document.getElementById('brushCursor').style.display='none';
  S._hoverPt = null; S._hoverGizmo = null;
  endPointer(e);
  renderOverlay();
});
canvas.addEventListener('wheel', e=>{
  e.preventDefault();
  const p=toMap(e);
  if(S.tool==='stamp'&&S.selected!=null&&S.objects[S.selected]&&objectHit(S.objects[S.selected],p)){
    const o=S.objects[S.selected]; o.size=Math.max(18,Math.min(320,o.size+(e.deltaY<0?6:-6))); syncSelectionUI(); render(); return;
  }
  setZoom(S.view.scale*(e.deltaY<0?1.12:.89));
},{passive:false});
// One voice for one class of mistake. A hidden layer and a locked layer both
// mean "your stroke will not show", and saying which one it is saves the user a
// trip to the panel to find out.
function toastOnHidden(name){ toast(name+' layer is hidden — turn it back on to draw'); }
// One definition of "did I click this stamp", used by Select and by Stamp. The
// selection ring and the clickable area were 0.62 and 0.6 of the size — the same
// circle written twice, and neither accounted for rotation: a rotated stamp is
// wider than it is tall, but its hit area stayed a circle, so the corners of a
// wide stamp were unclickable and the empty space beside a narrow one was not.
const STAMP_HIT = 0.62;
/* One label box, used by both the click handler and the context menu. They used
   to disagree: the click handler tested |dx| < 110 and |dy| < size, the menu
   tested |dx| < size*len*0.3 and |dy| < size*0.7, and neither one matched what
   render() draws. The visible cost was a long label: at 39 px, "Realm of
   Reiweith" is 179 px from centre to edge, so 110 px was LESS than half the
   text — you clicked on the letters and nothing was selected. The second cost
   was this suite: an intermittent failure whose cause moved every time I
   chased it, because a point that was empty for one rule was occupied for the
   other. Measure the string, not a guess about it.

   The 0.6 vs 0.5 advance widths are a deliberate over-estimate for Georgia:
   capitals and digits are wide, everything else is half an em. Over-estimating
   makes the box slightly generous, which is the right way to be wrong on a hit
   target. */
function labelTextWidth(t){
  let em = 0;
  for(const ch of String(t.text || '')) em += (/[A-Z0-9]/.test(ch) ? 0.72 : 0.58);
  return Math.max(1, em) * (t.size || 16);
}
function labelHit(t, p){
  const halfW = labelTextWidth(t) / 2;
  const halfH = (t.size || 16) / 2;
  return Math.abs(p.x - t.x) <= halfW && Math.abs(p.y - t.y) <= halfH;
}

function objectHit(o, p){
  // a coat of arms is taller than it is wide (a shield, 1:1.12) and has no sprite
  const hw = o.size * STAMP_HIT, hh = o.size * (o.type==='heraldry' ? STAMP_HIT*1.12 : STAMP_HIT);
  const dx = p.x - o.x, dy = p.y - o.y;
  const a = (o.rot||0) * Math.PI/180;
  const rx =  dx*Math.cos(a) + dy*Math.sin(a);
  const ry = -dx*Math.sin(a) + dy*Math.cos(a);
  // inside the ellipse that the rotated square would sweep
  return (rx*rx)/(hw*hw) + (ry*ry)/(hh*hh) <= 1;
}

/* ---------- paths are things you can pick up, too ---------------------------
   Rivers, roads and lines were write-only: you could draw them and you could
   undo the last stroke, and nothing else. They had no hit test, no selection and
   no way into the Delete key, so a misplaced river was permanent unless it was
   the very last thing you did.

   `pathHit` is the same idea as `objectHit`: one definition of "did I click
   this", used by both the click handler and the selection ring. The tolerance
   scales with the stroke but never falls below a comfortable 9 px, so a hairline
   river on a zoomed-out map is still clickable. */
const PATH_HIT_MIN = 9;
// A PointerEvent does not carry the other fingers, so the span is kept per
// pointer id as they arrive and measured from the two that are down.
const touchPos = new Map();
function rememberTouch(e){ if(e.pointerType==='touch') touchPos.set(e.pointerId, { x:e.clientX, y:e.clientY }); }
function pinchDistance(){
  const pts = [...touchPos.values()];
  if(pts.length < 2) return 0;
  return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
}

function pathHit(path, p, slack){
  const tol = Math.max(PATH_HIT_MIN, (path.width || 3) / 2 + (slack || 0));
  const pts = path.points || [];
  for(let i=1;i<pts.length;i++){
    const [x1,y1] = pts[i-1], [x2,y2] = pts[i];
    const dx = x2-x1, dy = y2-y1;
    const len2 = dx*dx + dy*dy;
    let t = len2 ? ((p.x-x1)*dx + (p.y-y1)*dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = x1 + dx*t, cy = y1 + dy*t;
    if((p.x-cx)**2 + (p.y-cy)**2 <= tol*tol) return i;   // the segment index
  }
  return -1;
}
// A shape is a closed polygon; being inside a triangle fan is the same test the
// renderer uses to fill it, so what looks selected is what is selected.
function shapeHit(shape, p){
  const pts = shape.points || [];
  let inside = false;
  for(let i=0, j=pts.length-1; i<pts.length; j=i++){
    const [xi,yi] = pts[i], [xj,yj] = pts[j];
    if(((yi>p.y) !== (yj>p.y)) && (p.x < (xj-xi)*(p.y-yi)/(yj-yi) + xi)) inside = !inside;
  }
  if(inside) return true;
  // and the outline itself, for a shape with no fill
  return pathHit({points:[...pts, pts[0]||[0,0]], width:shape.width||3}, p) >= 0;
}

function applyBrush(p){
  // A hidden layer must refuse paint, not swallow it. Painting land while the
  // Land layer was switched off worked silently: the dab landed in the buffer,
  // nothing appeared, and the mark only showed up later when the layer was
  // switched back on — or never, if the user forgot it was off.
  if(S.tool==='landAdd'||S.tool==='landSub'||S.tool==='brush'||S.tool==='erase'){
    if(!isVisible('land')){ toastOnHidden('Land'); return; }
  }
  if((S.tool==='landAdd'||S.tool==='landSub')&&layerLocked('land')){ toast(t('toast.k.land_layer_is_locked_unlock_it_in')); return; }
  if((S.tool==='brush'||S.tool==='erase')&&layerLocked('land')){ toast(t('toast.k.land_layer_is_locked_unlock_it_in')); return; }
  if(S.tool==='light'||S.tool==='lightErase'){
    if(!isVisible('light')){ toastOnHidden('Light & Shadow'); return; }
    if(layerLocked('light')){ toast(t('toast.k.light_shadow_layer_is_locked_unloc')); return; }
  }
  if(S.tool==='landAdd') paintLand(p.x,p.y,true);
  else if(S.tool==='landSub') paintLand(p.x,p.y,false);
  else if(S.tool==='brush') paintTerrain(p.x,p.y);
  else if(S.tool==='light') paintLight(p.x,p.y,false);
  else if(S.tool==='lightErase') paintLight(p.x,p.y,true);
  else if(S.tool==='erase') eraseTerrain(p.x,p.y);
}


/* ---------------------------------------------------------- context menu ----
   Right-click on the sheet: the object under the pointer gets the menu of things
   you can do to it.

   Taken from the Inkarnate editor, whose menu on a placed stamp reads: Select,
   Flip Horizontally, Flip Vertically, Rename, Duplicate, Copy, Lock Selection,
   Move (sublayer), Flatten, Delete. What it is really doing is putting the verbs
   where the object is, so the tool panel does not have to hold them all.

   Two rules this menu keeps:

   1. IT SHOWS WHAT CAN ACTUALLY BE DONE. Every item is derived from what is
      selected — a label has no Flip, a river has no Rename — so the menu never
      offers a dead click. The items that exist are the same operations the
      keyboard and the panel already perform; nothing here is a second
      implementation that could drift.
   2. ESCAPE AND CLICK-OUT CLOSE IT. A menu you cannot dismiss is a trap, and on a
      canvas there is no other way out.
*/
const CtxMenu = {
  el: null,
  close(){
    if(this.el){ this.el.remove(); this.el = null; }
    document.removeEventListener('pointerdown', CtxMenu._outside, true);
    document.removeEventListener('keydown', CtxMenu._esc, true);
  },
  _outside(e){ if(CtxMenu.el && !CtxMenu.el.contains(e.target)) CtxMenu.close(); },
  _esc(e){ if(e.key === 'Escape'){ CtxMenu.close(); } },
  /* What is under the pointer, in priority order. Returns a descriptor the menu
     turns into items, or null when the click landed on empty ground. */
  /* Which object gets the menu. Topmost wins — that is what the eye sees under the
     pointer — but the thing that was actually wrong here is that the menu acted on
     an object the user had not seen highlighted: right-clicking a stack of two
     stamps picked the one on top and gave no sign of which. So opening the menu
     selects its target first. The selection ring is the sign. */
  targetAt(p){
    if(S.tool === 'stamp' || S.tool === 'select' || S.tool === 'pan'){
      for(let i = S.objects.length - 1; i >= 0; i--){
        const o = S.objects[i];
        if(!isVisible(o.band || 'stampProps')) continue;
        if(layerLocked(o.band || 'stampProps')) continue;
        if(objectHit(o, p)) return { kind:'stamp', idx:i, id:o.id, locked:objLocked(o) };
      }
    }
    for(let i = S.texts.length - 1; i >= 0; i--){
      // labelHit, not a second guess at the same box — see the note above it.
      if(labelHit(S.texts[i], p)) return { kind:'text', idx:i };
    }
    /* pathHit, not a private copy of it. This loop used to re-implement the
       point-to-segment test with a hardcoded 10 px and no `path.width` term, so
       a wide river answered a left click and ignored a right click: the picker
       and the menu disagreed about what was under the cursor. That is the exact
       class of bug this project keeps finding — two copies of one rule — and the
       copy only existed because the tolerance looked trivial to retype. */
    for(let i = S.paths.length - 1; i >= 0; i--){
      if(pathHit(S.paths[i], p) >= 0) return { kind:'path', idx:i };
    }
    for(let i = S.shapes.length - 1; i >= 0; i--){
      const s = S.shapes[i];
      if(s.points && s.points.length > 2 && pointInPoly(p.x, p.y, s.points)) return { kind:'shape', idx:i };
    }
    for(let i = S.lines.length - 1; i >= 0; i--){
      const l = S.lines[i];
      if(!l.points || l.points.length < 2) continue;
      const [x1,y1] = l.points[0], [x2,y2] = l.points[1];
      const dx = x2-x1, dy = y2-y1;
      const len2 = dx*dx + dy*dy || 1;
      let t = ((p.x-x1)*dx + (p.y-y1)*dy) / len2;
      t = Math.max(0, Math.min(1, t));
      if(Math.hypot(p.x - (x1+dx*t), p.y - (y1+dy*t)) < 10) return { kind:'line', idx:i };
    }
    return null;
  },
  itemsFor(target){
    const items = [];
    if(!target){
      // empty ground still has a menu: it is where you drop a label or paste
      items.push({ label:'Place a label here', run:() => { setTool('text'); toast(t('toast.k.text_tool_type_in_the_panel_th')); } });
      return items;
    }
    if(target.kind === 'stamp'){
      // Actions find their object by id, not by position. The index in `target`
      // is only a snapshot of where the object was when the menu opened: after
      // any Bring to front / Send to back in between, it points at a different
      // stamp — and that is exactly the bug this indirection removes.
      const o = objById(target.id) || S.objects[target.idx];
      const at = () => S.objects.indexOf(o);
      const sel = () => { S.selected = at(); syncSelectionUI(); };
      items.push({ label:'Select', run:() => { sel(); render(); } });
      items.push({ sep:true });
      /* A locked stamp answers two verbs: look at it, and unlock it. Offering
         Duplicate/Delete/Flip on something the user pinned would be a menu that
         lies about what it can do. */
      if(objLocked(o)){
        items.push({ label:'Unlock', hint:'L', run:() => {
          o.locked = false; sel(); render(); pushHistory();
          toast(t('toast.k.unlocked') + objName(o) + t('toast.k.can_move_again'));
        } });
        items.push({ sep:true });
        return items;
      }
      items.push({ sep:true });
      items.push({ label:'Lock', hint:'L', run:() => {
        o.locked = true; S.selected = null; S.selectedMulti = [];
        syncSelectionUI(); render(); pushHistory();
        toast(t('toast.k.locked_until_unlocked', {name: objName(o)}));
      } });
      items.push({ label:'Flip horizontally', run:() => { o.flip = !o.flip; sel(); render(); pushHistory(); } });
      /* Degrees, like every other reader of `rot`: render, the hit test and the
         slider all convert with *Math.PI/180, and the slider writes 45 meaning
         45 degrees. This verb added Math.PI/12 — 15 radians — so the menu said
         "Rotate 15 degrees" and the stamp moved by a quarter of a degree, which
         is invisible. Reported as "the 15% rotater does not work"; unfindable by
         grepping for "15%" because the number on screen is 15 and the unit that
         was wrong lives in the code. */
      items.push({ label:'Rotate 15\u00b0', run: () => { o.rot = (o.rot || 0) + 15; sel(); render(); pushHistory(); } });
      items.push({ label:'Scale +10%', run:() => { o.size *= 1.1; sel(); render(); pushHistory(); } });
      items.push({ sep:true });
      items.push({ label:'Rename…', hint:'F2', run:() => {
        const cur = o.name || '';
        const next = window.prompt(t('dialog.rename_stamp'), cur || objName(o));
        if(next === null) return;
        const clean = String(next).trim().slice(0, 60);
        o.name = clean || undefined;          // empty falls back to the type
        sel(); render(); pushHistory();
      } });
      items.push({ label:'Duplicate', run:() => {
        const copy = newObj({ ...o, id: undefined, x:o.x + 26, y:o.y + 26 });
        S.objects.push(copy);
        S.selected = S.objects.indexOf(copy); syncSelectionUI(); render(); pushHistory();
      } });
      items.push({ label:'Bring to front', run:() => {
        const i = at(); if(i < 0) return;
        const [m] = S.objects.splice(i, 1); S.objects.push(m);
        S.selected = S.objects.length - 1; syncSelectionUI(); render(); pushHistory();
      } });
      items.push({ label:'Send to back', run:() => {
        const i = at(); if(i < 0) return;
        const [m] = S.objects.splice(i, 1); S.objects.unshift(m);
        S.selected = 0; syncSelectionUI(); render(); pushHistory();
      } });
      items.push({ sep:true });
      items.push({ label:'Delete', hint:'Del', danger:true, run:() => {
        const i = at(); if(i >= 0) S.objects.splice(i, 1);
        S.selected = null; S.selectedMulti = [];
        syncSelectionUI(); render(); pushHistory(); toast(t('toast.k.stamp_removed_ctrl_z_brings'));
      } });
    }
    if(target.kind === 'text'){
      const t = S.texts[target.idx];
      items.push({ label:'Select', run:() => { S.selectedText = target.idx; syncSelectionUI(); render(); } });
      items.push({ label:'Bigger', run:() => { t.size = Math.round(t.size * 1.15); S.selectedText = target.idx; syncSelectionUI(); render(); pushHistory(); } });
      items.push({ label:'Smaller', run:() => { t.size = Math.max(8, Math.round(t.size / 1.15)); S.selectedText = target.idx; syncSelectionUI(); render(); pushHistory(); } });
      items.push({ sep:true });
      items.push({ label:'Delete', hint:'Del', danger:true, run:() => {
        S.texts.splice(target.idx, 1); S.selectedText = null;
        syncSelectionUI(); render(); pushHistory(); toast(t('toast.k.label_removed_ctrl_z_brings_it_bac'));
      } });
    }
    if(target.kind === 'path'){
      const path = S.paths[target.idx];
      const what = path.kind === 'road' ? 'road' : path.kind === 'river' ? 'river' : 'line';
      const locked = objLocked(path);
      items.push({ label:'Select', run:() => { S.selectedPath = target.idx; syncSelectionUI(); render(); } });
      items.push({ label: locked ? 'Unlock' : 'Lock', hint:'L', run:() => {
        path.locked = !locked;
        if(path.locked && S.selectedPath === target.idx) S.selectedPath = -1;
        syncSelectionUI(); render(); pushHistory();
      } });
      if(!locked){
        items.push({ sep:true });
        items.push({ label:'Delete '+what, hint:'Del', danger:true, run:() => {
          S.paths.splice(target.idx, 1); S.selectedPath = -1;
          syncSelectionUI(); render(); pushHistory(); toast(cap(what) + ' removed — Ctrl+Z brings it back');
        } });
      }
    }
    if(target.kind === 'shape'){
      items.push({ label:'Select', run:() => { S.selectedShape = target.idx; syncSelectionUI(); render(); } });
      items.push({ sep:true });
      items.push({ label:'Delete shape', hint:'Del', danger:true, run:() => {
        S.shapes.splice(target.idx, 1); S.selectedShape = null;
        syncSelectionUI(); render(); pushHistory(); toast(t('toast.k.shape_removed_ctrl_z_brings'));
      } });
    }
    if(target.kind === 'line'){
      items.push({ label:'Select', run:() => { S.selectedLine = target.idx; syncSelectionUI(); render(); } });
      items.push({ sep:true });
      items.push({ label:'Delete line', hint:'Del', danger:true, run:() => {
        S.lines.splice(target.idx, 1); S.selectedLine = -1;
        syncSelectionUI(); render(); pushHistory(); toast(t('toast.k.line_removed_ctrl_z_brings_it_back'));
      } });
    }
    return items;
  },
  open(clientX, clientY, p){
    this.close();
    const target = this.targetAt(p);
    // show WHICH object the menu is about, before anything in it is used
    if(target){
      if(target.kind === 'stamp'){ S.selected = target.idx; S.selectedMulti = []; }
      else if(target.kind === 'text'){ S.selectedText = target.idx; }
      else if(target.kind === 'path'){ S.selectedPath = target.idx; }
      else if(target.kind === 'shape'){ S.selectedShape = target.idx; }
      else if(target.kind === 'line'){ S.selectedLine = target.idx; }
      syncSelectionUI(); render();
    }
    const items = this.itemsFor(target);
    if(!items.length) return;
    const el = document.createElement('div');
    el.className = 'ctx-menu';
    el.setAttribute('role', 'menu');
    el.setAttribute('aria-label', target ? 'Actions for this object' : 'Actions here');
    items.forEach((it, i) => {
      if(it.sep){ const s = document.createElement('div'); s.className = 'ctx-sep'; el.appendChild(s); return; }
      const b = document.createElement('button');
      b.className = 'ctx-item' + (it.danger ? ' danger' : '');
      b.setAttribute('role', 'menuitem');
      b.type = 'button';
      const lab = document.createElement('span'); lab.textContent = it.label;
      b.appendChild(lab);
      if(it.hint){ const h = document.createElement('em'); h.textContent = it.hint; b.appendChild(h); }
      b.addEventListener('click', ev => { ev.stopPropagation(); this.close(); it.run(); });
      el.appendChild(b);
    });
    document.body.appendChild(el);
    // keep it on screen: a menu opened at the right edge has to flip left, or its
    // items are unreachable — the canvas goes to the window edge
    const r = el.getBoundingClientRect();
    let x = clientX, y = clientY;
    if(x + r.width  > window.innerWidth  - 8) x = Math.max(8, window.innerWidth  - r.width  - 8);
    if(y + r.height > window.innerHeight - 8) y = Math.max(8, window.innerHeight - r.height - 8);
    el.style.left = x + 'px'; el.style.top = y + 'px';
    this.el = el;
    // the first item takes focus, so the menu can be walked with the keyboard
    const first = el.querySelector('.ctx-item');
    if(first) first.focus();
    el.addEventListener('keydown', ev => {
      const all = [...el.querySelectorAll('.ctx-item')];
      const at = all.indexOf(document.activeElement);
      if(ev.key === 'ArrowDown'){ ev.preventDefault(); (all[at+1] || all[0]).focus(); }
      else if(ev.key === 'ArrowUp'){ ev.preventDefault(); (all[at-1] || all[all.length-1]).focus(); }
    });
    /* Registered immediately, not on a timeout. The timeout was there to keep the
       click that OPENED the menu from immediately closing it — but `open()` runs
       inside the contextmenu handler, which is a different event, so there is
       nothing to swallow; `stopPropagation` on the menu's own clicks covers the
       rest. A deferred listener also meant Escape did nothing for one tick, which
       a test caught and a person would call a broken menu. */
    document.addEventListener('pointerdown', CtxMenu._outside, true);
    document.addEventListener('keydown', CtxMenu._esc, true);
  },
};
function cap(s){ return s.charAt(0).toUpperCase() + s.slice(1); }
function pointInPoly(x, y, pts){
  let inside = false;
  for(let i = 0, j = pts.length - 1; i < pts.length; j = i++){
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if(((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
canvas.addEventListener('contextmenu', e => {
  e.preventDefault();
  const p = toMap(e);
  CtxMenu.open(e.clientX, e.clientY, p);
});
