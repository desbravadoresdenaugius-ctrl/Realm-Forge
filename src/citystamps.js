/* RealmForge — citystamps
   High-resolution procedural vector stamp library (`td_*`) & cartographic helpers
   for the Top-Down City subtheme (`cityTopdown`).
   Deterministic (`mulberry32`), NW->SE directional lighting/wind, hand-inked contours.
   Spliced into index.html by tools/build.py; do not edit the built file. */

(function(){
  "use strict";

  const _cdFallbackPal = {
    ink:'#0c0d13', inkDeep:'#060810', inkWarm:'#27201c',
    shadowDeep:'#161a24', shadowMid:'#242730', shadowSoft:'#30333c',
    waterDeep:'#1b2134', waterMid:'#34415b', waterShallow:'#485367', waterFoam:'#515a68', waterBank:'#3f4b62',
    cliffShadow:'#161a24', cliffMid:'#2a2e38', cliffRock:'#3c4047', cliffLight:'#494e59', cliffHi:'#635d63',
    grassShadow:'#302c2a', grassMid:'#57594f', grassWarm:'#676052', grassLight:'#747155', grassHi:'#868167',
    dirtShadow:'#322b2a', dirtMid:'#4a4846', dirtWarm:'#675d4c', dirtLight:'#786f60', dirtHi:'#888168',
    woodShadow:'#3b3630', woodMid:'#58504f', woodWarm:'#746c55', woodLight:'#786e58', woodHi:'#827a64',
    roofShadow:'#262120', roofSlateDark:'#36343d', roofMid:'#595049', roofWarm:'#5f5851', roofLight:'#8a8071', roofHi:'#9f988f',
    fieldShadow:'#232429', fieldMid:'#414245', fieldWarm:'#5c5948', fieldLight:'#696767', fieldHi:'#7a7559',
    orchardShadow:'#272f27', orchardMid:'#454d43', orchardWarm:'#655d4e', orchardLight:'#656d5d', orchardHi:'#756e5c',
    pineShadow:'#181e27', pineMid:'#2c333a', pineLight:'#414a54',
    smokeDark:'#4b4d4e', smokeMid:'#5f5a52', smokeLight:'#9f988f', smokeHi:'#aaa199',
    eras:{
      frontier:     { roofA:'#595049', roofB:'#8a8071', roofAlt:'#5f5851', wall:'#746c55', wallLit:'#8a8071', road:'dirt',    trim:'#3b3630' },
      medieval:     { roofA:'#4a4341', roofB:'#766b5d', roofAlt:'#36343d', wall:'#6a6258', wallLit:'#877d6d', road:'cobble',  trim:'#27201c' },
      classical:    { roofA:'#744c3c', roofB:'#9c6c56', roofAlt:'#86604d', wall:'#8c8475', wallLit:'#aba191', road:'cobble',  trim:'#4a4037' },
      renaissance:  { roofA:'#784d3f', roofB:'#9e6e58', roofAlt:'#4a4d57', wall:'#8b806e', wallLit:'#a99d8a', road:'cobble',  trim:'#3b322b' },
      modern:       { roofA:'#3c3e45', roofB:'#5c5f68', roofAlt:'#6a453c', wall:'#6a5c53', wallLit:'#84766c', road:'asphalt', trim:'#262830' },
      contemporary: { roofA:'#394352', roofB:'#667385', roofAlt:'#5a626b', wall:'#666c75', wallLit:'#8f97a3', road:'asphalt', trim:'#20252e' }
    }
  };
  function _P(){
    return (typeof CITY_TOPDOWN_PALETTE !== 'undefined' && CITY_TOPDOWN_PALETTE) ? CITY_TOPDOWN_PALETTE : _cdFallbackPal;
  }
  function _rng(seed){
    if(typeof mulberry32 === 'function') return mulberry32((seed|0) || 1337);
    let a = (seed|0) || 1337;
    return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  }
  function _hashStr(str){
    let h = 2166136261;
    const s = String(str || '');
    for(let i=0;i<s.length;i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) || 42;
  }
  function _eraColors(meta){
    const P = _P();
    const era = (meta && meta.era && P.eras[meta.era]) ? meta.era : 'frontier';
    const e = P.eras[era] || P.eras.frontier;
    const base = {
      era,
      roofDark: (meta && meta.roofColor) ? _shadeHex(meta.roofColor, -0.22) : e.roofA,
      roofLit:  (meta && meta.roofColor) ? _shadeHex(meta.roofColor,  0.14) : e.roofB,
      roofAlt:  e.roofAlt,
      wallDark: (meta && meta.wallColor) ? _shadeHex(meta.wallColor, -0.18) : e.wall,
      wallLit:  (meta && meta.wallColor) ? _shadeHex(meta.wallColor,  0.14) : e.wallLit,
      trim:     e.trim,
      road:     e.road
    };
    return base;
  }
  function _shadeHex(hex, amt){
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if(!m) return hex || '#595049';
    const n = parseInt(m[1], 16);
    const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
    let r = (n>>16)&255, g = (n>>8)&255, b = n&255;
    if(amt >= 0){
      r = clamp(r + (232 - r) * amt);
      g = clamp(g + (224 - g) * amt);
      b = clamp(b + (208 - b) * amt);
    } else {
      const k = 1 + amt;
      r = clamp(r * k * 0.92 + 12 * (-amt));
      g = clamp(g * k * 0.95 + 16 * (-amt));
      b = clamp(b * k * 1.04 + 26 * (-amt));
    }
    return '#' + [r,g,b].map(v => v.toString(16).padStart(2,'0')).join('');
  }
  function _hexA(hex, a){
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if(!m) return `rgba(12,13,19,${a})`;
    const n = parseInt(m[1], 16);
    return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`;
  }

  // Hand-inked deterministic polyline/polygon builders (tiny wobble, crisp at 8K)
  function _traceInkPoly(g, pts, r, jitter, close){
    const n = pts.length;
    if(n < 2) return;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    const total = close ? n : n - 1;
    for(let i=0;i<total;i++){
      const a = pts[i], b = pts[(i+1)%n];
      const dx = b[0]-a[0], dy = b[1]-a[1];
      const len = Math.hypot(dx, dy);
      if(len < 1e-3) continue;
      if(jitter > 0 && len > 6){
        const nx = -dy/len, ny = dx/len;
        const m1 = (r()-0.5) * jitter;
        const mx = (a[0]+b[0])*0.5 + nx*m1;
        const my = (a[1]+b[1])*0.5 + ny*m1;
        g.quadraticCurveTo(mx, my, b[0], b[1]);
      } else {
        g.lineTo(b[0], b[1]);
      }
    }
    if(close) g.closePath();
  }
  function _rectPts(x, y, w, h){
    return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  }
  function _drawCastShadow(g, pts, dx, dy, alpha){
    const P = _P();
    const hull = [];
    for(let i=0;i<pts.length;i++) hull.push([pts[i][0]+dx, pts[i][1]+dy]);
    g.save();
    g.fillStyle = _hexA(P.inkDeep, (alpha || 0.36) * 0.30);
    g.beginPath();
    pts.forEach((p,i)=> i?g.lineTo(p[0]+dx*1.12,p[1]+dy*1.12):g.moveTo(p[0]+dx*1.12,p[1]+dy*1.12));
    g.closePath(); g.fill();
    g.fillStyle = _hexA(P.shadowDeep, (alpha || 0.38) * 0.92);
    g.beginPath();
    for(let i=0;i<pts.length;i++){
      const a = pts[i], b = pts[(i+1)%pts.length];
      g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
      g.lineTo(b[0]+dx, b[1]+dy); g.lineTo(a[0]+dx, a[1]+dy);
      g.closePath();
    }
    hull.forEach((p,i)=> i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));
    g.closePath();
    g.fill();
    g.restore();
  }
  function _hatchSlope(g, pts, x0, y0, x1, y1, step, color, lw, horiz, r){
    g.save();
    g.beginPath();
    pts.forEach((p,i)=> i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));
    g.closePath(); g.clip();
    g.strokeStyle = color; g.lineWidth = lw;
    g.beginPath();
    if(horiz){
      for(let y=y0+step; y<y1; y+=step){
        const j = r ? (r()-0.5)*step*0.18 : 0;
        g.moveTo(x0, y+j); g.lineTo(x1, y-j*0.5);
      }
    } else {
      for(let x=x0+step; x<x1; x+=step){
        const j = r ? (r()-0.5)*step*0.18 : 0;
        g.moveTo(x+j, y0); g.lineTo(x-j*0.5, y1);
      }
    }
    g.stroke();
    g.restore();
  }
  function _chimney(g, cx, cy, s, lw, P, r, withSmoke){
    const w = s*0.16, h = s*0.16;
    _drawCastShadow(g, _rectPts(cx-w/2, cy-h/2, w, h), s*0.09, s*0.11, 0.42);
    g.fillStyle = P.cliffLight;
    g.fillRect(cx-w/2, cy-h/2, w, h);
    g.fillStyle = P.cliffMid;
    g.fillRect(cx-w/2, cy, w, h/2);
    g.strokeStyle = P.ink; g.lineWidth = lw*0.8;
    g.strokeRect(cx-w/2, cy-h/2, w, h);
    g.fillStyle = P.inkDeep;
    g.fillRect(cx-w*0.26, cy-h*0.26, w*0.52, h*0.52);
    if(withSmoke){
      _drawSmokePlume(g, cx, cy, s*0.85, r, 0.55);
    }
  }
  function _drawGableBlock(g, x, y, w, h, roofLit, roofDark, ridgeHex, lw, r, opts){
    const P = _P();
    opts = opts || {};
    const horizontal = w >= h;
    const sh = opts.shadow != null ? opts.shadow : Math.min(w,h)*0.22;
    const pts = _rectPts(x, y, w, h);
    // Subtle dark AO apron underneath footprint
    g.fillStyle = _hexA(P.ink, 0.25);
    g.fillRect(x - lw*0.6, y - lw*0.6, w + lw*1.2, h + lw*1.2);
    _drawCastShadow(g, pts, sh*0.9, sh*1.12, 0.44);

    if(horizontal){
      const my = y + h/2;
      const topSlope = [[x,y],[x+w,y],[x+w,my],[x,my]];
      const botSlope = [[x,my],[x+w,my],[x+w,y+h],[x,y+h]];
      g.fillStyle = roofLit;
      _traceInkPoly(g, topSlope, r, lw*0.6, true); g.fill();
      g.fillStyle = roofDark;
      _traceInkPoly(g, botSlope, r, lw*0.6, true); g.fill();
      // Shingle/board texture
      const step = Math.max(lw*1.4, h*(opts.thatch ? 0.085 : 0.14));
      if(opts.thatch){
        _hatchSlope(g, topSlope, x, y, x+w, my, Math.max(lw*1.2, w*0.055), _hexA(P.inkWarm, 0.28), lw*0.42, false, r);
        _hatchSlope(g, botSlope, x, my, x+w, y+h, Math.max(lw*1.2, w*0.055), _hexA(P.inkDeep, 0.34), lw*0.42, false, r);
      } else {
        _hatchSlope(g, topSlope, x, y, x+w, my, step, _hexA(P.inkWarm, 0.22), lw*0.36, true, r);
        _hatchSlope(g, botSlope, x, my, x+w, y+h, step, _hexA(P.inkDeep, 0.30), lw*0.36, true, r);
        _hatchSlope(g, topSlope, x, y, x+w, my, Math.max(lw*2.1, w*0.10), _hexA(P.inkWarm, 0.16), lw*0.32, false, r);
        _hatchSlope(g, botSlope, x, my, x+w, y+h, Math.max(lw*2.1, w*0.10), _hexA(P.inkDeep, 0.20), lw*0.32, false, r);
      }
      // Subtle specular strip on NW lip
      g.strokeStyle = _hexA(P.roofHi, 0.34); g.lineWidth = lw*0.7;
      g.beginPath(); g.moveTo(x+lw, y+lw*0.8); g.lineTo(x+w-lw, y+lw*0.8); g.stroke();
      // Ridge highlight + shadow seam
      g.strokeStyle = _hexA(P.ink, 0.55); g.lineWidth = lw*0.9;
      g.beginPath(); g.moveTo(x, my+lw*0.55); g.lineTo(x+w, my+lw*0.55); g.stroke();
      g.strokeStyle = ridgeHex || P.roofHi; g.lineWidth = lw*0.85;
      g.beginPath(); g.moveTo(x, my); g.lineTo(x+w, my); g.stroke();
      // Outer ink frame + corner eave ticks
      g.strokeStyle = opts.ink || P.ink; g.lineWidth = lw;
      _traceInkPoly(g, pts, r, lw*0.7, true); g.stroke();
      // Tiny ridge end finials
      g.strokeStyle = P.inkWarm; g.lineWidth = lw*0.75;
      g.beginPath();
      g.moveTo(x-lw*0.5, my); g.lineTo(x+w+lw*0.5, my);
      g.stroke();
    } else {
      const mx = x + w/2;
      const lSlope = [[x,y],[mx,y],[mx,y+h],[x,y+h]];
      const rSlope = [[mx,y],[x+w,y],[x+w,y+h],[mx,y+h]];
      g.fillStyle = roofLit;
      _traceInkPoly(g, lSlope, r, lw*0.6, true); g.fill();
      g.fillStyle = roofDark;
      _traceInkPoly(g, rSlope, r, lw*0.6, true); g.fill();
      const step = Math.max(lw*1.4, w*(opts.thatch ? 0.085 : 0.14));
      if(opts.thatch){
        _hatchSlope(g, lSlope, x, y, mx, y+h, Math.max(lw*1.2, h*0.055), _hexA(P.inkWarm, 0.28), lw*0.42, true, r);
        _hatchSlope(g, rSlope, mx, y, x+w, y+h, Math.max(lw*1.2, h*0.055), _hexA(P.inkDeep, 0.34), lw*0.42, true, r);
      } else {
        _hatchSlope(g, lSlope, x, y, mx, y+h, step, _hexA(P.inkWarm, 0.22), lw*0.36, false, r);
        _hatchSlope(g, rSlope, mx, y, x+w, y+h, step, _hexA(P.inkDeep, 0.30), lw*0.36, false, r);
      }
      g.strokeStyle = _hexA(P.ink, 0.55); g.lineWidth = lw*0.9;
      g.beginPath(); g.moveTo(mx+lw*0.55, y); g.lineTo(mx+lw*0.55, y+h); g.stroke();
      g.strokeStyle = ridgeHex || P.roofHi; g.lineWidth = lw*0.85;
      g.beginPath(); g.moveTo(mx, y); g.lineTo(mx, y+h); g.stroke();
      g.strokeStyle = opts.ink || P.ink; g.lineWidth = lw;
      _traceInkPoly(g, pts, r, lw*0.7, true); g.stroke();
    }
    // Optional dormer
    if(opts.dormer && horizontal && w > h*1.05){
      const dw = w*0.18, dh = h*0.24, dx = x + w*(0.30 + (r()-0.5)*0.12), dy = y + h*0.06;
      g.fillStyle = _shadeHex(roofLit, 0.08);
      g.fillRect(dx, dy, dw, dh);
      g.strokeStyle = P.ink; g.lineWidth = lw*0.65;
      g.strokeRect(dx, dy, dw, dh);
      g.beginPath(); g.moveTo(dx+dw/2, dy); g.lineTo(dx+dw/2, dy+dh); g.stroke();
    }
  }
  function _drawHipRoof(g, x, y, w, h, roofLit, roofDark, ridgeHex, lw, r, insetRatio){
    const P = _P();
    const pts = _rectPts(x, y, w, h);
    _drawCastShadow(g, pts, Math.min(w,h)*0.22, Math.min(w,h)*0.26, 0.42);
    const ins = Math.min(w,h) * (insetRatio || 0.28);
    const rx0 = x + ins, ry0 = y + ins, rx1 = x + w - ins, ry1 = y + h - ins;
    const mid = w >= h
      ? [[rx0, y+h/2],[rx1, y+h/2]]
      : [[x+w/2, ry0],[x+w/2, ry1]];
    // Four triangular/trapezoidal facets lit from NW
    const facets = w >= h ? [
      { pts:[[x,y],[x+w,y],mid[1],mid[0]], c:roofLit },
      { pts:[[x,y],mid[0],[x,y+h]],       c:_shadeHex(roofLit, -0.06) },
      { pts:[[x+w,y],[x+w,y+h],mid[1]],   c:_shadeHex(roofDark, 0.04) },
      { pts:[[x,y+h],mid[0],mid[1],[x+w,y+h]], c:roofDark }
    ] : [
      { pts:[[x,y],[x+w,y],mid[0]],       c:roofLit },
      { pts:[[x,y],mid[0],mid[1],[x,y+h]],c:_shadeHex(roofLit, -0.05) },
      { pts:[[x+w,y],[x+w,y+h],mid[1],mid[0]], c:roofDark },
      { pts:[[x,y+h],mid[1],[x+w,y+h]],   c:_shadeHex(roofDark, -0.06) }
    ];
    facets.forEach(f=>{
      g.fillStyle = f.c;
      _traceInkPoly(g, f.pts, r, lw*0.35, true); g.fill();
      g.strokeStyle = _hexA(P.ink, 0.65); g.lineWidth = lw*0.65; g.stroke();
    });
    g.strokeStyle = ridgeHex || P.roofHi; g.lineWidth = lw*0.8;
    g.beginPath(); g.moveTo(mid[0][0], mid[0][1]); g.lineTo(mid[1][0], mid[1][1]); g.stroke();
    g.strokeStyle = P.ink; g.lineWidth = lw;
    _traceInkPoly(g, pts, r, lw*0.6, true); g.stroke();
  }
  function _drawSmokePlume(g, x, y, s, r, opacity){
    const P = _P();
    g.save();
    // Continuous billowy NW -> SE chimney smoke plume (image.png style)
    const puffs = 11;
    for(let i=0;i<puffs;i++){
      const t = i / (puffs - 1);
      const wave = Math.sin(t * 5.2 + r() * 0.4) * s * 0.045 * t;
      const px = x + s * (0.02 + t * 0.72) + wave;
      const py = y + s * (0.02 + t * 0.56) - wave * 0.7;
      const rad = s * (0.12 + t * 0.25) * (0.88 + r() * 0.26);
      const gr = g.createRadialGradient(px - rad*0.22, py - rad*0.22, rad*0.05, px, py, rad);
      const a0 = (opacity || 0.68) * (0.95 - t * 0.62);
      const col = i < 3 ? P.smokeHi : (i < 7 ? P.smokeLight : P.smokeMid);
      gr.addColorStop(0, _hexA(col, a0 * 0.78));
      gr.addColorStop(0.48, _hexA(P.smokeLight, a0 * 0.36));
      gr.addColorStop(0.78, _hexA(P.smokeMid, a0 * 0.14));
      gr.addColorStop(1, _hexA(P.smokeDark, 0));
      g.fillStyle = gr;
      g.beginPath(); g.arc(px, py, rad, 0, Math.PI*2); g.fill();
    }
    g.restore();
  }
  function _drawLog(g, x1, y1, x2, y2, rLog, lw, r, P){
    const dx = x2-x1, dy = y2-y1, len = Math.hypot(dx,dy)||1;
    const ang = Math.atan2(dy,dx);
    g.save();
    g.translate(x1, y1); g.rotate(ang);
    // Log shadow
    g.fillStyle = _hexA(P.ink, 0.34);
    g.fillRect(0, -rLog*0.35 + lw*1.1, len, rLog*1.6);
    // Bark body with NW lit strip and SE shadow
    const gr = g.createLinearGradient(0, -rLog, 0, rLog);
    gr.addColorStop(0, P.woodHi);
    gr.addColorStop(0.45, P.woodLight);
    gr.addColorStop(0.82, P.woodMid);
    gr.addColorStop(1, P.woodShadow);
    g.fillStyle = gr;
    g.beginPath();
    g.rect(0, -rLog, len, rLog*2);
    g.fill();
    // Fine bark striation
    g.strokeStyle = _hexA(P.inkWarm, 0.30); g.lineWidth = Math.max(0.4, lw*0.35);
    g.beginPath();
    for(let k=0;k<2;k++){
      const by = (r()-0.5)*rLog*1.2;
      g.moveTo(len*0.08, by); g.lineTo(len*(0.55+r()*0.35), by + (r()-0.5)*rLog*0.2);
    }
    g.stroke();
    g.strokeStyle = P.ink; g.lineWidth = lw*0.7;
    g.strokeRect(0, -rLog, len, rLog*2);
    // Cut end rings
    [0, len].forEach(ex=>{
      g.fillStyle = P.dirtHi;
      g.beginPath(); g.ellipse(ex, 0, rLog*0.42, rLog, 0, 0, Math.PI*2); g.fill();
      g.strokeStyle = P.inkWarm; g.lineWidth = lw*0.55; g.stroke();
      g.strokeStyle = _hexA(P.woodShadow, 0.55); g.lineWidth = lw*0.3;
      g.beginPath(); g.ellipse(ex, 0, rLog*0.20, rLog*0.48, 0, 0, Math.PI*2); g.stroke();
    });
    g.restore();
  }
  function _drawSinglePine(g, cx, cy, rad, r, P, lw){
    // Soft deep understory shadow SE
    g.fillStyle = _hexA(P.inkDeep, 0.42);
    g.beginPath();
    g.ellipse(cx + rad*0.26, cy + rad*0.32, rad*0.96, rad*0.86, 0.28, 0, Math.PI*2);
    g.fill();

    // Lush feathered radial conifer boughs (rounded overlapping tips, less spiky)
    const layers = [
      { scale:1.00, col:P.pineShadow, stroke:P.ink,             ox:0,          oy:0,          boughs:11 + Math.floor(r()*2), inner:0.56 },
      { scale:0.84, col:P.pineMid,    stroke:_hexA(P.ink,0.58), ox:-rad*0.05, oy:-rad*0.05, boughs:10 + Math.floor(r()*2), inner:0.54 },
      { scale:0.62, col:'#3d4852',    stroke:_hexA(P.ink,0.38), ox:-rad*0.11, oy:-rad*0.11, boughs:8  + Math.floor(r()*2), inner:0.52 },
      { scale:0.36, col:'#515f66',    stroke:null,              ox:-rad*0.16, oy:-rad*0.16, boughs:7, inner:0.50 }
    ];
    const baseRot = r() * Math.PI * 2;
    layers.forEach((L, idx)=>{
      const n = L.boughs;
      g.beginPath();
      for(let i=0;i<n;i++){
        const a0 = baseRot + idx*0.47 + (i * Math.PI * 2) / n;
        const aMid = a0 + Math.PI / n;
        const a1 = a0 + (Math.PI * 2) / n;
        const rIn = rad * L.scale * (L.inner + (r()-0.5)*0.12);
        const rOut = rad * L.scale * (0.94 + (r()-0.5)*0.22);
        const x0 = cx + L.ox + Math.cos(a0)*rIn;
        const y0 = cy + L.oy + Math.sin(a0)*rIn;
        const xOut = cx + L.ox + Math.cos(aMid)*rOut;
        const yOut = cy + L.oy + Math.sin(aMid)*rOut;
        const x1 = cx + L.ox + Math.cos(a1)*rIn;
        const y1 = cy + L.oy + Math.sin(a1)*rIn;
        if(i===0) g.moveTo(x0, y0);
        // Rounded feathered frond lobe instead of sharp needle spike
        g.quadraticCurveTo(xOut + Math.cos(aMid+0.35)*rOut*0.12, yOut + Math.sin(aMid+0.35)*rOut*0.12, xOut, yOut);
        g.quadraticCurveTo(xOut + Math.cos(aMid-0.35)*rOut*0.12, yOut + Math.sin(aMid-0.35)*rOut*0.12, x1, y1);
      }
      g.closePath();
      g.fillStyle = L.col; g.fill();
      if(L.stroke){
        g.strokeStyle = L.stroke; g.lineWidth = lw*(idx===0 ? 0.72 : 0.36); g.stroke();
      }
    });
    // Subtle sunlit NW needle dapple
    g.fillStyle = _hexA(P.orchardHi, 0.30);
    g.beginPath(); g.arc(cx - rad*0.18, cy - rad*0.18, Math.max(0.8, rad*0.14), 0, Math.PI*2); g.fill();
  }
  function _drawOliveTree(g, cx, cy, rad, r, P, lw){
    g.fillStyle = _hexA(P.inkDeep, 0.38);
    g.beginPath(); g.ellipse(cx + rad*0.24, cy + rad*0.28, rad*0.92, rad*0.86, 0, 0, Math.PI*2); g.fill();
    // Puffy outward-curved deciduous leaf crown (valleys INWARD, lobe control points OUTWARD!)
    const lobes = 7 + Math.floor(r()*2);
    const baseRot = r() * Math.PI * 2;
    g.beginPath();
    for(let i=0;i<lobes;i++){
      const a0 = baseRot + (i*Math.PI*2)/lobes;
      const aMid = a0 + Math.PI/lobes;
      const a1 = a0 + (Math.PI*2)/lobes;
      const rVal = rad * (0.76 + (r()-0.5)*0.12);
      const rBulge = rad * (1.14 + (r()-0.5)*0.18);
      const vx0 = cx + Math.cos(a0)*rVal, vy0 = cy + Math.sin(a0)*rVal;
      const cpx = cx + Math.cos(aMid)*rBulge, cpy = cy + Math.sin(aMid)*rBulge;
      const vx1 = cx + Math.cos(a1)*rVal, vy1 = cy + Math.sin(a1)*rVal;
      if(i===0) g.moveTo(vx0, vy0);
      g.quadraticCurveTo(cpx, cpy, vx1, vy1);
    }
    g.closePath();
    const gr = g.createRadialGradient(cx-rad*0.28, cy-rad*0.28, rad*0.08, cx, cy, rad*1.04);
    gr.addColorStop(0, P.grassHi);
    gr.addColorStop(0.45, P.orchardLight);
    gr.addColorStop(0.82, P.orchardMid);
    gr.addColorStop(1, P.orchardShadow);
    g.fillStyle = gr; g.fill();
    g.strokeStyle = P.ink; g.lineWidth = lw*0.68; g.stroke();
    // Secondary inner scalloped leaf puffs for hand-drawn texture
    g.fillStyle = _hexA(P.orchardHi, 0.36);
    for(let i=0;i<3;i++){
      g.beginPath();
      g.arc(cx - rad*(0.12+r()*0.30), cy - rad*(0.10+r()*0.28), rad*(0.20+r()*0.12), 0, Math.PI*2);
      g.fill();
    }
    g.strokeStyle = _hexA(P.inkDeep, 0.24); g.lineWidth = lw*0.35;
    g.beginPath();
    g.arc(cx + rad*0.14, cy + rad*0.14, rad*0.38, 0.3, 1.9);
    g.stroke();
  }
  function _drawWoodenFence(g, pts, lw, P, r){
    if(pts.length < 2) return;
    g.save();
    // Fence shadow
    g.strokeStyle = _hexA(P.ink, 0.30); g.lineWidth = lw*1.1;
    g.beginPath();
    pts.forEach((p,i)=> i?g.lineTo(p[0]+lw*1.2,p[1]+lw*1.4):g.moveTo(p[0]+lw*1.2,p[1]+lw*1.4));
    g.closePath(); g.stroke();
    // Rail
    g.strokeStyle = P.woodMid; g.lineWidth = lw*0.95;
    _traceInkPoly(g, pts, r, lw*0.5, true); g.stroke();
    g.strokeStyle = P.inkWarm; g.lineWidth = lw*0.42; g.stroke();
    // Posts along every edge
    for(let i=0;i<pts.length;i++){
      const a = pts[i], b = pts[(i+1)%pts.length];
      const len = Math.hypot(b[0]-a[0], b[1]-a[1]);
      const steps = Math.max(2, Math.round(len / (lw * 11)));
      for(let k=0;k<steps;k++){
        const t = k / steps;
        const px = a[0] + (b[0]-a[0])*t, py = a[1] + (b[1]-a[1])*t;
        g.fillStyle = P.woodShadow;
        g.beginPath(); g.arc(px, py, Math.max(0.8, lw*0.9), 0, Math.PI*2); g.fill();
        g.strokeStyle = P.ink; g.lineWidth = lw*0.35; g.stroke();
      }
    }
    g.restore();
  }

  /* ============================================================
     CARTIOGRAPHIC HELPERS (exported globally for M3 & render.js)
     ============================================================ */

  /** Multi-tiered stepped rocky cliffs with subdivided craggy ledges, tapered fractures & deep base AO. */
  function drawCityCliffBand(g, pts, opts){
    if(!pts || pts.length < 2) return;
    opts = opts || {};
    const P = _P();
    const r = _rng(opts.seed || 701);
    const width = opts.width || 28;
    const tiers = Math.max(2, Math.min(4, opts.tiers || 3));
    const side = opts.side || 1; // +1 or -1 normal facing downhill
    const lw = Math.max(0.8, opts.lineWidth || Math.max(1.0, width * 0.044));

    // Subdivide input polyline into fine organic steps so cliffs look craggy, never ruler-straight
    const subPts = [];
    const stepLen = Math.max(7, width * 0.28);
    for(let i=0;i<pts.length-1;i++){
      const ax=pts[i][0], ay=pts[i][1], bx=pts[i+1][0], by=pts[i+1][1];
      const d = Math.hypot(bx-ax, by-ay);
      const nSeg = Math.max(2, Math.round(d / stepLen));
      for(let k=0;k<nSeg;k++){
        const t = k / nSeg;
        subPts.push([ax + (bx-ax)*t, ay + (by-ay)*t]);
      }
    }
    subPts.push([pts[pts.length-1][0], pts[pts.length-1][1]]);

    const normals = [];
    const bulge = [];
    let ph = r() * 6.28;
    for(let i=0;i<subPts.length;i++){
      const prev = subPts[Math.max(0, i-1)], next = subPts[Math.min(subPts.length-1, i+1)];
      const dx = next[0]-prev[0], dy = next[1]-prev[1], d = Math.hypot(dx,dy)||1;
      normals.push([(-dy/d)*side, (dx/d)*side]);
      // Smooth bulging rock buttresses + narrow pinch points
      const endFade = Math.sin(Math.PI * (i / Math.max(1, subPts.length-1)));
      const b = 0.72 + 0.42 * Math.sin(i * 0.48 + ph) + 0.22 * Math.cos(i * 1.15 - ph * 0.6);
      bulge.push(b * (0.55 + 0.45 * endFade));
    }
    const offsetPoly = (frac, jag) => subPts.map((p,i)=>{
      const n = normals[i];
      const dist = width * frac * bulge[i] + (jag ? (r()-0.5)*jag : 0);
      return [p[0] + n[0]*dist, p[1] + n[1]*dist];
    });

    g.save();
    g.lineJoin = 'round'; g.lineCap = 'round';

    const edges = [];
    edges.push(offsetPoly(-0.04, width * 0.10));
    for(let t=1; t<=tiers; t++){
      const frac = Math.pow(t / tiers, 1.08);
      edges.push(offsetPoly(frac, width * (0.14 + 0.08 * frac)));
    }
    const botEdge = edges[tiers];
    const aoEdge = offsetPoly(1.26, width * 0.16);

    // Deep ambient occlusion apron at cliff foot
    g.fillStyle = _hexA(P.inkDeep, 0.42);
    g.beginPath();
    botEdge.forEach((p,i)=> i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));
    for(let i=aoEdge.length-1;i>=0;i--) g.lineTo(aoEdge[i][0], aoEdge[i][1]);
    g.closePath(); g.fill();

    // Draw stepped rocky strata from bottom (dark slate) up to upper rim (warm-lit stone)
    const tierCols = [P.cliffShadow, P.cliffMid, P.cliffRock, P.cliffLight];
    for(let t=tiers-1; t>=0; t--){
      const eA = edges[t], eB = edges[t+1];
      // Base polygon fill
      g.fillStyle = t === 0 ? P.cliffHi : tierCols[Math.min(tierCols.length-1, tiers - 1 - t)];
      g.beginPath();
      eA.forEach((p,i)=> i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));
      for(let i=eB.length-1;i>=0;i--) g.lineTo(eB[i][0], eB[i][1]);
      g.closePath(); g.fill();

      // Faceted rock blocks (alternating subtle lighter/darker vertical plates)
      for(let i=0;i<eA.length-1;i++){
        if(r() < 0.48){
          g.fillStyle = r() < 0.5 ? _hexA(P.cliffHi, 0.20) : _hexA(P.inkDeep, 0.26);
          g.beginPath();
          g.moveTo(eA[i][0], eA[i][1]);
          g.lineTo(eA[i+1][0], eA[i+1][1]);
          g.lineTo(eB[i+1][0], eB[i+1][1]);
          g.lineTo(eB[i][0], eB[i][1]);
          g.closePath(); g.fill();
        }
      }

      // Organic irregular fracture hachures (varied length & slight angle jitter)
      g.strokeStyle = _hexA(P.inkDeep, t === tiers-1 ? 0.72 : 0.54);
      g.beginPath();
      for(let i=0;i<eA.length-1;i++){
        const ax=eA[i][0], ay=eA[i][1], bx=eA[i+1][0], by=eA[i+1][1];
        const hCount = r() < 0.35 ? 1 : 2;
        for(let k=0;k<hCount;k++){
          if(r() < 0.16) continue; // breathing gaps prevent railroad-tie uniformity!
          const f = Math.min(0.95, Math.max(0.05, (k + 0.15 + r()*0.7) / hCount));
          const f2 = Math.min(0.98, Math.max(0.02, f + (r()-0.5)*0.22));
          const sx = ax + (bx-ax)*f, sy = ay + (by-ay)*f;
          const ex = eB[i][0] + (eB[i+1][0]-eB[i][0])*f2;
          const ey = eB[i][1] + (eB[i+1][1]-eB[i][1])*f2;
          const cut = 0.45 + r()*0.55;
          const mx = sx + (ex-sx)*cut*0.5 + (r()-0.5)*lw*1.4;
          const my = sy + (ey-sy)*cut*0.5 + (r()-0.5)*lw*1.4;
          g.moveTo(sx, sy);
          g.quadraticCurveTo(mx, my, sx + (ex-sx)*cut, sy + (ey-sy)*cut);
        }
      }
      g.lineWidth = lw * 0.65;
      g.stroke();

      // Broken bold ink ledge contour
      g.strokeStyle = t === 0 ? P.ink : _hexA(P.inkDeep, 0.88);
      g.lineWidth = t === 0 ? lw * 1.3 : lw * 0.92;
      g.beginPath();
      eA.forEach((p,i)=>{
        if(i===0){ g.moveTo(p[0], p[1]); return; }
        if(t > 0 && r() < 0.08) g.moveTo(p[0], p[1]); // subtle natural ledge break
        else g.lineTo(p[0], p[1]);
      });
      g.stroke();

      // Occasional warm mossy/scree speck along shelf top
      if(t === 0){
        g.fillStyle = _hexA(P.grassWarm, 0.34);
        for(let i=1;i<eA.length-1;i+=3){
          if(r() < 0.55){
            g.beginPath();
            g.ellipse(eA[i][0], eA[i][1], lw*2.2*(0.6+r()*0.8), lw*1.2, r()*3, 0, Math.PI*2);
            g.fill();
          }
        }
      }
    }
    // Subtle sunlit upper rim edge
    g.strokeStyle = _hexA(P.roofHi, 0.28);
    g.lineWidth = lw * 0.6;
    g.beginPath();
    edges[0].forEach((p,i)=>{
      const px = p[0] - normals[i][0]*lw*0.75, py = p[1] - normals[i][1]*lw*0.75;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    });
    g.stroke();
    g.restore();
  }

  /** Organic dirt roads with wheel ruts, cobblestones, asphalt lanes, or rail tracks with sleepers. */
  function drawCityDirtRoad(g, pts, width, opts){
    if(!pts || pts.length < 2) return;
    opts = opts || {};
    const P = _P();
    const surface = opts.surface || 'dirt';
    const w = Math.max(2, width || 10);
    const r = _rng(opts.seed || 409);

    const trace = (arr) => {
      g.beginPath();
      g.moveTo(arr[0][0], arr[0][1]);
      for(let i=1;i<arr.length-1;i++){
        const mx = (arr[i][0] + arr[i+1][0])*0.5;
        const my = (arr[i][1] + arr[i+1][1])*0.5;
        g.quadraticCurveTo(arr[i][0], arr[i][1], mx, my);
      }
      g.lineTo(arr[arr.length-1][0], arr[arr.length-1][1]);
    };
    const buildOffset = (off) => pts.map((p,i)=>{
      const prev = pts[Math.max(0,i-1)], next = pts[Math.min(pts.length-1,i+1)];
      const dx = next[0]-prev[0], dy = next[1]-prev[1], d = Math.hypot(dx,dy)||1;
      return [p[0] + (-dy/d)*off, p[1] + (dx/d)*off];
    });

    g.save();
    g.lineCap = 'round'; g.lineJoin = 'round';

    if(surface === 'rail'){
      // Ballast bed
      g.strokeStyle = _hexA(P.cliffMid, 0.72); g.lineWidth = w * 1.45; trace(pts); g.stroke();
      g.strokeStyle = _hexA(P.dirtMid, 0.85); g.lineWidth = w * 1.12; trace(pts); g.stroke();
      // Wooden sleepers perpendicular along length
      g.strokeStyle = P.woodShadow; g.lineWidth = Math.max(1.2, w * 0.22); g.lineCap = 'butt';
      g.beginPath();
      const tieGap = Math.max(5, w * 0.58);
      let acc = 0;
      for(let i=0;i<pts.length-1;i++){
        const a = pts[i], b = pts[i+1];
        const dx = b[0]-a[0], dy = b[1]-a[1], seg = Math.hypot(dx,dy)||1;
        const nx = -dy/seg, ny = dx/seg;
        let d = tieGap - acc;
        while(d <= seg){
          const t = d / seg;
          const x = a[0] + dx*t, y = a[1] + dy*t;
          g.moveTo(x - nx*w*0.58, y - ny*w*0.58);
          g.lineTo(x + nx*w*0.58, y + ny*w*0.58);
          d += tieGap;
        }
        acc = (acc + seg) % tieGap;
      }
      g.stroke();
      // Twin steel rails
      const rOff = w * 0.30;
      [-rOff, rOff].forEach(o=>{
        const rp = buildOffset(o);
        g.strokeStyle = P.ink; g.lineWidth = Math.max(1.4, w*0.18); trace(rp); g.stroke();
        g.strokeStyle = P.smokeLight; g.lineWidth = Math.max(0.7, w*0.09); trace(rp); g.stroke();
      });
      g.restore();
      return;
    }

    if(surface === 'asphalt'){
      g.strokeStyle = _hexA(P.ink, 0.55); g.lineWidth = w + 3.2; trace(pts); g.stroke();
      g.strokeStyle = P.roofWarm; g.lineWidth = w + 1.8; trace(pts); g.stroke();
      g.strokeStyle = P.shadowSoft; g.lineWidth = w; trace(pts); g.stroke();
      g.strokeStyle = P.cliffRock; g.lineWidth = w * 0.88; trace(pts); g.stroke();
      if(w >= 6){
        g.strokeStyle = _hexA(P.roofHi, 0.65); g.lineWidth = Math.max(0.8, w * 0.08);
        g.setLineDash([w * 1.1, w * 0.9]);
        trace(pts); g.stroke();
        g.setLineDash([]);
      }
      g.restore();
      return;
    }

    if(surface === 'cobble'){
      g.strokeStyle = _hexA(P.ink, 0.62); g.lineWidth = w + 2.6; trace(pts); g.stroke();
      g.strokeStyle = P.cliffMid; g.lineWidth = w; trace(pts); g.stroke();
      g.strokeStyle = P.dirtLight; g.lineWidth = w * 0.82; trace(pts); g.stroke();
      g.strokeStyle = _hexA(P.inkWarm, 0.28); g.lineWidth = w * 0.68;
      g.setLineDash([Math.max(1.5, w*0.16), Math.max(3, w*0.34)]);
      trace(pts); g.stroke();
      g.setLineDash([]);
      g.strokeStyle = _hexA(P.dirtHi, 0.30); g.lineWidth = w * 0.26; trace(pts); g.stroke();
      g.restore();
      return;
    }

    // Default: softly blended worn organic dirt road with wheel ruts (image.png style)
    g.strokeStyle = _hexA(P.grassShadow, 0.32); g.lineWidth = w * 1.48; trace(pts); g.stroke();
    g.strokeStyle = _hexA(P.dirtWarm, 0.62); g.lineWidth = w * 1.24; trace(pts); g.stroke();
    g.strokeStyle = _hexA(P.dirtLight, 0.86); g.lineWidth = w * 0.90; trace(pts); g.stroke();
    // Subtle lighter dry centre crest
    g.strokeStyle = _hexA(P.dirtHi, 0.52); g.lineWidth = w * 0.32; trace(pts); g.stroke();
    // Organic verge pebbles & dusty wear flecks
    g.fillStyle = _hexA(P.dirtHi, 0.38);
    for(let i=0;i<pts.length-1;i++){
      const a=pts[i], b=pts[i+1], d=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const n=Math.max(1, Math.round(d / 18));
      for(let k=0;k<n;k++){
        const t = r();
        const px = a[0]+(b[0]-a[0])*t + (r()-0.5)*w*1.1;
        const py = a[1]+(b[1]-a[1])*t + (r()-0.5)*w*1.1;
        g.beginPath(); g.arc(px, py, 0.8 + r()*1.6, 0, Math.PI*2); g.fill();
      }
    }
    // Twin cart wheel ruts (slightly dashed/broken for natural feel)
    if(w >= 5){
      const rutOff = w * 0.23;
      [-rutOff, rutOff].forEach(o=>{
        const rp = buildOffset(o).map(p=>[p[0]+(r()-0.5)*0.9, p[1]+(r()-0.5)*0.9]);
        g.strokeStyle = _hexA(P.dirtShadow, 0.44);
        g.lineWidth = Math.max(0.7, w * 0.11);
        g.setLineDash([w * 1.8, w * 0.45, w * 3.1, w * 0.6]);
        trace(rp); g.stroke();
      });
      g.setLineDash([]);
    }
    g.restore();
  }

  /** Fenced polygon filled with fine parallel plowed soil furrows. */
  function drawCityPlowedField(g, pts, angle, opts){
    if(!pts || pts.length < 3) return;
    opts = opts || {};
    const P = _P();
    const r = _rng(opts.seed || 521);
    let minX=Infinity, minY=Infinity, maxX=-Infinity, maxY=-Infinity;
    pts.forEach(p=>{ if(p[0]<minX)minX=p[0]; if(p[1]<minY)minY=p[1]; if(p[0]>maxX)maxX=p[0]; if(p[1]>maxY)maxY=p[1]; });
    const cx = (minX+maxX)*0.5, cy = (minY+maxY)*0.5;
    const span = Math.hypot(maxX-minX, maxY-minY) * 0.65;
    const ang = (angle != null && isFinite(angle)) ? angle : 0.28;
    const spacing = Math.max(2.4, opts.spacing || 4.8);
    const lw = Math.max(0.8, opts.lineWidth || 1.2);

    g.save();
    // Soil base fill
    g.fillStyle = opts.baseColor || P.fieldWarm;
    _traceInkPoly(g, pts, r, lw*0.5, true); g.fill();

    // Clipped parallel furrows
    g.save();
    g.clip();
    g.translate(cx, cy); g.rotate(ang);
    // Subtle dark moisture patch gradient
    const gr = g.createLinearGradient(-span, -span*0.4, span, span*0.4);
    gr.addColorStop(0, _hexA(P.fieldHi, 0.22));
    gr.addColorStop(0.55, _hexA(P.fieldWarm, 0));
    gr.addColorStop(1, _hexA(P.fieldShadow, 0.26));
    g.fillStyle = gr; g.fillRect(-span, -span, span*2, span*2);
    // Furrow troughs & lit ridges
    for(let y=-span; y<=span; y+=spacing){
      const dark = _hexA(P.fieldShadow, 0.44 + r()*0.14);
      const lit  = _hexA(P.fieldHi, 0.26 + r()*0.10);
      g.strokeStyle = dark; g.lineWidth = spacing * 0.34;
      g.beginPath(); g.moveTo(-span, y); g.lineTo(span, y + (r()-0.5)*1.2); g.stroke();
      g.strokeStyle = lit; g.lineWidth = spacing * 0.18;
      g.beginPath(); g.moveTo(-span, y - spacing*0.26); g.lineTo(span, y - spacing*0.26); g.stroke();
    }
    g.restore();

    // Inner soil rim + weathered fence
    g.strokeStyle = _hexA(P.inkWarm, 0.55); g.lineWidth = lw * 1.1;
    _traceInkPoly(g, pts, r, lw*0.4, true); g.stroke();
    if(opts.fence !== false){
      _drawWoodenFence(g, pts, lw, P, r);
    }
    g.restore();
  }

  /** Fenced polygon populated with a regular orchard grid of small olive trees. */
  function drawCityOrchard(g, pts, opts){
    if(!pts || pts.length < 3) return;
    opts = opts || {};
    const P = _P();
    const r = _rng(opts.seed || 613);
    let minX=Infinity, minY=Infinity, maxX=-Infinity, maxY=-Infinity;
    pts.forEach(p=>{ if(p[0]<minX)minX=p[0]; if(p[1]<minY)minY=p[1]; if(p[0]>maxX)maxX=p[0]; if(p[1]>maxY)maxY=p[1]; });
    const step = Math.max(8, opts.spacing || 15);
    const treeR = Math.max(2.6, opts.treeRadius || step * 0.33);
    const lw = Math.max(0.75, opts.lineWidth || Math.max(0.9, treeR * 0.18));

    const inPoly = (x, y) => {
      let inside = false;
      for(let i=0, j=pts.length-1; i<pts.length; j=i++){
        const xi=pts[i][0], yi=pts[i][1], xj=pts[j][0], yj=pts[j][1];
        if(((yi>y)!==(yj>y)) && (x < (xj-xi)*(y-yi)/(yj-yi+1e-9)+xi)) inside = !inside;
      }
      return inside;
    };

    g.save();
    g.fillStyle = opts.groundColor || P.grassMid;
    _traceInkPoly(g, pts, r, lw*0.4, true); g.fill();
    g.save();
    g.clip();
    // Soft row mow tracks
    g.strokeStyle = _hexA(P.grassShadow, 0.22); g.lineWidth = step * 0.28;
    for(let y=minY; y<=maxY; y+=step){
      g.beginPath(); g.moveTo(minX, y); g.lineTo(maxX, y); g.stroke();
    }
    const cx = (minX+maxX)*0.5, cy = (minY+maxY)*0.5;
    const ang = opts.angle != null ? opts.angle : 0;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const span = Math.hypot(maxX-minX, maxY-minY) * 0.56;
    for(let gx=-span; gx<=span; gx+=step){
      for(let gy=-span; gy<=span; gy+=step){
        const jx = gx + (r()-0.5)*step*0.14;
        const jy = gy + (r()-0.5)*step*0.14;
        const px = cx + jx*ca - jy*sa;
        const py = cy + jx*sa + jy*ca;
        if(!inPoly(px, py)) continue;
        _drawOliveTree(g, px, py, treeR * (0.86 + r()*0.26), r, P, lw);
      }
    }
    g.restore();
    if(opts.fence !== false){
      _drawWoodenFence(g, pts, lw, P, r);
    }
    g.restore();
  }

  // Cached 256x256 subtle fine ink/paper grain tile
  let _cityGrainTile = null;
  function _getCityGrainTile(){
    if(_cityGrainTile) return _cityGrainTile;
    if(typeof makeCanvas !== 'function' && typeof document === 'undefined') return null;
    const N = 256;
    const c = (typeof makeCanvas === 'function') ? makeCanvas(N, N) : document.createElement('canvas');
    c.width = N; c.height = N;
    const cg = c.getContext('2d');
    const r = _rng(9091);
    const img = cg.createImageData(N, N);
    const d = img.data;
    for(let i=0;i<d.length;i+=4){
      const v = r() < 0.5 ? 16 : 232;
      d[i] = v; d[i+1] = v; d[i+2] = v + (v < 128 ? 6 : -6);
      d[i+3] = Math.floor(r() * 20);
    }
    cg.putImageData(img, 0, 0);
    _cityGrainTile = c;
    return c;
  }

  /** Subtle atmospheric post-pass: ridge mist wisps, fine paper/ink grain & ~10% vignette. */
  function drawCityAtmosphere(g, w, h, opts){
    opts = opts || {};
    const P = _P();
    const fogAmt = opts.fog != null ? opts.fog : 0.10;
    const vigAmt = opts.vignette != null ? opts.vignette : 0.11;
    const grainAmt = opts.grain != null ? opts.grain : 0.22;
    g.save();
    // Valley / ridge mist drifting NW->SE
    if(fogAmt > 0){
      const patches = [
        [w*0.26, h*0.14, Math.max(w,h)*0.26, P.smokeLight, fogAmt*0.75],
        [w*0.14, h*0.58, Math.max(w,h)*0.22, P.smokeDark,  fogAmt*0.55],
        [w*0.84, h*0.24, Math.max(w,h)*0.24, P.shadowSoft, fogAmt*0.50],
        [w*0.52, h*0.12, Math.max(w,h)*0.20, P.smokeMid,   fogAmt*0.48]
      ];
      patches.forEach(([px,py,rad,col,al])=>{
        const mg = g.createRadialGradient(px, py, rad*0.05, px, py, rad);
        mg.addColorStop(0, _hexA(col, al));
        mg.addColorStop(1, _hexA(col, 0));
        g.fillStyle = mg;
        g.fillRect(0, 0, w, h);
      });
    }
    // Fine monochrome grain tile
    if(grainAmt > 0){
      const tile = _getCityGrainTile();
      if(tile){
        const pat = g.createPattern(tile, 'repeat');
        if(pat){
          g.globalAlpha = grainAmt;
          g.fillStyle = pat;
          g.fillRect(0, 0, w, h);
          g.globalAlpha = 1;
        }
      }
    }
    // Cool-slate peripheral vignette (~10-12%)
    if(vigAmt > 0){
      const vg = g.createRadialGradient(w*0.5, h*0.5, Math.min(w,h)*0.34, w*0.5, h*0.5, Math.hypot(w,h)*0.56);
      vg.addColorStop(0, _hexA(P.inkDeep, 0));
      vg.addColorStop(0.70, _hexA(P.inkDeep, vigAmt * 0.35));
      vg.addColorStop(1, _hexA(P.inkDeep, vigAmt));
      g.fillStyle = vg;
      g.fillRect(0, 0, w, h);
    }
    g.restore();
  }

  function citySubthemeStyle(){
    const P = _P();
    return {
      id: 'cityTopdown',
      name: 'City Top-Down',
      waterTop: P.waterFoam,
      waterBot: P.waterMid,
      waterDeep: P.waterDeep,
      border: P.smokeMid,
      paper: P.shadowMid,
      ink: P.ink,
      vignette: 0.11,
      fog: 0.10
    };
  }

  /* ============================================================
     36 TOP-DOWN PROCEDURAL VECTOR STAMPS (`td_*`)
     ============================================================ */

  const CITY_WATERCOLOUR_IDS = new Set([
    'td_house_gable', 'td_house_thatch', 'td_house_lshape',
    'td_sawmill', 'td_warehouse', 'td_barn',
    'td_watchtower', 'td_villa_atrium', 'td_temple',
    'td_log_pile', 'td_lumber_stack', 'td_bridge_wood',
    'td_pine_cluster', 'td_orchard', 'td_field_plowed',
    'td_bridge_steel', 'td_bridge_stone',
    'td_skyscraper', 'td_station', 'td_barge', 'td_boat',
    'td_cart', 'td_windmill', 'td_suburb_house', 'td_market_stall',
    'td_tree_cluster', 'td_log_raft', 'td_crane', 'td_pier_dock',
    'td_smoke_wisp', 'td_fountain', 'td_cliff_outcrop', 'td_boulder',
    'td_fort_bastion', 'td_factory', 'td_well'
  ]);
  const _cityWcImgs = {};
  const _cityWcWanted = {};
  const _cityWcPromises = {};
  let _cityWcRenderQueued = false;

  function _scheduleCityWcRepaint(){
    if(_cityWcRenderQueued) return;
    if(typeof requestAnimationFrame !== 'function' || typeof render !== 'function') return;
    _cityWcRenderQueued = true;
    requestAnimationFrame(() => {
      _cityWcRenderQueued = false;
      try { render(); } catch(e){}
    });
  }

  function _requestCityWcImg(key, useSmall){
    const cacheKey = useSmall ? `${key}-128` : key;
    if(_cityWcImgs[cacheKey]) return _cityWcPromises[cacheKey] || Promise.resolve(_cityWcImgs[cacheKey]);
    if(typeof Image === 'undefined') return Promise.resolve(null);
    if(_cityWcWanted[cacheKey]) return _cityWcPromises[cacheKey] || Promise.resolve(null);
    _cityWcWanted[cacheKey] = true;
    const p = new Promise(resolve => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        _cityWcImgs[cacheKey] = img;
        _scheduleCityWcRepaint();
        resolve(img);
      };
      img.onerror = () => {
        _cityWcImgs[cacheKey] = null;
        resolve(null);
      };
      img.src = `sprites/ai/${cacheKey}.png`;
    });
    _cityWcPromises[cacheKey] = p;
    return p;
  }

  function ensureCityWatercolourStamps(useSmall){
    if(typeof Image === 'undefined') return Promise.resolve([]);
    return Promise.all([...CITY_WATERCOLOUR_IDS].map(id => _requestCityWcImg(id, !!useSmall)));
  }

  function drawCityStamp(g, key, size, meta){
    if(CITY_WATERCOLOUR_IDS.has(key) && !(meta && (meta.vectorFallback === true || meta.forcePixel === true))){
      const sz = size || 64;
      const useSmall = sz <= 96;
      const cacheKey = useSmall ? `${key}-128` : key;
      const img = _cityWcImgs[cacheKey] || _cityWcImgs[key];
      if(img){
        const prevSmooth = g.imageSmoothingEnabled;
        const prevQuality = ('imageSmoothingQuality' in g) ? g.imageSmoothingQuality : undefined;
        try {
          g.imageSmoothingEnabled = true;
          if('imageSmoothingQuality' in g) g.imageSmoothingQuality = 'high';
          g.drawImage(img, -sz * 0.5, -sz * 0.5, sz, sz);
        } finally {
          g.imageSmoothingEnabled = prevSmooth;
          if(prevQuality !== undefined) g.imageSmoothingQuality = prevQuality;
        }
        return;
      }
      _requestCityWcImg(key, useSmall);
    }
    if(typeof drawCityPixelStamp === 'function' && !(meta && meta.vectorFallback === true)){
      drawCityPixelStamp(g, key, size, meta);
      return;
    }
    const P = _P();
    const s = (size || 64) * 0.5;
    const lw = Math.max(0.75, size * 0.020);
    const seed = (meta && typeof meta.seed === 'number') ? meta.seed : _hashStr(key);
    const r = _rng(seed);
    const ec = _eraColors(meta);

    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';

    switch(key){
      /* -------- BUILDINGS & ROOFS (16) -------- */
      case 'td_house_gable': {
        const w = s*1.32, h = s*0.86;
        _drawGableBlock(g, -w/2, -h/2, w, h, ec.roofLit, ec.roofDark, P.roofHi, lw, r, { dormer: r() < 0.65 });
        _chimney(g, w*0.24, -h*0.18, s*0.88, lw, P, r, false);
        break;
      }
      case 'td_house_thatch': {
        const w = s*1.24, h = s*0.84;
        const rLit = ec.era === 'contemporary' || ec.era === 'modern' ? ec.roofLit : '#8c8067';
        const rDark = ec.era === 'contemporary' || ec.era === 'modern' ? ec.roofDark : '#5c5340';
        _drawGableBlock(g, -w/2, -h/2, w, h, rLit, rDark, '#a4987e', lw, r, { thatch:true });
        _chimney(g, -w*0.26, -h*0.15, s*0.78, lw, P, r, false);
        break;
      }
      case 'td_house_lshape': {
        const mw = s*1.38, mh = s*0.66;
        _drawGableBlock(g, -mw/2, -s*0.58, mw, mh, ec.roofLit, ec.roofDark, P.roofHi, lw, r, { dormer:true });
        _drawGableBlock(g, -s*0.14, -s*0.16, s*0.66, s*0.76, ec.roofLit, ec.roofDark, P.roofHi, lw, r, {});
        _chimney(g, -s*0.42, -s*0.30, s*0.80, lw, P, r, false);
        _chimney(g, s*0.26, s*0.30, s*0.72, lw, P, r, false);
        break;
      }
      case 'td_sawmill': {
        // Sawdust yard apron underneath
        g.fillStyle = _hexA(P.dirtLight, 0.72);
        _traceInkPoly(g, [[-s*0.92,-s*0.58],[s*0.94,-s*0.50],[s*0.88,s*0.76],[-s*0.86,s*0.68]], r, lw*1.2, true);
        g.fill();
        // Waterwheel / log chute rail on right flank
        g.fillStyle = P.woodShadow;
        g.fillRect(s*0.42, -s*0.72, s*0.22, s*1.32);
        g.strokeStyle = P.ink; g.lineWidth = lw*0.7; g.strokeRect(s*0.42, -s*0.72, s*0.22, s*1.32);
        // Side stacked plank shed roof
        _drawGableBlock(g, -s*0.80, s*0.08, s*0.62, s*0.46, P.woodLight, P.woodShadow, P.woodHi, lw*0.9, r, {});
        // Main long open-beam sawmill hall
        _drawGableBlock(g, -s*0.78, -s*0.52, s*1.32, s*0.72, ec.roofLit, ec.roofDark, P.roofHi, lw, r, {});
        // Open timber frame bay cut-out + saw deck
        g.fillStyle = P.woodShadow;
        g.fillRect(-s*0.52, s*0.20, s*0.56, s*0.18);
        // Fresh logs queued outside
        _drawLog(g, -s*0.14, s*0.46, s*0.38, s*0.46, s*0.075, lw*0.8, r, P);
        _drawLog(g, -s*0.10, s*0.60, s*0.36, s*0.60, s*0.070, lw*0.8, r, P);
        _chimney(g, -s*0.44, -s*0.24, s*0.92, lw, P, r, true);
        break;
      }
      case 'td_warehouse': {
        const w = s*1.58, h = s*0.76;
        // Loading bay concrete/plank apron
        g.fillStyle = _hexA(P.dirtMid, 0.72);
        g.fillRect(-w*0.52, h*0.38, w*1.04, s*0.18);
        _drawHipRoof(g, -w/2, -h/2 - s*0.04, w, h, ec.roofLit, ec.roofDark, P.roofHi, lw, r, 0.24);
        // Skylight / ventilation cupola along spine
        g.fillStyle = P.cliffLight;
        g.fillRect(-w*0.26, -s*0.14, w*0.52, s*0.18);
        g.strokeStyle = P.ink; g.lineWidth = lw*0.7;
        g.strokeRect(-w*0.26, -s*0.14, w*0.52, s*0.18);
        // Cargo crates on loading edge
        for(let i=0;i<3;i++){
          const bx = -w*0.36 + i*s*0.24;
          g.fillStyle = P.woodLight; g.fillRect(bx, h*0.36, s*0.13, s*0.11);
          g.strokeStyle = P.ink; g.lineWidth = lw*0.5; g.strokeRect(bx, h*0.36, s*0.13, s*0.11);
        }
        break;
      }
      case 'td_barn': {
        const w = s*1.36, h = s*0.94;
        _drawGableBlock(g, -w/2, -h/2, w, h, ec.roofAlt === '#36343d' ? '#6d574a' : ec.roofLit, ec.roofDark, P.roofHi, lw, r, { dormer:false });
        // Gambrel secondary ridge lines
        g.strokeStyle = _hexA(P.ink, 0.45); g.lineWidth = lw*0.6;
        g.beginPath();
        g.moveTo(-w/2, -h*0.24); g.lineTo(w/2, -h*0.24);
        g.moveTo(-w/2,  h*0.24); g.lineTo(w/2,  h*0.24);
        g.stroke();
        // Central hayloft dormer
        _drawGableBlock(g, -s*0.20, -s*0.18, s*0.40, s*0.36, P.roofLight, P.roofMid, P.roofHi, lw*0.75, r, { shadow:s*0.05 });
        break;
      }
      case 'td_watchtower': {
        // Dramatic long hilltop shadow SE
        const rBase = s*0.54;
        g.fillStyle = _hexA(P.inkDeep, 0.48);
        g.beginPath();
        g.moveTo(rBase*0.6, -rBase*0.5);
        g.lineTo(rBase*2.05, rBase*1.05);
        g.lineTo(rBase*1.0, rBase*2.05);
        g.lineTo(-rBase*0.5, rBase*0.6);
        g.closePath(); g.fill();
        // Stone plinth & octagonal parapet
        const sq = _rectPts(-rBase, -rBase, rBase*2, rBase*2);
        g.fillStyle = P.cliffMid;
        _traceInkPoly(g, sq, r, lw*0.6, true); g.fill();
        g.strokeStyle = P.ink; g.lineWidth = lw*1.05; g.stroke();
        // Corner merlons / crenels
        const ms = s*0.17;
        [[-rBase,-rBase],[rBase-ms,-rBase],[-rBase,rBase-ms],[rBase-ms,rBase-ms],
         [-ms/2,-rBase],[-ms/2,rBase-ms],[-rBase,-ms/2],[rBase-ms,-ms/2]].forEach(([mx,my])=>{
          g.fillStyle = mx < 0 && my < 0 ? P.cliffHi : P.cliffLight;
          g.fillRect(mx, my, ms, ms);
          g.strokeStyle = P.ink; g.lineWidth = lw*0.55; g.strokeRect(mx, my, ms, ms);
        });
        // Pyramidal timber roof cap (4 directional lit triangles)
        const ir = s*0.38;
        const cap = [
          { p:[[-ir,-ir],[ir,-ir],[0,0]], c:ec.roofLit },
          { p:[[-ir,-ir],[0,0],[-ir,ir]], c:_shadeHex(ec.roofLit,-0.08) },
          { p:[[ir,-ir],[ir,ir],[0,0]],   c:ec.roofDark },
          { p:[[-ir,ir],[0,0],[ir,ir]],   c:_shadeHex(ec.roofDark,-0.12) }
        ];
        cap.forEach(f=>{
          g.fillStyle = f.c;
          g.beginPath(); f.p.forEach((pt,i)=>i?g.lineTo(pt[0],pt[1]):g.moveTo(pt[0],pt[1])); g.closePath();
          g.fill(); g.strokeStyle = P.ink; g.lineWidth = lw*0.75; g.stroke();
        });
        g.fillStyle = P.roofHi;
        g.beginPath(); g.arc(0, 0, Math.max(1.2, s*0.07), 0, Math.PI*2); g.fill();
        break;
      }
      case 'td_villa_atrium': {
        const w = s*1.46, h = s*1.32, wing = s*0.34;
        const vrLit = ec.era === 'frontier' ? '#8c6452' : ec.roofLit;
        const vrDark = ec.era === 'frontier' ? '#5e4236' : ec.roofDark;
        _drawCastShadow(g, _rectPts(-w/2,-h/2,w,h), s*0.22, s*0.28, 0.40);
        // Perimeter wings around open courtyard
        g.fillStyle = ec.wallLit; g.fillRect(-w/2, -h/2, w, h);
        // Inner courtyard & slate impluvium pool
        g.fillStyle = P.dirtLight; g.fillRect(-w/2+wing, -h/2+wing, w-wing*2, h-wing*2);
        g.fillStyle = P.waterShallow; g.fillRect(-s*0.24, -s*0.18, s*0.48, s*0.36);
        g.strokeStyle = P.cliffLight; g.lineWidth = lw*0.7; g.strokeRect(-s*0.24, -s*0.18, s*0.48, s*0.36);
        // 4 wing roofs with clay tile lines
        _drawGableBlock(g, -w/2, -h/2, w, wing, vrLit, vrDark, P.roofHi, lw*0.8, r, { shadow:s*0.04 });
        _drawGableBlock(g, -w/2,  h/2-wing, w, wing, vrLit, vrDark, P.roofHi, lw*0.8, r, { shadow:s*0.04 });
        _drawGableBlock(g, -w/2, -h/2+wing, wing, h-wing*2, vrLit, vrDark, P.roofHi, lw*0.8, r, { shadow:s*0.04 });
        _drawGableBlock(g,  w/2-wing, -h/2+wing, wing, h-wing*2, vrLit, vrDark, P.roofHi, lw*0.8, r, { shadow:s*0.04 });
        // Tiny courtyard cypress tufts
        _drawOliveTree(g, -s*0.28, -s*0.22, s*0.08, r, P, lw*0.5);
        _drawOliveTree(g,  s*0.28,  s*0.22, s*0.08, r, P, lw*0.5);
        break;
      }
      case 'td_temple': {
        // Stepped stone podium
        const pw = s*1.44, ph = s*1.04;
        _drawCastShadow(g, _rectPts(-pw/2,-ph/2,pw,ph), s*0.28, s*0.34, 0.44);
        g.fillStyle = P.cliffLight; g.fillRect(-pw/2, -ph/2, pw, ph);
        g.strokeStyle = P.ink; g.lineWidth = lw; g.strokeRect(-pw/2, -ph/2, pw, ph);
        g.fillStyle = P.cliffHi; g.fillRect(-pw*0.44, -ph*0.44, pw*0.88, ph*0.88);
        g.strokeRect(-pw*0.44, -ph*0.44, pw*0.88, ph*0.88);
        // Column tops flanking pediment
        for(let i=-3;i<=3;i++){
          g.fillStyle = P.roofHi;
          g.beginPath(); g.arc(i*s*0.18, -ph*0.42, s*0.055, 0, Math.PI*2); g.fill();
          g.strokeStyle = P.ink; g.lineWidth = lw*0.45; g.stroke();
          g.beginPath(); g.arc(i*s*0.18,  ph*0.42, s*0.055, 0, Math.PI*2); g.fill(); g.stroke();
        }
        // Main roof ridge with ribbed marble/slate tiles
        const trLit = ec.era === 'classical' || ec.era === 'renaissance' ? '#9e725c' : P.roofLight;
        const trDark = ec.era === 'classical' || ec.era === 'renaissance' ? '#6c4939' : P.roofMid;
        _drawGableBlock(g, -pw*0.39, -ph*0.36, pw*0.78, ph*0.72, trLit, trDark, P.roofHi, lw, r, { shadow:s*0.08 });
        break;
      }
      case 'td_fort_bastion': {
        // Star/angled masonry bastion with earthen rampart
        const pts = [[-s*0.72,-s*0.72],[s*0.26,-s*0.72],[s*0.78,0],[s*0.26,s*0.72],[-s*0.72,s*0.72],[-s*0.44,0]];
        _drawCastShadow(g, pts, s*0.28, s*0.32, 0.48);
        // Outer stone scarp
        g.fillStyle = P.cliffMid;
        _traceInkPoly(g, pts, r, lw*0.5, true); g.fill();
        g.strokeStyle = P.ink; g.lineWidth = lw*1.2; g.stroke();
        // Parapet wall-walk
        const inner = pts.map(([x,y])=>[x*0.74-s*0.03, y*0.74]);
        g.fillStyle = P.cliffLight;
        _traceInkPoly(g, inner, r, lw*0.4, true); g.fill();
        g.strokeStyle = P.ink; g.lineWidth = lw*0.8; g.stroke();
        // Turf terreplein inside
        const core = pts.map(([x,y])=>[x*0.48-s*0.05, y*0.48]);
        g.fillStyle = P.grassMid;
        _traceInkPoly(g, core, r, lw*0.3, true); g.fill();
        // Small guardhouse inside bastion
        _drawGableBlock(g, -s*0.24, -s*0.16, s*0.38, s*0.32, ec.roofLit, ec.roofDark, P.roofHi, lw*0.75, r, { shadow:s*0.06 });
        // Corner cannon embrasure ticks
        [[-s*0.55,-s*0.60],[s*0.12,-s*0.60],[s*0.56,0],[s*0.12,s*0.60]].forEach(([ex,ey])=>{
          g.fillStyle = P.inkDeep; g.beginPath(); g.arc(ex, ey, s*0.055, 0, Math.PI*2); g.fill();
        });
        break;
      }
      case 'td_factory': {
        const w = s*1.58, h = s*1.08;
        _drawCastShadow(g, _rectPts(-w/2,-h/2,w,h), s*0.26, s*0.32, 0.44);
        // Brick/concrete shell base
        g.fillStyle = ec.era === 'contemporary' ? '#58606b' : '#635048';
        g.fillRect(-w/2, -h/2, w, h);
        // Sawtooth north-light roof bays (4 alternating slate/glass strips)
        const bays = 4, bw = w / bays;
        for(let i=0;i<bays;i++){
          const bx = -w/2 + i*bw;
          g.fillStyle = '#536270'; // skylight NW face
          g.fillRect(bx, -h/2, bw*0.42, h);
          g.fillStyle = ec.roofDark; // shaded SE roof slope
          g.fillRect(bx+bw*0.42, -h/2, bw*0.58, h);
          g.strokeStyle = P.ink; g.lineWidth = lw*0.75;
          g.beginPath(); g.moveTo(bx+bw*0.42, -h/2); g.lineTo(bx+bw*0.42, h/2); g.stroke();
          g.beginPath(); g.moveTo(bx, -h/2); g.lineTo(bx, h/2); g.stroke();
        }
        g.strokeStyle = P.ink; g.lineWidth = lw*1.05; g.strokeRect(-w/2, -h/2, w, h);
        // Twin tall industrial smokestacks with long shadows + drifting plumes
        [[-w*0.34, -h*0.30], [-w*0.14, -h*0.30]].forEach(([sx, sy])=>{
          g.fillStyle = _hexA(P.inkDeep, 0.40);
          g.beginPath(); g.moveTo(sx, sy-s*0.10); g.lineTo(sx+s*0.62, sy+s*0.62); g.lineTo(sx+s*0.46, sy+s*0.74); g.lineTo(sx-s*0.10, sy); g.closePath(); g.fill();
          g.fillStyle = P.cliffMid;
          g.beginPath(); g.arc(sx, sy, s*0.11, 0, Math.PI*2); g.fill();
          g.strokeStyle = P.ink; g.lineWidth = lw*0.75; g.stroke();
          g.fillStyle = P.inkDeep;
          g.beginPath(); g.arc(sx, sy, s*0.055, 0, Math.PI*2); g.fill();
          _drawSmokePlume(g, sx, sy, s*0.92, r, 0.48);
        });
        break;
      }
      case 'td_station': {
        // Flanking rail track bed underneath
        drawCityDirtRoad(g, [[-s*0.98, s*0.44],[s*0.98, s*0.44]], s*0.26, { surface:'rail', seed:seed+3 });
        // Passenger platform slab
        g.fillStyle = P.cliffLight;
        g.fillRect(-s*0.86, s*0.12, s*1.72, s*0.22);
        g.strokeStyle = P.ink; g.lineWidth = lw*0.75;
        g.strokeRect(-s*0.86, s*0.12, s*1.72, s*0.22);
        // Canopy awning over platform
        _drawGableBlock(g, -s*0.82, -s*0.02, s*1.64, s*0.24, '#5a6370', P.roofSlateDark, P.roofHi, lw*0.75, r, { shadow:s*0.06 });
        // Main station house behind platform
        _drawGableBlock(g, -s*0.64, -s*0.58, s*1.28, s*0.58, ec.roofLit, ec.roofDark, P.roofHi, lw, r, { dormer:true });
        // Central clock tower cupola
        _drawHipRoof(g, -s*0.18, -s*0.46, s*0.36, s*0.36, P.roofHi, ec.roofDark, P.roofHi, lw*0.75, r, 0.36);
        break;
      }
      case 'td_skyscraper': {
        // Very long directional architectural shadow SE
        const w = s*1.08, h = s*0.96;
        g.fillStyle = _hexA(P.inkDeep, 0.42);
        g.beginPath();
        g.moveTo(w/2, -h/2); g.lineTo(w/2+s*0.95, -h/2+s*1.08);
        g.lineTo(-w/2+s*0.95, h/2+s*1.08); g.lineTo(-w/2, h/2);
        g.closePath(); g.fill();
        // Base podium tier
        g.fillStyle = ec.era === 'contemporary' ? '#495463' : '#555861';
        g.fillRect(-w/2, -h/2, w, h);
        g.strokeStyle = P.ink; g.lineWidth = lw*1.1; g.strokeRect(-w/2, -h/2, w, h);
        // Setback mid tier
        const w2 = w*0.76, h2 = h*0.74;
        g.fillStyle = ec.era === 'contemporary' ? '#617082' : '#6c707a';
        g.fillRect(-w2/2, -h2/2, w2, h2);
        // Reflective glass strip highlights NW
        g.strokeStyle = _hexA('#c8d4e0', 0.48); g.lineWidth = lw*0.9;
        g.beginPath(); g.moveTo(-w2/2+lw, h2/2-lw); g.lineTo(-w2/2+lw, -h2/2+lw); g.lineTo(w2/2-lw, -h2/2+lw); g.stroke();
        g.strokeStyle = P.ink; g.lineWidth = lw*0.9; g.strokeRect(-w2/2, -h2/2, w2, h2);
        // Inner mechanical penthouse + HVAC units
        g.fillStyle = P.cliffMid;
        g.fillRect(-w*0.20, -h*0.18, w*0.40, h*0.36);
        g.strokeStyle = P.ink; g.lineWidth = lw*0.7; g.strokeRect(-w*0.20, -h*0.18, w*0.40, h*0.36);
        g.fillStyle = P.roofHi;
        g.beginPath(); g.arc(w*0.09, 0, s*0.075, 0, Math.PI*2); g.fill();
        g.strokeStyle = P.ink; g.lineWidth = lw*0.45; g.stroke();
        // Subtle helipad "H" ring on contemporary roofs
        if(ec.era === 'contemporary' || r() < 0.45){
          g.strokeStyle = _hexA(P.roofHi, 0.55); g.lineWidth = lw*0.5;
          g.beginPath(); g.arc(-w*0.25, h*0.24, s*0.085, 0, Math.PI*2); g.stroke();
        }
        break;
      }
      case 'td_suburb_house': {
        // Yard lawn pad & driveway
        g.fillStyle = _hexA(P.grassMid, 0.65);
        g.fillRect(-s*0.80, -s*0.66, s*1.60, s*1.32);
        g.fillStyle = P.cliffLight;
        g.fillRect(s*0.14, s*0.22, s*0.38, s*0.42);
        // Low garden hedge border
        g.strokeStyle = P.orchardShadow; g.lineWidth = lw*2.0;
        g.strokeRect(-s*0.78, -s*0.64, s*1.56, s*1.28);
        // Main hip-roof house + garage wing
        _drawHipRoof(g, -s*0.62, -s*0.44, s*0.92, s*0.76, ec.roofLit, ec.roofDark, P.roofHi, lw*0.9, r, 0.28);
        _drawGableBlock(g, s*0.10, -s*0.18, s*0.44, s*0.46, _shadeHex(ec.roofLit,-0.04), ec.roofDark, P.roofHi, lw*0.8, r, { shadow:s*0.08 });
        _drawOliveTree(g, -s*0.50, s*0.38, s*0.16, r, P, lw*0.55);
        break;
      }
      case 'td_market_stall': {
        // 3 clustered angled market canopies with crates
        const stalls = [
          { x:-s*0.36, y:-s*0.22, w:s*0.66, h:s*0.36, a:-0.12, c1:'#968a73', c2:'#6a5f4d' },
          { x: s*0.24, y: s*0.16, w:s*0.64, h:s*0.34, a: 0.14, c1:'#846658', c2:'#594339' },
          { x:-s*0.16, y: s*0.38, w:s*0.52, h:s*0.28, a:-0.05, c1:'#67717b', c2:'#454c54' }
        ];
        stalls.forEach(st=>{
          g.save(); g.translate(st.x, st.y); g.rotate(st.a);
          _drawCastShadow(g, _rectPts(-st.w/2,-st.h/2,st.w,st.h), s*0.08, s*0.10, 0.34);
          g.fillStyle = st.c1; g.fillRect(-st.w/2, -st.h/2, st.w, st.h/2);
          g.fillStyle = st.c2; g.fillRect(-st.w/2, 0, st.w, st.h/2);
          // Striped awning seams
          g.strokeStyle = _hexA(P.inkWarm, 0.30); g.lineWidth = lw*0.45;
          for(let sx=-st.w/2+st.w*0.2; sx<st.w/2; sx+=st.w*0.2){
            g.beginPath(); g.moveTo(sx,-st.h/2); g.lineTo(sx,st.h/2); g.stroke();
          }
          g.strokeStyle = P.ink; g.lineWidth = lw*0.75; g.strokeRect(-st.w/2, -st.h/2, st.w, st.h);
          g.restore();
        });
        break;
      }
      case 'td_windmill': {
        const rad = s*0.34;
        // Sail shadows on ground
        g.save();
        g.translate(s*0.16, s*0.18); g.rotate(0.45);
        g.strokeStyle = _hexA(P.inkDeep, 0.32); g.lineWidth = s*0.09;
        g.beginPath(); g.moveTo(-s*0.78,0); g.lineTo(s*0.78,0); g.moveTo(0,-s*0.78); g.lineTo(0,s*0.78); g.stroke();
        g.restore();
        // Round stone base tower
        g.fillStyle = P.cliffMid; g.beginPath(); g.arc(0,0,rad*1.12,0,Math.PI*2); g.fill();
        g.strokeStyle = P.ink; g.lineWidth = lw; g.stroke();
        g.fillStyle = P.cliffLight; g.beginPath(); g.arc(-rad*0.08,-rad*0.08,rad*0.86,0,Math.PI*2); g.fill();
        g.fillStyle = ec.roofDark; g.beginPath(); g.arc(0,0,rad*0.64,0,Math.PI*2); g.fill();
        g.strokeStyle = P.ink; g.lineWidth = lw*0.8; g.stroke();
        // Four slatted canvas sails
        g.save();
        g.rotate(0.45 + (r()-0.5)*0.4);
        for(let i=0;i<4;i++){
          g.rotate(Math.PI/2);
          g.fillStyle = _hexA(P.roofHi, 0.88);
          g.fillRect(s*0.06, -s*0.16, s*0.78, s*0.16);
          g.strokeStyle = P.inkWarm; g.lineWidth = lw*0.48;
          for(let k=1;k<=4;k++){
            g.beginPath(); g.moveTo(s*0.06 + s*0.78*(k/5), -s*0.16); g.lineTo(s*0.06 + s*0.78*(k/5), 0); g.stroke();
          }
          g.strokeStyle = P.ink; g.lineWidth = lw*0.75;
          g.strokeRect(s*0.06, -s*0.16, s*0.78, s*0.16);
          g.beginPath(); g.moveTo(0,0); g.lineTo(s*0.86,0); g.stroke();
        }
        g.fillStyle = P.woodShadow; g.beginPath(); g.arc(0,0,s*0.09,0,Math.PI*2); g.fill();
        g.strokeStyle = P.ink; g.lineWidth = lw*0.7; g.stroke();
        g.restore();
        break;
      }

      /* -------- INDUSTRY / WATER / TRANSPORT (11) -------- */
      case 'td_log_pile': {
        // Dark timber heap shadow
        g.fillStyle = _hexA(P.inkDeep, 0.42);
        g.beginPath(); g.ellipse(s*0.10, s*0.14, s*0.82, s*0.56, 0.15, 0, Math.PI*2); g.fill();
        const logs = [
          [-0.78,-0.28, 0.68,-0.32, 0.085],
          [-0.72,-0.10, 0.74,-0.08, 0.090],
          [-0.64, 0.10, 0.78, 0.04, 0.082],
          [-0.74, 0.28, 0.62, 0.26, 0.088],
          [-0.56,-0.20, 0.66,-0.02, 0.085],
          [-0.48, 0.04, 0.56,-0.22, 0.082],
          [-0.52, 0.22, 0.60, 0.16, 0.085],
          [-0.36,-0.10, 0.44,-0.06, 0.092]
        ];
        logs.forEach(([x1,y1,x2,y2,rl])=>{
          _drawLog(g, s*(x1+(r()-0.5)*0.08), s*(y1+(r()-0.5)*0.08), s*(x2+(r()-0.5)*0.08), s*(y2+(r()-0.5)*0.08), s*rl, lw, r, P);
        });
        break;
      }
      case 'td_lumber_stack': {
        // Neat yard grid of sawn plank bundles (straight from image.png sawmill yard!)
        const stacks = [
          [-0.72,-0.52, 0.62, 0.34], [0.06,-0.52, 0.66, 0.34],
          [-0.72,-0.06, 0.62, 0.32], [0.06,-0.06, 0.66, 0.32],
          [-0.72, 0.36, 0.62, 0.26], [0.06, 0.36, 0.66, 0.26]
        ];
        stacks.forEach(([bx,by,bw,bh])=>{
          const x=s*bx, y=s*by, w=s*bw, h=s*bh;
          _drawCastShadow(g, _rectPts(x,y,w,h), s*0.08, s*0.09, 0.36);
          g.fillStyle = P.woodLight; g.fillRect(x, y, w, h);
          g.fillStyle = _hexA(P.woodHi, 0.35); g.fillRect(x, y, w, h*0.35);
          // Individual plank joints
          g.strokeStyle = _hexA(P.inkWarm, 0.45); g.lineWidth = lw*0.42;
          for(let py=y+h*0.2; py<y+h; py+=h*0.2){
            g.beginPath(); g.moveTo(x, py); g.lineTo(x+w, py); g.stroke();
          }
          // Cross tie straps
          g.strokeStyle = P.woodShadow; g.lineWidth = lw*0.65;
          g.beginPath(); g.moveTo(x+w*0.24, y); g.lineTo(x+w*0.24, y+h); g.moveTo(x+w*0.76, y); g.lineTo(x+w*0.76, y+h); g.stroke();
          g.strokeStyle = P.ink; g.lineWidth = lw*0.75; g.strokeRect(x, y, w, h);
        });
        break;
      }
      case 'td_log_raft': {
        // Subtle water ripple ring
        g.strokeStyle = _hexA(P.waterFoam, 0.65); g.lineWidth = lw*0.7;
        g.beginPath(); g.ellipse(0, 0, s*0.88, s*0.50, 0, 0, Math.PI*2); g.stroke();
        // Parallel chained floating logs
        const count = 6;
        for(let i=0;i<count;i++){
          const yy = -s*0.34 + i*(s*0.68/(count-1));
          const xPad = Math.abs(i - 2.5) * s * 0.05;
          _drawLog(g, -s*0.74 + xPad, yy, s*0.74 - xPad, yy, s*0.068, lw*0.85, r, P);
        }
        // Cross lashings
        g.strokeStyle = P.inkWarm; g.lineWidth = lw*0.95;
        g.beginPath();
        g.moveTo(-s*0.36, -s*0.40); g.lineTo(-s*0.36, s*0.40);
        g.moveTo( s*0.36, -s*0.40); g.lineTo( s*0.36, s*0.40);
        g.stroke();
        break;
      }
      case 'td_crane': {
        // Base timber turntable platform
        _drawCastShadow(g, _rectPts(-s*0.32,-s*0.32,s*0.64,s*0.64), s*0.14, s*0.18, 0.40);
        g.fillStyle = P.woodMid; g.fillRect(-s*0.32, -s*0.32, s*0.64, s*0.64);
        g.strokeStyle = P.ink; g.lineWidth = lw*0.9; g.strokeRect(-s*0.32, -s*0.32, s*0.64, s*0.64);
        // Boom arm shadow projecting SE
        g.strokeStyle = _hexA(P.inkDeep, 0.36); g.lineWidth = lw*2.2;
        g.beginPath(); g.moveTo(s*0.10, s*0.12); g.lineTo(s*0.88, s*0.58); g.stroke();
        // Truss jib boom reaching out
        g.save(); g.rotate(-0.48);
        g.strokeStyle = P.woodHi; g.lineWidth = lw*1.4;
        g.beginPath(); g.moveTo(-s*0.36, -s*0.09); g.lineTo(s*0.84, 0); g.lineTo(-s*0.36, s*0.09); g.closePath(); g.stroke();
        g.strokeStyle = P.ink; g.lineWidth = lw*0.75; g.stroke();
        // Diagonal bracing
        g.beginPath();
        for(let bx=-s*0.20; bx<s*0.65; bx+=s*0.22){
          const half = s*0.09*(1 - (bx+s*0.36)/(s*1.2));
          g.moveTo(bx,-half); g.lineTo(bx+s*0.14, half*0.7);
        }
        g.stroke();
        // Counterweight crate
        g.fillStyle = P.cliffMid; g.fillRect(-s*0.48, -s*0.16, s*0.22, s*0.32);
        g.strokeStyle = P.ink; g.strokeRect(-s*0.48, -s*0.16, s*0.22, s*0.32);
        // Hook tip
        g.fillStyle = P.ink; g.beginPath(); g.arc(s*0.84, 0, s*0.055, 0, Math.PI*2); g.fill();
        g.restore();
        break;
      }
      case 'td_pier_dock': {
        // Water shadow beneath jetty
        g.fillStyle = _hexA(P.inkDeep, 0.42);
        g.fillRect(-s*0.82, -s*0.22, s*1.72, s*0.56);
        // Main plank deck
        g.fillStyle = P.woodLight;
        g.fillRect(-s*0.84, -s*0.26, s*1.68, s*0.52);
        // Transverse deck boards
        g.strokeStyle = _hexA(P.inkWarm, 0.48); g.lineWidth = lw*0.46;
        for(let px=-s*0.76; px<=s*0.80; px+=s*0.11){
          g.beginPath(); g.moveTo(px, -s*0.26); g.lineTo(px, s*0.26); g.stroke();
        }
        // Stringer side beams
        g.strokeStyle = P.ink; g.lineWidth = lw*0.95;
        g.strokeRect(-s*0.84, -s*0.26, s*1.68, s*0.52);
        // Mooring pilings protruding slightly outside deck
        [[-0.78,-0.28],[-0.26,-0.28],[0.26,-0.28],[0.78,-0.28],
         [-0.78, 0.28],[-0.26, 0.28],[0.26, 0.28],[0.78, 0.28]].forEach(([px,py])=>{
          g.fillStyle = P.woodShadow;
          g.beginPath(); g.arc(s*px, s*py, s*0.068, 0, Math.PI*2); g.fill();
          g.strokeStyle = P.ink; g.lineWidth = lw*0.6; g.stroke();
          g.fillStyle = P.woodHi;
          g.beginPath(); g.arc(s*px - s*0.015, s*py - s*0.015, s*0.025, 0, Math.PI*2); g.fill();
        });
        // Coiled mooring rope on dock end
        g.strokeStyle = P.dirtHi; g.lineWidth = lw*0.55;
        g.beginPath(); g.arc(s*0.56, 0, s*0.08, 0, Math.PI*2); g.stroke();
        g.beginPath(); g.arc(s*0.56, 0, s*0.04, 0, Math.PI*2); g.stroke();
        break;
      }
      case 'td_barge': {
        // V-shaped soft water wake
        g.strokeStyle = _hexA(P.roofHi, 0.34); g.lineWidth = lw*0.9;
        g.beginPath();
        g.moveTo(-s*0.96, -s*0.32); g.quadraticCurveTo(-s*0.68, -s*0.18, -s*0.50, -s*0.16);
        g.moveTo(-s*0.96,  s*0.32); g.quadraticCurveTo(-s*0.68,  s*0.18, -s*0.50,  s*0.16);
        g.stroke();
        // Hull shadow in river
        const hull = [[-s*0.64,-s*0.24],[s*0.54,-s*0.24],[s*0.76,0],[s*0.54,s*0.24],[-s*0.64,s*0.24],[-s*0.74,0]];
        _drawCastShadow(g, hull, s*0.07, s*0.10, 0.42);
        g.fillStyle = P.woodShadow;
        _traceInkPoly(g, hull, r, lw*0.3, true); g.fill();
        g.strokeStyle = P.ink; g.lineWidth = lw*1.0; g.stroke();
        // Inner deck
        g.fillStyle = P.woodMid;
        g.fillRect(-s*0.54, -s*0.17, s*1.00, s*0.34);
        // Stacked timber/cargo on deck
        _drawLog(g, -s*0.42, -s*0.08, s*0.26, -s*0.08, s*0.055, lw*0.7, r, P);
        _drawLog(g, -s*0.40,  s*0.06, s*0.28,  s*0.06, s*0.055, lw*0.7, r, P);
        // Stern steering oar
        g.strokeStyle = P.woodHi; g.lineWidth = lw*0.8;
        g.beginPath(); g.moveTo(-s*0.64, 0); g.lineTo(-s*0.92, s*0.08); g.stroke();
        break;
      }
      case 'td_boat': {
        // Gentle river wake ripples
        g.strokeStyle = _hexA(P.roofHi, 0.38); g.lineWidth = lw*0.75;
        g.beginPath();
        g.moveTo(-s*0.84, -s*0.22); g.lineTo(-s*0.46, -s*0.08);
        g.moveTo(-s*0.84,  s*0.22); g.lineTo(-s*0.46,  s*0.08);
        g.stroke();
        g.fillStyle = _hexA(P.inkDeep, 0.36);
        g.beginPath(); g.ellipse(s*0.06, s*0.09, s*0.58, s*0.20, 0, 0, Math.PI*2); g.fill();
        // Double-ended slender skiff hull
        g.fillStyle = P.woodMid;
        g.beginPath();
        g.moveTo(-s*0.58, 0);
        g.quadraticCurveTo(0, -s*0.25, s*0.62, 0);
        g.quadraticCurveTo(0,  s*0.25, -s*0.58, 0);
        g.fill();
        g.strokeStyle = P.ink; g.lineWidth = lw*0.95; g.stroke();
        // Inside bilge
        g.fillStyle = P.woodShadow;
        g.beginPath();
        g.moveTo(-s*0.44, 0);
        g.quadraticCurveTo(0, -s*0.16, s*0.46, 0);
        g.quadraticCurveTo(0,  s*0.16, -s*0.44, 0);
        g.fill();
        // Bench thwarts
        g.strokeStyle = P.woodHi; g.lineWidth = lw*0.85;
        g.beginPath();
        g.moveTo(-s*0.20, -s*0.12); g.lineTo(-s*0.20, s*0.12);
        g.moveTo( s*0.14, -s*0.13); g.lineTo( s*0.14, s*0.13);
        g.stroke();
        // Pair of oars resting
        g.strokeStyle = P.dirtHi; g.lineWidth = lw*0.5;
        g.beginPath();
        g.moveTo(-s*0.05, -s*0.12); g.lineTo(-s*0.30, -s*0.32);
        g.moveTo(-s*0.05,  s*0.12); g.lineTo(-s*0.30,  s*0.32);
        g.stroke();
        break;
      }
      case 'td_cart': {
        _drawCastShadow(g, _rectPts(-s*0.44,-s*0.24,s*0.88,s*0.48), s*0.07, s*0.09, 0.36);
        // Pulling shafts forward
        g.strokeStyle = P.woodShadow; g.lineWidth = lw*0.8;
        g.beginPath(); g.moveTo(s*0.36,-s*0.14); g.lineTo(s*0.76,-s*0.12); g.moveTo(s*0.36,s*0.14); g.lineTo(s*0.76,s*0.12); g.stroke();
        // Wheels sticking slightly out sides
        g.fillStyle = P.inkWarm;
        [[-s*0.06,-s*0.28],[-s*0.06,s*0.22]].forEach(([wx,wy])=>{
          g.fillRect(wx, wy, s*0.26, s*0.07);
        });
        // Timber wagon bed
        g.fillStyle = P.woodLight; g.fillRect(-s*0.44, -s*0.22, s*0.80, s*0.44);
        g.strokeStyle = P.ink; g.lineWidth = lw*0.8; g.strokeRect(-s*0.44, -s*0.22, s*0.80, s*0.44);
        // Cargo sacks / tarp roll
        g.fillStyle = P.dirtHi;
        g.beginPath(); g.ellipse(-s*0.12, -s*0.05, s*0.22, s*0.11, 0.1, 0, Math.PI*2); g.fill();
        g.strokeStyle = P.inkWarm; g.lineWidth = lw*0.5; g.stroke();
        g.fillStyle = P.roofWarm;
        g.beginPath(); g.ellipse(s*0.10, s*0.07, s*0.18, s*0.09, -0.2, 0, Math.PI*2); g.fill(); g.stroke();
        break;
      }
      case 'td_bridge_wood': {
        // Gorge shadow under bridge span
        g.fillStyle = _hexA(P.inkDeep, 0.48);
        g.fillRect(-s*0.88, -s*0.22, s*1.76, s*0.64);
        // Planked bridge deck
        g.fillStyle = P.woodLight;
        g.fillRect(-s*0.92, -s*0.28, s*1.84, s*0.56);
        g.strokeStyle = _hexA(P.inkWarm, 0.50); g.lineWidth = lw*0.45;
        for(let px=-s*0.84; px<=s*0.86; px+=s*0.10){
          g.beginPath(); g.moveTo(px,-s*0.28); g.lineTo(px,s*0.28); g.stroke();
        }
        // Timber abutment embankments at ends
        g.fillStyle = P.cliffMid;
        g.fillRect(-s*0.96, -s*0.36, s*0.18, s*0.72);
        g.fillRect( s*0.78, -s*0.36, s*0.18, s*0.72);
        // Heavy side guardrails & posts
        g.strokeStyle = P.woodShadow; g.lineWidth = lw*1.7;
        g.beginPath(); g.moveTo(-s*0.92,-s*0.28); g.lineTo(s*0.92,-s*0.28); g.moveTo(-s*0.92,s*0.28); g.lineTo(s*0.92,s*0.28); g.stroke();
        g.strokeStyle = P.ink; g.lineWidth = lw*0.8;
        g.strokeRect(-s*0.92, -s*0.28, s*1.84, s*0.56);
        break;
      }
      case 'td_bridge_stone': {
        g.fillStyle = _hexA(P.inkDeep, 0.48);
        g.fillRect(-s*0.92, -s*0.26, s*1.84, s*0.74);
        // Cutwater triangular stone piers poking N & S
        [-s*0.34, s*0.34].forEach(px=>{
          g.fillStyle = P.cliffLight;
          g.beginPath(); g.moveTo(px-s*0.10,-s*0.34); g.lineTo(px,-s*0.52); g.lineTo(px+s*0.10,-s*0.34); g.closePath(); g.fill();
          g.strokeStyle = P.ink; g.lineWidth = lw*0.7; g.stroke();
          g.fillStyle = P.cliffMid;
          g.beginPath(); g.moveTo(px-s*0.10, s*0.34); g.lineTo(px, s*0.52); g.lineTo(px+s*0.10, s*0.34); g.closePath(); g.fill(); g.stroke();
        });
        // Cobbled stone deck
        g.fillStyle = P.dirtLight; g.fillRect(-s*0.94, -s*0.32, s*1.88, s*0.64);
        // Heavy ashlar parapets
        g.fillStyle = P.cliffHi; g.fillRect(-s*0.94, -s*0.34, s*1.88, s*0.12);
        g.fillStyle = P.cliffMid; g.fillRect(-s*0.94,  s*0.22, s*1.88, s*0.12);
        g.strokeStyle = P.ink; g.lineWidth = lw*0.9;
        g.strokeRect(-s*0.94, -s*0.34, s*1.88, s*0.68);
        // Parapet stone joints
        g.strokeStyle = _hexA(P.ink, 0.45); g.lineWidth = lw*0.45;
        for(let jx=-s*0.75; jx<s*0.90; jx+=s*0.22){
          g.beginPath(); g.moveTo(jx,-s*0.34); g.lineTo(jx,-s*0.22); g.moveTo(jx,s*0.22); g.lineTo(jx,s*0.34); g.stroke();
        }
        break;
      }
      case 'td_bridge_steel': {
        g.fillStyle = _hexA(P.inkDeep, 0.48);
        g.fillRect(-s*0.92, -s*0.22, s*1.84, s*0.66);
        // Concrete abutments
        g.fillStyle = P.cliffLight;
        g.fillRect(-s*0.96, -s*0.38, s*0.22, s*0.76);
        g.fillRect( s*0.74, -s*0.38, s*0.22, s*0.76);
        // Dark slate deck
        g.fillStyle = P.shadowSoft; g.fillRect(-s*0.84, -s*0.28, s*1.68, s*0.56);
        // Steel X-truss top bracing
        g.strokeStyle = P.smokeLight; g.lineWidth = lw*1.1;
        g.strokeRect(-s*0.84, -s*0.30, s*1.68, s*0.60);
        g.beginPath();
        const bays = 4, bw = s*1.68/bays;
        for(let i=0;i<bays;i++){
          const x0 = -s*0.84 + i*bw, x1 = x0 + bw;
          g.moveTo(x0,-s*0.30); g.lineTo(x1,s*0.30);
          g.moveTo(x1,-s*0.30); g.lineTo(x0,s*0.30);
          g.moveTo(x0,-s*0.30); g.lineTo(x0,s*0.30);
        }
        g.stroke();
        g.strokeStyle = P.ink; g.lineWidth = lw*0.55; g.stroke();
        break;
      }

      /* -------- AGRICULTURE / TERRAIN / VEGETATION / FX (9) -------- */
      case 'td_field_plowed': {
        const pts = [[-s*0.86,-s*0.52],[s*0.74,-s*0.62],[s*0.88,s*0.52],[-s*0.76,s*0.60]];
        drawCityPlowedField(g, pts, 0.22, { spacing: Math.max(2.6, s*0.13), lineWidth:lw*0.85, seed });
        break;
      }
      case 'td_orchard': {
        const pts = [[-s*0.84,-s*0.62],[s*0.84,-s*0.56],[s*0.82,s*0.60],[-s*0.82,s*0.58]];
        drawCityOrchard(g, pts, { spacing: s*0.38, treeRadius: s*0.145, lineWidth:lw*0.7, seed });
        break;
      }
      case 'td_pine_cluster': {
        // Lush layered cold-slate conifer cluster (signature texture of image.png!)
        const trees = [
          [-0.36,-0.28, 0.34], [ 0.24,-0.32, 0.30], [ 0.44, 0.14, 0.32],
          [-0.42, 0.22, 0.28], [ 0.02, 0.34, 0.32], [-0.04,-0.04, 0.42]
        ];
        trees.forEach(([tx,ty,tr])=>{
          _drawSinglePine(g, s*(tx+(r()-0.5)*0.10), s*(ty+(r()-0.5)*0.10), s*tr*(0.88+r()*0.20), r, P, lw);
        });
        break;
      }
      case 'td_tree_cluster': {
        const trees = [
          [-0.36,-0.22, 0.32], [ 0.32,-0.24, 0.28], [ 0.28, 0.28, 0.30],
          [-0.28, 0.26, 0.26], [ 0.00, 0.00, 0.38]
        ];
        trees.forEach(([tx,ty,tr])=>{
          _drawOliveTree(g, s*(tx+(r()-0.5)*0.08), s*(ty+(r()-0.5)*0.08), s*tr*(0.9+r()*0.18), r, P, lw);
        });
        break;
      }
      case 'td_cliff_outcrop': {
        // Craggy fractured rock outcrop with stepped strata plates, curved hachures & moss
        const np = 14;
        const makeRing = (sc, ox, oy, jag) => {
          const out = [];
          for(let i=0;i<np;i++){
            const a = (i*Math.PI*2)/np;
            const lobe = 0.78 + 0.20*Math.sin(a*3 + seed) + (r()-0.5)*jag;
            out.push([s*(Math.cos(a)*lobe*sc + ox), s*(Math.sin(a)*lobe*0.78*sc + oy)]);
          }
          return out;
        };
        const r0 = makeRing(0.98, 0.05, 0.07, 0.18);
        const r1 = makeRing(0.84, 0.00, 0.00, 0.22);
        const r2 = makeRing(0.58,-0.06,-0.06, 0.24);
        const r3 = makeRing(0.32,-0.10,-0.12, 0.18);
        // Deep SE drop shadow
        g.fillStyle = _hexA(P.inkDeep, 0.46);
        g.beginPath();
        r0.forEach((p,i)=> i?g.lineTo(p[0]+s*0.20,p[1]+s*0.24):g.moveTo(p[0]+s*0.20,p[1]+s*0.24));
        g.closePath(); g.fill();
        [[r0, P.cliffShadow], [r1, P.cliffMid], [r2, P.cliffRock], [r3, P.cliffHi]].forEach(([rp, col], idx)=>{
          g.fillStyle = col;
          _traceInkPoly(g, rp, r, lw*0.7, true); g.fill();
          if(idx > 0){
            const prev = [r0, r1, r2][idx-1];
            // Alternating rock facet shading
            for(let i=0;i<np;i++){
              if(r() < 0.45){
                const ni = (i+1)%np;
                g.fillStyle = r() < 0.5 ? _hexA(P.cliffHi, 0.16) : _hexA(P.inkDeep, 0.24);
                g.beginPath();
                g.moveTo(rp[i][0], rp[i][1]); g.lineTo(rp[ni][0], rp[ni][1]);
                g.lineTo(prev[ni][0], prev[ni][1]); g.lineTo(prev[i][0], prev[i][1]);
                g.closePath(); g.fill();
              }
            }
            // Curved fracture hachures
            g.strokeStyle = _hexA(P.inkDeep, 0.62); g.lineWidth = lw*0.52;
            g.beginPath();
            for(let i=0;i<np;i++){
              if(r() < 0.15) continue;
              const mx = (rp[i][0]+prev[i][0])*0.5 + (r()-0.5)*lw*1.4;
              const my = (rp[i][1]+prev[i][1])*0.5 + (r()-0.5)*lw*1.4;
              g.moveTo(rp[i][0], rp[i][1]);
              g.quadraticCurveTo(mx, my, prev[i][0], prev[i][1]);
            }
            g.stroke();
          }
          g.strokeStyle = P.ink; g.lineWidth = idx===0 ? lw*1.15 : lw*0.85;
          _traceInkPoly(g, rp, r, lw*0.7, true); g.stroke();
        });
        // Mossy lichen patches on top shelf
        g.fillStyle = _hexA(P.grassMid, 0.42);
        for(let i=0;i<3;i++){
          g.beginPath();
          g.ellipse(s*(-0.14+r()*0.18), s*(-0.16+r()*0.16), s*(0.06+r()*0.07), s*(0.04+r()*0.05), r()*3, 0, Math.PI*2);
          g.fill();
        }
        break;
      }
      case 'td_boulder': {
        const rocks = [
          [-0.22,-0.10, 0.44], [0.28, 0.14, 0.34], [0.14,-0.32, 0.24]
        ];
        rocks.forEach(([bx,by,br])=>{
          const poly = [];
          const n = 7;
          for(let i=0;i<n;i++){
            const a = (i*Math.PI*2)/n;
            const rr = s*br*(0.76+r()*0.30);
            poly.push([s*bx+Math.cos(a)*rr, s*by+Math.sin(a)*rr*0.85]);
          }
          _drawCastShadow(g, poly, s*0.10, s*0.13, 0.38);
          g.fillStyle = P.cliffMid; _traceInkPoly(g, poly, r, lw*0.4, true); g.fill();
          // NW lit facet
          g.fillStyle = P.cliffHi;
          g.beginPath(); g.moveTo(s*bx, s*by);
          g.lineTo(poly[3][0], poly[3][1]); g.lineTo(poly[4][0], poly[4][1]); g.lineTo(poly[5][0], poly[5][1]);
          g.closePath(); g.fill();
          g.strokeStyle = P.ink; g.lineWidth = lw*0.9; _traceInkPoly(g, poly, r, lw*0.4, true); g.stroke();
        });
        break;
      }
      case 'td_well': {
        // Cobble apron
        g.fillStyle = P.dirtMid; g.beginPath(); g.arc(0,0,s*0.58,0,Math.PI*2); g.fill();
        g.strokeStyle = _hexA(P.inkWarm, 0.45); g.lineWidth = lw*0.5; g.stroke();
        // Stone well ring + shadow
        g.fillStyle = _hexA(P.inkDeep, 0.40); g.beginPath(); g.arc(s*0.10,s*0.12,s*0.40,0,Math.PI*2); g.fill();
        g.fillStyle = P.cliffLight; g.beginPath(); g.arc(0,0,s*0.38,0,Math.PI*2); g.fill();
        g.strokeStyle = P.ink; g.lineWidth = lw*0.9; g.stroke();
        g.fillStyle = P.waterDeep; g.beginPath(); g.arc(0,0,s*0.23,0,Math.PI*2); g.fill();
        // Tiny timber roof gable bar over well
        _drawGableBlock(g, -s*0.44, -s*0.20, s*0.88, s*0.40, P.woodLight, P.woodShadow, P.woodHi, lw*0.8, r, { shadow:s*0.07 });
        break;
      }
      case 'td_fountain': {
        // Octagonal outer plaza rim
        const oct = (rad) => {
          const out=[];
          for(let i=0;i<8;i++){ const a = Math.PI/8 + i*Math.PI/4; out.push([Math.cos(a)*rad, Math.sin(a)*rad]); }
          return out;
        };
        const outer = oct(s*0.72);
        _drawCastShadow(g, outer, s*0.12, s*0.14, 0.36);
        g.fillStyle = P.cliffLight; _traceInkPoly(g, outer, r, 0, true); g.fill();
        g.strokeStyle = P.ink; g.lineWidth = lw; g.stroke();
        // Water basin
        g.fillStyle = P.waterMid; _traceInkPoly(g, oct(s*0.56), r, 0, true); g.fill();
        g.strokeStyle = _hexA(P.waterFoam, 0.65); g.lineWidth = lw*0.65;
        g.beginPath(); g.arc(0,0,s*0.42,0,Math.PI*2); g.stroke();
        // Center pedestal & splash ring
        g.fillStyle = P.cliffHi; g.beginPath(); g.arc(0,0,s*0.20,0,Math.PI*2); g.fill();
        g.strokeStyle = P.ink; g.lineWidth = lw*0.7; g.stroke();
        g.strokeStyle = _hexA(P.roofHi, 0.72); g.lineWidth = lw*0.65;
        g.beginPath(); g.arc(0,0,s*0.09,0,Math.PI*2); g.stroke();
        break;
      }
      case 'td_smoke_wisp': {
        _drawSmokePlume(g, -s*0.45, -s*0.38, s*1.48, r, 0.76);
        break;
      }
      default: {
        // Fallback neutral slate lot marker
        g.fillStyle = P.cliffMid;
        g.fillRect(-s*0.4, -s*0.4, s*0.8, s*0.8);
        g.strokeStyle = P.ink; g.lineWidth = lw; g.strokeRect(-s*0.4, -s*0.4, s*0.8, s*0.8);
      }
    }

    g.restore();
  }

  // Export globals to window / worker scope
  const _G = (typeof window !== 'undefined') ? window : globalThis;
  _G.drawCityStamp = drawCityStamp;
  _G.drawCityCliffBand = drawCityCliffBand;
  _G.drawCityDirtRoad = drawCityDirtRoad;
  _G.drawCityPlowedField = drawCityPlowedField;
  _G.drawCityOrchard = drawCityOrchard;
  _G.drawCityAtmosphere = drawCityAtmosphere;
  _G.citySubthemeStyle = citySubthemeStyle;
  _G.CITY_WATERCOLOUR_IDS = CITY_WATERCOLOUR_IDS;
  _G.ensureCityWatercolourStamps = ensureCityWatercolourStamps;
})();
