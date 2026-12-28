/* RealmForge — core
   Shared state and the constants every other module reads. */


"use strict";
/* ============================================================
   RealmForge v2, a fantasy map maker that draws its own art
   Fixes vs v1: CSS zoom/pan (no double-scale ghosting),
   parchment land base, per-context texture patterns,
   silent thumbnail generation, SVG icons, PNG sprite pack,
   pixel sprite editor, self-test hook.
   ============================================================ */
let W = 1600, H = 1000; // map plane size, H depends on the chosen ratio
const RATIOS = {
  '16:10': {label:'16:10 landscape', h:1000},
  '16:9' : {label:'16:9 widescreen', h:900},
  '4:3'  : {label:'4:3 classic', h:1200},
  '2:1'  : {label:'2:1 panorama', h:800},
  '1:1'  : {label:'1:1 square', h:1600},
  '3:4'  : {label:'3:4 portrait', h:2130}
};
let MAP_RATIO='16:10';
/* The plate worker runs this same bundle without a DOM. Only `render`, `jump`
   and `updateStatus` touch these three, so in a worker they are absent and the
   worker never calls those; everything that draws takes a context as an argument. */
const HAS_DOM = typeof document !== 'undefined';
const canvas = HAS_DOM ? document.getElementById('mapCanvas') : null;
const ctx = canvas ? canvas.getContext('2d') : null;
const overlayCanvas = HAS_DOM ? document.getElementById('overlayCanvas') : null;
const overlayCtx = overlayCanvas ? overlayCanvas.getContext('2d') : null;
const wrap = HAS_DOM ? document.getElementById('canvasWrap') : null;

function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
let rng = mulberry32(12345);
function hash2(x,y){let n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)}
function smoothNoise(x,y){
  const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi;
  const u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf);
  const a=hash2(xi,yi), b=hash2(xi+1,yi), c=hash2(xi,yi+1), d=hash2(xi+1,yi+1);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
}
function fbm(x,y,oct){let s=0,amp=.5,f=1;for(let i=0;i<oct;i++){s+=amp*smoothNoise(x*f,y*f);amp*=.5;f*=2}return s}
// Sin-free integer-mixed seeded noise helpers: normalized [0,1] centered ~0.5
// and ridged FBM for continuous tectonic mountain spines.
function hash2s(x,y,seed){
  let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(seed|0,1442695041))|0;
  h=Math.imul(h^(h>>>15),0x85ebca6b);
  h=Math.imul(h^(h>>>13),0xc2b2ae35);
  return ((h^(h>>>16))>>>0)/4294967296;
}
function smoothNoiseSeeded(x,y,seed){
  const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi;
  const u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf);
  const a=hash2s(xi,yi,seed), b=hash2s(xi+1,yi,seed), c=hash2s(xi,yi+1,seed), d=hash2s(xi+1,yi+1,seed);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
}
function fbmNorm(x,y,oct,seed){
  let s=0, amp=0.5, norm=0, f=1;
  const sd=seed|0, n=Math.max(1, oct|0);
  for(let i=0;i<n;i++){
    s+=amp*smoothNoiseSeeded(x*f, y*f, sd+Math.imul(i+1,1013));
    norm+=amp; amp*=0.5; f*=2.03;
  }
  return s/norm;
}
function ridgedFbm(x,y,oct,seed){
  let s=0, amp=0.5, norm=0, f=1, prev=1;
  const sd=seed|0, n=Math.max(1, oct|0);
  for(let i=0;i<n;i++){
    const v=smoothNoiseSeeded(x*f, y*f, sd+Math.imul(i+1,1597));
    let r=1-Math.abs(v*2-1); r*=r;
    s+=r*amp*prev;
    prev=0.4+0.6*r;
    norm+=amp; amp*=0.5; f*=2.05;
  }
  return Math.min(1, s/norm);
}

// Three kinds of road, because a map that shows one kind tells you nothing about
// which way the grain moves. A cart track wanders between farms, a road is the
// one you can march an army down, and a highway is the one with milestones.
const ROAD_CLASSES = {
  track:  {label:'Cart track', color:'#8a6f35', width:2.2, dash:[5,6],  wobble:1.0, casing:0.9, traffic:0.25},
  road:   {label:'Road',       color:'#6d5324', width:4.0, dash:[9,7],  wobble:0.45, casing:1.4, traffic:0.6},
  highway:{label:'Highway',    color:'#5a4318', width:6.0, dash:null,   wobble:0.15, casing:1.8, traffic:1.0}
};

// Stamps stack in depth bands instead of one flat pile. Four bands is the most
// a map needs before the order stops being readable: a field under a forest
// under a castle under a dragon is a picture, five layers of the same is mush.
// Each band is its own entry in S.layers so it already inherits visibility,
// lock, opacity, blend and filter from the layer panel — no parallel stack to
// keep in sync.
const STAMP_BANDS = [
  {id:'stampGround',  name:'Stamps: Ground',  label:'Ground',  hint:'Paint fields, coastline detail and anything that should sit under footprints.'},
  {id:'stampProps',   name:'Stamps: Props',   label:'Props',   hint:'Place trees, rocks, buildings and ships — the things standing on the ground.'},
  {id:'stampDetail',  name:'Stamps: Detail',  label:'Detail',  hint:'Add crowds, fences and waves here, the small marks read at full zoom.'},
  {id:'stampHeraldry',name:'Stamps: Heraldry',label:'Heraldry',hint:'Coats of arms live here — one per realm, above the towns and under the labels. Hide this layer to quiet a busy map.'},
  {id:'stampOverlay', name:'Stamps: Overlay', label:'Overlay', hint:'Put labels, banners and dragons here if nothing should ever cover them.'}
];
const STAMP_BAND_IDS = STAMP_BANDS.map(b=>b.id);
function bandOf(obj){ return obj && STAMP_BAND_IDS.includes(obj.band) ? obj.band : 'stampProps'; }

/* --------------------------------------------------------------- ids ----
   Every stamp needs a name, and until now it had a number: its position in
   S.objects. That number is not a name — Bring to front and Send to back
   reorder the array, Delete shifts everything after it, and a marquee holds a
   list of positions that all go stale at the first deletion. Everything that
   pointed at "the selected object" pointed at a place in a list.

   `id` is assigned once and never reused. Loads from an older save get one on
   the way in (see restore), so no map is left without it. `objAt(i)` keeps the
   array-index contract alive for the hot paths (render, hit test) — the change
   is that anything that has to survive a reorder asks for the id.
*/
let nextObjId = 1;
/* `locked` and `name` ride on the object, next to its id.
   `name` is what a person calls the stamp in a list — a generated map has
   eighty of them and "Ship #3" is findable where "png:ship" is not. It is
   derived from the type on first ask (objName) and defaulted, never required:
   an old save has no name and must still load.
   `locked` is per object, not per layer: the layer lock already exists and
   answers a different question ("do not draw or grab anything on this band").
   A single pinned castle on an otherwise editable map is the case this is for. */
function newObj(o){
  o.id = nextObjId++;
  if(typeof o.locked !== 'boolean') o.locked = false;
  return o;
}
/* "Ship #3": the number is the object's place among objects of its own type, so
   it stays stable when the array is reordered (it reads the id order, not the
   index). A name the user typed is kept as-is. */
