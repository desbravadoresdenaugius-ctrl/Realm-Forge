/* RealmForge — citygen (M3)
   Deterministic real-world multi-era top-down city generator.
   Strictly seeded via mulberry32(seed) — zero Math.random() inside generateCity().
   Writes directly to native RealmForge state S (objects w/ o.meta, paths, lines,
   shapes, texts, landMask, terrainC, LW_WORLD.height, S.subtheme, S.cityMeta).
   Spliced into index.html by tools/build.py; do not edit the built file. */

(function(){
  "use strict";

  const CITY_ERAS = [
    { id:'frontier',     surface:'dirt',    bridge:'td_bridge_wood',  wall:false, smoke:true,  labelKey:'citygen.era.frontier' },
    { id:'medieval',     surface:'cobble',  bridge:'td_bridge_stone', wall:true,  smoke:true,  labelKey:'citygen.era.medieval' },
    { id:'classical',    surface:'cobble',  bridge:'td_bridge_stone', wall:true,  smoke:false, labelKey:'citygen.era.classical' },
    { id:'renaissance',  surface:'cobble',  bridge:'td_bridge_stone', wall:true,  smoke:false, labelKey:'citygen.era.renaissance' },
    { id:'modern',       surface:'asphalt', bridge:'td_bridge_steel', wall:false, smoke:true,  labelKey:'citygen.era.modern' },
    { id:'contemporary', surface:'asphalt', bridge:'td_bridge_steel', wall:false, smoke:false, labelKey:'citygen.era.contemporary' }
  ];

  const CITY_ARCHETYPES = [
    { id:'river_bend',     labelKey:'citygen.arch.river_bend' },
    { id:'gorge_crossing', labelKey:'citygen.arch.gorge_crossing' },
    { id:'coastal_bay',    labelKey:'citygen.arch.coastal_bay' },
    { id:'hilltop_valley', labelKey:'citygen.arch.hilltop_valley' },
    { id:'flat_plain',     labelKey:'citygen.arch.flat_plain' },
    { id:'twin_rivers',    labelKey:'citygen.arch.twin_rivers' }
  ];

  const _ERA_MAP = {};
  CITY_ERAS.forEach(e => { _ERA_MAP[e.id] = e; });

  const _DENSITY_CFG = {
    compact: { houseScale: 0.72, treeScale: 0.78, popBase: 0.65, fieldCount: 3, orchardCount: 2, lotMult: 1.08 },
    medium:  { houseScale: 1.00, treeScale: 1.00, popBase: 1.00, fieldCount: 5, orchardCount: 3, lotMult: 1.00 },
    large:   { houseScale: 1.28, treeScale: 1.18, popBase: 1.48, fieldCount: 6, orchardCount: 4, lotMult: 0.90 }
  };

  /* ---------------- Era palettes for o.meta ---------------- */
  const _ERA_META_PAL = {
    frontier: {
      roofs: ['#595049','#675d4c','#5f5851','#746b5c','#4d453f','#7d7361'],
      walls: ['#746c55','#7e745e','#675f4d','#857c68'],
      popFactor: 6
    },
    medieval: {
      roofs: ['#4e4542','#5f4e45','#3f3d44','#6e584a','#554c48','#736759'],
      walls: ['#766e62','#82786a','#6b6357','#898071'],
      popFactor: 9
    },
    classical: {
      roofs: ['#845643','#96644f','#744b3b','#8d5f4b','#7b5342'],
      walls: ['#a29988','#968d7d','#aba291','#8c8475'],
      popFactor: 11
    },
    renaissance: {
      roofs: ['#865544','#976550','#4a4e58','#754c3e','#8c5d49'],
      walls: ['#9c907b','#a99d88','#8f8470','#b0a48f'],
      popFactor: 13
    },
    modern: {
      roofs: ['#3e4149','#4d5059','#5d4640','#464952','#595c64'],
      walls: ['#706259','#7c6e64','#635a54','#85776c'],
      popFactor: 22
    },
    contemporary: {
      roofs: ['#3c4757','#4b596d','#55616e','#36404e','#627082'],
      walls: ['#687280','#788494','#5e6875','#8c96a4'],
      popFactor: 45
    }
  };

  /* ---------------- Footprint OBB ratios (fraction of o.size) ---------------- */
  const _FOOTPRINTS = {
    td_house_gable:   [0.34, 0.22],
    td_house_thatch:  [0.32, 0.22],
    td_house_lshape:  [0.36, 0.30],
    td_sawmill:       [0.44, 0.33],
    td_warehouse:     [0.41, 0.22],
    td_barn:          [0.35, 0.25],
    td_watchtower:    [0.29, 0.29],
    td_villa_atrium:  [0.38, 0.35],
    td_temple:        [0.38, 0.28],
    td_fort_bastion:  [0.39, 0.38],
    td_factory:       [0.41, 0.29],
    td_station:       [0.46, 0.30],
    td_skyscraper:    [0.30, 0.27],
    td_suburb_house:  [0.40, 0.34],
    td_windmill:      [0.30, 0.30],
    td_market_stall:  [0.33, 0.24],
    td_log_pile:      [0.36, 0.24],
    td_lumber_stack:  [0.38, 0.26],
    td_log_raft:      [0.42, 0.22],
    td_crane:         [0.25, 0.25],
    td_pier_dock:     [0.42, 0.16],
    td_barge:         [0.38, 0.16],
    td_boat:          [0.32, 0.12],
    td_cart:          [0.22, 0.13],
    td_bridge_wood:   [0.46, 0.20],
    td_bridge_stone:  [0.46, 0.22],
    td_bridge_steel:  [0.46, 0.22],
    td_well:          [0.24, 0.24],
    td_fountain:      [0.30, 0.30],
    td_cliff_outcrop: [0.38, 0.32],
    td_boulder:       [0.30, 0.24],
    td_pine_cluster:  [0.26, 0.26],
    td_tree_cluster:  [0.27, 0.27],
    td_smoke_wisp:    [0.10, 0.10]
  };

  /* ---------------- Era-specific names (PT-BR & EN) ---------------- */
  const _NAMES = {
    pt: {
      frontier:     ['Porto da Serraria','Vila do Pinhal','Passo do Cedro','Barra da Madeira','Vale da Garoa','Vau dos Lenhadores'],
      medieval:     ['Vila Alta','Burgo de Pedra','Santa Brava','Torre Velha','Ponte Nova','Monte Claro'],
      classical:    ['Aurélia','Tíberis','Corvínia','Valéria','Portus Magnus','Sílvia'],
      renaissance:  ['São Bento do Forte','Vila Real','Bastionado','Porto Dourado','Solar da Baía','Novoburgo'],
      modern:       ['Ferrovila','Alto Industrial','Estação Norte','Siderópolis','Vila das Minas','Porto do Aço'],
      contemporary: ['Nova Horizonte','Baía Central','Porto Verde','Metrópole do Sul','Vila do Parque','Atlântida Nova'],
      rivers:       ['Rio Pedregoso','Rio Cinza','Rio do Norte','Rio Manso','Rio Sereno','Rio Claro'],
      dist: {
        sawmill:'Serraria', yard:'Pátio de Toras', dock:'Cais', tower:'Torre de Vigia',
        market:'Mercado', keep:'Cidadela', abbey:'Abadia', mill:'Moinhos',
        forum:'Fórum', temple:'Templo', aqueduct:'Aqueduto', villa:'Vilas',
        plaza:'Praça Central', bastion:'Bastião', customs:'Alfândega',
        station:'Estação', factory:'Distrito Industrial', workers:'Vila Operária',
        cbd:'Centro Financeiro', park:'Parque Central', marina:'Marina', suburb:'Bairro Jardim'
      }
    },
    en: {
      frontier:     ['Timberbend','Cedar Gorge','Sawmill Crossing','Pinefall','Ironwood Bend','Foghollow'],
      medieval:     ['Highwatch','Stoneford','Oakhaven','Oldbridge','Briarwall','Ashmere'],
      classical:    ['Aurelia','Corvinia','Valerium','Portus Magnus','Silvia','Verona'],
      renaissance:  ['Starport','Crownhaven','Bastionford','Goldquay','Newborough','Bellmount'],
      modern:       ['Ironworks','Millgate','North Depot','Coalbridge','Steelport','Railton'],
      contemporary: ['New Harbor','Bayview','Parkside','Clearwater','Northgate','Crestline'],
      rivers:       ['Greywater River','Stonecreek','Northbend River','Slate River','Alder River','Clearwater'],
      dist: {
        sawmill:'Sawmill', yard:'Log Yard', dock:'Wharf', tower:'Watchtower',
        market:'Market', keep:'Citadel', abbey:'Abbey', mill:'Windmills',
        forum:'Forum', temple:'Temple', aqueduct:'Aqueduct', villa:'Villas',
        plaza:'Grand Plaza', bastion:'Bastion', customs:'Customs Quay',
        station:'Rail Station', factory:'Foundry District', workers:'Row Housing',
        cbd:'Downtown CBD', park:'Central Park', marina:'Marina', suburb:'West Suburbs'
      }
    }
  };

  /* ---------------- Deterministic math & noise helpers ---------------- */
  function _clamp(v, lo, hi){ return v < lo ? lo : (v > hi ? hi : v); }
  function _lerp(a, b, t){ return a + (b - a) * t; }
  function _smoothstep(a, b, x){
    const t = _clamp((x - a) / (b - a || 1), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function _hash2s(ix, iy, seed){
    let n = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function _noise2(x, y, seed){
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = _hash2s(xi, yi, seed), b = _hash2s(xi + 1, yi, seed);
    const c = _hash2s(xi, yi + 1, seed), d = _hash2s(xi + 1, yi + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function _fbm2(x, y, oct, seed){
    let sum = 0, amp = 0.5, freq = 1, norm = 0;
    for(let i = 0; i < oct; i++){
      sum += amp * _noise2(x * freq, y * freq, seed + i * 97);
      norm += amp;
      amp *= 0.5;
      freq *= 2.02;
    }
    return norm ? sum / norm : 0;
  }
  function _distPtSeg(px, py, ax, ay, bx, by){
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 1e-6 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
    t = _clamp(t, 0, 1);
    const qx = ax + dx * t, qy = ay + dy * t;
    return { dist: Math.hypot(px - qx, py - qy), qx, qy, t };
  }
  function _samplePolyline(ctrl, steps){
    // Catmull-Rom smooth polyline resampling
    if(!ctrl || ctrl.length < 2) return ctrl ? ctrl.slice() : [];
    const n = ctrl.length;
    const out = [];
    const get = i => ctrl[Math.max(0, Math.min(n - 1, i))];
    const total = Math.max(steps || 48, n * 6);
    for(let s = 0; s <= total; s++){
      const u = (s / total) * (n - 1);
      const i = Math.min(n - 2, Math.floor(u));
      const t = u - i;
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
      const t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, y]);
    }
    return out;
  }
  function _polyTangentAt(pts, idx){
    const a = pts[Math.max(0, idx - 1)];
    const b = pts[Math.min(pts.length - 1, idx + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy) || 1;
    return [dx / d, dy / d];
  }
  function _inPoly(x, y, pts){
    if(!pts || pts.length < 3) return false;
    let inside = false;
    for(let i = 0, j = pts.length - 1; i < pts.length; j = i++){
      const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if(((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi + 1e-9) + xi)) inside = !inside;
    }
    return inside;
  }
  function _polyCentroid(pts){
    let x = 0, y = 0;
    for(let i = 0; i < pts.length; i++){ x += pts[i][0]; y += pts[i][1]; }
    return [x / Math.max(1, pts.length), y / Math.max(1, pts.length)];
  }
  function _offsetPoly(pts, dist, side){
    const s = side || 1;
    return pts.map((p, i) => {
      const [tx, ty] = _polyTangentAt(pts, i);
      return [p[0] + (-ty) * dist * s, p[1] + tx * dist * s];
    });
  }
  function _clipLineToRect(pts, x0, y0, x1, y1){
    return pts.filter(p => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1);
  }
  function _hexToRgb(hex){
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if(!m) return [87, 89, 79];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function _deg(rad){ return rad * 180 / Math.PI; }

  /* ---------------- Spatial OBB Anti-Overlap Tracker ---------------- */
  class FootprintTracker {
    constructor(w, h, cell){
      this.w = w; this.h = h; this.cell = cell || 64;
      this.cols = Math.ceil(w / this.cell) + 2;
      this.rows = Math.ceil(h / this.cell) + 2;
      this.grid = new Map();
      this.items = [];
    }
    _key(cx, cy){ return cy * this.cols + cx; }
    _obbCorners(it, pad){
      const hw = it.hw + (pad || 0), hh = it.hh + (pad || 0);
      const c = Math.cos(it.rad), s = Math.sin(it.rad);
      return [
        [it.x + c * hw - s * hh, it.y + s * hw + c * hh],
        [it.x - c * hw - s * hh, it.y - s * hw + c * hh],
        [it.x - c * hw + s * hh, it.y - s * hw - c * hh],
        [it.x + c * hw + s * hh, it.y + s * hw - c * hh]
      ];
    }
    _obbOverlap(a, b, pad){
      // Quick bounding circle reject
      const ra = Math.hypot(a.hw, a.hh) + pad;
      const rb = Math.hypot(b.hw, b.hh) + pad;
      const dx = b.x - a.x, dy = b.y - a.y;
      if(dx * dx + dy * dy >= (ra + rb) * (ra + rb)) return false;
      // Separating Axis Theorem on 4 axes
      const ca = this._obbCorners(a, pad * 0.5);
      const cb = this._obbCorners(b, pad * 0.5);
      const axes = [
        [Math.cos(a.rad), Math.sin(a.rad)],
        [-Math.sin(a.rad), Math.cos(a.rad)],
        [Math.cos(b.rad), Math.sin(b.rad)],
        [-Math.sin(b.rad), Math.cos(b.rad)]
      ];
      for(let i = 0; i < 4; i++){
        const ax = axes[i][0], ay = axes[i][1];
        let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
        for(let k = 0; k < 4; k++){
          const pa = ca[k][0] * ax + ca[k][1] * ay;
          const pb = cb[k][0] * ax + cb[k][1] * ay;
          if(pa < minA) minA = pa; if(pa > maxA) maxA = pa;
          if(pb < minB) minB = pb; if(pb > maxB) maxB = pb;
        }
        if(maxA <= minB || maxB <= minA) return false;
      }
      return true;
    }
    collides(x, y, hw, hh, rad, pad, filterCat){
      const r = Math.hypot(hw, hh) + (pad || 0);
      const c0 = Math.max(0, Math.floor((x - r) / this.cell));
      const c1 = Math.min(this.cols - 1, Math.floor((x + r) / this.cell));
      const r0 = Math.max(0, Math.floor((y - r) / this.cell));
      const r1 = Math.min(this.rows - 1, Math.floor((y + r) / this.cell));
      const probe = { x, y, hw, hh, rad };
      const seen = new Set();
      for(let cy = r0; cy <= r1; cy++){
        for(let cx = c0; cx <= c1; cx++){
          const bucket = this.grid.get(this._key(cx, cy));
          if(!bucket) continue;
          for(let i = 0; i < bucket.length; i++){
            const id = bucket[i];
            if(seen.has(id)) continue;
            seen.add(id);
            const it = this.items[id];
            if(filterCat && !filterCat(it.cat)) continue;
            if(this._obbOverlap(probe, it, pad || 0)) return true;
          }
        }
      }
      return false;
    }
    add(x, y, hw, hh, rad, cat){
      const id = this.items.length;
      const it = { x, y, hw, hh, rad, cat: cat || 'bldg' };
      this.items.push(it);
      const r = Math.hypot(hw, hh);
      const c0 = Math.max(0, Math.floor((x - r) / this.cell));
      const c1 = Math.min(this.cols - 1, Math.floor((x + r) / this.cell));
      const r0 = Math.max(0, Math.floor((y - r) / this.cell));
      const r1 = Math.min(this.rows - 1, Math.floor((y + r) / this.cell));
      for(let cy = r0; cy <= r1; cy++){
        for(let cx = c0; cx <= c1; cx++){
          const k = this._key(cx, cy);
          let b = this.grid.get(k);
          if(!b){ b = []; this.grid.set(k, b); }
          b.push(id);
        }
      }
      return id;
    }
  }

  /* ---------------- Water model (rivers, confluences, coastal bay) ---------------- */
  function _buildWaterModel(archetype, era, W, H, rng){
    const curves = []; // { pts, wAt(t), isTributary }
    let bayPoly = null; // optional coastal sea polygon on south edge
    let bayLine = null;
    const jx = (amp) => (rng() - 0.5) * amp * W;
    const jy = (amp) => (rng() - 0.5) * amp * H;
    const s = Math.min(W, H) / 1000;

    if(archetype === 'coastal_bay'){
      const bayY0 = H * (0.64 + (rng() - 0.5) * 0.05);
      const ctrl = [
        [-W * 0.04, bayY0 + H * 0.08],
        [W * 0.18, bayY0 + H * 0.04 + jy(0.03)],
        [W * 0.42, bayY0 - H * 0.07 + jy(0.03)],
        [W * 0.66, bayY0 - H * 0.04 + jy(0.03)],
        [W * 0.86, bayY0 + H * 0.05 + jy(0.03)],
        [W * 1.05, bayY0 + H * 0.02]
      ];
      bayLine = _samplePolyline(ctrl, 72);
      bayPoly = bayLine.slice();
      bayPoly.push([W * 1.08, H * 1.10], [-W * 0.08, H * 1.10]);

      // Small tributary stream entering the center-east of the bay
      const rc = _samplePolyline([
        [W * (0.58 + (rng() - 0.5) * 0.06), -H * 0.04],
        [W * (0.54 + (rng() - 0.5) * 0.06), H * 0.22],
        [W * (0.60 + (rng() - 0.5) * 0.05), H * 0.42],
        [W * (0.56 + (rng() - 0.5) * 0.04), bayY0 + H * 0.06]
      ], 48);
      curves.push({
        pts: rc,
        isTributary: false,
        wAt: t => (22 + 24 * t) * s
      });
    } else if(archetype === 'gorge_crossing'){
      const off = (rng() - 0.5) * 0.08;
      const rc = _samplePolyline([
        [W * (0.18 + off), -H * 0.06],
        [W * (0.34 + off * 0.7), H * 0.24],
        [W * (0.50 + (rng() - 0.5) * 0.04), H * 0.46],
        [W * (0.65 - off * 0.5), H * 0.72],
        [W * (0.80 + off), H * 1.06]
      ], 64);
      curves.push({
        pts: rc,
        wAt: t => {
          // Tight gorge pinch right around t=0.45..0.55
          const pinch = 1 - 0.42 * Math.exp(-Math.pow((t - 0.50) / 0.12, 2));
          return (56 + 18 * Math.sin(t * Math.PI)) * pinch * s;
        }
      });
    } else if(archetype === 'hilltop_valley'){
      const rc = _samplePolyline([
        [-W * 0.05, H * (0.34 + (rng() - 0.5) * 0.06)],
        [W * 0.22, H * (0.20 + (rng() - 0.5) * 0.05)],
        [W * 0.52, H * (0.16 + (rng() - 0.5) * 0.04)],
        [W * 0.78, H * (0.28 + (rng() - 0.5) * 0.05)],
        [W * 1.05, H * (0.48 + (rng() - 0.5) * 0.06)]
      ], 64);
      curves.push({
        pts: rc,
        wAt: t => (40 + 18 * Math.sin(t * Math.PI * 1.4 + 0.5)) * s
      });
    } else if(archetype === 'flat_plain'){
      const yc = era === 'contemporary' ? 0.62 : 0.70;
      const rc = _samplePolyline([
        [-W * 0.05, H * (yc + (rng() - 0.5) * 0.06)],
        [W * 0.25, H * (yc - 0.06 + (rng() - 0.5) * 0.05)],
        [W * 0.52, H * (yc + 0.02 + (rng() - 0.5) * 0.04)],
        [W * 0.78, H * (yc - 0.05 + (rng() - 0.5) * 0.04)],
        [W * 1.05, H * (yc + 0.03 + (rng() - 0.5) * 0.05)]
      ], 64);
      curves.push({
        pts: rc,
        wAt: t => (48 + 16 * Math.sin(t * Math.PI)) * s
      });
    } else if(archetype === 'twin_rivers'){
      const jxC = W * (0.48 + (rng() - 0.5) * 0.06);
      const jyC = H * (0.44 + (rng() - 0.5) * 0.06);
      const main = _samplePolyline([
        [W * 0.16 + jx(0.04), -H * 0.05],
        [W * 0.30 + jx(0.04), H * 0.24],
        [jxC, jyC],
        [W * 0.72 + jx(0.04), H * 0.66],
        [W * 0.90 + jx(0.04), H * 1.05]
      ], 64);
      const trib = _samplePolyline([
        [W * 0.92 + jx(0.04), -H * 0.05],
        [W * 0.74 + jx(0.04), H * 0.20],
        [W * 0.58 + jx(0.03), H * 0.34],
        [jxC, jyC]
      ], 44);
      curves.push({
        pts: main,
        wAt: t => (34 + 34 * t) * s
      });
      curves.push({
        pts: trib,
        isTributary: true,
        wAt: t => (22 + 12 * t) * s
      });
    } else {
      // 'river_bend' (default — echoes image.png S-bend & eastern gorge pinch!)
      const ph = (rng() - 0.5) * 0.05;
      const rc = _samplePolyline([
        [W * (0.31 + ph), -H * 0.06],
        [W * (0.31 + ph * 0.8), H * (0.14 + jy(0.02) / H)],
        [W * (0.42 + ph * 0.5), H * (0.37 + jy(0.02) / H)],
        [W * (0.56 + ph * 0.4), H * (0.38 + jy(0.02) / H)],
        [W * (0.69 + ph * 0.3), H * (0.24 + jy(0.02) / H)],
        [W * (0.81 + ph * 0.3), H * (0.20 + jy(0.02) / H)],
        [W * (0.94 + ph * 0.2), H * (0.30 + jy(0.02) / H)],
        [W * 1.06, H * (0.38 + ph)]
      ], 84);
      curves.push({
        pts: rc,
        wAt: t => {
          // Broad calm basin at NW mouth & town bend, tight narrow rocky gorge around t=0.68..0.76!
          const mouthWide = 26 * Math.exp(-Math.pow(t / 0.16, 2));
          const bendWide  = 18 * Math.exp(-Math.pow((t - 0.42) / 0.14, 2));
          const gorgePinch = 1 - 0.46 * Math.exp(-Math.pow((t - 0.72) / 0.085, 2));
          const eastWiden = 14 * Math.exp(-Math.pow((t - 0.94) / 0.12, 2));
          return Math.max(20 * s, (48 + mouthWide + bendWide + eastWiden) * gorgePinch * s);
        }
      });
    }

    // Fast water query helpers
    function nearest(x, y){
      let best = { dist: Infinity, edgeDist: Infinity, x: 0, y: 0, tx: 1, ty: 0, nx: 0, ny: 1, w: 40, curveIdx: -1, t: 0, segIdx: 0 };
      for(let c = 0; c < curves.length; c++){
        const cv = curves[c];
        const pts = cv.pts;
        const nSeg = pts.length - 1;
        for(let i = 0; i < nSeg; i++){
          const res = _distPtSeg(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
          const t = (i + res.t) / nSeg;
          const hw = cv.wAt(t) * 0.5;
          const ed = res.dist - hw;
          if(ed < best.edgeDist){
            const [tx, ty] = _polyTangentAt(pts, i);
            best = { dist: res.dist, edgeDist: ed, x: res.qx, y: res.qy, tx, ty, nx: -ty, ny: tx, w: hw * 2, curveIdx: c, t, segIdx: i };
          }
        }
      }
      if(bayLine && bayPoly){
        const inBay = _inPoly(x, y, bayPoly);
        for(let i = 0; i < bayLine.length - 1; i++){
          const res = _distPtSeg(x, y, bayLine[i][0], bayLine[i][1], bayLine[i + 1][0], bayLine[i + 1][1]);
          const ed = inBay ? -res.dist : res.dist;
          if(ed < best.edgeDist){
            const [tx, ty] = _polyTangentAt(bayLine, i);
            best = { dist: res.dist, edgeDist: ed, x: res.qx, y: res.qy, tx, ty, nx: -ty, ny: tx, w: 80, curveIdx: -2, t: i / bayLine.length, segIdx: i };
          }
        }
      }
      return best;
    }

    // Fast 80x50 bilinear distance lookup grid for terrain/height loops (~10x faster)
    const dgw = 80, dgh = 50;
    const dGrid = new Float32Array(dgw * dgh);
    for(let gy = 0; gy < dgh; gy++){
      const y = (gy / (dgh - 1)) * H;
      for(let gx = 0; gx < dgw; gx++){
        const x = (gx / (dgw - 1)) * W;
        dGrid[gy * dgw + gx] = nearest(x, y).edgeDist;
      }
    }
    function distToWater(x, y){
      if(x < 0 || x > W || y < 0 || y > H) return nearest(x, y).edgeDist;
      const fx = (x / W) * (dgw - 1), fy = (y / H) * (dgh - 1);
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const x1 = Math.min(dgw - 1, x0 + 1), y1 = Math.min(dgh - 1, y0 + 1);
      const tx = fx - x0, ty = fy - y0;
      const a = dGrid[y0 * dgw + x0], b = dGrid[y0 * dgw + x1];
      const c = dGrid[y1 * dgw + x0], d = dGrid[y1 * dgw + x1];
      return _lerp(_lerp(a, b, tx), _lerp(c, d, tx), ty);
    }

    return { curves, bayPoly, bayLine, nearest, distToWater };
  }

  /* ---------------- Heightfield sculpting (320x200 Float32Array) ---------------- */
  function _buildHeightField(water, archetype, era, W, H, seed, useExisting){
    const hw = 320, hh = 200;
    const arr = new Float32Array(hw * hh);
    const sea = 0.08;
    const prev = (useExisting && typeof LW_WORLD !== 'undefined' && LW_WORLD.height && LW_WORLD.heightW > 2 && LW_WORLD.heightH > 2)
      ? LW_WORLD : null;

    // Key hill mounds per archetype (cx, cy, rx, ry, amp)
    const hills = [];
    if(archetype === 'river_bend'){
      hills.push(
        { x: W * 0.21, y: H * 0.62, rx: W * 0.14, ry: H * 0.20, amp: 0.72 }, // iconic SW watchtower hill
        { x: W * 0.56, y: H * 0.12, rx: W * 0.19, ry: H * 0.18, amp: 0.64 }, // northern gorge bluff
        { x: W * 0.90, y: H * 0.08, rx: W * 0.16, ry: H * 0.16, amp: 0.52 }, // NE ridge
        { x: W * 0.44, y: H * 0.98, rx: W * 0.15, ry: H * 0.14, amp: 0.42 }, // southern ridge
        { x: W * 0.04, y: H * 0.08, rx: W * 0.12, ry: H * 0.14, amp: 0.44 }, // NW spur
        { x: W * 0.04, y: H * 0.88, rx: W * 0.13, ry: H * 0.16, amp: 0.40 }  // SW wild slope
      );
    } else if(archetype === 'gorge_crossing'){
      hills.push(
        { x: W * 0.18, y: H * 0.56, rx: W * 0.22, ry: H * 0.34, amp: 0.66 },
        { x: W * 0.84, y: H * 0.42, rx: W * 0.22, ry: H * 0.36, amp: 0.68 },
        { x: W * 0.52, y: H * 0.08, rx: W * 0.16, ry: H * 0.14, amp: 0.44 }
      );
    } else if(archetype === 'hilltop_valley'){
      hills.push(
        { x: W * 0.48, y: H * 0.56, rx: W * 0.20, ry: H * 0.18, amp: 0.72 },
        { x: W * 0.12, y: H * 0.10, rx: W * 0.18, ry: H * 0.14, amp: 0.48 },
        { x: W * 0.90, y: H * 0.14, rx: W * 0.18, ry: H * 0.18, amp: 0.52 }
      );
    } else if(archetype === 'coastal_bay'){
      hills.push(
        { x: W * 0.14, y: H * 0.16, rx: W * 0.20, ry: H * 0.18, amp: 0.50 },
        { x: W * 0.88, y: H * 0.18, rx: W * 0.20, ry: H * 0.20, amp: 0.56 }
      );
    } else if(archetype === 'twin_rivers'){
      hills.push(
        { x: W * 0.50, y: H * 0.10, rx: W * 0.18, ry: H * 0.14, amp: 0.52 },
        { x: W * 0.12, y: H * 0.72, rx: W * 0.18, ry: H * 0.22, amp: 0.54 },
        { x: W * 0.92, y: H * 0.76, rx: W * 0.15, ry: H * 0.18, amp: 0.44 }
      );
    } else {
      // flat_plain
      hills.push(
        { x: W * 0.08, y: H * 0.14, rx: W * 0.18, ry: H * 0.18, amp: 0.28 },
        { x: W * 0.94, y: H * 0.16, rx: W * 0.16, ry: H * 0.18, amp: 0.28 }
      );
    }

    const flatScale = (era === 'contemporary' || era === 'classical' || era === 'modern') ? 0.55 : 1.0;

    for(let gy = 0; gy < hh; gy++){
      const y = (gy / (hh - 1)) * H;
      for(let gx = 0; gx < hw; gx++){
        const x = (gx / (hw - 1)) * W;
        let h;
        if(prev){
          const fx = Math.min(prev.heightW - 1, Math.round((gx / (hw - 1)) * (prev.heightW - 1)));
          const fy = Math.min(prev.heightH - 1, Math.round((gy / (hh - 1)) * (prev.heightH - 1)));
          h = 0.18 + Math.max(0, prev.height[fy * prev.heightW + fx] - (prev.seaLevel || 0)) * 0.65;
        } else {
          h = 0.20 + (_fbm2(x / (W * 0.22), y / (H * 0.22), 4, seed + 17) - 0.5) * 0.18;
          for(let i = 0; i < hills.length; i++){
            const hl = hills[i];
            const d2 = Math.pow((x - hl.x) / hl.rx, 2) + Math.pow((y - hl.y) / hl.ry, 2);
            if(d2 < 3.6){
              const mound = Math.exp(-d2 * 1.45) * hl.amp * flatScale;
              // Subtle stepped crag ridge detail
              const crag = (_fbm2(x / 110, y / 110, 3, seed + 301) - 0.45) * 0.14 * Math.min(1, mound * 2.2);
              h += mound + crag;
            }
          }
        }
        // Carve riverbeds / coastal bay sharply below seaLevel
        const wd = water.distToWater(x, y);
        if(wd < 0){
          const depth = _clamp(-wd / 28, 0, 1);
          h = sea - 0.04 - depth * 0.18;
        } else if(wd < 38){
          const bank = _smoothstep(0, 38, wd);
          h = _lerp(sea + 0.035, h, 0.35 + 0.65 * bank);
        }
        arr[gy * hw + gx] = _clamp(h, -0.25, 1.0);
      }
    }

    function sampleH(x, y){
      const fx = _clamp((x / W) * (hw - 1), 0, hw - 1);
      const fy = _clamp((y / H) * (hh - 1), 0, hh - 1);
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const x1 = Math.min(hw - 1, x0 + 1), y1 = Math.min(hh - 1, y0 + 1);
      const tx = fx - x0, ty = fy - y0;
      const a = arr[y0 * hw + x0], b = arr[y0 * hw + x1];
      const c = arr[y1 * hw + x0], d = arr[y1 * hw + x1];
      return _lerp(_lerp(a, b, tx), _lerp(c, d, tx), ty);
    }
    function sampleSlope(x, y){
      const e = 14;
      const dx = (sampleH(x + e, y) - sampleH(x - e, y)) / (2 * e);
      const dy = (sampleH(x, y + e) - sampleH(x, y - e)) / (2 * e);
      return Math.hypot(dx, dy) * 100; // scaled readable slope
    }

    return { arr, hw, hh, sea, hills, sampleH, sampleSlope };
  }

  /* ---------------- Narrowest river crossing finder ---------------- */
  function _findBridgeCrossing(water, preferTMin, preferTMax, curveIdx){
    const ci = curveIdx || 0;
    const cv = water.curves[ci];
    if(!cv) return null;
    const pts = cv.pts;
    let best = null;
    const i0 = Math.max(2, Math.floor((preferTMin ?? 0.2) * (pts.length - 1)));
    const i1 = Math.min(pts.length - 3, Math.ceil((preferTMax ?? 0.85) * (pts.length - 1)));
    for(let i = i0; i <= i1; i++){
      const t = i / (pts.length - 1);
      const w = cv.wAt(t);
      if(!best || w < best.w){
        const [tx, ty] = _polyTangentAt(pts, i);
        best = { x: pts[i][0], y: pts[i][1], w, tx, ty, nx: -ty, ny: tx, t, idx: i };
      }
    }
    return best;
  }

  /* ---------------- Paint rich watercolor base ground onto terrainC + carve landMask ---------------- */
  function _paintCityLayers(W, H, water, hf, yardPads, roadList, seed, era){
    if(typeof landCtx === 'undefined' || !landCtx || typeof terrainCtx === 'undefined' || !terrainCtx) return;
    const P = (typeof CITY_TOPDOWN_PALETTE !== 'undefined' && CITY_TOPDOWN_PALETTE) ? CITY_TOPDOWN_PALETTE : {
      grassShadow:'#302c2a', grassMid:'#57594f', grassWarm:'#676052', grassLight:'#747155', grassHi:'#868167',
      dirtShadow:'#322b2a', dirtMid:'#4a4846', dirtWarm:'#675d4c', dirtLight:'#786f60', dirtHi:'#888168',
      cliffShadow:'#161a24', cliffMid:'#2a2e38', cliffRock:'#3c4047', pineShadow:'#181e27', pineMid:'#2c333a'
    };

    // 1. Solid land mask with river/bay carved cleanly out
    landCtx.save();
    landCtx.globalCompositeOperation = 'source-over';
    landCtx.fillStyle = '#000000';
    landCtx.fillRect(0, 0, W, H);
    landCtx.globalCompositeOperation = 'destination-out';
    landCtx.lineCap = 'round';
    landCtx.lineJoin = 'round';
    // Carve coastal bay polygon
    if(water.bayPoly && water.bayPoly.length >= 3){
      landCtx.beginPath();
      water.bayPoly.forEach((p, i) => i ? landCtx.lineTo(p[0], p[1]) : landCtx.moveTo(p[0], p[1]));
      landCtx.closePath();
      landCtx.fill();
    }
    // Carve variable-width river channels
    water.curves.forEach(cv => {
      const pts = cv.pts;
      for(let i = 0; i < pts.length - 1; i++){
        const t = i / (pts.length - 1);
        const w = cv.wAt(t);
        landCtx.lineWidth = Math.max(8, w);
        landCtx.beginPath();
        landCtx.moveTo(pts[i][0], pts[i][1]);
        landCtx.lineTo(pts[i + 1][0], pts[i + 1][1]);
        landCtx.stroke();
      }
    });
    landCtx.restore();

    // 2. Watercolor ground terrain texture painted at 400x250 then smoothly upscaled
    const tw = 400, th = Math.round(400 * (H / W));
    const tc = (typeof makeCanvas === 'function') ? makeCanvas(tw, th) : document.createElement('canvas');
    tc.width = tw; tc.height = th;
    const tg = tc.getContext('2d');
    const img = tg.createImageData(tw, th);
    const d = img.data;

    const cGrassM = _hexToRgb(P.grassMid);
    const cGrassW = _hexToRgb(P.grassWarm);
    const cGrassL = _hexToRgb(P.grassLight);
    const cGrassH = _hexToRgb(P.grassHi);
    const cGrassS = _hexToRgb(P.grassShadow);
    const cCliff  = _hexToRgb(P.cliffRock);
    const cCliffS = _hexToRgb(P.cliffMid);
    const cPine   = _hexToRgb(P.pineMid);
    const cBank   = _hexToRgb(P.dirtWarm);
    const cUrban  = _hexToRgb(era === 'contemporary' || era === 'modern' ? '#4a4e54' : '#6b6557');

    for(let gy = 0; gy < th; gy++){
      const y = (gy / (th - 1)) * H;
      for(let gx = 0; gx < tw; gx++){
        const x = (gx / (tw - 1)) * W;
        const n1 = _fbm2(x / 220, y / 220, 4, seed + 41);
        const n2 = _fbm2(x / 62,  y / 62,  3, seed + 131);
        const micro = (_hash2s(gx, gy, seed + 777) - 0.5) * 14;
        const h = hf.sampleH(x, y);
        const sl = hf.sampleSlope(x, y);

        // Base olive-moss meadow modulation matching image.png
        let r = _lerp(cGrassM[0], cGrassL[0], _clamp(n1 * 1.15 - 0.08, 0, 1));
        let g = _lerp(cGrassM[1], cGrassL[1], _clamp(n1 * 1.15 - 0.08, 0, 1));
        let b = _lerp(cGrassM[2], cGrassL[2], _clamp(n1 * 1.15 - 0.08, 0, 1));

        // Warm ochre sunlit patches in flat valleys
        const warm = _clamp((n2 - 0.44) * 1.9, 0, 1) * (1 - _smoothstep(0.32, 0.62, h));
        r = _lerp(r, cGrassH[0], warm * 0.45);
        g = _lerp(g, cGrassH[1], warm * 0.45);
        b = _lerp(b, cGrassH[2], warm * 0.45);

        // Cool dark mossy floor under elevated forest hills
        const high = _smoothstep(0.32, 0.60, h);
        r = _lerp(r, cPine[0], high * 0.52);
        g = _lerp(g, cPine[1], high * 0.52);
        b = _lerp(b, cPine[2], high * 0.52);

        // Steep cliff scree tint (keep dark slate legible in both 2D and 3D lighting)
        const rock = _smoothstep(0.18, 0.46, sl);
        r = _lerp(r, Math.max(cCliff[0], 68), rock * 0.60);
        g = _lerp(g, Math.max(cCliff[1], 72), rock * 0.60);
        b = _lerp(b, Math.max(cCliff[2], 80), rock * 0.60);
        const cragDark = _smoothstep(0.42, 0.72, sl);
        r = _lerp(r, Math.max(cCliffS[0], 56), cragDark * 0.38);
        g = _lerp(g, Math.max(cCliffS[1], 60), cragDark * 0.38);
        b = _lerp(b, Math.max(cCliffS[2], 68), cragDark * 0.38);

        // Subtle urban gravel wash for modern/contemporary core
        if(era === 'contemporary' || era === 'modern'){
          const dc = Math.hypot((x - W * 0.50) / (W * 0.25), (y - H * 0.44) / (H * 0.24));
          const urb = 1 - _smoothstep(0.45, 1.15, dc);
          r = _lerp(r, cUrban[0], urb * 0.42);
          g = _lerp(g, cUrban[1], urb * 0.42);
          b = _lerp(b, cUrban[2], urb * 0.42);
        }

        // Muddy / stony shoreline verge wash near river/bay
        const wd = water.distToWater(x, y);
        if(wd >= -4 && wd < 26){
          const bt = 1 - _smoothstep(0, 26, Math.max(0, wd));
          r = _lerp(r, cBank[0], bt * 0.52);
          g = _lerp(g, cBank[1], bt * 0.52);
          b = _lerp(b, cBank[2], bt * 0.52);
          // Thin wet shoreline rim darkening (muted slate, never crushed black)
          const rim = 1 - _smoothstep(0, 7, Math.max(0, wd));
          r = _lerp(r, Math.max(cGrassS[0], 58), rim * 0.32);
          g = _lerp(g, Math.max(cGrassS[1], 56), rim * 0.32);
          b = _lerp(b, Math.max(cGrassS[2], 54), rim * 0.32);
        }

        // Soft warm NW ambient tone bias
        const nw = ((1 - x / W) * 0.5 + (1 - y / H) * 0.5 - 0.5) * 14;
        const idx = (gy * tw + gx) * 4;
        d[idx]     = _clamp(Math.round(r + micro + nw), 0, 255);
        d[idx + 1] = _clamp(Math.round(g + micro + nw * 0.92), 0, 255);
        d[idx + 2] = _clamp(Math.round(b + micro + nw * 0.72), 0, 255);
        d[idx + 3] = 255;
      }
    }
    tg.putImageData(img, 0, 0);

    terrainCtx.save();
    terrainCtx.clearRect(0, 0, W, H);
    terrainCtx.imageSmoothingEnabled = true;
    if('imageSmoothingQuality' in terrainCtx) terrainCtx.imageSmoothingQuality = 'high';
    terrainCtx.drawImage(tc, 0, 0, W, H);

    // Paint soft beaten-earth / sawdust / plaza aprons directly onto terrainC
    const rng = mulberry32((seed + 911) >>> 0);
    for(let i = 0; i < yardPads.length; i++){
      const pad = yardPads[i];
      terrainCtx.save();
      terrainCtx.beginPath();
      if(pad.pts && pad.pts.length >= 3){
        pad.pts.forEach((p, k) => k ? terrainCtx.lineTo(p[0], p[1]) : terrainCtx.moveTo(p[0], p[1]));
        terrainCtx.closePath();
      } else {
        terrainCtx.ellipse(pad.x, pad.y, pad.rx, pad.ry, pad.rot || 0, 0, Math.PI * 2);
      }
      if(pad.soft){
        const gr = terrainCtx.createRadialGradient(pad.x, pad.y, 4, pad.x, pad.y, Math.max(pad.rx || 80, pad.ry || 80));
        gr.addColorStop(0, pad.color || 'rgba(136,129,104,0.68)');
        gr.addColorStop(0.70, pad.colorMid || 'rgba(120,111,96,0.34)');
        gr.addColorStop(1, 'rgba(120,111,96,0)');
        terrainCtx.fillStyle = gr;
        terrainCtx.fillRect(0, 0, W, H);
      } else {
        terrainCtx.fillStyle = pad.color || 'rgba(120,111,96,0.62)';
        terrainCtx.fill();
        if(pad.stroke){
          terrainCtx.strokeStyle = pad.stroke;
          terrainCtx.lineWidth = pad.lineWidth || 2;
          terrainCtx.stroke();
        }
      }
      terrainCtx.restore();
    }

    // Subtle dusty soil shoulder around main roads
    if(roadList && roadList.length && era === 'frontier'){
      terrainCtx.save();
      terrainCtx.lineCap = 'round'; terrainCtx.lineJoin = 'round';
      for(let i = 0; i < roadList.length; i++){
        const rd = roadList[i];
        if(rd.points.length < 2) continue;
        terrainCtx.strokeStyle = 'rgba(120,111,96,0.22)';
        terrainCtx.lineWidth = rd.width * 2.5;
        terrainCtx.beginPath();
        rd.points.forEach((p, k) => k ? terrainCtx.lineTo(p[0], p[1]) : terrainCtx.moveTo(p[0], p[1]));
        terrainCtx.stroke();
      }
      terrainCtx.restore();
    }

    // Subtle fine watercolor pebble/moss stipple across land
    terrainCtx.fillStyle = 'rgba(20,24,28,0.12)';
    for(let i = 0; i < 900; i++){
      terrainCtx.fillRect(rng() * W, rng() * H, 1 + rng() * 2.2, 1 + rng() * 1.8);
    }
    terrainCtx.restore();

    // Clean light/shade brush layers so city uses crisp native hillshade + shadows
    if(typeof lightCtx !== 'undefined' && lightCtx) lightCtx.clearRect(0, 0, W, H);
    if(typeof shadeCtx !== 'undefined' && shadeCtx) shadeCtx.clearRect(0, 0, W, H);
  }

  /* ---------------- Main Generator ---------------- */
  function generateCity(seed, opts){
    opts = opts || {};
    const useSeed = ((Number(seed) | 0) || 42197) >>> 0;
    const rng = mulberry32(useSeed);
    const era = _ERA_MAP[opts.era] ? opts.era : 'frontier';
    const eraCfg = _ERA_MAP[era];
    const archetype = CITY_ARCHETYPES.some(a => a.id === opts.archetype)
      ? opts.archetype
      : (era === 'frontier' ? 'river_bend' : (era === 'classical' || era === 'contemporary' ? 'flat_plain' : 'river_bend'));
    const densityKey = _DENSITY_CFG[opts.density] ? opts.density : 'medium';
    const dens = _DENSITY_CFG[densityKey];
    const applySubtheme = opts.applySubtheme !== false;
    const useCurrentTerrain = !!opts.useCurrentTerrain;
    const sScale = Math.min(W, H) / 1000;

    const pal = _ERA_META_PAL[era] || _ERA_META_PAL.frontier;
    const pick = arr => arr[Math.floor(rng() * arr.length)];

    // 1. Water & Heightfield
    const water = _buildWaterModel(archetype, era, W, H, rng);
    const hf = _buildHeightField(water, archetype, era, W, H, useSeed, useCurrentTerrain);

    // Clear native scene collections cleanly
    const objects = [];
    const paths = [];
    const lines = [];
    const shapes = [];
    const texts = [];
    const roads = [];      // tracked for clearance & tangent alignment
    const railCorridors = []; // tracked for rail clearance so buildings never cross tracks
    const yardPads = [];   // painted directly onto terrainC
    const farmPolys = [];  // plowed fields & orchards (keep buildings/trees out)
    const parkPolys = [];
    const tracker = new FootprintTracker(W, H, 64);

    let objSeq = 1;
    function mkMeta(type, zone, extra){
      extra = extra || {};
      const fp = _FOOTPRINTS[type] || [0.30, 0.24];
      const baseSz = extra.size || 38;
      let floors = extra.floors;
      let height = extra.height;
      let roof = extra.roof;
      if(!roof){
        if(type === 'td_skyscraper') roof = rng() < 0.55 ? 'setback' : 'flat';
        else if(type === 'td_factory') roof = 'sawtooth';
        else if(type === 'td_villa_atrium') roof = 'atrium';
        else if(type === 'td_temple') roof = (era === 'classical' ? 'gable' : 'dome');
        else if(type === 'td_watchtower' || type === 'td_windmill') roof = 'conical';
        else if(type === 'td_fort_bastion' || type === 'td_warehouse' || type === 'td_station' || type === 'td_cart') roof = 'flat';
        else if(type.startsWith('td_bridge_')) roof = 'arch';
        else if(type === 'td_house_lshape' || type === 'td_suburb_house') roof = 'hip';
        else roof = 'gable';
      }
      if(floors === undefined || floors === null){
        if(type === 'td_skyscraper') floors = 9 + Math.floor(rng() * 20);
        else if(type === 'td_watchtower') floors = 4;
        else if(type === 'td_temple' || type === 'td_factory' || type === 'td_warehouse') floors = 2;
        else if(type === 'td_station') floors = 2;
        else if(type === 'td_cart' || type === 'td_log_pile' || type === 'td_lumber_stack' || type === 'td_log_raft' || type === 'td_boat' || type === 'td_barge' || type === 'td_pier_dock' || type.startsWith('td_bridge_')) floors = 0;
        else if(type === 'td_house_lshape') floors = (era === 'modern' || era === 'medieval') ? 2 : 1 + (rng() < 0.4 ? 1 : 0);
        else floors = 1 + (rng() < (era === 'frontier' ? 0.22 : 0.48) ? 1 : 0);
      }
      if(!height){
        if(type === 'td_skyscraper') height = floors * 3.4 + rng() * 6;
        else if(type === 'td_watchtower') height = 16 + rng() * 6;
        else if(type === 'td_windmill') height = 14;
        else if(type === 'td_temple') height = 12 + rng() * 4;
        else if(type === 'td_fort_bastion') height = 9;
        else if(type === 'td_factory') height = 8.5 + rng() * 2.5;
        else if(type === 'td_sawmill' || type === 'td_barn' || type === 'td_warehouse') height = 6.2 + rng() * 2.2;
        else if(type === 'td_station') height = 7.5;
        else if(type.startsWith('td_bridge_')) height = 2.8;
        else if(type === 'td_pier_dock' || type === 'td_cart') height = 1.4;
        else if(type === 'td_barge' || type === 'td_boat' || type === 'td_log_raft') height = 1.2;
        else if(type === 'td_log_pile' || type === 'td_lumber_stack') height = 1.8;
        else height = 3.2 + floors * 2.6 + rng() * 1.1;
      }
      return {
        era: extra.era || era,
        zone: zone || 'residential',
        height: Math.round(height * 10) / 10,
        floors,
        w: Math.round(fp[0] * 2 * baseSz * 10) / 10,
        d: Math.round(fp[1] * 2 * baseSz * 10) / 10,
        roof,
        wallColor: extra.wallColor || pick(pal.walls),
        roofColor: extra.roofColor || pick(pal.roofs),
        seed: (extra.seed != null ? extra.seed : ((useSeed + Math.imul(objSeq++, 2654435761)) >>> 0))
      };
    }

    function pushObj(type, x, y, size, rotDeg, zone, extra){
      extra = extra || {};
      const band = extra.band || (typeof defaultBandFor === 'function' ? defaultBandFor(type) : 'stampProps');
      const obj = {
        id: objSeq,
        type,
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
        size: Math.round(size * 10) / 10,
        rot: Math.round((rotDeg || 0) * 10) / 10,
        flip: !!extra.flip,
        band,
        locked: false,
        meta: mkMeta(type, zone, Object.assign({ size }, extra))
      };
      objects.push(obj);
      return obj;
    }

    function distToAnyRoad(x, y){
      let best = Infinity, bestObj = null, bestTx = 1, bestTy = 0;
      for(let i = 0; i < roads.length; i++){
        const rd = roads[i];
        const pts = rd.points;
        for(let k = 0; k < pts.length - 1; k++){
          const res = _distPtSeg(x, y, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]);
          const ed = res.dist - rd.width * 0.5;
          if(ed < best){
            best = ed; bestObj = rd;
            const t = _polyTangentAt(pts, k);
            bestTx = t[0]; bestTy = t[1];
          }
        }
      }
      return { edgeDist: best, road: bestObj, tx: bestTx, ty: bestTy };
    }

    function distToAnyRail(x, y){
      let best = Infinity;
      for(let i = 0; i < railCorridors.length; i++){
        const rl = railCorridors[i];
        const pts = rl.points;
        for(let k = 0; k < pts.length - 1; k++){
          const res = _distPtSeg(x, y, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]);
          const ed = res.dist - rl.width * 0.5;
          if(ed < best) best = ed;
        }
      }
      return best;
    }

    function obbClearsRail(x, y, hw, hh, rad, margin){
      if(!railCorridors.length) return true;
      if(distToAnyRail(x, y) < margin) return false;
      const c = Math.cos(rad), s = Math.sin(rad);
      const pts = [
        [x + c * hw - s * hh, y + s * hw + c * hh],
        [x - c * hw - s * hh, y - s * hw + c * hh],
        [x - c * hw + s * hh, y - s * hw - c * hh],
        [x + c * hw + s * hh, y + s * hw - c * hh],
        [x + c * hw, y + s * hw],
        [x - c * hw, y - s * hw],
        [x - s * hh, y + c * hh],
        [x + s * hh, y - c * hh]
      ];
      for(let i = 0; i < pts.length; i++){
        if(distToAnyRail(pts[i][0], pts[i][1]) < margin) return false;
      }
      return true;
    }

    function inAnyFarm(x, y, pad){
      for(let i = 0; i < farmPolys.length; i++){
        const fp = farmPolys[i];
        if(x < fp.minX - (pad||0) || x > fp.maxX + (pad||0) || y < fp.minY - (pad||0) || y > fp.maxY + (pad||0)) continue;
        if(_inPoly(x, y, fp.pts)) return true;
      }
      return false;
    }
    function inAnyPark(x, y){
      for(let i = 0; i < parkPolys.length; i++){
        if(_inPoly(x, y, parkPolys[i])) return true;
      }
      return false;
    }

    function addRoad(points, width, surface, role){
      if(!points || points.length < 2) return null;
      const rd = {
        points,
        width: width * sScale,
        surface: surface || eraCfg.surface,
        role: role || 'local'
      };
      roads.push(rd);
      return rd;
    }

    function tryPlaceBuilding(type, x, y, size, rotDeg, zone, optsP){
      optsP = optsP || {};
      const margin = optsP.margin != null ? optsP.margin : 22 * sScale;
      if(x < margin || x > W - margin || y < margin || y > H - margin) return null;
      const minWater = optsP.minWater != null ? optsP.minWater : 10 * sScale;
      if(water.distToWater(x, y) < minWater) return null;
      const minRoad = optsP.minRoad != null ? optsP.minRoad : 4 * sScale;
      if(!optsP.ignoreRoad && distToAnyRoad(x, y).edgeDist < minRoad) return null;
      if(!optsP.ignoreFarm && inAnyFarm(x, y, 6)) return null;
      const maxSlope = optsP.maxSlope != null ? optsP.maxSlope : 0.28;
      if(!optsP.ignoreSlope && hf.sampleSlope(x, y) > maxSlope) return null;

      const fp = _FOOTPRINTS[type] || [0.30, 0.24];
      const hw = fp[0] * size, hh = fp[1] * size;
      const rad = rotDeg * Math.PI / 180;
      const minRail = optsP.minRail != null ? optsP.minRail : 6 * sScale;
      if(!optsP.ignoreRail && !obbClearsRail(x, y, hw, hh, rad, minRail)) return null;
      const pad = optsP.pad != null ? optsP.pad : 3.5 * sScale;
      if(tracker.collides(x, y, hw, hh, rad, pad, cat => cat === 'bldg' || cat === 'prop')) return null;
      tracker.add(x, y, hw, hh, rad, optsP.cat || 'bldg');
      return pushObj(type, x, y, size, rotDeg, zone, optsP);
    }

    function placeAlongRoad(rd, side, types, optsA){
      optsA = optsA || {};
      const pts = rd.points;
      const minSz = (optsA.minSize || 30) * sScale;
      const maxSz = (optsA.maxSize || 42) * sScale;
      const stepBase = (optsA.step || 40) * sScale * dens.lotMult;
      const setback = (optsA.setback || 18) * sScale;
      const tStart = optsA.tStart != null ? optsA.tStart : 0.04;
      const tEnd = optsA.tEnd != null ? optsA.tEnd : 0.96;
      const prob = optsA.prob != null ? optsA.prob : 0.85;
      const zone = optsA.zone || 'residential';

      let acc = 0;
      let totalLen = 0;
      for(let i = 0; i < pts.length - 1; i++) totalLen += Math.hypot(pts[i+1][0] - pts[i][0], pts[i+1][1] - pts[i][1]);
      let walked = 0;
      let placed = 0;

      for(let i = 0; i < pts.length - 1; i++){
        const ax = pts[i][0], ay = pts[i][1], bx = pts[i+1][0], by = pts[i+1][1];
        const seg = Math.hypot(bx - ax, by - ay);
        if(seg < 1) continue;
        const tx = (bx - ax) / seg, ty = (by - ay) / seg;
        const nx = -ty * side, ny = tx * side;
        let pos = 0;
        while(pos < seg){
          const frac = (walked + pos) / Math.max(1, totalLen);
          if(frac >= tStart && frac <= tEnd && acc <= 0){
            if(rng() < prob){
              const sz = _lerp(minSz, maxSz, rng());
              const type = pick(types);
              const px = ax + tx * pos + nx * (rd.width * 0.5 + setback + (rng() - 0.5) * 4 * sScale);
              const py = ay + ty * pos + ny * (rd.width * 0.5 + setback + (rng() - 0.5) * 4 * sScale);
              const angDeg = _deg(Math.atan2(ty, tx)) + (rng() - 0.5) * (optsA.jitterDeg || 4);
              const res = tryPlaceBuilding(type, px, py, sz, angDeg, zone, {
                minWater: optsA.minWater != null ? optsA.minWater : 8 * sScale,
                minRoad: optsA.minRoad != null ? optsA.minRoad : 2.5 * sScale,
                maxSlope: optsA.maxSlope != null ? optsA.maxSlope : 0.27,
                pad: optsA.pad != null ? optsA.pad : 2.6 * sScale,
                ignoreFarm: optsA.ignoreFarm
              });
              if(res){
                placed++;
                if(optsA.onPlace) optsA.onPlace(res);
              }
            }
            acc = stepBase * (0.82 + rng() * 0.36);
          }
          const adv = Math.min(seg - pos, Math.max(4, acc || 10));
          pos += adv;
          acc -= adv;
        }
        walked += seg;
      }
      return placed;
    }

    function addFarm(pts, kind, angle, optsF){
      optsF = optsF || {};
      if(!pts || pts.length < 3) return;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      pts.forEach(p => {
        if(p[0] < minX) minX = p[0]; if(p[0] > maxX) maxX = p[0];
        if(p[1] < minY) minY = p[1]; if(p[1] > maxY) maxY = p[1];
      });
      farmPolys.push({ pts, minX, minY, maxX, maxY, kind });
      if(kind === 'orchard'){
        shapes.push({
          points: pts, cityKind: 'orchard',
          spacing: (optsF.spacing || 18) * sScale,
          treeRadius: (optsF.treeRadius || 6.4) * sScale,
          angle: angle || 0,
          seed: (useSeed + Math.floor(rng() * 90000)) >>> 0,
          fence: optsF.fence !== false
        });
      } else {
        shapes.push({
          points: pts, cityKind: 'field',
          spacing: (optsF.spacing || 5.2) * sScale,
          angle: angle != null ? angle : 0.3,
          seed: (useSeed + Math.floor(rng() * 90000)) >>> 0,
          fence: optsF.fence !== false
        });
      }
    }

    function placeBridge(crossing, roadWidth){
      if(!crossing) return null;
      const bridgeType = eraCfg.bridge || 'td_bridge_wood';
      const brSize = Math.max(44 * sScale, crossing.w * 1.48);
      const rotDeg = _deg(Math.atan2(crossing.ny, crossing.nx));
      const br = pushObj(bridgeType, crossing.x, crossing.y, brSize, rotDeg, 'infrastructure', {
        band: 'stampProps',
        height: 3.0
      });
      // Register deck footprint so buildings never encroach bridgehead
      const fp = _FOOTPRINTS[bridgeType] || [0.46, 0.22];
      tracker.add(crossing.x, crossing.y, fp[0] * brSize + 10, fp[1] * brSize + 8, rotDeg * Math.PI / 180, 'bldg');
      return br;
    }

    function placeWatercraftAndPiers(tStart, tEnd, side, pierCount, bargeCount, raftCount, curveIdx){
      const cv = water.curves[curveIdx || 0];
      if(!cv) return;
      const pts = cv.pts;
      // Piers jutting perpendicularly from shore into calm water
      for(let i = 0; i < pierCount; i++){
        const frac = pierCount === 1 ? (tStart + tEnd) * 0.5 : _lerp(tStart, tEnd, i / (pierCount - 1));
        const idx = Math.max(1, Math.min(pts.length - 2, Math.floor(frac * (pts.length - 1))));
        const [tx, ty] = _polyTangentAt(pts, idx);
        const nx = -ty * side, ny = tx * side;
        const hw = cv.wAt(frac) * 0.5;
        const px = pts[idx][0] + nx * (hw - 4 * sScale);
        const py = pts[idx][1] + ny * (hw - 4 * sScale);
        const pierSz = (46 + rng() * 14) * sScale;
        const rotDeg = _deg(Math.atan2(-ny, -nx)); // local +X points out into river
        const fp = _FOOTPRINTS.td_pier_dock;
        if(!tracker.collides(px, py, fp[0] * pierSz, fp[1] * pierSz, rotDeg * Math.PI / 180, 8, c => c === 'water')){
          tracker.add(px, py, fp[0] * pierSz, fp[1] * pierSz, rotDeg * Math.PI / 180, 'water');
          pushObj('td_pier_dock', px, py, pierSz, rotDeg, 'port', { band: 'stampGround' });
          // Moored boat or barge tucked beside some piers
          if(i < bargeCount){
            const bx = px - nx * pierSz * 0.22 + tx * 22 * sScale;
            const by = py - ny * pierSz * 0.22 + ty * 22 * sScale;
            if(water.distToWater(bx, by) < -2){
              const bType = (i % 2 === 0 && era !== 'contemporary') ? 'td_barge' : 'td_boat';
              const bSz = (bType === 'td_barge' ? 42 : 34) * sScale;
              pushObj(bType, bx, by, bSz, _deg(Math.atan2(ty, tx)) + (rng() - 0.5) * 14, 'port', { band: 'stampProps' });
            }
          }
        }
      }
      // Mid-stream drifting barges / boats
      const extraBoats = Math.max(1, bargeCount - Math.min(pierCount, bargeCount) + 1);
      for(let i = 0; i < extraBoats; i++){
        const frac = _lerp(0.08, 0.58, (i + 0.35 + rng() * 0.3) / extraBoats);
        const idx = Math.max(1, Math.min(pts.length - 2, Math.floor(frac * (pts.length - 1))));
        const [tx, ty] = _polyTangentAt(pts, idx);
        const nx = -ty, ny = tx;
        const hw = cv.wAt(frac) * 0.35;
        const off = (rng() - 0.5) * hw;
        const bx = pts[idx][0] + nx * off;
        const by = pts[idx][1] + ny * off;
        if(water.distToWater(bx, by) < -6){
          const bType = rng() < 0.55 ? 'td_barge' : 'td_boat';
          const bSz = (bType === 'td_barge' ? 44 : 35) * sScale;
          if(!tracker.collides(bx, by, bSz * 0.35, bSz * 0.14, Math.atan2(ty, tx), 6, c => c === 'water')){
            tracker.add(bx, by, bSz * 0.35, bSz * 0.14, Math.atan2(ty, tx), 'water');
            pushObj(bType, bx, by, bSz, _deg(Math.atan2(ty, tx)), 'port', { band: 'stampProps' });
          }
        }
      }
      // Floating chained log rafts (frontier / lumber)
      for(let i = 0; i < raftCount; i++){
        const frac = _lerp(0.50, 0.65, i / Math.max(1, raftCount));
        const idx = Math.max(1, Math.min(pts.length - 2, Math.floor(frac * (pts.length - 1))));
        const [tx, ty] = _polyTangentAt(pts, idx);
        const nx = -ty * side, ny = tx * side;
        const hw = cv.wAt(frac) * 0.30;
        const rx = pts[idx][0] + nx * hw;
        const ry = pts[idx][1] + ny * hw;
        const rSz = (46 + rng() * 14) * sScale;
        if(water.distToWater(rx, ry) < -4){
          pushObj('td_log_raft', rx, ry, rSz, _deg(Math.atan2(ty, tx)) + (rng() - 0.5) * 8, 'industrial', { band: 'stampGround' });
        }
      }
    }

    function addCliffRing(cx, cy, rx, ry, width, tiers, seedOff){
      const pts = [];
      const n = 22;
      for(let i = 0; i < n; i++){
        const a = (i / n) * Math.PI * 2;
        const wobble = 0.86 + 0.16 * Math.sin(a * 3 + seedOff) + 0.10 * Math.cos(a * 5 - seedOff * 0.7);
        pts.push([cx + Math.cos(a) * rx * wobble, cy + Math.sin(a) * ry * wobble]);
      }
      pts.push(pts[0].slice());
      paths.push({ kind: 'cliff', points: pts, width: width * sScale, tiers: tiers || 3, side: 1, seed: (useSeed + Math.round(seedOff * 1000)) >>> 0 });
    }

    function addCliffArc(ctrlPts, width, tiers, side, seedOff){
      const pts = _samplePolyline(ctrlPts, 36);
      paths.push({ kind: 'cliff', points: pts, width: width * sScale, tiers: tiers || 3, side: side || 1, seed: (useSeed + Math.round(seedOff * 1000)) >>> 0 });
    }

    function addSmoke(x, y, sz){
      pushObj('td_smoke_wisp', x + sz * 0.32, y + sz * 0.28, sz, 0, 'atmosphere', { band: 'stampOverlay' });
    }

    function scatterForests(densityMult, excludeFn){
      // Steep slopes & high ground get lush overlapping cold pine forests (image.png style!)
      const cell = Math.max(16, 22 / Math.sqrt(Math.max(0.5, densityMult))) * sScale;
      const cols = Math.ceil(W / cell), rows = Math.ceil(H / cell);
      for(let gy = 0; gy < rows; gy++){
        for(let gx = 0; gx < cols; gx++){
          const x = (gx + 0.12 + rng() * 0.76) * cell;
          const y = (gy + 0.12 + rng() * 0.76) * cell;
          if(x < -12 || x > W + 12 || y < -12 || y > H + 12) continue;
          if(water.distToWater(x, y) < 8 * sScale) continue;
          if(distToAnyRoad(x, y).edgeDist < 12 * sScale) continue;
          if(inAnyFarm(x, y, 6 * sScale)) continue;
          if(excludeFn && excludeFn(x, y)) continue;

          const h = hf.sampleH(x, y);
          const sl = hf.sampleSlope(x, y);
          const n = _fbm2(x / 145, y / 145, 3, useSeed + 503);
          const edgeBoost = (x < W * 0.12 || x > W * 0.88 || y < H * 0.12 || y > H * 0.88) ? 0.34 : 0;
          const parkBoost = inAnyPark(x, y) ? 0.62 : 0;
          const score = _smoothstep(0.28, 0.52, h) * 0.72 + _smoothstep(0.12, 0.36, sl) * 0.60 + (n - 0.44) * 0.55 + edgeBoost + parkBoost;
          if(score < 0.28) continue;
          if(rng() > _clamp(score * 0.96 * densityMult, 0, 0.95)) continue;

          const isPark = inAnyPark(x, y);
          const type = (isPark || (era === 'contemporary' && rng() < 0.65) || (sl < 0.12 && rng() < 0.25)) ? 'td_tree_cluster' : 'td_pine_cluster';
          const sz = (isPark ? 30 + rng() * 14 : 36 + rng() * 20) * sScale;
          if(tracker.collides(x, y, sz * 0.20, sz * 0.20, 0, 2 * sScale, c => c === 'bldg')) continue;
          if(tracker.collides(x, y, sz * 0.11, sz * 0.11, 0, 0, c => c === 'tree')) continue;
          tracker.add(x, y, sz * 0.12, sz * 0.12, 0, 'tree');
          pushObj(type, x, y, sz, rng() * 360, isPark ? 'park' : 'forest', { band: 'stampProps' });
        }
      }
      // Subtle rocky cliff outcrops / boulders along steep ridge edges
      const rockCount = (era === 'frontier' || archetype === 'gorge_crossing') ? 18 : 7;
      for(let i = 0; i < rockCount; i++){
        const x = (0.04 + rng() * 0.92) * W;
        const y = (0.04 + rng() * 0.92) * H;
        if(water.distToWater(x, y) < 12 * sScale) continue;
        if(distToAnyRoad(x, y).edgeDist < 16 * sScale) continue;
        if(inAnyFarm(x, y, 8)) continue;
        if(hf.sampleSlope(x, y) < 0.20) continue;
        const rType = rng() < 0.55 ? 'td_cliff_outcrop' : 'td_boulder';
        const rSz = (rType === 'td_cliff_outcrop' ? 40 + rng() * 22 : 24 + rng() * 12) * sScale;
        if(tracker.collides(x, y, rSz * 0.3, rSz * 0.3, 0, 4, c => c === 'bldg')) continue;
        tracker.add(x, y, rSz * 0.25, rSz * 0.25, 0, 'prop');
        pushObj(rType, x, y, rSz, rng() * 360, 'cliff_wild', { band: 'stampGround' });
      }
    }

    // Exact segment intersection bridge placer: guarantees EVERY bridge sits dead-on its road!
    function placeBridgesForRoads(targetRoads, bridgeTypeOverride){
      const placed = [];
      const bType = bridgeTypeOverride || eraCfg.bridge || 'td_bridge_wood';
      for(let r = 0; r < targetRoads.length; r++){
        const rd = targetRoads[r];
        const pts = rd.points;
        for(let i = 0; i < pts.length - 1; i++){
          const ax = pts[i][0], ay = pts[i][1], bx = pts[i+1][0], by = pts[i+1][1];
          for(let c = 0; c < water.curves.length; c++){
            const cv = water.curves[c];
            const wpts = cv.pts;
            for(let j = 0; j < wpts.length - 1; j++){
              const cx = wpts[j][0], cy = wpts[j][1], dx = wpts[j+1][0], dy = wpts[j+1][1];
              const denom = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
              if(Math.abs(denom) < 1e-6) continue;
              const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / denom;
              const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / denom;
              if(t >= 0 && t <= 1 && u >= 0 && u <= 1){
                const ix = ax + (bx - ax) * t, iy = ay + (by - ay) * t;
                // Avoid duplicate bridges on same crossing
                if(placed.some(p => Math.hypot(p.x - ix, p.y - iy) < 42 * sScale)) continue;
                const wFrac = (j + u) / (wpts.length - 1);
                const rW = cv.wAt(wFrac);
                const rdx = bx - ax, rdy = by - ay;
                const rotDeg = _deg(Math.atan2(rdy, rdx));
                const brSize = Math.max(48 * sScale, rW * 1.62);
                const br = pushObj(bType, ix, iy, brSize, rotDeg, 'infrastructure', { band: 'stampProps', height: 3.0 });
                const fp = _FOOTPRINTS[bType] || [0.46, 0.22];
                tracker.add(ix, iy, fp[0] * brSize + 10, fp[1] * brSize + 8, rotDeg * Math.PI / 180, 'bldg');
                placed.push(br);
              }
            }
          }
        }
      }
      return placed;
    }

    // Trim road points cleanly out of coastal open sea (keeps quayside dry!)
    function trimRoadToLand(pts){
      if(!water.bayPoly) return pts;
      const out = [];
      for(let i = 0; i < pts.length; i++){
        const p = pts[i];
        if(!_inPoly(p[0], p[1], water.bayPoly)) out.push(p);
        else if(out.length) break;
      }
      return out.length >= 2 ? out : pts;
    }

    function addWallRing(polyPts, gateIndices, towerType, wallColor, wallW){
      if(!polyPts || polyPts.length < 4) return;
      const gSet = new Set(gateIndices || []);
      const pc = _polyCentroid(polyPts);
      for(let i = 0; i < polyPts.length; i++){
        const a = polyPts[i], b = polyPts[(i + 1) % polyPts.length];
        if(gSet.has(i)){
          const mx = (a[0] + b[0]) * 0.5, my = (a[1] + b[1]) * 0.5;
          const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
          const gap = Math.min(d * 0.30, 22 * sScale);
          lines.push({ cityKind:'wall', color:wallColor||'#6a6258', width:wallW*sScale, points:[a, [mx - dx/d*gap, my - dy/d*gap]] });
          lines.push({ cityKind:'wall', color:wallColor||'#6a6258', width:wallW*sScale, points:[[mx + dx/d*gap, my + dy/d*gap], b] });
        } else {
          lines.push({ cityKind:'wall', color:wallColor||'#6a6258', width:wallW*sScale, points:[a, b] });
        }
        const outAng = _deg(Math.atan2(a[1] - pc[1], a[0] - pc[0]));
        const tSz = (towerType === 'td_fort_bastion' ? 56 : 36) * sScale;
        const fp = _FOOTPRINTS[towerType] || [0.32, 0.32];
        tracker.add(a[0], a[1], fp[0] * tSz, fp[1] * tSz, outAng * Math.PI / 180, 'bldg');
        pushObj(towerType, a[0], a[1], tSz, outAng, 'defense', { band: 'stampProps', height: towerType === 'td_fort_bastion' ? 9.5 : 15 });
      }
    }

    /* ---------------- 6 ERA LAYOUT GENERATORS ---------------- */
    const labelsQueue = [];
    const lang = (typeof getLang === 'function' && getLang() === 'pt') ? 'pt' : 'en';
    const N = _NAMES[lang];
    const cityName = pick(N[era]);
    const riverName = pick(N.rivers);
    let wallCenter = [W * 0.50, H * 0.52];

    if(era === 'frontier'){
      // === FRONTIER LUMBER TOWN (echoes reference image.png composition & richness!) ===
      const bridgeCross = _findBridgeCrossing(water, 0.64, 0.78, 0) || _findBridgeCrossing(water, 0.35, 0.65, 0);
      if(archetype === 'river_bend'){
        addCliffArc([[W*0.36,-H*0.02],[W*0.40,H*0.21],[W*0.51,H*0.29],[W*0.64,H*0.21],[W*0.75,H*0.09],[W*0.79,-H*0.02]], 36, 3, -1, 1.1);
        addCliffArc([[W*0.84,H*0.06],[W*0.88,H*0.20],[W*0.97,H*0.26],[W*1.04,H*0.32]], 30, 3, 1, 2.3);
        addCliffArc([[W*0.78,H*0.27],[W*0.84,H*0.40],[W*0.96,H*0.44]], 26, 3, -1, 3.1);
        addCliffRing(W*0.21, H*0.62, W*0.105, H*0.155, 32, 3, 0.7);
        addCliffArc([[W*0.32,H*1.03],[W*0.40,H*0.90],[W*0.52,H*0.92],[W*0.60,H*1.04]], 26, 3, -1, 4.2);
        addCliffArc([[W*0.00,H*0.16],[W*0.14,H*0.18],[W*0.22,H*0.08],[W*0.24,-H*0.02]], 22, 2, 1, 5.1);
      } else {
        hf.hills.slice(0, 3).forEach((hl, idx) => {
          if(hl.amp >= 0.48) addCliffRing(hl.x, hl.y, hl.rx * 0.56, hl.ry * 0.52, 24, 3, idx * 1.7 + 0.5);
        });
      }

      // Warm beaten-earth lumber yard & town clearing
      const yardCx = archetype === 'river_bend' ? W * 0.61 : W * 0.56;
      const yardCy = archetype === 'river_bend' ? H * 0.49 : (archetype === 'coastal_bay' ? H * 0.50 : H * 0.48);
      yardPads.push({
        x: yardCx, y: yardCy, rx: W * 0.145, ry: H * 0.155, rot: -0.35, soft: true,
        color: 'rgba(134,123,98,0.78)', colorMid: 'rgba(116,108,85,0.36)'
      });
      yardPads.push({
        x: W * 0.47, y: H * 0.63, rx: W * 0.13, ry: H * 0.12, rot: 0.22, soft: true,
        color: 'rgba(124,114,92,0.62)', colorMid: 'rgba(110,102,84,0.24)'
      });

      // Organic main dirt road curving along valley & crossing gorge perpendicularly!
      let mainSpineCtrl;
      if(archetype === 'river_bend' && bridgeCross){
        const bx = bridgeCross.x, by = bridgeCross.y;
        mainSpineCtrl = [
          [-W*0.03, H*0.16], [W*0.13, H*0.30], [W*0.26, H*0.41], [W*0.39, H*0.54],
          [W*0.48, H*0.64], [W*0.59, H*0.72], [W*0.71, H*0.63],
          [W*0.76, H*0.43], [bx - bridgeCross.nx * 26 * sScale, by - bridgeCross.ny * 26 * sScale],
          [bx + bridgeCross.nx * 26 * sScale, by + bridgeCross.ny * 26 * sScale],
          [W*0.76, H*0.09], [W*0.69, -H*0.04]
        ];
      } else if(bridgeCross){
        const bx = bridgeCross.x, by = bridgeCross.y;
        mainSpineCtrl = [
          [-W*0.03, H*0.24], [W*0.24, H*0.42], [W*0.42, H*0.54],
          [bx - bridgeCross.nx * 28 * sScale, by - bridgeCross.ny * 28 * sScale],
          [bx + bridgeCross.nx * 28 * sScale, by + bridgeCross.ny * 28 * sScale],
          [W*0.78, H*0.32], [W*1.03, H*0.18]
        ];
      } else {
        mainSpineCtrl = [[-W*0.03, H*0.34],[W*0.28,H*0.46],[W*0.54,H*0.52],[W*0.80,H*0.48],[W*1.03,H*0.38]];
      }
      const mainRoad = addRoad(_samplePolyline(mainSpineCtrl, 76), 14, 'dirt', 'primary');
      const wharfLane = addRoad(_samplePolyline([
        [W*0.40, H*0.54], [W*0.48, H*0.46], [W*0.54, H*0.55], [W*0.64, H*0.57], [W*0.73, H*0.46]
      ], 34), 10, 'dirt', 'local');
      const southLane = addRoad(_samplePolyline([
        [W*0.57, H*0.70], [W*0.53, H*0.82], [W*0.67, H*0.91], [W*0.78, H*1.03]
      ], 30), 8.5, 'dirt', 'local');
      const westLane = addRoad(_samplePolyline([
        [W*0.39, H*0.55], [W*0.34, H*0.69], [W*0.42, H*0.82]
      ], 26), 8.0, 'dirt', 'local');
      if(archetype === 'river_bend'){
        addRoad(_samplePolyline([[W*0.31, H*0.47], [W*0.26, H*0.54], [W*0.22, H*0.61]], 18), 5.5, 'dirt', 'track');
      }

      // Bridge perpendicular over narrowest gorge!
      if(bridgeCross) placeBridge(bridgeCross, mainRoad.width);

      // Watchtower on SW elevated mesa with commanding SE shadow
      const wtX = archetype === 'river_bend' ? W * 0.21 : hf.hills[0].x;
      const wtY = archetype === 'river_bend' ? H * 0.61 : hf.hills[0].y;
      tryPlaceBuilding('td_watchtower', wtX, wtY, 54 * sScale, 15, 'defense', { ignoreSlope: true, ignoreRoad: true, maxSlope: 9, pad: 4 });
      labelsQueue.push([N.dist.tower, wtX, wtY + 40 * sScale, 11]);

      // Village well, market stalls & cart (scaled proportionally smaller than houses)
      const sqX = W * 0.51, sqY = H * 0.60;
      tryPlaceBuilding('td_well', sqX, sqY, 18 * sScale, 0, 'civic', { pad: 2 });
      tryPlaceBuilding('td_market_stall', sqX + 26 * sScale, sqY - 10 * sScale, 22 * sScale, 26, 'commercial', { pad: 2 });
      tryPlaceBuilding('td_cart', sqX - 22 * sScale, sqY + 12 * sScale, 20 * sScale, -22, 'commercial', { band: 'stampDetail', pad: 1 });

      // Piers, barges, boats, chained log rafts
      placeWatercraftAndPiers(0.28, 0.53, 1, densityKey === 'compact' ? 2 : 3, 5, 2, 0);

      // Sawmills + wharf crane + billowing smoke NW->SE
      const smSpots = archetype === 'river_bend'
        ? [[W*0.52, H*0.44, -22], [W*0.64, H*0.36, -34]]
        : [[W*0.52, H*0.48, -14], [W*0.62, H*0.44, 10]];
      const smPlaced = [];
      smSpots.forEach(([sx, sy, sa], idx) => {
        if(idx === 1 && densityKey === 'compact') return;
        const sm = tryPlaceBuilding('td_sawmill', sx, sy, 74 * sScale, sa, 'industrial', { minWater: 6 * sScale, maxSlope: 0.45, pad: 3 });
        if(sm){
          smPlaced.push(sm);
          addSmoke(sm.x - 10 * sScale, sm.y - 10 * sScale, 60 * sScale);
        }
      });
      if(smPlaced.length) labelsQueue.push([N.dist.sawmill, smPlaced[0].x, smPlaced[0].y + 42 * sScale, 11]);
      tryPlaceBuilding('td_crane', yardCx - 48 * sScale, yardCy - 68 * sScale, 36 * sScale, -25, 'port', { minWater: 4 * sScale, maxSlope: 0.45, ignoreRoad: true });

      // Rich diagonal lumber stacks & raw log heaps (iconic image.png yard!)
      const yAng = -38;
      const yRad = yAng * Math.PI / 180;
      const ux = Math.cos(yRad), uy = Math.sin(yRad);
      const vx = -uy, vy = ux;
      const stackRows = densityKey === 'large' ? 5 : (densityKey === 'compact' ? 3 : 4);
      for(let r = -1; r < stackRows; r++){
        for(let c = -2; c <= 2; c++){
          const px = yardCx + ux * c * 36 * sScale + vx * r * 26 * sScale + (rng() - 0.5) * 4 * sScale;
          const py = yardCy + uy * c * 36 * sScale + vy * r * 26 * sScale + (rng() - 0.5) * 4 * sScale;
          if(water.distToWater(px, py) < 12 * sScale) continue;
          const type = (r + c) % 2 === 0 ? 'td_lumber_stack' : 'td_log_pile';
          tryPlaceBuilding(type, px, py, (type === 'td_log_pile' ? 36 : 34) * sScale, yAng + (rng() - 0.5) * 12, 'industrial', {
            minWater: 10 * sScale, minRoad: 4 * sScale, maxSlope: 0.45, pad: 2, band: type === 'td_lumber_stack' ? 'stampDetail' : 'stampProps'
          });
        }
      }
      labelsQueue.push([N.dist.yard, yardCx + 32 * sScale, yardCy + 22 * sScale, 11]);

      // Cozy dense tangent-aligned frontier town ribbons + smoke
      let smokeCount = 0;
      const onHouse = (h) => {
        if(smokeCount < 6 && rng() < 0.16){
          addSmoke(h.x, h.y, (40 + rng() * 14) * sScale);
          smokeCount++;
        }
      };
      const frontierHouses = ['td_house_gable','td_house_gable','td_house_thatch','td_house_lshape'];
      placeAlongRoad(mainRoad, -1, frontierHouses, { tStart:0.05, tEnd:0.48, step:46, setback:20, minSize:44, maxSize:56, prob:0.93, onPlace:onHouse });
      placeAlongRoad(mainRoad,  1, frontierHouses, { tStart:0.07, tEnd:0.50, step:48, setback:21, minSize:44, maxSize:56, prob:0.90, onPlace:onHouse });
      placeAlongRoad(wharfLane, 1, ['td_house_gable','td_house_lshape','td_warehouse'], { tStart:0.04, tEnd:0.90, step:48, setback:19, minSize:44, maxSize:58, prob:0.90, onPlace:onHouse });
      placeAlongRoad(wharfLane,-1, ['td_warehouse','td_house_gable','td_house_thatch'], { tStart:0.04, tEnd:0.48, step:48, setback:19, minSize:46, maxSize:58, prob:0.86 });
      placeAlongRoad(southLane,-1, ['td_house_gable','td_house_thatch','td_house_lshape'], { tStart:0.06, tEnd:0.82, step:48, setback:20, minSize:40, maxSize:52, prob:0.80 });
      placeAlongRoad(southLane, 1, ['td_house_gable','td_house_thatch'], { tStart:0.08, tEnd:0.74, step:52, setback:20, minSize:40, maxSize:50, prob:0.72 });
      placeAlongRoad(westLane,  1, ['td_house_gable','td_house_thatch'], { tStart:0.08, tEnd:0.84, step:48, setback:19, minSize:38, maxSize:50, prob:0.80 });
      placeAlongRoad(westLane, -1, ['td_house_gable','td_house_thatch'], { tStart:0.12, tEnd:0.74, step:52, setback:19, minSize:38, maxSize:48, prob:0.72 });

      // Fenced plowed fields & orchards in flat outer terraces
      const fieldsList = [
        [[[W*0.02,H*0.24],[W*0.18,H*0.36],[W*0.12,H*0.44],[W*0.01,H*0.36]], 'field', 0.42],
        [[[W*0.76,H*0.72],[W*0.91,H*0.82],[W*0.84,H*0.96],[W*0.69,H*0.88]], 'field', 0.30],
        [[[W*0.44,H*0.76],[W*0.51,H*0.82],[W*0.49,H*0.95],[W*0.41,H*0.92]], 'field', 0.48],
        [[[W*0.32,H*0.86],[W*0.40,H*0.82],[W*0.41,H*0.94],[W*0.31,H*0.97]], 'field', -0.25],
        [[[W*0.86,H*0.86],[W*0.99,H*0.78],[W*0.99,H*0.98],[W*0.84,H*0.98]], 'field', -0.18]
      ];
      const orchardList = [
        [[[W*0.82,H*0.50],[W*0.99,H*0.52],[W*0.99,H*0.80],[W*0.79,H*0.70]], 'orchard', 0.20],
        [[[W*0.02,H*0.02],[W*0.22,H*0.02],[W*0.18,H*0.14],[W*0.02,H*0.14]], 'orchard', 0.08],
        [[[W*0.14,H*0.82],[W*0.29,H*0.78],[W*0.29,H*0.96],[W*0.12,H*0.97]], 'orchard', -0.14]
      ];
      fieldsList.slice(0, dens.fieldCount).forEach(([pts, kind, ang]) => {
        const c = _polyCentroid(pts);
        if(water.distToWater(c[0], c[1]) > 30 * sScale){
          addFarm(pts, kind, ang);
          tryPlaceBuilding('td_barn', c[0] - 32 * sScale, c[1] - 28 * sScale, 50 * sScale, _deg(ang), 'agricultural', { ignoreFarm: true, pad: 4 });
        }
      });
      orchardList.slice(0, dens.orchardCount).forEach(([pts, kind, ang]) => {
        const c = _polyCentroid(pts);
        if(water.distToWater(c[0], c[1]) > 24 * sScale){
          addFarm(pts, kind, ang, { spacing: 17, treeRadius: 5.8 });
        }
      });

      scatterForests(dens.treeScale * 1.28, (x, y) => Math.hypot(x - yardCx, y - yardCy) < 84 * sScale);

    } else if(era === 'medieval'){
      // === MEDIEVAL WALLED MARKET TOWN ===
      const cx = W * 0.50;
      const cy = archetype === 'coastal_bay' ? H * 0.36 : (archetype === 'river_bend' ? H * 0.64 : H * 0.50);
      wallCenter = [cx, cy];
      const rx = W * (0.19 + (dens.houseScale - 0.72) * 0.045);
      const ry = H * (0.20 + (dens.houseScale - 0.72) * 0.045);

      const wallPts = [];
      const nW = 10;
      for(let i = 0; i < nW; i++){
        const a = (i / nW) * Math.PI * 2;
        const wob = 0.90 + 0.12 * Math.sin(a * 3 + useSeed * 0.01);
        wallPts.push([cx + Math.cos(a) * rx * wob, cy + Math.sin(a) * ry * wob]);
      }

      const rNS = addRoad(trimRoadToLand(_samplePolyline([[cx, -H*0.04], [cx, cy - ry*0.95], [cx, cy], [cx, cy + ry*0.95], [cx + W*0.02, H*1.04]], 40)), 11.5, 'cobble', 'primary');
      const rEW = addRoad(_samplePolyline([[-W*0.04, cy], [cx - rx*0.95, cy], [cx, cy], [cx + rx*0.95, cy], [W*1.04, cy]], 40), 11.5, 'cobble', 'primary');
      const ringRdPts = wallPts.map(p => [cx + (p[0] - cx) * 0.58, cy + (p[1] - cy) * 0.58]);
      ringRdPts.push(ringRdPts[0].slice());
      const ringRd = addRoad(_samplePolyline(ringRdPts, 48), 8, 'cobble', 'local');

      placeBridgesForRoads([rNS, rEW], 'td_bridge_stone');
      addWallRing(wallPts, [2, 7], 'td_watchtower', '#6c655c', 9.5);

      // Soft cobble town ground + central market square
      yardPads.push({ x: cx, y: cy, rx: rx * 0.92, ry: ry * 0.90, soft: false, color: 'rgba(104,98,86,0.52)' });
      yardPads.push({ x: cx, y: cy, rx: 68 * sScale, ry: 52 * sScale, soft: false, color: 'rgba(136,128,112,0.78)', stroke: 'rgba(42,36,30,0.45)', lineWidth: 1.5 });
      tryPlaceBuilding('td_temple', cx, cy - 42 * sScale, 76 * sScale, 0, 'civic', { ignoreRoad: true, maxSlope: 9, height: 15, roof: 'dome' });
      tryPlaceBuilding('td_well', cx, cy + 8 * sScale, 18 * sScale, 0, 'civic', { ignoreRoad: true });
      tryPlaceBuilding('td_market_stall', cx - 28 * sScale, cy + 16 * sScale, 22 * sScale, -18, 'commercial', { ignoreRoad: true });
      tryPlaceBuilding('td_market_stall', cx + 28 * sScale, cy + 16 * sScale, 22 * sScale, 22, 'commercial', { ignoreRoad: true });
      tryPlaceBuilding('td_fort_bastion', cx - rx * 0.50, cy - ry * 0.36, 96 * sScale, -125, 'defense', { ignoreRoad: true, maxSlope: 9, height: 13 });
      labelsQueue.push([N.dist.market, cx, cy + 42 * sScale, 11]);
      labelsQueue.push([N.dist.keep, cx - rx * 0.50, cy - ry * 0.36 + 52 * sScale, 11]);

      // Dense medieval street fabric
      let mSmoke = 0;
      const mOn = h => { if(mSmoke < 4 && rng() < 0.14){ addSmoke(h.x, h.y, 40 * sScale); mSmoke++; } };
      const mTypes = ['td_house_gable','td_house_gable','td_house_thatch','td_house_lshape'];
      placeAlongRoad(ringRd, -1, mTypes, { step:38, setback:15, minSize:40, maxSize:50, prob:0.95, maxSlope:9, onPlace:mOn });
      placeAlongRoad(ringRd,  1, mTypes, { step:40, setback:15, minSize:40, maxSize:50, prob:0.93, maxSlope:9, onPlace:mOn });
      placeAlongRoad(rNS, -1, mTypes, { tStart:0.08, tEnd:0.92, step:44, setback:19, minSize:40, maxSize:50, prob:0.84 });
      placeAlongRoad(rNS,  1, mTypes, { tStart:0.08, tEnd:0.92, step:44, setback:19, minSize:40, maxSize:50, prob:0.84 });
      placeAlongRoad(rEW, -1, mTypes, { tStart:0.08, tEnd:0.92, step:44, setback:19, minSize:40, maxSize:50, prob:0.84 });
      placeAlongRoad(rEW,  1, mTypes, { tStart:0.08, tEnd:0.92, step:44, setback:19, minSize:40, maxSize:50, prob:0.84 });

      placeWatercraftAndPiers(0.28, 0.56, 1, 2, 3, 0, 0);

      // Outer windmills placed clearly OUTSIDE orchards & fields!
      const wmSpots = [[W*0.18, H*0.36], [W*0.84, H*0.44]];
      wmSpots.slice(0, densityKey === 'compact' ? 1 : 2).forEach(([wx, wy], i) => {
        const wm = tryPlaceBuilding('td_windmill', wx, wy, 62 * sScale, rng() * 360, 'agricultural', { maxSlope: 0.45 });
        if(wm && i === 0) labelsQueue.push([N.dist.mill, wm.x, wm.y + 40 * sScale, 11]);
      });
      [
        [[[W*0.04,H*0.66],[W*0.20,H*0.60],[W*0.22,H*0.84],[W*0.04,H*0.88]], 'field', 0.14],
        [[[W*0.76,H*0.68],[W*0.95,H*0.64],[W*0.96,H*0.90],[W*0.78,H*0.92]], 'field', -0.22],
        [[[W*0.05,H*0.08],[W*0.22,H*0.06],[W*0.24,H*0.24],[W*0.05,H*0.26]], 'orchard', 0.1],
        [[[W*0.78,H*0.14],[W*0.94,H*0.12],[W*0.94,H*0.32],[W*0.76,H*0.32]], 'orchard', -0.05]
      ].forEach(([pts, k, ang]) => {
        const c = _polyCentroid(pts);
        if(water.distToWater(c[0], c[1]) > 26 * sScale && !_inPoly(c[0], c[1], wallPts)){
          addFarm(pts, k, ang);
          if(k === 'field') tryPlaceBuilding('td_barn', c[0] - 28 * sScale, c[1] - 24 * sScale, 52 * sScale, _deg(ang), 'agricultural', { ignoreFarm:true });
        }
      });
      scatterForests(dens.treeScale * 1.0, (x, y) => _inPoly(x, y, wallPts));

    } else if(era === 'classical'){
      // === CLASSICAL ROMAN / GREEK CASTRUM GRID ===
      const cx = W * 0.50;
      const cy = archetype === 'coastal_bay' ? H * 0.34 : H * 0.36;
      wallCenter = [cx, cy];
      const halfW = W * 0.25, halfH = H * 0.22;
      const castrum = [
        [cx - halfW, cy - halfH],
        [cx + halfW, cy - halfH],
        [cx + halfW, cy + halfH],
        [cx - halfW, cy + halfH]
      ];
      // Stone paved city core underneath insulae
      yardPads.push({ x: cx, y: cy, pts: castrum, soft: false, color: 'rgba(130,122,108,0.48)' });
      addWallRing(castrum, [0, 1, 2, 3], 'td_watchtower', '#989082', 9.5);
      // Flanking Roman gatehouse towers cleanly framing each gate opening along cardo & decum
      const ghOff = 28 * sScale;
      const ghSz = 26 * sScale;
      [
        [cx - ghOff, cy - halfH, -90], [cx + ghOff, cy - halfH, -90],
        [cx + halfW, cy - ghOff,   0], [cx + halfW, cy + ghOff,   0],
        [cx - ghOff, cy + halfH,  90], [cx + ghOff, cy + halfH,  90],
        [cx - halfW, cy - ghOff, 180], [cx - halfW, cy + ghOff, 180]
      ].forEach(([gx, gy, gang]) => {
        const fp = _FOOTPRINTS.td_watchtower || [0.29, 0.29];
        tracker.add(gx, gy, fp[0] * ghSz, fp[1] * ghSz, gang * Math.PI / 180, 'bldg');
        pushObj('td_watchtower', gx, gy, ghSz, gang, 'defense', { band: 'stampProps', height: 12.5 });
      });

      lines.push({
        cityKind: 'aqueduct', color: '#9c9384', width: 10.5 * sScale,
        points: [[W*0.08, -H*0.03], [cx - halfW * 0.55, cy - halfH]]
      });
      labelsQueue.push([N.dist.aqueduct, W * 0.22, H * 0.08, 11]);

      const cardo = addRoad(trimRoadToLand([[cx, -H*0.04], [cx, H*1.04]]), 14, 'cobble', 'primary');
      const decum = addRoad([[-W*0.04, cy], [W*1.04, cy]], 14, 'cobble', 'primary');

      const cols = 4, rows = 4;
      const stepX = (halfW * 2) / cols, stepY = (halfH * 2) / rows;
      for(let i = 1; i < cols; i++){
        if(i === cols / 2) continue;
        const gx = cx - halfW + i * stepX;
        addRoad([[gx, cy - halfH + 8], [gx, cy + halfH - 8]], 8.5, 'cobble', 'local');
      }
      for(let j = 1; j < rows; j++){
        if(j === rows / 2) continue;
        const gy = cy - halfH + j * stepY;
        addRoad([[cx - halfW + 8, gy], [cx + halfW - 8, gy]], 8.5, 'cobble', 'local');
      }
      placeBridgesForRoads([cardo, decum], 'td_bridge_stone');

      // Paved limestone central Forum
      shapes.push({
        points: [[cx - 76*sScale, cy - 58*sScale],[cx + 76*sScale, cy - 58*sScale],[cx + 76*sScale, cy + 58*sScale],[cx - 76*sScale, cy + 58*sScale]],
        fill: 'solid', fillColor: '#a69d8b', fillOp: 0.84, stroke: 'solid', color: '#4a4239', width: 2
      });
      tryPlaceBuilding('td_fountain', cx, cy, 24 * sScale, 0, 'civic', { ignoreRoad: true, maxSlope: 9 });
      tryPlaceBuilding('td_temple', cx, cy - 42 * sScale, 84 * sScale, 0, 'civic', { ignoreRoad: true, maxSlope: 9, roof: 'gable', height: 14 });
      tryPlaceBuilding('td_warehouse', cx - 54 * sScale, cy + 40 * sScale, 58 * sScale, 0, 'civic', { ignoreRoad: true, maxSlope: 9 });
      tryPlaceBuilding('td_warehouse', cx + 54 * sScale, cy + 40 * sScale, 58 * sScale, 0, 'civic', { ignoreRoad: true, maxSlope: 9 });
      labelsQueue.push([N.dist.forum, cx, cy + 28 * sScale, 11]);

      // Rich Roman courtyard villas filling insulae (larger, fewer, cleaner!)
      for(let j = 0; j < rows; j++){
        for(let i = 0; i < cols; i++){
          const bx = cx - halfW + (i + 0.5) * stepX;
          const by = cy - halfH + (j + 0.5) * stepY;
          if(Math.hypot(bx - cx, by - cy) < 88 * sScale) continue;
          const slots = [[-36,-20],[36,-20],[-36,20],[36,20]];
          slots.forEach(([ox, oy]) => {
            if(rng() > (dens.houseScale > 0.9 ? 0.94 : 0.84)) return;
            const px = bx + ox * sScale, py = by + oy * sScale;
            const vType = rng() < 0.72 ? 'td_villa_atrium' : 'td_house_gable';
            tryPlaceBuilding(vType, px, py, (vType === 'td_villa_atrium' ? 62 : 48) * sScale, 0, 'residential', { pad: 2, maxSlope: 9 });
          });
        }
      }
      placeAlongRoad(decum, -1, ['td_villa_atrium','td_house_gable'], { tStart:0.05, tEnd:0.22, step:58, setback:24, minSize:52, maxSize:64, prob:0.84 });
      placeAlongRoad(decum,  1, ['td_villa_atrium','td_house_gable'], { tStart:0.78, tEnd:0.95, step:58, setback:24, minSize:52, maxSize:64, prob:0.84 });
      placeWatercraftAndPiers(0.28, 0.58, -1, 3, 3, 0, 0);

      [
        [[[W*0.04,H*0.18],[W*0.21,H*0.18],[W*0.21,H*0.32],[W*0.04,H*0.32]], 'orchard', 0],
        [[[W*0.79,H*0.18],[W*0.95,H*0.18],[W*0.95,H*0.32],[W*0.79,H*0.32]], 'orchard', 0],
        [[[W*0.05,H*0.44],[W*0.21,H*0.44],[W*0.21,H*0.62],[W*0.05,H*0.62]], 'field', 0],
        [[[W*0.79,H*0.44],[W*0.95,H*0.44],[W*0.95,H*0.62],[W*0.79,H*0.62]], 'field', 0]
      ].forEach(([pts, k, ang]) => {
        const c = _polyCentroid(pts);
        if(water.distToWater(c[0], c[1]) > 22 * sScale) addFarm(pts, k, ang);
      });
      scatterForests(dens.treeScale * 0.9, (x, y) => Math.abs(x - cx) < halfW + 24 && Math.abs(y - cy) < halfH + 24);

    } else if(era === 'renaissance'){
      // === RENAISSANCE STAR-FORT / COLONIAL HARBOR ===
      // Fit octagonal Vauban bastion fort strictly on dry land (clear of river & bay!)
      const nB = 8;
      const makeOct = (fx, fy, fr) => {
        const arr = [];
        for(let i = 0; i < nB; i++){
          const a = (i / nB) * Math.PI * 2 + Math.PI / nB;
          arr.push([fx + Math.cos(a) * fr, fy + Math.sin(a) * fr]);
        }
        return arr;
      };
      const fortDry = (pts, minClear) => {
        for(let i = 0; i < pts.length; i++){
          const a = pts[i], b = pts[(i + 1) % pts.length];
          for(let s = 0; s <= 4; s++){
            const px = _lerp(a[0], b[0], s / 4), py = _lerp(a[1], b[1], s / 4);
            if(px < 40 * sScale || px > W - 40 * sScale || py < 40 * sScale || py > H - 40 * sScale) return false;
            if(water.distToWater(px, py) < minClear) return false;
          }
        }
        return true;
      };
      let cx = archetype === 'coastal_bay' ? W * 0.30 : W * 0.44;
      let cy = archetype === 'coastal_bay' ? H * 0.30 : H * 0.46;
      let rad = archetype === 'coastal_bay' ? Math.min(W * 0.14, H * 0.185) : Math.min(W * 0.17, H * 0.22);
      const baseClear = 26 * sScale;
      let starPts = makeOct(cx, cy, rad);
      if(!fortDry(starPts, baseClear)){
        const candCenters = archetype === 'coastal_bay'
          ? [[0.30,0.30],[0.27,0.28],[0.32,0.26],[0.25,0.31],[0.34,0.29],[0.22,0.28]]
          : [[0.44,0.46],[0.50,0.52],[0.38,0.56],[0.62,0.56],[0.30,0.36],[0.50,0.62]];
        const candRads = [rad, rad * 0.90, rad * 0.80, rad * 0.72, rad * 0.64];
        let found = false;
        outer: for(const rTry of candRads){
          for(const [fx, fy] of candCenters){
            const ptsTry = makeOct(W * fx, H * fy, rTry);
            if(fortDry(ptsTry, baseClear)){
              cx = W * fx; cy = H * fy; rad = rTry; starPts = ptsTry; found = true;
              break outer;
            }
          }
        }
        if(!found){
          rad = rad * 0.62;
          starPts = makeOct(cx, cy, rad);
        }
      }
      wallCenter = [cx, cy];
      yardPads.push({ x: cx, y: cy, pts: starPts, soft: false, color: 'rgba(130,120,104,0.52)' });
      // Octagon rotated by PI/8 places curtain wall midpoints squarely at S(1), W(3), N(5), E(7)
      addWallRing(starPts, [1, 3, 5, 7], 'td_fort_bastion', '#8b806e', 10.5);
      labelsQueue.push([N.dist.bastion, starPts[0][0] + 22 * sScale, starPts[0][1] - 18 * sScale, 11]);

      const aveEW = addRoad([[-W*0.04, cy], [W*1.04, cy]], 14, 'cobble', 'primary');
      const aveNS = addRoad(trimRoadToLand(_samplePolyline([[cx, -H*0.04], [cx, cy + rad + 18*sScale], [cx, H*0.98]], 48)), 14, 'cobble', 'primary');
      const radRoads = [];
      for(let i = 0; i < nB; i++){
        const p = starPts[i];
        radRoads.push(addRoad([[cx, cy], [cx + (p[0]-cx)*0.80, cy + (p[1]-cy)*0.80]], 9, 'cobble', 'local'));
      }
      placeBridgesForRoads([aveEW, aveNS, ...radRoads], 'td_bridge_stone');

      shapes.push({
        points: [[cx-56*sScale,cy-56*sScale],[cx+56*sScale,cy-56*sScale],[cx+56*sScale,cy+56*sScale],[cx-56*sScale,cy+56*sScale]],
        fill: 'solid', fillColor: '#9c927d', fillOp: 0.84, stroke: 'solid', color: '#3b322b', width: 2
      });
      tryPlaceBuilding('td_fountain', cx, cy, 24 * sScale, 0, 'civic', { ignoreRoad: true });
      tryPlaceBuilding('td_temple', cx, cy - 42 * sScale, 68 * sScale, 0, 'civic', { ignoreRoad: true, roof: 'dome', height: 16 });
      labelsQueue.push([N.dist.plaza, cx, cy + 36 * sScale, 11]);

      // Dense colonial manor courtyards & townhouses inside octagonal wedges
      const rTypes = ['td_villa_atrium','td_house_lshape','td_house_gable','td_house_gable'];
      for(let i = 0; i < nB; i++){
        const a = (i / nB) * Math.PI * 2;
        for(const dFrac of [0.42, 0.62, 0.78]){
          const px = cx + Math.cos(a + 0.14) * rad * dFrac;
          const py = cy + Math.sin(a + 0.14) * rad * dFrac;
          const type = pick(rTypes);
          tryPlaceBuilding(type, px, py, (type === 'td_villa_atrium' ? 48 : 40) * sScale, _deg(a) + 90, 'residential', { maxSlope: 9, pad: 2 });
        }
      }
      placeAlongRoad(aveEW, -1, ['td_house_gable','td_warehouse'], { tStart:0.04, tEnd:0.16, step:50, setback:22, minSize:44, maxSize:54, prob:0.84 });
      placeAlongRoad(aveEW,  1, ['td_house_gable','td_warehouse'], { tStart:0.70, tEnd:0.95, step:50, setback:22, minSize:44, maxSize:54, prob:0.84 });

      // Harbor piers & customs warehouses facing coastal bay or river!
      if(water.bayLine){
        for(const bxFrac of [0.22, 0.36, 0.50, 0.70]){
          const idx = Math.floor(water.bayLine.length * bxFrac);
          const bp = water.bayLine[idx];
          if(!bp) continue;
          const sz = 48 * sScale;
          pushObj('td_pier_dock', bp[0], bp[1] + 10 * sScale, sz, 90, 'port', { band: 'stampGround' });
          tryPlaceBuilding('td_warehouse', bp[0], bp[1] - 32 * sScale, 46 * sScale, 0, 'port', { ignoreRoad: true, maxSlope: 9 });
          if(bxFrac < 0.6) pushObj(bxFrac === 0.36 ? 'td_barge' : 'td_boat', bp[0] + 22 * sScale, bp[1] + 44 * sScale, 40 * sScale, 10, 'port', { band: 'stampProps' });
        }
      } else {
        placeWatercraftAndPiers(0.28, 0.56, 1, 3, 3, 0, 0);
      }

      [
        [[[W*0.03,H*0.14],[W*0.15,H*0.14],[W*0.15,H*0.30],[W*0.03,H*0.30]], 'orchard', 0],
        [[[W*0.79,H*0.14],[W*0.95,H*0.14],[W*0.95,H*0.30],[W*0.79,H*0.30]], 'orchard', 0],
        [[[W*0.76,H*0.44],[W*0.95,H*0.44],[W*0.95,H*0.60],[W*0.76,H*0.60]], 'field', -0.06]
      ].forEach(([pts, k, ang]) => {
        const c = _polyCentroid(pts);
        if(water.distToWater(c[0], c[1]) > 24 * sScale && Math.hypot(c[0]-cx, c[1]-cy) > rad + 16) addFarm(pts, k, ang);
      });
      scatterForests(dens.treeScale * 0.92, (x, y) => Math.hypot(x - cx, y - cy) < rad + 26);

    } else if(era === 'modern'){
      // === MODERN INDUSTRIAL & RAILROAD CITY ===
      const railW = 11.5 * sScale;
      const railPts = _samplePolyline([
        [-W*0.04, H*0.62], [W*0.26, H*0.58], [W*0.54, H*0.54], [W*0.82, H*0.58], [W*1.04, H*0.64]
      ], 64);
      paths.push({ kind: 'rail', points: railPts, width: railW, seed: useSeed + 88 });
      railCorridors.push({ points: railPts, width: railW });

      // Urban asphalt/gravel core block pad
      yardPads.push({ x: W * 0.50, y: H * 0.63, pts: [[W*0.19,H*0.42],[W*0.82,H*0.42],[W*0.82,H*0.84],[W*0.19,H*0.84]], soft: false, color: 'rgba(72,74,80,0.44)' });

      const gridRoads = [];
      const nsRoads = [];
      const xCols = [0.22, 0.34, 0.46, 0.58, 0.70, 0.80];
      const yRows = [0.43, 0.52, 0.62, 0.72, 0.82];
      xCols.forEach((xf, i) => {
        const main = (i === 2 || i === 3);
        const r = addRoad([[W*xf, H*0.04], [W*xf, H*0.96]], main ? 14 : 9.5, 'asphalt', main ? 'primary' : 'local');
        gridRoads.push(r); nsRoads.push(r);
      });
      yRows.forEach((yf, j) => {
        const main = (j === 1 || j === 3);
        gridRoads.push(addRoad([[W*0.08, H*yf], [W*0.92, H*yf]], main ? 14 : 9.5, 'asphalt', main ? 'primary' : 'local'));
      });

      placeBridgesForRoads(nsRoads, 'td_bridge_steel');

      // Railroad station parallel beside track centerline (clear of rails!)
      const stX = W * 0.46;
      let stY = H * 0.545;
      let stAng = -4;
      for(let i = 0; i < railPts.length - 1; i++){
        const a = railPts[i], b = railPts[i + 1];
        if((a[0] <= stX && b[0] >= stX) || (b[0] <= stX && a[0] >= stX)){
          const t = Math.abs(b[0] - a[0]) > 1e-4 ? (stX - a[0]) / (b[0] - a[0]) : 0;
          stY = _lerp(a[1], b[1], _clamp(t, 0, 1));
          stAng = _deg(Math.atan2(b[1] - a[1], b[0] - a[0]));
          break;
        }
      }
      tryPlaceBuilding('td_station', stX, stY - 38 * sScale, 128 * sScale, stAng, 'transport', { ignoreRoad: true, ignoreRail: true, maxSlope: 9, height: 8 });
      labelsQueue.push([N.dist.station, stX, stY - 70 * sScale, 11]);

      // Heavy industrial factory district downwind (SE) near rail & river
      yardPads.push({
        x: W * 0.70, y: H * 0.66, rx: W * 0.14, ry: H * 0.13, soft: true,
        color: 'rgba(84,82,86,0.72)', colorMid: 'rgba(72,70,74,0.32)'
      });
      const facSpots = [[W*0.62,H*0.61],[W*0.76,H*0.61],[W*0.62,H*0.76],[W*0.76,H*0.76],[W*0.69,H*0.68]];
      facSpots.forEach(([fx, fy], i) => {
        const f = tryPlaceBuilding(i < 3 ? 'td_factory' : 'td_warehouse', fx, fy, (i < 3 ? 112 : 82) * sScale, 0, 'industrial', { ignoreRoad: true, maxSlope: 9, pad: 2 });
        if(f && i < 3) addSmoke(f.x - 6 * sScale, f.y - 6 * sScale, 58 * sScale);
      });
      tryPlaceBuilding('td_crane', W * 0.79, H * 0.64, 44 * sScale, 18, 'industrial', { ignoreRoad: true, maxSlope: 9 });
      labelsQueue.push([N.dist.factory, W * 0.70, H * 0.87, 11]);

      const wTypes = ['td_house_gable','td_house_lshape','td_house_gable'];
      gridRoads.forEach(rd => {
        placeAlongRoad(rd, -1, wTypes, { tStart:0.12, tEnd:0.86, step:42, setback:17, minSize:38, maxSize:48, prob:0.80, jitterDeg:1 });
        placeAlongRoad(rd,  1, wTypes, { tStart:0.12, tEnd:0.86, step:44, setback:17, minSize:38, maxSize:48, prob:0.75, jitterDeg:1 });
      });

      const parkP = [[W*0.36,H*0.73],[W*0.44,H*0.73],[W*0.44,H*0.81],[W*0.36,H*0.81]];
      parkPolys.push(parkP);
      shapes.push({ points:parkP, fill:'solid', fillColor:'#5a6953', fillOp:0.86, stroke:'solid', color:'#333a32', width:1.6 });

      placeWatercraftAndPiers(0.26, 0.56, 1, 3, 3, 0, 0);
      addFarm([[W*0.84,H*0.72],[W*0.97,H*0.72],[W*0.97,H*0.92],[W*0.84,H*0.92]], 'field', 0);
      scatterForests(dens.treeScale * 0.85, (x, y) => x > W * 0.17 && x < W * 0.83 && y > H * 0.34 && y < H * 0.88 && !inAnyPark(x, y));

    } else {
      // === CONTEMPORARY METROPOLIS (Block-Aligned CBD + Skyline Step-Down + Rail Spur + Suburban Collectors) ===
      const cbdX = W * 0.50, cbdY = archetype === 'flat_plain' ? H * 0.38 : H * 0.40;
      const blvdNS = addRoad(trimRoadToLand(_samplePolyline([[cbdX, H*0.02], [cbdX, cbdY], [cbdX, H*0.98]], 48)), 18, 'asphalt', 'primary');
      const blvdEW = addRoad([[W*0.02, cbdY], [W*0.98, cbdY]], 18, 'asphalt', 'primary');
      const bridgeRoads = [blvdNS];
      // Vertical avenues stay cleanly within dry urban zone except central crossing + 2 flanking arterial bridges
      [0.36, 0.43, 0.57, 0.64].forEach((xf, idx) => {
        const isBridgeAve = (idx === 0 || idx === 3);
        const r = addRoad([[W*xf, H*0.18], [W*xf, isBridgeAve ? H*0.84 : H*0.54]], isBridgeAve ? 12 : 10, 'asphalt', isBridgeAve ? 'primary' : 'local');
        if(isBridgeAve) bridgeRoads.push(r);
      });
      // Horizontal collector roads strictly north of the river channel (zero submerged asphalt!)
      [0.24, 0.32, 0.48, 0.54].forEach(yf => addRoad([[W*0.26, H*yf], [W*0.74, H*yf]], 10, 'asphalt', 'local'));

      // Suburban collector streets branching into NW, NE, SW, SE quadrants
      const subColNW = addRoad(trimRoadToLand(_samplePolyline([[W*0.16, H*0.16], [W*0.16, cbdY]], 16)), 9, 'asphalt', 'local');
      const subColNE = addRoad(trimRoadToLand(_samplePolyline([[W*0.84, H*0.16], [W*0.84, cbdY]], 16)), 9, 'asphalt', 'local');
      const subColSW = addRoad(trimRoadToLand(_samplePolyline([[W*0.16, cbdY], [W*0.16, H*0.56]], 16)), 9, 'asphalt', 'local');
      const subColSE = addRoad(trimRoadToLand(_samplePolyline([[W*0.84, cbdY], [W*0.84, H*0.56]], 16)), 9, 'asphalt', 'local');

      // Surface commuter rail spur feeding the south-CBD transit station
      const railW = 10 * sScale;
      const railPts = _samplePolyline([[W*0.605, H*0.575], [W*0.82, H*0.59], [W*1.04, H*0.62]], 36);
      paths.push({ kind: 'rail', points: railPts, width: railW, seed: useSeed + 109 });
      railCorridors.push({ points: railPts, width: railW });

      placeBridgesForRoads(bridgeRoads, 'td_bridge_steel');

      // Lush greenbelt public parks flanking CBD
      const park1 = [[W*0.27,H*0.24],[W*0.35,H*0.24],[W*0.35,H*0.38],[W*0.27,H*0.38]];
      const park2 = [[W*0.65,H*0.24],[W*0.74,H*0.24],[W*0.74,H*0.38],[W*0.65,H*0.38]];
      [park1, park2].forEach(pk => {
        parkPolys.push(pk);
        shapes.push({ points:pk, fill:'solid', fillColor:'#5b6e52', fillOp:0.90, stroke:'solid', color:'#333d33', width:1.8 });
      });
      const pk1C = _polyCentroid(park1);
      const pk2C = _polyCentroid(park2);
      tryPlaceBuilding('td_fountain', pk1C[0], pk1C[1] - 10 * sScale, 22 * sScale, 0, 'park', { ignoreRoad: true, maxSlope: 9 });
      tryPlaceBuilding('td_fountain', pk2C[0], pk2C[1], 20 * sScale, 0, 'park', { ignoreRoad: true, maxSlope: 9 });
      labelsQueue.push([N.dist.park, pk1C[0], pk1C[1] + 28 * sScale, 11]);

      // Dark concrete paved CBD block base + block-centered skyline with natural step-down
      yardPads.push({
        x: cbdX, y: cbdY, pts: [[W*0.36,H*0.24],[W*0.64,H*0.24],[W*0.64,H*0.54],[W*0.36,H*0.54]],
        soft: false, color: 'rgba(72,78,88,0.68)', stroke: 'rgba(32,37,46,0.52)', lineWidth: 1.5
      });
      const blockXs = [0.395, 0.465, 0.535, 0.605];
      const blockYs = [0.28, 0.35, 0.43, 0.51];
      const cbdBlocks = [];
      for(let yi = 0; yi < blockYs.length; yi++){
        for(let xi = 0; xi < blockXs.length; xi++){
          const isInnerX = (xi === 1 || xi === 2);
          const isInnerY = (yi === 1 || yi === 2);
          const tier = (isInnerX && isInnerY) ? 0 : ((isInnerX || isInnerY) ? 1 : 2);
          cbdBlocks.push({ bx: W * blockXs[xi], by: H * blockYs[yi], tier });
        }
      }
      // Place inner core first so tallest towers always claim prime blocks
      cbdBlocks.sort((a, b) => a.tier - b.tier);
      const skyCount = densityKey === 'large' ? 16 : (densityKey === 'compact' ? 12 : 16);
      let placedSky = 0;
      for(let i = 0; i < cbdBlocks.length && placedSky < skyCount; i++){
        const { bx, by, tier } = cbdBlocks[i];
        const rot90 = Math.floor(rng() * 4) * 90;
        let bType = 'td_skyscraper';
        let sz, floors, roof;
        if(tier === 0){
          // Inner CBD core: tallest landmark skyscrapers
          sz = (72 + rng() * 16) * sScale;
          floors = Math.round(22 + rng() * 10);
          roof = rng() < 0.65 ? 'setback' : 'flat';
        } else if(tier === 1){
          // Mid-ring CBD: medium skyscrapers stepping down
          sz = (54 + rng() * 12) * sScale;
          floors = Math.round(12 + rng() * 8);
          roof = rng() < 0.5 ? 'setback' : 'flat';
        } else {
          // Outer CBD corners: mid-rise commercial/mixed-use step-down
          bType = rng() < 0.55 ? 'td_house_lshape' : 'td_warehouse';
          sz = (46 + rng() * 12) * sScale;
          floors = Math.round(4 + rng() * 3);
          roof = 'flat';
        }
        const ok = tryPlaceBuilding(bType, bx, by, sz, rot90, 'cbd', {
          ignoreRoad: true, maxSlope: 9, pad: 3.5 * sScale, floors, height: floors * 3.6, roof
        });
        if(ok) placedSky++;
      }
      labelsQueue.push([N.dist.cbd, cbdX, cbdY - 126 * sScale, 11]);

      // Transit hub aligned with commuter rail spur + commercial warehouse
      tryPlaceBuilding('td_station', W*0.605, H*0.575, 92 * sScale, 0, 'transport', { ignoreRoad: true, maxSlope: 9, pad: 3.5 * sScale });
      tryPlaceBuilding('td_warehouse', W*0.395, H*0.575, 62 * sScale, 0, 'commercial', { ignoreRoad: true, maxSlope: 9, pad: 3.5 * sScale });

      // Planned suburbs along outer boulevards & suburban collector streets
      const subTypes = ['td_suburb_house', 'td_suburb_house', 'td_suburb_house', 'td_house_lshape'];
      const subOpts = { step: 42, setback: 18, minSize: 34, maxSize: 44, prob: 0.88, jitterDeg: 0.8 };
      placeAlongRoad(blvdEW, -1, subTypes, { ...subOpts, tStart:0.04, tEnd:0.25 });
      placeAlongRoad(blvdEW,  1, subTypes, { ...subOpts, tStart:0.04, tEnd:0.25 });
      placeAlongRoad(blvdEW, -1, subTypes, { ...subOpts, tStart:0.75, tEnd:0.96 });
      placeAlongRoad(blvdEW,  1, subTypes, { ...subOpts, tStart:0.75, tEnd:0.96 });
      placeAlongRoad(blvdNS, -1, subTypes, { ...subOpts, tStart:0.74, tEnd:0.95, prob:0.84 });
      placeAlongRoad(blvdNS,  1, subTypes, { ...subOpts, tStart:0.74, tEnd:0.95, prob:0.84 });
      [subColNW, subColNE, subColSW, subColSE].forEach(col => {
        if(!col || col.length < 2) return;
        placeAlongRoad(col, -1, ['td_suburb_house', 'td_suburb_house', 'td_tree_cluster'], { ...subOpts, tStart:0.10, tEnd:0.88, prob:0.82 });
        placeAlongRoad(col,  1, ['td_suburb_house', 'td_suburb_house', 'td_tree_cluster'], { ...subOpts, tStart:0.10, tEnd:0.88, prob:0.82 });
      });
      labelsQueue.push([N.dist.suburb, W*0.14, cbdY + 58 * sScale, 11]);

      placeWatercraftAndPiers(0.28, 0.56, -1, 3, 3, 0, 0);
      scatterForests(dens.treeScale * 1.0, (x, y) => Math.hypot(x - cbdX, y - cbdY) < 168 * sScale && !inAnyPark(x, y));
    }

    // 2. Write S.paths — cliff bands FIRST, then river depth/ripple paths, then roads, then rail!
    // Separate cliff & rail entries pushed during era generation
    const eraCliffs = paths.filter(p => p.kind === 'cliff');
    const eraRails = paths.filter(p => p.kind === 'rail');
    const finalPaths = [];
    eraCliffs.forEach(c => finalPaths.push(c));

    // River centerline paths (3D explorer reads kind==='river'; 2D renders crisp water shimmer!)
    water.curves.forEach((cv, idx) => {
      const avgW = cv.wAt(0.5);
      finalPaths.push({
        kind: 'river', smooth: true,
        color: '#202b42', alpha: 0.36, width: avgW * 0.62,
        points: cv.pts.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10])
      });
      // Thin current highlight lines hugging flow axis
      finalPaths.push({
        kind: 'river', smooth: true,
        color: '#6b778a', alpha: 0.24, width: Math.max(1.2, avgW * 0.045),
        dash: [22, 18, 12, 24],
        points: _offsetPoly(cv.pts, -avgW * 0.16, 1).map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10])
      });
      finalPaths.push({
        kind: 'river', smooth: true,
        color: '#5a667a', alpha: 0.20, width: Math.max(1.0, avgW * 0.035),
        dash: [16, 28, 18, 16],
        points: _offsetPoly(cv.pts, avgW * 0.18, 1).map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10])
      });
    });

    // Roads: local first, primary arterials on top
    roads.filter(r => r.role !== 'primary').forEach(r => {
      finalPaths.push({
        kind: 'road', cityStyle: true, surface: r.surface, roadClass: 'road',
        color: '#786f60', width: Math.round(r.width * 10) / 10, wobble: 0,
        seed: (useSeed + finalPaths.length * 37) >>> 0,
        points: r.points.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10])
      });
    });
    roads.filter(r => r.role === 'primary').forEach(r => {
      finalPaths.push({
        kind: 'road', cityStyle: true, surface: r.surface, roadClass: 'highway',
        color: '#786f60', width: Math.round(r.width * 10) / 10, wobble: 0,
        seed: (useSeed + finalPaths.length * 37) >>> 0,
        points: r.points.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10])
      });
    });
    eraRails.forEach(r => finalPaths.push(r));

    // 3. Non-overlapping cartographic labels
    const placedLabels = [];
    function tryAddLabel(text, x, y, size, color, halo, font){
      if(!text) return;
      const bw = text.length * size * 0.56 + 16;
      const bh = size * 1.45 + 6;
      x = _clamp(x, bw * 0.5 + 14, W - bw * 0.5 - 14);
      y = _clamp(y, bh * 0.5 + 14, H - bh * 0.5 - 14);
      for(let i = 0; i < placedLabels.length; i++){
        const p = placedLabels[i];
        if(Math.abs(x - p.x) < (bw + p.bw) * 0.5 && Math.abs(y - p.y) < (bh + p.bh) * 0.5) return;
      }
      placedLabels.push({ x, y, bw, bh });
      texts.push({
        text, x: Math.round(x), y: Math.round(y),
        size: Math.round(size),
        color: color || '#e5dfd2',
        halo: halo || 'rgba(10,12,18,0.82)',
        font: font || 'Cinzel, Georgia, serif'
      });
    }
    // City title positioned cleanly at top-center/safe header edge
    const titleX = era === 'frontier' && archetype === 'river_bend' ? W * 0.55 : W * 0.50;
    tryAddLabel(cityName, titleX, H * 0.055, 22 * sScale, '#ece4d4', 'rgba(8,10,16,0.88)', 'Cinzel, Georgia, serif');
    // River label on widest calm segment
    if(water.curves.length){
      const rIdx = Math.floor(water.curves[0].pts.length * 0.16);
      const rp = water.curves[0].pts[rIdx];
      if(rp) tryAddLabel(riverName, rp[0] + 6, rp[1] + 6, 12.5 * sScale, '#b8c7dc', 'rgba(10,14,22,0.84)', 'Georgia, serif');
    }
    labelsQueue.forEach(([txt, lx, ly, sz]) => {
      tryAddLabel(txt, lx, ly, sz * sScale, '#dfd8c8', 'rgba(10,12,18,0.84)', 'Georgia, serif');
    });

    // 4. Compute realistic population estimate from buildings
    let bldgCount = 0;
    let floorSum = 0;
    for(let i = 0; i < objects.length; i++){
      const z = objects[i].meta && objects[i].meta.zone;
      if(z === 'residential' || z === 'cbd' || z === 'suburb'){
        bldgCount++;
        floorSum += (objects[i].meta.floors || 1);
      }
    }
    const pop = Math.round(Math.max(45, floorSum * pal.popFactor * dens.popBase));

    // 5. Commit atomically to native RealmForge state S & LW_WORLD
    if(typeof LW_WORLD !== 'undefined' && LW_WORLD){
      LW_WORLD.height = hf.arr;
      LW_WORLD.heightW = hf.hw;
      LW_WORLD.heightH = hf.hh;
      LW_WORLD.seaLevel = hf.sea;
    }
    _paintCityLayers(W, H, water, hf, yardPads, roads, useSeed, era);

    S.objects = objects;
    if(typeof adoptIds === 'function') adoptIds(S.objects);
    S.paths = finalPaths;
    S.lines = lines;
    S.shapes = shapes;
    S.texts = texts;
    S.routes = [];
    S.selected = null;
    S.selectedMulti = [];
    S.selectedPath = -1;
    S.selectedLine = -1;
    S.selectedShape = -1;
    S.selectedText = null;
    S.frame = 'none';
    S.aged = false;
    S.showCompass = false;
    if(applySubtheme){
      S.subtheme = 'cityTopdown';
      S.customPalette = null;
    }
    S.cityMeta = {
      era,
      archetype,
      seed: useSeed,
      density: densityKey,
      pop,
      bounds: { x: 0, y: 0, w: W, h: H },
      windAngle: Math.PI * 0.25
    };

    // Sync UI controls cleanly
    if(typeof document !== 'undefined'){
      const mn = document.getElementById('mapName');
      if(mn) mn.value = cityName;
      const subSel = document.getElementById('subthemeSelect');
      if(subSel) subSel.value = S.subtheme || '';
    }

    if(typeof landDataCache !== 'undefined') landDataCache = null;
    if(typeof refreshLandCache === 'function') refreshLandCache();
    if(typeof markPixelsDirty === 'function') markPixelsDirty('all');
    if(typeof invalidateRelief === 'function') invalidateRelief();
    if(typeof paintWater === 'function') paintWater();
    if(typeof paintShelf === 'function') paintShelf();
    if(typeof syncStampScopeToMap === 'function' && applySubtheme) syncStampScopeToMap('city');
    else if(typeof buildSpriteGrid === 'function') buildSpriteGrid();
    if(typeof buildLayers === 'function') buildLayers();
    if(typeof buildObjectList === 'function') buildObjectList();
    if(typeof syncFrameUI === 'function') syncFrameUI();
    if(typeof render === 'function') render();
    if(typeof pushHistory === 'function' && !opts.silentHistory) pushHistory();

    return {
      era, archetype, seed: useSeed, density: densityKey, pop, name: cityName,
      objects: objects.length, buildings: bldgCount, paths: finalPaths.length,
      lines: lines.length, shapes: shapes.length, texts: texts.length
    };
  }

  /* ---------------- Modal UI wiring ---------------- */
  function openCityGenModal(){
    const modal = document.getElementById('cityGenModal');
    if(!modal) return;
    const useCur = document.getElementById('cgUseCurrentTerrain');
    if(useCur){
      const hasH = (typeof LW_WORLD !== 'undefined' && LW_WORLD && LW_WORLD.height && LW_WORLD.height.length > 0);
      useCur.disabled = !hasH;
    }
    modal.classList.add('open');
  }
  function closeCityGenModal(){
    const modal = document.getElementById('cityGenModal');
    if(modal) modal.classList.remove('open');
  }

  function _initCityGenUI(){
    const btn = document.getElementById('cityGenBtn');
    if(btn) btn.addEventListener('click', openCityGenModal);
    const xBtn = document.getElementById('cgCloseX');
    const cBtn = document.getElementById('cgCloseBtn');
    if(xBtn) xBtn.addEventListener('click', closeCityGenModal);
    if(cBtn) cBtn.addEventListener('click', closeCityGenModal);
    const modal = document.getElementById('cityGenModal');
    if(modal){
      modal.addEventListener('click', (e) => { if(e.target === modal) closeCityGenModal(); });
    }
    const randBtn = document.getElementById('cgRandSeed');
    const seedEl = document.getElementById('cgSeed');
    if(randBtn && seedEl){
      randBtn.addEventListener('click', () => {
        // UI dice roll only (never inside generateCity)
        seedEl.value = String(Math.floor(Math.random() * 999999) + 1);
      });
    }
    const readOpts = (useCurrentTerrain) => {
      const era = (document.getElementById('cgEra') || {}).value || 'frontier';
      const archetype = (document.getElementById('cgArchetype') || {}).value || 'river_bend';
      const density = (document.getElementById('cgDensity') || {}).value || 'medium';
      const seed = parseInt((document.getElementById('cgSeed') || {}).value, 10) || 42197;
      const subEl = document.getElementById('cgApplySubtheme');
      const applySubtheme = subEl ? !!subEl.checked : true;
      return { seed, opts: { era, archetype, density, applySubtheme, useCurrentTerrain: !!useCurrentTerrain } };
    };
    const genBtn = document.getElementById('cgGenerateBtn');
    if(genBtn){
      genBtn.addEventListener('click', () => {
        const { seed, opts } = readOpts(false);
        const info = generateCity(seed, opts);
        closeCityGenModal();
        if(typeof toast === 'function'){
          const tpl = (typeof t === 'function') ? t('citygen.toast.done') : 'Generated {name} ({count} objects)';
          toast(tpl.replace('{name}', info.name).replace('{count}', String(info.objects)));
        }
      });
    }
    const curBtn = document.getElementById('cgUseCurrentTerrain');
    if(curBtn){
      curBtn.addEventListener('click', () => {
        const { seed, opts } = readOpts(true);
        const info = generateCity(seed, opts);
        closeCityGenModal();
        if(typeof toast === 'function'){
          const tpl = (typeof t === 'function') ? t('citygen.toast.done') : 'Generated {name} ({count} objects)';
          toast(tpl.replace('{name}', info.name).replace('{count}', String(info.objects)));
        }
      });
    }
    document.addEventListener('keydown', (e) => {
      if(e.key === 'Escape' && modal && modal.classList.contains('open')) closeCityGenModal();
    });
  }

  if(typeof document !== 'undefined'){
    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _initCityGenUI);
    else _initCityGenUI();
  }

  // Export globals
  const _G = (typeof window !== 'undefined') ? window : globalThis;
  _G.CITY_ERAS = CITY_ERAS;
  _G.CITY_ARCHETYPES = CITY_ARCHETYPES;
  _G.generateCity = generateCity;
  _G.openCityGenModal = openCityGenModal;
  _G.closeCityGenModal = closeCityGenModal;
})();
