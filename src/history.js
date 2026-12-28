/* RealmForge — history
   Undo and redo.
   Spliced into index.html by tools/build.py; do not edit the built file. */

/* ---------- history ---------- */
// Pixel layers (landMask, terrainC, lightC, shadeC) are expensive to encode to
// PNG data URLs (~80-180 ms per push) and never change during stamp/label/road/
// frame edits. Track a monotonic version per pixel buffer and cache its PNG URL
// by version so non-pixel actions push & undo/redo in <2 ms synchronously.
var _pixVer = { land: 1, terrain: 1, light: 1, shade: 1 };
var _pixSeq = { land: 1, terrain: 1, light: 1, shade: 1 };
var _landMaskAppliedVer = 1;
var _pixCache = { land: new Map(), terrain: new Map(), light: new Map(), shade: new Map() };
var _pixStats = { encodes: 0, hits: 0, fastRestores: 0, pixelRestores: 0 };
var _restoreSeq = 0;
var _lastHeightSrc = null;
var _lastHeightRev = -1;
var _lastHeightSnap = null;

function _heightSnapshot(){
  if(typeof LW_WORLD === 'undefined' || !LW_WORLD) return null;
  const h = LW_WORLD.height;
  if(!h || !h.length){
    _lastHeightSrc = null; _lastHeightRev = -1; _lastHeightSnap = null;
    return { height: null, heightW: 0, heightH: 0, seaLevel: LW_WORLD.seaLevel };
  }
  const rev = (typeof h.__rfRev === 'number') ? h.__rfRev : 0;
  const hw = LW_WORLD.heightW || 0;
  const hh = LW_WORLD.heightH || 0;
  const sea = LW_WORLD.seaLevel;
  if(_lastHeightSnap && _lastHeightSrc === h && _lastHeightRev === rev &&
     _lastHeightSnap.heightW === hw && _lastHeightSnap.heightH === hh &&
     _lastHeightSnap.seaLevel === sea){
    return _lastHeightSnap;
  }
  const copy = new Float32Array(h);
  _lastHeightSrc = h;
  _lastHeightRev = rev;
  _lastHeightSnap = { height: copy, heightW: hw, heightH: hh, seaLevel: sea };
  return _lastHeightSnap;
}