function objName(o){
  if(!o) return '';
  if(o.name) return o.name;
  return autoName(o);
}
function autoName(o){
  const rawType = String(o.type || 'stamp').replace(/^png:/, '');
  const meta = (typeof SPRITE_META !== 'undefined' && SPRITE_META[rawType]) ? SPRITE_META[rawType] : null;
  let label;
  if(meta && meta.name){
    label = (typeof getLang === 'function' && getLang() === 'pt' && typeof _uiTextPt === 'function')
      ? _uiTextPt(meta.name)
      : meta.name;
  } else {
    const type = rawType.replace(/[-_]/g, ' ');
    label = type.charAt(0).toUpperCase() + type.slice(1);
  }
  const same = S.objects.filter(x => x.type === o.type).sort((a, b) => (a.id || 0) - (b.id || 0));
  const n = same.indexOf(o) + 1;
  return n > 0 ? label + ' #' + n : label;
}
function objLocked(o){ return !!(o && o.locked); }
function pathLocked(p){ return !!(p && p.locked); }
function objById(id){ return S.objects.find(o => o.id === id) || null; }
function objAt(i){ return S.objects[i] || null; }
/* A restored map has to come back with ids that are unique and that do not
   collide with future ones. Two passes, because the two problems are separate:
   first find the highest id already in use, then walk the list in order and
   give a fresh id to anything missing or repeated. Walking in order means the
   first object to claim an id keeps it, which is stable across reloads. */
function adoptIds(list){
  const items = list || [];
  let max = nextObjId - 1;
  items.forEach(o => { if(typeof o.id === 'number') max = Math.max(max, o.id); });
  const seen = new Set();
  items.forEach(o => {
    if(typeof o.id !== 'number' || seen.has(o.id)) o.id = ++max;
    seen.add(o.id);
  });
  // The next stamp placed must not land on an id the map already contains.
  nextObjId = Math.max(nextObjId, max + 1);
  return items;
}
// Where a stamp type belongs when nobody says otherwise. The panel asks the
// user; the generator cannot, so it uses this map. Before it existed every
// generated stamp landed on Props, which is also why Randomize produced no
// depth at all: a field, a tree and a dragon were all one flat pile.
const STAMP_BANDS_BY_TYPE = {
  // ground: the stuff a footprint sits on
  hills:'stampGround', dunes:'stampGround', mesa:'stampGround', canyon:'stampGround',
  waves:'stampGround', reef:'stampGround', beach:'stampGround', rocks:'stampGround',
  // detail: small marks read at full zoom
  tree:'stampDetail', pine:'stampDetail', hamlet:'stampDetail', tent:'stampDetail',
  ruins:'stampDetail', windmill:'stampDetail', lighthouse:'stampDetail', gate:'stampDetail',
  obelisk:'stampDetail', bridge:'stampDetail', anchor:'stampDetail', well:'stampDetail',
  // overlay: never covered
  dragon:'stampOverlay', seamonster:'stampOverlay', compass:'stampOverlay', banner:'stampOverlay',
  // regional close-scale stamps
  regional_crossroads:'stampGround', regional_farm:'stampProps',
  regional_village:'stampProps', regional_docks:'stampProps',
  regional_landmark:'stampDetail',
  // top-down city subtheme procedural stamps (M2)
  td_field_plowed:'stampGround', td_orchard:'stampGround', td_cliff_outcrop:'stampGround',
  td_boulder:'stampGround', td_pier_dock:'stampGround', td_log_raft:'stampGround',
  td_house_gable:'stampProps', td_house_thatch:'stampProps', td_house_lshape:'stampProps',
  td_sawmill:'stampProps', td_warehouse:'stampProps', td_barn:'stampProps',
  td_watchtower:'stampProps', td_villa_atrium:'stampProps', td_temple:'stampProps',
  td_fort_bastion:'stampProps', td_factory:'stampProps', td_station:'stampProps',
  td_skyscraper:'stampProps', td_suburb_house:'stampProps', td_windmill:'stampProps',
  td_log_pile:'stampProps', td_crane:'stampProps', td_barge:'stampProps',
  td_boat:'stampProps', td_bridge_wood:'stampProps', td_bridge_stone:'stampProps',
  td_bridge_steel:'stampProps', td_pine_cluster:'stampProps', td_tree_cluster:'stampProps',
  td_market_stall:'stampDetail', td_lumber_stack:'stampDetail', td_cart:'stampDetail',
  td_well:'stampDetail', td_fountain:'stampDetail',
  td_smoke_wisp:'stampOverlay',
  // Inkarnate-style relief family (M2A)
  rl_mountain_spire:'stampProps', rl_mountain_twin:'stampProps', rl_mountain_ridge:'stampProps',
  rl_mountain_broad:'stampProps', rl_mountain_crag:'stampProps',
  rl_snowpeak_horn:'stampProps', rl_snowpeak_twin:'stampProps', rl_snowpeak_ridge:'stampProps',
  rl_snowpeak_broad:'stampProps', rl_snowpeak_arrete:'stampProps',
  rl_spur_rocky:'stampProps', rl_spur_slope:'stampProps', rl_spur_knoll:'stampProps',
  rl_spur_saddle:'stampProps', rl_spur_scree:'stampProps',
  rl_hill_dome:'stampGround', rl_hill_twin:'stampGround', rl_hill_ridge:'stampGround',
  rl_hill_cluster:'stampGround', rl_hill_wooded:'stampGround',
  rl_valley_pass:'stampGround', rl_canyon_gorge:'stampGround', rl_plateau_mesa:'stampGround',
  rl_basin_hollow:'stampGround', rl_cliff_escarpment:'stampGround'
};
function defaultBandFor(type){
  const key=String(type||'').replace(/^png:/,'');
  return STAMP_BANDS_BY_TYPE[key] || 'stampProps';
}
// A map saved before bands existed has one 'objects' layer and objects with no
// band. Both need to come back somewhere sensible: the objects go to Props in
// bandOf(), and the old 'objects' row becomes the Props row, carrying its name,
// opacity, blend and filter so a hand-tuned layer is not silently reset.
function migrateStampLayers(layers){
  const legacy=layers.find(l=>l.id==='objects');
  const styled=legacy ? {name:legacy.name, visible:legacy.visible, locked:legacy.locked,
                         opacity:legacy.opacity, blend:legacy.blend, filter:legacy.filter} : {};
  const out=layers.filter(l=>l.id!=='objects');
  const missing=STAMP_BANDS.filter(b=>!out.some(l=>l.id===b.id));
  if(missing.length){
    // insert under Labels and above the paths, which is where the single
    // objects layer used to sit
    let at=out.findIndex(l=>l.id==='paths');
    if(at<0) at=out.length;
    const fresh=missing.map(b=>Object.assign(
      {id:b.id, name:b.name, kind:'objects', visible:true, locked:false, opacity:1, blend:'normal', filter:'none'},
      b.id==='stampProps' ? styled : {}));
    out.splice(at,0,...fresh);
  }
  return out;
}

// Cartographic map proportions: drives landmass geometry, scale bar defaults,
// proportional stamp sizing (relief & forests), and unobtrusive compass radius.
const MAP_SCALES = {
  island:      { scaleWidth: 120,  unit: 'km', stampMult: 1.75, compassR: 0.060, lwPlates: 7,  lwLand: 24 },
  archipelago: { scaleWidth: 450,  unit: 'km', stampMult: 1.32, compassR: 0.062, lwPlates: 22, lwLand: 26 },
  regional:    { scaleWidth: 350,  unit: 'km', stampMult: 1.48, compassR: 0.058, lwPlates: 9,  lwLand: 44 },
  continent:   { scaleWidth: 1800, unit: 'km', stampMult: 1.04, compassR: 0.066, lwPlates: 14, lwLand: 32 },
  world:       { scaleWidth: 6000, unit: 'km', stampMult: 0.78, compassR: 0.056, lwPlates: 20, lwLand: 30 }
};

