/* RealmForge — Hand-painted Watercolour Relief Stamps (24 variants)
   --------------------------------------------------------------------
   Replaces the legacy vector/pixel-art relief placers with 24 antique
   watercolour + dark-brown ink PNG stamps in sprites/ai/rl_*.png, matching
   the original hand-painted RealmForge map pack.

   Categories (24 IDs):
   - Mountains (5):          rl_mountain_spire, rl_mountain_twin, rl_mountain_ridge, rl_mountain_broad, rl_mountain_crag
   - Snowpeaks (5):          rl_snowpeak_horn, rl_snowpeak_twin, rl_snowpeak_ridge, rl_snowpeak_broad, rl_snowpeak_arrete
   - Hills (5):              rl_hill_dome, rl_hill_twin, rl_hill_ridge, rl_hill_cluster, rl_hill_wooded
   - Foothills / Spurs (5):  rl_spur_rocky, rl_spur_slope, rl_spur_knoll, rl_spur_saddle, rl_spur_scree
   - Depressions / Landforms (4): rl_canyon_gorge, rl_plateau_mesa, rl_basin_hollow, rl_cliff_escarpment

   Features:
   - Lazy loading from sprites/ai/<id>.png (zero Home requests before open)
   - ensureReliefStamps() helper awaited by World Generator / Living World
   - Smooth high-quality compositing (imageSmoothingEnabled = true, 'high')
   - Subtle theme/biome tinting via canvas filter, preserving original watercolour
   - Mirror support via horizontal flip around center
   - Preserves all 7 legacy global exports for full engine & test compatibility
   Spliced into index.html by tools/build.py; do not edit the built file. */