function markPixelsDirty(which){
  if(!_pixVer) return;
  if(!which || which === 'all'){
    _pixVer.land = ++_pixSeq.land;
    _pixVer.terrain = ++_pixSeq.terrain;
    _pixVer.light = ++_pixSeq.light;
    _pixVer.shade = ++_pixSeq.shade;
    _landMaskAppliedVer++;
    if(typeof invalidateRelief === 'function') invalidateRelief();
    return;
  }
  if(Array.isArray(which)){
    let landDirty = false;
    which.forEach(k => {
      if(_pixVer[k] !== undefined) _pixVer[k] = ++_pixSeq[k];
      if(k === 'land') landDirty = true;
    });
    if(landDirty){
      _landMaskAppliedVer++;
      if(typeof invalidateRelief === 'function') invalidateRelief(true);
    }
    return;
  }
  if(_pixVer[which] !== undefined) _pixVer[which] = ++_pixSeq[which];
  if(which === 'land'){
    _landMaskAppliedVer++;
    if(typeof invalidateRelief === 'function') invalidateRelief(true);
  }
}
function _pixelUrl(key, cv){
  if(!cv) return null;
  const v = _pixVer[key];
  const cache = _pixCache[key];
  if(cache.has(v)){ _pixStats.hits++; return cache.get(v); }
  const url = cv.toDataURL('image/png');
  _pixStats.encodes++;
  cache.set(v, url);
  if(cache.size > 48){
    const keep = new Set([v]);
    if(typeof S !== 'undefined' && Array.isArray(S.history)){
      S.history.forEach(e => { if(e && typeof e === 'object' && e.ver && e.ver[key] != null) keep.add(e.ver[key]); });
    }
    for(const oldV of cache.keys()){
      if(!keep.has(oldV)) cache.delete(oldV);
      if(cache.size <= 44) break;
    }
  }
  return url;
}
function historyStats(){
  return {
    encodes: _pixStats.encodes,
    hits: _pixStats.hits,
    fastRestores: _pixStats.fastRestores,
    pixelRestores: _pixStats.pixelRestores,
    ver: { ..._pixVer },
    seq: { ..._pixSeq }
  };
}
function _statePayload(){
  return {
    objects: S.objects, texts: S.texts, paths: S.paths, lines: S.lines, shapes: S.shapes,
    lore: S.lore || [], routes: S.routes || [],
    style: S.style, subtheme: S.subtheme || null,
    cityMeta: S.cityMeta ? Object.assign({}, S.cityMeta) : null,
    renderMode: S.renderMode || 'vivid',
    atlasPreset: S.atlasPreset || null,
    titleStyle: S.titleStyle || 'box',
    showLegend: !!S.showLegend,
    showRegionBorders: !!S.showRegionBorders,
    regionBorders: Array.isArray(S.regionBorders) ? S.regionBorders : [],
    customPalette: S.customPalette ? Object.assign({}, S.customPalette) : null,
    // The colour in the hand. It was never saved: reopening a map put the brush
    // back on grass even if you had been painting lava. With a custom colour it
    // would be worse — the colour would be gone and nothing would say so.
    //
    // NOT called `terrain`: this snapshot already has a `terrain` field and it
    // holds the painted layer's image. Writing the key there replaced a data URL
    // with the word "grass", and loading the map threw the painting away —
    // `image.src = 'grass'` failed silently and the layer came back empty.
    terrainKey: S.terrain,
    layers: S.layers, activeLayer: S.activeLayer,
    stampBand: S.stampBand || null,
    recentStamps: S.recentStamps || [],
    grid: { show: S.showGrid, shape: S.gridShape, size: S.gridSize },
    frame: { compass: S.showCompass, title: S.showTitle, titleStyle: S.titleStyle || 'box', legend: !!S.showLegend, regionBorders: !!S.showRegionBorders, aged: S.aged, border: S.border, style: typeof frameStyle === 'function' ? frameStyle() : (S.frame || S.border || 'none'), compassState: S.compass },
    scale: { show: !!S.showScale, width: Number(S.scaleWidth) || 1000, unit: S.scaleUnit || 'mi' },
    mapName: (typeof document !== 'undefined' && document.getElementById('mapName')) ? document.getElementById('mapName').value : undefined
  };
}
function snapshot(){
  const out = Object.assign({
    land: _pixelUrl('land', landMask),
    terrain: _pixelUrl('terrain', terrainC),
    light: _pixelUrl('light', lightC),
    shade: _pixelUrl('shade', shadeC)
  }, _statePayload());
  if(typeof customSprites !== 'undefined'){
    const list = Object.values(customSprites);
    if(list.length) out.customSprites = list;
  }
  return JSON.stringify(out);
}
function _historyEntry(){
  return {
    __rfHist: 1,
    ver: { land: _pixVer.land, terrain: _pixVer.terrain, light: _pixVer.light, shade: _pixVer.shade },
    pixels: {
      land: _pixelUrl('land', landMask),
      terrain: _pixelUrl('terrain', terrainC),
      light: _pixelUrl('light', lightC),
      shade: _pixelUrl('shade', shadeC)
    },
    worldHeight: _heightSnapshot(),
    state: JSON.parse(JSON.stringify(_statePayload()))
  };
}
function pushHistory(){
  if(S.silent) return;
  S.history = S.history.slice(0, S.hIndex + 1);
  S.history.push(_historyEntry());
  if(S.history.length > 40) S.history.shift();
  S.hIndex = S.history.length - 1;
}

/* pushHistoryReplace — push, but drop the entry this gesture already pushed.
 *
 * Two behaviours need opposite things from the history and both are right:
 *
 *   - a Place: many stroke must be ONE undo step (undoing a drawn forest should
 *     not take forty presses);
 *   - but every stamp must still leave a history entry behind it, because a
 *     one-finger drag on a phone is a pan, and the pan calls undoGestureStart(),
 *     which restores the snapshot taken at touch-down. With no entry from the
 *     stamp, that snapshot predates it and the pan silently deletes the stamp.
 *     Measured: "1 before -> 0 after", on every run.
 *
 * Skipping the push during a stroke satisfies the first and breaks the second.
 * Replacing does both: the entry is always there, and every push inside the same
 * stroke overwrites the previous one, so the stroke collapses to a single step
 * with the LAST state of the run — which is the state you want back. */
