/* RealmForge — Hi-Bit Pixel Art Multi-Variant Relief Stamps
   25 procedural Hi-Bit Pixel Art relief stamps (5 families x 5 variants) rendered
   directly onto ImageData pixel grids (112x112 mountains/snowpeaks, 96x96 hills/spurs/landforms):
   - Standard Mountains (5): rl_mountain_spire, rl_mountain_twin, rl_mountain_ridge, rl_mountain_broad, rl_mountain_crag
   - Snowpeaks (5):          rl_snowpeak_horn, rl_snowpeak_twin, rl_snowpeak_ridge, rl_snowpeak_broad, rl_snowpeak_arrete
   - Rolling Hills (5):      rl_hill_dome, rl_hill_twin, rl_hill_ridge, rl_hill_cluster, rl_hill_wooded
   - Foothills / Spurs (5):  rl_spur_rocky, rl_spur_slope, rl_spur_knoll, rl_spur_saddle, rl_spur_scree
   - Depressions / Landforms (5): rl_valley_pass, rl_canyon_gorge, rl_plateau_mesa, rl_basin_hollow, rl_cliff_escarpment

   Features:
   - Deterministic PRNG (mulberry32) & integer pixel hashing (zero Math.random())
   - Bayer 4x4 ordered dithering into quantized 6-stop rock/snow/grass/earth ramps
   - Consistent NW -> SE directional lighting computed AFTER X-mirroring geometry
   - 1px selective dark pixel outlines + internal front-vs-back peak separation
   - Bayer-dithered feathered earthen bases & scattered 1-2px scree/boulder pixels
   - Full adaptation to 4 Atlas presets (incl. copperplate stippled engraved), 6 map styles & 4 biome tones
   - Crisp pixel rendering (imageSmoothingEnabled = false, restored in try/finally)
   Spliced into index.html by tools/build.py; do not edit the built file. */

