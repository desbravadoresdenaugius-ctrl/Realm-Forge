/* RealmForge — regional sub-map cropping (F3b)
   Transforms a selected region of the world map into a detailed local sub-map.
   Spliced into index.html by tools/build.py; do not edit the built file. */

let _regTmpCanvas = null;

function _resampleCanvasRegion(canvas, rx, ry, rw, rh) {
  if (!canvas || !canvas.width || !canvas.height) return;
  const cw = canvas.width, ch = canvas.height;
  if (!_regTmpCanvas) {
    _regTmpCanvas = document.createElement('canvas');
  }
  if (_regTmpCanvas.width !== cw || _regTmpCanvas.height !== ch) {
    _regTmpCanvas.width = cw;
    _regTmpCanvas.height = ch;
  }
  const tctx = _regTmpCanvas.getContext('2d');
  tctx.clearRect(0, 0, cw, ch);
  tctx.imageSmoothingEnabled = true;
  if ('imageSmoothingQuality' in tctx) tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(canvas, rx, ry, rw, rh, 0, 0, cw, ch);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(_regTmpCanvas, 0, 0);
}

function _resampleHeightfield(rx, ry, rw, rh) {
  if (typeof LW_WORLD === 'undefined' || !LW_WORLD || !LW_WORLD.height) return;
  const hw = LW_WORLD.heightW | 0;
  const hh = LW_WORLD.heightH | 0;
  if (hw <= 1 || hh <= 1) return;
  const src = LW_WORLD.height;
  const dst = new Float32Array(hw * hh);
  const u0 = rx / W, v0 = ry / H;
  const uSpan = rw / W, vSpan = rh / H;
  for (let y = 0; y < hh; y++) {
    const v = v0 + (y / (hh - 1)) * vSpan;
    const fy = Math.max(0, Math.min(hh - 1, v * (hh - 1)));
    const y0 = Math.floor(fy), y1 = Math.min(hh - 1, y0 + 1);
    const ty = fy - y0;
    for (let x = 0; x < hw; x++) {
      const u = u0 + (x / (hw - 1)) * uSpan;
      const fx = Math.max(0, Math.min(hw - 1, u * (hw - 1)));
      const x0 = Math.floor(fx), x1 = Math.min(hw - 1, x0 + 1);
      const tx = fx - x0;
      const h00 = src[y0 * hw + x0];
      const h10 = src[y0 * hw + x1];
      const h01 = src[y1 * hw + x0];
      const h11 = src[y1 * hw + x1];
      const h0 = h00 + (h10 - h00) * tx;
      const h1 = h01 + (h11 - h01) * tx;
      dst[y * hw + x] = h0 + (h1 - h0) * ty;
    }
  }
  LW_WORLD.height = dst;
}

function _ptXY(pt) {
  if (Array.isArray(pt) && pt.length >= 2) return [Number(pt[0]), Number(pt[1])];
  if (pt && typeof pt === 'object' && typeof pt.x === 'number' && typeof pt.y === 'number') {
    return [pt.x, pt.y];
  }
  return null;
}

