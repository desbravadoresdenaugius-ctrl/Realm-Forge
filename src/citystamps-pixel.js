/* RealmForge — citystamps-pixel
   Procedural Hi-Bit top-down Pixel Art stamp engine for all 36 `td_*` city stamps.
   Real offscreen ImageData/Uint32Array pixel grid (tiers 96 / 128 / 192),
   Bayer 4x4 ordered dithering, selective 1px dark outline, NW->SE cool cast shadows,
   6 adaptive eras from CITY_TOPDOWN_PALETTE.eras, 4 deterministic variants per (id, era),
   cached as offscreen HTMLCanvasElements in `_cityPixelCache`.
   Spliced into index.html by tools/build.py before citystamps.js; do not edit index.html. */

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

  /* Exact 36 td_* stamps and tier sizes:
     9 x 96x96, 18 x 128x128, 9 x 192x192 = 36 */
  const CITY_PIXEL_TIERS = {
    // 96x96 (9)
    td_market_stall:  96,
    td_log_pile:      96,
    td_lumber_stack:  96,
    td_boat:          96,
    td_cart:          96,
    td_boulder:       96,
    td_well:          96,
    td_fountain:      96,
    td_smoke_wisp:    96,
    // 128x128 (18)
    td_house_gable:   128,
    td_house_thatch:  128,
    td_house_lshape:  128,
    td_suburb_house:  128,
    td_villa_atrium:  128,
    td_barn:          128,
    td_warehouse:     128,
    td_windmill:      128,
    td_watchtower:    128,
    td_log_raft:      128,
    td_crane:         128,
    td_pier_dock:     128,
    td_barge:         128,
    td_field_plowed:  128,
    td_orchard:       128,
    td_pine_cluster:  128,
    td_tree_cluster:  128,
    td_cliff_outcrop: 128,
    // 192x192 (9)
    td_sawmill:       192,
    td_factory:       192,
    td_station:       192,
    td_skyscraper:    192,
    td_temple:        192,
    td_fort_bastion:  192,
    td_bridge_wood:   192,
    td_bridge_stone:  192,
    td_bridge_steel:  192
  };

  const N_VARIANTS = 4;
  const _cityPixelCache = new Map();
  const _cacheStats = { hits: 0, misses: 0, genMs: 0 };

  // Bayer 4x4 ordered dithering matrix (0..15)
  const BAYER4 = [
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  ];

  // Detect system endianness for Uint32Array writes into ImageData
  const _isLE = (() => {
    const buf = new ArrayBuffer(4);
    new Uint32Array(buf)[0] = 0x0a0b0c0d;
    return new Uint8Array(buf)[0] === 0x0d;
  })();

  function _pack(r, g, b, a){
    r = r < 0 ? 0 : r > 255 ? 255 : (r | 0);
    g = g < 0 ? 0 : g > 255 ? 255 : (g | 0);
    b = b < 0 ? 0 : b > 255 ? 255 : (b | 0);
    a = a === undefined ? 255 : (a < 0 ? 0 : a > 255 ? 255 : (a | 0));
    return _isLE
      ? (((a << 24) | (b << 16) | (g << 8) | r) >>> 0)
      : (((r << 24) | (g << 16) | (b << 8) | a) >>> 0);
  }

  function _hexToRgb(hex){
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if(!m) return [90, 82, 74];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function _hex(hex, a){
    const [r, g, b] = _hexToRgb(hex);
    return _pack(r, g, b, a === undefined ? 255 : a);
  }

  function _mixRgb(c1, c2, t){
    const k = t < 0 ? 0 : t > 1 ? 1 : t;
    return [
      Math.round(c1[0] + (c2[0] - c1[0]) * k),
      Math.round(c1[1] + (c2[1] - c1[1]) * k),
      Math.round(c1[2] + (c2[2] - c1[2]) * k)
    ];
  }

  /* Hue-shifted pixel-art shade ramp: shadows cool toward slate-indigo,
     highlights warm toward parchment cream. */
  function _shiftRgb(rgb, amt){
    if(amt >= 0){
      return _mixRgb(rgb, [238, 228, 204], Math.min(1, amt));
    }
    return _mixRgb(rgb, [20, 24, 38], Math.min(1, -amt));
  }

  function _shiftHex(hex, amt, a){
    const c = _shiftRgb(_hexToRgb(hex), amt);
    return _pack(c[0], c[1], c[2], a === undefined ? 255 : a);
  }

  function _mixHex(h1, h2, t, a){
    const c = _mixRgb(_hexToRgb(h1), _hexToRgb(h2), t);
    return _pack(c[0], c[1], c[2], a === undefined ? 255 : a);
  }

  function _rgbToHex(rgb){
    const h = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return '#' + h(rgb[0]) + h(rgb[1]) + h(rgb[2]);
  }

  function _P(){
    return (typeof CITY_TOPDOWN_PALETTE !== 'undefined' && CITY_TOPDOWN_PALETTE) ? CITY_TOPDOWN_PALETTE : _cdFallbackPal;
  }

  function _rng(seed){
    if(typeof mulberry32 === 'function') return mulberry32((seed | 0) || 1337);
    let a = (seed | 0) || 1337;
    return function(){
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function _hashStr(str){
    let h = 2166136261;
    const s = String(str || '');
    for(let i = 0; i < s.length; i++){
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) || 42;
  }

  function _clamp(v, lo, hi){ return v < lo ? lo : v > hi ? hi : v; }

  function _eraPal(era, variant){
    const P = _P();
    const safeEra = (era && P.eras && P.eras[era]) ? era : 'frontier';
    const e = P.eras[safeEra] || P.eras.frontier;
    const vShift = ((variant % N_VARIANTS) - 1.5) * 0.045;
    const altMix = (variant === 2) ? 0.42 : (variant === 3 ? 0.22 : 0.0);

    const roofBaseLit = _mixRgb(_hexToRgb(e.roofB), _hexToRgb(e.roofAlt), altMix);
    const roofBaseDark = _mixRgb(_hexToRgb(e.roofA), _hexToRgb(e.roofAlt), altMix * 0.65);
    const wallBase = _hexToRgb(e.wall);
    const wallLitBase = _hexToRgb(e.wallLit);
    const trimBase = _hexToRgb(e.trim);

    const roofLit = _shiftRgb(roofBaseLit, vShift + 0.08);
    const roofMid = _mixRgb(roofBaseLit, roofBaseDark, 0.48);
    const roofDark = _shiftRgb(roofBaseDark, vShift - 0.10);
    const roofHi = _shiftRgb(roofLit, 0.26);
    const roofDeep = _shiftRgb(roofDark, -0.26);

    const wallLit = _shiftRgb(wallLitBase, vShift * 0.7);
    const wallDark = _shiftRgb(wallBase, -0.18 + vShift * 0.4);
    const trim = _shiftRgb(trimBase, -0.05);

    const isModern = safeEra === 'modern' || safeEra === 'contemporary';
    const isClassical = safeEra === 'classical' || safeEra === 'renaissance';

    return {
      era: safeEra,
      isModern,
      isContemporary: safeEra === 'contemporary',
      isClassical,
      roofStyle: safeEra === 'classical' || safeEra === 'renaissance' ? 'terracotta'
        : safeEra === 'contemporary' ? 'panel'
        : safeEra === 'modern' ? 'asphalt'
        : safeEra === 'medieval' ? 'slate' : 'shingle',
      roofHi:   _pack(roofHi[0], roofHi[1], roofHi[2]),
      roofLit:  _pack(roofLit[0], roofLit[1], roofLit[2]),
      roofMid:  _pack(roofMid[0], roofMid[1], roofMid[2]),
      roofDark: _pack(roofDark[0], roofDark[1], roofDark[2]),
      roofDeep: _pack(roofDeep[0], roofDeep[1], roofDeep[2]),
      roofLitHex: _rgbToHex(roofLit),
      roofDarkHex: _rgbToHex(roofDark),
      roofAlt:  _hex(e.roofAlt),
      wallLit:  _pack(wallLit[0], wallLit[1], wallLit[2]),
      wallDark: _pack(wallDark[0], wallDark[1], wallDark[2]),
      trim:     _pack(trim[0], trim[1], trim[2]),
      ink:      _hex(P.ink),
      inkDeep:  _hex(P.inkDeep),
      inkLit:   _shiftHex(e.trim, -0.35),
      inkWarm:  _hex(P.inkWarm),
      shadow:   _pack(16, 20, 32, 118),
      shadowSoft:_pack(18, 22, 34, 72),
      ao:       _pack(10, 12, 20, 148),
      winDark:  isModern ? _hex('#2b3c4e') : _hex('#2a2622'),
      winLit:   isModern ? _hex('#a9cde6') : _hex('#e0ba6c'),
      winGlint: isModern ? _hex('#dceefb') : _hex('#f6e1a8'),
      glassLit: _hex('#7ea2bd'),
      glassMid: _hex('#4e687f'),
      glassDark:_hex('#2e4054'),
      woodHi:   _shiftHex(P.woodHi, 0.16),
      woodLit:  _hex(P.woodLight),
      woodMid:  _hex(P.woodMid),
      woodDark: _hex(P.woodShadow),
      woodDeep: _shiftHex(P.woodShadow, -0.34),
      stoneHi:  _shiftHex(P.cliffHi, 0.24),
      stoneLit: _hex(P.cliffLight),
      stoneMid: _hex(P.cliffRock),
      stoneDark:_hex(P.cliffMid),
      stoneDeep:_hex(P.cliffShadow),
      dirtHi:   _shiftHex(P.dirtHi, 0.12),
      dirtLit:  _hex(P.dirtLight),
      dirtMid:  _hex(P.dirtWarm),
      dirtDark: _hex(P.dirtMid),
      dirtDeep: _hex(P.dirtShadow),
      grassHi:  _shiftHex(P.grassHi, 0.16),
      grassLit: _hex(P.grassLight),
      grassMid: _hex(P.grassMid),
      grassDark:_hex(P.grassShadow),
      waterFoam:_shiftHex(P.waterFoam, 0.38, 195),
      waterHi:  _shiftHex(P.waterShallow, 0.22, 210),
      waterMid: _hex(P.waterMid, 195),
      waterDeep:_hex(P.waterDeep, 215),
      steelHi:  _hex('#aeb9c7'),
      steelLit: _hex('#8490a0'),
      steelMid: _hex('#596372'),
      steelDark:_hex('#38404d'),
      brickHi:  _hex('#a6644c'),
      brickMid: _hex('#7d4938'),
      brickDark:_hex('#522e24'),
      marbleHi: _hex('#e8e1cf'),
      marbleLit:_hex('#cbc2ae'),
      marbleMid:_hex('#9f9583'),
      marbleDark:_hex('#6d6558'),
      cream:    _hex('#e5dcc4'),
      gold:     _hex('#cfa95c')
    };
  }

  /* ============================================================
     PIXEL BUFFER ENGINE (ImageData / Uint32Array)
     ============================================================ */
  function createPixelBuf(w, h){
    const bytes = new Uint8ClampedArray(w * h * 4);
    const u32 = new Uint32Array(bytes.buffer);

    function _blend(idx4, r, g, b, a){
      if(a <= 0) return;
      if(a >= 255 && bytes[idx4 + 3] === 255){
        bytes[idx4] = r; bytes[idx4 + 1] = g; bytes[idx4 + 2] = b; return;
      }
      const sa = a / 255;
      const da = bytes[idx4 + 3] / 255;
      const oa = sa + da * (1 - sa);
      if(oa <= 0) return;
      bytes[idx4]     = Math.round((r * sa + bytes[idx4]     * da * (1 - sa)) / oa);
      bytes[idx4 + 1] = Math.round((g * sa + bytes[idx4 + 1] * da * (1 - sa)) / oa);
      bytes[idx4 + 2] = Math.round((b * sa + bytes[idx4 + 2] * da * (1 - sa)) / oa);
      bytes[idx4 + 3] = Math.round(oa * 255);
    }

    function _unpack(col){
      if(_isLE){
        return [col & 255, (col >>> 8) & 255, (col >>> 16) & 255, (col >>> 24) & 255];
      }
      return [(col >>> 24) & 255, (col >>> 16) & 255, (col >>> 8) & 255, col & 255];
    }

    function px(x, y, col, aOverride){
      const xi = x | 0, yi = y | 0;
      if(xi < 0 || yi < 0 || xi >= w || yi >= h) return;
      const [r, g, b, ca] = _unpack(col);
      const a = aOverride === undefined ? ca : Math.round(ca * aOverride);
      if(a <= 0) return;
      if(a >= 255){
        u32[yi * w + xi] = _pack(r, g, b, 255);
      } else {
        _blend((yi * w + xi) * 4, r, g, b, a);
      }
    }

    function getAlpha(x, y){
      if(x < 0 || y < 0 || x >= w || y >= h) return 0;
      return bytes[(y * w + x) * 4 + 3];
    }

    function hLine(x0, x1, y, col, aOverride){
      const yi = y | 0;
      if(yi < 0 || yi >= h) return;
      let a = Math.min(x0 | 0, x1 | 0);
      let b = Math.max(x0 | 0, x1 | 0);
      if(b < 0 || a >= w) return;
      if(a < 0) a = 0;
      if(b >= w) b = w - 1;
      for(let x = a; x <= b; x++) px(x, yi, col, aOverride);
    }

    function vLine(x, y0, y1, col, aOverride){
      const xi = x | 0;
      if(xi < 0 || xi >= w) return;
      let a = Math.min(y0 | 0, y1 | 0);
      let b = Math.max(y0 | 0, y1 | 0);
      if(b < 0 || a >= h) return;
      if(a < 0) a = 0;
      if(b >= h) b = h - 1;
      for(let y = a; y <= b; y++) px(xi, y, col, aOverride);
    }

    function bresenhamLine(x0, y0, x1, y1, col, thick, aOverride){
      let ix0 = Math.round(x0), iy0 = Math.round(y0);
      const ix1 = Math.round(x1), iy1 = Math.round(y1);
      const dx = Math.abs(ix1 - ix0), sx = ix0 < ix1 ? 1 : -1;
      const dy = -Math.abs(iy1 - iy0), sy = iy0 < iy1 ? 1 : -1;
      let err = dx + dy;
      const rad = thick && thick > 1 ? Math.floor(thick * 0.5) : 0;
      while(true){
        if(rad === 0){
          px(ix0, iy0, col, aOverride);
        } else {
          for(let oy = -rad; oy <= rad; oy++){
            for(let ox = -rad; ox <= rad; ox++){
              if(ox * ox + oy * oy <= rad * rad + (thick % 2 === 0 ? 0.5 : 0.25)){
                px(ix0 + ox, iy0 + oy, col, aOverride);
              }
            }
          }
        }
        if(ix0 === ix1 && iy0 === iy1) break;
        const e2 = 2 * err;
        if(e2 >= dy){ err += dy; ix0 += sx; }
        if(e2 <= dx){ err += dx; iy0 += sy; }
      }
    }

    function fillRect(x, y, rw, rh, col, aOverride){
      const x0 = Math.max(0, Math.round(x));
      const y0 = Math.max(0, Math.round(y));
      const x1 = Math.min(w, Math.round(x + rw));
      const y1 = Math.min(h, Math.round(y + rh));
      for(let yy = y0; yy < y1; yy++){
        for(let xx = x0; xx < x1; xx++) px(xx, yy, col, aOverride);
      }
    }

    function strokeRect(x, y, rw, rh, col, aOverride){
      const x0 = Math.round(x), y0 = Math.round(y);
      const x1 = Math.round(x + rw) - 1, y1 = Math.round(y + rh) - 1;
      hLine(x0, x1, y0, col, aOverride);
      hLine(x0, x1, y1, col, aOverride);
      vLine(x0, y0, y1, col, aOverride);
      vLine(x1, y0, y1, col, aOverride);
    }

    function ditherRect(x, y, rw, rh, colA, colB, tOrFn, aOverride){
      const x0 = Math.max(0, Math.round(x));
      const y0 = Math.max(0, Math.round(y));
      const x1 = Math.min(w, Math.round(x + rw));
      const y1 = Math.min(h, Math.round(y + rh));
      const isFn = typeof tOrFn === 'function';
      for(let yy = y0; yy < y1; yy++){
        for(let xx = x0; xx < x1; xx++){
          const t = isFn ? tOrFn(xx, yy) : tOrFn;
          const b = (BAYER4[(yy & 3) * 4 + (xx & 3)] + 0.5) / 16;
          px(xx, yy, t > b ? colB : colA, aOverride);
        }
      }
    }

    function _scanPoly(pts, cb){
      let minY = h, maxY = -1;
      for(let i = 0; i < pts.length; i++){
        const py = pts[i][1];
        if(py < minY) minY = py;
        if(py > maxY) maxY = py;
      }
      const y0 = Math.max(0, Math.floor(minY));
      const y1 = Math.min(h - 1, Math.ceil(maxY));
      const nodes = [];
      for(let y = y0; y <= y1; y++){
        const sy = y + 0.5;
        nodes.length = 0;
        let j = pts.length - 1;
        for(let i = 0; i < pts.length; i++){
          const yi = pts[i][1], yj = pts[j][1];
          if((yi < sy && yj >= sy) || (yj < sy && yi >= sy)){
            nodes.push(pts[i][0] + (sy - yi) / (yj - yi) * (pts[j][0] - pts[i][0]));
          }
          j = i;
        }
        nodes.sort((a, b) => a - b);
        for(let k = 0; k < nodes.length - 1; k += 2){
          const xa = Math.max(0, Math.ceil(nodes[k] - 0.5));
          const xb = Math.min(w - 1, Math.floor(nodes[k + 1] - 0.5));
          for(let x = xa; x <= xb; x++) cb(x, y);
        }
      }
    }

    function fillPoly(pts, col, aOverride){
      _scanPoly(pts, (x, y) => px(x, y, col, aOverride));
    }

    function ditherPoly(pts, colA, colB, tOrFn, aOverride){
      const isFn = typeof tOrFn === 'function';
      _scanPoly(pts, (x, y) => {
        const t = isFn ? tOrFn(x, y) : tOrFn;
        const b = (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        px(x, y, t > b ? colB : colA, aOverride);
      });
    }

    function strokePoly(pts, col, thick, aOverride){
      for(let i = 0; i < pts.length; i++){
        const a = pts[i], b = pts[(i + 1) % pts.length];
        bresenhamLine(a[0], a[1], b[0], b[1], col, thick, aOverride);
      }
    }

    function fillEllipse(cx, cy, rx, ry, col, aOverride){
      if(rx <= 0 || ry <= 0) return;
      const x0 = Math.max(0, Math.floor(cx - rx));
      const x1 = Math.min(w - 1, Math.ceil(cx + rx));
      const y0 = Math.max(0, Math.floor(cy - ry));
      const y1 = Math.min(h - 1, Math.ceil(cy + ry));
      const irx2 = 1 / (rx * rx), iry2 = 1 / (ry * ry);
      for(let y = y0; y <= y1; y++){
        const dy = y - cy;
        for(let x = x0; x <= x1; x++){
          const dx = x - cx;
          if(dx * dx * irx2 + dy * dy * iry2 <= 1.0) px(x, y, col, aOverride);
        }
      }
    }

    function ditherEllipse(cx, cy, rx, ry, colA, colB, tOrFn, aOverride){
      if(rx <= 0 || ry <= 0) return;
      const x0 = Math.max(0, Math.floor(cx - rx));
      const x1 = Math.min(w - 1, Math.ceil(cx + rx));
      const y0 = Math.max(0, Math.floor(cy - ry));
      const y1 = Math.min(h - 1, Math.ceil(cy + ry));
      const irx2 = 1 / (rx * rx), iry2 = 1 / (ry * ry);
      const isFn = typeof tOrFn === 'function';
      for(let y = y0; y <= y1; y++){
        const dy = y - cy;
        for(let x = x0; x <= x1; x++){
          const dx = x - cx;
          if(dx * dx * irx2 + dy * dy * iry2 <= 1.0){
            const t = isFn ? tOrFn(x, y) : tOrFn;
            const b = (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
            px(x, y, t > b ? colB : colA, aOverride);
          }
        }
      }
    }

    function strokeEllipse(cx, cy, rx, ry, col, thick, aOverride){
      const steps = Math.max(24, Math.ceil(Math.PI * 2 * Math.max(rx, ry)));
      for(let i = 0; i < steps; i++){
        const a = (i / steps) * Math.PI * 2;
        const x = cx + Math.cos(a) * rx;
        const y = cy + Math.sin(a) * ry;
        if(thick && thick > 1) fillDisk(x, y, thick * 0.5, col, aOverride);
        else px(Math.round(x), Math.round(y), col, aOverride);
      }
    }

    function fillDisk(cx, cy, r, col, aOverride){
      fillEllipse(cx, cy, r, r, col, aOverride);
    }

    /* Selective 1px outline around opaque silhouette:
       NW exposed edges get a softer dark tone (`litCol`); SE/bottom/right edges get `darkCol`. */
    function applySelectiveOutline(darkCol, litCol, alphaThresh){
      const th = alphaThresh === undefined ? 180 : alphaThresh;
      const snap = new Uint8Array(w * h);
      for(let i = 0; i < w * h; i++) snap[i] = bytes[i * 4 + 3] >= th ? 1 : 0;
      const [dr, dg, db] = _unpack(darkCol);
      const [lr, lg, lb] = _unpack(litCol || darkCol);
      for(let y = 0; y < h; y++){
        for(let x = 0; x < w; x++){
          const i = y * w + x;
          if(snap[i]) continue;
          const up    = y > 0     && snap[i - w];
          const down  = y < h - 1 && snap[i + w];
          const left  = x > 0     && snap[i - 1];
          const right = x < w - 1 && snap[i + 1];
          if(!(up || down || left || right)) continue;
          // If neighbor is only down or right, this pixel sits on the lit NW outer rim
          const nwEdge = (down || right) && !up && !left;
          const col = nwEdge ? _pack(lr, lg, lb, 255) : _pack(dr, dg, db, 255);
          u32[i] = col;
        }
      }
    }

    /* Composite src buffer over this buffer */
    function composeOver(src){
      const sb = src.bytes;
      for(let i = 0; i < w * h; i++){
        const k = i * 4;
        const sa = sb[k + 3];
        if(sa === 0) continue;
        if(sa === 255){
          u32[i] = src.u32[i];
        } else {
          _blend(k, sb[k], sb[k + 1], sb[k + 2], sa);
        }
      }
    }

    function toCanvas(){
      const cv = (typeof makeCanvas === 'function') ? makeCanvas(w, h) : document.createElement('canvas');
      cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d');
      const imgData = new ImageData(bytes, w, h);
      ctx.putImageData(imgData, 0, 0);
      return cv;
    }

    return {
      w, h, bytes, u32,
      px, getAlpha, hLine, vLine, bresenhamLine,
      fillRect, strokeRect, ditherRect,
      fillPoly, ditherPoly, strokePoly,
      fillEllipse, ditherEllipse, strokeEllipse, fillDisk,
      applySelectiveOutline, composeOver, toCanvas
    };
  }

  /* ============================================================
     ARCHITECTURAL & ORGANIC PIXEL HELPERS
     ============================================================ */
  function _addRectShadow(sh, x, y, w, h, dx, dy, col){
    sh.fillRect(x + dx, y + dy, w, h, col);
    // Connect corners SE so tall shadows feel extruded
    if(dx > 0 && dy > 0){
      sh.fillPoly([[x + w, y], [x + w + dx, y + dy], [x + w + dx, y + h + dy], [x + dx, y + h + dy], [x, y + h], [x + w, y + h]], col);
    }
  }

  function _addPolyShadow(sh, pts, dx, dy, col){
    const moved = pts.map(([px, py]) => [px + dx, py + dy]);
    sh.fillPoly(moved, col);
  }

  function _drawWallBand(b, x, y, w, h, ep, rng, opts){
    const o = opts || {};
    b.fillRect(x, y, w, h, o.col || ep.wallDark);
    // AO strip right beneath eaves
    b.fillRect(x, y, w, Math.min(2, h), ep.inkDeep, 0.38);
    // Subtle masonry or timber studs
    if(ep.era === 'medieval' || ep.era === 'frontier'){
      const step = o.studStep || 8;
      for(let sx = x + 2; sx < x + w - 2; sx += step){
        b.vLine(sx, y, y + h - 1, ep.trim, 0.65);
      }
      if(h >= 6) b.hLine(x, x + w - 1, y + Math.floor(h * 0.55), ep.trim, 0.55);
    } else if(ep.isClassical){
      for(let wy = y + 3; wy < y + h; wy += 4){
        b.hLine(x, x + w - 1, wy, ep.ink, 0.16);
      }
    } else {
      // Modern / brick horizontal courses
      for(let wy = y + 2; wy < y + h; wy += 3){
        b.hLine(x, x + w - 1, wy, ep.ink, 0.22);
      }
    }
    // Small pixel windows
    if(h >= 6 && w >= 16 && !o.noWin){
      const winStep = Math.max(9, Math.floor(w / Math.max(2, Math.round(w / 11))));
      for(let wx = x + 4; wx + 4 <= x + w - 3; wx += winStep){
        const lit = rng() < (ep.isModern ? 0.58 : 0.32);
        const wy = y + Math.max(2, Math.floor((h - 4) * 0.5));
        b.fillRect(wx, wy, 3, Math.min(4, h - 3), lit ? ep.winLit : ep.winDark);
        if(lit) b.px(wx, wy, ep.winGlint);
        b.hLine(wx - 1, wx + 3, Math.min(y + h - 1, wy + Math.min(4, h - 3)), ep.trim, 0.8);
      }
    }
  }

  /* Detailed pitched gable roof:
     ridge runs horizontally along yMid (NW slope on top, SE slope on bottom) unless opts.vertical */
  function _drawGableRoof(b, sh, x, y, w, h, ep, rng, opts){
    const o = opts || {};
    const rx = Math.round(x), ry = Math.round(y), rw = Math.round(w), rh = Math.round(h);
    const sdx = o.sdx !== undefined ? o.sdx : Math.max(4, Math.round(b.w * 0.055));
    const sdy = o.sdy !== undefined ? o.sdy : Math.max(5, Math.round(b.h * 0.068));
    const wallH = o.wallH !== undefined ? o.wallH : Math.max(5, Math.round(rh * 0.16));
    const rLit = o.rLit || ep.roofLit;
    const rMid = o.rMid || ep.roofMid;
    const rDark = o.rDark || ep.roofDark;
    const rHi = o.rHi || ep.roofHi;
    const rDeep = o.rDeep || ep.roofDeep;
    const style = o.style || ep.roofStyle;

    // Ground shadow
    if(!o.noShadow){
      _addRectShadow(sh, rx, ry, rw, rh + (o.noWall ? 0 : wallH), sdx, sdy, ep.shadow);
    }

    // Visible front (SE) wall band underneath eaves
    if(!o.noWall && wallH > 0){
      _drawWallBand(b, rx + 2, ry + rh, rw - 4, wallH, ep, rng, { noWin: o.noWin });
    }

    if(o.vertical){
      const xMid = rx + Math.floor(rw * 0.5);
      // NW (left) lit slope
      b.ditherRect(rx, ry, xMid - rx, rh, rLit, rMid, (px, py) => (px - rx) / Math.max(1, xMid - rx) * 0.42 + (py - ry) / rh * 0.18);
      // SE (right) shaded slope
      b.ditherRect(xMid, ry, rx + rw - xMid, rh, rMid, rDark, (px, py) => 0.35 + (px - xMid) / Math.max(1, rx + rw - xMid) * 0.55);
      _applyRoofTexture(b, rx, ry, rw, rh, ep, rng, style, true, rLit, rMid, rDark, rHi, rDeep);
      // Ridge beam
      b.vLine(xMid - 1, ry, ry + rh - 1, rHi);
      b.vLine(xMid, ry, ry + rh - 1, rMid);
      b.vLine(xMid + 1, ry, ry + rh - 1, rDeep);
      // Lit NW rim & gable shadow
      b.hLine(rx, xMid - 1, ry, rHi);
      b.vLine(rx, ry, ry + rh - 1, rHi);
      b.vLine(rx + rw - 1, ry, ry + rh - 1, ep.ink, 0.72);
      b.hLine(rx, rx + rw - 1, ry + rh - 1, rDeep);
      return;
    }

    const yMid = ry + Math.floor(rh * 0.5);
    // NW (top) lit slope with subtle Bayer gradient toward ridge
    b.ditherRect(rx, ry, rw, yMid - ry, rHi, rLit, (px, py) => 0.3 + (ry + rh * 0.5 - py) / Math.max(1, yMid - ry) * 0.45);
    // SE (bottom) shaded slope
    b.ditherRect(rx, yMid, rw, ry + rh - yMid, rMid, rDark, (px, py) => 0.25 + (py - yMid) / Math.max(1, ry + rh - yMid) * 0.68);
    // Texture pass (tiles/shingles/thatch/panels)
    _applyRoofTexture(b, rx, ry, rw, rh, ep, rng, style, false, rLit, rMid, rDark, rHi, rDeep);
    // Raised ridge cap (bright NW line, mid core, dark SE line)
    b.hLine(rx, rx + rw - 1, yMid - 1, rHi);
    b.hLine(rx, rx + rw - 1, yMid, rMid);
    b.hLine(rx, rx + rw - 1, yMid + 1, rDeep);
    // Gable end caps / fascia boards
    b.vLine(rx, ry, ry + rh - 1, ep.trim);
    b.vLine(rx + 1, ry + 1, ry + rh - 2, rHi, 0.45);
    b.vLine(rx + rw - 1, ry, ry + rh - 1, ep.ink, 0.75);
    b.vLine(rx + rw - 2, ry + 1, ry + rh - 2, rDeep, 0.65);
    // Eave shadow & top lit highlight
    b.hLine(rx, rx + rw - 1, ry, rHi, 0.72);
    b.hLine(rx, rx + rw - 1, ry + rh - 1, ep.inkDeep, 0.85);
    b.hLine(rx + 1, rx + rw - 2, ry + rh - 2, rDeep, 0.75);

    // Optional dormer window
    if(o.dormer){
      const dw = Math.max(10, Math.round(rw * 0.20));
      const dh = Math.max(8, Math.round(rh * 0.28));
      const dx = rx + Math.round(rw * (o.dormerX || 0.34)) - Math.floor(dw / 2);
      const dy = o.dormerTop ? ry + 3 : ry + rh - dh - 2;
      b.fillRect(dx + 1, dy + 2, dw, dh, ep.ao);
      b.fillRect(dx, dy, dw, dh, o.dormerTop ? rLit : rMid);
      b.hLine(dx, dx + dw - 1, dy + Math.floor(dh * 0.45), rHi);
      b.hLine(dx, dx + dw - 1, dy + Math.floor(dh * 0.45) + 1, rDeep);
      b.fillRect(dx + 2, dy + dh - 4, dw - 4, 3, ep.winLit);
      b.strokeRect(dx, dy, dw, dh, ep.ink, 0.65);
    }
  }

  function _applyRoofTexture(b, rx, ry, rw, rh, ep, rng, style, vertical, rLit, rMid, rDark, rHi, rDeep){
    if(style === 'thatch'){
      const step = vertical ? 3 : 3;
      if(!vertical){
        for(let y = ry + 3; y < ry + rh - 2; y += step){
          for(let x = rx + 2; x < rx + rw - 2; x += 2){
            const len = 1 + ((rng() * 3) | 0);
            const lit = y < ry + rh * 0.5;
            const c = rng() < 0.45 ? (lit ? rHi : rMid) : (lit ? rDark : rDeep);
            b.vLine(x, y, Math.min(ry + rh - 2, y + len), c, 0.42);
          }
        }
        // Horizontal thatch binding poles near ridge
        const ym = ry + Math.floor(rh * 0.5);
        b.hLine(rx + 2, rx + rw - 3, ym - 4, ep.woodDark, 0.58);
        b.hLine(rx + 2, rx + rw - 3, ym + 4, ep.woodDeep, 0.58);
      } else {
        for(let x = rx + 3; x < rx + rw - 2; x += step){
          for(let y = ry + 2; y < ry + rh - 2; y += 2){
            const lit = x < rx + rw * 0.5;
            b.hLine(x, Math.min(rx + rw - 2, x + 2), y, lit ? rHi : rDeep, 0.36);
          }
        }
      }
      return;
    }

    if(style === 'terracotta'){
      // Staggered Mediterranean barrel tiles
      const course = 4, tileW = 4;
      if(!vertical){
        for(let y = ry + 2; y < ry + rh - 1; y += course){
          const lit = y < ry + rh * 0.5;
          b.hLine(rx + 1, rx + rw - 2, y, lit ? rDark : rDeep, 0.34);
          const off = ((Math.floor((y - ry) / course)) & 1) * 2;
          for(let x = rx + 2 + off; x < rx + rw - 2; x += tileW){
            b.vLine(x, y + 1, Math.min(ry + rh - 2, y + course - 1), lit ? rHi : rMid, 0.36);
            b.vLine(x + 2, y + 1, Math.min(ry + rh - 2, y + course - 1), lit ? rDark : rDeep, 0.42);
          }
        }
      } else {
        for(let x = rx + 2; x < rx + rw - 1; x += course){
          const lit = x < rx + rw * 0.5;
          b.vLine(x, ry + 1, ry + rh - 2, lit ? rDark : rDeep, 0.34);
          for(let y = ry + 2 + ((x & 1) * 2); y < ry + rh - 2; y += tileW){
            b.hLine(x + 1, Math.min(rx + rw - 2, x + course - 1), y, lit ? rHi : rMid, 0.36);
          }
        }
      }
      return;
    }

    if(style === 'panel' || style === 'asphalt'){
      // Clean modern standing seams + subtle weathering flecks
      const step = 8;
      if(!vertical){
        for(let x = rx + step; x < rx + rw - 2; x += step){
          b.vLine(x, ry + 1, ry + rh - 2, ep.ink, 0.32);
          b.vLine(x + 1, ry + 1, ry + rh - 2, rHi, 0.16);
        }
        // Subtle horizontal panel joints
        for(let y = ry + 6; y < ry + rh - 2; y += 6){
          b.hLine(rx + 2, rx + rw - 3, y, ep.ink, 0.18);
        }
      } else {
        for(let y = ry + step; y < ry + rh - 2; y += step){
          b.hLine(rx + 1, rx + rw - 2, y, ep.ink, 0.32);
        }
      }
      return;
    }

    // Default: staggered slate / cedar shingles
    const cStep = 4, tStep = 5;
    if(!vertical){
      let row = 0;
      for(let y = ry + 2; y < ry + rh - 1; y += cStep, row++){
        const lit = y < ry + rh * 0.5;
        b.hLine(rx + 1, rx + rw - 2, y, lit ? rMid : rDeep, 0.44);
        const off = (row & 1) * 2;
        for(let x = rx + 2 + off; x < rx + rw - 2; x += tStep){
          b.vLine(x, y, Math.min(ry + rh - 2, y + cStep - 1), ep.ink, 0.25);
          if(rng() < 0.28){
            const c = lit ? rHi : (rng() < 0.5 ? rMid : rDeep);
            b.fillRect(x + 1, y + 1, Math.min(3, rx + rw - 2 - x), Math.min(2, ry + rh - 2 - y), c, 0.38);
          }
        }
      }
    } else {
      let col = 0;
      for(let x = rx + 2; x < rx + rw - 1; x += cStep, col++){
        const lit = x < rx + rw * 0.5;
        b.vLine(x, ry + 1, ry + rh - 2, lit ? rMid : rDeep, 0.42);
        const off = (col & 1) * 2;
        for(let y = ry + 2 + off; y < ry + rh - 2; y += tStep){
          b.hLine(x, Math.min(rx + rw - 2, x + cStep - 1), y, ep.ink, 0.24);
        }
      }
    }
  }

  /* Four-slope hipped roof with NW->SE bevel lighting */
  function _drawHipRoof(b, sh, x, y, w, h, ep, rng, opts){
    const o = opts || {};
    const rx = Math.round(x), ry = Math.round(y), rw = Math.round(w), rh = Math.round(h);
    const ins = Math.max(4, Math.round(Math.min(rw, rh) * (o.inset || 0.28)));
    const rLit = o.rLit || ep.roofLit;
    const rMid = o.rMid || ep.roofMid;
    const rDark = o.rDark || ep.roofDark;
    const rHi = o.rHi || ep.roofHi;
    const rDeep = o.rDeep || ep.roofDeep;
    if(!o.noShadow){
      _addRectShadow(sh, rx, ry, rw, rh, o.sdx || 5, o.sdy || 6, ep.shadow);
    }
    const tl = [rx, ry], tr = [rx + rw, ry], br = [rx + rw, ry + rh], bl = [rx, ry + rh];
    const itl = [rx + ins, ry + ins], itr = [rx + rw - ins, ry + ins];
    const ibr = [rx + rw - ins, ry + rh - ins], ibl = [rx + ins, ry + rh - ins];
    // 4 directional slopes
    b.fillPoly([tl, tr, itr, itl], rHi);     // N (brightest)
    b.fillPoly([tl, itl, ibl, bl], rLit);    // W (lit)
    b.fillPoly([tr, br, ibr, itr], rDark);   // E (shaded)
    b.fillPoly([bl, ibl, ibr, br], rDeep);   // S (darkest)
    // Texture ticks
    for(let yy = ry + 3; yy < ry + rh - 2; yy += 4){
      b.hLine(rx + 2, rx + rw - 3, yy, ep.ink, 0.14);
    }
    // Diagonal hip ridges
    b.bresenhamLine(tl[0], tl[1], itl[0], itl[1], rHi, 1);
    b.bresenhamLine(tr[0], tr[1], itr[0], itr[1], rMid, 1);
    b.bresenhamLine(bl[0], bl[1], ibl[0], ibl[1], rMid, 1);
    b.bresenhamLine(br[0], br[1], ibr[0], ibr[1], rDeep, 1);
    // Ridge crown
    b.fillRect(itl[0], itl[1], Math.max(1, itr[0] - itl[0]), Math.max(1, ibl[1] - itl[1]), rMid);
    b.hLine(itl[0], itr[0], itl[1], rHi);
    b.vLine(itl[0], itl[1], ibl[1], rHi);
    b.strokeRect(rx, ry, rw, rh, ep.ink, 0.55);
  }

  function _drawChimney(b, x, y, w, h, ep, smoke){
    const cx = Math.round(x), cy = Math.round(y);
    b.fillRect(cx + 2, cy + 2, w, h, ep.ao);
    b.fillRect(cx, cy, w, h, ep.brickMid);
    b.hLine(cx, cx + w - 1, cy, ep.brickHi);
    b.vLine(cx, cy, cy + h - 1, ep.brickHi);
    b.hLine(cx, cx + w - 1, cy + h - 1, ep.brickDark);
    b.vLine(cx + w - 1, cy, cy + h - 1, ep.brickDark);
    // Mortar line
    if(h >= 5) b.hLine(cx, cx + w - 1, cy + (h >> 1), ep.stoneLit, 0.35);
    // Dark flue opening
    b.fillRect(cx + 2, cy + 2, Math.max(2, w - 4), Math.max(2, h - 4), ep.inkDeep);
    if(smoke){
      // Soft faint drifting smoke dots SE
      b.fillDisk(cx + w + 2, cy + h + 1, 2.5, _hex('#9f988f', 110));
      b.fillDisk(cx + w + 5, cy + h + 4, 2.0, _hex('#aaa199', 72));
    }
  }

  /* Organic multi-lobe pixel foliage cluster (never flat smooth circles!) */
  function _drawFoliageCluster(b, sh, cx, cy, r, ramp, rng, opts){
    const o = opts || {};
    const lobes = o.lobes || 6;
    const sdx = o.sdx !== undefined ? o.sdx : Math.max(3, Math.round(r * 0.32));
    const sdy = o.sdy !== undefined ? o.sdy : Math.max(4, Math.round(r * 0.38));
    const pts = [];
    for(let i = 0; i < lobes; i++){
      const a = (i / lobes) * Math.PI * 2 + rng() * 0.6;
      const dist = r * (0.28 + rng() * 0.32);
      pts.push([cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, r * (0.44 + rng() * 0.24)]);
    }
    pts.push([cx, cy, r * 0.62]);

    // Ground shadow
    if(!o.noShadow){
      for(let i = 0; i < pts.length; i++){
        sh.fillDisk(pts[i][0] + sdx, pts[i][1] + sdy, pts[i][2], o.shadowCol || _pack(14, 18, 28, 108));
      }
    }
    // Base darkest shadow pass
    for(let i = 0; i < pts.length; i++){
      b.fillDisk(pts[i][0], pts[i][1], pts[i][2], ramp[0]);
    }
    // Mid foliage shifted slightly NW
    for(let i = 0; i < pts.length; i++){
      const ox = -pts[i][2] * 0.14, oy = -pts[i][2] * 0.16;
      b.ditherEllipse(pts[i][0] + ox, pts[i][1] + oy, pts[i][2] * 0.88, pts[i][2] * 0.86, ramp[0], ramp[1], (px, py) => {
        return _clamp(0.75 - ((px - (cx - r * 0.35)) + (py - (cy - r * 0.35))) / (r * 2.2), 0.15, 0.95);
      });
    }
    // Lit cluster crown NW
    for(let i = 0; i < pts.length; i++){
      if(pts[i][0] <= cx + r * 0.25 && pts[i][1] <= cy + r * 0.25){
        b.fillDisk(pts[i][0] - pts[i][2] * 0.22, pts[i][1] - pts[i][2] * 0.24, pts[i][2] * 0.54, ramp[2]);
      }
    }
    // Crisp leaf flecks (highlights NW, deep dimples SE)
    const nFlecks = Math.round(r * 2.6);
    for(let i = 0; i < nFlecks; i++){
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * r * 0.82;
      const fx = Math.round(cx + Math.cos(a) * d);
      const fy = Math.round(cy + Math.sin(a) * d);
      if(b.getAlpha(fx, fy) < 200) continue;
      const isNW = (Math.cos(a) + Math.sin(a)) < -0.15;
      if(isNW && ramp[3]){
        b.px(fx, fy, ramp[3]);
        if(rng() < 0.4) b.px(fx + 1, fy, ramp[2]);
      } else if(!isNW){
        b.px(fx, fy, ramp[0]);
      }
    }
    // Optional fruit or blossom dots
    if(o.fruitCol){
      const nFruit = o.fruitCount || 5;
      for(let i = 0; i < nFruit; i++){
        const a = rng() * Math.PI * 2;
        const d = (0.2 + rng() * 0.58) * r;
        const fx = Math.round(cx + Math.cos(a) * d);
        const fy = Math.round(cy + Math.sin(a) * d);
        if(b.getAlpha(fx, fy) > 200){
          b.px(fx, fy, o.fruitCol);
          if(rng() < 0.5) b.px(fx + 1, fy, o.fruitCol);
        }
      }
    }
  }

  function _drawLogPiece(b, x0, y0, x1, y1, rad, ep, rng){
    // Horizontal/angled log cylinder with bark striations and concentric cut end rings
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.max(1, Math.round(Math.hypot(dx, dy)));
    const r = Math.max(2, Math.round(rad));
    for(let i = 0; i <= len; i++){
      const t = i / len;
      const lx = Math.round(x0 + dx * t);
      const ly = Math.round(y0 + dy * t);
      for(let o = -r; o <= r; o++){
        const col = o <= -r + 1 ? ep.woodHi : o <= 0 ? ep.woodLit : o < r - 1 ? ep.woodMid : ep.woodDeep;
        b.px(lx, ly + o, col);
      }
      if(i % 4 === 0 && rng() < 0.7){
        const bo = ((rng() * (r * 2 - 1)) | 0) - r + 1;
        b.px(lx, ly + bo, ep.woodDeep, 0.75);
      }
    }
    // Exposed cut end rings at x1, y1
    const ex = Math.round(x1), ey = Math.round(y1);
    b.fillDisk(ex, ey, r, ep.cream);
    if(r >= 4) b.strokeEllipse(ex, ey, r - 1.5, r - 1.5, ep.woodMid, 1);
    b.px(ex, ey, ep.woodDark);
  }

  function _drawCrate(b, sh, x, y, w, h, ep){
    const cx = Math.round(x), cy = Math.round(y);
    sh.fillRect(cx + 2, cy + 2, w, h, ep.shadowSoft);
    b.fillRect(cx, cy, w, h, ep.woodLit);
    b.strokeRect(cx, cy, w, h, ep.woodDark);
    b.hLine(cx + 1, cx + w - 2, cy + 1, ep.woodHi);
    b.bresenhamLine(cx + 1, cy + 1, cx + w - 2, cy + h - 2, ep.woodMid, 1);
    b.hLine(cx + 1, cx + w - 2, cy + Math.floor(h / 2), ep.woodDark, 0.6);
  }

  function _drawBarrel(b, sh, cx, cy, r, ep){
    sh.fillDisk(cx + 2, cy + 2, r, ep.shadowSoft);
    b.fillDisk(cx, cy, r, ep.woodMid);
    b.strokeEllipse(cx, cy, r, r, ep.woodDeep, 1);
    b.fillDisk(cx - 0.5, cy - 0.5, Math.max(1, r - 1.5), ep.woodLit);
    b.px(Math.round(cx - 1), Math.round(cy - 1), ep.woodHi);
    // Iron hoop glint
    b.px(Math.round(cx), Math.round(cy - r), ep.steelLit);
  }

  function _drawPineCrown(b, sh, cx, cy, r, rng, noShadow){
    const dark = _hex('#181e27');
    const mid = _hex('#2b3838');
    const lit = _hex('#44554d');
    const hi = _hex('#657863');
    if(!noShadow){
      sh.fillDisk(cx + Math.round(r * 0.34), cy + Math.round(r * 0.42), r * 0.9, _pack(14, 18, 28, 108));
    }
    const tiers = 3;
    for(let ti = 0; ti < tiers; ti++){
      const tr = r * (1 - ti * 0.25);
      const ptsCount = ti === 0 ? 9 : ti === 1 ? 7 : 5;
      const rotOff = rng() * 0.9 + ti * 0.42;
      const poly = [];
      for(let k = 0; k < ptsCount * 2; k++){
        const ang = rotOff + (k / (ptsCount * 2)) * Math.PI * 2;
        const rad = (k % 2 === 0) ? tr : tr * (0.48 + rng() * 0.14);
        poly.push([cx + Math.cos(ang) * rad - ti * 0.6, cy + Math.sin(ang) * rad - ti * 0.8]);
      }
      const cFill = ti === 0 ? dark : ti === 1 ? mid : lit;
      b.ditherPoly(poly, dark, cFill, (px, py) => {
        return _clamp(0.72 - ((px - cx) + (py - cy)) / (tr * 2.1), 0.1, 0.95);
      });
      // Highlight needle tips on NW side
      for(let k = 0; k < ptsCount * 2; k += 2){
        const pt = poly[k];
        if((pt[0] - cx) + (pt[1] - cy) < tr * 0.1){
          b.bresenhamLine(cx - ti * 0.6, cy - ti * 0.8, pt[0], pt[1], ti === 2 ? hi : lit, 1);
        }
      }
    }
    b.px(Math.round(cx - 1), Math.round(cy - 1), hi);
  }

  /* ============================================================
     ALL 36 DEDICATED `td_*` PIXEL ART STAMP GENERATORS
     ============================================================ */
  const DRAWERS = {
    /* ---------- 96x96 (9) ---------- */
    td_market_stall(b, sh, ep, rng, v){
      const awnings = [
        [_hex('#8d4336'), _hex('#dfd3b8')],
        [_hex('#3c5973'), _hex('#e2d7be')],
        [_hex('#526a48'), _hex('#ded5bc')]
      ];
      const configs = [
        { x: 16, y: 18, w: 30, h: 20, ai: v % 3 },
        { x: 50, y: 20, w: 28, h: 20, ai: (v + 1) % 3 },
        { x: 24, y: 50, w: 36, h: 22, ai: (v + 2) % 3 }
      ];
      // Subtle cobble pad beneath stalls
      b.ditherEllipse(48, 48, 38, 35, ep.dirtDark, ep.dirtMid, 0.52, 0.28);
      configs.forEach(c => {
        const [cA, cB] = awnings[c.ai];
        sh.fillRect(c.x + 4, c.y + 5, c.w, c.h, ep.shadow);
        // Display crates/goods peeking at bottom edge
        b.fillRect(c.x + 2, c.y + c.h - 2, c.w - 4, 5, ep.woodDark);
        for(let gx = c.x + 4; gx < c.x + c.w - 5; gx += 5){
          b.fillRect(gx, c.y + c.h - 1, 3, 3, rng() < 0.5 ? _hex('#c89242') : _hex('#a84d3a'));
        }
        // Wooden corner posts
        b.fillRect(c.x, c.y + c.h - 2, 2, 4, ep.woodDeep);
        b.fillRect(c.x + c.w - 2, c.y + c.h - 2, 2, 4, ep.woodDeep);
        // Striped canvas awning
        for(let xx = c.x; xx < c.x + c.w; xx++){
          const stripe = Math.floor((xx - c.x) / 4) % 2 === 0;
          const base = stripe ? cA : cB;
          b.vLine(xx, c.y, c.y + c.h - 1, base);
          // Subtle shaded SE half
          b.vLine(xx, c.y + (c.h >> 1), c.y + c.h - 1, ep.ink, 0.24);
          // Bright NW edge
          b.px(xx, c.y, ep.cream, 0.45);
          // Scalloped bottom valance
          if((xx - c.x) % 4 < 3) b.px(xx, c.y + c.h, stripe ? cA : cB);
        }
        // Ridge beam
        b.hLine(c.x, c.x + c.w - 1, c.y + (c.h >> 1) - 1, ep.cream, 0.35);
      });
      _drawBarrel(b, sh, 72, 62, 5, ep);
      _drawBarrel(b, sh, 75, 52, 4.5, ep);
      _drawCrate(b, sh, 62, 68, 9, 8, ep);
    },

    td_log_pile(b, sh, ep, rng){
      // Soft sawdust bed
      b.ditherEllipse(48, 50, 36, 24, ep.dirtDark, ep.dirtMid, 0.55, 0.30);
      sh.fillRect(19, 34, 58, 34, ep.shadow);
      // 3 neatly stacked pyramid rows of horizontal logs
      const tiers = [
        { ys: [34, 44, 54, 64], x0: 16, len: 58, rad: 4.4 },
        { ys: [39, 49, 59],     x0: 19, len: 53, rad: 4.4 },
        { ys: [44, 54],         x0: 22, len: 48, rad: 4.3 }
      ];
      tiers.forEach(tier => {
        tier.ys.forEach(ly => {
          const ox = Math.round((rng() - 0.5) * 4);
          _drawLogPiece(b, tier.x0 + ox, ly, tier.x0 + tier.len + ox, ly, tier.rad, ep, rng);
        });
      });
      // Vertical rope lashings / timber stakes
      [29, 56].forEach(sx => {
        b.vLine(sx, 36, 60, ep.woodDeep, 0.85);
        b.vLine(sx + 1, 36, 60, ep.dirtHi, 0.72);
      });
      // Ground chocks
      b.fillRect(24, 28, 4, 4, ep.woodDeep);
      b.fillRect(24, 66, 4, 4, ep.woodDeep);
      b.fillRect(60, 28, 4, 4, ep.woodDeep);
      b.fillRect(60, 66, 4, 4, ep.woodDeep);
    },

    td_lumber_stack(b, sh, ep, rng){
      sh.fillRect(18, 26, 64, 48, ep.shadow);
      b.ditherRect(12, 22, 72, 54, ep.dirtDark, ep.dirtLit, 0.45, 0.35);
      // Bottom cross-bearer skids
      [24, 46, 68].forEach(bx => b.fillRect(bx, 24, 4, 44, ep.woodDeep));
      // Stacked sawn boards (angled slightly in 2 neat piles)
      const piles = [
        { x: 16, y: 26, w: 62, h: 18 },
        { x: 20, y: 48, w: 56, h: 18 }
      ];
      piles.forEach(p => {
        for(let py = p.y; py < p.y + p.h; py += 4){
          const lit = py < p.y + 8;
          b.fillRect(p.x, py, p.w, 3, lit ? ep.woodHi : ep.woodLit);
          b.hLine(p.x, p.x + p.w - 1, py + 3, ep.woodDeep);
          // Pale fresh-cut ends
          b.fillRect(p.x + p.w - 2, py, 2, 3, ep.cream);
          // Grain knots
          if(rng() < 0.6) b.px(p.x + 12 + ((rng() * 34) | 0), py + 1, ep.woodDark);
        }
        // Sticker slats across boards
        b.vLine(p.x + 14, p.y - 1, p.y + p.h, ep.dirtDark);
        b.vLine(p.x + p.w - 16, p.y - 1, p.y + p.h, ep.dirtDark);
      });
      // Loose angled planks beside pile
      b.bresenhamLine(26, 72, 58, 76, ep.woodLit, 3);
      b.bresenhamLine(26, 72, 58, 76, ep.woodHi, 1);
    },

    td_boat(b, sh, ep, rng){
      // Soft V-wake ripples behind stern (-X)
      b.bresenhamLine(10, 32, 30, 40, ep.waterFoam, 1, 0.72);
      b.bresenhamLine(10, 64, 30, 56, ep.waterFoam, 1, 0.72);
      b.bresenhamLine(16, 26, 38, 36, ep.waterHi, 1, 0.42);
      b.bresenhamLine(16, 70, 38, 60, ep.waterHi, 1, 0.42);
      // Hull shape pointing right (+X)
      const hull = [[16,48],[26,35],[52,32],[74,40],[82,48],[74,56],[52,64],[26,61]];
      _addPolyShadow(sh, hull, 3, 5, ep.waterDeep);
      b.fillPoly(hull, ep.woodDark);
      // Inner bilge planking
      const inner = [[22,48],[30,38],[51,36],[70,42],[75,48],[70,54],[51,60],[30,58]];
      b.fillPoly(inner, ep.woodMid);
      for(let y = 39; y <= 57; y += 3) b.hLine(28, 68, y, ep.woodDeep, 0.45);
      // Cross thwarts (benches)
      [33, 47, 61].forEach(bx => {
        b.fillRect(bx, 37, 4, 22, ep.woodLit);
        b.vLine(bx, 37, 58, ep.woodHi);
      });
      // Gunwale highlight NW
      b.bresenhamLine(18, 46, 28, 35, ep.woodHi, 1);
      b.bresenhamLine(28, 35, 54, 32, ep.woodHi, 1);
      b.bresenhamLine(54, 32, 76, 42, ep.woodHi, 1);
      // Pair of oars resting out
      b.bresenhamLine(48, 38, 34, 20, ep.woodLit, 2);
      b.bresenhamLine(34, 20, 29, 15, ep.woodHi, 3);
      b.bresenhamLine(48, 58, 34, 76, ep.woodLit, 2);
      b.bresenhamLine(34, 76, 29, 81, ep.woodHi, 3);
      // Coiled rope in bow
      b.fillDisk(68, 48, 3, ep.dirtHi);
      b.px(68, 48, ep.dirtDark);
    },

    td_cart(b, sh, ep, rng, v){
      // Hitch shafts extending right (+X)
      b.bresenhamLine(64, 41, 82, 41, ep.woodDark, 2);
      b.bresenhamLine(64, 55, 82, 55, ep.woodDark, 2);
      b.hLine(78, 82, 48, ep.woodDeep);
      sh.fillRect(24, 34, 46, 32, ep.shadow);
      // 4 iron-rimmed wheels protruding slightly top/bottom
      const wheels = [[30, 31], [56, 31], [30, 65], [56, 65]];
      wheels.forEach(([wx, wy]) => {
        b.fillRect(wx - 6, wy - 3, 12, 6, ep.inkDeep);
        b.fillRect(wx - 5, wy - 2, 10, 4, ep.woodDark);
        b.hLine(wx - 4, wx + 4, wy - 2, ep.steelLit, 0.5);
      });
      // Planked wagon bed
      b.fillRect(22, 34, 42, 28, ep.woodMid);
      for(let yy = 37; yy < 60; yy += 4) b.hLine(23, 62, yy, ep.woodDeep, 0.65);
      // Side timber rails
      b.fillRect(22, 33, 42, 3, ep.woodHi);
      b.fillRect(22, 60, 42, 3, ep.woodDark);
      b.fillRect(21, 33, 3, 30, ep.woodLit);
      b.fillRect(62, 33, 3, 30, ep.woodDark);
      // Freight cargo: canvas tarp or crates/sacks
      if(v % 2 === 0){
        b.ditherRect(26, 37, 26, 22, ep.cream, ep.dirtLit, (px, py) => (py - 37) / 22 * 0.65 + (px - 26) / 26 * 0.25);
        b.hLine(26, 51, 47, ep.cream, 0.7);
        b.vLine(34, 37, 58, ep.dirtDark, 0.45);
        b.vLine(44, 37, 58, ep.dirtDark, 0.45);
      } else {
        _drawCrate(b, sh, 26, 38, 12, 11, ep);
        _drawCrate(b, sh, 40, 39, 10, 10, ep);
        b.fillEllipse(34, 54, 7, 4, ep.dirtHi);
        b.fillEllipse(49, 53, 6, 4, ep.cream);
      }
      // Driver bench
      b.fillRect(55, 36, 6, 24, ep.woodLit);
    },

    td_boulder(b, sh, ep, rng){
      const rocks = [
        { cx: 40, cy: 46, rx: 19, ry: 15 },
        { cx: 61, cy: 52, rx: 13, ry: 11 },
        { cx: 34, cy: 62, rx: 10, ry: 8 },
        { cx: 56, cy: 36, rx: 9, ry: 7 }
      ];
      rocks.forEach(rk => {
        const pts = [];
        const n = 7;
        for(let i = 0; i < n; i++){
          const a = (i / n) * Math.PI * 2 + rng() * 0.45;
          const m = 0.78 + rng() * 0.34;
          pts.push([rk.cx + Math.cos(a) * rk.rx * m, rk.cy + Math.sin(a) * rk.ry * m]);
        }
        _addPolyShadow(sh, pts, 5, 6, ep.shadow);
        b.ditherPoly(pts, ep.stoneDark, ep.stoneMid, (px, py) => _clamp(0.7 - ((px - rk.cx) + (py - rk.cy)) / (rk.rx * 2.2), 0.1, 0.9));
        // NW faceted top plane
        const top = pts.map(([px, py]) => [rk.cx - rk.rx * 0.16 + (px - rk.cx) * 0.56, rk.cy - rk.ry * 0.18 + (py - rk.cy) * 0.54]);
        b.fillPoly(top, ep.stoneLit);
        b.bresenhamLine(top[0][0], top[0][1], top[2][0], top[2][1], ep.stoneHi, 1);
        b.bresenhamLine(top[4][0], top[4][1], pts[4][0], pts[4][1], ep.stoneDeep, 1);
        // Subtle damp moss flecks NW
        if(rng() < 0.75){
          b.fillDisk(rk.cx - rk.rx * 0.32, rk.cy - rk.ry * 0.25, 3, ep.grassMid, 0.75);
          b.px(Math.round(rk.cx - rk.rx * 0.38), Math.round(rk.cy - rk.ry * 0.32), ep.grassHi);
        }
      });
      // Pebbles
      for(let i = 0; i < 8; i++){
        const px = 18 + rng() * 60, py = 26 + rng() * 50;
        b.fillDisk(px, py, 1.4 + rng() * 1.2, rng() < 0.5 ? ep.stoneMid : ep.stoneLit);
      }
    },

    td_well(b, sh, ep, rng, v){
      // Cobblestone apron
      b.ditherEllipse(48, 50, 28, 25, ep.dirtDark, ep.stoneMid, 0.52, 0.65);
      for(let i = 0; i < 16; i++){
        const a = (i / 16) * Math.PI * 2;
        b.fillDisk(48 + Math.cos(a) * 21, 50 + Math.sin(a) * 19, 2.2, i % 2 ? ep.stoneLit : ep.stoneDark);
      }
      sh.fillDisk(53, 55, 19, ep.shadow);
      // Outer dressed-stone parapet
      b.fillDisk(48, 48, 17, ep.stoneDark);
      b.fillDisk(47, 47, 16, ep.stoneLit);
      // Individual wedge stone joints
      for(let i = 0; i < 10; i++){
        const a = (i / 10) * Math.PI * 2;
        b.bresenhamLine(48 + Math.cos(a) * 10, 48 + Math.sin(a) * 10, 48 + Math.cos(a) * 17, 48 + Math.sin(a) * 17, ep.stoneDeep, 1);
      }
      // Deep cool well shaft water
      b.fillDisk(48, 48, 10, ep.inkDeep);
      b.fillDisk(48, 49, 8, ep.waterDeep);
      b.hLine(43, 49, 46, ep.waterHi, 0.65);
      b.px(44, 45, ep.waterFoam);
      // Timber A-frame posts
      b.fillRect(28, 44, 5, 8, ep.woodDeep);
      b.fillRect(63, 44, 5, 8, ep.woodDeep);
      if(v % 2 === 0){
        // Small pitched shingle well roof cap
        _drawGableRoof(b, sh, 24, 30, 48, 22, ep, rng, { noWall: true, sdx: 5, sdy: 7, wallH: 0 });
      } else {
        // Crossbeam windlass + bucket
        b.fillRect(30, 45, 36, 4, ep.woodLit);
        b.hLine(30, 65, 45, ep.woodHi);
        b.fillRect(43, 43, 10, 7, ep.dirtHi);
        b.vLine(46, 43, 49, ep.dirtDark);
        b.vLine(49, 43, 49, ep.dirtDark);
        b.fillDisk(52, 58, 3.5, ep.woodMid);
        b.strokeEllipse(52, 58, 3.5, 3.5, ep.woodDeep, 1);
      }
      // Moss speck NW
      b.fillDisk(35, 36, 2.5, ep.grassMid, 0.8);
    },

    td_fountain(b, sh, ep){
      // Plaza base ring
      b.ditherEllipse(48, 48, 36, 36, ep.stoneDark, ep.stoneMid, 0.48, 0.52);
      sh.fillDisk(54, 55, 29, ep.shadow);
      // Outer carved marble basin lip
      b.fillDisk(48, 48, 29, ep.marbleDark);
      b.fillDisk(47, 47, 28, ep.marbleLit);
      b.strokeEllipse(48, 48, 28, 28, ep.ink, 1, 0.45);
      // Shimmering tiered water
      b.ditherEllipse(48, 48, 22, 22, ep.waterDeep, ep.waterMid, (x, y) => {
        const d = Math.hypot(x - 48, y - 48) / 22;
        return 0.82 - d * 0.65;
      });
      b.strokeEllipse(48, 48, 17, 17, ep.waterHi, 1, 0.55);
      b.strokeEllipse(48, 48, 11, 11, ep.waterFoam, 1, 0.5);
      // Carved basin seam joints
      for(let i = 0; i < 8; i++){
        const a = (i / 8) * Math.PI * 2;
        b.bresenhamLine(48 + Math.cos(a) * 22, 48 + Math.sin(a) * 22, 48 + Math.cos(a) * 29, 48 + Math.sin(a) * 29, ep.stoneDeep, 1, 0.55);
      }
      // Central pedestal & upper bowl
      b.fillDisk(50, 50, 10, ep.waterDeep);
      b.fillDisk(48, 48, 9, ep.marbleDark);
      b.fillDisk(47, 47, 8, ep.marbleHi);
      b.fillDisk(48, 48, 4.5, ep.waterHi);
      // Crisp white pixel jet sprays
      [[48,48,37,40],[48,48,59,40],[48,48,38,57],[48,48,58,57]].forEach(([x0,y0,x1,y1])=>{
        b.bresenhamLine(x0, y0, x1, y1, ep.waterFoam, 1, 0.82);
        b.px(x1, y1, _hex('#e8f2f6'));
      });
      b.fillDisk(48, 48, 2.2, _hex('#eef6f8'));
    },

    td_smoke_wisp(b, sh, ep, rng){
      // Soft translucent Bayer-dithered puffs drifting NW -> SE (NO outline)
      const puffs = [
        [28, 28, 10, 0.82],
        [39, 36, 14, 0.72],
        [52, 47, 17, 0.58],
        [66, 60, 19, 0.42],
        [74, 72, 13, 0.28]
      ];
      const cDark = _hex('#4b4d4e', 200);
      const cMid = _hex('#78726a', 175);
      const cLit = _hex('#b8b0a6', 165);
      puffs.forEach(([px, py, r, a]) => {
        const jx = px + (rng() - 0.5) * 4;
        const jy = py + (rng() - 0.5) * 4;
        b.ditherEllipse(jx, jy, r, r * 0.9, cDark, cLit, (x, y) => {
          return _clamp(0.8 - ((x - (jx - r * 0.35)) + (y - (jy - r * 0.35))) / (r * 2.1), 0.08, 0.95);
        }, a);
        b.fillDisk(jx - r * 0.25, jy - r * 0.25, r * 0.42, cMid, a * 0.55);
      });
    },

    /* ---------- 128x128 (18) ---------- */
    td_house_gable(b, sh, ep, rng, v){
      // Tiny soft garden/yard stoop base
      b.ditherEllipse(64, 66, 52, 42, ep.grassDark, ep.dirtMid, 0.42, 0.24);
      _drawGableRoof(b, sh, 20, 32, 86, 56, ep, rng, {
        dormer: v % 2 === 0,
        dormerX: v === 0 ? 0.32 : 0.66,
        dormerTop: v === 2,
        wallH: 12,
        sdx: 8, sdy: 10
      });
      // Chimney placement varies
      const chX = v % 2 === 0 ? 84 : 30;
      const chY = v < 2 ? 38 : 66;
      _drawChimney(b, chX, chY, 10, 10, ep, v === 1);
      // Porch stoop / bush / barrel props
      b.fillRect(54, 100, 16, 7, ep.stoneLit);
      b.strokeRect(54, 100, 16, 7, ep.stoneDeep);
      _drawBarrel(b, sh, 28, 103, 4.5, ep);
      _drawFoliageCluster(b, sh, 96, 98, 9, [ep.grassDark, ep.grassMid, ep.grassLit, ep.grassHi], rng, { lobes: 5 });
    },

    td_house_thatch(b, sh, ep, rng, v){
      const isMod = ep.isModern;
      const rLit = isMod ? ep.roofLit : _hex('#9c8c68');
      const rMid = isMod ? ep.roofMid : _hex('#7d6f51');
      const rDark = isMod ? ep.roofDark : _hex('#544a35');
      const rHi = isMod ? ep.roofHi : _hex('#bca97f');
      const rDeep = isMod ? ep.roofDeep : _hex('#373022');
      b.ditherEllipse(64, 68, 52, 42, ep.grassDark, ep.grassMid, 0.55, 0.42);
      // Soft rounded-eave thatched cottage
      _drawGableRoof(b, sh, 24, 34, 78, 54, ep, rng, {
        style: isMod ? ep.roofStyle : 'thatch',
        rLit, rMid, rDark, rHi, rDeep,
        wallH: 10,
        sdx: 7, sdy: 9
      });
      // Rounded corner rounding via small thatch ear tufts
      b.fillDisk(26, 36, 3, rHi);
      b.fillDisk(100, 36, 3, rMid);
      b.fillDisk(26, 86, 3, rDark);
      b.fillDisk(100, 86, 3, rDeep);
      _drawChimney(b, v % 2 === 0 ? 34 : 80, 42, 9, 9, ep, true);
      // Garden patch & fence rail
      b.bresenhamLine(16, 102, 54, 104, ep.woodLit, 2);
      b.bresenhamLine(72, 104, 106, 102, ep.woodLit, 2);
      _drawFoliageCluster(b, sh, 24, 96, 8, [ep.grassDark, ep.grassMid, ep.grassLit, ep.grassHi], rng, { lobes: 4 });
      _drawCrate(b, sh, 86, 98, 9, 8, ep);
    },

    td_house_lshape(b, sh, ep, rng, v){
      // Paved courtyard nook inside L
      b.ditherRect(18, 18, 90, 90, ep.dirtDark, ep.stoneMid, 0.55, 0.52);
      // Horizontal main wing (north)
      _drawGableRoof(b, sh, 16, 20, 94, 42, ep, rng, {
        dormer: true, dormerX: 0.34, wallH: 9, sdx: 8, sdy: 10
      });
      // Vertical wing (east or west by variant)
      const eastWing = v % 2 === 0;
      const vx = eastWing ? 64 : 22;
      _drawGableRoof(b, sh, vx, 46, 44, 56, ep, rng, {
        vertical: true, wallH: 10, sdx: 8, sdy: 10
      });
      // Blend ridge intersection cleanly
      b.hLine(vx + 2, vx + 40, 61, ep.roofHi);
      _drawChimney(b, 28, 28, 10, 10, ep, v === 0);
      _drawChimney(b, vx + 26, 80, 9, 9, ep, false);
      // Courtyard tree & barrel
      const cx = eastWing ? 36 : 88;
      _drawFoliageCluster(b, sh, cx, 84, 12, [_hex('#272f27'), _hex('#454d43'), _hex('#656d5d'), _hex('#868c6c')], rng);
      _drawBarrel(b, sh, eastWing ? 54 : 74, 78, 4.5, ep);
    },

    td_suburb_house(b, sh, ep, rng, v){
      // Manicured lawn lot with hedgerow border
      b.ditherRect(12, 12, 104, 104, _hex('#353e2f'), _hex('#5a6646'), 0.56, 0.85);
      // Paved driveway & walkway
      b.fillRect(72, 74, 24, 40, ep.stoneLit);
      b.fillRect(38, 86, 12, 28, ep.stoneLit);
      for(let y = 78; y < 112; y += 6) b.hLine(72, 95, y, ep.stoneMid, 0.45);
      // Main hipped house
      _drawHipRoof(b, sh, 20, 22, 68, 52, ep, rng, { sdx: 8, sdy: 9 });
      _drawWallBand(b, 22, 74, 64, 10, ep, rng);
      // Attached garage / side wing
      _drawGableRoof(b, sh, 68, 44, 34, 34, ep, rng, { vertical: true, wallH: 8, noWin: true, sdx: 6, sdy: 7 });
      // White garage door
      b.fillRect(72, 78, 22, 7, ep.cream);
      b.hLine(72, 93, 81, ep.stoneMid);
      _drawChimney(b, 30, 30, 8, 8, ep, false);
      // Hedgerows & patio bushes
      for(let hx = 18; hx <= 60; hx += 12){
        _drawFoliageCluster(b, sh, hx, 108, 6, [_hex('#242d22'), _hex('#415037'), _hex('#62744d'), _hex('#829466')], rng, { lobes: 4, noShadow: true });
      }
      _drawFoliageCluster(b, sh, 104, 26, 9, [_hex('#242d22'), _hex('#415037'), _hex('#62744d'), _hex('#829466')], rng, { lobes: 5 });
      if(v % 2 === 1){
        // Small backyard pool or deck
        b.fillRect(24, 90, 12, 10, ep.waterHi);
        b.strokeRect(24, 90, 12, 10, ep.marbleLit);
      }
    },

    td_villa_atrium(b, sh, ep, rng){
      const rLit = ep.isModern ? ep.roofLit : _hex('#aa7157');
      const rMid = ep.isModern ? ep.roofMid : _hex('#8a5640');
      const rDark = ep.isModern ? ep.roofDark : _hex('#633b2b');
      const rHi = ep.isModern ? ep.roofHi : _hex('#c68c6e');
      const rDeep = ep.isModern ? ep.roofDeep : _hex('#3f2419');
      // Full peristyle outer block shadow
      _addRectShadow(sh, 18, 18, 92, 92, 9, 11, ep.shadow);
      // 4 surrounding pitched wings around central courtyard
      _drawGableRoof(b, sh, 18, 18, 92, 24, ep, rng, { noShadow: true, noWall: true, style: 'terracotta', rLit, rMid, rDark, rHi, rDeep });
      _drawGableRoof(b, sh, 18, 86, 92, 24, ep, rng, { noShadow: true, noWall: true, style: 'terracotta', rLit, rMid, rDark, rHi, rDeep });
      _drawGableRoof(b, sh, 18, 40, 24, 48, ep, rng, { noShadow: true, noWall: true, vertical: true, style: 'terracotta', rLit, rMid, rDark, rHi, rDeep });
      _drawGableRoof(b, sh, 86, 40, 24, 48, ep, rng, { noShadow: true, noWall: true, vertical: true, style: 'terracotta', rLit, rMid, rDark, rHi, rDeep });
      // Central tiled marble atrium courtyard
      b.fillRect(42, 42, 44, 44, ep.marbleLit);
      b.ditherRect(42, 42, 44, 44, ep.marbleMid, ep.marbleLit, 0.55);
      // Impluvium reflecting pool
      b.fillRect(51, 51, 26, 26, ep.marbleHi);
      b.fillRect(54, 54, 20, 20, ep.waterDeep);
      b.ditherRect(54, 54, 20, 20, ep.waterMid, ep.waterHi, (x, y) => 0.7 - (x + y - 108) / 40);
      b.bresenhamLine(56, 56, 62, 56, ep.waterFoam, 1);
      // Corner colonnade columns
      [[45,45],[82,45],[45,82],[82,82],[64,45],[45,64],[82,64],[64,82]].forEach(([cx,cy])=>{
        b.fillDisk(cx, cy, 2.4, ep.marbleHi);
        b.px(cx + 1, cy + 1, ep.marbleDark);
      });
    },

    td_barn(b, sh, ep, rng){
      b.ditherEllipse(64, 65, 54, 43, ep.dirtDark, ep.dirtLit, 0.52, 0.28);
      const rLit = ep.isModern ? ep.roofLit : _hex('#7b4338');
      const rMid = ep.isModern ? ep.roofMid : _hex('#5f3128');
      const rDark = ep.isModern ? ep.roofDark : _hex('#422019');
      const rHi = ep.isModern ? ep.roofHi : _hex('#9a594a');
      const rDeep = ep.isModern ? ep.roofDeep : _hex('#2b1410');
      _drawGableRoof(b, sh, 18, 28, 90, 56, ep, rng, {
        rLit, rMid, rDark, rHi, rDeep, wallH: 14, sdx: 8, sdy: 10, noWin: true
      });
      // Gambrel accent break lines
      b.hLine(20, 106, 40, rHi, 0.7);
      b.hLine(20, 106, 70, rDeep, 0.7);
      // Wide double X-braced barn doors
      b.fillRect(50, 86, 26, 12, ep.woodDark);
      b.strokeRect(50, 86, 26, 12, ep.cream);
      b.vLine(63, 86, 97, ep.cream);
      b.bresenhamLine(51, 87, 62, 97, ep.cream, 1);
      b.bresenhamLine(62, 87, 51, 97, ep.cream, 1);
      b.bresenhamLine(64, 87, 75, 97, ep.cream, 1);
      b.bresenhamLine(75, 87, 64, 97, ep.cream, 1);
      // Hay bales & corral fence
      b.fillRect(22, 99, 14, 9, _hex('#b9a05d'));
      b.hLine(22, 35, 99, _hex('#d5bf7a'));
      b.vLine(27, 99, 107, ep.woodDark);
      b.vLine(31, 99, 107, ep.woodDark);
      _drawBarrel(b, sh, 94, 100, 5, ep);
    },

    td_warehouse(b, sh, ep, rng){
      b.ditherRect(10, 26, 108, 78, ep.stoneDark, ep.dirtMid, 0.5, 0.28);
      // Loading dock slab SE
      b.fillRect(16, 86, 94, 14, ep.stoneMid);
      b.hLine(16, 109, 86, ep.stoneHi);
      for(let x = 22; x < 106; x += 12) b.vLine(x, 86, 99, ep.stoneDeep, 0.55);
      // Twin pitched warehouse hall
      _drawGableRoof(b, sh, 14, 28, 98, 52, ep, rng, { wallH: 10, sdx: 8, sdy: 10 });
      // Roof skylight vents
      [34, 62, 90].forEach(vx => {
        b.fillRect(vx - 7, 38, 14, 8, ep.glassMid);
        b.hLine(vx - 7, vx + 6, 38, ep.glassLit);
        b.strokeRect(vx - 7, 38, 14, 8, ep.ink, 0.6);
      });
      // Dockside crates and barrels
      _drawCrate(b, sh, 22, 88, 10, 9, ep);
      _drawCrate(b, sh, 34, 89, 9, 8, ep);
      _drawCrate(b, sh, 82, 88, 11, 9, ep);
      _drawBarrel(b, sh, 98, 92, 4.5, ep);
    },

    td_windmill(b, sh, ep, rng, v){
      // Stone apron
      b.ditherEllipse(64, 66, 34, 30, ep.dirtDark, ep.stoneMid, 0.52, 0.6);
      sh.fillDisk(72, 74, 23, ep.shadow);
      // Cylindrical stone tower
      b.fillDisk(64, 64, 22, ep.stoneDark);
      b.ditherEllipse(63, 63, 21, 21, ep.stoneMid, ep.stoneLit, (x, y) => _clamp(0.75 - ((x - 52) + (y - 52)) / 36, 0.1, 0.9));
      // Masonry ring
      b.strokeEllipse(64, 64, 17, 17, ep.stoneDeep, 1, 0.45);
      // Conical timber cap
      b.ditherEllipse(64, 64, 15, 15, ep.roofDark, ep.roofLit, (x, y) => _clamp(0.8 - ((x - 54) + (y - 54)) / 28, 0.08, 0.95));
      b.fillDisk(64, 64, 4, ep.roofHi);
      // 4 sweeping lattice wooden sails with taut canvas
      const baseAng = 0.45 + v * 0.35;
      for(let i = 0; i < 4; i++){
        const ang = baseAng + (i * Math.PI) / 2;
        const dx = Math.cos(ang), dy = Math.sin(ang);
        const nx = -dy, ny = dx;
        // Cast sail shadow
        sh.bresenhamLine(64 + 9, 64 + 11, 64 + dx * 48 + 9, 64 + dy * 48 + 11, ep.shadowSoft, 6);
        // Canvas sail sheet offset to trailing edge
        const poly = [
          [64 + dx * 12, 64 + dy * 12],
          [64 + dx * 52, 64 + dy * 52],
          [64 + dx * 52 + nx * 13, 64 + dy * 52 + ny * 13],
          [64 + dx * 12 + nx * 11, 64 + dy * 12 + ny * 11]
        ];
        b.fillPoly(poly, ep.cream);
        // Lattice grid ribs on canvas
        for(let t = 0.35; t <= 0.9; t += 0.18){
          const sx = 64 + dx * (12 + t * 40);
          const sy = 64 + dy * (12 + t * 40);
          b.bresenhamLine(sx, sy, sx + nx * 12, sy + ny * 12, ep.woodMid, 1);
        }
        // Main spar timber
        b.bresenhamLine(64, 64, 64 + dx * 54, 64 + dy * 54, ep.woodDark, 2);
        b.bresenhamLine(64, 64, 64 + dx * 54, 64 + dy * 54, ep.woodHi, 1);
      }
      // Hub boss
      b.fillDisk(64, 64, 5, ep.woodDeep);
      b.fillDisk(63, 63, 3, ep.woodHi);
      // Flour sacks at base
      b.fillEllipse(42, 86, 5, 3.5, ep.cream);
      b.fillEllipse(48, 89, 4.5, 3, ep.dirtHi);
    },

    td_watchtower(b, sh, ep, rng, v){
      // Ground footing + stepped corner buttresses
      _addRectShadow(sh, 32, 32, 64, 64, 14, 16, ep.shadow);
      [[26,26],[86,26],[26,86],[86,86]].forEach(([bx,by])=>{
        b.fillRect(bx, by, 16, 16, ep.stoneDark);
        b.fillRect(bx + 1, by + 1, 13, 13, ep.stoneMid);
        b.hLine(bx, bx + 15, by, ep.stoneHi);
      });
      // Main tower wall shaft
      b.fillRect(32, 32, 64, 64, ep.stoneMid);
      // Crenellated merlons around all 4 edges
      const merlons = [32, 48, 64, 80];
      merlons.forEach(m => {
        // N edge
        b.fillRect(m, 30, 11, 8, ep.stoneHi);
        b.hLine(m, m + 10, 37, ep.stoneDark);
        // S edge
        b.fillRect(m, 90, 11, 8, ep.stoneMid);
        b.hLine(m, m + 10, 97, ep.stoneDeep);
      });
      [44, 60, 76].forEach(m => {
        b.fillRect(30, m, 8, 11, ep.stoneHi);
        b.fillRect(90, m, 8, 11, ep.stoneDark);
      });
      // Sunken interior wall-walk floor
      b.fillRect(42, 42, 44, 44, ep.stoneDark);
      b.ditherRect(42, 42, 44, 44, ep.stoneDark, ep.stoneMid, 0.48);
      if(v % 2 === 0){
        // Peaked slate turret cap inside crenellations
        _drawHipRoof(b, sh, 44, 44, 40, 40, ep, rng, { noShadow: true, inset: 0.42 });
        b.fillDisk(64, 64, 3, ep.gold);
      } else {
        // Open brazier & wooden trapdoor
        b.fillRect(46, 46, 14, 14, ep.woodMid);
        b.strokeRect(46, 46, 14, 14, ep.woodDeep);
        b.fillDisk(74, 72, 6, ep.inkDeep);
        b.fillDisk(74, 72, 4, _hex('#d97a32'));
        b.fillDisk(73, 71, 2, _hex('#f5cf6e'));
      }
      // Small crimson/gold pennant banner
      b.vLine(40, 22, 34, ep.woodDark);
      b.fillPoly([[40, 22], [54, 25], [40, 29]], _hex('#9a3b34'));
      b.hLine(40, 50, 24, ep.gold);
    },

    td_log_raft(b, sh, ep, rng){
      // Water ripples around raft
      b.bresenhamLine(12, 48, 26, 42, ep.waterFoam, 1, 0.7);
      b.bresenhamLine(12, 78, 26, 84, ep.waterFoam, 1, 0.7);
      b.bresenhamLine(20, 90, 108, 92, ep.waterHi, 1, 0.55);
      sh.fillRect(20, 44, 92, 44, ep.waterDeep);
      // 7 lashed longitudinal trunks
      for(let i = 0; i < 7; i++){
        const ly = 42 + i * 7;
        const ox = Math.round((rng() - 0.5) * 8);
        _drawLogPiece(b, 16 + ox, ly, 108 + ox, ly, 3.6, ep, rng);
      }
      // Diagonal binder logs & rope ties
      [34, 62, 90].forEach(bx => {
        b.fillRect(bx - 2, 39, 4, 50, ep.woodDark);
        b.vLine(bx - 1, 39, 88, ep.dirtHi, 0.65);
        for(let y = 42; y <= 84; y += 7) b.fillRect(bx - 2, y - 1, 4, 2, ep.dirtHi);
      });
      // Small cargo crate & steering pole
      _drawCrate(b, sh, 44, 56, 12, 11, ep);
      b.bresenhamLine(92, 62, 118, 72, ep.woodLit, 2);
      b.bresenhamLine(92, 62, 118, 72, ep.woodHi, 1);
    },

    td_crane(b, sh, ep, rng){
      // Stone quay turntable plinth
      sh.fillDisk(50, 74, 24, ep.shadow);
      b.fillDisk(46, 70, 22, ep.stoneDark);
      b.fillDisk(45, 69, 20, ep.stoneLit);
      b.strokeEllipse(46, 70, 20, 20, ep.stoneDeep, 1);
      // Timber/steel rotating A-frame base
      const frame = [[34, 62], [58, 62], [58, 78], [34, 78]];
      b.fillPoly(frame, ep.woodMid);
      b.strokePoly(frame, ep.woodDeep, 1);
      // Counterweight box
      b.fillRect(22, 64, 12, 14, ep.stoneMid);
      b.hLine(22, 33, 64, ep.stoneHi);
      // Long angled crane boom extending NE
      sh.bresenhamLine(52, 76, 108, 32, ep.shadow, 5);
      b.bresenhamLine(46, 70, 102, 24, ep.woodDark, 5);
      b.bresenhamLine(46, 70, 102, 24, ep.woodHi, 2);
      // Cross lattice ticks along boom
      for(let t = 0.2; t < 0.95; t += 0.15){
        const bx = 46 + t * 56, by = 70 - t * 46;
        b.px(Math.round(bx), Math.round(by), ep.inkDeep);
      }
      // Iron pulley sheave at boom tip
      b.fillDisk(102, 24, 4, ep.steelDark);
      b.fillDisk(101, 23, 2, ep.steelHi);
      // Cable dropping to suspended wooden crate
      b.vLine(102, 26, 48, ep.inkDeep);
      _drawCrate(b, sh, 94, 48, 16, 15, ep);
      // Straps over suspended crate
      b.hLine(94, 109, 55, ep.dirtHi);
      b.fillDisk(46, 70, 5, ep.steelMid);
      b.fillDisk(45, 69, 2.5, ep.steelHi);
    },

    td_pier_dock(b, sh, ep, rng){
      // Water ripples around pilings
      b.hLine(8, 118, 34, ep.waterFoam, 0.55);
      b.hLine(14, 114, 94, ep.waterHi, 0.55);
      sh.fillRect(14, 44, 104, 46, ep.waterDeep);
      // Longitudinal stringer beams
      b.fillRect(12, 42, 104, 4, ep.woodDeep);
      b.fillRect(12, 82, 104, 4, ep.woodDeep);
      // Individual cross-planks with dark water gaps
      for(let px = 12; px < 114; px += 6){
        const shade = rng() < 0.35 ? ep.woodHi : rng() < 0.5 ? ep.woodLit : ep.woodMid;
        b.fillRect(px, 44, 5, 40, shade);
        b.hLine(px, px + 4, 44, ep.woodHi, 0.65);
        b.hLine(px, px + 4, 83, ep.woodDeep, 0.75);
        // Nail dots
        b.px(px + 2, 46, ep.inkDeep, 0.65);
        b.px(px + 2, 81, ep.inkDeep, 0.65);
      }
      // Heavy mooring pilings protruding N & S
      [18, 48, 78, 108].forEach(px => {
        [[px, 41], [px, 87]].forEach(([x, y]) => {
          sh.fillDisk(x + 3, y + 4, 5.5, ep.waterDeep);
          b.fillDisk(x, y, 5.5, ep.woodDeep);
          b.fillDisk(x - 0.5, y - 0.5, 4, ep.woodMid);
          b.fillDisk(x - 1, y - 1, 2, ep.woodHi);
          // Rippling foam ring around piling
          b.strokeEllipse(x, y, 7.5, 7, ep.waterFoam, 1, 0.45);
        });
      });
      // Coiled rope & stacked cargo near pier head
      b.strokeEllipse(94, 64, 5, 5, ep.dirtHi, 2);
      b.fillDisk(94, 64, 2, ep.dirtDark);
      _drawBarrel(b, sh, 28, 56, 4.5, ep);
      _drawCrate(b, sh, 30, 68, 9, 8, ep);
    },

    td_barge(b, sh, ep, rng){
      // V-wake ripples
      b.bresenhamLine(8, 36, 30, 48, ep.waterFoam, 1, 0.72);
      b.bresenhamLine(8, 92, 30, 80, ep.waterFoam, 1, 0.72);
      b.bresenhamLine(14, 28, 40, 44, ep.waterHi, 1, 0.45);
      b.bresenhamLine(14, 100, 40, 84, ep.waterHi, 1, 0.45);
      // Flat-bottomed cargo barge hull pointing right (+X)
      const hull = [[18,64],[28,44],[96,44],[112,64],[96,84],[28,84]];
      _addPolyShadow(sh, hull, 5, 7, ep.waterDeep);
      b.fillPoly(hull, ep.woodDeep);
      // Inner gunwale deck
      const deck = [[24,64],[32,48],[93,48],[105,64],[93,80],[32,80]];
      b.fillPoly(deck, ep.woodMid);
      for(let y = 52; y <= 76; y += 4) b.hLine(32, 92, y, ep.woodDeep, 0.45);
      // Open cargo hold packed with freight
      b.fillRect(46, 52, 42, 24, ep.woodDark);
      _drawCrate(b, sh, 49, 55, 11, 10, ep);
      _drawCrate(b, sh, 62, 54, 12, 11, ep);
      b.fillEllipse(80, 66, 7, 5, ep.cream);
      b.fillRect(50, 67, 22, 7, ep.dirtHi);
      // Small wheelhouse/cabin at stern
      b.fillRect(28, 55, 15, 18, ep.woodLit);
      b.hLine(28, 42, 55, ep.woodHi);
      b.strokeRect(28, 55, 15, 18, ep.woodDeep);
      // Steering rudder
      b.bresenhamLine(18, 64, 6, 68, ep.woodLit, 2);
      // NW gunwale rim highlight
      b.bresenhamLine(20, 63, 28, 44, ep.woodHi, 1);
      b.hLine(28, 96, 44, ep.woodHi);
    },

    td_field_plowed(b, sh, ep, rng){
      const poly = [[16, 26], [108, 20], [116, 98], [20, 106]];
      // Soft grass headland rim
      b.fillPoly(poly, ep.grassMid);
      // Inner plowed furrows (Bayer-dithered warm/cool soil stripes)
      const inner = [[22, 32], [102, 26], [110, 92], [26, 100]];
      b.ditherPoly(inner, ep.dirtDeep, ep.dirtMid, (x, y) => {
        const stripe = Math.sin((y - x * 0.08) * 0.68);
        return 0.5 + stripe * 0.45;
      });
      // Highlight furrow crests
      for(let fy = 34; fy < 98; fy += 9){
        b.bresenhamLine(26, fy, 104, fy - 5, ep.dirtHi, 1, 0.55);
        b.bresenhamLine(26, fy + 2, 104, fy - 3, ep.dirtDeep, 1, 0.55);
      }
      // Rustic wooden rail fence along N & W borders
      b.bresenhamLine(16, 26, 108, 20, ep.woodLit, 2);
      b.bresenhamLine(16, 26, 20, 106, ep.woodLit, 2);
      for(let i = 0; i <= 6; i++){
        const fx = 16 + i * 15, fy = 26 - i;
        b.fillRect(fx - 1, fy - 2, 3, 4, ep.woodDeep);
      }
      // Small stone pile corner
      b.fillDisk(98, 92, 4, ep.stoneMid);
      b.fillDisk(103, 94, 3, ep.stoneLit);
    },

    td_orchard(b, sh, ep, rng, v){
      // Dappled meadow grass base
      b.ditherEllipse(64, 64, 54, 50, ep.grassDark, ep.grassMid, 0.58, 0.72);
      // Neat 3x3 orchard rows
      const fruits = [_hex('#b9483b'), _hex('#d59d45'), _hex('#d8d0c4'), _hex('#c86842')];
      const fCol = fruits[v % fruits.length];
      for(let gy = 0; gy < 3; gy++){
        for(let gx = 0; gx < 3; gx++){
          const cx = 30 + gx * 34 + Math.round((rng() - 0.5) * 4);
          const cy = 30 + gy * 34 + Math.round((rng() - 0.5) * 4);
          const r = 11 + Math.round(rng() * 3);
          _drawFoliageCluster(b, sh, cx, cy, r, [_hex('#272f27'), _hex('#45513d'), _hex('#657253'), _hex('#899469')], rng, {
            lobes: 5, fruitCol: fCol, fruitCount: 4, sdx: 4, sdy: 5
          });
        }
      }
    },

    td_pine_cluster(b, sh, ep, rng){
      // Dark forest floor duff
      b.ditherEllipse(64, 66, 48, 44, _hex('#1d2224'), _hex('#2e342d'), 0.45, 0.45);
      const trees = [
        [44, 40, 22], [82, 42, 19], [36, 76, 20],
        [78, 80, 21], [62, 58, 25], [60, 88, 16]
      ];
      trees.sort((a, c) => a[1] - c[1]);
      trees.forEach(([x, y, r]) => {
        _drawPineCrown(b, sh, x + (rng() - 0.5) * 5, y + (rng() - 0.5) * 5, r, rng);
      });
    },

    td_tree_cluster(b, sh, ep, rng){
      b.ditherEllipse(64, 66, 48, 44, ep.grassDark, ep.grassMid, 0.42, 0.42);
      const ramp = [_hex('#262d26'), _hex('#434d3f'), _hex('#626d54'), _hex('#87906c')];
      const trees = [
        [42, 44, 21], [82, 46, 19], [40, 80, 20],
        [80, 78, 22], [62, 60, 24]
      ];
      trees.sort((a, c) => a[1] - c[1]);
      trees.forEach(([x, y, r]) => {
        _drawFoliageCluster(b, sh, x + (rng() - 0.5) * 6, y + (rng() - 0.5) * 6, r, ramp, rng, { lobes: 6 });
      });
    },

    td_cliff_outcrop(b, sh, ep, rng){
      // Jagged cliff escarpment shadow SE
      const basePts = [[16, 48], [32, 22], [74, 18], [108, 42], [112, 82], [82, 108], [38, 104], [14, 80]];
      _addPolyShadow(sh, basePts, 7, 9, ep.shadow);
      // Lower stratified cliff drop-off face
      b.ditherPoly(basePts, ep.stoneDeep, ep.stoneDark, (x, y) => _clamp(0.65 - (y - 50) / 70, 0.1, 0.9));
      // Vertical rock fissures on SE escarpment
      for(let fx = 28; fx < 102; fx += 10){
        b.bresenhamLine(fx, 62 + (rng() * 10), fx + 4, 96 + (rng() * 8), ep.inkDeep, 1, 0.72);
        b.bresenhamLine(fx + 2, 64 + (rng() * 8), fx + 5, 92 + (rng() * 8), ep.stoneHi, 1, 0.3);
      }
      // Mid stepped rock ledge
      const midPts = [[22, 44], [36, 24], [70, 22], [94, 40], [92, 68], [66, 82], [30, 76]];
      b.ditherPoly(midPts, ep.stoneDark, ep.stoneMid, (x, y) => _clamp(0.75 - ((x - 40) + (y - 34)) / 90, 0.12, 0.92));
      // Upper flat grassy NW plateau crest
      const topPts = [[28, 40], [42, 26], [68, 25], [82, 38], [76, 56], [48, 62], [30, 54]];
      b.ditherPoly(topPts, ep.grassMid, ep.grassLit, (x, y) => _clamp(0.7 - (x + y - 65) / 80, 0.15, 0.92));
      b.strokePoly(topPts, ep.stoneHi, 1, 0.65);
      // Small scrub bush & scree pebbles
      _drawFoliageCluster(b, sh, 42, 38, 6, [ep.grassDark, ep.grassMid, ep.grassLit, ep.grassHi], rng, { lobes: 4, noShadow: true });
      for(let i = 0; i < 10; i++){
        b.fillDisk(28 + rng() * 76, 94 + rng() * 16, 1.5 + rng() * 2, rng() < 0.5 ? ep.stoneMid : ep.stoneLit);
      }
    },

    /* ---------- 192x192 (9) ---------- */
    td_sawmill(b, sh, ep, rng){
      // Broad sawdust apron yard
      b.ditherRect(14, 24, 164, 140, ep.dirtDark, ep.dirtLit, 0.52, 0.34);
      // Flowing mill raceway canal on east flank
      b.fillRect(136, 22, 28, 146, ep.waterDeep);
      b.ditherRect(138, 22, 24, 146, ep.waterMid, ep.waterHi, (x, y) => 0.35 + Math.sin(y * 0.28) * 0.32);
      b.vLine(136, 22, 167, ep.stoneMid);
      b.vLine(164, 22, 167, ep.stoneDark);
      // White foam churning below waterwheel
      for(let fy = 98; fy < 146; fy += 6){
        b.hLine(140, 158, fy, ep.waterFoam, 0.65);
      }
      // Main long sawmill hall
      _drawGableRoof(b, sh, 28, 42, 106, 68, ep, rng, {
        dormer: false, wallH: 14, sdx: 10, sdy: 12
      });
      // Clerestory saw-vent strip along ridge
      b.fillRect(46, 70, 70, 10, ep.glassMid);
      b.hLine(46, 115, 70, ep.glassLit);
      b.strokeRect(46, 70, 70, 10, ep.ink, 0.65);
      // Rotating spoked waterwheel mounted in raceway
      b.fillRect(133, 56, 16, 46, ep.woodDeep);
      for(let wy = 58; wy < 100; wy += 6){
        b.fillRect(134, wy, 14, 3, ep.woodLit);
        b.hLine(134, 147, wy, ep.woodHi);
      }
      b.strokeRect(133, 56, 16, 46, ep.ink, 0.8);
      // Boiler brick chimney with smoke
      _drawChimney(b, 42, 50, 14, 14, ep, true);
      // Intake log stack (south-west)
      for(let i = 0; i < 4; i++) _drawLogPiece(b, 26, 134 + i * 7, 74, 134 + i * 7, 3.6, ep, rng);
      // Fresh cut lumber boards (south-east of hall)
      for(let ly = 132; ly < 156; ly += 4){
        b.fillRect(86, ly, 42, 3, ly < 142 ? ep.woodHi : ep.woodLit);
        b.hLine(86, 127, ly + 3, ep.woodDeep);
      }
      // Side awning shed & crane chute
      b.fillRect(18, 60, 10, 32, ep.woodDark);
      b.vLine(18, 60, 91, ep.woodHi);
    },

    td_factory(b, sh, ep, rng){
      // Paved industrial yard
      b.ditherRect(14, 24, 164, 142, ep.stoneDark, ep.stoneMid, 0.45, 0.30);
      const x = 28, y = 44, w = 136, h = 92;
      _addRectShadow(sh, x, y, w, h, 14, 18, ep.shadow);
      // Brick/concrete factory shell wall band
      _drawWallBand(b, x + 2, y + h, w - 4, 14, ep, rng, {
        col: ep.isContemporary ? ep.steelDark : ep.brickMid
      });
      // Iconic 4-bay sawtooth north-light skylight roof
      const bays = 4, bw = w / bays;
      for(let i = 0; i < bays; i++){
        const bx = Math.round(x + i * bw);
        const curW = Math.round(bw);
        const glassW = Math.round(curW * 0.44);
        // Glass skylight NW slope
        b.ditherRect(bx, y, glassW, h, ep.glassMid, ep.glassLit, (px, py) => 0.72 - (px - bx) / glassW * 0.35);
        for(let gy = y + 8; gy < y + h - 4; gy += 12) b.hLine(bx, bx + glassW - 1, gy, ep.steelDark, 0.65);
        // Shaded slate/metal SE slope
        b.ditherRect(bx + glassW, y, curW - glassW, h, ep.roofDark, ep.roofDeep, (px, py) => (px - bx - glassW) / (curW - glassW) * 0.65);
        b.vLine(bx + glassW, y, y + h - 1, ep.steelHi);
        b.vLine(bx, y, y + h - 1, ep.ink, 0.75);
      }
      b.strokeRect(x, y, w, h, ep.ink, 0.85);
      // Twin tall brick smokestacks casting long SE shadows
      [[44, 52], [72, 52]].forEach(([sx, sy]) => {
        sh.fillPoly([[sx - 8, sy], [sx + 8, sy - 8], [sx + 58, sy + 52], [sx + 42, sy + 64]], ep.shadow);
        b.fillDisk(sx, sy, 11, ep.brickDark);
        b.fillDisk(sx - 1, sy - 1, 9, ep.brickMid);
        b.strokeEllipse(sx, sy, 11, 11, ep.steelDark, 1);
        b.fillDisk(sx, sy, 5.5, ep.inkDeep);
        // Subtle drifting smoke puff
        b.fillDisk(sx + 10, sy + 10, 6, _hex('#8f8880', 110));
        b.fillDisk(sx + 18, sy + 18, 7, _hex('#a69e96', 72));
      });
      // Rooftop water tank
      b.fillDisk(138, 66, 9, ep.woodDark);
      b.fillDisk(137, 65, 7, ep.woodLit);
      b.strokeEllipse(138, 66, 9, 9, ep.steelDark, 1);
      // Industrial crates & barrels in loading yard
      _drawCrate(b, sh, 34, 152, 12, 10, ep);
      _drawCrate(b, sh, 49, 152, 11, 10, ep);
      _drawBarrel(b, sh, 138, 154, 5.5, ep);
      _drawBarrel(b, sh, 150, 154, 5.5, ep);
    },

    td_station(b, sh, ep, rng){
      // Gravel ballast track bed spanning horizontally along south edge
      b.ditherRect(8, 122, 176, 42, ep.stoneDark, ep.dirtMid, 0.56);
      // Twin parallel rail tracks + wooden sleepers
      [134, 150].forEach(ty => {
        for(let sx = 10; sx < 182; sx += 9){
          b.fillRect(sx, ty - 5, 3, 10, ep.woodDeep);
        }
        b.hLine(8, 183, ty - 3, ep.steelHi);
        b.hLine(8, 183, ty - 2, ep.steelDark);
        b.hLine(8, 183, ty + 3, ep.steelHi);
        b.hLine(8, 183, ty + 4, ep.steelDark);
      });
      // Passenger platform slab
      b.fillRect(16, 102, 160, 22, ep.stoneLit);
      b.hLine(16, 175, 102, ep.stoneHi);
      b.hLine(16, 175, 122, ep.gold, 0.72); // safety line
      for(let px = 28; px < 170; px += 16) b.vLine(px, 102, 122, ep.stoneMid, 0.5);
      // Platform glass-and-iron canopy awning
      _drawGableRoof(b, sh, 20, 82, 152, 26, ep, rng, {
        style: 'panel', rLit: ep.glassLit, rMid: ep.glassMid, rDark: ep.steelDark, rHi: _hex('#c2dae8'), rDeep: ep.inkDeep,
        noWall: true, sdx: 6, sdy: 8
      });
      // Grand station headhouse behind platform
      _drawGableRoof(b, sh, 36, 30, 120, 54, ep, rng, {
        dormer: false, wallH: 8, sdx: 10, sdy: 12
      });
      // Central clock-tower cupola
      _drawHipRoof(b, sh, 76, 36, 40, 40, ep, rng, {
        rLit: ep.marbleHi, rMid: ep.marbleLit, rDark: ep.marbleDark, rHi: ep.cream, rDeep: ep.stoneDeep, inset: 0.36
      });
      b.fillDisk(96, 56, 6, ep.gold);
      b.fillDisk(96, 56, 4, ep.cream);
      b.vLine(96, 53, 56, ep.inkDeep);
      b.hLine(96, 98, 56, ep.inkDeep);
      // Platform benches & luggage crates
      b.fillRect(36, 112, 16, 4, ep.woodDark);
      b.fillRect(140, 112, 16, 4, ep.woodDark);
      _drawCrate(b, sh, 160, 108, 9, 8, ep);
    },

    td_skyscraper(b, sh, ep, rng){
      if(!ep.isModern){
        // Graceful monumental stone/brick civic spire or clocktower for pre-modern eras
        _addRectShadow(sh, 54, 52, 84, 84, 34, 42, ep.shadow);
        b.fillRect(54, 52, 84, 84, ep.stoneDark);
        b.fillRect(56, 54, 80, 80, ep.stoneMid);
        b.hLine(54, 137, 52, ep.stoneHi);
        b.vLine(54, 52, 135, ep.stoneHi);
        // Corner buttresses
        [[50,48],[128,48],[50,126],[128,126]].forEach(([bx,by])=>{
          b.fillRect(bx, by, 16, 16, ep.stoneLit);
          b.strokeRect(bx, by, 16, 16, ep.stoneDeep);
        });
        _drawHipRoof(b, sh, 66, 64, 60, 60, ep, rng, { noShadow: true, inset: 0.44 });
        b.fillDisk(96, 94, 7, ep.gold);
        b.fillDisk(95, 93, 3, ep.cream);
        return;
      }
      // Dramatic tall setback skyscraper casting true extruded rectangular SE shadow
      const x1 = 44, y1 = 42, w1 = 100, h1 = 96;
      sh.fillPoly([[x1 + w1, y1], [x1 + w1 + 42, y1 + 46], [x1 + w1 + 42, y1 + h1 + 46], [x1 + 42, y1 + h1 + 46], [x1, y1 + h1]], ep.shadow);
      // Visible glass curtain wall base band SE
      _drawWallBand(b, x1, y1 + h1, w1, 14, ep, rng, { col: ep.glassDark });
      // Base podium tier
      b.fillRect(x1, y1, w1, h1, ep.steelDark);
      b.ditherRect(x1 + 2, y1 + 2, w1 - 4, h1 - 4, ep.steelDark, ep.steelMid, (px, py) => _clamp(0.75 - ((px - x1) + (py - y1)) / 180, 0.1, 0.9));
      b.hLine(x1, x1 + w1 - 1, y1, ep.steelHi);
      b.vLine(x1, y1, y1 + h1 - 1, ep.steelHi);
      // Grid of glass mullions on podium terrace
      for(let gx = x1 + 10; gx < x1 + w1 - 4; gx += 10) b.vLine(gx, y1 + 2, y1 + h1 - 3, ep.glassDark, 0.55);
      // Setback mid tower tier
      const x2 = 58, y2 = 56, w2 = 72, h2 = 68;
      sh.fillRect(x2 + 6, y2 + 7, w2, h2, ep.shadowSoft);
      b.fillRect(x2, y2, w2, h2, ep.glassMid);
      b.ditherRect(x2 + 2, y2 + 2, w2 - 4, h2 - 4, ep.glassDark, ep.glassLit, (px, py) => _clamp(0.78 - ((px - x2) + (py - y2)) / 120, 0.12, 0.92));
      b.hLine(x2, x2 + w2 - 1, y2, _hex('#d6e8f5'));
      b.vLine(x2, y2, y2 + h2 - 1, _hex('#d6e8f5'));
      b.strokeRect(x2, y2, w2, h2, ep.ink, 0.75);
      // Inner mechanical penthouse + HVAC chillers
      b.fillRect(74, 70, 38, 28, ep.steelMid);
      b.strokeRect(74, 70, 38, 28, ep.ink, 0.7);
      b.fillRect(78, 74, 12, 10, ep.steelHi);
      b.fillRect(94, 74, 14, 10, ep.steelDark);
      b.fillDisk(85, 90, 5, ep.steelDark);
      b.fillDisk(84, 89, 3, ep.steelHi);
      // Crisp painted "H" helipad circle (contemporary)
      if(ep.isContemporary){
        b.fillDisk(106, 108, 12, ep.steelDark);
        b.strokeEllipse(106, 108, 10, 10, _hex('#d8dce2'), 1);
        b.vLine(103, 103, 113, _hex('#f0d068'));
        b.vLine(109, 103, 113, _hex('#f0d068'));
        b.hLine(103, 109, 108, _hex('#f0d068'));
      }
      // Aviation beacon antenna
      b.bresenhamLine(94, 84, 104, 72, ep.steelHi, 1);
      b.fillDisk(104, 72, 2.2, _hex('#e05248'));
    },

    td_temple(b, sh, ep, rng){
      // Stepped marble stylobate podium + grand front staircase
      _addRectShadow(sh, 26, 30, 140, 116, 14, 16, ep.shadow);
      b.fillRect(26, 30, 140, 116, ep.marbleDark);
      b.fillRect(30, 34, 132, 108, ep.marbleMid);
      b.fillRect(34, 38, 124, 100, ep.marbleHi);
      // Grand front staircase (east side / bottom)
      for(let s = 0; s < 4; s++){
        b.fillRect(66, 138 + s * 3, 60, 2, s % 2 ? ep.marbleLit : ep.marbleHi);
      }
      // Perimeter peristyle colonnade (marble fluted dots)
      for(let cx = 38; cx <= 154; cx += 19){
        [[cx, 42], [cx, 132]].forEach(([px, py]) => {
          b.fillDisk(px + 2, py + 2, 4.5, ep.inkDeep, 0.55);
          b.fillDisk(px, py, 4.5, ep.marbleHi);
          b.px(px + 1, py + 1, ep.marbleDark);
        });
      }
      for(let cy = 60; cy <= 114; cy += 18){
        [[38, cy], [154, cy]].forEach(([px, py]) => {
          b.fillDisk(px, py, 4.5, ep.marbleHi);
          b.px(px + 1, py + 1, ep.marbleDark);
        });
      }
      // Pedimented pitched terracotta/marble sanctuary roof
      const rLit = ep.isModern ? ep.roofLit : _hex('#a86f54');
      const rMid = ep.isModern ? ep.roofMid : _hex('#86533e');
      const rDark = ep.isModern ? ep.roofDark : _hex('#60392a');
      const rHi = ep.isModern ? ep.roofHi : _hex('#c88d6e');
      const rDeep = ep.isModern ? ep.roofDeep : _hex('#3d2218');
      _drawGableRoof(b, sh, 44, 48, 104, 78, ep, rng, {
        style: 'terracotta', rLit, rMid, rDark, rHi, rDeep, noShadow: true, noWall: true
      });
      // Ornate gold acroteria finials at roof corners & ridge center
      [[45,49],[146,49],[45,124],[146,124],[96,87]].forEach(([ax, ay]) => {
        b.fillDisk(ax, ay, 3.5, ep.gold);
        b.px(ax - 1, ay - 1, ep.cream);
      });
    },

    td_fort_bastion(b, sh, ep, rng){
      // Star/angled bastion footprint matching citystamps.js orientation
      const outer = [[34, 34], [122, 34], [166, 96], [122, 158], [34, 158], [62, 96]];
      _addPolyShadow(sh, outer, 16, 18, ep.shadow);
      // Massive battered stone outer scarp
      b.ditherPoly(outer, ep.stoneDark, ep.stoneMid, (x, y) => _clamp(0.72 - (x + y - 90) / 180, 0.12, 0.9));
      b.strokePoly(outer, ep.ink, 2, 0.85);
      // Stone wall-walk parapet ring
      const mid = outer.map(([x, y]) => [90 + (x - 90) * 0.78, 96 + (y - 96) * 0.78]);
      b.fillPoly(mid, ep.stoneLit);
      b.strokePoly(mid, ep.stoneDeep, 1);
      // Individual crenellated merlons along NW/SE edges
      for(let mx = 42; mx <= 116; mx += 12){
        b.fillRect(mx, 32, 7, 6, ep.stoneHi);
        b.fillRect(mx, 154, 7, 6, ep.stoneMid);
      }
      // Interior turf parade terreplein
      const core = outer.map(([x, y]) => [90 + (x - 90) * 0.50, 96 + (y - 96) * 0.50]);
      b.ditherPoly(core, ep.grassDark, ep.grassMid, 0.55);
      // Corner sentry roundels / turrets
      [[38, 38], [120, 38], [156, 96], [120, 154], [38, 154]].forEach(([tx, ty]) => {
        b.fillDisk(tx, ty, 10, ep.stoneDark);
        b.fillDisk(tx - 1, ty - 1, 8, ep.stoneHi);
        b.fillDisk(tx, ty, 4, ep.roofDark);
      });
      // Guardhouse inside bastion courtyard
      _drawGableRoof(b, sh, 72, 78, 46, 32, ep, rng, { wallH: 6, sdx: 5, sdy: 6 });
      // Dark cannon embrasures
      [[48,44],[110,44],[144,96],[110,148]].forEach(([ex, ey]) => b.fillDisk(ex, ey, 3.5, ep.inkDeep));
    },

    td_bridge_wood(b, sh, ep, rng){
      // Swirling river ripples beneath span
      b.hLine(62, 130, 56, ep.waterFoam, 0.55);
      b.hLine(68, 124, 138, ep.waterHi, 0.55);
      sh.fillRect(14, 72, 164, 62, ep.waterDeep);
      // Stone/log bank abutments (W & E)
      b.fillRect(8, 56, 20, 80, ep.stoneMid);
      b.fillRect(164, 56, 20, 80, ep.stoneDark);
      b.strokeRect(8, 56, 20, 80, ep.stoneDeep);
      b.strokeRect(164, 56, 20, 80, ep.stoneDeep);
      // Heavy timber deck with individual cross-planks
      for(let px = 24; px < 168; px += 7){
        const shade = rng() < 0.35 ? ep.woodHi : rng() < 0.55 ? ep.woodLit : ep.woodMid;
        b.fillRect(px, 68, 6, 56, shade);
        b.hLine(px, px + 5, 68, ep.woodHi, 0.65);
        b.hLine(px, px + 5, 123, ep.woodDeep, 0.75);
      }
      // Side wheel-guards and railing stanchions casting neat picket shadows
      b.fillRect(20, 64, 152, 6, ep.woodDark);
      b.hLine(20, 171, 64, ep.woodHi);
      b.fillRect(20, 122, 152, 6, ep.woodDeep);
      for(let rx = 28; rx <= 164; rx += 16){
        b.fillRect(rx, 63, 4, 7, ep.woodHi);
        b.fillRect(rx, 121, 4, 7, ep.woodDark);
        // Picket shadow across deck
        b.bresenhamLine(rx + 2, 70, rx + 7, 79, ep.ao, 1, 0.55);
      }
      // Mid-stream piling cutwaters poking N & S
      [64, 128].forEach(cx => {
        b.fillDisk(cx, 60, 5, ep.woodDeep);
        b.fillDisk(cx, 132, 5, ep.woodDeep);
        b.strokeEllipse(cx, 60, 8, 6, ep.waterFoam, 1, 0.5);
      });
    },

    td_bridge_stone(b, sh, ep, rng){
      sh.fillRect(10, 74, 172, 68, ep.waterDeep);
      // Cutwater triangular stone piers poking N & S with river foam
      [64, 128].forEach(px => {
        b.fillPoly([[px - 10, 62], [px, 42], [px + 10, 62]], ep.stoneLit);
        b.strokePoly([[px - 10, 62], [px, 42], [px + 10, 62]], ep.stoneDeep, 1);
        b.fillPoly([[px - 10, 130], [px, 150], [px + 10, 130]], ep.stoneDark);
        b.strokePoly([[px - 10, 130], [px, 150], [px + 10, 130]], ep.stoneDeep, 1);
        // Swirling wake foam upstream
        b.bresenhamLine(px - 12, 46, px, 38, ep.waterFoam, 1, 0.72);
        b.bresenhamLine(px + 12, 46, px, 38, ep.waterFoam, 1, 0.72);
      });
      // Cobbled stone roadway deck with worn wheel ruts
      b.ditherRect(10, 66, 172, 60, ep.dirtMid, ep.stoneLit, 0.54);
      b.hLine(12, 179, 86, ep.dirtDark, 0.35);
      b.hLine(12, 179, 106, ep.dirtDark, 0.35);
      // Thick ashlar stone parapets (N lit, S shaded) with capstones
      b.fillRect(8, 60, 176, 12, ep.stoneHi);
      b.fillRect(8, 120, 176, 12, ep.stoneMid);
      for(let jx = 18; jx < 180; jx += 18){
        b.vLine(jx, 60, 71, ep.stoneDark, 0.65);
        b.vLine(jx, 120, 131, ep.stoneDeep, 0.65);
      }
      // Curved arch voussoir shadow hint on SE edge
      b.fillRect(36, 132, 24, 3, ep.stoneDeep);
      b.fillRect(84, 132, 24, 3, ep.stoneDeep);
      b.fillRect(132, 132, 24, 3, ep.stoneDeep);
    },

    td_bridge_steel(b, sh, ep, rng){
      sh.fillRect(10, 72, 172, 64, ep.waterDeep);
      // Concrete abutments
      b.fillRect(6, 54, 22, 84, ep.stoneLit);
      b.fillRect(164, 54, 22, 84, ep.stoneMid);
      b.strokeRect(6, 54, 22, 84, ep.stoneDeep);
      b.strokeRect(164, 54, 22, 84, ep.stoneDeep);
      // Asphalt/slate roadway deck
      b.fillRect(26, 68, 140, 56, ep.steelDark);
      // Dashed yellow/white lane markings in modern/contemporary
      if(ep.isModern){
        for(let lx = 34; lx < 160; lx += 16) b.fillRect(lx, 95, 8, 2, ep.gold);
      }
      // Diagonal truss shadows cast across roadway
      const bays = 4, x0 = 26, bw = 140 / bays;
      for(let i = 0; i < bays; i++){
        const bx = Math.round(x0 + i * bw);
        const bx2 = Math.round(x0 + (i + 1) * bw);
        sh.bresenhamLine(bx + 4, 70, bx2 + 4, 122, ep.shadowSoft, 3);
      }
      // Soaring riveted steel Warren/Pratt overhead X-truss girders
      b.fillRect(26, 64, 140, 5, ep.steelHi);
      b.fillRect(26, 123, 140, 5, ep.steelMid);
      for(let i = 0; i < bays; i++){
        const bx = Math.round(x0 + i * bw);
        const bx2 = Math.round(x0 + (i + 1) * bw);
        b.bresenhamLine(bx, 66, bx2, 125, ep.steelMid, 3);
        b.bresenhamLine(bx, 66, bx2, 125, ep.steelHi, 1);
        b.bresenhamLine(bx2, 66, bx, 125, ep.steelMid, 3);
        b.bresenhamLine(bx2, 66, bx, 125, ep.steelHi, 1);
        b.vLine(bx, 64, 127, ep.steelHi, 0.9);
        // Gusset plate rivet node
        b.fillDisk(bx, 66, 3, ep.steelLit);
        b.fillDisk(bx, 125, 3, ep.steelDark);
      }
      b.vLine(166, 64, 127, ep.steelMid, 0.9);
      // Mid-stream concrete cutwater pier & foam
      b.fillPoly([[86, 58], [96, 44], [106, 58]], ep.stoneLit);
      b.bresenhamLine(84, 48, 96, 40, ep.waterFoam, 1, 0.72);
    }
  };

  /* ============================================================
     SPRITE GENERATION, CACHE & PUBLIC DRAW API
     ============================================================ */
  function _renderCityPixelSprite(key, era, variant, tier){
    const T = tier || CITY_PIXEL_TIERS[key] || 128;
    const ep = _eraPal(era, variant);
    const seed = (_hashStr(key + '|' + ep.era + '|' + variant) >>> 0);
    const rng = _rng(seed);
    const sh = createPixelBuf(T, T);
    const solid = createPixelBuf(T, T);

    const drawer = DRAWERS[key];
    if(drawer){
      drawer(solid, sh, ep, rng, variant);
    } else {
      // Defensive marker (should never trigger: all 36 td_* have dedicated drawers)
      const p = Math.round(T * 0.25);
      solid.fillRect(p, p, T - p * 2, T - p * 2, ep.stoneMid);
      solid.strokeRect(p, p, T - p * 2, T - p * 2, ep.ink);
    }

    // Apply selective 1px dark outline to solid sprite silhouette (except translucent smoke)
    if(key !== 'td_smoke_wisp'){
      solid.applySelectiveOutline(ep.ink, ep.inkLit, 190);
    }

    // Composite outlined solid sprite over soft un-outlined SE cast shadow
    sh.composeOver(solid);
    return sh.toCanvas();
  }

  function getCityPixelSprite(key, era, variant, tier){
    const safeKey = String(key || '');
    const safeEra = era || 'frontier';
    const safeVar = ((variant | 0) % N_VARIANTS + N_VARIANTS) % N_VARIANTS;
    const T = tier || CITY_PIXEL_TIERS[safeKey] || 128;
    const cKey = safeKey + '|' + safeEra + '|' + safeVar + '|' + T;
    let spr = _cityPixelCache.get(cKey);
    if(spr){
      _cacheStats.hits++;
      return spr;
    }
    const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : 0;
    spr = _renderCityPixelSprite(safeKey, safeEra, safeVar, T);
    if(t0) _cacheStats.genMs += (performance.now() - t0);
    _cacheStats.misses++;
    _cityPixelCache.set(cKey, spr);
    return spr;
  }

  function drawCityPixelStamp(g, key, size, meta){
    const sz = size || 64;
    const era = (meta && meta.era)
      || (typeof S !== 'undefined' && S.cityMeta && S.cityMeta.era)
      || 'frontier';
    const seed = (meta && typeof meta.seed === 'number') ? meta.seed : _hashStr(key);
    const variant = (seed >>> 0) % N_VARIANTS;
    const T = CITY_PIXEL_TIERS[key] || 128;
    const spr = getCityPixelSprite(key, era, variant, T);

    const prevSmooth = g.imageSmoothingEnabled;
    const prevQuality = ('imageSmoothingQuality' in g) ? g.imageSmoothingQuality : undefined;
    try {
      g.imageSmoothingEnabled = false;
      g.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
    } finally {
      g.imageSmoothingEnabled = prevSmooth;
      if(prevQuality !== undefined) g.imageSmoothingQuality = prevQuality;
    }
  }

  function clearCityPixelCache(){
    _cityPixelCache.clear();
    _cacheStats.hits = 0;
    _cacheStats.misses = 0;
    _cacheStats.genMs = 0;
  }

  function getCityPixelCacheStats(){
    return {
      entries: _cityPixelCache.size,
      hits: _cacheStats.hits,
      misses: _cacheStats.misses,
      genMs: Math.round(_cacheStats.genMs * 100) / 100,
      tiers: Object.keys(CITY_PIXEL_TIERS).length
    };
  }

  const _G = (typeof window !== 'undefined') ? window : globalThis;
  _G.drawCityPixelStamp = drawCityPixelStamp;
  _G.getCityPixelSprite = getCityPixelSprite;
  _G.CITY_PIXEL_TIERS = CITY_PIXEL_TIERS;
  _G.clearCityPixelCache = clearCityPixelCache;
  _G._cityPixelCache = _cityPixelCache;
  _G.getCityPixelCacheStats = getCityPixelCacheStats;
})();