function pushHistoryReplace(){
  if(S.silent) return;
  /* Only pop an entry this stroke pushed. Without the mark it popped the entry
     that existed BEFORE the stroke — the user's last real action — and a drag of
     seven stamps measured 0 history entries, so the stroke was not undoable at
     all. `S._strokeMark` is set to the history index at the first stamp of a run. */
  if(typeof S._strokeMark === 'number' && S.hIndex > S._strokeMark && S.hIndex === S.history.length - 1)
    S.history.pop();
  pushHistory();
}
function restore(snap){
  if(typeof cancelScheduledRender === 'function') cancelScheduledRender();
  const isHist = !!(snap && typeof snap === 'object' && snap.__rfHist);
  const d = isHist ? JSON.parse(JSON.stringify(snap.state)) : JSON.parse(snap);
  const pix = isHist ? snap.pixels : { land: d.land, terrain: d.terrain, light: d.light, shade: d.shade };
  const seq = ++_restoreSeq;

  const needLand    = !isHist || snap.ver.land !== _pixVer.land;
  const needTerrain = !isHist || snap.ver.terrain !== _pixVer.terrain;
  const needLight   = !isHist || snap.ver.light !== _pixVer.light;
  const needShade   = !isHist || snap.ver.shade !== _pixVer.shade;

  let pending = 0;
  let landChanged = false;
  const repaintWaterAndShelf = () => {
    if(typeof paintWater === 'function') paintWater();
    if(typeof paintShelf === 'function') paintShelf();
  };
  const onLayerDone = () => {
    pending--;
    if(pending <= 0 && seq === _restoreSeq){
      if(landChanged){
        landDataCache = null;
        refreshLandCache();
        repaintWaterAndShelf();
      }
      render();
    }
  };
  const loadLayer = (key, targetCtx, url, isLandLayer) => {
    if(!targetCtx) return;
    if(isHist){
      _pixVer[key] = snap.ver[key];
      if(url) _pixCache[key].set(_pixVer[key], url);
    } else {
      _pixVer[key] = ++_pixSeq[key];
      if(url) _pixCache[key].set(_pixVer[key], url);
    }
    if(!url){
      targetCtx.clearRect(0, 0, W, H);
      if(isLandLayer){
        landChanged = true;
        _landMaskAppliedVer++;
        if(typeof invalidateRelief === 'function') invalidateRelief(true);
      }
      return;
    }
    pending++;
    if(isLandLayer) landChanged = true;
    const im = new Image();
    im.onload = () => {
      if(seq !== _restoreSeq) return;
      targetCtx.clearRect(0, 0, W, H);
      targetCtx.drawImage(im, 0, 0);
      if(isLandLayer){
        _landMaskAppliedVer++;
        if(typeof invalidateRelief === 'function') invalidateRelief(true);
      }
      onLayerDone();
    };
    im.onerror = () => { if(seq === _restoreSeq) onLayerDone(); };
    im.src = url;
  };

  if(needLand) loadLayer('land', landCtx, pix.land, true);
  if(needTerrain) loadLayer('terrain', terrainCtx, pix.terrain, false);
  if(needLight) loadLayer('light', lightCtx, pix.light, false);
  if(needShade) loadLayer('shade', shadeCtx, pix.shade, false);

  if(isHist && snap.worldHeight && typeof LW_WORLD !== 'undefined' && LW_WORLD){
    const wh = snap.worldHeight;
    const hChanged = (wh !== _lastHeightSnap) ||
      (wh.height && LW_WORLD.height !== _lastHeightSrc) ||
      (!!wh.height !== !!(LW_WORLD.height && LW_WORLD.height.length)) ||
      (wh.heightW !== (LW_WORLD.heightW || 0)) ||
      (wh.heightH !== (LW_WORLD.heightH || 0)) ||
      (wh.seaLevel !== undefined && wh.seaLevel !== LW_WORLD.seaLevel);
    if(hChanged){
      if(wh.height && wh.height.length){
        LW_WORLD.height = new Float32Array(wh.height);
        LW_WORLD.heightW = wh.heightW;
        LW_WORLD.heightH = wh.heightH;
        if(wh.seaLevel !== undefined) LW_WORLD.seaLevel = wh.seaLevel;
        _lastHeightSrc = LW_WORLD.height;
        _lastHeightRev = 0;
        _lastHeightSnap = wh;
      } else {
        LW_WORLD.height = null;
        LW_WORLD.heightW = 0;
        LW_WORLD.heightH = 0;
        if(wh.seaLevel !== undefined) LW_WORLD.seaLevel = wh.seaLevel;
        _lastHeightSrc = null; _lastHeightRev = -1; _lastHeightSnap = null;
      }
      if(typeof invalidateRelief === 'function') invalidateRelief();
    }
  }

  const prevStyle = S.style;
  const prevSubtheme = S.subtheme || null;
  const prevAtlas = S.atlasPreset || null;
  const prevPaletteKey = S.customPalette ? JSON.stringify(S.customPalette) : '';
  S.objects = d.objects; S.texts = d.texts; S.paths = d.paths; S.lines = d.lines || []; S.shapes = d.shapes || []; S.style = d.style;
  S.subtheme = (typeof d.subtheme === 'string' && typeof SUBTHEMES !== 'undefined' && SUBTHEMES[d.subtheme]) ? d.subtheme : null;
  S.cityMeta = (d.cityMeta && typeof d.cityMeta === 'object') ? Object.assign({}, d.cityMeta) : null;
  S.lore = Array.isArray(d.lore) ? d.lore : [];
  S.routes = Array.isArray(d.routes) ? d.routes : [];
  S.renderMode = (typeof d.renderMode === 'string' && typeof RENDER_MODES !== 'undefined' && RENDER_MODES[d.renderMode]) ? d.renderMode : 'vivid';
  S.atlasPreset = (typeof d.atlasPreset === 'string' && typeof ATLAS_PRESETS !== 'undefined' && ATLAS_PRESETS[d.atlasPreset]) ? d.atlasPreset : null;
  if(typeof LW_WORLD !== 'undefined' && LW_WORLD) LW_WORLD.atlasPreset = S.atlasPreset;
  if(typeof d.titleStyle === 'string') S.titleStyle = d.titleStyle;
  if(typeof d.showLegend === 'boolean') S.showLegend = d.showLegend;
  if(typeof d.showRegionBorders === 'boolean') S.showRegionBorders = d.showRegionBorders;
  if(Array.isArray(d.regionBorders)) S.regionBorders = d.regionBorders;
  const rmEl = document.getElementById('renderModeSelect');
  if(rmEl) rmEl.value = S.renderMode;
  if(S.selectedLore && !S.lore.some(e => e.id === S.selectedLore)) S.selectedLore = S.lore[0] ? S.lore[0].id : null;
  if(typeof buildLorePanel === 'function') buildLorePanel();
  S.customPalette = (d.customPalette && typeof d.customPalette === 'object') ? Object.assign({}, d.customPalette) : null;
  const nextPaletteKey = S.customPalette ? JSON.stringify(S.customPalette) : '';
  const waterStyleChanged = prevStyle !== S.style || prevSubtheme !== S.subtheme || prevAtlas !== (S.atlasPreset || null) || prevPaletteKey !== nextPaletteKey;
  if(Array.isArray(d.customSprites) && d.customSprites.length && typeof registerCustomSprite === 'function'){
    Promise.all(d.customSprites.map(cs => registerCustomSprite(cs))).then(() => {
      if(typeof buildSpriteCatSelect === 'function') buildSpriteCatSelect(true);
      if(typeof buildSpriteGrid === 'function') buildSpriteGrid();
      render();
    });
  }
  // Maps saved before objects had ids carry none, and two objects sharing an id
  // is worse than none: `objById` would return the wrong stamp and the panel
  // would edit it. Fill what is missing, and push `nextObjId` past the highest
  // number seen so a restored map cannot mint an id it already uses.
  adoptIds(S.objects);
  if(d.layers && Array.isArray(d.layers) && d.layers.length) {
    S.layers = d.layers;
    // older saves predate the light layer
    if(!S.layers.some(l => l.kind === 'light'))
      S.layers.unshift({id:'light',name:'Light & Shadow',kind:'light',visible:true,locked:false,opacity:1,blend:'normal',filter:'none'});
    // older saves also predate the four stamp bands: one 'objects' layer, and
    // objects with no band at all. Both are lifted here so a saved map opens
    // intact instead of losing its stamps to an invisible layer.
    S.layers = migrateStampLayers(S.layers);
  }
  if(d.stampBand && STAMP_BAND_IDS.includes(d.stampBand)) S.stampBand = d.stampBand;
  // `d.terrain` is the painted layer's image; the brush colour is `d.terrainKey`.
  // A save from before the free colour has no key at all, and keeps whatever
  // colour the brush was holding.
  if(typeof d.terrainKey === 'string' &&
     (TERRAINS[d.terrainKey] || (typeof isCustomTerrain === 'function' && isCustomTerrain(d.terrainKey)))){
    S.terrain = d.terrainKey;
    if(typeof syncCustomTerrain === 'function') syncCustomTerrain();
  }
  if(Array.isArray(d.recentStamps)) S.recentStamps = d.recentStamps.filter(r => r && r.id).slice(0, 8);
  if(d.grid){ S.showGrid = !!d.grid.show; S.gridShape = d.grid.shape || 'square'; S.gridSize = d.grid.size || 100;
    const gs = document.getElementById('gridShape'), gz = document.getElementById('gridSize'), gv = document.getElementById('gridSizeVal');
    if(gs) gs.value = S.gridShape; if(gz) gz.value = S.gridSize; if(gv) gv.textContent = S.gridSize;
    const cg = document.getElementById('showGrid'); if(cg) cg.checked = S.showGrid; }
  if(d.frame){
    S.showCompass = d.frame.compass !== false; S.showTitle = !!d.frame.title; S.aged = d.frame.aged !== false;
    if(typeof d.frame.titleStyle === 'string') S.titleStyle = d.frame.titleStyle;
    if(typeof d.frame.legend === 'boolean') S.showLegend = d.frame.legend;
    if(typeof d.frame.regionBorders === 'boolean') S.showRegionBorders = d.frame.regionBorders;
    if(typeof d.frame.border === 'string') S.border = d.frame.border;
    if(typeof d.frame.style === 'string') S.frame = d.frame.style;
    else if(typeof d.frame.border === 'string') S.frame = d.frame.border === 'thin' ? 'ink' : d.frame.border === 'gold' ? 'gold' : 'none';
    if(d.frame.compassState && typeof d.frame.compassState === 'object') S.compass = Object.assign({}, d.frame.compassState);
  }
  if(d.scale && typeof d.scale === 'object'){
    S.showScale = !!d.scale.show;
    if(Number(d.scale.width) >= 10){
      S.scaleWidth = Number(d.scale.width);
      if(S.scale && typeof S.scale === 'object') S.scale.width = S.scaleWidth;
    }
    if(['mi','km','leagues'].includes(d.scale.unit)) S.scaleUnit = d.scale.unit;
  }
  if(typeof d.mapName === 'string'){
    const mn = document.getElementById('mapName');
    if(mn && d.mapName.trim()) mn.value = d.mapName;
  }
  if(S.selected != null && !S.objects[S.selected]) S.selected = null;
  if(S.selectedText != null && !S.texts[S.selectedText]) S.selectedText = null;
  if(typeof syncFrameUI === 'function') syncFrameUI();
  if(typeof syncSelectionUI === 'function') syncSelectionUI();
  if(typeof d.activeLayer === 'number') S.activeLayer = Math.min(d.activeLayer, S.layers.length - 1);
  document.getElementById('styleSelect').value = d.style;
  const subEl = document.getElementById('subthemeSelect');
  if(subEl) subEl.value = S.subtheme || '';
  if(prevSubtheme !== S.subtheme && typeof syncStampScopeToMap === 'function') syncStampScopeToMap();
  const waterNeedsPaint = waterStyleChanged || !waterC || waterC.width !== W || waterC.height !== H ||
    (typeof waterCtx !== 'undefined' && waterCtx && waterCtx.getImageData(0, 0, 1, 1).data[3] === 0);
  if(waterNeedsPaint && pending === 0 && !landChanged) repaintWaterAndShelf();
  else if(waterNeedsPaint && pending > 0) landChanged = true;
  buildLayers();
  if(typeof buildObjectList === 'function') buildObjectList();
  if(pending === 0){
    _pixStats.fastRestores++;
    if(landChanged){
      landDataCache = null;
      refreshLandCache();
      repaintWaterAndShelf();
    }
    render();
  } else {
    _pixStats.pixelRestores++;
  }
}
function undo(){ if(S.hIndex > 0){ S.hIndex--; restore(S.history[S.hIndex]); } }
function redo(){ if(S.hIndex < S.history.length - 1){ S.hIndex++; restore(S.history[S.hIndex]); } }


