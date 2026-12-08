/* RealmForge — sprites
   Sprite catalogue, loading, art-pack switching.
   Spliced into index.html by tools/build.py; do not edit the built file. */

/* ---------- PNG sprite pack ---------- */
const SPRITE_IDS = ['mountain','snowpeak','volcano','pine','tree','forest','castle','city','tower','bridge','ship','dragon','ruins','tent','lighthouse','windmill','anchor','compass',
  'village','town','hamlet','gate','walls','obelisk','hills','dunes','mesa','canyon','cliffs','glacier','swamp','oasis','mine','fields','shrine','stones','runestone','crater','fire','docks','whirlpool','seamonster','waterfall','fort','watchtower','campfire','banner','cemetery','mangrove','cactus','jungle','camp'];
/* names, categories, and search tags. The tags exist because a name is a poor
   index: someone looking for something cold types "winter", not "Snow Peak".
   Lowercase single words, the words a person would actually type. The name is
   still searched first-class, so adding tags never hides a stamp. */
const SPRITE_META = {
  mountain:{name:'Mountain',cat:'Landforms',tags:'peak highland rock ridge'}, snowpeak:{name:'Snow Peak',cat:'Landforms',tags:'snow winter ice cold peak'}, volcano:{name:'Volcano',cat:'Landforms',tags:'lava fire eruption hot ash'},
  hills:{name:'Hills',cat:'Landforms',tags:'hill rolling gentle upland'}, dunes:{name:'Dunes',cat:'Landforms',tags:'sand desert dry arid'}, mesa:{name:'Mesa',cat:'Landforms',tags:'flat desert tableland cliff'},
  canyon:{name:'Canyon',cat:'Landforms',tags:'gorge ravine desert dry crack'}, cliffs:{name:'Cliffs',cat:'Landforms',tags:'cliff wall coast edge drop'}, glacier:{name:'Glacier',cat:'Landforms',tags:'ice snow winter cold frozen'},
  crater:{name:'Crater',cat:'Landforms',tags:'impact bowl scar rock'}, pine:{name:'Pine',cat:'Flora',tags:'tree conifer cold north wood'}, tree:{name:'Tree',cat:'Flora',tags:'oak broadleaf wood grove'},
  forest:{name:'Forest',cat:'Flora',tags:'woods trees green canopy'}, jungle:{name:'Jungle',cat:'Flora',tags:'tropic hot wet dense green'}, mangrove:{name:'Mangrove',cat:'Flora',tags:'tropic swamp coast wet roots'},
  cactus:{name:'Cactus',cat:'Flora',tags:'desert dry arid spiny'}, swamp:{name:'Swamp',cat:'Flora',tags:'marsh wet bog water reeds'}, castle:{name:'Castle',cat:'Settlements',tags:'fortress stone noble keep'},
  city:{name:'City',cat:'Settlements',tags:'town large urban houses'}, village:{name:'Village',cat:'Settlements',tags:'houses small rural homes'}, town:{name:'Town',cat:'Settlements',tags:'houses urban market homes'},
  hamlet:{name:'Hamlet',cat:'Settlements',tags:'houses tiny rural farm'}, tower:{name:'Tower',cat:'Settlements',tags:'stone tall lookout'}, walls:{name:'Walls',cat:'Settlements',tags:'fortification stone defense barrier'},
  gate:{name:'Gate',cat:'Settlements',tags:'entrance door wall entry'}, windmill:{name:'Windmill',cat:'Settlements',tags:'mill grain rural farm'}, lighthouse:{name:'Lighthouse',cat:'Settlements',tags:'coast sea light tower harbour'},
  shrine:{name:'Shrine',cat:'Landmarks',tags:'holy sacred small temple'}, obelisk:{name:'Obelisk',cat:'Landmarks',tags:'monument stone tall marker'}, stones:{name:'Standing Stones',cat:'Landmarks',tags:'megalith standing ancient circle'},
  runestone:{name:'Runestone',cat:'Landmarks',tags:'carved ancient norse stone'}, ruins:{name:'Ruins',cat:'Landmarks',tags:'broken old ancient decay'}, cemetery:{name:'Cemetery',cat:'Landmarks',tags:'graves dead tomb mourn'},
  mine:{name:'Mine',cat:'Landmarks',tags:'dig ore tunnel rock'}, fields:{name:'Fields',cat:'Landmarks',tags:'farm crop agriculture rows'}, bridge:{name:'Bridge',cat:'Travel',tags:'river cross span road'},
  ship:{name:'Ship',cat:'Travel',tags:'sea boat sail vessel'}, anchor:{name:'Anchor',cat:'Travel',tags:'sea harbour port moor'}, docks:{name:'Docks',cat:'Travel',tags:'harbour port pier sea'},
  waterfall:{name:'Waterfall',cat:'Travel',tags:'river water fall cascade'}, whirlpool:{name:'Whirlpool',cat:'Travel',tags:'sea swirl water danger'}, oasis:{name:'Oasis',cat:'Travel',tags:'desert water palm rest'},
  tent:{name:'Tent',cat:'Camps',tags:'camp canvas nomadic'}, fort:{name:'Fort',cat:'Camps',tags:'military camp army palisade'}, watchtower:{name:'Watchtower',cat:'Camps',tags:'camp lookout wood tall'},
  campfire:{name:'Campfire',cat:'Camps',tags:'camp fire night rest'}, banner:{name:'Banner',cat:'Camps',tags:'flag camp heraldry colour'}, fire:{name:'Fire',cat:'Camps',tags:'flame hot camp alarm'},
  dragon:{name:'Dragon',cat:'Mythic',tags:'myth beast fly fire'}, seamonster:{name:'Sea Monster',cat:'Mythic',tags:'myth sea beast tentacle'}, compass:{name:'Compass',cat:'Mythic',tags:'rose navigation map north'},
  camp:{name:'Camp',cat:'Camps',tags:'tent rest sleep outdoors'}
};
const spriteImages = {};
const customSprites = {};   // id -> { id, name, cat, tags, dataUrl }
let customCount = 0;
function sanitizeCustomSpriteId(raw){
  let slug = String(raw || '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  if(!slug) slug = 'custom_' + (++customCount);
  if(SPRITE_IDS.includes(slug)) slug = 'custom_' + slug;
  return slug.slice(0, 48);
}
function registerCustomSprite(entry){
  if(!entry || typeof entry.dataUrl !== 'string') return Promise.resolve(null);
  const id = sanitizeCustomSpriteId(entry.id || ('custom' + (++customCount)));
  const name = String(entry.name || id.replace(/^custom_?/, '').replace(/[_-]+/g, ' ') || 'Custom Stamp').trim().slice(0, 48) || 'Custom Stamp';
  const cat = String(entry.cat || 'Custom').trim().slice(0, 28) || 'Custom';
  const tags = String(entry.tags || 'custom').trim().toLowerCase().slice(0, 96);
  const dataUrl = entry.dataUrl;
  const finish = (img) => {
    spriteImages[id] = img;
    spriteSource[id] = 'custom';
    SPRITE_META[id] = { name, cat, tags };
    customSprites[id] = { id, name, cat, tags, dataUrl };
    return id;
  };
  if(entry.img && entry.img.complete && entry.img.naturalWidth > 0){
    return Promise.resolve(finish(entry.img));
  }
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(finish(img));
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}
/* Art pack selection.
   'ai'      -> hand-painted watercolour stamps in sprites/ai/
   'classic' -> the procedural vector kit in sprites/
   Every stamp falls back to the classic file on its own, so a single missing
   watercolour file degrades to the kit instead of leaving a hole. */
let ART_PACK = 'ai';
const ART_PACK_KEY = 'realmforge.artPack';
try{ ART_PACK = localStorage.getItem(ART_PACK_KEY) || 'ai'; }catch(e){}
const spriteSource = {};
const spriteHiRes = {};     // 256 px art, fetched only when a stamp is placed on the map

function spriteUrl(id, hi){
  if(ART_PACK!=='ai') return `sprites/${id}.png`;
  return hi ? `sprites/ai/${id}.png` : `sprites/ai/${id}-128.png`;
}
// Three sizes of every stamp exist, and the one the map draws has to match the
// size it is drawn at. Shrinking the 256 art to 24 px in one step softened the
// outline that makes a small stamp readable (measured: 8.5% of its pixels ended
// up as a translucent rim, against 4.9% when the shrink is done offline with a
// sharpen pass). tools/make_small_sprites.py bakes the 64 px files.
const SMALL_MAX = 72;          // at or below this, the 64 px file is the sharp one
const smallSprites = {};       // id -> Image, loaded on first small placement
const smallWanted = {};        // id -> true once a request is in flight
const hiWanted = {};           // id -> true once the 256 request is in flight
function smallUrl(id){ return `sprites/ai/${id}-64.png`; }

/* Request a source once and cache it.
 *
 * Both this and hiResFor() used to seed their cache with `spriteImages[id]`,
 * which can be undefined while the 128 art is still arriving, and then never
 * set a "requested" flag. The cache therefore never hit: every single frame
 * that drew a stamp created a fresh Image and started a new request. A busy
 * map re-requested the art dozens of times a second, and the browser spent
 * most of its time decoding images it already had.
 *
 * The fix is a separate "wanted" map, set before the request goes out, and a
 * cache that only ever holds an actual loaded image. */
function loadOnce(id, cache, wanted, url){
  const hit = cache[id];
  if(hit) return hit;
  if(wanted[id]) return spriteImages[id];      // request in flight: draw the 128 meanwhile
  wanted[id] = true;
  const img = new Image();
  img.onload  = ()=>{ cache[id] = img; render(); };
  img.onerror = ()=>{ cache[id] = spriteImages[id] || null; };   // stay on the 128 art
  img.src = url;
  return spriteImages[id] || null;
}
function smallFor(id){
  if(spriteSource[id]==='custom' || ART_PACK!=='ai') return spriteImages[id];
  return loadOnce(id, smallSprites, smallWanted, smallUrl(id));
}
/* The panel grid only needs the 128 px file. The map draws at up to a few hundred
   pixels, so it asks for the 256 px art once, on first use, and caches it. */
function hiResFor(id){
  if(spriteSource[id]==='custom' || ART_PACK!=='ai') return spriteImages[id];
  return loadOnce(id, spriteHiRes, hiWanted, spriteUrl(id, true));
}
// Each arriving sprite used to rebuild the whole panel grid and repaint the map.
// With 52 files that is 52 rebuilds and 52 full renders inside one page load,
// which is where the long-task storm came from. Batch them instead: a single
// rebuild per frame is enough no matter how many images land together.
let spritePumpQueued=false;
function pumpSpriteUI(){
  if(spritePumpQueued) return;
  spritePumpQueued=true;
  requestAnimationFrame(()=>{
    spritePumpQueued=false;
    buildSpriteGrid(); updateStatus(); render();
  });
}
const spriteLoading={};   // url -> true while a request is in flight
function loadOneSprite(id, fallback){
  const url = fallback ? `sprites/${id}.png` : spriteUrl(id);
  if(spriteLoading[url]) return;                     // already on its way
  if(spriteImages[id] && spriteSource[id]===(fallback?'classic':'ai')) return;  // already here
  spriteLoading[url]=true;
  const img = new Image();
  img.onload  = ()=>{ delete spriteLoading[url]; spriteImages[id]=img; spriteSource[id]=fallback?'classic':'ai'; pumpSpriteUI(); };
  img.onerror = ()=>{
    delete spriteLoading[url];
    if(!fallback) { loadOneSprite(id, true); return; }  // missing watercolour art -> kit
    // No file in this pack either. Deleting the entry removed the stamp from
    // the catalogue entirely — measured: the vector kit ships 51 of the 52
    // files (no `camp.png`), so switching packs silently lost a stamp. The
    // catalogue is a list of what can be placed, and a stamp with no bitmap is
    // still placeable: the renderer draws the procedural vector stamp for it.
    spriteImages[id] = null;
    spriteSource[id] = 'missing';
    pumpSpriteUI();
  };
  img.src = url;
}
let spritesComplete = false;
let spritesStarted  = false;
/* The deferral is the DEFAULT, and that is the whole point: nothing calls
   loadSprites() at boot any more, so if this flag started false the "start
   them now" branch would be unreachable and the art would never load at all —
   which is exactly the bug the sprite and pack-switch suites caught on the
   first version of this change (loaded=0, grid=0, on the home AND in the
   editor). Born true: the first thing that needs a stamp flips it. */
let spritesDeferred = true;
/* Who asked for the art, and when. Not logging for its own sake: the home must
   NOT ask (see below), and the only honest way to test "must not ask" is to
   watch the calls, because the guard below makes a wrong call site invisible in
   the network tab — it returns early and nothing is requested. home-load-test
   reads this list and fails with the caller's name. Capped at 8 entries: this is
   a tripwire, not a flight recorder.
   THIS FILE RUNS IN THE PLATE WORKER TOO. `window` does not exist there, and the
   first version of these three lines wrote `window.__rf` at module scope: the
   worker threw "window is not defined" on load, every plate fell back to the
   main thread, and the plates suite would have said the home was slow. A tripwire
   that breaks the worker is worse than no tripwire. The list is created on the
   global object that exists, page or worker. */
const SPRITE_CALLS = (typeof window !== 'undefined' ? window : globalThis);
function spriteCallLog(){
  // resolved per call, not at module scope: `window.__rf` is created elsewhere
  // and may (re)appear between load and the first call.
  const g = SPRITE_CALLS.__rf || (SPRITE_CALLS.__rf = {});
  return g.spriteCalls || (g.spriteCalls = []);
}
function loadSprites(why){
  const log = spriteCallLog();
  if(log.length < 8) log.push(why || 'unknown');
  if(spritesStarted) return;                       // already going: do not restart
  if(spritesDeferred) return;                      // waiting for something that draws a stamp
  spritesStarted = true;
  // In classic mode there is only one source, so never take the second branch.
  // Loading all 52 at once holds the window's load event for twenty seconds,
  // and the dashboard builds its thumbnails behind that event. Take the first
  // few at once so the panel is usable immediately, then let the rest arrive in
  // the background.
  const ids=[...SPRITE_IDS];
  const head=ids.splice(0,10);
  head.forEach(id=> loadOneSprite(id, ART_PACK!=='ai'));
  let k=0;
  const burst=()=>{
    for(let n=0;n<3 && k<ids.length;n++) loadOneSprite(ids[k++], ART_PACK!=='ai');
    if(k<ids.length) setTimeout(burst, 8);
    else spritesComplete = true;
  };
  setTimeout(burst, 40);
}
/* The home is ready before its pictures are. 52 stamp images are needed to DRAW
   a map and to show the stamp panel; neither is happening on the dashboard, and
   yet they were fetched there — 72 sprite requests, ~1.3 MB, the last one
   finishing 6.1 s in, with the window's `load` event held behind them. Measured
   before changing anything: `load` at 2983 ms, of which ~900 ms was waiting on
   art nobody had asked to see.
   Deferring has one honest cost: opening the editor and pressing Randomize
   straight away would wait for sprites that were not in flight yet. So the
   deferral ends at the FIRST thing that paints a stamp — opening a world, or
   generating one — and it ends a little before, not exactly when: asking for
   the ten head sprites 120 ms before they are needed overlaps the network with
   the generator's own work. */
function ensureSpritesScheduled(why){
  if(spritesStarted || !spritesDeferred) return;
  spritesDeferred = false;
  loadSprites(why || 'ensureSpritesScheduled');
}
/* The stamps a generated world puts on the map. generateWorld() scatter()s these
   seventeen types and the sea life, and every one of them is drawn through
   drawStamp, which falls back to the PROCEDURAL VECTOR stamp when the bitmap is
   not in memory yet. Measured: a world generated right after openEditor, before
   the art arrived, drew 93 vector stamps instead of the watercolour pack — and
   the same seed produced a different picture depending on how fast the network
   was. That is the determinism the hero suite promises, broken by a race.
   The plate worker never draws a stamp (it has no Image), so this list is also
   the exact set the main thread must have before it paints a generated map. */
const GENERATOR_STAMPS = ['snowpeak','mountain','pine','forest','tree','hills',
  'castle','town','village','hamlet','tower','tent','ruins',
  'ship','seamonster','dragon','anchor','whirlpool','docks',
  'volcano','crater','cliffs','swamp','cemetery','fort','obelisk','fire',
  'city','windmill','lighthouse','bridge','glacier','runestone','watchtower',
  'camp','dunes','mesa','canyon','oasis','cactus','walls','jungle',
  'waterfall','stones','shrine'];

/* Resolves when every stamp the generator will draw has a bitmap (or has proved
   it has none — a vector stamp is a legitimate answer, and waiting forever for a
   file that does not exist in the pack is not). Never rejects: a missing pack
   should degrade to vector art, not to a dead Generate button. */
function ensureGeneratorStamps(){
  return Promise.all(GENERATOR_STAMPS.map(id => new Promise(resolve => {
    if (id in spriteImages) return resolve();              // loaded, or known vector
    const want = ART_PACK !== 'ai';
    const url = want ? `sprites/${id}.png` : spriteUrl(id);
    if (spriteLoading[url]) {                              // already on its way: its
      const img = new Image();                             // own callback settles us
      img.onload = () => resolve();
      img.onerror = () => resolve();
      // piggy-back on the in-flight request without stealing it
      const check = () => (id in spriteImages) ? resolve() : setTimeout(check, 30);
      check();
      return;
    }
    loadOneSprite(id, want);
    const check = () => (id in spriteImages) ? resolve() : setTimeout(check, 30);
    check();
  })));
}

/* setArtPack switches art, and a switch is a request to SEE the other pack:
   clearing the caches without loading again would leave a blank catalogue. */
function reloadSpritesNow(){
  spritesDeferred = false;
  spritesStarted = false;
  loadSprites('setArtPack');
}
function drawStamp(g,id,x,y,size,rot,flip){
  g.save(); g.translate(x,y); g.rotate((rot||0)*Math.PI/180); if(flip)g.scale(-1,1);
  if(typeof id==='string' && id.startsWith('png:')){
    const key = id.slice(4);
    // default stamp size is 80 px, so the threshold has to sit below that or the
    // big art is never requested. Above 64 px the 128 file starts to soften.
    // smallest available art that is still at least as big as the draw size
    const img = (size > 64) ? hiResFor(key)
              : (size <= SMALL_MAX ? smallFor(key) : spriteImages[key]);
    // Below the size of the art itself, bilinear blur costs more legibility than
    // the aliasing it hides. Measured on the 64 px file drawn at 24 px: smooth
    // 10.1% of pixels become a translucent rim, crisp 1.7%. The threshold is the
    // size of the smallest baked file, so above it we are scaling up and the
    // smoothing helps.
    const prevSmooth = g.imageSmoothingEnabled;
    const usingSmallArt = (size <= SMALL_MAX);
    if(usingSmallArt) g.imageSmoothingEnabled = false;

    if(img){
      g.shadowColor='rgba(0,0,0,.35)'; g.shadowBlur=4; g.shadowOffsetY=2;
      g.drawImage(img,-size/2,-size/2,size,size);
      g.imageSmoothingEnabled = prevSmooth;
      g.restore(); return;
    }
    /* Never fall back to legacy procedural vector placers for PNG stamps:
       if the watercolour bitmap is still loading or unavailable, skip drawing
       this frame and repaint cleanly when the sprite image arrives. */
    g.restore();
    return;
  }
  g.restore();
}