// Non-destructive cartographic render modes ("draw once, choose the look later")
const RENDER_MODES = {
  vivid:     { label:'Vivid (Full color)',          filter:'none',                                               wash:null },
  ink:       { label:'Ink (Book B&W)',              filter:'grayscale(1) contrast(1.42) brightness(1.08)',       wash:'rgba(255,255,255,.14)' },
  engraved:  { label:'Engraved (Old etching)',      filter:'sepia(0.45) grayscale(0.55) contrast(1.25) brightness(0.98)', wash:'rgba(36,30,22,.08)', hatch:true },
  parchment: { label:'Parchment (Hand-tinted)',     filter:'sepia(0.62) saturate(0.78) contrast(0.96) brightness(1.02)', wash:'rgba(218,184,126,.16)' },
  atlas:     { label:'Political Atlas',             filter:'saturate(1.22) contrast(1.08) brightness(1.03)',     wash:null }
};
const ROUTE_MODES = {
  horse: { label:'Horse', miPerDay:45, color:'#9c3d12', dash:[10,6] },
  foot:  { label:'Foot',  miPerDay:24, color:'#3a5e32', dash:[4,6] },
  ship:  { label:'Ship',  miPerDay:90, color:'#1c5d82', dash:[14,6,3,6] }
};

const ATLAS_PRESETS = {
  engraved: {
    id: 'engraved',
    label: 'Engraved Parchment',
    waterTop: '#8e816b', waterBot: '#6a5d4a', waterDeep: '#45392b',
    shelfOuter: '#796c56', shelfInner: '#524535',
    rippleStyle: 'engraved',
    realmTintAlpha: 0.0,
    regionBorders: false,
    seaLanes: true,
    seaLaneColor: 'rgba(244,234,210,0.72)',
    mountainMist: false,
    riverColor: '#3d2f20',
    riverBankColor: null,
    roadColor: '#4c3a23',
    compassStyle: 'engraved',
    compassAlpha: 0.44,
    compassPos: { x: 0.65, y: 0.22, r: 0.145 },
    titleStyle: 'scroll',
    bannerPos: 'bottom-right',
    biomeBlend: 0.15,
    paperTone: '#ccb080',
    labelPalette: {
      realm: '#261a0e', city: '#281b0f', feature: '#312314', water: '#33281b',
      halo: 'rgba(226,204,164,0.82)', waterHalo: 'rgba(182,166,138,0.58)'
    }
  },
  atlas_biomes: {
    id: 'atlas_biomes',
    label: 'Biome Atlas',
    waterTop: '#5b767c', waterBot: '#465e65', waterDeep: '#32454c',
    shelfOuter: '#709096', shelfInner: '#a2c2c6',
    rippleStyle: 'halo',
    realmTintAlpha: 0.0,
    regionBorders: true,
    seaLanes: false,
    seaLaneColor: 'rgba(218,234,238,0.45)',
    mountainMist: false,
    riverColor: '#6d96a3',
    riverBankColor: 'rgba(176,204,210,0.48)',
    roadColor: '#8d7b56',
    compassStyle: 'silver',
    compassAlpha: 0.88,
    compassPos: { x: 0.10, y: 0.16, r: 0.068 },
    titleStyle: 'box',
    bannerPos: 'bottom-right',
    biomeBlend: 1.0,
    paperTone: null,
    labelPalette: {
      realm: '#f4f1e6', city: '#faf6ec', feature: '#f4f0e4', water: '#e4eef0',
      halo: 'rgba(20,28,32,0.90)', waterHalo: 'rgba(22,34,40,0.82)'
    }
  },
  illustrated: {
    id: 'illustrated',
    label: 'Illustrated Fantasy',
    waterTop: '#236e87', waterBot: '#134d68', waterDeep: '#0c2f44',
    shelfOuter: '#2c728f', shelfInner: '#4a9da8',
    rippleStyle: 'shelf',
    realmTintAlpha: 0.0,
    regionBorders: false,
    seaLanes: false,
    seaLaneColor: 'rgba(232,244,246,0.38)',
    mountainMist: true,
    riverColor: '#66b5c4',
    riverBankColor: 'rgba(216,232,208,0.68)',
    roadColor: '#e2cf8c',
    compassStyle: 'gold',
    compassAlpha: 0.94,
    compassPos: { x: 0.90, y: 0.13, r: 0.062 },
    titleStyle: 'scroll',
    bannerPos: 'top-left',
    biomeBlend: 0.85,
    paperTone: null,
    labelPalette: {
      realm: '#f8e6a6', city: '#f7ecd0', feature: '#f2e8cc', water: '#d8eef2',
      halo: 'rgba(26,20,10,0.88)', waterHalo: 'rgba(10,32,46,0.78)'
    }
  },
  continental: {
    id: 'continental',
    label: 'Macro Continental',
    waterTop: '#1d5d85', waterBot: '#123e61', waterDeep: '#0a253d',
    shelfOuter: '#2c728f', shelfInner: '#4a9da8',
    rippleStyle: 'shelf',
    realmTintAlpha: 0.0,
    regionBorders: false,
    seaLanes: false,
    seaLaneColor: 'rgba(220,238,248,0.32)',
    mountainMist: true,
    riverColor: '#5fa4c4',
    riverBankColor: 'rgba(186,214,224,0.45)',
    roadColor: '#b5a273',
    compassStyle: 'gold',
    compassAlpha: 0.78,
    compassPos: { x: 0.88, y: 0.84, r: 0.056 },
    titleStyle: 'box',
    bannerPos: 'bottom-center',
    biomeBlend: 1.0,
    paperTone: null,
    labelPalette: {
      realm: '#f4f0e4', city: '#f4f0e4', feature: '#ece8dc', water: '#d6eaf4',
      halo: 'rgba(12,24,36,0.86)', waterHalo: 'rgba(8,22,36,0.80)'
    }
  }
};

const S = {
  tool:'select', brushSize:80, stampSize:52, roadClass:'road', opacity:.85, hardness:.7, landMode:'edge', landRough:.55,
  // Stamp ids come from two catalogues: the old procedural kit ('mountain') and
  // the PNG pack ('png:mountain'). The panel only ever writes PNG ids, so this
  // default has to be one too — with the bare id the very first click on the map
  // placed the legacy vector mountain no matter which stamp was picked, because
  // nothing in the UI had written S.stamp yet.
  terrain:'grass', stamp:'png:mountain', style:'fantasy', subtheme:null, cityMeta:null, customPalette:null, renderMode:'vivid', atlasPreset:null, border:'none', mapScale:'continent',
  riverAutoFlow:false, showPrintFold:false,
  showGrid:false, showCompass:true, showTitle:false, titleStyle:'box', showLegend:false, showRegionBorders:false, aged:true,
  regionBorders:[],
  showScale:false, scaleWidth:1000, scaleUnit:'mi', scale:{width:1000,unit:'mi'},
  // E4b — where the compass sits, how big it is and which way it turns. It used
  // to be nailed to the top-right corner at a fixed radius, which measured 8.5%
  // of the sheet when the reference's is 20% — and then, when the rose was made
  // the right size, it was too big to be anywhere but the corner. A chart's rose
  // is placed by the cartographer in whatever water is empty, so these are map
  // properties, saved with the map like the title is.
  compass:{ x:0.72, y:0.66, r:0.088, rot:0, rhumb:true },
  gridShape:'square', gridSize:100, lightMode:'warm', lightStrength:.6,
  view:{scale:1, panX:0, panY:0},
  objects:[], texts:[], paths:[], lines:[], shapes:[], lore:[], routes:[], selected:null, selectedText:null,
  selectedShape:null, selectedPath:-1, selectedLine:-1, selectedLore:null,
  // Multi-selection. `selected` stays the one object the property panel edits;
  // `selectedMulti` holds two or more indices when a marquee or shift-click has
  // gathered more than one stamp. Every operation that acts on "the selection"
  // has to ask both, which is why it lives next to `selected` and not inside it.
  selectedMulti:[], marquee:null,
  activeLayer:0, layerSeq:9, hidden:false,
  // Recently used stamps, newest first: [{id:'png:mountain', size:52}].
  // `id` is the catalogue key, so an entry survives a reload and can be matched
  // against the pack; `size` is the size it was last placed at.
  recentStamps:[],
  layers:[
    {id:'light', name:'Light & Shadow', kind:'light', visible:true, locked:false, opacity:1, blend:'normal', filter:'none'},
    {id:'labels', name:'Labels', kind:'labels', visible:true, locked:false, opacity:1, blend:'normal', filter:'none'},
    {id:'stampOverlay', name:'Stamps: Overlay', kind:'objects', visible:true, locked:false, opacity:1, blend:'normal', filter:'none'},
    {id:'stampDetail', name:'Stamps: Detail', kind:'objects', visible:true, locked:false, opacity:1, blend:'normal', filter:'none'},
    {id:'stampProps', name:'Stamps: Props', kind:'objects', visible:true, locked:false, opacity:1, blend:'normal', filter:'none'},
    // Heraldry is its own band, between Props and Overlay: a coat of arms belongs
    // to the realm it sits in, so it must be above the towns and under the labels,
    // and it must be switchable off in one click when a map gets busy.
    {id:'stampHeraldry', name:'Stamps: Heraldry', kind:'objects', visible:true, locked:false, opacity:1, blend:'normal', filter:'none'},
    {id:'stampGround', name:'Stamps: Ground', kind:'objects', visible:true, locked:false, opacity:1, blend:'normal', filter:'none'},
    {id:'paths', name:'Rivers & Roads', kind:'paths', visible:true, locked:false, opacity:1, blend:'normal', filter:'none'},
    {id:'land', name:'Land & Terrain', kind:'land', visible:true, locked:false, opacity:1, blend:'normal', filter:'none'},
    {id:'water', name:'Water', kind:'water', visible:true, locked:false, opacity:1, blend:'normal', filter:'none'}
  ],
  history:[], hIndex:-1, drawing:false, lastPt:null, currentPath:null, panStart:null, spaceDown:false,
  silent:false
};
function layerById(id){ return S.layers.find(l=>l.id===id); }
function activeLayer(){ return S.layers[S.activeLayer] || S.layers[S.layers.length-1]; }
function isVisible(id){ const l=layerById(id); return !!(l && l.visible); }
// A stamp sits on one specific band layer, so "is this layer locked" has to be
// asked about that layer, not about whatever row happens to be selected. The
// old form ORed the active layer in, which meant selecting Ground locked every
// other band too — that was invisible with one objects layer and is not with
// four.
function layerLocked(id){
  const l=layerById(id);
  if(l && l.kind==='objects') return !!l.locked;
  const a=activeLayer();
  return !!(l && l.locked) || !!(a && a.kind===id && a.locked);
}