/* ---------- autosave ---------- */
// Losing a map because a tab closed is the worst possible failure in an editor,
// so the working state is written to localStorage on a timer rather than only
// when the user remembers to press Save. Three details matter:
//
//   * it writes the *current* state, not a history entry, so it never grows
//   * it is throttled: snapshot() serialises two PNG data URLs and is not cheap
//   * it degrades quietly when the quota is full, because a full disk must not
//     interrupt drawing
const AUTOSAVE_KEY  = 'realmforge-autosave';
const AUTOSAVE_MS   = 20000;
const AUTOSAVE_WARN = 4.5e6;      // ~4.5 MB of JSON: past this, browsers get fussy
let autosaveTimer = null;
let autosaveLast  = 0;

function autosaveWrite(force){
  if(document.getElementById('editor').hidden) return false;
  /* A world that is still being placed is not a draft.
     generateWorld() holds a generated world off the screen until the stamp art
     it will draw is in memory (generator.js) — 300 ms on a warm page, more on a
     cold one. autosaveStart() runs before that, so the 5 s tick could serialise
     the EMPTY map and store it as the draft; measured: open a card, and a draft
     of a blank map appeared a second before the world did. Anything that reads
     the draft then (offerAutosave, the Discard test, a crash) sees the blank.
     One condition fixes it at the source: no world is pending, no draft. */
  if(typeof worldPending === 'function' && worldPending()) return false;
  /* A blank map never overwrites a draft that has content.
     This is the defect the autosave suite caught, and it is older than the
     asynchronous generator: open a card, and before the card's world is placed
     the 5 s tick serialises an EMPTY map over the person's 4 MB draft. The
     measured sequence was 3970496 bytes of real map, then one tick, then 188152
     bytes of nothing — and the restore offered afterwards restored the blank.
     The pending-world guard above is not enough on its own: it covers the wait
     for the stamp art, but the card's generateWorld does not start until that
     wait is over, so there is a window where nothing is pending and nothing has
     been placed either. A draft is worth keeping until something replaces it. */
  /* This guard holds even when force is true, and that is the point: force means
     "do not wait for the 20 s", not "may destroy a real draft with an empty one".
     The first version exempted force, and the autosave suite caught what that
     allows — the suite forces a write just before Randomize, the generated world
     has not landed yet, and the forced write stored the blank map over 4 MB of
     real map (measured: 4108135 bytes became 188152). A person pressing Ctrl+S on
     an empty map after a card opens would have done the same thing by accident. */
  const info = (typeof autosaveInfo === 'function') ? autosaveInfo() : null;
  const bare = (typeof S !== 'undefined') && S.objects && S.objects.length === 0
    && S.texts && S.texts.length === 0 && S.paths && S.paths.length === 0;
  /* The threshold is not 250 000 any more. A blank map serialises to about
     188 KB — under the old line — so a blank of that size could still replace a
     real draft of 200 KB. Compare CONTENT, not bytes: any non-empty draft is
     worth more than an empty one. */
  if(bare && info && info.size > 0) return false;
  const now = Date.now();
  if(!force && now - autosaveLast < AUTOSAVE_MS) return false;
  autosaveLast = now;
  try{
    const payload = JSON.stringify({
      name: document.getElementById('mapName').value,
      snap: snapshot(),
      at: now
    });
    if(payload.length > AUTOSAVE_WARN){
      localStorage.removeItem(AUTOSAVE_KEY);
      return false;
    }
    // Never let the draft push out the user's explicit save.
    try{
      const saved = localStorage.getItem('realmforge-save');
      if(saved && payload.length + saved.length > AUTOSAVE_WARN) return false;
    }catch(_){}
    localStorage.setItem(AUTOSAVE_KEY, payload);
    return true;
  }catch(e){
    // quota exceeded, private mode, whatever: drawing continues
    try{ localStorage.removeItem(AUTOSAVE_KEY); }catch(_){}
    return false;
  }
}

