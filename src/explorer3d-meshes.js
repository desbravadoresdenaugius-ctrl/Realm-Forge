// ── M4: Procedural 3D Mesh Builder for Hybrid WebGL1 Map Explorer ──
// Builds merged static buffers (split automatically into Uint16Array chunks <= 65535 verts)
// sharing the WebGL depth buffer: zero billboard sliding, real terrain/building occlusion,
// exact 3D yaw rotation (o.rot), and GPU-side elevation exaggeration via per-vertex aBaseY.
(function(){
  'use strict';

  const MAX_CHUNK_VERTS = 60000;
  // Vertex stride: 11 floats = x, localY, z, nx, ny, nz, r, g, b, a, baseY
  const STRIDE_FLOATS = 11;

  function hash32(x){
    x = (x ^ (x >>> 16)) >>> 0;
    x = Math.imul(x, 0x7feb352d) >>> 0;
    x = (x ^ (x >>> 15)) >>> 0;
    x = Math.imul(x, 0x846ca68b) >>> 0;
    x = (x ^ (x >>> 16)) >>> 0;
    return x;
  }

  function makeRng(seed){
    let a = (seed >>> 0) || 1;
    return function(){
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function parseColor(str, fallback){
    if(typeof str === 'string' && str[0] === '#'){
      const h = str.slice(1);
      if(h.length === 3){
        return [
          parseInt(h[0] + h[0], 16) / 255,
          parseInt(h[1] + h[1], 16) / 255,
          parseInt(h[2] + h[2], 16) / 255
        ];
      }
      if(h.length >= 6){
        return [
          parseInt(h.slice(0, 2), 16) / 255,
          parseInt(h.slice(2, 4), 16) / 255,
          parseInt(h.slice(4, 6), 16) / 255
        ];
      }
    }
    if(Array.isArray(str) && str.length >= 3) return [str[0], str[1], str[2]];
    return fallback ? [fallback[0], fallback[1], fallback[2]] : [0.55, 0.52, 0.48];
  }

  function tint(rgb, mult){
    return [
      Math.max(0, Math.min(1, rgb[0] * mult)),
      Math.max(0, Math.min(1, rgb[1] * mult)),
      Math.max(0, Math.min(1, rgb[2] * mult))
    ];
  }

  function mixCol(a, b, t){
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t
    ];
  }

  function stripPng(type){
    return (typeof type === 'string' && type.startsWith('png:')) ? type.slice(4) : (type || '');
  }

  // Dynamic chunked mesh builder producing WebGL1-safe Uint16Array indexed chunks.
  class MeshBuilder {
    constructor(){
      this.chunks = [];
      this._v = [];
      this._i = [];
      this._vCount = 0;
      this.totalVerts = 0;
      this.totalTris = 0;
    }

    _ensure(extraVerts){
      if(this._vCount + extraVerts > MAX_CHUNK_VERTS && this._vCount > 0){
        this._flush();
      }
    }

    _flush(){
      if(this._i.length === 0) return;
      this.chunks.push({
        verts: new Float32Array(this._v),
        indices: new Uint16Array(this._i),
        indexCount: this._i.length,
        triCount: (this._i.length / 3) | 0
      });
      this.totalVerts += this._vCount;
      this.totalTris += (this._i.length / 3) | 0;
      this._v = [];
      this._i = [];
      this._vCount = 0;
    }

    finalize(){
      this._flush();
      return this.chunks;
    }

    _pushV(x, ly, z, nx, ny, nz, r, g, b, a, baseY){
      this._v.push(x, ly, z, nx, ny, nz, r, g, b, a, baseY);
      return this._vCount++;
    }

    // Flat-shaded triangle with optional outward-normal orientation hint (hx, hy, hz).
    addTri(a, b, c, rgb, alpha, baseY, hint){
      let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      let vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz);
      if(len < 1e-8) return;
      nx /= len; ny /= len; nz /= len;
      let p1 = b, p2 = c;
      if(hint && (nx * hint[0] + ny * hint[1] + nz * hint[2]) < 0){
        nx = -nx; ny = -ny; nz = -nz;
        p1 = c; p2 = b;
      }
      this._ensure(3);
      const i0 = this._pushV(a[0], a[1], a[2], nx, ny, nz, rgb[0], rgb[1], rgb[2], alpha, baseY);
      const i1 = this._pushV(p1[0], p1[1], p1[2], nx, ny, nz, rgb[0], rgb[1], rgb[2], alpha, baseY);
      const i2 = this._pushV(p2[0], p2[1], p2[2], nx, ny, nz, rgb[0], rgb[1], rgb[2], alpha, baseY);
      this._i.push(i0, i1, i2);
    }

    // Flat-shaded quad (a,b,c,d in order around perimeter) with outward hint.
    addQuad(a, b, c, d, rgb, alpha, baseY, hint){
      let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      let vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz);
      if(len < 1e-8) return;
      nx /= len; ny /= len; nz /= len;
      let p1 = b, p2 = c, p3 = d;
      if(hint && (nx * hint[0] + ny * hint[1] + nz * hint[2]) < 0){
        nx = -nx; ny = -ny; nz = -nz;
        p1 = d; p2 = c; p3 = b;
      }
      this._ensure(4);
      const i0 = this._pushV(a[0], a[1], a[2], nx, ny, nz, rgb[0], rgb[1], rgb[2], alpha, baseY);
      const i1 = this._pushV(p1[0], p1[1], p1[2], nx, ny, nz, rgb[0], rgb[1], rgb[2], alpha, baseY);
      const i2 = this._pushV(p2[0], p2[1], p2[2], nx, ny, nz, rgb[0], rgb[1], rgb[2], alpha, baseY);
      const i3 = this._pushV(p3[0], p3[1], p3[2], nx, ny, nz, rgb[0], rgb[1], rgb[2], alpha, baseY);
      this._i.push(i0, i1, i2, i0, i2, i3);
    }

    // Per-vertex baseY quad for terrain-hugging walls/aqueducts.
    addQuadVarY(a, yA, b, yB, c, yC, d, yD, rgb, alpha, hint){
      const aW = [a[0], a[1] + yA, a[2]];
      const bW = [b[0], b[1] + yB, b[2]];
      const cW = [c[0], c[1] + yC, c[2]];
      let ux = bW[0] - aW[0], uy = bW[1] - aW[1], uz = bW[2] - aW[2];
      let vx = cW[0] - aW[0], vy = cW[1] - aW[1], vz = cW[2] - aW[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz);
      if(len < 1e-8) return;
      nx /= len; ny /= len; nz /= len;
      let p1 = b, yp1 = yB, p2 = c, yp2 = yC, p3 = d, yp3 = yD;
      if(hint && (nx * hint[0] + ny * hint[1] + nz * hint[2]) < 0){
        nx = -nx; ny = -ny; nz = -nz;
        p1 = d; yp1 = yD; p2 = c; yp2 = yC; p3 = b; yp3 = yB;
      }
      this._ensure(4);
      const i0 = this._pushV(a[0], a[1], a[2], nx, ny, nz, rgb[0], rgb[1], rgb[2], alpha, yA);
      const i1 = this._pushV(p1[0], p1[1], p1[2], nx, ny, nz, rgb[0], rgb[1], rgb[2], alpha, yp1);
      const i2 = this._pushV(p2[0], p2[1], p2[2], nx, ny, nz, rgb[0], rgb[1], rgb[2], alpha, yp2);
      const i3 = this._pushV(p3[0], p3[1], p3[2], nx, ny, nz, rgb[0], rgb[1], rgb[2], alpha, yp3);
      this._i.push(i0, i1, i2, i0, i2, i3);
    }
  }

  // Lightweight local-to-world transform helper centered at (cx, baseY, cz) with yaw = rotDeg (clockwise on 2D map).
  function makeXform(cx, cz, baseY, rotDeg, flip){
    const rad = (rotDeg || 0) * Math.PI / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const fx = flip ? -1 : 1;
    return {
      cx, cz, baseY, cos, sin, fx,
      pt(lx, ly, lz){
        const sx = lx * fx;
        return [
          cx + sx * cos - lz * sin,
          ly,
          cz + sx * sin + lz * cos
        ];
      },
      dir(lx, ly, lz){
        const sx = lx * fx;
        return [
          sx * cos - lz * sin,
          ly,
          sx * sin + lz * cos
        ];
      }
    };
  }

  function addBox(mb, xf, x0, y0, z0, x1, y1, z1, col, topCol, alpha, skipBottom){
    alpha = (alpha == null) ? 1.0 : alpha;
    const cTop = topCol || tint(col, 1.08);
    const cSideA = tint(col, 0.96);
    const cSideB = tint(col, 0.88);
    const p = (x, y, z) => xf.pt(x, y, z);
    const d = (x, y, z) => xf.dir(x, y, z);
    const by = xf.baseY;
    // +Y top
    mb.addQuad(p(x0,y1,z0), p(x1,y1,z0), p(x1,y1,z1), p(x0,y1,z1), cTop, alpha, by, d(0,1,0));
    // -Z north
    mb.addQuad(p(x0,y0,z0), p(x1,y0,z0), p(x1,y1,z0), p(x0,y1,z0), cSideA, alpha, by, d(0,0,-1));
    // +Z south
    mb.addQuad(p(x0,y0,z1), p(x1,y0,z1), p(x1,y1,z1), p(x0,y1,z1), cSideA, alpha, by, d(0,0,1));
    // -X west
    mb.addQuad(p(x0,y0,z0), p(x0,y0,z1), p(x0,y1,z1), p(x0,y1,z0), cSideB, alpha, by, d(-1,0,0));
    // +X east
    mb.addQuad(p(x1,y0,z0), p(x1,y0,z1), p(x1,y1,z1), p(x1,y1,z0), cSideB, alpha, by, d(1,0,0));
    if(!skipBottom){
      mb.addQuad(p(x0,y0,z0), p(x1,y0,z0), p(x1,y0,z1), p(x0,y0,z1), tint(col, 0.55), alpha, by, d(0,-1,0));
    }
  }

  // Tapered vertical cylinder / prism / cone frustum centered at (ox, oz).
  function addFrustum(mb, xf, ox, oz, y0, y1, r0, r1, segs, col, topCol, phase, alpha, capBottom){
    alpha = (alpha == null) ? 1.0 : alpha;
    phase = phase || 0;
    const by = xf.baseY;
    const cTop = topCol || tint(col, 1.08);
    const bot = [], top = [];
    for(let i = 0; i < segs; i++){
      const a = phase + (i / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      bot.push(xf.pt(ox + ca * r0, y0, oz + sa * r0));
      top.push(xf.pt(ox + ca * r1, y1, oz + sa * r1));
    }
    const apex = r1 <= 1e-6 ? xf.pt(ox, y1, oz) : null;
    const topCenter = r1 > 1e-6 ? xf.pt(ox, y1, oz) : null;
    const botCenter = capBottom ? xf.pt(ox, y0, oz) : null;
    for(let i = 0; i < segs; i++){
      const j = (i + 1) % segs;
      const am = phase + ((i + 0.5) / segs) * Math.PI * 2;
      const shade = 0.92 + 0.14 * (Math.cos(am + 2.3) * 0.5 + 0.5);
      const sc = tint(col, shade);
      const hDir = xf.dir(Math.cos(am), r0 > r1 ? 0.35 : 0.0, Math.sin(am));
      if(apex){
        mb.addTri(bot[i], bot[j], apex, sc, alpha, by, hDir);
      } else {
        mb.addQuad(bot[i], bot[j], top[j], top[i], sc, alpha, by, hDir);
        mb.addTri(top[i], top[j], topCenter, cTop, alpha, by, xf.dir(0, 1, 0));
      }
      if(capBottom){
        mb.addTri(bot[i], bot[j], botCenter, tint(col, 0.5), alpha, by, xf.dir(0, -1, 0));
      }
    }
  }

  // Horizontal cylinder along local X axis (for logs, cannon barrels, beams).
  function addLogX(mb, xf, cx, cy, cz, len, r, segs, col, endCol){
    const hl = len * 0.5;
    const by = xf.baseY;
    const left = [], right = [];
    for(let i = 0; i < segs; i++){
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      left.push(xf.pt(cx - hl, cy + ca * r, cz + sa * r));
      right.push(xf.pt(cx + hl, cy + ca * r, cz + sa * r));
    }
    const lc = xf.pt(cx - hl, cy, cz);
    const rc = xf.pt(cx + hl, cy, cz);
    const ec = endCol || mixCol(col, [0.85, 0.76, 0.60], 0.55);
    for(let i = 0; i < segs; i++){
      const j = (i + 1) % segs;
      const am = ((i + 0.5) / segs) * Math.PI * 2;
      mb.addQuad(left[i], right[i], right[j], left[j], tint(col, 0.90 + 0.14 * Math.cos(am)), 1.0, by, xf.dir(0, Math.cos(am), Math.sin(am)));
      mb.addTri(left[i], left[j], lc, ec, 1.0, by, xf.dir(-1, 0, 0));
      mb.addTri(right[i], right[j], rc, ec, 1.0, by, xf.dir(1, 0, 0));
    }
  }

  // Gable roof with overhang along local X axis (ridge runs along X).
  function addGableRoof(mb, xf, x0, x1, z0, z1, yBase, yPeak, over, roofCol, gableWallCol){
    const by = xf.baseY;
    const p = (x, y, z) => xf.pt(x, y, z);
    const d = (x, y, z) => xf.dir(x, y, z);
    const zm = (z0 + z1) * 0.5;
    const rx0 = x0 - over, rx1 = x1 + over;
    const rz0 = z0 - over, rz1 = z1 + over;
    const slope = (yPeak - yBase) / Math.max(1e-5, (z1 - z0) * 0.5);
    const yEave = yBase - slope * over * 0.65;
    // Two roof planes
    mb.addQuad(p(rx0,yEave,rz0), p(rx1,yEave,rz0), p(rx1,yPeak,zm), p(rx0,yPeak,zm), tint(roofCol, 1.06), 1.0, by, d(0, 1, -slope));
    mb.addQuad(p(rx0,yEave,rz1), p(rx1,yEave,rz1), p(rx1,yPeak,zm), p(rx0,yPeak,zm), tint(roofCol, 0.90), 1.0, by, d(0, 1, slope));
    // Fascia soffits (underside) tiny lip thickness for solidity
    mb.addQuad(p(rx0,yEave-0.0005,rz0), p(rx1,yEave-0.0005,rz0), p(rx1,yEave,rz0), p(rx0,yEave,rz0), tint(roofCol, 0.65), 1.0, by, d(0,0,-1));
    mb.addQuad(p(rx0,yEave-0.0005,rz1), p(rx1,yEave-0.0005,rz1), p(rx1,yEave,rz1), p(rx0,yEave,rz1), tint(roofCol, 0.65), 1.0, by, d(0,0,1));
    // Gable end triangles flush with walls
    const gc = gableWallCol || tint(roofCol, 0.78);
    mb.addTri(p(x0,yBase,z0), p(x0,yBase,z1), p(x0,yPeak,zm), tint(gc, 0.92), 1.0, by, d(-1, 0, 0));
    mb.addTri(p(x1,yBase,z0), p(x1,yBase,z1), p(x1,yPeak,zm), tint(gc, 0.92), 1.0, by, d(1, 0, 0));
  }

  // Four-sided hip roof with ridge along the longer horizontal axis.
  function addHipRoof(mb, xf, x0, x1, z0, z1, yBase, yPeak, over, roofCol){
    const by = xf.baseY;
    const p = (x, y, z) => xf.pt(x, y, z);
    const d = (x, y, z) => xf.dir(x, y, z);
    const rx0 = x0 - over, rx1 = x1 + over;
    const rz0 = z0 - over, rz1 = z1 + over;
    const hw = (rx1 - rx0) * 0.5, hd = (rz1 - rz0) * 0.5;
    const xm = (rx0 + rx1) * 0.5, zm = (rz0 + rz1) * 0.5;
    if(hw >= hd){
      const ridgeHalf = Math.max(0.0001, hw - hd * 0.85);
      const r0 = xm - ridgeHalf, r1 = xm + ridgeHalf;
      mb.addQuad(p(rx0,yBase,rz0), p(rx1,yBase,rz0), p(r1,yPeak,zm), p(r0,yPeak,zm), tint(roofCol, 1.08), 1.0, by, d(0,1,-1));
      mb.addQuad(p(rx0,yBase,rz1), p(rx1,yBase,rz1), p(r1,yPeak,zm), p(r0,yPeak,zm), tint(roofCol, 0.90), 1.0, by, d(0,1,1));
      mb.addTri(p(rx0,yBase,rz0), p(rx0,yBase,rz1), p(r0,yPeak,zm), tint(roofCol, 0.98), 1.0, by, d(-1,1,0));
      mb.addTri(p(rx1,yBase,rz0), p(rx1,yBase,rz1), p(r1,yPeak,zm), tint(roofCol, 0.86), 1.0, by, d(1,1,0));
    } else {
      const ridgeHalf = Math.max(0.0001, hd - hw * 0.85);
      const r0 = zm - ridgeHalf, r1 = zm + ridgeHalf;
      mb.addQuad(p(rx0,yBase,rz0), p(rx0,yBase,rz1), p(xm,yPeak,r1), p(xm,yPeak,r0), tint(roofCol, 1.05), 1.0, by, d(-1,1,0));
      mb.addQuad(p(rx1,yBase,rz0), p(rx1,yBase,rz1), p(xm,yPeak,r1), p(xm,yPeak,r0), tint(roofCol, 0.88), 1.0, by, d(1,1,0));
      mb.addTri(p(rx0,yBase,rz0), p(rx1,yBase,rz0), p(xm,yPeak,r0), tint(roofCol, 1.08), 1.0, by, d(0,1,-1));
      mb.addTri(p(rx0,yBase,rz1), p(rx1,yBase,rz1), p(xm,yPeak,r1), tint(roofCol, 0.88), 1.0, by, d(0,1,1));
    }
  }

  // Faceted low-poly sphere/octahedron canopy lump (for deciduous trees & smoke puffs).
  function addBlob(mb, xf, ox, oy, oz, rx, ry, rz, segs, col, alpha, jitterRng){
    alpha = (alpha == null) ? 1.0 : alpha;
    const by = xf.baseY;
    const rings = 3; // bottom cap, mid-low, mid-high, top cap
    const ringPts = [];
    for(let ri = 1; ri <= 2; ri++){
      const phi = (ri / rings) * Math.PI - Math.PI * 0.5;
      const cp = Math.cos(phi), sp = Math.sin(phi);
      const pts = [];
      for(let si = 0; si < segs; si++){
        const th = (si / segs) * Math.PI * 2 + (ri === 2 ? Math.PI / segs : 0);
        const j = jitterRng ? (0.86 + jitterRng() * 0.28) : 1.0;
        pts.push(xf.pt(ox + Math.cos(th) * cp * rx * j, oy + sp * ry * j, oz + Math.sin(th) * cp * rz * j));
      }
      ringPts.push(pts);
    }
    const topP = xf.pt(ox, oy + ry, oz);
    const botP = xf.pt(ox, oy - ry * 0.82, oz);
    const low = ringPts[0], high = ringPts[1];
    for(let si = 0; si < segs; si++){
      const sj = (si + 1) % segs;
      const am = ((si + 0.5) / segs) * Math.PI * 2;
      const hSide = xf.dir(Math.cos(am), 0.15, Math.sin(am));
      mb.addTri(low[si], low[sj], botP, tint(col, 0.72), alpha, by, xf.dir(Math.cos(am), -1, Math.sin(am)));
      mb.addQuad(low[si], low[sj], high[sj], high[si], tint(col, 0.90 + 0.16 * (Math.cos(am + 2.2) * 0.5 + 0.5)), alpha, by, hSide);
      mb.addTri(high[si], high[sj], topP, tint(col, 1.08), alpha, by, xf.dir(Math.cos(am), 1, Math.sin(am)));
    }
  }

  // Stepped low-poly conifer tree.
  function addPineTree(mb, xf, ox, oz, h, rBase, trunkCol, needleCol){
    const trunkH = h * 0.24;
    addFrustum(mb, xf, ox, oz, -0.004, trunkH, rBase * 0.17, rBase * 0.12, 5, trunkCol, null, 0, 1.0, false);
    addFrustum(mb, xf, ox, oz, trunkH * 0.72, h * 0.56, rBase, rBase * 0.28, 6, tint(needleCol, 0.84), null, 0.1, 1.0, true);
    addFrustum(mb, xf, ox, oz, h * 0.44, h * 0.80, rBase * 0.78, rBase * 0.20, 6, needleCol, null, 0.55, 1.0, true);
    addFrustum(mb, xf, ox, oz, h * 0.68, h * 1.04, rBase * 0.54, 0, 5, tint(needleCol, 1.12), null, 0.25, 1.0, true);
  }

  // Window strip accents along building walls (low-poly horizontal/grid bands).
  function addWindowBands(mb, xf, hw, hd, y0, y1, floors, winCol, sideOnly){
    if(floors < 2 || y1 - y0 < 0.008) return;
    const by = xf.baseY;
    const p = (x, y, z) => xf.pt(x, y, z);
    const d = (x, y, z) => xf.dir(x, y, z);
    const eps = 0.00028;
    const bandCount = Math.min(floors, 12);
    const fh = (y1 - y0) / (bandCount + 0.4);
    for(let f = 0; f < bandCount; f++){
      const wy0 = y0 + (f + 0.35) * fh;
      const wy1 = wy0 + fh * 0.46;
      const col = (f % 2 === 0) ? winCol : tint(winCol, 0.88);
      mb.addQuad(p(-hw*0.86, wy0, -hd-eps), p(hw*0.86, wy0, -hd-eps), p(hw*0.86, wy1, -hd-eps), p(-hw*0.86, wy1, -hd-eps), col, 1.0, by, d(0,0,-1));
      mb.addQuad(p(-hw*0.86, wy0, hd+eps), p(hw*0.86, wy0, hd+eps), p(hw*0.86, wy1, hd+eps), p(-hw*0.86, wy1, hd+eps), col, 1.0, by, d(0,0,1));
      if(!sideOnly){
        mb.addQuad(p(-hw-eps, wy0, -hd*0.82), p(-hw-eps, wy0, hd*0.82), p(-hw-eps, wy1, hd*0.82), p(-hw-eps, wy1, -hd*0.82), tint(col, 0.90), 1.0, by, d(-1,0,0));
        mb.addQuad(p(hw+eps, wy0, -hd*0.82), p(hw+eps, wy0, hd*0.82), p(hw+eps, wy1, hd*0.82), p(hw+eps, wy1, -hd*0.82), tint(col, 0.90), 1.0, by, d(1,0,0));
      }
    }
  }

  // Generic roof dispatcher for city buildings driven by o.meta.
  function addRoofByStyle(mb, xf, hw, hd, yWall, roofH, roofStyle, roofCol, wallCol, rng, floors){
    const over = Math.min(hw, hd) * 0.14;
    if(roofStyle === 'hip'){
      addHipRoof(mb, xf, -hw, hw, -hd, hd, yWall, yWall + roofH, over, roofCol);
    } else if(roofStyle === 'flat'){
      const pH = Math.min(roofH * 0.45, Math.min(hw, hd) * 0.22);
      const t = Math.min(hw, hd) * 0.12;
      addBox(mb, xf, -hw, yWall, -hd, hw, yWall + pH, -hd + t, tint(wallCol, 0.92), tint(wallCol, 1.05), 1.0, true);
      addBox(mb, xf, -hw, yWall, hd - t, hw, yWall + pH, hd, tint(wallCol, 0.92), tint(wallCol, 1.05), 1.0, true);
      addBox(mb, xf, -hw, yWall, -hd + t, -hw + t, yWall + pH, hd - t, tint(wallCol, 0.88), tint(wallCol, 1.05), 1.0, true);
      addBox(mb, xf, hw - t, yWall, -hd + t, hw, yWall + pH, hd - t, tint(wallCol, 0.88), tint(wallCol, 1.05), 1.0, true);
      // Dark recessed roof deck + mechanical unit
      addBox(mb, xf, -hw+t, yWall - 0.0005, -hd+t, hw-t, yWall + 0.0006, hd-t, tint(roofCol, 0.72), tint(roofCol, 0.78), 1.0, true);
      if(rng() < 0.75 || floors >= 5){
        const mw = hw * 0.34, md = hd * 0.34;
        addBox(mb, xf, -mw, yWall, -md, mw, yWall + roofH * 0.75, md, tint(wallCol, 0.82), tint(roofCol, 0.95), 1.0, true);
      }
    } else if(roofStyle === 'sawtooth'){
      const bays = Math.max(2, Math.min(4, Math.round((hw * 2) / Math.max(0.008, hd * 0.85))));
      const bw = (hw * 2) / bays;
      for(let i = 0; i < bays; i++){
        const bx0 = -hw + i * bw;
        const bx1 = bx0 + bw;
        const by = xf.baseY;
        const p = (x, y, z) => xf.pt(x, y, z);
        const d = (x, y, z) => xf.dir(x, y, z);
        // Sloped solid bay roof
        mb.addQuad(p(bx0, yWall, -hd), p(bx0, yWall, hd), p(bx1, yWall + roofH * 0.75, hd), p(bx1, yWall + roofH * 0.75, -hd), tint(roofCol, 0.96), 1.0, by, d(-0.6, 1, 0));
        // Skylight vertical face
        mb.addQuad(p(bx1, yWall, -hd), p(bx1, yWall, hd), p(bx1, yWall + roofH * 0.75, hd), p(bx1, yWall + roofH * 0.75, -hd), [0.64, 0.72, 0.78], 1.0, by, d(1, 0, 0));
        // North/south triangular gable cheeks
        mb.addTri(p(bx0, yWall, -hd), p(bx1, yWall, -hd), p(bx1, yWall + roofH * 0.75, -hd), tint(wallCol, 0.9), 1.0, by, d(0,0,-1));
        mb.addTri(p(bx0, yWall, hd), p(bx1, yWall, hd), p(bx1, yWall + roofH * 0.75, hd), tint(wallCol, 0.9), 1.0, by, d(0,0,1));
      }
      // Tall brick smokestack
      const stackH = yWall + roofH * 2.4;
      addFrustum(mb, xf, hw * 0.72, -hd * 0.62, yWall * 0.4, stackH, Math.min(hw, hd) * 0.16, Math.min(hw, hd) * 0.11, 8, [0.42, 0.25, 0.21], [0.16, 0.16, 0.18], 0, 1.0, false);
    } else if(roofStyle === 'dome'){
      addFrustum(mb, xf, 0, 0, yWall, yWall + roofH * 0.35, Math.min(hw, hd) * 0.72, Math.min(hw, hd) * 0.68, 10, tint(wallCol, 0.96), null, 0, 1.0, false);
      addFrustum(mb, xf, 0, 0, yWall + roofH * 0.32, yWall + roofH * 0.85, Math.min(hw, hd) * 0.70, Math.min(hw, hd) * 0.40, 10, tint(roofCol, 1.04), null, 0, 1.0, false);
      addFrustum(mb, xf, 0, 0, yWall + roofH * 0.82, yWall + roofH * 1.15, Math.min(hw, hd) * 0.40, 0, 10, tint(roofCol, 1.14), null, 0, 1.0, false);
    } else if(roofStyle === 'conical'){
      addFrustum(mb, xf, 0, 0, yWall, yWall + roofH, Math.max(hw, hd) * 1.08, 0, 8, roofCol, null, 0, 1.0, true);
    } else {
      // default 'gable'
      addGableRoof(mb, xf, -hw, hw, -hd, hd, yWall, yWall + roofH, over, roofCol, wallCol);
      if(rng() < 0.42){
        const chx = (rng() < 0.5 ? -1 : 1) * hw * 0.42;
        const chz = -hd * 0.38;
        const cw = Math.min(hw, hd) * 0.16;
        addBox(mb, xf, chx - cw, yWall + roofH * 0.25, chz - cw, chx + cw, yWall + roofH * 1.12, chz + cw, [0.34, 0.31, 0.30], [0.18, 0.17, 0.17], 1.0, true);
      }
    }
  }

  function buildCityMeshBuffers(ctx){
    const opaque = new MeshBuilder();
    const translucent = new MeshBuilder();

    const objects = Array.isArray(ctx.objects) ? ctx.objects : [];
    const lines = Array.isArray(ctx.lines) ? ctx.lines : [];
    const mapW = ctx.mapW || 1600;
    const mapH = ctx.mapH || 1000;
    const halfX = ctx.halfX || 0.8;
    const halfZ = ctx.halfZ || 0.5;
    const wPerPx = (halfX * 2) / mapW;
    const hScale = ctx.heightScale || 0.22;
    const seaRaw = (ctx.seaLevel || 0) * hScale;
    const isCity = !!ctx.isCitySubtheme;

    const toWX = x => -halfX + Math.max(0, Math.min(1, x / mapW)) * (halfX * 2);
    const toWZ = y => -halfZ + Math.max(0, Math.min(1, y / mapH)) * (halfZ * 2);
    const sampleRawY = ctx.sampleRawY || (() => 0);

    // Default muted hand-inked colors matching CITY_TOPDOWN_PALETTE
    const defWall = isCity ? [0.50, 0.47, 0.43] : [0.68, 0.62, 0.53];
    const defRoof = isCity ? [0.39, 0.34, 0.31] : [0.54, 0.31, 0.24];
    const defPine = isCity ? [0.23, 0.29, 0.31] : [0.20, 0.37, 0.24];
    const defLeaf = isCity ? [0.31, 0.37, 0.30] : [0.28, 0.46, 0.25];
    const defBark = [0.30, 0.24, 0.18];
    const defRock = isCity ? [0.32, 0.34, 0.38] : [0.48, 0.46, 0.43];
    const defWood = [0.47, 0.40, 0.32];
    const defStone = [0.52, 0.50, 0.46];

    const skirt = -0.008;

    // 1. Extrude S.lines city walls and aqueducts
    for(let li = 0; li < lines.length; li++){
      const ln = lines[li];
      if(!ln || (ln.cityKind !== 'wall' && ln.cityKind !== 'aqueduct') || !Array.isArray(ln.points) || ln.points.length < 2) continue;
      const isAq = ln.cityKind === 'aqueduct';
      const wHalf = Math.max(0.0022, ((ln.width || 8) * 0.5) * wPerPx * (isAq ? 0.65 : 0.85));
      const wallCol = parseColor(ln.color, isAq ? [0.60, 0.56, 0.50] : [0.46, 0.43, 0.39]);
      const wallTop = tint(wallCol, 1.12);
      const wallH = isAq ? 0.022 : 0.016;
      const deepSkirt = -0.014;

      for(let k = 0; k < ln.points.length - 1; k++){
        const p0 = ln.points[k], p1 = ln.points[k + 1];
        const x0 = p0[0], y0 = p0[1], x1 = p1[0], y1 = p1[1];
        const segPx = Math.hypot(x1 - x0, y1 - y0);
        if(segPx < 1) continue;
        // Subdivide long wall segments so they hug hilly terrain faithfully
        const subs = Math.max(1, Math.min(20, Math.ceil(segPx / 48)));
        const dx = x1 - x0, dy = y1 - y0;
        const lenW = Math.hypot(dx * wPerPx, dy * ((halfZ * 2) / mapH)) || 1;
        const nx = (-dy * ((halfZ * 2) / mapH)) / lenW;
        const nz = (dx * wPerPx) / lenW;

        for(let s = 0; s < subs; s++){
          const t0 = s / subs, t1 = (s + 1) / subs;
          const ax = toWX(x0 + dx * t0), az = toWZ(y0 + dy * t0);
          const bx = toWX(x0 + dx * t1), bz = toWZ(y0 + dy * t1);
          const ya = sampleRawY((x0 + dx * t0) / mapW, (y0 + dy * t0) / mapH);
          const yb = sampleRawY((x0 + dx * t1) / mapW, (y0 + dy * t1) / mapH);
          const segLenW = Math.hypot(bx - ax, bz - az);

          if(isAq){
            // Aqueduct upper trough
            const deckY0 = wallH - 0.005;
            const deckY1 = wallH;
            opaque.addQuadVarY([ax - nx*wHalf, deckY1, az - nz*wHalf], ya, [bx - nx*wHalf, deckY1, bz - nz*wHalf], yb, [bx + nx*wHalf, deckY1, bz + nz*wHalf], yb, [ax + nx*wHalf, deckY1, az + nz*wHalf], ya, [0.28, 0.42, 0.56], 1.0, [0, 1, 0]);
            opaque.addQuadVarY([ax - nx*wHalf, deckY0, az - nz*wHalf], ya, [bx - nx*wHalf, deckY0, bz - nz*wHalf], yb, [bx - nx*wHalf, deckY1, bz - nz*wHalf], yb, [ax - nx*wHalf, deckY1, az - nz*wHalf], ya, wallCol, 1.0, [-nx, 0, -nz]);
            opaque.addQuadVarY([ax + nx*wHalf, deckY0, az + nz*wHalf], ya, [bx + nx*wHalf, deckY0, bz + nz*wHalf], yb, [bx + nx*wHalf, deckY1, bz + nz*wHalf], yb, [ax + nx*wHalf, deckY1, az + nz*wHalf], ya, tint(wallCol, 0.88), 1.0, [nx, 0, nz]);
            // Arcade piers
            const px = (ax + bx) * 0.5, pz = (az + bz) * 0.5;
            const py = (ya + yb) * 0.5;
            const yawDeg = Math.atan2(bz - az, bx - ax) * 180 / Math.PI;
            const pxf = makeXform(px, pz, py, yawDeg, false);
            const pw = Math.min(wHalf * 1.1, segLenW * 0.19);
            addBox(opaque, pxf, -pw, deepSkirt, -wHalf * 0.92, pw, deckY0 + 0.001, wHalf * 0.92, tint(wallCol, 0.92), wallTop, 1.0, true);
          } else {
            // Solid curtain wall
            opaque.addQuadVarY([ax - nx*wHalf, deepSkirt, az - nz*wHalf], ya, [bx - nx*wHalf, deepSkirt, bz - nz*wHalf], yb, [bx - nx*wHalf, wallH, bz - nz*wHalf], yb, [ax - nx*wHalf, wallH, az - nz*wHalf], ya, wallCol, 1.0, [-nx, 0, -nz]);
            opaque.addQuadVarY([ax + nx*wHalf, deepSkirt, az + nz*wHalf], ya, [bx + nx*wHalf, deepSkirt, bz + nz*wHalf], yb, [bx + nx*wHalf, wallH, bz + nz*wHalf], yb, [ax + nx*wHalf, wallH, az + nz*wHalf], ya, tint(wallCol, 0.88), 1.0, [nx, 0, nz]);
            opaque.addQuadVarY([ax - nx*wHalf, wallH, az - nz*wHalf], ya, [bx - nx*wHalf, wallH, bz - nz*wHalf], yb, [bx + nx*wHalf, wallH, bz + nz*wHalf], yb, [ax + nx*wHalf, wallH, az + nz*wHalf], ya, wallTop, 1.0, [0, 1, 0]);
            // Crenelated merlons along outer rim
            const mCount = Math.max(1, Math.floor(segLenW / 0.011));
            const yawDeg = Math.atan2(bz - az, bx - ax) * 180 / Math.PI;
            for(let mi = 0; mi < mCount; mi++){
              const mt = (mi + 0.5) / mCount;
              const mx = ax + (bx - ax) * mt, mz = az + (bz - az) * mt;
              const my = ya + (yb - ya) * mt;
              const mxf = makeXform(mx, mz, my, yawDeg, false);
              addBox(opaque, mxf, -0.0022, wallH, -wHalf, 0.0022, wallH + 0.004, -wHalf * 0.45, tint(wallCol, 1.02), wallTop, 1.0, true);
              addBox(opaque, mxf, -0.0022, wallH, wHalf * 0.45, 0.0022, wallH + 0.004, wHalf, tint(wallCol, 0.94), wallTop, 1.0, true);
            }
          }
        }
      }
    }

    // 2. Build procedural 3D meshes for all S.objects
    for(let i = 0; i < objects.length; i++){
      const o = objects[i];
      if(!o) continue;
      const type = stripPng(o.type);
      if(type === 'td_field_plowed' || type === 'compass' || type === 'whirlpool' || type === 'seamonster' || type === 'waterfall') continue;

      const u = Math.max(0, Math.min(1, o.x / mapW));
      const v = Math.max(0, Math.min(1, o.y / mapH));
      const wx = toWX(o.x);
      const wz = toWZ(o.y);
      const groundY = sampleRawY(u, v);
      const meta = o.meta || {};
      const seed = (meta.seed != null ? meta.seed : hash32((i + 1) * 2654435761 ^ ((o.x * 13) | 0) ^ ((o.y * 29) | 0)));
      const rng = makeRng(seed);
      const sz = (o.size || 32) * wPerPx;
      const hw = ((meta.w ? meta.w * 0.5 : (o.size || 32) * 0.34)) * wPerPx;
      const hd = ((meta.d ? meta.d * 0.5 : (o.size || 32) * 0.24)) * wPerPx;
      // Height calibration: keep buildings clearly legible in oblique views while staying grounded
      const rawH = meta.height ? (meta.height * wPerPx * 1.45) : (sz * 0.36);
      const wallCol = parseColor(meta.wallColor, defWall);
      const roofCol = parseColor(meta.roofColor, defRoof);
      const roofStyle = meta.roof || 'gable';
      const floors = meta.floors || 1;
      const era = meta.era || 'frontier';

      // Floating maritime objects ride right on water surface
      const isFloating = (type === 'td_barge' || type === 'td_boat' || type === 'td_log_raft' || type === 'ship' || type === 'boat');
      const baseY = isFloating ? Math.max(groundY, seaRaw) : groundY;
      const xf = makeXform(wx, wz, baseY, o.rot || 0, !!o.flip);

      // ── City / Top-Down Buildings ──
      if(type === 'td_skyscraper'){
        const tw = Math.max(0.011, hw * 1.05);
        const td = Math.max(0.011, hd * 1.05);
        const totH = Math.max(0.048, rawH * 1.25);
        const glassCol = mixCol(wallCol, [0.34, 0.44, 0.54], 0.58);
        const winCol = [0.68, 0.78, 0.88];
        if(roofStyle === 'setback' || rng() < 0.6){
          const h1 = totH * 0.46;
          const h2 = totH * 0.78;
          addBox(opaque, xf, -tw, skirt, -td, tw, h1, td, glassCol, tint(roofCol, 0.92), 1.0, true);
          addWindowBands(opaque, xf, tw, td, 0.004, h1 - 0.002, Math.max(4, Math.round(floors * 0.45)), winCol);
          addBox(opaque, xf, -tw*0.76, h1, -td*0.76, tw*0.76, h2, td*0.76, tint(glassCol, 1.06), tint(roofCol, 1.02), 1.0, true);
          addWindowBands(opaque, xf, tw*0.76, td*0.76, h1 + 0.002, h2 - 0.002, Math.max(3, Math.round(floors * 0.35)), winCol);
          addBox(opaque, xf, -tw*0.48, h2, -td*0.48, tw*0.48, totH, td*0.48, tint(glassCol, 1.12), tint(roofCol, 1.10), 1.0, true);
          addBox(opaque, xf, -tw*0.24, totH, -td*0.24, tw*0.24, totH + 0.007, td*0.24, tint(wallCol, 0.72), tint(roofCol, 0.82), 1.0, true);
          if(rng() < 0.6){
            addFrustum(opaque, xf, 0, 0, totH + 0.006, totH + 0.024, 0.0012, 0.0003, 5, [0.68, 0.70, 0.74], null, 0, 1.0, false);
          }
        } else {
          addBox(opaque, xf, -tw, skirt, -td, tw, totH, td, glassCol, tint(roofCol, 0.84), 1.0, true);
          addWindowBands(opaque, xf, tw, td, 0.004, totH - 0.003, Math.max(6, floors), winCol);
          addRoofByStyle(opaque, xf, tw, td, totH, 0.008, 'flat', roofCol, glassCol, rng, floors);
        }
      }
      else if(type === 'td_house_gable' || type === 'td_suburb_house' || type === 'td_house_thatch'){
        const wH = Math.max(0.008, rawH * 0.66);
        const rH = Math.max(0.007, rawH * 0.56);
        if(type === 'td_house_thatch'){
          const thatch = parseColor(meta.roofColor, [0.58, 0.49, 0.34]);
          addBox(opaque, xf, -hw, skirt, -hd, hw, wH * 0.88, hd, tint(wallCol, 1.05), null, 1.0, true);
          addHipRoof(opaque, xf, -hw, hw, -hd, hd, wH * 0.84, wH * 0.84 + rH * 1.15, Math.min(hw, hd) * 0.22, thatch);
        } else if(type === 'td_suburb_house'){
          addBox(opaque, xf, -hw, skirt, -hd * 0.8, hw * 0.65, wH, hd, wallCol, null, 1.0, true);
          addGableRoof(opaque, xf, -hw, hw * 0.65, -hd * 0.8, hd, wH, wH + rH, hw * 0.12, roofCol, wallCol);
          // Attached garage wing
          addBox(opaque, xf, hw * 0.6, skirt, -hd * 0.45, hw * 1.05, wH * 0.72, hd * 0.85, tint(wallCol, 0.94), null, 1.0, true);
          addHipRoof(opaque, xf, hw * 0.6, hw * 1.05, -hd * 0.45, hd * 0.85, wH * 0.70, wH * 0.70 + rH * 0.55, hw * 0.08, tint(roofCol, 0.92));
        } else {
          addBox(opaque, xf, -hw, skirt, -hd, hw, wH, hd, wallCol, null, 1.0, true);
          addWindowBands(opaque, xf, hw, hd, 0.002, wH - 0.002, floors, [0.22, 0.25, 0.29], true);
          addRoofByStyle(opaque, xf, hw, hd, wH, rH, roofStyle, roofCol, wallCol, rng, floors);
        }
      }
      else if(type === 'td_house_lshape'){
        const wH = Math.max(0.010, rawH * 0.68);
        const rH = Math.max(0.008, rawH * 0.52);
        addBox(opaque, xf, -hw, skirt, -hd, hw, wH, hd * 0.18, wallCol, null, 1.0, true);
        addBox(opaque, xf, -hw, skirt, hd * 0.12, -hw * 0.08, wH, hd, tint(wallCol, 0.94), null, 1.0, true);
        addHipRoof(opaque, xf, -hw, hw, -hd, hd * 0.18, wH, wH + rH, Math.min(hw, hd) * 0.14, roofCol);
        addHipRoof(opaque, xf, -hw, -hw * 0.08, hd * 0.04, hd, wH, wH + rH * 0.9, Math.min(hw, hd) * 0.12, tint(roofCol, 0.94));
      }
      else if(type === 'td_villa_atrium'){
        const wH = Math.max(0.010, rawH * 0.70);
        const rH = Math.max(0.006, rawH * 0.42);
        const t = Math.min(hw, hd) * 0.36;
        const vWall = parseColor(meta.wallColor, [0.76, 0.70, 0.60]);
        const vRoof = parseColor(meta.roofColor, [0.64, 0.34, 0.24]);
        // 4 courtyard wings
        addBox(opaque, xf, -hw, skirt, -hd, hw, wH, -hd + t, vWall, null, 1.0, true);
        addBox(opaque, xf, -hw, skirt, hd - t, hw, wH, hd, vWall, null, 1.0, true);
        addBox(opaque, xf, -hw, skirt, -hd + t, -hw + t, wH, hd - t, tint(vWall, 0.94), null, 1.0, true);
        addBox(opaque, xf, hw - t, skirt, -hd + t, hw, wH, hd - t, tint(vWall, 0.94), null, 1.0, true);
        // Sloped terracotta perimeter roofs
        addHipRoof(opaque, xf, -hw, hw, -hd, -hd + t, wH, wH + rH, t * 0.16, vRoof);
        addHipRoof(opaque, xf, -hw, hw, hd - t, hd, wH, wH + rH, t * 0.16, vRoof);
        addHipRoof(opaque, xf, -hw, -hw + t, -hd, hd, wH, wH + rH * 0.95, t * 0.16, tint(vRoof, 0.95));
        addHipRoof(opaque, xf, hw - t, hw, -hd, hd, wH, wH + rH * 0.95, t * 0.16, tint(vRoof, 0.95));
        // Central reflecting pool / courtyard floor
        addBox(opaque, xf, -hw + t, skirt, -hd + t, hw - t, 0.0018, hd - t, [0.68, 0.64, 0.56], [0.72, 0.68, 0.58], 1.0, true);
        addBox(opaque, xf, -hw * 0.26, 0.001, -hd * 0.26, hw * 0.26, 0.0026, hd * 0.26, [0.32, 0.50, 0.58], [0.38, 0.58, 0.66], 1.0, true);
      }
      else if(type === 'td_sawmill'){
        const wH = Math.max(0.011, rawH * 0.70);
        const rH = Math.max(0.009, rawH * 0.58);
        const woodW = parseColor(meta.wallColor, [0.46, 0.39, 0.31]);
        const woodR = parseColor(meta.roofColor, [0.31, 0.27, 0.24]);
        addBox(opaque, xf, -hw, skirt, -hd, hw * 0.75, wH, hd, woodW, null, 1.0, true);
        addGableRoof(opaque, xf, -hw, hw * 0.75, -hd, hd, wH, wH + rH, hd * 0.18, woodR, woodW);
        // Side shed / log chute awning
        addBox(opaque, xf, hw * 0.70, skirt, -hd * 0.6, hw * 1.05, wH * 0.55, hd * 0.6, tint(woodW, 0.84), tint(woodR, 0.92), 1.0, true);
        // Iron smokestack
        addFrustum(opaque, xf, -hw * 0.58, -hd * 0.55, wH * 0.5, wH + rH * 1.9, Math.min(hw, hd) * 0.14, Math.min(hw, hd) * 0.10, 7, [0.22, 0.22, 0.25], [0.12, 0.12, 0.14], 0, 1.0, false);
        // Side waterwheel
        addLogX(opaque, xf, -hw * 0.1, wH * 0.42, hd * 1.08, 0.004, wH * 0.46, 8, [0.30, 0.24, 0.18], [0.42, 0.35, 0.26]);
      }
      else if(type === 'td_warehouse'){
        const wH = Math.max(0.010, rawH * 0.68);
        const rH = Math.max(0.007, rawH * 0.46);
        addBox(opaque, xf, -hw, skirt, -hd, hw, wH, hd, wallCol, null, 1.0, true);
        addRoofByStyle(opaque, xf, hw, hd, wH, rH, roofStyle === 'flat' ? 'flat' : 'gable', roofCol, wallCol, rng, floors);
        // Loading bay door accents
        addBox(opaque, xf, -hw * 0.45, 0, hd - 0.0005, -hw * 0.10, wH * 0.62, hd + 0.001, [0.20, 0.18, 0.16], null, 1.0, true);
        addBox(opaque, xf, hw * 0.12, 0, hd - 0.0005, hw * 0.47, wH * 0.62, hd + 0.001, [0.20, 0.18, 0.16], null, 1.0, true);
      }
      else if(type === 'td_barn'){
        const wH = Math.max(0.012, rawH * 0.72);
        const rH = Math.max(0.010, rawH * 0.62);
        addBox(opaque, xf, -hw, skirt, -hd, hw * 0.72, wH, hd, wallCol, null, 1.0, true);
        addGableRoof(opaque, xf, -hw, hw * 0.72, -hd, hd, wH, wH + rH, hd * 0.15, roofCol, wallCol);
        // Adjacent grain silo
        const sr = Math.min(hw, hd) * 0.36;
        addFrustum(opaque, xf, hw * 0.85, -hd * 0.25, skirt, wH + rH * 0.9, sr, sr, 8, [0.60, 0.56, 0.48], null, 0, 1.0, false);
        addFrustum(opaque, xf, hw * 0.85, -hd * 0.25, wH + rH * 0.88, wH + rH * 1.25, sr * 1.04, 0, 8, tint(roofCol, 1.08), null, 0, 1.0, false);
      }
      else if(type === 'td_factory'){
        const wH = Math.max(0.014, rawH * 0.75);
        const rH = Math.max(0.009, rawH * 0.58);
        const brick = parseColor(meta.wallColor, [0.49, 0.31, 0.25]);
        addBox(opaque, xf, -hw, skirt, -hd, hw, wH, hd, brick, null, 1.0, true);
        addWindowBands(opaque, xf, hw, hd, 0.003, wH - 0.002, Math.max(2, floors), [0.32, 0.38, 0.44]);
        addRoofByStyle(opaque, xf, hw, hd, wH, rH, 'sawtooth', roofCol, brick, rng, floors);
      }
      else if(type === 'td_station'){
        const wH = Math.max(0.012, rawH * 0.70);
        const rH = Math.max(0.009, rawH * 0.55);
        addBox(opaque, xf, -hw, skirt, -hd * 0.82, hw, wH, hd * 0.82, wallCol, null, 1.0, true);
        addGableRoof(opaque, xf, -hw, hw, -hd * 0.82, hd * 0.82, wH, wH + rH, hd * 0.16, roofCol, wallCol);
        // Train platform canopy
        addBox(opaque, xf, -hw * 1.08, wH * 0.52, hd * 0.78, hw * 1.08, wH * 0.58, hd * 1.18, tint(roofCol, 0.82), tint(roofCol, 0.94), 1.0, true);
        // Clock tower
        const tS = Math.min(hw, hd) * 0.28;
        addBox(opaque, xf, hw * 0.42 - tS, wH * 0.5, -tS, hw * 0.42 + tS, wH + rH * 1.8, tS, tint(wallCol, 1.06), null, 1.0, true);
        addFrustum(opaque, xf, hw * 0.42, 0, wH + rH * 1.8, wH + rH * 2.55, tS * 1.18, 0, 4, roofCol, null, Math.PI * 0.25, 1.0, true);
      }
      else if(type === 'td_watchtower' || type === 'watchtower'){
        const tR = Math.max(0.006, Math.min(hw, hd) * 0.72);
        const tH = Math.max(0.026, rawH * 1.15);
        const stone = era === 'frontier' ? parseColor(meta.wallColor, [0.46, 0.39, 0.30]) : defStone;
        addFrustum(opaque, xf, 0, 0, skirt, tH * 0.76, tR * 1.08, tR * 0.84, 8, stone, null, 0, 1.0, false);
        // Wider timber/stone parapet gallery
        addBox(opaque, xf, -tR * 1.05, tH * 0.74, -tR * 1.05, tR * 1.05, tH * 0.92, tR * 1.05, tint(stone, 0.90), tint(stone, 1.04), 1.0, true);
        // Conical roof
        addFrustum(opaque, xf, 0, 0, tH * 0.91, tH * 1.24, tR * 1.48, 0, 8, roofCol, null, 0.2, 1.0, true);
      }
      else if(type === 'td_fort_bastion'){
        const fH = Math.max(0.015, rawH * 0.95);
        const bCol = parseColor(meta.wallColor, defStone);
        const s = Math.max(hw, hd) * 0.95;
        addBox(opaque, xf, -s, skirt, -s, s, fH, s, bCol, tint(bCol, 1.08), 1.0, true);
        // 4 bastion corner diamond towers
        const rC = s * 0.42;
        addFrustum(opaque, xf, -s * 0.88, -s * 0.88, skirt, fH * 1.15, rC, rC * 0.90, 4, tint(bCol, 0.94), tint(bCol, 1.1), 0, 1.0, false);
        addFrustum(opaque, xf,  s * 0.88, -s * 0.88, skirt, fH * 1.15, rC, rC * 0.90, 4, tint(bCol, 0.94), tint(bCol, 1.1), 0, 1.0, false);
        addFrustum(opaque, xf, -s * 0.88,  s * 0.88, skirt, fH * 1.15, rC, rC * 0.90, 4, tint(bCol, 0.94), tint(bCol, 1.1), 0, 1.0, false);
        addFrustum(opaque, xf,  s * 0.88,  s * 0.88, skirt, fH * 1.15, rC, rC * 0.90, 4, tint(bCol, 0.94), tint(bCol, 1.1), 0, 1.0, false);
        // Inner keep / barracks
        addBox(opaque, xf, -s * 0.48, fH, -s * 0.36, s * 0.48, fH * 1.55, s * 0.36, tint(bCol, 1.06), null, 1.0, true);
        addHipRoof(opaque, xf, -s * 0.48, s * 0.48, -s * 0.36, s * 0.36, fH * 1.55, fH * 1.98, s * 0.08, roofCol);
      }
      else if(type === 'td_temple'){
        const podH = 0.005;
        const colH = Math.max(0.014, rawH * 0.72);
        const marble = parseColor(meta.wallColor, [0.80, 0.76, 0.68]);
        // Stepped podium
        addBox(opaque, xf, -hw * 1.08, skirt, -hd * 1.08, hw * 1.08, podH * 0.5, hd * 1.08, tint(marble, 0.90), tint(marble, 1.04), 1.0, true);
        addBox(opaque, xf, -hw * 1.02, podH * 0.45, -hd * 1.02, hw * 1.02, podH, hd * 1.02, tint(marble, 0.95), tint(marble, 1.06), 1.0, true);
        // Inner cella sanctuary
        addBox(opaque, xf, -hw * 0.64, podH, -hd * 0.58, hw * 0.64, podH + colH, hd * 0.58, tint(marble, 0.92), null, 1.0, true);
        // Perimeter colonnade columns
        const cr = Math.min(hw, hd) * 0.095;
        const nColX = 5;
        for(let c = 0; c < nColX; c++){
          const cxL = -hw * 0.88 + (c / (nColX - 1)) * hw * 1.76;
          addFrustum(opaque, xf, cxL, -hd * 0.84, podH, podH + colH, cr, cr * 0.88, 6, marble, null, 0, 1.0, false);
          addFrustum(opaque, xf, cxL,  hd * 0.84, podH, podH + colH, cr, cr * 0.88, 6, marble, null, 0, 1.0, false);
        }
        // Entablature slab + gable pediment or dome
        addBox(opaque, xf, -hw * 0.98, podH + colH, -hd * 0.98, hw * 0.98, podH + colH + 0.004, hd * 0.98, tint(marble, 1.04), tint(marble, 1.08), 1.0, true);
        addRoofByStyle(opaque, xf, hw * 0.96, hd * 0.96, podH + colH + 0.0035, Math.max(0.011, rawH * 0.52), roofStyle === 'dome' ? 'dome' : 'gable', roofCol, marble, rng, 2);
      }
      else if(type === 'td_windmill' || type === 'windmill'){
        const rB = Math.max(0.006, Math.min(hw, hd) * 0.62);
        const wH = Math.max(0.024, rawH * 1.05);
        addFrustum(opaque, xf, 0, 0, skirt, wH, rB, rB * 0.62, 8, defStone, null, 0, 1.0, false);
        addFrustum(opaque, xf, 0, 0, wH * 0.98, wH * 1.24, rB * 0.72, 0, 8, roofCol, null, 0, 1.0, true);
        // 4 Wooden sail blades facing local +Z
        const sLen = wH * 0.78;
        const sZ = rB * 0.78;
        const sY = wH * 0.92;
        const spin = rng() * Math.PI * 0.5;
        for(let b = 0; b < 4; b++){
          const ang = spin + b * Math.PI * 0.5;
          const dx = Math.cos(ang), dy = Math.sin(ang);
          const px = -dy, py = dx;
          const bw = sLen * 0.14;
          const by = xf.baseY;
          opaque.addQuad(
            xf.pt(dx * sLen * 0.15, sY + dy * sLen * 0.15, sZ),
            xf.pt(dx * sLen, sY + dy * sLen, sZ),
            xf.pt(dx * sLen + px * bw, sY + dy * sLen + py * bw, sZ),
            xf.pt(dx * sLen * 0.15 + px * bw * 0.65, sY + dy * sLen * 0.15 + py * bw * 0.65, sZ),
            [0.86, 0.81, 0.70], 1.0, by, xf.dir(0, 0, 1)
          );
        }
      }
      else if(type === 'td_market_stall'){
        const sH = 0.009;
        const awCols = [[0.58, 0.30, 0.25], [0.29, 0.41, 0.50], [0.60, 0.52, 0.36], [0.68, 0.64, 0.56]];
        const aw = awCols[Math.floor(rng() * awCols.length)];
        // Counter base
        addBox(opaque, xf, -hw * 0.85, skirt, -hd * 0.55, hw * 0.85, sH * 0.45, hd * 0.55, defWood, tint(defWood, 1.1), 1.0, true);
        // 4 posts
        const pr = 0.0009;
        [[-0.82,-0.55],[0.82,-0.55],[-0.82,0.55],[0.82,0.55]].forEach(([sx, szp]) => {
          addBox(opaque, xf, hw*sx-pr, sH*0.3, hd*szp-pr, hw*sx+pr, sH, hd*szp+pr, tint(defWood, 0.75), null, 1.0, true);
        });
        // Slanted canvas canopy
        opaque.addQuad(xf.pt(-hw, sH, -hd*0.75), xf.pt(hw, sH, -hd*0.75), xf.pt(hw, sH*0.86, hd*0.75), xf.pt(-hw, sH*0.86, hd*0.75), aw, 1.0, xf.baseY, xf.dir(0, 1, 0.2));
      }
      else if(type === 'td_fountain'){
        const r = Math.max(0.008, Math.min(hw, hd) * 0.95);
        addFrustum(opaque, xf, 0, 0, skirt, 0.005, r * 1.04, r, 8, defStone, [0.34, 0.54, 0.64], 0, 1.0, false);
        addFrustum(opaque, xf, 0, 0, 0.003, 0.011, r * 0.28, r * 0.16, 6, tint(defStone, 1.06), null, 0, 1.0, false);
        addFrustum(opaque, xf, 0, 0, 0.010, 0.013, r * 0.45, r * 0.34, 6, tint(defStone, 1.10), [0.46, 0.66, 0.76], 0, 1.0, false);
      }
      else if(type === 'td_well'){
        const r = Math.max(0.0045, Math.min(hw, hd) * 0.65);
        addFrustum(opaque, xf, 0, 0, skirt, 0.005, r, r, 7, defStone, [0.15, 0.22, 0.30], 0, 1.0, false);
        addBox(opaque, xf, -r*0.88, 0.004, -0.0008, -r*0.66, 0.013, 0.0008, defWood, null, 1.0, true);
        addBox(opaque, xf,  r*0.66, 0.004, -0.0008,  r*0.88, 0.013, 0.0008, defWood, null, 1.0, true);
        addGableRoof(opaque, xf, -r*1.05, r*1.05, -r*0.75, r*0.75, 0.012, 0.017, r*0.18, roofCol, defWood);
      }

      // ── Bridges, Docks, Maritime & Lumber Props ──
      else if(type === 'td_bridge_wood' || type === 'td_bridge_stone' || type === 'td_bridge_steel' || type === 'bridge'){
        const bl = Math.max(0.022, hw * 1.24);
        const bw = Math.max(0.0068, hd * 0.88);
        // Sample riverbanks along bridge span and seat flush near bank average (above water)
        const endA = xf.pt(-bl * 0.92, 0, 0);
        const endB = xf.pt( bl * 0.92, 0, 0);
        const uA = Math.max(0, Math.min(1, (endA[0] + halfX) / (halfX * 2)));
        const vA = Math.max(0, Math.min(1, (endA[2] + halfZ) / (halfZ * 2)));
        const uB = Math.max(0, Math.min(1, (endB[0] + halfX) / (halfX * 2)));
        const vB = Math.max(0, Math.min(1, (endB[2] + halfZ) / (halfZ * 2)));
        const hA = sampleRawY(uA, vA);
        const hB = sampleRawY(uB, vB);
        const hAvg = (hA + hB) * 0.5;
        const hBank = Math.max(seaRaw + 0.004, groundY, Math.min(Math.max(hA, hB), hAvg + 0.008));
        const bxf = makeXform(wx, wz, hBank, o.rot || 0, !!o.flip);
        const deckY = Math.max(0.0065, rawH * 0.80);
        const isStone = (type === 'td_bridge_stone' || type === 'bridge');
        const isSteel = (type === 'td_bridge_steel');
        const deckCol = isStone ? [0.58, 0.55, 0.50] : (isSteel ? [0.38, 0.41, 0.45] : [0.52, 0.44, 0.34]);
        const railCol = isStone ? [0.46, 0.44, 0.40] : (isSteel ? [0.27, 0.30, 0.34] : [0.39, 0.33, 0.25]);
        // Thick deck span
        addBox(opaque, bxf, -bl, deckY - 0.0036, -bw, bl, deckY, bw, deckCol, tint(deckCol, 1.08), 1.0, false);
        // Side parapets / railings
        const rh = isSteel ? deckY + 0.011 : deckY + 0.0046;
        addBox(opaque, bxf, -bl, deckY, -bw, bl, rh, -bw * 0.78, railCol, tint(railCol, 1.08), 1.0, true);
        addBox(opaque, bxf, -bl, deckY,  bw * 0.78, bl, rh, bw, railCol, tint(railCol, 1.08), 1.0, true);
        if(isSteel){
          for(let k = -2; k <= 2; k++){
            const kx = (k / 2.6) * bl;
            addBox(opaque, bxf, kx - 0.001, rh - 0.0015, -bw, kx + 0.001, rh + 0.0008, bw, railCol, null, 1.0, true);
          }
        }
        // Deep bridge piers descending cleanly into gorge/riverbed
        const pierDeep = -0.070;
        const pierCount = bl > 0.032 ? 4 : 3;
        for(let pIdx = 0; pIdx < pierCount; pIdx++){
          const px = -bl * 0.72 + (pIdx / (pierCount - 1)) * bl * 1.44;
          const pw = isStone ? 0.0038 : 0.0020;
          addBox(opaque, bxf, px - pw, pierDeep, -bw * 0.90, px + pw, deckY - 0.0025, bw * 0.90, tint(railCol, 0.86), null, 1.0, true);
        }
      }
      else if(type === 'td_pier_dock'){
        const dl = Math.max(0.016, hw * 1.15);
        const dw = Math.max(0.0055, hd * 1.0);
        const deckBaseY = Math.max(baseY, seaRaw);
        const pxf = makeXform(wx, wz, deckBaseY, o.rot || 0, !!o.flip);
        const dY = 0.0045;
        const pileBot = Math.min(-0.032, groundY - deckBaseY - 0.018);
        const plankCol = [0.49, 0.42, 0.33];
        addBox(opaque, pxf, -dl, dY - 0.0018, -dw, dl, dY, dw, plankCol, tint(plankCol, 1.10), 1.0, false);
        // Pilings down into water bed
        const nP = Math.max(3, Math.round(dl / 0.009));
        for(let pi = 0; pi < nP; pi++){
          const px = -dl * 0.88 + (pi / (nP - 1)) * dl * 1.76;
          addFrustum(opaque, pxf, px, -dw * 0.82, pileBot, dY + 0.0026, 0.0013, 0.0012, 5, [0.27, 0.22, 0.17], null, 0, 1.0, false);
          addFrustum(opaque, pxf, px,  dw * 0.82, pileBot, dY + 0.0026, 0.0013, 0.0012, 5, [0.27, 0.22, 0.17], null, 0, 1.0, false);
        }
      }
      else if(type === 'td_barge'){
        const bl = Math.max(0.012, hw * 1.1);
        const bw = Math.max(0.0048, hd * 1.05);
        const hull = [0.36, 0.28, 0.21];
        addBox(opaque, xf, -bl * 0.85, -0.001, -bw, bl * 0.85, 0.0042, bw, hull, [0.24, 0.19, 0.15], 1.0, false);
        // Tapered prow & stern
        addFrustum(opaque, xf,  bl * 0.90, 0, -0.001, 0.0042, bw * 0.92, bw * 0.65, 4, hull, tint(hull, 1.1), Math.PI * 0.25, 1.0, false);
        addFrustum(opaque, xf, -bl * 0.90, 0, -0.001, 0.0042, bw * 0.92, bw * 0.65, 4, hull, tint(hull, 1.1), Math.PI * 0.25, 1.0, false);
        // Timber cargo or tarp
        if(rng() < 0.6){
          addLogX(opaque, xf, 0, 0.006, -bw * 0.28, bl * 1.05, bw * 0.26, 5, [0.46, 0.36, 0.25]);
          addLogX(opaque, xf, 0, 0.006,  bw * 0.28, bl * 1.05, bw * 0.26, 5, [0.42, 0.32, 0.22]);
        } else {
          addBox(opaque, xf, -bl * 0.45, 0.004, -bw * 0.65, bl * 0.45, 0.0085, bw * 0.65, [0.64, 0.59, 0.49], [0.72, 0.67, 0.57], 1.0, true);
        }
      }
      else if(type === 'td_boat' || type === 'boat'){
        const bl = Math.max(0.008, hw * 1.05);
        const bw = Math.max(0.0032, hd * 1.0);
        addBox(opaque, xf, -bl * 0.72, -0.0005, -bw, bl * 0.72, 0.0032, bw, [0.44, 0.35, 0.26], [0.30, 0.24, 0.18], 1.0, false);
        opaque.addTri(xf.pt(bl * 0.72, 0.0032, -bw), xf.pt(bl * 0.72, 0.0032, bw), xf.pt(bl * 1.12, 0.0036, 0), [0.48, 0.39, 0.29], 1.0, xf.baseY, xf.dir(0,1,0));
        opaque.addTri(xf.pt(-bl * 0.72, 0.0032, -bw), xf.pt(-bl * 0.72, 0.0032, bw), xf.pt(-bl * 1.06, 0.0035, 0), [0.44, 0.35, 0.26], 1.0, xf.baseY, xf.dir(0,1,0));
      }
      else if(type === 'td_log_raft'){
        const bl = Math.max(0.014, hw * 1.1);
        const bw = Math.max(0.006, hd * 1.0);
        for(let li = 0; li < 4; li++){
          const lz = -bw * 0.75 + (li / 3) * bw * 1.5;
          addLogX(opaque, xf, 0, 0.0018, lz, bl * 1.9, bw * 0.25, 5, tint([0.44, 0.34, 0.24], 0.90 + li * 0.05));
        }
      }
      else if(type === 'td_log_pile'){
        const bl = Math.max(0.010, hw * 1.8);
        const rL = Math.max(0.0018, hd * 0.24);
        for(let k = -2; k <= 2; k++) addLogX(opaque, xf, 0, rL, k * rL * 1.85, bl, rL, 5, tint([0.42, 0.32, 0.22], 0.90 + rng() * 0.16));
        for(let k = -1; k <= 1; k++) addLogX(opaque, xf, 0, rL * 2.7, k * rL * 1.85, bl * 0.96, rL, 5, tint([0.46, 0.36, 0.25], 0.92 + rng() * 0.14));
        addLogX(opaque, xf, 0, rL * 4.4, 0, bl * 0.92, rL, 5, [0.48, 0.38, 0.27]);
      }
      else if(type === 'td_lumber_stack'){
        addBox(opaque, xf, -hw, skirt, -hd * 0.85, hw, 0.006, -hd * 0.10, [0.68, 0.59, 0.44], [0.76, 0.67, 0.51], 1.0, true);
        addBox(opaque, xf, -hw * 0.88, skirt, hd * 0.10, hw * 0.88, 0.005, hd * 0.85, [0.64, 0.55, 0.40], [0.72, 0.63, 0.48], 1.0, true);
        addBox(opaque, xf, -hw * 0.55, 0.006, -hd * 0.72, hw * 0.45, 0.010, -hd * 0.22, [0.73, 0.64, 0.49], [0.80, 0.71, 0.55], 1.0, true);
      }
      else if(type === 'td_cart'){
        const cw = Math.max(0.005, hw * 0.95);
        const cd = Math.max(0.0032, hd * 0.85);
        addBox(opaque, xf, -cw, 0.0022, -cd, cw, 0.0062, cd, defWood, [0.56, 0.48, 0.38], 1.0, false);
        addFrustum(opaque, xf, -cw * 0.2, -cd * 1.15, 0.0002, 0.0032, 0.0028, 0.0028, 6, [0.28, 0.22, 0.16], null, 0, 1.0, false);
        addFrustum(opaque, xf, -cw * 0.2,  cd * 1.15, 0.0002, 0.0032, 0.0028, 0.0028, 6, [0.28, 0.22, 0.16], null, 0, 1.0, false);
      }
      else if(type === 'td_crane'){
        const ch = Math.max(0.022, sz * 0.85);
        addBox(opaque, xf, -0.005, skirt, -0.005, 0.005, 0.004, 0.005, defStone, tint(defStone, 1.1), 1.0, true);
        addBox(opaque, xf, -0.0018, 0.003, -0.0018, 0.0018, ch * 0.85, 0.0018, [0.46, 0.36, 0.24], null, 1.0, true);
        // Angled jib arm
        opaque.addQuad(xf.pt(0, ch * 0.55, -0.001), xf.pt(ch * 0.72, ch, -0.001), xf.pt(ch * 0.72, ch + 0.002, 0.001), xf.pt(0, ch * 0.55 + 0.002, 0.001), [0.50, 0.39, 0.26], 1.0, xf.baseY, xf.dir(0,1,0));
        // Hanging crate
        addBox(opaque, xf, ch * 0.64, ch * 0.36, -0.0025, ch * 0.76, ch * 0.48, 0.0025, [0.62, 0.52, 0.36], null, 1.0, false);
      }

      // ── Vegetation & Nature ──
      else if(type === 'td_pine_cluster' || type === 'pine' || type === 'forest' || type === 'evergreen'){
        const isCluster = (type === 'td_pine_cluster' || type === 'forest');
        const count = isCluster ? (2 + Math.floor(rng() * 2)) : 1;
        for(let t = 0; t < count; t++){
          const offR = isCluster ? Math.sqrt(rng()) * sz * 0.32 : 0;
          const offA = rng() * Math.PI * 2;
          const ox = Math.cos(offA) * offR;
          const oz = Math.sin(offA) * offR;
          const th = Math.max(0.017, sz * (isCluster ? (0.50 + rng() * 0.30) : (0.68 + rng() * 0.25)));
          const tr = th * (0.31 + rng() * 0.08);
          const col = tint(defPine, 0.86 + rng() * 0.34);
          addPineTree(opaque, xf, ox, oz, th, tr, defBark, col);
        }
      }
      else if(type === 'td_tree_cluster' || type === 'tree' || type === 'jungle' || type === 'mangrove'){
        const isCluster = (type === 'td_tree_cluster' || type === 'jungle');
        const count = isCluster ? (2 + Math.floor(rng() * 2)) : 1;
        for(let t = 0; t < count; t++){
          const offR = isCluster ? Math.sqrt(rng()) * sz * 0.30 : 0;
          const offA = rng() * Math.PI * 2;
          const ox = Math.cos(offA) * offR;
          const oz = Math.sin(offA) * offR;
          const th = Math.max(0.016, sz * (isCluster ? (0.45 + rng() * 0.24) : 0.62));
          const cr = th * 0.44;
          addFrustum(opaque, xf, ox, oz, -0.004, th * 0.48, cr * 0.19, cr * 0.13, 4, defBark, null, 0, 1.0, false);
          const col = tint(defLeaf, 0.86 + rng() * 0.32);
          addBlob(opaque, xf, ox, th * 0.68, oz, cr, cr * 0.80, cr, 5, col, 1.0, rng);
        }
      }
      else if(type === 'td_orchard' || type === 'orchard'){
        const cols = 3, rows = 2;
        const spX = Math.max(0.010, sz * 0.28);
        const spZ = Math.max(0.010, sz * 0.30);
        for(let r = 0; r < rows; r++){
          for(let c = 0; c < cols; c++){
            const ox = (c - 1) * spX;
            const oz = (r - 0.5) * spZ;
            const tr = spX * 0.30;
            addFrustum(opaque, xf, ox, oz, -0.003, tr * 1.1, tr * 0.16, tr * 0.12, 4, defBark, null, 0, 1.0, false);
            addBlob(opaque, xf, ox, tr * 1.55, oz, tr, tr * 0.85, tr, 4, tint([0.36, 0.41, 0.30], 0.90 + rng() * 0.20), 1.0, rng);
          }
        }
      }
      else if(type === 'td_cliff_outcrop' || type === 'td_boulder' || type === 'cliffs' || type === 'mesa' || type === 'canyon' || type === 'stones'){
        const nRocks = (type === 'td_boulder' ? 2 : 3) + Math.floor(rng() * 2);
        for(let k = 0; k < nRocks; k++){
          const ox = (rng() - 0.5) * sz * 0.42;
          const oz = (rng() - 0.5) * sz * 0.36;
          const rh = Math.max(0.008, sz * (0.24 + rng() * 0.32));
          const rr = Math.max(0.006, sz * (0.20 + rng() * 0.16));
          addFrustum(opaque, xf, ox, oz, -0.008, rh, rr, rr * (0.45 + rng() * 0.30), 6, tint(defRock, 0.84 + rng() * 0.30), tint(defRock, 1.12), rng() * Math.PI, 1.0, false);
        }
      }
      else if(type === 'mountain' || type === 'snowpeak' || type === 'volcano' || type === 'hills'){
        const pH = Math.max(0.022, sz * (type === 'hills' ? 0.36 : 0.78));
        const pR = Math.max(0.018, sz * 0.56);
        const col = type === 'hills' ? (isCity ? [0.36, 0.38, 0.32] : [0.38, 0.46, 0.30]) : (type === 'volcano' ? [0.28, 0.24, 0.23] : [0.46, 0.44, 0.41]);
        if(type === 'volcano'){
          addFrustum(opaque, xf, 0, 0, -0.012, pH * 0.88, pR, pR * 0.28, 8, col, [0.92, 0.32, 0.08], rng() * 0.5, 1.0, false);
        } else if(type === 'snowpeak'){
          addFrustum(opaque, xf, 0, 0, -0.012, pH * 0.62, pR, pR * 0.42, 7, col, null, rng() * 0.5, 1.0, false);
          addFrustum(opaque, xf, 0, 0, pH * 0.58, pH * 1.08, pR * 0.46, 0, 7, [0.90, 0.92, 0.95], null, rng() * 0.5, 1.0, false);
        } else if(type === 'hills'){
          addBlob(opaque, xf, 0, pH * 0.12, 0, pR * 0.92, pH * 0.72, pR * 0.78, 7, col, 1.0, rng);
        } else {
          addFrustum(opaque, xf, 0, 0, -0.012, pH, pR, pR * 0.08, 7, col, tint(col, 1.18), rng() * 0.5, 1.0, false);
        }
      }
      else if(type.startsWith('rl_')){
        const rxf = makeXform(wx, wz, baseY, o.rot || 0, !!(o.flip || meta.mirror));
        const activePreset = (typeof S !== 'undefined' && S && S.atlasPreset) || '';
        const activeStyle = (typeof S !== 'undefined' && S && S.style) || 'fantasy';
        const bTone = meta.biomeTone || (activeStyle === 'desert' ? 'arid' : (activeStyle === 'arctic' ? 'arctic' : (activeStyle === 'dark' ? 'volcanic' : 'temperate')));
        let rRock = activePreset === 'engraved' ? [0.64, 0.58, 0.49]
          : (activePreset === 'atlas_biomes' ? [0.50, 0.52, 0.50]
          : (activePreset === 'continental' ? [0.52, 0.50, 0.47]
          : [0.58, 0.47, 0.31]));
        let rHill = activePreset === 'engraved' ? [0.68, 0.62, 0.52]
          : (activePreset === 'continental' ? [0.46, 0.48, 0.34]
          : [0.50, 0.53, 0.30]);
        let rSnow = activePreset === 'engraved' ? [0.88, 0.85, 0.78] : [0.91, 0.94, 0.96];
        if(bTone === 'arid'){
          rRock = mixCol(rRock, [0.66, 0.44, 0.27], 0.68);
          rHill = mixCol(rHill, [0.68, 0.52, 0.30], 0.68);
        } else if(bTone === 'arctic'){
          rRock = mixCol(rRock, [0.52, 0.59, 0.66], 0.66);
          rHill = mixCol(rHill, [0.68, 0.75, 0.81], 0.62);
          rSnow = [0.93, 0.96, 0.99];
        } else if(bTone === 'volcanic'){
          rRock = mixCol(rRock, [0.30, 0.26, 0.26], 0.72);
          rHill = mixCol(rHill, [0.34, 0.30, 0.27], 0.68);
        }
        const addPeak = (ox, oz, h, r, segs, snowFrac, phase, rxScale, rzScale) => {
          const baseCol = tint(rRock, 0.92 + rng() * 0.16);
          if(rxScale || rzScale){
            const sx = rxScale || 1, sz2 = rzScale || 1;
            const bot = [], mid = [];
            const apex = rxf.pt(ox, h, oz);
            const yMid = h * (snowFrac ? (1 - snowFrac) : 0.45);
            for(let si = 0; si < segs; si++){
              const a = phase + (si / segs) * Math.PI * 2;
              const ca = Math.cos(a), sa = Math.sin(a);
              const wob = 0.88 + rng() * 0.24;
              bot.push(rxf.pt(ox + ca * r * sx * wob, -0.012, oz + sa * r * sz2 * wob));
              mid.push(rxf.pt(ox + ca * r * sx * (snowFrac ? 0.48 : 0.52) * wob, yMid, oz + sa * r * sz2 * (snowFrac ? 0.48 : 0.52) * wob));
            }
            for(let si = 0; si < segs; si++){
              const sj = (si + 1) % segs;
              const am = phase + ((si + 0.5) / segs) * Math.PI * 2;
              const hDir = rxf.dir(Math.cos(am), 0.42, Math.sin(am));
              const hLen = Math.hypot(hDir[0], hDir[2]) || 1;
              // NW -> SE directional lighting computed in transformed world space (mirror/rotation safe)
              const nwDot = Math.max(-1, Math.min(1, ((hDir[0] / hLen) * -0.7071 + (hDir[2] / hLen) * -0.7071)));
              const light = 0.82 + 0.26 * (nwDot * 0.5 + 0.5);
              opaque.addQuad(bot[si], bot[sj], mid[sj], mid[si], tint(baseCol, light), 1.0, rxf.baseY, hDir);
              const topCol = snowFrac ? tint(rSnow, 0.90 + 0.14 * (nwDot * 0.5 + 0.5)) : tint(baseCol, light * 1.06);
              opaque.addTri(mid[si], mid[sj], apex, topCol, 1.0, rxf.baseY, hDir);
            }
          } else if(snowFrac){
            addFrustum(opaque, rxf, ox, oz, -0.012, h * (1 - snowFrac * 0.9), r, r * 0.46, segs, baseCol, null, phase, 1.0, false);
            addFrustum(opaque, rxf, ox, oz, h * (1 - snowFrac), h, r * 0.49, 0, segs, rSnow, null, phase, 1.0, false);
          } else {
            addFrustum(opaque, rxf, ox, oz, -0.012, h, r, r * 0.05, segs, baseCol, tint(baseCol, 1.15), phase, 1.0, false);
          }
        };

        if(type === 'rl_mountain_spire'){
          addPeak(-sz * 0.04, 0, sz * 0.96, sz * 0.38, 6, 0, 0.2, 1.05, 0.90);
          addPeak(sz * 0.24, sz * 0.06, sz * 0.50, sz * 0.22, 5, 0, 0.8, 1.0, 0.9);
        } else if(type === 'rl_mountain_twin'){
          addPeak(-sz * 0.16, -sz * 0.03, sz * 0.86, sz * 0.38, 6, 0, 0.1, 1.0, 0.95);
          addPeak(sz * 0.19, sz * 0.05, sz * 0.66, sz * 0.31, 6, 0, 0.6, 1.0, 0.92);
        } else if(type === 'rl_mountain_ridge'){
          addPeak(-sz * 0.29, sz * 0.03, sz * 0.62, sz * 0.26, 6, 0, 0.2, 1.15, 0.78);
          addPeak(0, -sz * 0.02, sz * 0.84, sz * 0.34, 7, 0, 0.4, 1.25, 0.80);
          addPeak(sz * 0.30, sz * 0.02, sz * 0.56, sz * 0.24, 6, 0, 0.9, 1.15, 0.78);
        } else if(type === 'rl_mountain_broad'){
          addPeak(0, 0, sz * 0.78, sz * 0.54, 8, 0, 0.3, 1.18, 0.92);
        } else if(type === 'rl_mountain_crag'){
          addPeak(sz * 0.10, -sz * 0.02, sz * 0.88, sz * 0.36, 5, 0, 0.4, 1.15, 0.82);
          addPeak(-sz * 0.26, sz * 0.06, sz * 0.52, sz * 0.24, 5, 0, 1.0, 0.95, 0.88);
        } else if(type === 'rl_snowpeak_horn'){
          addPeak(-sz * 0.02, 0, sz * 1.06, sz * 0.42, 6, 0.58, 0.15, 1.0, 0.92);
          addPeak(sz * 0.26, sz * 0.06, sz * 0.48, sz * 0.22, 5, 0, 0.7, 1.0, 0.9);
        } else if(type === 'rl_snowpeak_twin'){
          addPeak(-sz * 0.17, -sz * 0.02, sz * 0.96, sz * 0.38, 6, 0.56, 0.2, 1.0, 0.92);
          addPeak(sz * 0.19, sz * 0.04, sz * 0.76, sz * 0.33, 6, 0.52, 0.7, 1.0, 0.92);
        } else if(type === 'rl_snowpeak_ridge'){
          addPeak(-sz * 0.28, sz * 0.02, sz * 0.68, sz * 0.27, 6, 0.50, 0.1, 1.15, 0.78);
          addPeak(0, -sz * 0.02, sz * 0.92, sz * 0.35, 7, 0.58, 0.4, 1.25, 0.80);
          addPeak(sz * 0.29, sz * 0.03, sz * 0.62, sz * 0.25, 6, 0.48, 0.8, 1.15, 0.78);
        } else if(type === 'rl_snowpeak_broad'){
          addPeak(0, 0, sz * 0.88, sz * 0.56, 8, 0.62, 0.25, 1.18, 0.92);
        } else if(type === 'rl_snowpeak_arrete'){
          addPeak(sz * 0.12, -sz * 0.03, sz * 0.98, sz * 0.38, 5, 0.60, 0.35, 1.28, 0.72);
          addPeak(-sz * 0.22, sz * 0.04, sz * 0.66, sz * 0.26, 5, 0.52, 0.85, 1.10, 0.76);
        } else if(type === 'rl_hill_dome'){
          addBlob(opaque, rxf, 0, sz * 0.04, 0, sz * 0.46, sz * 0.24, sz * 0.36, 7, rHill, 1.0, rng);
        } else if(type === 'rl_hill_twin'){
          addBlob(opaque, rxf, -sz * 0.14, sz * 0.03, sz * 0.06, sz * 0.34, sz * 0.20, sz * 0.28, 6, rHill, 1.0, rng);
          addBlob(opaque, rxf, sz * 0.16, sz * 0.04, -sz * 0.05, sz * 0.32, sz * 0.22, sz * 0.26, 6, tint(rHill, 0.94), 1.0, rng);
        } else if(type === 'rl_hill_ridge'){
          addBlob(opaque, rxf, 0, sz * 0.03, 0, sz * 0.58, sz * 0.21, sz * 0.22, 8, rHill, 1.0, rng);
          addBlob(opaque, rxf, -sz * 0.28, sz * 0.02, sz * 0.04, sz * 0.28, sz * 0.15, sz * 0.18, 6, tint(rHill, 0.95), 1.0, rng);
          addBlob(opaque, rxf, sz * 0.28, sz * 0.02, -sz * 0.04, sz * 0.26, sz * 0.14, sz * 0.17, 6, tint(rHill, 0.92), 1.0, rng);
        } else if(type === 'rl_hill_cluster'){
          addBlob(opaque, rxf, -sz * 0.18, sz * 0.03, -sz * 0.08, sz * 0.26, sz * 0.17, sz * 0.22, 6, rHill, 1.0, rng);
          addBlob(opaque, rxf, sz * 0.18, sz * 0.03, -sz * 0.06, sz * 0.25, sz * 0.18, sz * 0.22, 6, tint(rHill, 0.93), 1.0, rng);
          addBlob(opaque, rxf, -sz * 0.06, sz * 0.03, sz * 0.12, sz * 0.30, sz * 0.18, sz * 0.24, 6, tint(rHill, 1.03), 1.0, rng);
          addBlob(opaque, rxf, sz * 0.22, sz * 0.02, sz * 0.12, sz * 0.22, sz * 0.13, sz * 0.18, 5, tint(rHill, 0.90), 1.0, rng);
        } else if(type === 'rl_hill_wooded'){
          addBlob(opaque, rxf, -sz * 0.12, sz * 0.03, sz * 0.04, sz * 0.36, sz * 0.21, sz * 0.28, 7, rHill, 1.0, rng);
          addBlob(opaque, rxf, sz * 0.14, sz * 0.04, -sz * 0.06, sz * 0.32, sz * 0.22, sz * 0.26, 6, tint(rHill, 0.95), 1.0, rng);
          for(let ti = 0; ti < 6; ti++){
            const ta = (ti / 6) * Math.PI * 2 + rng() * 0.5;
            const tr = sz * (0.14 + rng() * 0.22);
            const tx = Math.cos(ta) * tr, tz = Math.sin(ta) * tr * 0.72;
            const ty = sz * 0.14 + (1 - tr / (sz * 0.42)) * sz * 0.08;
            addBlob(opaque, rxf, tx, ty, tz, sz * 0.055, sz * 0.048, sz * 0.055, 4, tint(defLeaf, 0.88 + rng() * 0.24), 1.0, rng);
          }
        } else if(type === 'rl_spur_rocky'){
          addPeak(-sz * 0.06, 0, sz * 0.48, sz * 0.36, 5, 0, 0.3, 1.25, 0.85);
        } else if(type === 'rl_spur_slope'){
          addPeak(-sz * 0.14, -sz * 0.04, sz * 0.42, sz * 0.44, 5, 0, 0.2, 1.45, 0.78);
        } else if(type === 'rl_spur_knoll'){
          addBlob(opaque, rxf, 0, sz * 0.02, 0, sz * 0.36, sz * 0.16, sz * 0.30, 6, rHill, 1.0, rng);
          addPeak(0, -sz * 0.02, sz * 0.36, sz * 0.22, 5, 0, 0.5, 1.0, 0.9);
        } else if(type === 'rl_spur_saddle'){
          addPeak(-sz * 0.26, 0, sz * 0.42, sz * 0.24, 5, 0, 0.2, 1.0, 0.85);
          addPeak(sz * 0.26, 0, sz * 0.44, sz * 0.24, 5, 0, 0.6, 1.0, 0.85);
          addBlob(opaque, rxf, 0, sz * 0.01, 0, sz * 0.28, sz * 0.12, sz * 0.20, 6, tint(rRock, 0.94), 1.0, rng);
        } else if(type === 'rl_spur_scree'){
          addFrustum(opaque, rxf, 0, 0.04 * sz, -0.008, sz * 0.16, sz * 0.46, sz * 0.22, 7, mixCol(rRock, rHill, 0.35), tint(rRock, 1.05), 0.1, 1.0, false);
          addPeak(-sz * 0.08, -sz * 0.14, sz * 0.30, sz * 0.16, 5, 0, 0.4, 1.0, 0.8);
          addPeak(sz * 0.10, -sz * 0.12, sz * 0.26, sz * 0.14, 5, 0, 0.9, 1.0, 0.8);
        } else if(type === 'rl_valley_pass'){
          // Twin flanking rocky cheeks with an open central floor for roads
          addPeak(-sz * 0.32, 0, sz * 0.60, sz * 0.25, 6, 0, 0.2, 0.95, 1.15);
          addPeak(sz * 0.32, 0, sz * 0.58, sz * 0.25, 6, 0, 0.7, 0.95, 1.15);
          addBox(opaque, rxf, -sz * 0.16, -0.006, -sz * 0.26, sz * 0.16, 0.003, sz * 0.26, mixCol(rHill, rRock, 0.55), tint(rHill, 1.05), 1.0, true);
        } else if(type === 'rl_canyon_gorge'){
          // Carved tiered gorge walls flanking a recessed chasm floor
          addBox(opaque, rxf, -sz * 0.48, -0.008, -sz * 0.32, sz * 0.48, sz * 0.16, -sz * 0.14, tint(rRock, 0.84), rHill, 1.0, true);
          addBox(opaque, rxf, -sz * 0.48, -0.008, -sz * 0.14, sz * 0.48, sz * 0.08, -sz * 0.07, tint(rRock, 0.70), tint(rRock, 0.86), 1.0, true);
          addBox(opaque, rxf, -sz * 0.48, -0.008, sz * 0.14, sz * 0.48, sz * 0.15, sz * 0.32, tint(rRock, 1.04), rHill, 1.0, true);
          addBox(opaque, rxf, -sz * 0.48, -0.008, sz * 0.07, sz * 0.48, sz * 0.08, sz * 0.14, tint(rRock, 0.96), tint(rRock, 1.05), 1.0, true);
          addBox(opaque, rxf, -sz * 0.48, -0.008, -sz * 0.07, sz * 0.48, 0.001, sz * 0.07, tint(rRock, 0.42), tint(rRock, 0.45), 1.0, true);
        } else if(type === 'rl_plateau_mesa'){
          // Flat-topped stepped tableland
          addFrustum(opaque, rxf, 0, 0, -0.010, sz * 0.14, sz * 0.50, sz * 0.42, 7, tint(rRock, 0.88), rRock, 0.2, 1.0, false);
          addFrustum(opaque, rxf, 0, 0, sz * 0.13, sz * 0.28, sz * 0.41, sz * 0.36, 7, rRock, rHill, 0.2, 1.0, false);
        } else if(type === 'rl_basin_hollow'){
          // Rimmed recessed bowl constructed from 10 angled rim segments
          const segs = 10;
          const rOut = sz * 0.44, rIn = sz * 0.28;
          for(let si = 0; si < segs; si++){
            const a0 = (si / segs) * Math.PI * 2;
            const a1 = ((si + 1) / segs) * Math.PI * 2;
            const o0 = rxf.pt(Math.cos(a0) * rOut, -0.004, Math.sin(a0) * rOut * 0.72);
            const o1 = rxf.pt(Math.cos(a1) * rOut, -0.004, Math.sin(a1) * rOut * 0.72);
            const rTop0 = rxf.pt(Math.cos(a0) * (rOut * 0.84), sz * 0.075, Math.sin(a0) * (rOut * 0.84) * 0.72);
            const rTop1 = rxf.pt(Math.cos(a1) * (rOut * 0.84), sz * 0.075, Math.sin(a1) * (rOut * 0.84) * 0.72);
            const in0 = rxf.pt(Math.cos(a0) * rIn, 0.001, Math.sin(a0) * rIn * 0.72);
            const in1 = rxf.pt(Math.cos(a1) * rIn, 0.001, Math.sin(a1) * rIn * 0.72);
            const am = (a0 + a1) * 0.5;
            const inLight = 0.74 + 0.34 * (Math.cos(am - 0.78) * 0.5 + 0.5);
            opaque.addQuad(o0, o1, rTop1, rTop0, tint(rRock, 0.94), 1.0, rxf.baseY, rxf.dir(Math.cos(am), 0.5, Math.sin(am)));
            opaque.addQuad(rTop0, rTop1, in1, in0, tint(rRock, inLight), 1.0, rxf.baseY, rxf.dir(-Math.cos(am), 0.5, -Math.sin(am)));
          }
          addFrustum(opaque, rxf, 0, 0, -0.004, 0.002, rIn * 0.98, rIn * 0.92, segs, mixCol(rRock, rHill, 0.4), tint(rRock, 0.78), 0, 1.0, false);
        } else if(type === 'rl_cliff_escarpment'){
          // Sweeping stepped bluff ledge drop-off
          addBox(opaque, rxf, -sz * 0.48, -0.010, -sz * 0.30, sz * 0.48, sz * 0.24, -sz * 0.04, tint(rRock, 0.94), rHill, 1.0, true);
          addBox(opaque, rxf, -sz * 0.46, -0.010, -sz * 0.04, sz * 0.46, sz * 0.13, sz * 0.10, tint(rRock, 0.84), tint(rRock, 0.96), 1.0, true);
          addBox(opaque, rxf, -sz * 0.44, -0.010, sz * 0.10, sz * 0.44, sz * 0.05, sz * 0.22, tint(rRock, 0.76), tint(rRock, 0.88), 1.0, true);
        }
      }

      // ── Classic World Settlements & Regional Mini-Clusters ──
      else if(type === 'city' || type === 'town' || type === 'village' || type === 'hamlet' || type === 'regional_village'){
        const nH = type === 'city' ? 7 : (type === 'town' ? 5 : (type === 'regional_village' ? 4 : 3));
        const spread = sz * 0.36;
        for(let k = 0; k < nH; k++){
          const ang = (k / nH) * Math.PI * 2 + rng() * 0.5;
          const dist = (k === 0 && type === 'city') ? 0 : (0.35 + rng() * 0.65) * spread;
          const ox = Math.cos(ang) * dist;
          const oz = Math.sin(ang) * dist;
          const hW = sz * (k === 0 && type === 'city' ? 0.14 : (0.09 + rng() * 0.05));
          const hD = hW * 0.72;
          const hH = hW * (k === 0 && type === 'city' ? 2.4 : (0.85 + rng() * 0.65));
          const hxf = makeXform(wx + ox, wz + oz, baseY, rng() * 180, false);
          addBox(opaque, hxf, -hW, skirt, -hD, hW, hH, hD, tint(defWall, 0.92 + rng() * 0.22), null, 1.0, true);
          addGableRoof(opaque, hxf, -hW, hW, -hD, hD, hH, hH + hW * 0.85, hW * 0.12, tint(defRoof, 0.85 + rng() * 0.30), defWall);
        }
        if(type === 'city' || type === 'town'){
          addFrustum(opaque, xf, 0, 0, skirt, sz * 0.52, sz * 0.09, sz * 0.08, 6, defStone, null, 0, 1.0, false);
          addFrustum(opaque, xf, 0, 0, sz * 0.52, sz * 0.72, sz * 0.10, 0, 6, defRoof, null, 0, 1.0, true);
        }
      }
      else if(type === 'castle' || type === 'fort'){
        const s = Math.max(0.014, sz * 0.34);
        const wH = s * 1.15;
        addBox(opaque, xf, -s, skirt, -s, s, wH, s, defStone, tint(defStone, 1.08), 1.0, true);
        const rT = s * 0.32;
        [[-s,-s],[s,-s],[-s,s],[s,s]].forEach(([tx, tz]) => {
          addFrustum(opaque, xf, tx, tz, skirt, wH * 1.48, rT, rT * 0.92, 7, tint(defStone, 0.96), null, 0, 1.0, false);
          addFrustum(opaque, xf, tx, tz, wH * 1.46, wH * 2.02, rT * 1.14, 0, 7, defRoof, null, 0, 1.0, true);
        });
        addBox(opaque, xf, -s*0.42, wH, -s*0.42, s*0.42, wH * 1.85, s*0.42, tint(defStone, 1.08), null, 1.0, true);
        addHipRoof(opaque, xf, -s*0.42, s*0.42, -s*0.42, s*0.42, wH * 1.85, wH * 2.38, s*0.08, defRoof);
      }
      else if(type === 'tower' || type === 'lighthouse'){
        const rB = Math.max(0.006, sz * 0.18);
        const tH = Math.max(0.026, sz * 0.72);
        if(type === 'lighthouse'){
          addFrustum(opaque, xf, 0, 0, skirt, tH * 0.5, rB, rB * 0.80, 8, [0.88, 0.86, 0.82], null, 0, 1.0, false);
          addFrustum(opaque, xf, 0, 0, tH * 0.48, tH * 0.88, rB * 0.80, rB * 0.65, 8, [0.74, 0.24, 0.20], null, 0, 1.0, false);
          addFrustum(opaque, xf, 0, 0, tH * 0.88, tH * 1.08, rB * 0.68, rB * 0.68, 8, [0.98, 0.90, 0.58], null, 0, 1.0, false);
          addFrustum(opaque, xf, 0, 0, tH * 1.08, tH * 1.28, rB * 0.82, 0, 8, [0.20, 0.22, 0.26], null, 0, 1.0, true);
        } else {
          addFrustum(opaque, xf, 0, 0, skirt, tH, rB, rB * 0.76, 7, defStone, null, 0, 1.0, false);
          addFrustum(opaque, xf, 0, 0, tH, tH * 1.32, rB * 0.95, 0, 7, defRoof, null, 0, 1.0, true);
        }
      }
      else if(type === 'ship'){
        const sl = Math.max(0.015, sz * 0.42);
        const sw = sl * 0.34;
        addBox(opaque, xf, -sl * 0.78, -0.001, -sw, sl * 0.78, 0.0055, sw, [0.40, 0.29, 0.19], [0.54, 0.42, 0.28], 1.0, false);
        opaque.addTri(xf.pt(sl*0.78, 0.0055, -sw), xf.pt(sl*0.78, 0.0055, sw), xf.pt(sl*1.18, 0.0068, 0), [0.46, 0.34, 0.22], 1.0, xf.baseY, xf.dir(0,1,0));
        // Mast + billowing cream sail
        addFrustum(opaque, xf, 0, 0, 0.004, sl * 1.35, 0.0012, 0.0008, 5, [0.30, 0.22, 0.16], null, 0, 1.0, false);
        opaque.addQuad(xf.pt(0, sl * 0.35, -sw * 1.3), xf.pt(0, sl * 0.35, sw * 1.3), xf.pt(sl * 0.25, sl * 1.08, sw * 1.1), xf.pt(sl * 0.25, sl * 1.08, -sw * 1.1), [0.92, 0.88, 0.78], 1.0, xf.baseY, xf.dir(1, 0, 0));
      }
      else if(type === 'ruins' || type === 'regional_landmark' || type === 'obelisk' || type === 'runestone' || type === 'shrine'){
        if(type === 'obelisk' || type === 'runestone'){
          const h = Math.max(0.020, sz * 0.62);
          addFrustum(opaque, xf, 0, 0, skirt, h * 0.86, sz * 0.10, sz * 0.055, 4, defStone, null, Math.PI * 0.25, 1.0, false);
          addFrustum(opaque, xf, 0, 0, h * 0.86, h, sz * 0.055, 0, 4, tint(defStone, 1.15), null, Math.PI * 0.25, 1.0, false);
        } else {
          for(let k = 0; k < 4; k++){
            const ang = k * Math.PI * 0.5 + 0.3;
            const r = sz * 0.24;
            addFrustum(opaque, xf, Math.cos(ang)*r, Math.sin(ang)*r, skirt, sz * (0.18 + rng() * 0.26), sz * 0.06, sz * 0.05, 6, tint(defStone, 0.88 + rng() * 0.2), null, 0, 1.0, false);
          }
          addBox(opaque, xf, -sz*0.18, skirt, -sz*0.18, sz*0.18, 0.005, sz*0.18, defStone, tint(defStone, 1.1), 1.0, true);
        }
      }
      else if(type === 'regional_farm'){
        const bW = sz * 0.22, bD = sz * 0.15;
        addBox(opaque, xf, -bW, skirt, -bD, bW, bD * 0.85, bD, [0.58, 0.32, 0.24], null, 1.0, true);
        addGableRoof(opaque, xf, -bW, bW, -bD, bD, bD * 0.85, bD * 1.55, bD * 0.12, [0.36, 0.30, 0.26], [0.58, 0.32, 0.24]);
        addFrustum(opaque, xf, bW * 1.28, -bD * 0.2, skirt, bD * 1.65, bD * 0.38, bD * 0.38, 7, [0.68, 0.62, 0.50], null, 0, 1.0, false);
        addFrustum(opaque, xf, -bW * 1.35, bD * 0.5, skirt, bD * 0.55, bD * 0.35, 0, 6, [0.76, 0.66, 0.34], null, 0, 1.0, false);
      }
      else if(type === 'regional_crossroads' || type === 'regional_docks' || type === 'docks' || type === 'port'){
        if(type === 'regional_crossroads'){
          addBox(opaque, xf, -sz*0.18, skirt, -sz*0.12, sz*0.18, sz*0.18, sz*0.12, defWall, null, 1.0, true);
          addHipRoof(opaque, xf, -sz*0.18, sz*0.18, -sz*0.12, sz*0.12, sz*0.18, sz*0.30, sz*0.03, defRoof);
          addFrustum(opaque, xf, sz*0.28, sz*0.18, skirt, sz*0.26, sz*0.02, sz*0.015, 5, defBark, null, 0, 1.0, false);
        } else {
          addBox(opaque, xf, -sz*0.32, skirt, -sz*0.14, sz*0.06, sz*0.16, sz*0.14, defWall, null, 1.0, true);
          addGableRoof(opaque, xf, -sz*0.32, sz*0.06, -sz*0.14, sz*0.14, sz*0.16, sz*0.26, sz*0.03, defRoof, defWall);
          addBox(opaque, xf, sz*0.04, 0.001, -sz*0.08, sz*0.42, 0.0048, sz*0.08, defWood, tint(defWood, 1.1), 1.0, false);
        }
      }
      else if(type === 'tent' || type === 'camp' || type === 'campfire'){
        const tS = Math.max(0.007, sz * 0.24);
        addFrustum(opaque, xf, 0, 0, skirt, tS * 1.4, tS, 0, 4, type === 'campfire' ? [0.95, 0.48, 0.14] : [0.82, 0.76, 0.62], null, Math.PI * 0.25, 1.0, false);
      }
      else if(type === 'gate' || type === 'walls'){
        const wH = Math.max(0.014, sz * 0.36);
        addBox(opaque, xf, -sz*0.36, skirt, -sz*0.10, -sz*0.14, wH, sz*0.10, defStone, tint(defStone, 1.1), 1.0, true);
        addBox(opaque, xf,  sz*0.14, skirt, -sz*0.10,  sz*0.36, wH, sz*0.10, defStone, tint(defStone, 1.1), 1.0, true);
        addBox(opaque, xf, -sz*0.18, wH*0.58, -sz*0.08, sz*0.18, wH*0.88, sz*0.08, defStone, tint(defStone, 1.08), 1.0, false);
      }

      // ── Translucent Smoke Wisps drifting NW -> SE ──
      else if(type === 'td_smoke_wisp'){
        const smBase = Math.max(0.012, sz * 0.36);
        for(let p = 0; p < 3; p++){
          const f = p / 2;
          const r = 0.0042 + f * 0.0068;
          // Drift gently toward SE (+X, +Z) in world space (ignore object rot for consistent wind)
          const sxf = makeXform(wx + f * 0.018, wz + f * 0.014, baseY, 0, false);
          addBlob(translucent, sxf, 0, smBase + f * 0.022, 0, r * 1.15, r * 0.78, r, 6, [0.76, 0.73, 0.70], 0.32 - f * 0.08, rng);
        }
      }
      else if(type === 'mine' || type === 'crater'){
        addFrustum(opaque, xf, 0, 0, skirt, sz * 0.16, sz * 0.24, sz * 0.14, 6, defRock, [0.14, 0.12, 0.12], 0, 1.0, false);
      }
      else if(type === 'cactus'){
        addFrustum(opaque, xf, 0, 0, skirt, sz * 0.42, sz * 0.06, sz * 0.05, 5, [0.28, 0.46, 0.24], null, 0, 1.0, false);
      }
    }

    const opChunks = opaque.finalize();
    const trChunks = translucent.finalize();
    return {
      opaque: opChunks,
      translucent: trChunks,
      strideFloats: STRIDE_FLOATS,
      stats: {
        opaqueChunks: opChunks.length,
        translucentChunks: trChunks.length,
        totalVerts: opaque.totalVerts + translucent.totalVerts,
        totalTris: opaque.totalTris + translucent.totalTris
      }
    };
  }

  window.buildCityMeshBuffers = buildCityMeshBuffers;
})();