function makeCanvas(w,h,reads){
  // In a page it is a canvas element; in the plate worker an OffscreenCanvas, so
  // the same drawing code runs on both sides of the postMessage.
  if(!HAS_DOM) return new OffscreenCanvas(w,h);
  const c=document.createElement('canvas'); c.width=w; c.height=h; return c;
}
// isLand() reads pixels through landCtx on every call, and the generator calls
// it thousands of times while scattering stamps. Without willReadFrequently each
// readback pulls the canvas off the GPU, which is what made the dashboard take
// eighteen seconds to appear.
const READ_FAST={willReadFrequently:true}
/* The generated world's height field, kept after generation so the renderer can
   shade the land from the real slopes (E3). Set by generateWorld(); null for a
   map that was drawn by hand instead of generated, which is why every reader of
   this must tolerate null. */
const LW_WORLD = { height:null, heightW:0, heightH:0, seaLevel:0, biome:null, temp:null, precip:null, coastDist:null, flow:null, realm:null, lake:null, atlasPreset:null };
// Paper grain in the terrain tile (E3). Measured against the reference at each
// value; see the note in getTexCanvas. Symmetric noise, so it costs no colour.
const PAPER_GRAIN = 22;
// How much the wash pools — the tile's own tonal variation. Measured: see the
// note in getTexCanvas. 0.35 puts the dark fraction of the land on the reference.
const PAPER_WASH = 0.35;
// The wash field is shared by every tile: it is a tonal field, not a per-colour
// one, and computing it once is what keeps the eleven tiles affordable.
let washField = null, grainTable = null;
function buildWashField(N){
  const f = new Float32Array(N*N);
  const r = mulberry32(4242);
  const waves = [];
  for (let k = 0; k < 7; k++) waves.push({ fx: 0.5 + r()*3.5, fy: 0.5 + r()*3.5,
                                           ph: r()*6.283, w: 0.5 + r() });
  const wsum = waves.reduce((s, w) => s + w.w, 0);
  // sampled so the field wraps: the tile has to repeat without a seam, and a
  // non-integer number of cycles per tile would leave a visible band down one
  // edge. Each wave is snapped to a whole number of cycles before sampling.
  const snapped = waves.map(w => ({ fx: Math.round(w.fx), fy: Math.round(w.fy),
                                    ph: w.ph, w: w.w }));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const sx = x / N, sy = y / N;
    let v = 0;
    for (const w of snapped)
      v += w.w * Math.sin(sx * w.fx * 6.283 + w.ph) * Math.sin(sy * w.fy * 6.283 + w.ph * 1.7);
    f[y*N + x] = v / wsum;
  }
  return f;
}
// How hard the relief is applied to the land (E3). Measured: 0 is flat and 1 is
// embossed; the reference's relief is visible at a glance but never competes
// with the labels, so this is tuned against it, not picked by eye.
// Split into its two halves on purpose — see the note in drawRelief. The
// reference has 24.5% of its land below lum 110 and we had 4.8%; a symmetric
// wash cannot make valley shadow, so the shadow half is heavier than the light.
// E6 — 0.9 buried the land under its own shadow: measured, dropping to 0.72 took
// the sheet's median luminance from 84 to 95 without losing the slopes.
// Shadows darken, lit slopes lighten — both are needed now that the pass is
// centred (see reliefBuffer): a shadow-only pass on a neutral mask does nothing
// at all, which is the state the E6 work found this in.
let RELIEF_SHADOW = 1.0, RELIEF_LIGHT = 1.0;
// E6 — the relief buffer's amplitude is ~6 levels wide (p05..p95 = 125..131 of
// 255), so it was never drawing anything: the old `multiply` at 0.9 only darkened
// the land. GAIN stretches that sliver to full swing, BASE is where flat ground
// lands on a 0..1 multiply, and it CANNOT be 1.0: white is the identity and a
// white mask leaves the slopes nothing to say (measured: the whole relief buffer
// came out 255 and the relief disappeared). 0.90 spends 10% of the light on the
// slopes: shadowed ground goes to 0.80, lit ground to 1.0, so the relief carries
// real contrast while flat ground keeps 90% of its colour.
let RELIEF_GAIN = 9.0, RELIEF_BASE = 0.90;
// Slope multiplier for the hillshade. The field spans 0..1 across the whole
// world, so per-pixel differences are tiny and this number is large on purpose;
// it is tuned by sweep against the reference's dark fraction, not by eye.
let RELIEF_STRENGTH = 4;
// How far the shading ramp reaches either side of flat grey. Like STRENGTH this
// is a measured number (see the sweep in the E3 worklog), not a taste one.
let RELIEF_CONTRAST = 127;
let landMask, landCtx, terrainC, terrainCtx, waterC, waterCtx, tmpLand, tmpCtx, baseLand, baseCtx, lightC, lightCtx, shadeC, shadeCtx;
function allocateCanvases(){
  landMask = makeCanvas(W,H); landCtx = landMask.getContext('2d', READ_FAST);
  lightC = makeCanvas(W,H); lightCtx = lightC.getContext('2d');
  shadeC = makeCanvas(W,H); shadeCtx = shadeC.getContext('2d');
  terrainC = makeCanvas(W,H); terrainCtx = terrainC.getContext('2d');
  waterC = makeCanvas(W,H); waterCtx = waterC.getContext('2d');
  tmpLand = makeCanvas(W,H); tmpCtx = tmpLand.getContext('2d');
  baseLand = makeCanvas(W,H); baseCtx = baseLand.getContext('2d');
  landDataCache = null;
  if(typeof markPixelsDirty==='function') markPixelsDirty('all');
}
/* parchment grain for aged overlay (hand-drawn cartography trick).
   Built lazily: generating it costs a blocking few milliseconds at load, and the
   plate worker does not need it (a worker cannot transfer it, and the main thread
   ages the plate itself). */