function _ptsOverlapBox(pts, rx, ry, rw, rh) {
  if (!Array.isArray(pts) || !pts.length) return false;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let anyValid = false;
  for (let i = 0; i < pts.length; i++) {
    const xy = _ptXY(pts[i]);
    if (!xy || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) continue;
    anyValid = true;
    const x = xy[0], y = xy[1];
    if (x >= rx && x <= rx + rw && y >= ry && y <= ry + rh) return true;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (!anyValid) return false;
  return maxX >= rx && minX <= rx + rw && maxY >= ry && minY <= ry + rh;
}

function _transformPt(pt, tx, ty, sAvg) {
  if (Array.isArray(pt) && pt.length >= 2) {
    const out = pt.slice();
    out[0] = tx(Number(pt[0]));
    out[1] = ty(Number(pt[1]));
    return out;
  }
  if (pt && typeof pt === 'object' && typeof pt.x === 'number' && typeof pt.y === 'number') {
    const out = { ...pt, x: tx(pt.x), y: ty(pt.y) };
    if (typeof pt.w === 'number') out.w = pt.w * sAvg;
    if (typeof pt.r === 'number') out.r = pt.r * sAvg;
    return out;
  }
  return pt;
}

function cropToRegion(rx, ry, rw, rh) {
  rx = Math.max(0, Math.min(W - 10, Number(rx) || 0));
  ry = Math.max(0, Math.min(H - 10, Number(ry) || 0));
  rw = Math.max(10, Math.min(W - rx, Number(rw) || W * 0.5));
  rh = Math.max(10, Math.min(H - ry, Number(rh) || H * 0.5));

  const sx = W / rw;
  const sy = H / rh;
  const sAvg = Math.sqrt(sx * sy);
  const tx = (x) => (x - rx) * sx;
  const ty = (y) => (y - ry) * sy;

  // 1. Resample pixel layers
  const layerCanvases = [
    typeof landMask !== 'undefined' ? landMask : null,
    typeof terrainC !== 'undefined' ? terrainC : null,
    typeof lightC !== 'undefined' ? lightC : null,
    typeof shadeC !== 'undefined' ? shadeC : null
  ];
  for (const c of layerCanvases) {
    if (c) _resampleCanvasRegion(c, rx, ry, rw, rh);
  }
  if (typeof landDataCache !== 'undefined') landDataCache = null;
  if (typeof refreshLandCache === 'function') refreshLandCache();
  if (typeof markPixelsDirty === 'function') markPixelsDirty('all');
  if (typeof paintWater === 'function') paintWater();
  if (typeof paintShelf === 'function') paintShelf();

  // 2. Bilinearly resample LW_WORLD.height
  _resampleHeightfield(rx, ry, rw, rh);

  // 3. Filter and transform vector/object state
  if (typeof S !== 'undefined' && S) {
    if (Array.isArray(S.objects)) {
      S.objects = S.objects.filter(o => {
        const pad = (o.size || 60) * 0.6;
        return o.x >= rx - pad && o.x <= rx + rw + pad && o.y >= ry - pad && o.y <= ry + rh + pad;
      }).map(o => {
        const out = {
          ...o,
          x: tx(o.x),
          y: ty(o.y),
          size: Math.max(8, (o.size || 60) * sAvg)
        };
        if (o.meta && typeof o.meta === 'object') {
          const m = { ...o.meta };
          if (typeof m.w === 'number') m.w = m.w * sAvg;
          if (typeof m.d === 'number') m.d = m.d * sAvg;
          if (typeof m.height === 'number') m.height = m.height * sAvg;
          out.meta = m;
        }
        return out;
      });
    }
    if (Array.isArray(S.texts)) {
      S.texts = S.texts.filter(t => t.x >= rx - 40 && t.x <= rx + rw + 40 && t.y >= ry - 40 && t.y <= ry + rh + 40)
        .map(t => ({ ...t, x: tx(t.x), y: ty(t.y), size: t.size ? Math.max(8, t.size * sAvg) : t.size }));
    }
    if (Array.isArray(S.paths)) {
      S.paths = S.paths.filter(p => _ptsOverlapBox(Array.isArray(p.points) ? p.points : p.pts, rx, ry, rw, rh))
        .map(p => {
          const key = Array.isArray(p.points) ? 'points' : 'pts';
          const out = {
            ...p,
            [key]: (p[key] || []).map(pt => _transformPt(pt, tx, ty, sAvg))
          };
          if (typeof p.width === 'number') out.width = p.width * sAvg;
          return out;
        });
    }
    if (Array.isArray(S.lines)) {
      S.lines = S.lines.filter(l => {
        const pts = Array.isArray(l.points) ? l.points : (Array.isArray(l.pts) ? l.pts : null);
        if (pts) return _ptsOverlapBox(pts, rx, ry, rw, rh);
        return (l.x1 >= rx && l.x1 <= rx + rw && l.y1 >= ry && l.y1 <= ry + rh) ||
               (l.x2 >= rx && l.x2 <= rx + rw && l.y2 >= ry && l.y2 <= ry + rh) ||
               (Math.max(l.x1, l.x2) >= rx && Math.min(l.x1, l.x2) <= rx + rw &&
                Math.max(l.y1, l.y2) >= ry && Math.min(l.y1, l.y2) <= ry + rh);
      }).map(l => {
        let out;
        if (Array.isArray(l.points)) {
          out = { ...l, points: l.points.map(pt => _transformPt(pt, tx, ty, sAvg)) };
        } else if (Array.isArray(l.pts)) {
          out = { ...l, pts: l.pts.map(pt => _transformPt(pt, tx, ty, sAvg)) };
        } else {
          out = { ...l, x1: tx(l.x1), y1: ty(l.y1), x2: tx(l.x2), y2: ty(l.y2) };
        }
        if (typeof out.width === 'number') out.width = out.width * sAvg;
        return out;
      });
    }
    if (Array.isArray(S.shapes)) {
      S.shapes = S.shapes.filter(sh => {
        const pts = Array.isArray(sh.points) ? sh.points : (Array.isArray(sh.pts) ? sh.pts : null);
        if (pts) return _ptsOverlapBox(pts, rx, ry, rw, rh);
        const r = sh.r || 0;
        return sh.x + (sh.w || r) >= rx && sh.x - r <= rx + rw && sh.y + (sh.h || r) >= ry && sh.y - r <= ry + rh;
      }).map(sh => {
        let out;
        if (Array.isArray(sh.points)) {
          out = { ...sh, points: sh.points.map(pt => _transformPt(pt, tx, ty, sAvg)) };
        } else if (Array.isArray(sh.pts)) {
          out = { ...sh, pts: sh.pts.map(pt => _transformPt(pt, tx, ty, sAvg)) };
        } else {
          out = {
            ...sh,
            x: tx(sh.x),
            y: ty(sh.y),
            w: typeof sh.w === 'number' ? sh.w * sx : sh.w,
            h: typeof sh.h === 'number' ? sh.h * sy : sh.h,
            r: typeof sh.r === 'number' ? sh.r * sAvg : sh.r
          };
        }
        if (typeof out.spacing === 'number') out.spacing = out.spacing * sAvg;
        if (typeof out.treeRadius === 'number') out.treeRadius = out.treeRadius * sAvg;
        return out;
      });
    }
    if (Array.isArray(S.lore)) {
      S.lore = S.lore.filter(lp => lp.x >= rx && lp.x <= rx + rw && lp.y >= ry && lp.y <= ry + rh)
        .map(lp => ({ ...lp, x: tx(lp.x), y: ty(lp.y) }));
    }
    if (Array.isArray(S.routes)) {
      S.routes = S.routes.filter(r => {
        const pts = Array.isArray(r.points) ? r.points : r.pts;
        return _ptsOverlapBox(pts, rx, ry, rw, rh);
      }).map(r => {
        const key = Array.isArray(r.points) ? 'points' : 'pts';
        return { ...r, [key]: (r[key] || []).map(pt => _transformPt(pt, tx, ty, sAvg)) };
      });
    }
    if (typeof S.scaleWidth === 'number') {
      S.scaleWidth = Math.max(1, Math.round(S.scaleWidth * (rw / W) * 10) / 10);
    }
    if (S.scale && typeof S.scale.width === 'number') {
      S.scale.width = Math.max(1, Math.round(S.scale.width * (rw / W) * 10) / 10);
    }
  }

  if (typeof pushHistory === 'function') pushHistory();
  if (typeof render === 'function') render();
  if (typeof toast === 'function') {
    toast(typeof t === 'function' ? t('regional.done') : 'Cropped to regional sub-map');
  }
}

function openRegionalModal() {
  const modal = document.getElementById('regionalModal');
  if (!modal) return;
  const xEl = document.getElementById('regCropX');
  const yEl = document.getElementById('regCropY');
  const wEl = document.getElementById('regCropW');
  const hEl = document.getElementById('regCropH');
  if (xEl) xEl.value = Math.round(W * 0.25);
  if (yEl) yEl.value = Math.round(H * 0.25);
  if (wEl) wEl.value = Math.round(W * 0.5);
  if (hEl) hEl.value = Math.round(H * 0.5);
  modal.classList.add('open');
}

function closeRegionalModal() {
  const modal = document.getElementById('regionalModal');
  if (modal) modal.classList.remove('open');
}

function _initRegionalUI() {
  const btn = document.getElementById('regionalCropBtn');
  if (btn) btn.addEventListener('click', openRegionalModal);
  const closeBtn = document.getElementById('regCropClose');
  if (closeBtn) closeBtn.addEventListener('click', closeRegionalModal);
  const cancelBtn = document.getElementById('regCropCancelBtn');
  if (cancelBtn) cancelBtn.addEventListener('click', closeRegionalModal);
  const applyBtn = document.getElementById('regCropApplyBtn');
  if (applyBtn) {
    applyBtn.addEventListener('click', () => {
      const rx = Number(document.getElementById('regCropX')?.value || 0);
      const ry = Number(document.getElementById('regCropY')?.value || 0);
      const rw = Number(document.getElementById('regCropW')?.value || W * 0.5);
      const rh = Number(document.getElementById('regCropH')?.value || H * 0.5);
      closeRegionalModal();
      cropToRegion(rx, ry, rw, rh);
    });
  }
  document.querySelectorAll('[data-reg-preset]').forEach(pBtn => {
    pBtn.addEventListener('click', () => {
      const preset = pBtn.getAttribute('data-reg-preset');
      let rx = 0, ry = 0, rw = W * 0.5, rh = H * 0.5;
      if (preset === 'center') { rx = W * 0.25; ry = H * 0.25; }
      else if (preset === 'tl') { rx = 0; ry = 0; }
      else if (preset === 'tr') { rx = W * 0.5; ry = 0; }
      else if (preset === 'bl') { rx = 0; ry = H * 0.5; }
      else if (preset === 'br') { rx = W * 0.5; ry = H * 0.5; }
      const xEl = document.getElementById('regCropX');
      const yEl = document.getElementById('regCropY');
      const wEl = document.getElementById('regCropW');
      const hEl = document.getElementById('regCropH');
      if (xEl) xEl.value = Math.round(rx);
      if (yEl) yEl.value = Math.round(ry);
      if (wEl) wEl.value = Math.round(rw);
      if (hEl) hEl.value = Math.round(rh);
    });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', _initRegionalUI);
} else {
  _initRegionalUI();
}

window.cropToRegion = cropToRegion;
window.openRegionalModal = openRegionalModal;
window.closeRegionalModal = closeRegionalModal;