(function(){
  'use strict';

  const RELIEF_STAMP_IDS = [
    // Standard Mountains (5)
    'rl_mountain_spire', 'rl_mountain_twin', 'rl_mountain_ridge', 'rl_mountain_broad', 'rl_mountain_crag',
    // Snowpeaks (5)
    'rl_snowpeak_horn', 'rl_snowpeak_twin', 'rl_snowpeak_ridge', 'rl_snowpeak_broad', 'rl_snowpeak_arrete',
    // Rolling Hills (5)
    'rl_hill_dome', 'rl_hill_twin', 'rl_hill_ridge', 'rl_hill_cluster', 'rl_hill_wooded',
    // Foothills / Spurs (5)
    'rl_spur_rocky', 'rl_spur_slope', 'rl_spur_knoll', 'rl_spur_saddle', 'rl_spur_scree',
    // Depressions / Valleys / Canyons / Plateaus / Escarpments (5)
    'rl_valley_pass', 'rl_canyon_gorge', 'rl_plateau_mesa', 'rl_basin_hollow', 'rl_cliff_escarpment'
  ];

  const RELIEF_ID_SET = new Set(RELIEF_STAMP_IDS);
  const _reliefStampCache = new Map();
  const _cacheStats = { hits: 0, misses: 0, genMs: 0 };

  const BAYER4 = [
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5
  ];

  function isReliefStamp(id){
    if(typeof id !== 'string') return false;
    const key = id.startsWith('png:') ? id.slice(4) : id;
    return RELIEF_ID_SET.has(key);
  }

  function _hashStr(s){
    let h = 2166136261 >>> 0;
    const str = String(s || '');
    for(let i = 0; i < str.length; i++){
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function mulberry32(seed){
    let a = (seed >>> 0) || 1;
    return function(){
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function _ihash(x, y, s){
    let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function _vnoise(x, y, s){
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = _ihash(xi, yi, s), b = _ihash(xi + 1, yi, s);
    const c = _ihash(xi, yi + 1, s), d = _ihash(xi + 1, yi + 1, s);
    return (a + (b - a) * u) + ((c - a) + (a - b - c + d) * u) * v;
  }

  function _fbm(x, y, s, oct){
    let sum = 0, amp = 0.5, freq = 1, norm = 0;
    for(let i = 0; i < (oct || 3); i++){
      sum += _vnoise(x * freq, y * freq, s + i * 97) * amp;
      norm += amp; amp *= 0.5; freq *= 2.02;
    }
    return sum / (norm || 1);
  }

  function _clamp(v, a, b){ return v < a ? a : (v > b ? b : v); }
  function _smoothstep(a, b, x){
    const t = _clamp((x - a) / ((b - a) || 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function _mixRgb(a, b, t){
    const k = _clamp(t, 0, 1);
    return [
      Math.round(a[0] + (b[0] - a[0]) * k),
      Math.round(a[1] + (b[1] - a[1]) * k),
      Math.round(a[2] + (b[2] - a[2]) * k)
    ];
  }
  function _ditherPick(x, y, ramp, v){
    const n = ramp.length;
    const t = _clamp(v, 0, 0.9999) * (n - 1);
    const i0 = Math.floor(t);
    const f = t - i0;
    const th = (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
    return ramp[f > th ? Math.min(n - 1, i0 + 1) : i0];
  }
  function _hexToRgb(hex){
    if(typeof hex !== 'string') return [128, 120, 108];
    const h = hex.replace('#', '');
    if(h.length >= 6){
      return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
    }
    return [128, 120, 108];
  }
  function _makeRamp6(dark, mid, lit){
    return [
      _mixRgb(dark, [14,12,12], 0.28),
      dark,
      _mixRgb(dark, mid, 0.54),
      mid,
      _mixRgb(mid, lit, 0.56),
      lit
    ];
  }

  function _resolveThemeKey(meta){
    const preset = (meta && meta.atlasPreset)
      || (typeof S !== 'undefined' && S && S.atlasPreset)
      || '';
    const style = (meta && meta.style)
      || (typeof S !== 'undefined' && S && S.style)
      || 'fantasy';
    if(preset === 'engraved' || preset === 'atlas_biomes' || preset === 'illustrated' || preset === 'continental'){
      return preset;
    }
    if(style === 'dark') return 'style_dark';
    if(style === 'vintage') return 'style_vintage';
    if(style === 'arctic') return 'style_arctic';
    if(style === 'desert') return 'style_desert';
    if(style === 'forest') return 'style_forest';
    return 'illustrated';
  }

  function _resolveBiomeTone(meta){
    const explicit = meta && meta.biomeTone;
    if(explicit === 'temperate' || explicit === 'arid' || explicit === 'arctic' || explicit === 'volcanic'){
      return explicit;
    }
    return 'temperate';
  }

  function _buildPalette(themeKey, biomeTone){
    const isEngraved = (themeKey === 'engraved');
    let rockDark = [68, 56, 46], rockMid = [132, 114, 90], rockLit = [206, 184, 146];
    let snowDark = [118, 132, 152], snowMid = [194, 206, 220], snowLit = [248, 250, 254];
    let grassDark = [48, 66, 36], grassMid = [90, 116, 56], grassLit = [152, 174, 92];
    let earthDark = [66, 52, 38], earthMid = [122, 98, 70], earthLit = [184, 156, 114];
    let ink = [28, 22, 18];
    let treeDark = [28, 46, 26], treeMid = [54, 84, 42], treeLit = [96, 132, 62];
    let water = [54, 102, 134];

    if(themeKey === 'illustrated'){
      rockDark = [68, 54, 40]; rockMid = [136, 112, 82]; rockLit = [214, 186, 138];
      grassDark = [52, 72, 36]; grassMid = [98, 126, 58]; grassLit = [162, 182, 96];
    } else if(themeKey === 'atlas_biomes'){
      rockDark = [74, 72, 76]; rockMid = [134, 132, 130]; rockLit = [206, 204, 198];
      grassDark = [52, 78, 40]; grassMid = [98, 134, 62]; grassLit = [164, 194, 102];
    } else if(themeKey === 'continental'){
      rockDark = [64, 62, 58]; rockMid = [124, 118, 108]; rockLit = [196, 188, 170];
      grassDark = [48, 68, 38]; grassMid = [86, 110, 56]; grassLit = [142, 162, 88];
    } else if(themeKey === 'engraved'){
      // High-contrast neutral parchment/charcoal values so render.js band sepia doesn't crush shadows
      ink = [24, 24, 24];
      rockDark = [62, 62, 62]; rockMid = [144, 144, 144]; rockLit = [232, 232, 232];
      snowDark = [124, 124, 124]; snowMid = [202, 202, 202]; snowLit = [250, 250, 250];
      grassDark = [78, 78, 78]; grassMid = [152, 152, 152]; grassLit = [224, 224, 224];
      earthDark = [70, 70, 70]; earthMid = [142, 142, 142]; earthLit = [218, 218, 218];
      treeDark = [48, 48, 48]; treeMid = [96, 96, 96]; treeLit = [156, 156, 156];
      water = [110, 110, 110];
    } else if(themeKey === 'style_dark'){
      ink = [18, 14, 16];
      rockDark = [44, 38, 44]; rockMid = [86, 78, 84]; rockLit = [142, 128, 126];
      snowDark = [88, 92, 108]; snowMid = [146, 150, 166]; snowLit = [204, 206, 218];
      grassDark = [44, 48, 38]; grassMid = [70, 76, 54]; grassLit = [108, 110, 78];
      earthDark = [46, 36, 34]; earthMid = [84, 66, 56]; earthLit = [126, 100, 82];
      treeDark = [24, 32, 26]; treeMid = [44, 54, 40]; treeLit = [70, 82, 58];
    } else if(themeKey === 'style_vintage'){
      ink = [42, 30, 18];
      rockDark = [94, 72, 46]; rockMid = [156, 126, 86]; rockLit = [224, 198, 152];
      snowDark = [156, 142, 120]; snowMid = [210, 198, 176]; snowLit = [246, 238, 220];
      grassDark = [96, 94, 58]; grassMid = [148, 140, 86]; grassLit = [204, 192, 130];
      earthDark = [96, 72, 44]; earthMid = [154, 124, 82]; earthLit = [214, 186, 138];
    } else if(themeKey === 'style_arctic'){
      ink = [22, 30, 42];
      rockDark = [60, 72, 88]; rockMid = [118, 134, 152]; rockLit = [194, 208, 224];
      grassDark = [82, 104, 96]; grassMid = [132, 156, 144]; grassLit = [192, 212, 206];
      earthDark = [74, 82, 92]; earthMid = [132, 142, 152]; earthLit = [196, 204, 214];
    } else if(themeKey === 'style_desert'){
      ink = [44, 28, 16];
      rockDark = [98, 56, 36]; rockMid = [168, 106, 62]; rockLit = [232, 178, 114];
      grassDark = [112, 94, 48]; grassMid = [164, 140, 74]; grassLit = [218, 194, 120];
      earthDark = [112, 66, 38]; earthMid = [176, 118, 68]; earthLit = [232, 184, 124];
    } else if(themeKey === 'style_forest'){
      ink = [20, 28, 18];
      rockDark = [54, 62, 50]; rockMid = [104, 116, 94]; rockLit = [172, 184, 152];
      grassDark = [36, 62, 30]; grassMid = [72, 114, 52]; grassLit = [130, 172, 88];
    }

    if(!isEngraved){
      if(biomeTone === 'arid'){
        rockDark = _mixRgb(rockDark, [104, 58, 34], 0.55);
        rockMid  = _mixRgb(rockMid,  [176, 114, 64], 0.55);
        rockLit  = _mixRgb(rockLit,  [234, 184, 122], 0.55);
        grassDark = _mixRgb(grassDark, [118, 98, 48], 0.65);
        grassMid  = _mixRgb(grassMid,  [172, 144, 78], 0.65);
        grassLit  = _mixRgb(grassLit,  [222, 194, 124], 0.65);
        earthDark = _mixRgb(earthDark, [112, 68, 38], 0.60);
        earthMid  = _mixRgb(earthMid,  [178, 120, 68], 0.60);
        earthLit  = _mixRgb(earthLit,  [232, 184, 124], 0.60);
      } else if(biomeTone === 'arctic'){
        rockDark = _mixRgb(rockDark, [58, 72, 92], 0.60);
        rockMid  = _mixRgb(rockMid,  [118, 138, 160], 0.60);
        rockLit  = _mixRgb(rockLit,  [198, 214, 232], 0.60);
        grassDark = _mixRgb(grassDark, [92, 114, 110], 0.60);
        grassMid  = _mixRgb(grassMid,  [152, 174, 168], 0.60);
        grassLit  = _mixRgb(grassLit,  [212, 224, 224], 0.60);
      } else if(biomeTone === 'volcanic'){
        rockDark = _mixRgb(rockDark, [38, 32, 34], 0.72);
        rockMid  = _mixRgb(rockMid,  [76, 66, 68], 0.72);
        rockLit  = _mixRgb(rockLit,  [136, 118, 112], 0.72);
        earthDark = _mixRgb(earthDark, [44, 34, 32], 0.65);
        earthMid  = _mixRgb(earthMid,  [84, 62, 54], 0.65);
        earthLit  = _mixRgb(earthLit,  [132, 96, 76], 0.65);
      }
    }

    return {
      isEngraved,
      ink,
      rock: _makeRamp6(rockDark, rockMid, rockLit),
      snow: _makeRamp6(snowDark, snowMid, snowLit),
      grass: _makeRamp6(grassDark, grassMid, grassLit),
      earth: _makeRamp6(earthDark, earthMid, earthLit),
      tree: _makeRamp6(treeDark, treeMid, treeLit),
      water
    };
  }

  function _sizeFor(id){
    return (id.startsWith('rl_mountain_') || id.startsWith('rl_snowpeak_')) ? 112 : 96;
  }

  // Sharp cartographic alpine pyramid heightfield + crisp ridge facet shading
  // Returns { h, facet, snowMask, peakId } via direct polygon-like signed distance
  function _evalPeak(px, py, pk, N, seed){
    const apexX = pk[0] * N;
    const apexY = pk[1] * N;
    const baseHalfW = pk[2] * N;
    const peakH = pk[3] * N;
    const skew = pk[4] || 0;      // horizontal tilt of central ridge spine
    const heightScale = pk[5] || 1.0;

    const dy = py - apexY;
    if(dy < -1 || dy > peakH) return null;
    const t = _clamp(dy / Math.max(1, peakH), 0, 1); // 0 = sharp apex, 1 = flared base

    // Slightly concave dramatic alpine profile (steep near summit, flared shoulders at base)
    const flankCurve = Math.pow(t, 1.06) + 0.16 * Math.pow(t, 3.0);
    // Jagged craggy silhouette notches along left and right skylines
    const jagL = (_fbm(t * 5.2, 1.3, seed + 11, 2) - 0.5) * 0.18 * _smoothstep(0.05, 0.35, t);
    const jagR = (_fbm(t * 5.2, 7.9, seed + 23, 2) - 0.5) * 0.18 * _smoothstep(0.05, 0.35, t);
    const wLeft = Math.max(1, baseHalfW * flankCurve * (1.02 + jagL));
    const wRight = Math.max(1, baseHalfW * flankCurve * (0.98 + jagR));

    // Snaking central ridge crest separates bright NW lit facet from deep SE shadow facet
    const spineBend = skew * t * baseHalfW * 0.45 + (_fbm(t * 4.4, 3.7, seed + 41, 2) - 0.5) * baseHalfW * 0.34 * t;
    const spineX = apexX + spineBend;
    const relX = px - spineX;
    if(relX < -wLeft || relX > wRight) return null;

    // Slight curved base skirt so peaks blend organically into ground
    const xNorm = relX < 0 ? (relX / wLeft) : (relX / wRight); // -1..1
    const skirtCut = t > 0.80 ? (1 - Math.abs(xNorm) * 0.22) : 1.0;
    if(t > 0.90 && (_fbm(px * 0.12, 5.1, seed + 61, 2) * 0.18 + 0.84) < t) return null;

    // Normalized height inside peak triangle (1 at apex, 0 at edges/base)
    const edgeDist = 1 - Math.abs(xNorm);
    const h = edgeDist * (1 - t * 0.72) * heightScale * skirtCut;

    // Strong faceted lighting: left (NW) face bright, right (SE) face dark slate-brown shadow
    const isLeft = relX < 0;
    const ridgeHighlight = Math.abs(relX) < 1.8 && t < 0.78 ? 0.16 : 0;
    const gully = Math.sin((xNorm * 3.8 + t * 2.2) * Math.PI + _vnoise(px * 0.09, py * 0.09, seed + 83) * 3.2);
    const strata = (_fbm(px * 0.13, py * 0.18, seed + 97, 2) - 0.5) * 0.18;
    const rib = gully * 0.10 * _smoothstep(0.08, 0.40, t);
    // Crisp dark shadow on SE flank with lit vertical spur ribs; sunlit NW flank with crisp shadows
    let shade;
    if(isLeft){
      shade = 0.76 - (1 - edgeDist) * 0.18 + rib + strata + ridgeHighlight;
    } else {
      shade = 0.25 + (1 - edgeDist) * 0.04 + rib * 0.85 + strata * 0.85;
      // Secondary sunlit ridge spur occasionally catches light on shadow side
      if(gully > 0.72 && t > 0.25 && t < 0.82 && xNorm < 0.65) shade += 0.24;
    }
    // Slight darkening near bottom apron for grounded feel
    shade -= _smoothstep(0.76, 1.0, t) * 0.14;
    // Snow runs lower on jagged gullies & slightly higher on steep shadow cliffs
    const snowTongue = (_fbm(xNorm * 3.6 + 2.1, t * 2.0, seed + 131, 2) - 0.5) * 0.24;
    const snowDepth = t + snowTongue - (isLeft ? 0.04 : -0.03);
    return {
      h: Math.max(0.01, h),
      t,
      xNorm,
      shade: _clamp(shade, 0.04, 0.98),
      snowDepth,
      edgeDist,
      depthOrder: apexY + peakH // larger = further south / in front!
    };
  }

  // Evaluate a smooth rolling hill dome
  function _moundHeight(px, py, cx, cy, rx, ry, hMax, seed){
    const dx = (px - cx) / rx;
    const dy = (py - cy) / ry;
    const d2 = dx * dx + dy * dy;
    if(d2 >= 1.12) return 0;
    const wobble = (_fbm(px * 0.07, py * 0.07, seed, 2) - 0.5) * 0.16;
    const t = Math.max(0, 1 - d2 + wobble * 0.55);
    const botCut = dy > 0 ? 1 - _smoothstep(0.68, 1.05, dy) : 1;
    return Math.pow(t, 0.78) * hMax * botCut;
  }

  function _drawMiniTree(d, N, occ, cx, cy, r, pal, seed){
    for(let y = Math.floor(cy - r * 1.5); y <= Math.ceil(cy + r); y++){
      for(let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++){
        if(x < 1 || y < 1 || x >= N - 1 || y >= N - 1) continue;
        const dy = y - cy;
        const relY = (cy + r * 0.35 - y) / (r * 1.75);
        if(relY < 0 || relY > 1) continue;
        const half = (1 - relY * 0.85) * r * (0.72 + ((y & 1) ? 0.28 : 0.0));
        if(Math.abs(x - cx) <= half){
          const lit = 0.62 - ((x - cx) / Math.max(1, r)) * 0.38 - relY * 0.14 + (_ihash(x, y, seed) - 0.5) * 0.26;
          const col = _ditherPick(x, y, pal.tree, lit);
          const i = (y * N + x) * 4;
          d[i] = col[0]; d[i+1] = col[1]; d[i+2] = col[2]; d[i+3] = 255;
          occ[y * N + x] = 2;
        }
      }
    }
    // tiny trunk pixel
    const tx = Math.round(cx), ty = Math.round(cy + r * 0.48);
    if(tx >= 1 && ty >= 1 && tx < N - 1 && ty < N - 1){
      const i = (ty * N + tx) * 4;
      d[i] = 68; d[i+1] = 48; d[i+2] = 32; d[i+3] = 255;
      occ[ty * N + tx] = 2;
    }
  }

  // Peak tuple: [apexX, apexY, baseHalfW, peakH, skew, heightScale, id]
  // Note: listed back-to-front (smaller apexY+peakH drawn behind larger)
  function _peakConfigs(id){
    switch(id){
      case 'rl_mountain_spire':
        return { peaks: [
          [0.28,0.41,0.22,0.34,-0.12,0.82,1],
          [0.72,0.43,0.21,0.33, 0.14,0.80,2],
          [0.50,0.11,0.34,0.68,-0.04,1.00,3]
        ]};
      case 'rl_mountain_twin':
        return { peaks: [
          [0.34,0.22,0.29,0.54,-0.10,0.92,1],
          [0.64,0.16,0.30,0.62, 0.08,1.00,2],
          [0.48,0.48,0.23,0.30, 0.02,0.75,3]
        ]};
      case 'rl_mountain_ridge':
        return { peaks: [
          [0.20,0.42,0.20,0.32,-0.16,0.78,1],
          [0.77,0.36,0.23,0.39, 0.16,0.85,2],
          [0.44,0.16,0.31,0.60,-0.04,1.00,3],
          [0.63,0.30,0.25,0.48, 0.08,0.92,4]
        ]};
      case 'rl_mountain_broad':
        return { peaks: [
          [0.26,0.44,0.25,0.32,-0.18,0.78,1],
          [0.74,0.42,0.25,0.34, 0.18,0.80,2],
          [0.50,0.22,0.42,0.56, 0.00,1.00,3]
        ]};
      case 'rl_mountain_crag':
        return { peaks: [
          [0.26,0.46,0.21,0.30,-0.20,0.78,1],
          [0.44,0.12,0.28,0.66, 0.24,1.00,2],
          [0.68,0.30,0.24,0.48, 0.18,0.90,3]
        ]};
      case 'rl_snowpeak_horn':
        return { snow: 0.48, peaks: [
          [0.28,0.42,0.22,0.34,-0.14,0.84,1],
          [0.72,0.43,0.21,0.34, 0.12,0.82,2],
          [0.50,0.09,0.33,0.70,-0.08,1.00,3]
        ]};
      case 'rl_snowpeak_twin':
        return { snow: 0.50, peaks: [
          [0.33,0.19,0.28,0.57,-0.10,0.96,1],
          [0.65,0.14,0.30,0.64, 0.08,1.00,2],
          [0.50,0.48,0.22,0.30, 0.00,0.76,3]
        ]};
      case 'rl_snowpeak_ridge':
        return { snow: 0.47, peaks: [
          [0.19,0.40,0.20,0.34,-0.14,0.82,1],
          [0.79,0.36,0.22,0.40, 0.16,0.86,2],
          [0.45,0.13,0.31,0.63,-0.04,1.00,3],
          [0.65,0.27,0.25,0.50, 0.10,0.92,4]
        ]};
      case 'rl_snowpeak_broad':
        return { snow: 0.52, peaks: [
          [0.25,0.43,0.26,0.34,-0.16,0.82,1],
          [0.75,0.42,0.25,0.35, 0.16,0.84,2],
          [0.50,0.18,0.41,0.60, 0.02,1.00,3]
        ]};
      case 'rl_snowpeak_arrete':
        return { snow: 0.48, peaks: [
          [0.22,0.45,0.20,0.31,-0.16,0.80,1],
          [0.40,0.11,0.27,0.66, 0.24,1.00,2],
          [0.63,0.25,0.25,0.52, 0.18,0.92,3],
          [0.80,0.44,0.19,0.34, 0.12,0.80,4]
        ]};
      default:
        return { peaks: [[0.50,0.16,0.36,0.62,0,1.00,1]] };
    }
  }

  function _hillConfigs(id){
    switch(id){
      case 'rl_hill_dome':    return [[0.50,0.58,0.38,0.28,0.86,1]];
      case 'rl_hill_twin':    return [[0.35,0.60,0.27,0.23,0.78,1],[0.64,0.56,0.29,0.25,0.92,2]];
      case 'rl_hill_ridge':   return [[0.26,0.62,0.24,0.21,0.68,1],[0.50,0.55,0.30,0.25,0.90,2],[0.74,0.61,0.24,0.21,0.72,3]];
      case 'rl_hill_cluster': return [[0.30,0.64,0.21,0.18,0.62,1],[0.50,0.53,0.25,0.21,0.84,2],[0.71,0.63,0.22,0.19,0.66,3],[0.52,0.70,0.23,0.17,0.54,4]];
      case 'rl_hill_wooded':  return [[0.38,0.58,0.30,0.24,0.84,1],[0.63,0.60,0.28,0.23,0.76,2]];
      default:                return [[0.50,0.58,0.36,0.26,0.85,1]];
    }
  }

  function _paintPeakArray(d, occ, owner, N, peaks, pal, seedBase, mirror, snowLine){
    const mx = (x) => mirror ? (N - 1 - x) : x;
    const isSnow = snowLine != null;
    for(let y = 1; y < N - 1; y++){
      for(let x = 1; x < N - 1; x++){
        // When mirrored, flip apexX instead of flipping shade — keeps light strictly NW -> SE!
        let chosen = null, chosenId = 0;
        for(let p = 0; p < peaks.length; p++){
          const pkRaw = peaks[p];
          const pk = mirror ? [1 - pkRaw[0], pkRaw[1], pkRaw[2], pkRaw[3], -(pkRaw[4] || 0), pkRaw[5], pkRaw[6]] : pkRaw;
          const res = _evalPeak(x, y, pk, N, seedBase + p * 53);
          if(res) { chosen = res; chosenId = pk[6] || (p + 1); }
        }
        if(!chosen) continue;
        const idx = y * N + x;
        let shade = chosen.shade;
        if(pal.isEngraved && shade < 0.44){
          shade = _clamp(shade + (((x + y) % 3 === 0) ? -0.20 : 0.05), 0.03, 0.98);
        }
        let col;
        if(isSnow){
          const sn = snowLine;
          if(chosen.snowDepth < sn){
            const sShade = _clamp(0.18 + shade * 0.92 + 0.08, 0.14, 0.99);
            col = _ditherPick(x, y, pal.snow, sShade);
          } else if(chosen.snowDepth < sn + 0.065 && ((BAYER4[(y&3)*4+(x&3)] / 16) > (chosen.snowDepth - sn) / 0.065)){
            col = _ditherPick(x, y, pal.snow, _clamp(0.16 + shade * 0.85, 0.12, 0.98));
          } else {
            col = _ditherPick(x, y, pal.rock, shade);
          }
        } else {
          col = _ditherPick(x, y, pal.rock, shade);
        }
        // Feathered pixel-dithered base skirt (no hard sticker cut!)
        let alpha = 255;
        if(chosen.t > 0.80){
          const f = 1 - _smoothstep(0.80, 1.0, chosen.t);
          const th = (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
          if(f < th * 0.95) continue;
          alpha = Math.round(_clamp(f * 270, 95, 255));
          col = _mixRgb(col, pal.earth[2], (1 - f) * 0.52);
        }
        const pi = idx * 4;
        d[pi] = col[0]; d[pi+1] = col[1]; d[pi+2] = col[2]; d[pi+3] = alpha;
        occ[idx] = chosen.t <= 0.86 ? 1 : 0;
        owner[idx] = chosenId;
      }
    }
    // Internal 1px ridge separation between overlapping front/back peaks!
    const ink = pal.ink;
    for(let y = 1; y < N - 1; y++){
      for(let x = 1; x < N - 1; x++){
        const idx = y * N + x;
        const o = owner[idx];
        if(!o || y > N * 0.82) continue;
        if((owner[idx - N] && owner[idx - N] < o) ||
           (owner[idx - 1] && owner[idx - 1] < o) ||
           (owner[idx + 1] && owner[idx + 1] < o)){
          const pi = idx * 4;
          d[pi] = Math.round((d[pi] + ink[0]) * 0.5);
          d[pi+1] = Math.round((d[pi+1] + ink[1]) * 0.5);
          d[pi+2] = Math.round((d[pi+2] + ink[2]) * 0.5);
        }
      }
    }
    void mx;
  }

  function _renderPixelRelief(id, pal, seedBase, mirror){
    const N = _sizeFor(id);
    const cv = (typeof document !== 'undefined' && document.createElement)
      ? document.createElement('canvas')
      : (typeof makeCanvas === 'function' ? makeCanvas(N, N) : null);
    if(!cv) return null;
    cv.width = N; cv.height = N;
    const ctx = cv.getContext('2d');
    if(!ctx) return null;
    const img = ctx.createImageData(N, N);
    const d = img.data;
    const occ = new Uint8Array(N * N);
    const owner = new Uint8Array(N * N);
    const hBuf = new Float32Array(N * N);
    const isSnow = id.startsWith('rl_snowpeak_');
    const isMtn  = id.startsWith('rl_mountain_') || isSnow;
    const isHill = id.startsWith('rl_hill_');
    const isSpur = id.startsWith('rl_spur_');

    // Light vector strictly NW -> SE (constant regardless of mirror!)
    const lx = -0.66, ly = -0.52, lz = 0.54;
    const mx = (x) => mirror ? (N - 1 - x) : x;

    // 1) Render family
    if(isMtn){
      const cfg = _peakConfigs(id);
      _paintPeakArray(d, occ, owner, N, cfg.peaks, pal, seedBase, mirror, isSnow ? (cfg.snow || 0.48) : null);
      // Subtle scattered 1-2px scree pebbles along lower apron
      const rng = mulberry32(seedBase + 999);
      for(let i = 0; i < 24; i++){
        const sx = Math.round((0.18 + rng() * 0.64) * N);
        const sy = Math.round((0.74 + rng() * 0.14) * N);
        if(sx < 2 || sy < 2 || sx >= N - 2 || sy >= N - 2) continue;
        const c = pal.rock[rng() < 0.5 ? 1 : 3];
        const pi = (sy * N + sx) * 4;
        if(d[pi + 3] < 120){
          d[pi] = c[0]; d[pi+1] = c[1]; d[pi+2] = c[2]; d[pi+3] = 200;
          if(rng() < 0.5){
            const pi2 = (sy * N + sx + 1) * 4;
            d[pi2] = pal.rock[0][0]; d[pi2+1] = pal.rock[0][1]; d[pi2+2] = pal.rock[0][2]; d[pi2+3] = 175;
          }
        }
      }
    } else if(isHill){
      const mounds = _hillConfigs(id);
      for(let y = 0; y < N; y++){
        for(let x = 0; x < N; x++){
          const ux = mx(x), uy = y;
          let bestH = 0, bestId = 0;
          for(let p = 0; p < mounds.length; p++){
            const m = mounds[p];
            const h = _moundHeight(ux, uy, m[0]*N, m[1]*N, m[2]*N, m[3]*N, m[4], seedBase + p*41);
            if(h > bestH){ bestH = h; bestId = m[5]; }
          }
          const idx = y * N + x;
          hBuf[idx] = bestH;
          owner[idx] = bestId;
        }
      }
      for(let y = 1; y < N - 1; y++){
        for(let x = 1; x < N - 1; x++){
          const idx = y * N + x;
          const h = hBuf[idx];
          if(h <= 0.05) continue;
          const dx = (hBuf[idx + 1] - hBuf[idx - 1]) * 0.5 * N * 0.075;
          const dy = (hBuf[idx + N] - hBuf[idx - N]) * 0.5 * N * 0.075;
          const nLen = Math.hypot(dx, dy, 1.0);
          const ndl = (-dx / nLen) * lx + (-dy / nLen) * ly + (1 / nLen) * lz;
          const tex = (_fbm(x * 0.16, y * 0.16, seedBase + 131, 2) - 0.5) * 0.18;
          let shade = _clamp(0.46 + ndl * 0.62 + tex, 0.0, 0.99);
          const o = owner[idx];
          if(owner[idx - N] && owner[idx - N] !== o) shade = Math.max(0.08, shade - 0.20);
          let col = _ditherPick(x, y, pal.grass, shade);
          if(h > 0.62 && _ihash(x, y, seedBase + 71) > 0.86) col = pal.earth[4];
          let alpha = 255;
          if(h < 0.20){
            const f = _smoothstep(0.05, 0.20, h);
            if(f < (BAYER4[(y&3)*4+(x&3)] + 0.5) / 16) continue;
            alpha = Math.round(_clamp(f * 265, 110, 255));
          }
          const pi = idx * 4;
          d[pi] = col[0]; d[pi+1] = col[1]; d[pi+2] = col[2]; d[pi+3] = alpha;
          occ[idx] = h >= 0.16 ? 1 : 0;
        }
      }
      if(id === 'rl_hill_wooded'){
        const rng = mulberry32(seedBase + 555);
        const trees = [[0.29,0.52,5],[0.38,0.44,6],[0.48,0.50,5],[0.57,0.47,6],[0.68,0.55,5],[0.44,0.60,4],[0.61,0.62,4]];
        for(let i = 0; i < trees.length; i++){
          const tp = trees[i];
          const tx = mx(Math.round(tp[0] * N + (rng() - 0.5) * 3));
          const ty = Math.round(tp[1] * N + (rng() - 0.5) * 3);
          _drawMiniTree(d, N, occ, tx, ty, tp[2], pal, seedBase + i * 37);
        }
      }
    } else if(isSpur){
      if(id === 'rl_spur_rocky'){
        _paintPeakArray(d, occ, owner, N, [
          [0.34,0.34,0.24,0.44,-0.12,0.88,1],
          [0.54,0.26,0.29,0.52, 0.14,0.96,2],
          [0.74,0.48,0.20,0.30, 0.16,0.78,3]
        ], pal, seedBase, mirror, null);
      } else if(id === 'rl_spur_knoll'){
        _paintPeakArray(d, occ, owner, N, [
          [0.29,0.48,0.20,0.28,-0.12,0.76,1],
          [0.70,0.48,0.20,0.28, 0.12,0.76,2],
          [0.50,0.26,0.28,0.50, 0.00,0.95,3]
        ], pal, seedBase, mirror, null);
      } else if(id === 'rl_spur_saddle'){
        _paintPeakArray(d, occ, owner, N, [
          [0.27,0.24,0.25,0.50,-0.08,0.96,1],
          [0.73,0.24,0.25,0.50, 0.08,0.96,2],
          [0.50,0.46,0.28,0.30, 0.00,0.72,3]
        ], pal, seedBase, mirror, null);
      } else {
        for(let y = 0; y < N; y++){
          for(let x = 0; x < N; x++){
            const ux = mx(x), uy = y;
            let h = 0;
            if(id === 'rl_spur_slope'){
              const nx = ux / N, ny = uy / N;
              const ridgeLine = 0.28 + nx * 0.42 + (_fbm(nx * 4.5, 1.7, seedBase + 5, 2) - 0.5) * 0.10;
              if(ny > ridgeLine && nx > 0.10 && nx < 0.90 && ny < 0.86){
                const dDown = (ny - ridgeLine) / (0.86 - ridgeLine);
                const endFade = _smoothstep(0.10, 0.24, nx) * _smoothstep(0.90, 0.70, nx);
                h = (1 - dDown * 0.82) * endFade * 0.88 + (_fbm(ux*0.14, uy*0.14, seedBase+11, 2)-0.5)*0.16*endFade;
              }
            } else {
              // rl_spur_scree: alluvial talus fan with scattered rock blocks
              const dx = (ux - 0.50*N) / (0.40*N), dy = (uy - 0.28*N) / (0.56*N);
              if(dy > 0 && Math.abs(dx) < dy * 0.88 + 0.10 && dy < 1.04){
                h = (1 - dy * 0.76) * (1 - Math.abs(dx) / Math.max(0.14, dy * 0.88 + 0.10)) * 0.84;
                h += (_fbm(ux*0.18, uy*0.18, seedBase+9, 2)-0.5)*0.22;
              }
            }
            hBuf[y * N + x] = Math.max(0, h);
          }
        }
        for(let y = 1; y < N - 1; y++){
          for(let x = 1; x < N - 1; x++){
            const idx = y * N + x;
            const h = hBuf[idx];
            if(h <= 0.06) continue;
            const dx = (hBuf[idx + 1] - hBuf[idx - 1]) * 0.5 * N * 0.072;
            const dy = (hBuf[idx + N] - hBuf[idx - N]) * 0.5 * N * 0.072;
            const nLen = Math.hypot(dx, dy, 1.0);
            const ndl = (-dx / nLen) * lx + (-dy / nLen) * ly + (1 / nLen) * lz;
            const tex = (_fbm(x * 0.16, y * 0.16, seedBase + 89, 2) - 0.5) * 0.18;
            const shade = _clamp(0.45 + ndl * 0.68 + tex, 0.0, 0.99);
            let col = _ditherPick(x, y, pal.earth, shade);
            if(_ihash(x, y, seedBase + 303) > 0.88) col = pal.rock[shade > 0.5 ? 4 : 1];
            let alpha = 255;
            if(h < 0.20){
              const f = _smoothstep(0.06, 0.20, h);
              if(f < (BAYER4[(y&3)*4+(x&3)] + 0.5) / 16) continue;
              alpha = Math.round(_clamp(f * 260, 100, 255));
            }
            const pi = idx * 4;
            d[pi] = col[0]; d[pi+1] = col[1]; d[pi+2] = col[2]; d[pi+3] = alpha;
            occ[idx] = h >= 0.16 ? 1 : 0;
          }
        }
      }
    } else if(id === 'rl_valley_pass'){
      // Two sharp flanking alpine crags with a winding sunlit gravel pass road between them
      _paintPeakArray(d, occ, owner, N, [
        [0.24,0.18,0.26,0.58,-0.08,1.00,1],
        [0.76,0.18,0.26,0.58, 0.08,1.00,2]
      ], pal, seedBase, mirror, null);
      for(let y = Math.round(N*0.24); y < Math.round(N*0.86); y++){
        const roadCenter = 0.50 * N + Math.sin(y * 0.10) * 4.5;
        for(let x = Math.round(roadCenter - 8); x <= Math.round(roadCenter + 8); x++){
          if(x < 2 || x >= N - 2) continue;
          const rDist = Math.abs(x - roadCenter);
          if(rDist > 7.5) continue;
          const edge = rDist > 5.5 ? 0.32 : 0.78 - (rDist / 7.5) * 0.18;
          const col = _ditherPick(x, y, pal.earth, edge + (_ihash(x,y,seedBase+55)-0.5)*0.16);
          const alpha = (y < N*0.32 || y > N*0.78) ? 185 : 255;
          const idx = y * N + x;
          const pi = idx * 4;
          d[pi] = col[0]; d[pi+1] = col[1]; d[pi+2] = col[2]; d[pi+3] = alpha;
          occ[idx] = 0;
        }
      }
    } else if(id === 'rl_canyon_gorge'){
      // Winding carved S-curve gorge with terraced walls, shadowed floor & glint of water
      for(let y = 12; y < N - 12; y++){
        const cy = (y - 12) / (N - 24);
        const cx = 0.50 * N + Math.sin(cy * Math.PI * 2.0) * 14.0;
        const gWidth = 10 + Math.sin(cy * Math.PI) * 7;
        for(let x = 8; x < N - 8; x++){
          const ux = mx(x);
          const dist = Math.abs(ux - cx);
          const nWob = (_fbm(x * 0.14, y * 0.14, seedBase + 19, 2) - 0.5) * 4.5;
          const dEff = dist + nWob;
          if(dEff > gWidth + 14) continue;
          const endFade = _smoothstep(0, 0.18, cy) * _smoothstep(1, 0.82, cy);
          const idx = y * N + x;
          let col, alpha = 255;
          if(dEff < gWidth * 0.34){
            // Chasm floor with faint stream glint
            col = (dEff < 1.8 && !pal.isEngraved) ? pal.water : pal.rock[0];
          } else if(dEff < gWidth){
            // Steep inner canyon wall: left (west) wall in shadow, right (east) wall lit by NW sun!
            const side = ux < cx ? 0.22 : 0.78;
            const band = ((Math.floor(dEff / 3) % 2) ? -0.10 : 0.08);
            col = _ditherPick(x, y, pal.rock, _clamp(side + band + (_ihash(x,y,seedBase+7)-0.5)*0.12, 0.04, 0.96));
          } else {
            // Outer rim plateau apron
            const f = (1 - (dEff - gWidth) / 14) * endFade;
            if(f < (BAYER4[(y&3)*4+(x&3)] + 0.5) / 16) continue;
            col = _ditherPick(x, y, pal.earth, 0.64 + (_ihash(x,y,seedBase+11)-0.5)*0.14);
            alpha = Math.round(_clamp(f * 255, 110, 255));
          }
          const pi = idx * 4;
          d[pi] = col[0]; d[pi+1] = col[1]; d[pi+2] = col[2]; d[pi+3] = alpha;
          occ[idx] = dEff < gWidth ? 1 : 0;
        }
      }
    } else if(id === 'rl_plateau_mesa'){
      // Flat-topped tabletop pixel mesa with stepped horizontal cliff bands & SE shadow
      for(let y = 14; y < N - 12; y++){
        for(let x = 10; x < N - 10; x++){
          const ux = mx(x);
          const nx = (ux - N * 0.48) / (N * 0.34);
          const ny = (y - N * 0.40) / (N * 0.20);
          const wob = (_fbm(ux * 0.10, y * 0.10, seedBase + 13, 2) - 0.5) * 0.22;
          const topD = Math.hypot(nx * 0.95, ny * 1.15) + wob;
          const cliffD = Math.hypot((ux - N * 0.48) / (N * 0.36), (y - N * 0.54) / (N * 0.24)) + wob;
          const idx = y * N + x;
          let col = null, alpha = 255, mark = 0;
          if(topD < 0.88){
            // Flat sunlit mesa caprock
            const rim = topD > 0.78 ? 0.86 : 0.68;
            col = _ditherPick(x, y, pal.earth, rim + (_fbm(x*0.18, y*0.18, seedBase+29, 2)-0.5)*0.18);
            mark = 1;
          } else if(y >= N * 0.34 && cliffD < 0.98){
            // Vertical banded cliff wall (lit left, shadowed right)
            const lit = ux < N * 0.48 ? 0.62 : 0.26;
            const band = (y % 5 === 0) ? -0.18 : ((y % 5 === 2) ? 0.08 : 0);
            const crack = (_ihash(Math.floor(x / 5), y, seedBase + 31) > 0.86) ? -0.22 : 0;
            col = _ditherPick(x, y, pal.rock, _clamp(lit + band + crack, 0.04, 0.92));
            mark = 1;
          } else if(x > N * 0.42 && y > N * 0.56 && Math.hypot((ux - N * 0.58) / (N * 0.34), (y - N * 0.64) / (N * 0.20)) < 0.95){
            // SE cast shadow
            col = [18, 16, 18]; alpha = 88; mark = 0;
          }
          if(!col) continue;
          const pi = idx * 4;
          d[pi] = col[0]; d[pi+1] = col[1]; d[pi+2] = col[2]; d[pi+3] = alpha;
          occ[idx] = mark;
        }
      }
    } else if(id === 'rl_basin_hollow'){
      // Recessed sunken bowl: NW inner rim shadowed, SE inner rim lit, floor stippled
      for(let y = 12; y < N - 12; y++){
        for(let x = 12; x < N - 12; x++){
          const ux = mx(x);
          const nx = (ux - N * 0.50) / (N * 0.36);
          const ny = (y - N * 0.52) / (N * 0.28);
          const wob = (_fbm(ux * 0.12, y * 0.12, seedBase + 41, 2) - 0.5) * 0.18;
          const r = Math.hypot(nx, ny) + wob;
          if(r > 1.06) continue;
          const idx = y * N + x;
          let col, alpha = 255;
          if(r > 0.86){
            // Outer lip fading into terrain
            const f = (1.06 - r) / 0.20;
            if(f < (BAYER4[(y&3)*4+(x&3)] + 0.5) / 16) continue;
            col = _ditherPick(x, y, pal.earth, 0.58 + (nx * 0.16 + ny * 0.16));
            alpha = Math.round(_clamp(f * 240, 100, 255));
          } else if(r > 0.52){
            // Concave bowl slope: NW facing SE -> shadow; SE facing NW -> lit!
            const shade = _clamp(0.46 + (nx * 0.36 + ny * 0.30) + (_ihash(x,y,seedBase+43)-0.5)*0.12, 0.08, 0.94);
            col = _ditherPick(x, y, pal.rock, shade);
          } else {
            // Sunken rocky bowl floor
            col = _ditherPick(x, y, pal.earth, 0.30 + (_fbm(x*0.18, y*0.18, seedBase+47, 2)-0.5)*0.20);
          }
          const pi = idx * 4;
          d[pi] = col[0]; d[pi+1] = col[1]; d[pi+2] = col[2]; d[pi+3] = alpha;
          occ[idx] = r <= 0.86 ? 1 : 0;
        }
      }
    } else if(id === 'rl_cliff_escarpment'){
      // Diagonal stepped cliff bluff with crisp caprock rim & talus boulders
      for(let y = 14; y < N - 14; y++){
        for(let x = 10; x < N - 10; x++){
          const ux = mx(x);
          const ridgeY = N * 0.34 + (ux / N - 0.5) * 26 + (_fbm(ux * 0.09, 2.1, seedBase + 61, 2) - 0.5) * 10;
          const dy = y - ridgeY;
          if(dy < -8 || dy > 28) continue;
          const endX = _smoothstep(10, 24, ux) * _smoothstep(N - 10, N - 24, ux);
          if(endX <= 0.05) continue;
          const idx = y * N + x;
          let col, alpha = 255, mark = 0;
          if(dy < 0){
            // Upper sunlit caprock edge
            if(endX < (BAYER4[(y&3)*4+(x&3)] + 0.5) / 16) continue;
            col = _ditherPick(x, y, pal.earth, 0.78 + dy * 0.02 + (_ihash(x,y,seedBase+63)-0.5)*0.12);
            alpha = Math.round(endX * 255); mark = 1;
          } else if(dy < 20){
            // Vertical rock face with strata & vertical fissures
            const band = (Math.floor(dy) % 5 === 0) ? -0.18 : 0.05;
            const crack = (_ihash(Math.floor(x / 4), Math.floor(dy / 3), seedBase + 67) > 0.84) ? -0.24 : 0;
            col = _ditherPick(x, y, pal.rock, _clamp(0.46 + band + crack - dy * 0.015, 0.06, 0.88));
            alpha = Math.round(endX * 255); mark = 1;
          } else {
            // Talus fade at bottom
            const f = (1 - (dy - 20) / 8) * endX;
            if(f < (BAYER4[(y&3)*4+(x&3)] + 0.5) / 16) continue;
            col = _ditherPick(x, y, pal.rock, 0.34 + (_ihash(x,y,seedBase+71)-0.5)*0.22);
            alpha = Math.round(_clamp(f * 210, 80, 220));
          }
          const pi = idx * 4;
          d[pi] = col[0]; d[pi+1] = col[1]; d[pi+2] = col[2]; d[pi+3] = alpha;
          occ[idx] = mark;
        }
      }
    }

    // 2) Crisp 1px selective dark pixel outline pass (morphological 4-neighbor contour)
    const ink = pal.ink;
    const isPeakShape = isMtn || id === 'rl_spur_rocky' || id === 'rl_spur_knoll' || id === 'rl_spur_saddle' || id === 'rl_valley_pass';
    const outlinePts = [];
    for(let y = 1; y < N - 1; y++){
      for(let x = 1; x < N - 1; x++){
        const idx = y * N + x;
        if(occ[idx] !== 0) continue;
        // Skip bottom apron so bases feather softly into ground without hard sticker line
        if(isPeakShape && y > N * 0.74) continue;
        const n = occ[idx - N], s = occ[idx + N], w = occ[idx - 1], e = occ[idx + 1];
        if(isPeakShape && n && !s && !w && !e) continue;
        if(n || s || w || e) outlinePts.push(idx);
      }
    }
    for(let i = 0; i < outlinePts.length; i++){
      const idx = outlinePts[i];
      const pi = idx * 4;
      d[pi] = ink[0]; d[pi+1] = ink[1]; d[pi+2] = ink[2];
      d[pi+3] = Math.max(d[pi+3], 228);
    }

    ctx.putImageData(img, 0, 0);
    return cv;
  }

  function getReliefStampSprite(id, meta){
    const safeId = isReliefStamp(id) ? (id.startsWith('png:') ? id.slice(4) : id) : 'rl_mountain_broad';
    const themeKey = _resolveThemeKey(meta);
    const biomeTone = _resolveBiomeTone(meta);
    const mirror = !!(meta && meta.mirror);
    const cacheKey = safeId + '|' + themeKey + '|' + biomeTone + '|' + (mirror ? '1' : '0');

    let spr = _reliefStampCache.get(cacheKey);
    if(spr){
      _cacheStats.hits++;
      return spr;
    }

    const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : 0;
    const pal = _buildPalette(themeKey, biomeTone);
    const seedBase = _hashStr(safeId + '|rl_px_v2') % 10000;
    const canvas = _renderPixelRelief(safeId, pal, seedBase, mirror);
    if(!canvas) return null;

    if(t0) _cacheStats.genMs += (performance.now() - t0);
    _cacheStats.misses++;
    _reliefStampCache.set(cacheKey, canvas);
    return canvas;
  }

  function drawReliefStamp(g, id, size, meta){
    const sz = size || 64;
    const spr = getReliefStampSprite(id, meta);
    if(!spr) return;
    const prevSmooth = g.imageSmoothingEnabled;
    const prevQuality = ('imageSmoothingQuality' in g) ? g.imageSmoothingQuality : undefined;
    try {
      g.imageSmoothingEnabled = false;
      // Zero floating shadowBlur drop shadow — grounded Bayer-dithered base is baked in!
      g.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
    } finally {
      g.imageSmoothingEnabled = prevSmooth;
      if(prevQuality !== undefined) g.imageSmoothingQuality = prevQuality;
    }
  }

  function clearReliefStampCache(){
    _reliefStampCache.clear();
    _cacheStats.hits = 0;
    _cacheStats.misses = 0;
    _cacheStats.genMs = 0;
  }

  function getReliefStampCacheStats(){
    return {
      entries: _reliefStampCache.size,
      hits: _cacheStats.hits,
      misses: _cacheStats.misses,
      genMs: Math.round(_cacheStats.genMs * 100) / 100,
      count: RELIEF_STAMP_IDS.length
    };
  }

  const _G = (typeof window !== 'undefined') ? window : globalThis;
  _G.RELIEF_STAMP_IDS = RELIEF_STAMP_IDS;
  _G.isReliefStamp = isReliefStamp;
  _G.drawReliefStamp = drawReliefStamp;
  _G.getReliefStampSprite = getReliefStampSprite;
  _G.clearReliefStampCache = clearReliefStampCache;
  _G._reliefStampCache = _reliefStampCache;
  _G.getReliefStampCacheStats = getReliefStampCacheStats;
})();