let parchmentNoise = null;
function parchmentTexture(){
  if(parchmentNoise) return parchmentNoise;
  const c=makeCanvas(512,512), g=c.getContext('2d'); const r=mulberry32(777);
  g.fillStyle='#e8dcc0'; g.fillRect(0,0,512,512);
  for(let i=0;i<9000;i++){ g.fillStyle=r()<0.5?'rgba(120,90,50,0.08)':'rgba(255,250,230,0.08)'; g.fillRect(r()*512,r()*512,1+r()*2,1+r()*2); }
  for(let i=0;i<14;i++){ const x=r()*512,y=r()*512,rad=18+r()*60; const gr=g.createRadialGradient(x,y,0,x,y,rad); gr.addColorStop(0,'rgba(120,80,40,0.10)'); gr.addColorStop(1,'rgba(120,80,40,0)'); g.fillStyle=gr; g.beginPath(); g.arc(x,y,rad,0,7); g.fill(); }
  parchmentNoise = c;
  return c;
}
/* The parchment grain, re-normalised so its MEAN is white.
   A multiply mask that is not white on average is not a texture, it is a tint:
   measured, this sheet's mean was 229/217/189, which cost the map 4/6/11% of its
   colour. Each pixel is divided by the sheet's own mean channel and clamped, so
   light patches stay light, dark stains stay dark, and the average leaves the
   colour alone. */
let parchmentNeutralCache = null;
function parchmentNeutral(){
  if(parchmentNeutralCache) return parchmentNeutralCache;
  const src = parchmentTexture();
  const c = makeCanvas(512, 512), g = c.getContext('2d', READ_FAST);
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, 512, 512), d = img.data;
  let R = 0, G = 0, B = 0, n = 0;
  for(let i = 0; i < d.length; i += 4){ R += d[i]; G += d[i+1]; B += d[i+2]; n++; }
  // One mean for all three channels, not one per channel. Normalising each
  // channel to its own mean makes the sheet colourless on average — and then it
  // no longer SEPARATES the channels, so the sea's blue survives untouched
  // while the land's green gets pushed. Measured: per-channel normalisation left
  // the sea at 88 against the reference's 121 while the sheet's median had
  // already arrived. A single luminance mean keeps the parchment's warm bias
  // (which is the age) and lifts everything by the same factor.
  const mean = ((R + G + B) / (3 * n)) || 255;
  for(let i = 0; i < d.length; i += 4){
    d[i]   = Math.min(255, Math.round(d[i]   * 255 / mean));
    d[i+1] = Math.min(255, Math.round(d[i+1] * 255 / mean));
    d[i+2] = Math.min(255, Math.round(d[i+2] * 255 / mean));
  }
  g.putImageData(img, 0, 0);
  parchmentNeutralCache = c;
  return c;
}
function drawAgedOverlay(g){
  if(!S.aged) return;
  g.save();
  // E6 — the age has to be a TEXTURE, not a cast.
  //
  // The parchment sheet averages 229/217/189, so multiplying by it at 0.42
  // divides every channel by 0.958/0.937/0.891: the age was a permanent blue
  // cast of 11%, and it is why the sea measured 105 instead of 117 after every
  // other cause had been fixed. A multiply mask is supposed to be white on
  // average — texture around a neutral — so the sheet is normalised to that
  // mean before it goes down. The grain and the stains survive; the cast does
  // not.
  // E6 — 0.42 of a texture that still averages a shade below white cost the open
  // sea 10 levels. 0.30 keeps the paper's grain and its stains, which is what the
  // age is, and gives the colour back.
  g.globalCompositeOperation='multiply'; g.globalAlpha=0.30;
  g.drawImage(parchmentNeutral(),0,0,W,H);
  g.globalCompositeOperation='source-over'; g.globalAlpha=1;
  // sepia vignette (edges darkened by age/air)
  const vg=g.createRadialGradient(W/2,H/2,H*0.32,W/2,H/2,W*0.72);
  // E6 — a brown edge wash over a teal sea is a GREEN edge wash: it cost the
  // corners 12 levels of luminance and shifted their hue toward mud. Lighter, and
  // starting further out, so it frames the sheet without recolouring it.
  vg.addColorStop(0,'rgba(90,60,30,0)'); vg.addColorStop(1,'rgba(90,60,30,0.13)');
  g.fillStyle=vg; g.fillRect(0,0,W,H);
  /* D7 — a fold is two faces, not a pen stroke.
     The first version drew a 2 px line at alpha .14 with a 1 px cream thread
     beside it; measured across the fold at x=528, the whole mark spans 19.6
     levels of luminance in a 15 px band, which reads as somebody ruled a line on
     the paper with a biro. A real crease in a sheet has a lit side and a shaded
     side: the paper tips up toward the light on one side and down on the other,
     and the shadow is soft, 6-10 px, not a hairline.
     So: a gradient across the fold — a wide soft shadow that ramps in, a 1 px
     crease at the bottom of it, and a highlight on the near side. Width and
     strength scale with the sheet, because a fold on a 4096 px export has to be
     the same fraction of the paper as on the 1600 px preview. */
  /* The second version, after looking at the first one at 6x: a narrow symmetric
     gradient reads as a RULED LINE — a pen mark, not a fold. Paper folded once
     lies slightly convex on one side and concave on the other, so the shadow is
     WIDE and on ONE side only, with a soft lit face on the other. Asymmetric is
     the whole trick: two equal faces look like a groove pressed into the sheet,
     which is a different object. */
  const foldAt = (x) => {
    /* Measured, after two tries that read as a ruled line: the shaded side has to
       be a real ramp. At 9 px of ramp the column average fell 15 levels in four
       pixels — a ledge. The reference creases are 25-40 px of soft gradient on a
       1600 px sheet, so the ramp is now ~26 px, the crease is softened and the
       whole thing is offset so the darkest point sits a hair off the fold. */
    const half = Math.max(14, Math.round(W * 0.0165));  // ~26 px at 1600
    // the shaded face: wide, ramping in from nothing to the crease
    const shade = g.createLinearGradient(x - half, 0, x, 0);
    shade.addColorStop(0.00, 'rgba(88,58,28,0)');
    shade.addColorStop(0.35, 'rgba(86,56,27,0.018)');
    shade.addColorStop(0.68, 'rgba(82,52,25,0.045)');
    shade.addColorStop(0.88, 'rgba(76,48,22,0.075)');
    shade.addColorStop(1.00, 'rgba(68,42,19,0.10)');
    g.fillStyle = shade; g.fillRect(x - half, 0, half, H);
    // the lit face: the sheet tips up into the light just past the crease. Shorter
    // than the shadow, because the light falls off faster than the shade gathers.
    const light = g.createLinearGradient(x, 0, x + half * 0.72, 0);
    light.addColorStop(0.00, 'rgba(255,249,229,0.085)');
    light.addColorStop(0.40, 'rgba(255,249,229,0.035)');
    light.addColorStop(1.00, 'rgba(255,249,229,0)');
    g.fillStyle = light; g.fillRect(x, 0, half * 0.72, H);
    // no seam line at all: a 1 px darker hair is exactly the "biro" read this was
    // supposed to stop being. The two ramps meeting is the crease.
  };
  const _agedAtlas = (typeof activeAtlasPreset === 'function') ? activeAtlasPreset() : null;
  if(!_agedAtlas){
    foldAt(W*0.33); foldAt(W*0.66);
    // coffee ring stain
    g.strokeStyle='rgba(120,80,40,0.16)'; g.lineWidth=5;
    g.beginPath(); g.arc(W*0.82,H*0.18,34,0,7); g.stroke();
  }
  g.restore();
}