(function(global){
  'use strict';

  const RELIEF_STAMP_IDS = [
    'rl_mountain_spire', 'rl_mountain_twin', 'rl_mountain_ridge', 'rl_mountain_broad', 'rl_mountain_crag',
    'rl_snowpeak_horn', 'rl_snowpeak_twin', 'rl_snowpeak_ridge', 'rl_snowpeak_broad', 'rl_snowpeak_arrete',
    'rl_hill_dome', 'rl_hill_twin', 'rl_hill_ridge', 'rl_hill_cluster', 'rl_hill_wooded',
    'rl_spur_rocky', 'rl_spur_slope', 'rl_spur_knoll', 'rl_spur_saddle', 'rl_spur_scree',
    'rl_canyon_gorge', 'rl_plateau_mesa', 'rl_basin_hollow', 'rl_cliff_escarpment'
  ];

  const _reliefIdSet = new Set(RELIEF_STAMP_IDS);
  const _reliefStampCache = new Map();
  const _reliefRawImgs = {};
  const _reliefImgWanted = {};
  const _reliefImgPromises = {};
  const _cacheStats = { hits: 0, misses: 0, genMs: 0 };
  let _reliefRenderQueued = false;

  function isReliefStamp(id){
    if(typeof id !== 'string') return false;
    const key = id.startsWith('png:') ? id.slice(4) : id;
    return _reliefIdSet.has(key);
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

  function _filterFor(themeKey, biomeTone){
    if(themeKey === 'engraved') return 'grayscale(0.92) sepia(0.38) contrast(1.12) brightness(0.96)';
    if(themeKey === 'style_dark' || biomeTone === 'volcanic') return 'saturate(0.55) brightness(0.72) contrast(1.15)';
    if(themeKey === 'style_vintage') return 'sepia(0.35) saturate(0.82) contrast(1.04)';
    if(biomeTone === 'arid' || themeKey === 'style_desert') return 'sepia(0.28) saturate(1.15) hue-rotate(-8deg)';
    if(biomeTone === 'arctic' || themeKey === 'style_arctic') return 'saturate(0.78) brightness(1.06) hue-rotate(8deg)';
    return 'none';
  }

  function _invalidateForId(safeId){
    const prefix = safeId + '|';
    for(const k of _reliefStampCache.keys()){
      if(k.startsWith(prefix)) _reliefStampCache.delete(k);
    }
  }

  function _scheduleRepaint(){
    if(_reliefRenderQueued) return;
    if(typeof requestAnimationFrame !== 'function' || typeof render !== 'function') return;
    _reliefRenderQueued = true;
    requestAnimationFrame(() => {
      _reliefRenderQueued = false;
      try { render(); } catch(e){}
    });
  }

  function _requestReliefImg(safeId){
    if(_reliefRawImgs[safeId]) return _reliefImgPromises[safeId] || Promise.resolve(_reliefRawImgs[safeId]);
    if(typeof Image === 'undefined') return Promise.resolve(null);
    if(_reliefImgWanted[safeId]) return _reliefImgPromises[safeId] || Promise.resolve(null);
    _reliefImgWanted[safeId] = true;
    const p = new Promise(resolve => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        _reliefRawImgs[safeId] = img;
        _invalidateForId(safeId);
        _scheduleRepaint();
        resolve(img);
      };
      img.onerror = () => {
        _reliefRawImgs[safeId] = null;
        resolve(null);
      };
      img.src = `sprites/ai/${safeId}.png`;
    });
    _reliefImgPromises[safeId] = p;
    return p;
  }

  function ensureReliefStamps(){
    if(typeof Image === 'undefined') return Promise.resolve([]);
    return Promise.all(RELIEF_STAMP_IDS.map(id => _requestReliefImg(id)));
  }

  function _makePlaceholder(safeId){
    const N = 64;
    const cv = (typeof document !== 'undefined' && document.createElement)
      ? document.createElement('canvas')
      : (typeof makeCanvas === 'function' ? makeCanvas(N, N) : null);
    if(!cv) return null;
    cv.width = N; cv.height = N;
    const ctx = cv.getContext('2d');
    if(!ctx) return null;
    // Soft translucent watercolour silhouette while PNG arrives
    ctx.clearRect(0, 0, N, N);
    ctx.fillStyle = safeId.startsWith('rl_hill_') ? 'rgba(138,142,88,0.28)'
      : safeId.startsWith('rl_snowpeak_') ? 'rgba(206,216,226,0.32)'
      : 'rgba(146,128,104,0.28)';
    ctx.beginPath();
    if(safeId.startsWith('rl_hill_')){
      ctx.ellipse(32, 38, 22, 11, 0, 0, Math.PI * 2);
    } else {
      ctx.moveTo(10, 46); ctx.quadraticCurveTo(24, 30, 32, 14);
      ctx.quadraticCurveTo(40, 30, 54, 46); ctx.closePath();
    }
    ctx.fill();
    return cv;
  }

  function getReliefStampSprite(id, meta){
    const safeId = isReliefStamp(id) ? (id.startsWith('png:') ? id.slice(4) : id) : 'rl_mountain_broad';
    const themeKey = _resolveThemeKey(meta);
    const biomeTone = _resolveBiomeTone(meta);
    const mirror = !!(meta && meta.mirror);
    const cacheKey = safeId + '|' + themeKey + '|' + biomeTone + '|' + (mirror ? '1' : '0');

    const img = _reliefRawImgs[safeId];
    if(!img){
      _requestReliefImg(safeId);
      return _makePlaceholder(safeId);
    }

    let spr = _reliefStampCache.get(cacheKey);
    if(spr){
      _cacheStats.hits++;
      return spr;
    }

    const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : 0;
    const N = 256;
    const cv = (typeof document !== 'undefined' && document.createElement)
      ? document.createElement('canvas')
      : (typeof makeCanvas === 'function' ? makeCanvas(N, N) : null);
    if(!cv) return null;
    cv.width = N; cv.height = N;
    const ctx = cv.getContext('2d');
    if(!ctx) return null;

    ctx.imageSmoothingEnabled = true;
    if('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    const flt = _filterFor(themeKey, biomeTone);
    if(flt && flt !== 'none' && 'filter' in ctx) ctx.filter = flt;
    ctx.save();
    if(mirror){
      ctx.translate(N, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(img, 0, 0, N, N);
    ctx.restore();
    if('filter' in ctx) ctx.filter = 'none';

    if(t0) _cacheStats.genMs += (performance.now() - t0);
    _cacheStats.misses++;
    _reliefStampCache.set(cacheKey, cv);
    return cv;
  }

  function drawReliefStamp(g, id, size, meta){
    const sz = size || 64;
    const spr = getReliefStampSprite(id, meta);
    if(!spr) return;
    const prevSmooth = g.imageSmoothingEnabled;
    const prevQuality = ('imageSmoothingQuality' in g) ? g.imageSmoothingQuality : undefined;
    try {
      g.imageSmoothingEnabled = true;
      if('imageSmoothingQuality' in g) g.imageSmoothingQuality = 'high';
      const omitShadow = typeof id === 'string' && (id.startsWith('rl_spur_') || id.startsWith('rl_hill_'));
      if(!omitShadow){
        g.shadowColor = 'rgba(42,32,20,0.12)';
        g.shadowBlur = 2;
        g.shadowOffsetY = 1;
      }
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
      genMs: +_cacheStats.genMs.toFixed(2),
      loaded: Object.values(_reliefRawImgs).filter(Boolean).length,
      total: RELIEF_STAMP_IDS.length
    };
  }

  global.RELIEF_STAMP_IDS = RELIEF_STAMP_IDS;
  global.isReliefStamp = isReliefStamp;
  global.drawReliefStamp = drawReliefStamp;
  global.getReliefStampSprite = getReliefStampSprite;
  global.clearReliefStampCache = clearReliefStampCache;
  global._reliefStampCache = _reliefStampCache;
  global.getReliefStampCacheStats = getReliefStampCacheStats;
  global.ensureReliefStamps = ensureReliefStamps;
})(typeof window !== 'undefined' ? window : globalThis);