function autosaveStart(){
  if(autosaveTimer) clearInterval(autosaveTimer);
  autosaveTimer = setInterval(()=>{
    if(autosaveWrite(false)) autosaveTick();
  }, 5000);
}

function autosaveTick(){
  const el = document.getElementById('autosaveDot');
  if(!el) return;
  el.classList.add('flash');
  setTimeout(()=>el.classList.remove('flash'), 900);
}

function autosaveInfo(){
  try{
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if(!raw) return null;
    const d = JSON.parse(raw);
    return { name:d.name, at:d.at, size:raw.length };
  }catch(e){ return null; }
}

function autosaveRestore(){
  const info = autosaveInfo();
  if(!info){ toast(t('toast.k.no_autosave_draft_to_restore')); return; }
  try{
    const d = JSON.parse(localStorage.getItem(AUTOSAVE_KEY));
    document.getElementById('mapName').value = d.name || 'Untitled Realm';
    restore(d.snap);
    landDataCache = null; refreshLandCache();
    pushHistory();
    toast(t('toast.k.autosave_restored_from') + new Date(d.at).toLocaleTimeString());
  }catch(e){ toast(t('toast.k.autosave_unreadable')); }
}

function autosaveClear(){
  try{ localStorage.removeItem(AUTOSAVE_KEY); }catch(e){}
}