/* ---------- the ink --------------------------------------------------------
   E1d. One ink, named, instead of the literal `#2b2118` pasted into every file
   that draws a line. It is the same colour the stamps have always used, so
   naming it changes no pixel — what it changes is that the next time the ink has
   to move (and E6 already moved every other colour), there is one place to move
   it and no file can quietly disagree. `INK_RGB` is for the places that need the
   channels: rgba() strings, per-channel maths, the canvas masks. */
const INK = '#2b2118';
const INK_RGB = [43, 33, 24];
const ink = (a) => `rgba(${INK_RGB[0]},${INK_RGB[1]},${INK_RGB[2]},${a})`;

const STYLES = {
  // E6 — the palette is measured, not chosen. Against the reference sheet the
  // sea is teal, not navy: 91/136/119, luminance 121, p10-p90 92-148. Ours was
  // 49/67/63 at luminance 61 — the whole ocean sat in the bottom third of the
  // range, so the map read as a dark plate. The three water stops below were
  // pulled towards that measured teal; the deep stop is still the darkest so
  // bathymetry and the vignette have somewhere to go.
  // E7 — one more step up. With the sea's texture in place (E7) the water sits at
  // 106-110 against the reference's 121, and the remaining gap is the palette
  // itself, not a darkening pass: with the ageing overlay off it only reaches
  // 113. These stops are the measured teal, lifted.
  fantasy:{waterTop:'#9ac9bf', waterBot:'#5a9691', waterDeep:'#356a72', border:'#c9a86a', name:'Fantasy World'},
  dark:{waterTop:'#1b2f47', waterBot:'#1a140d', waterDeep:'#050b14', border:'#8a9ab0', name:'Dark Fantasy'},
  vintage:{waterTop:'#c9b98a', waterBot:'#a89468', waterDeep:'#8a7a52', border:'#5a4a2e', name:'Vintage'},
  arctic:{waterTop:'#a8d4e6', waterBot:'#6fb3d1', waterDeep:'#4a93b5', border:'#3a6a85', name:'Arctic'},
  desert:{waterTop:'#7ab5c4', waterBot:'#4a8a9e', waterDeep:'#35707f', border:'#a87a3a', name:'Desert World'},
  forest:{waterTop:'#2e6b5a', waterBot:'#1a4a3d', waterDeep:'#0f332a', border:'#c9a86a', name:'Elven Forest'}
};
/* Measured palette from the top-down hand-inked city reference (mean sat ~0.23,
   cool slate-indigo shadows vs warm ochre-parchment lit faces, NW->SE light/wind). */
const CITY_TOPDOWN_PALETTE = {
  ink: '#0c0d13', inkDeep: '#060810', inkWarm: '#27201c',
  shadowDeep: '#161a24', shadowMid: '#242730', shadowSoft: '#30333c',
  waterDeep: '#1b2134', waterMid: '#34415b', waterShallow: '#485367', waterFoam: '#515a68', waterBank: '#3f4b62',
  cliffShadow: '#161a24', cliffMid: '#2a2e38', cliffRock: '#3c4047', cliffLight: '#494e59', cliffHi: '#635d63',
  grassShadow: '#302c2a', grassMid: '#57594f', grassWarm: '#676052', grassLight: '#747155', grassHi: '#868167',
  dirtShadow: '#322b2a', dirtMid: '#4a4846', dirtWarm: '#675d4c', dirtLight: '#786f60', dirtHi: '#888168',
  woodShadow: '#3b3630', woodMid: '#58504f', woodWarm: '#746c55', woodLight: '#786e58', woodHi: '#827a64',
  roofShadow: '#262120', roofSlateDark: '#36343d', roofMid: '#595049', roofWarm: '#5f5851', roofLight: '#8a8071', roofHi: '#9f988f',
  fieldShadow: '#232429', fieldMid: '#414245', fieldWarm: '#5c5948', fieldLight: '#696767', fieldHi: '#7a7559',
  orchardShadow: '#272f27', orchardMid: '#454d43', orchardWarm: '#655d4e', orchardLight: '#656d5d', orchardHi: '#756e5c',
  pineShadow: '#181e27', pineMid: '#2c333a', pineLight: '#414a54',
  smokeDark: '#4b4d4e', smokeMid: '#5f5a52', smokeLight: '#9f988f', smokeHi: '#aaa199',
  // Subtle era accents (all restrained to harmonize with the base ink/slate look)
  eras: {
    frontier:     { roofA:'#595049', roofB:'#8a8071', roofAlt:'#5f5851', wall:'#746c55', wallLit:'#8a8071', road:'dirt',    trim:'#3b3630' },
    medieval:     { roofA:'#4a4341', roofB:'#766b5d', roofAlt:'#36343d', wall:'#6a6258', wallLit:'#877d6d', road:'cobble',  trim:'#27201c' },
    classical:    { roofA:'#744c3c', roofB:'#9c6c56', roofAlt:'#86604d', wall:'#8c8475', wallLit:'#aba191', road:'cobble',  trim:'#4a4037' },
    renaissance:  { roofA:'#784d3f', roofB:'#9e6e58', roofAlt:'#4a4d57', wall:'#8b806e', wallLit:'#a99d8a', road:'cobble',  trim:'#3b322b' },
    modern:       { roofA:'#3c3e45', roofB:'#5c5f68', roofAlt:'#6a453c', wall:'#6a5c53', wallLit:'#84766c', road:'asphalt', trim:'#262830' },
    contemporary: { roofA:'#394352', roofB:'#667385', roofAlt:'#5a626b', wall:'#666c75', wallLit:'#8f97a3', road:'asphalt', trim:'#20252e' }
  }
};
const SUBTHEMES = {
  cityTopdown: {
    id: 'cityTopdown',
    name: 'City Top-Down',
    waterTop: CITY_TOPDOWN_PALETTE.waterFoam,
    waterBot: CITY_TOPDOWN_PALETTE.waterMid,
    waterDeep: CITY_TOPDOWN_PALETTE.waterDeep,
    border: CITY_TOPDOWN_PALETTE.smokeMid,
    paper: CITY_TOPDOWN_PALETTE.shadowMid,
    ink: CITY_TOPDOWN_PALETTE.ink,
    vignette: 0.11,
    fog: 0.10
  }
};
function activeAtlasPreset(){
  return (S.atlasPreset && ATLAS_PRESETS[S.atlasPreset]) ? ATLAS_PRESETS[S.atlasPreset] : null;
}
function activeStyle(){
  const base = STYLES[S.style] || STYLES.fantasy;
  const sub = (S.subtheme && SUBTHEMES[S.subtheme]) ? SUBTHEMES[S.subtheme] : null;
  const atlas = (!sub) ? activeAtlasPreset() : null;
  let merged = base;
  if(atlas){
    merged = Object.assign({}, base, {
      waterTop: atlas.waterTop,
      waterBot: atlas.waterBot,
      waterDeep: atlas.waterDeep,
      shelfOuter: atlas.shelfOuter,
      shelfInner: atlas.shelfInner,
      rippleStyle: atlas.rippleStyle,
      atlasPreset: atlas.id
    });
  } else if(sub){
    merged = Object.assign({}, base, {
      waterTop: sub.waterTop, waterBot: sub.waterBot, waterDeep: sub.waterDeep,
      border: sub.border, subtheme: sub.id
    });
  }
  if(!S.customPalette || typeof S.customPalette !== 'object') return merged;
  return Object.assign({}, merged, S.customPalette);
}

const TERRAINS = {
  // E6 — measured against the reference's land, which averages 148/136/94 at
  // luminance 135: an olive-khaki, not a lawn green. Ours averaged 64/77/36 at
  // luminance 68. Every base below is shifted along that measured vector, and
  // the three speckles with it, because a base that moves alone leaves the
  // grain describing a colour the land no longer is.
  grass:{name:'Grassland', base:'#b3b473', speck:['#9aa062','#c8c888','#8a9455'], dot:900},
  forest:{name:'Forest Floor', base:'#7f9459', speck:['#6a8450','#98ac70','#5a7448'], dot:1100},
  sand:{name:'Sand', base:'#e8d49a', speck:['#dcc888','#f2e2b0','#cbb876'], dot:800},
  desert:{name:'Desert', base:'#d9a85e', speck:['#c9964a','#e8bc78','#b8853e'], dot:900},
  snow:{name:'Snow', base:'#f2f5f7', speck:['#dde6ec','#ffffff','#c8d6e0'], dot:500},
  rock:{name:'Rock', base:'#a8a190', speck:['#8e887c','#c0b8a6','#786f62'], dot:1000},
  tundra:{name:'Tundra', base:'#bcc4a4', speck:['#a8b292','#d0d6b8','#96a082'], dot:800},
  swamp:{name:'Swamp', base:'#8a9464', speck:['#78845a','#9ca676','#68744e'], dot:1000},
  lava:{name:'Lava', base:'#3a2a2a', speck:['#ff5a1a','#ff8a2a','#cc2a0a'], dot:700},
  shallow:{name:'Shallows', base:'#6ab5c9', speck:['#5aa5b9','#7ac5d9','#4a95a9'], dot:600},
  land:{name:'Parchment Land', base:'#e8dcc0', speck:['#dccaa8','#f2e8d0','#cbb896'], dot:700}
};
/* ---------- colour, from the palette or from the user -----------------------
   A terrain swatch is not a flat colour: it is a 160×160 grain — a base with
   three speckles at 25–75% alpha. That grain is what makes painted ground look
   laid down by hand instead of filled in. Any custom colour has to arrive with
   its own grain, or the free brush would paint a shade of poster and sit next to
   the palette like a different program.

   So a custom colour is not an exception in the painter. It is a key, like
   `grass` is a key: `custom:#8f4a20`. `getTexCanvas` derives the four colours
   the grain needs from that one, and everything downstream — paintTerrain, the
   shape textures, the worker — keeps asking for a texture by key and gets a
   texture.

   What it does NOT do is touch `TERRAINS`. A custom colour written into the
   shared table would leak into every later stroke of that terrain, into undo,
   and into the plate worker on the home screen. The palette stays 11 entries
   forever. */

// hex → {h,s,l} and back, enough for the four colours the grain needs
function hexToHsl(hex){
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex||'').trim());
  if(!m) return {h:0, s:0, l:50};
  const n = parseInt(m[1],16), r=(n>>16&255)/255, g=(n>>8&255)/255, b=(n&255)/255;
  const max=Math.max(r,g,b), min=Math.min(r,g,b), l=(max+min)/2;
  let h=0, s=0;
  if(max!==min){
    const d=max-min;
    s = l > .5 ? d/(2-max-min) : d/(max+min);
    h = max===r ? ((g-b)/d + (g<b?6:0)) : max===g ? ((b-r)/d + 2) : ((r-g)/d + 4);
    h *= 60;
  }
  return {h, s:s*100, l:l*100};
}
function hslToHex(h,s,l){
  s=Math.max(0,Math.min(100,s))/100; l=Math.max(0,Math.min(100,l))/100;
  const c=(1-Math.abs(2*l-1))*s, x=c*(1-Math.abs(((h/60)%2)-1)), m=l-c/2;
  let r=0,g=0,b=0;
  if(h<60){r=c;g=x} else if(h<120){r=x;g=c} else if(h<180){g=c;b=x}
  else if(h<240){g=x;b=c} else if(h<300){r=x;b=c} else {r=c;g=x}
  const to=v=>Math.round((v+m)*255).toString(16).padStart(2,'0');
  return '#'+to(r)+to(g)+to(b);
}
// The four colours of a custom grain, derived so they read as the same ground:
// a base a touch darker than the chosen colour (paint sits under the light), a
// paler speck, a darker speck, and one that steps around the hue circle.
function customTerrainColours(hex){
  const {h,s,l} = hexToHsl(hex);
  return {
    base:  hslToHex(h, Math.min(100, s*0.92), Math.max(8, l*0.92)),
    speck: [
      hslToHex(h, Math.min(100, s*0.85), Math.min(96, l*1.28 + 8)),
      hslToHex(h, Math.min(100, s),       Math.max(4,  l*0.62)),
      hslToHex((h+18)%360, Math.min(100, s*0.9), Math.max(6, Math.min(94, l*0.95)))
    ],
    dot: 780
  };
}

const CUSTOM_PREFIX = 'custom:';
const isCustomTerrain = key => typeof key === 'string' && key.indexOf(CUSTOM_PREFIX) === 0;
function customTerrainHex(key){ return String(key).slice(CUSTOM_PREFIX.length); }

const texCanvasCache = {};
// The tiles are 1024² now, so the cache is capped by pixels, not by count: 40
// of those is 160 MB and the free-colour brush would walk straight into it.
// Eight is enough for every terrain on screen plus a few custom colours.
const TEX_CACHE_MAX = 8;
function getTexCanvas(key){
  if(texCanvasCache[key]) return texCanvasCache[key];
  const custom = isCustomTerrain(key);
  const spec = custom ? customTerrainColours(customTerrainHex(key)) : TERRAINS[key] || TERRAINS.grass;
  // The tile is 1024, not 160. The first attempt at giving the land more texture
  // raised the specks on a 160 px tile and turned the map into wallpaper: at
  // that size the repeat is the dominant pattern on screen, and a stronger grain
  // only made the grid more obvious. The fix is not a stronger tile, it is a
  // tile large enough that the eye cannot find the seam — 1024 px is more than
  // half a map wide, so one world shows at most a few repeats, and those land
  // mostly along lines nobody looks at.
  //
  // The drawing itself is the same recipe at the same visual scale: a base, soft
  // clouds of the three tones, specks, and a dry-brush pass. Density is scaled by
  // area so the grain per screen pixel is unchanged.
  // NOT `S` — that is the application state, and a local of that name shadows
  // it for the whole function. It compiled, it ran, and every read of S.* inside
  // this scope became a property of the number 1024 (undefined), which is why
  // four rounds of tuning the grain changed nothing: the code being measured and
  // the code being edited were not the same code.
  const TILE = 1024;
  const area = (TILE*TILE)/(160*160);
  // willReadFrequently on purpose: the paper grain and the wash below both read
  // the tile back with getImageData. Without the hint the browser keeps the
  // canvas on the GPU and every readback pulls it across, which measured at
  // 7 983 ms for eleven tiles against 1 141 ms for the same recipe without the
  // readbacks. With it, the whole set is back under a second.
  const c = makeCanvas(TILE,TILE), g = c.getContext('2d', READ_FAST);
  g.fillStyle = spec.base; g.fillRect(0,0,TILE,TILE);
  const seed = custom ? parseInt(customTerrainHex(key).slice(1),16) : key.length*997+13;
  const r = mulberry32(seed);
  // the clouds: without a flat base, the ground never reads as one colour
  // The clouds are what the ground is made of, and they have to average back to
  // the base colour. The first version drew them from the speckle palette at
  // 14–32% alpha over a base they cover several times over, and pulled the whole
  // tile 30% darker — measured, grass went from (127,174,76) to (86,119,52), and
  // every painted colour came out muddy. Each cloud is now a mix of the base
  // with ONE speckle tone at moderate alpha, half of them lighter than the base,
  // so the mean lands on the base and only the spread grows.
  // Each cloud is a solid disc of a tone at low alpha, not a radial gradient.
  // A gradient whose far end is `rgba(0,0,0,0)` fades through BLACK — in canvas
  // the colour channels are interpolated even at zero alpha — so a sheet of them
  // darkens everything it touches no matter how the tones are balanced. Measured
  // three ways before finding this: grass came out (91,126,55) against a base of
  // (127,174,76), a third dark, and every custom colour painted muddy.
  //
  // Flat discs with a hard edge would band, so the edge is softened by drawing
  // each cloud twice at half alpha — still solid colour, still no black in it.
  // ONE scale, measured layer by layer: the two-radius version covered every
  // pixel about four times over and pulled the tile to (104,151,56) against a
  // base of (127,174,76), while the specks and the brush between them moved the
  // mean by nothing. So the clouds carry the tone, and they must average out —
  // each cloud is a solid disc at low alpha, half the tones above the base's
  // lightness and half below, and the pair sums to the base.
  // Coverage is what darkened the tile, not alpha. At 60 clouds of 40–140 px in a
  // 1024 tile the discs cover every pixel several times, and even at 1–4% alpha
  // they pulled grass from (127,174,76) to (106,155,60). The clouds are there to
  // break the flat base, so the count is now set so that total disc area is
  // about half the tile — one pass over half of it, not four passes over all.
  for(let i=0;i<Math.round(14*area);i++){
    const x=r()*TILE, y=r()*TILE, rad=50+r()*120;
    const tone = spec.speck[Math.floor(r()*spec.speck.length)];
    const lighter = hexToHsl(tone).l > hexToHsl(spec.base).l;
    g.fillStyle = tone;
    g.globalAlpha = lighter ? .05 + r()*.05 : .028 + r()*.028;
    g.beginPath(); g.arc(x,y,rad,0,7); g.fill();
  }
  g.globalAlpha=1;
  // the specks, at the same density per unit area as before, with the top of the
  // alpha range raised: the old ones stopped at 75% and read as stains
  // Grain, not confetti: individually visible specks read as debris scattered on
  // the ground. The hand-painted reference has no single speck you can point at —
  // it has a density. So: four times as many, each a third the alpha, half the
  // size. The eye integrates them into texture instead of counting them.
  // Grain is drawn around the base, not only on top of it. The first version
  // laid 33 thousand dark specks over the base at 9–29% alpha; where they
  // overlap the alpha compounds and the ground darkens. Measured: `grass` came
  // out at (87,122,52) against a base of (127,174,76) — a third darker, and the
  // free colour of `custom:#c03020` painted as brown. Half the specks are now
  // LIGHTER than the base and half darker, so the layer's mean stays on the
  // base colour while its spread grows — which is what grain is.
  const light = spec.speck.filter(c => hexToHsl(c).l > hexToHsl(spec.base).l);
  const dark  = spec.speck.filter(c => hexToHsl(c).l <= hexToHsl(spec.base).l);
  const pick = () => {
    const set = (r() < 0.5 ? light : dark);
    return (set.length ? set : spec.speck)[Math.floor(r() * (set.length || spec.speck.length))];
  };
  for(let i=0;i<Math.round(spec.dot*area*4.5);i++){
    g.fillStyle = pick();
    g.globalAlpha = .09 + r()*.20;
    const sz = .8 + r()*2.2;
    g.fillRect(r()*TILE, r()*TILE, sz, sz);
  }
  g.globalAlpha=1;
  // the dry brush: short strokes, which is the texture a hand leaves and a
  // noise field does not
  for(let i=0;i<Math.round(520*area);i++){
    const x=r()*TILE, y=r()*TILE, len=2+r()*7;
    g.strokeStyle = spec.speck[Math.floor(r()*spec.speck.length)];
    g.globalAlpha = .05 + r()*.09; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x,y); g.lineTo(x+len*(r()-.3), y+(r()-.5)*2); g.stroke();
  }
  g.globalAlpha=1;
  // ---- paper grain (E3): the measured deficit -----------------------------
  // Compared against the reference by detail scale, this tile was 5.8x short in
  // the 1-2 px band: gradient 1.91 against 11.12. Nothing else was close — the
  // 17-48 px band was already 0.90 against 1.22, so the shape of the map was
  // never the problem. What the reference has that a painted-by-code tile does
  // not is a per-pixel variation: the tooth of the paper showing through thin
  // paint, which is exactly a 1-2 px signal.
  //
  // It costs one pass over the tile's pixels, and it is the cheapest thing in
  // this function by a wide margin: 11 tiles at grain 22 measured ~60-90 ms,
  // against ~150 ms for the strokes that add less than a third as much detail.
  // The mean is untouched by construction (the noise is symmetric), so the
  // palette does not move — measured: luminance 143 before and after, and the
  // grass colour still (115,161,65).
  //
  // The value is measured, not chosen: the sweep ran 8, 14, 18, 20, 22, 24, 26
  // and 11.12 sits at 22 (11.58). 20 is a little short (10.55), 26 overshoots
  // into noise (13.64).
  // ---- wash variation (E3): the tonal range was in the paint, not the light
  // Measured against the reference in a way that separates palette from contrast
  // — every value divided by the median of the land — the reference has 23.1% of
  // its land below 0.8x its own median and 35.6% below 0.9x; we had 14.2% and
  // 27.9%. The gap did not close when the hillshade was added, and the reason is
  // arithmetic: a multiply can only darken a pixel towards black, it cannot make
  // the PAINT vary. A watercolour varies because the wash itself pools darker and
  // lighter, so the variation has to exist in the tile.
  //
  // Seven low-frequency waves (-1..1, sum of sines at 0.5-4 cycles per tile), each
  // pixel multiplied by 1 + v*amp. At amp 0.35 the dark fraction matches the
  // reference at 12.8% against 13.3%, and it costs one pass over the tile with no
  // per-pixel noise — cheaper than the paper grain above it.
  {
    // The wash is a field, not a formula per pixel. Evaluating four sines for
    // each of a million pixels cost 700 ms per tile — 7.7 s for the eleven the
    // palette needs, which is the whole boot budget for two seconds of texture.
    // The field is the same shape either way, so it is computed once at 256x256
    // and sampled: a fraction of the work, the identical picture.
    const FIELD = 256;
    if (!washField) washField = buildWashField(FIELD);
    // A pre-computed table of the grain, so the inner loop does no PRNG at all:
    // calling r() four million times was a third of what was left after the
    // sines went. 64k entries, cycled with a per-tile offset, is indistinguishable
    // from fresh noise at this amplitude and costs nothing.
    if (!grainTable) {
      const gr = mulberry32(91);
      grainTable = new Int8Array(65536);
      for (let i = 0; i < grainTable.length; i++) grainTable[i] = (gr() - .5) * 2 * 127;
    }
    const img = g.getImageData(0,0,TILE,TILE), d = img.data;
    const amp = PAPER_WASH, grain = PAPER_GRAIN / 127;
    // The wash field is 256 wide and the tile is 1024, so each field cell covers
    // four tile pixels; the index is built per row and the row offset once.
    const cols = new Int32Array(TILE);
    for (let x = 0; x < TILE; x++) cols[x] = (x * FIELD / TILE) | 0;
    let gt = (Math.floor(r() * 65536)) | 0;
    for (let y = 0; y < TILE; y++) {
      const rowBase = ((y * FIELD / TILE) | 0) * FIELD;
      let i = y * TILE * 4;
      for (let x = 0; x < TILE; x++, i += 4) {
        if (++gt >= 65536) gt = 0;
        const n = grainTable[gt] * grain;
        const m = 1 + washField[rowBase + cols[x]] * amp;
        d[i]   = d[i]   * m + n;
        d[i+1] = d[i+1] * m + n;
        d[i+2] = d[i+2] * m + n;
      }
    }
    g.putImageData(img,0,0);
  }
  // A drag across the colour wheel asks for a texture per hue step. Cap the
  // cache by dropping the oldest key (object insertion order is stable here).
  const keys = Object.keys(texCanvasCache);
  if(keys.length >= TEX_CACHE_MAX) delete texCanvasCache[keys[0]];
  texCanvasCache[key]=c; return c;
}
function patternFor(g, key){ return g.createPattern(getTexCanvas(key),'repeat'); }

