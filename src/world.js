/* RealmForge — world
   Dashboard thumbnails and the in-app self-test.
   Spliced into index.html by tools/build.py; do not edit the built file. */

/* ---------- dashboard (real generated thumbnails) ---------- */
// The blurbs used to describe the palette ("classic teal seas") and the tags
// named a mood ("Atmospheric", "Exotic"). Neither told you what you were about
// to make. These say what the world is like to work in, and the tag names the
// thing a cartographer would call it.
/* The six styles carry no words: a card asks t('style.<id>'),
   t('style.<id>.desc') and t('style.tag.<tagKey>') at the moment it is drawn.
   The seed is fixed per style, so the same six plates come out at every boot —
   in either language, because a plate is a map, not a sentence. */
const STYLE_CARDS=[
  {id:'fantasy',tagKey:'standard',seed:101},
  {id:'dark',tagKey:'grim',seed:202},
  {id:'vintage',tagKey:'drawnbyhand',seed:303},
  {id:'arctic',tagKey:'coldfrontier',seed:404},
  {id:'desert',tagKey:'sunandsand',seed:505},
  {id:'forest',tagKey:'deepcanopy',seed:606}
];
/* Plates never change: the seed is fixed per style in STYLE_CARDS, so the same
   six thumbnails were generated at every boot — and again every time a person
   came back from the editor or the Living World, because buildDashboard() runs
   on both returns. Measured: one plate costs ~860 ms, so the cache alone turned
   a 5 s return into 157 ms. */
const plateCache = new Map();       // style:seed -> canvas ready to draw
const plateJobs = new Map();        // style:seed -> promise of a canvas
function thumbFor(style, seed){
  const key = style + ':' + seed;
  return plateCache.get(key) || null;
}
function bakeThumb(style, seed){
  const prevStyle=S.style;
  S.style=style; S.silent=true;
  generateWorld(seed,{silent:true,_plate:true});
  const cv=makeCanvas(420,260), g=cv.getContext('2d');
  render(g,420,260);
  S.style=prevStyle; S.silent=false;
  ageThumb(cv, seed);
  return cv;
}
/* The main-thread half of the plate worker (see src/plates.js). It receives raw
   pixels instead of canvases because a worker cannot transfer a canvas, rebuilds
   the two masks the renderer reads, draws, ages, and caches. */
function thumbFromPayload(p){
  const prevW=W, prevH=H, prevRatio=MAP_RATIO, prevStyle=S.style, prevSilent=S.silent;
  const live = { objects:S.objects, texts:S.texts, paths:S.paths, lines:S.lines, shapes:S.shapes };
  W=p.w; H=p.h; MAP_RATIO=p.ratio; S.style=p.style; S.silent=true;
  S.objects = p.objects || []; S.texts = p.texts || []; S.paths = p.paths || [];
  S.lines = []; S.shapes = [];
  const pw = p.objW || 420, ph = p.objH || 260;
  const cv = makeCanvas(pw, ph), g = cv.getContext('2d');
  const img = g.createImageData(pw, ph);
  img.data.set(new Uint8ClampedArray(p.base));
  g.putImageData(img, 0, 0);
  g.save();
  g.setTransform(pw / W, 0, 0, ph / H, 0, 0);
  drawLayerKind(g, 'paths');
  ['stampGround','stampHeraldry','stampProps','stampDetail','stampOverlay'].forEach(id => drawLayerKind(g, 'objects', id));
  drawLayerKind(g, 'labels');
  if (typeof drawChartCartography === 'function') drawChartCartography(g);
  if (typeof drawFrame === 'function') drawFrame(g);
  g.restore();
  ageThumb(cv, p.seed);
  S.objects=live.objects; S.texts=live.texts; S.paths=live.paths;
  S.lines=live.lines; S.shapes=live.shapes;
  W=prevW; H=prevH; MAP_RATIO=prevRatio; S.style=prevStyle; S.silent=prevSilent;
  return cv;
}
/* Ageing the print is presentation, not geography: it stains the sheet, darkens
   the corners and takes the edges off so the plate reads as a chart that has
   been on a table, not a flat rectangle. */
function ageThumb(cv, seed){
  const w=cv.width, h=cv.height, g=cv.getContext('2d');
  g.save();
  g.globalCompositeOperation='source-atop';
  const seedR=(s=>()=>{s=s*1664525+1013904223|0;return ((s>>>8)&0xffffff)/0x1000000})(seed*7919+13);
  for(let i=0;i<26;i++){
    const x=seedR()*w, y=seedR()*h, r=18+seedR()*90;
    const gr=g.createRadialGradient(x,y,0,x,y,r);
    const dark=seedR()<0.55;
    gr.addColorStop(0,dark?'rgba(92,62,34,0.10)':'rgba(255,242,214,0.12)');
    gr.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,7); g.fill();
  }
  const edge=g.createRadialGradient(w/2,h/2,Math.min(w,h)*0.28,w/2,h/2,Math.max(w,h)*0.78);
  edge.addColorStop(0,'rgba(0,0,0,0)');
  edge.addColorStop(1,'rgba(58,38,18,0.30)');
  g.fillStyle=edge; g.fillRect(0,0,w,h);
  g.restore();
  g.save();
  g.globalCompositeOperation='destination-out';
  // half a pixel over each edge: a fractional height leaves the last row of the
  // canvas untouched and the plate keeps a hard 1px frame on top and bottom
  for(let x=0;x<w;x++){
    const t=1.5+seedR()*2.5;
    g.fillRect(x,0,1,t); g.fillRect(x,Math.floor(h-t),1,Math.ceil(t)+1);
  }
  for(let y=0;y<h;y++){
    const t=1.5+seedR()*2.5;
    g.fillRect(0,y,t,1); g.fillRect(Math.floor(w-t),y,Math.ceil(t)+1,1);
  }
  g.restore();
}
/* The home used to generate nine worlds before it could let you scroll: six
   style plates and three "example worlds". Measured, a world costs about 885 ms
   of main-thread work, so first paint arrived 7.6 s after the response — the
   page was never slow to download, it was slow to stop computing. The gallery is
   gone (the six styles already are the gallery), and the six remaining plates
   are drawn lazily, one at a time, only when their row comes near the viewport.
   A card that has not been drawn yet shows its number on bare water, so the
   layout never jumps. */
const plateQueue = [];
// Set once, when the worker turns out to be unavailable (no http server, or a
// worker that threw). Every plate then bakes on the main thread, as it used to.
let plateWorkerBroken = false;
/* Baking a plate means generating a world with the editor's own mutable state.
   The plates run after buildDashboard(), so the blank reset has to run when the
   plate queue empties — that is the only place that knows when the last world has
   been drawn. Without it the editor opened on whatever the last thumbnail
   happened to be; the six-plate home leaked its worlds into the editor once. */
function resetToBlankMap(){
  if (typeof landCtx === 'undefined' || !landCtx) return;
  // The plates finish in the background. If a door is already open, this reset
  // would wipe the map being drawn, so the *door* is responsible for cancelling
  // the plates and resetting before it opens (see abandonPlates). This check is
  // the belt to that braces.
  if (typeof document !== 'undefined' && document.getElementById('editor')
      && !document.getElementById('editor').hidden) return;
  landCtx.clearRect(0,0,W,H); terrainCtx.clearRect(0,0,W,H);
  if(typeof markPixelsDirty==='function') markPixelsDirty('all');
  S.objects=[]; S.texts=[]; S.paths=[]; S.lines=[]; S.shapes=[];
  S.selected=null; S.selectedText=null; S.selectedShape=null;
  landDataCache=null; S.history=[]; S.hIndex=-1;
  paintWater();
}

/* One worker bakes plates one at a time, ~1.4 s each, so the six cards filled in
   over nine seconds. A second worker halves that without taking the main thread
   back: the two run in parallel on other cores. Two is the cap on purpose — past
   that the handover of three full-size buffers per plate costs more than the
   extra worker buys on a laptop. */
const platePool = [];          // [{ worker, busy }]
let texturesRequested = false;
let plateImgPending = 0;
// Which plate each worker is currently baking, keyed by style:seed, so the reply
// can be handed to the card that asked for it.
const plateWaiters = new Map();   // style:seed -> [callback, ...]
/* How much plate work is outstanding, for anything that has to wait for the
   home INSTEAD OF GUESSING A TIMEOUT. Six plates cost ~1.5 s of generation each
   on a 2-core box, so "wait 30 s" is a margin that shrinks to nothing the moment
   anything else runs; a test that waits for `platesState().outstanding === 0`
   waits for the condition itself. It is also what a progress indicator would
   read. */
function platesState(){
  const painted = [...document.querySelectorAll('#styleCards .card canvas')].length;
  const busy = platePool.reduce((n, s) => n + (s.busy || 0), 0);
  return {
    queued: plateQueue.length, busy, waiting: plateWaiters.size, imgPending: plateImgPending, painted,
    total: STYLE_CARDS.length,
    outstanding: plateQueue.length + plateWaiters.size + busy + plateImgPending,
    /* 0..1, for a progress bar: the honest fraction is what has landed. */
    progress: Math.min(1, painted / Math.max(1, STYLE_CARDS.length)),
  };
}
window.platesState = platesState;
function platePoolStart(n){
  while (platePool.length < n && !plateWorkerBroken){
    let w = null;
    try { w = new Worker('realmforge-plates.js', { type: 'module' }); }
    catch (e){ plateWorkerBroken = true; break; }
    const slot = { worker: w, busy: 0 };
    w.onmessage = (ev) => {
      const msg = ev.data || {};
      if (msg.type === 'textures'){
        // The worker's own terrain tiles, adopted as this page's. They are
        // byte-identical to what getTexCanvas() would build here (same recipe,
        // same seeds), and adopting them is what keeps the first plate from
        // spending 2.5 s of main-thread time rebuilding eleven 1024 px tiles.
        if (msg.tiles){
          const entries = Object.entries(msg.tiles);
          const step = () => {
            const pair = entries.shift();
            if (!pair) return;
            const [k, t] = pair;
            const cv = makeCanvas(t.w, t.w), g = cv.getContext('2d', READ_FAST);
            const img = g.createImageData(t.w, t.w);
            img.data.set(new Uint8ClampedArray(t.pixels));
            g.putImageData(img, 0, 0);
            texCanvasCache[k] = cv;
            if (entries.length) setTimeout(step, 0);
          };
          step();
        }
        return;
      }
      slot.busy = Math.max(0, slot.busy - 1);
      if (msg.type === 'plate'){
        const key = msg.payload.style + ':' + msg.payload.seed;
        // drawing happens here, where the sprite art lives; the worker only
        // supplied the geography
        const cv = thumbFromPayload(msg.payload);
        plateCache.set(key, cv);
        const waiting = plateWaiters.get(key) || [];
        plateWaiters.delete(key);
        waiting.forEach(fn => fn(cv));
      } else if (msg.type === 'plate-failed'){
        // a worker that cannot bake is a worker that should stop being asked; the
        // remaining plates are generated on the main thread, as before
        plateWorkerBroken = true;
        plateWaiters.forEach(list => list.forEach(fn => fn(null)));
        plateWaiters.clear();
      }
      if (plateQueue.length === 0 && plateWaiters.size === 0 && !texturesRequested && platePool.length) {
        texturesRequested = true;
        try { platePool[0].worker.postMessage({ type: 'textures' }); } catch (e) {}
      }
      drainPlates();
    };
    w.onerror = () => {
      plateWorkerBroken = true;
      plateWaiters.forEach(list => list.forEach(fn => fn(null)));
      plateWaiters.clear();
      drainPlates();
    };
    platePool.push(slot);
  }
  return platePool.length ? platePool : null;
}
/* Hand a plate to the least busy worker. Returns null when there is no worker at
   all, which the caller treats as "bake it here". */
function askWorker(style, seed, onDone){
  if (plateWorkerBroken) return false;
  if (location.protocol === 'file:'){ plateWorkerBroken = true; return false; }
  // Start 1 worker for the first plate so it does not split CPU with a second
  // worker building the same terrain tiles; expand to 2 workers once Plate 1 lands.
  const pool = platePoolStart(plateCache.size > 0 ? 2 : 1);
  if (!pool) return false;
  const slot = pool.slice().sort((a,b) => a.busy - b.busy)[0];
  const key = style + ':' + seed;
  slot.busy++;
  if (!plateWaiters.has(key)) plateWaiters.set(key, []);
  plateWaiters.get(key).push((cv) => { onDone(cv); });
  slot.worker.postMessage({ type: 'bake', style, seed, lang: typeof getLang === 'function' ? getLang() : 'en' });
  return true;
}
function paintPlate(job, cv){
  job.art.innerHTML = `<span class="plate-no">${t('style.plate')} ${String(job.no).padStart(2,'0')}</span>`;
  job.art.prepend(cv);
}
function bakePlate(job){
  /* A plate is a MAP drawn with stamps, and it is painted here on the main
     thread — so this is the point where the deferred stamp art is needed. It is
     asked for BEFORE bakeThumb, not after: the thumbnails across the home are
     queued as the page drains, so by the time one reaches bakeThumb the sprites
     (which load in parallel) are usually already decoded. Doing this inside
     generateWorld() instead was wrong: the plate WORKER runs generateWorld in a
     thread with no Image(), never draws a stamp, and must not ask the page for
     art — that version made the home fetch all 52 images and put a 7 s task on
     the main thread (plates suite: 10/12, first plate at 7499 ms). */
  if(typeof ensureSpritesScheduled === 'function') ensureSpritesScheduled('bakePlate');
  const key = job.style + ':' + job.seed;
  const cached = plateCache.get(key);
  if (cached){ paintPlate(job, cached); return; }
  const run = () => {
    if (typeof homeOnScreen === 'function' && !homeOnScreen()) return;
    const cv = bakeThumb(job.style, job.seed);
    plateCache.set(key, cv);
    paintPlate(job, cv);
  };
  if (typeof ensureGeneratorStamps === 'function' && typeof GENERATOR_STAMPS !== 'undefined'
      && GENERATOR_STAMPS.some(id => !(id in spriteImages))){
    ensureGeneratorStamps().then(run);
    return;
  }
  run();
}
/* Called by anything that opens the editor or the Living World. Any plate still
   queued or in flight is dropped — its world would otherwise finish generating
   after the door opened and reset the canvas underneath the person drawing. The
   plates are cached, so a later visit reuses whatever was already baked. */
function abandonPlates(){
  plateQueue.length = 0;
  plateWaiters.clear();          // no callback: a straggler paints nothing
  platePool.forEach(slot => { slot.busy = 0; });
  resetToBlankMap();
}
function platePending(card, style, seed, no){
  /* Plates on the Home page are fixed, pre-baked showcase images generated by
     RealmForge (`tools/make_plates.py` -> `assets/plates/plate-<style>.jpg`).
     No procedural generation, no Web Worker, and no legacy vector placers ever
     run on the Home screen. Clicking any plate opens that exact seed in the editor. */
  if(!homeOnScreen()) return;
  const art = card.querySelector('.art');
  art.innerHTML = `<span class="plate-no">${t('style.plate')} ${String(no).padStart(2,'0')}</span>`;
  const job = { card, art, style, seed, no };
  const key = style + ':' + seed;
  const cached = plateCache.get(key);
  if (cached){ paintPlate(job, cached); return; }

  plateImgPending++;
  const img = new Image();
  img.onload = () => {
    plateImgPending = Math.max(0, plateImgPending - 1);
    const pw = img.naturalWidth || 840, ph = img.naturalHeight || 520;
    const cv = makeCanvas(pw, ph);
    cv.getContext('2d').drawImage(img, 0, 0, pw, ph);
    plateCache.set(key, cv);
    if (homeOnScreen() && job.art.isConnected) paintPlate(job, cv);
  };
  img.onerror = () => {
    plateImgPending = Math.max(0, plateImgPending - 1);
  };
  img.src = `assets/plates/plate-${style}.jpg`;
}
/* The queue is driven by messages now, not by a loop that waits: each free worker
   takes the next plate, and its reply calls back into here for the one after.
   When the queue empties and no worker is busy, the map is reset once. */
function drainPlates(){
  const limit = plateCache.size > 0 ? 2 : 1;
  while (plateQueue.length){
    if (!plateWorkerBroken && location.protocol !== 'file:'){
      const busy = platePool.reduce((n, s) => n + (s.busy || 0), 0);
      if (busy >= limit) break;
    }
    const job = plateQueue.shift();
    // Without a worker (opened from disk) the plate is generated here, one at a
    // time, exactly as the home always did — it is slower, but it works.
    const sent = askWorker(job.style, job.seed, (cv) => {
      if (cv) paintPlate(job, cv); else bakePlate(job);
    });
    if (!sent) bakePlate(job);
  }
  // Reset only while the home is still on screen: a worker reply that arrives
  // after a door opened must not clear the map. abandonPlates() already reset it
  // on the way through the door, so there is nothing to clean up here.
  if (!plateQueue.length && !platePool.some(s => s.busy > 0) && homeOnScreen()){
    resetToBlankMap();
  }
}
function homeOnScreen(){
  const dash = document.getElementById('dashboard');
  return !!dash && dash.style.display !== 'none';
}
function buildDashboard(){
  S.silent=true;
  const sc=document.getElementById('styleCards'); sc.innerHTML='';
  STYLE_CARDS.forEach((c,i)=>{
    // A <div> with a click handler is invisible to the keyboard and silent to a
    // screen reader. These six cards were the last surface of that kind in the
    // app, the same defect the stamp catalogue had. A real <button> brings
    // focus, Enter/Space, the focus ring and the name for free.
    const card=document.createElement('button');
    card.type='button'; card.className='card';
    card.setAttribute('aria-label', t('style.'+c.id) + ' — ' + t('style.'+c.id+'.desc') + ' ' + t('style.opens'));
    const art=document.createElement('span'); art.className='art';
    art.innerHTML=`<span class="plate-no">${t('style.plate')} ${String(i+1).padStart(2,'0')}</span>`;
    card.appendChild(art);
    const body=document.createElement('div'); body.className='card-body';
    body.innerHTML=`<h4>${t('style.'+c.id)}</h4><p>${t('style.'+c.id+'.desc')}</p><span class="tag">${t('style.tag.'+c.tagKey)}</span>`;
    card.appendChild(body);
    card.addEventListener('click',()=>openEditor(c.id, c.seed));
    card.__plate={style:c.id, seed:c.seed, no:i+1};
    sc.appendChild(card);
    platePending(card, c.id, c.seed, i+1);
  });
  // No reset here. It used to blank the map at the end of the build, back when the
  // plates were baked during the first paint and this ran before any door opened.
  // With plates in a worker and buildDashboard() re-run on every return from the
  // editor, this line ran *after* a door opened and wiped the map under the
  // person — the save/load test caught it as "shapes and lines persist" failing.
  // abandonPlates() (called by every door) is now the only thing that clears it.
  S.silent=false;
}

/* ---------- rivers for a rolled world ---------------------------------------
   The editor's generator lays down coast, ground and towns, but no watercourses:
   rivers arrive with the Living World, which simulates them cell by cell. A
   rolled world without rivers has one hard, dry coastline and reads as an
   unfinished map, which is exactly how it looked in the first dice test.

   So the roller traces them itself, and does it in two honest passes rather than
   one clever one:

     1. one read of the land mask, cached as a grid — asking isLand() per sample
        re-reads a 1600x1000 image every time and cost 850 ms a roll;
     2. one sorted list of "water distance" — how far each land cell is from the
        sea, four-neighbour BFS outward from every wet cell. A river is then a
        straight walk downhill on that number: always to a smaller one, always
        toward the sea, never uphill and never back on itself.

   Springs only start on solid interior ground, so nothing begins on a sandbar,
   and the walk cannot end anywhere but water. */
function rollRivers(seed, want){
  const rand = mulberry32(seed ^ 0x9e3779b9);
  const STEP = 12, nx = Math.floor(W/STEP), ny = Math.floor(H/STEP);
  refreshLandCache();
  const d = landDataCache;
  const isWet = (x,y) => d[(Math.floor(y*STEP)*W + Math.floor(x*STEP))*4 + 3] <= 40;

  // 1. land grid, one pass
  const sea = new Uint8Array(nx*ny);          // 1 = water
  for(let y=0;y<ny;y++) for(let x=0;x<nx;x++) if(isWet(x,y)) sea[y*nx+x] = 1;

  // 2. distance to water, BFS outward from the coast
  const dist = new Int32Array(nx*ny).fill(-1);
  const q = new Int32Array(nx*ny);
  let qh = 0, qt = 0;
  for(let i=0;i<nx*ny;i++) if(sea[i]){ dist[i] = 0; q[qt++] = i; }
  while(qh < qt){
    const i = q[qh++], x = i % nx, y = (i / nx) | 0;
    const nd = dist[i] + 1;
    if(x > 0    && dist[i-1]  < 0){ dist[i-1]  = nd; q[qt++] = i-1; }
    if(x < nx-1 && dist[i+1]  < 0){ dist[i+1]  = nd; q[qt++] = i+1; }
    if(y > 0    && dist[i-nx] < 0){ dist[i-nx] = nd; q[qt++] = i-nx; }
    if(y < ny-1 && dist[i+nx] < 0){ dist[i+nx] = nd; q[qt++] = i+nx; }
  }

  // Build a smooth coherent noise field so rivers meander around virtual hills
  // instead of marching in straight Manhattan lines or symmetric staircases.
  const nGridW = Math.ceil(nx / 4) + 3, nGridH = Math.ceil(ny / 4) + 3;
  const nGrid = new Float32Array(nGridW * nGridH);
  for(let i = 0; i < nGrid.length; i++) nGrid[i] = rand();
  const sampleNoise = (gx, gy) => {
    const fx = gx / 4, fy = gy / 4;
    const x0 = ((Math.floor(fx) % nGridW) + nGridW) % nGridW;
    const y0 = ((Math.floor(fy) % nGridH) + nGridH) % nGridH;
    const x1 = (x0 + 1) % nGridW, y1 = (y0 + 1) % nGridH;
    const tx = fx - Math.floor(fx), ty = fy - Math.floor(fy);
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const v00 = nGrid[y0 * nGridW + x0], v10 = nGrid[y0 * nGridW + x1];
    const v01 = nGrid[y1 * nGridW + x0], v11 = nGrid[y1 * nGridW + x1];
    return (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy;
  };
  const pot = new Float32Array(nx * ny);
  for(let y = 0; y < ny; y++) for(let x = 0; x < nx; x++){
    const i = y * nx + x;
    if(sea[i] || dist[i] < 0){ pot[i] = 0; continue; }
    const n1 = sampleNoise(x, y);
    const n2 = sampleNoise(x * 2.1 + 3, y * 2.1 + 5);
    pot[i] = dist[i] + (n1 * 0.7 + n2 * 0.3 - 0.5) * 2.2;
  }

  // springs: interior ground with room around it
  const solid = (x,y) => {
    for(let dy=-2;dy<=2;dy++) for(let dx=-2;dx<=2;dx++){
      const xx=x+dx, yy=y+dy;
      if(xx<0 || yy<0 || xx>=nx || yy>=ny) return false;
      if(sea[yy*nx+xx]) return false;
    }
    return true;
  };
  const dirs8 = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  const paths = [];
  for(let t=0; t<want*40 && paths.length<want; t++){
    const sx = 2 + Math.floor(rand()*(nx-4)), sy = 2 + Math.floor(rand()*(ny-4));
    if(sea[sy*nx+sx] || !solid(sx,sy)) continue;
    const pts = [[sx,sy]];
    const seen = new Set([sy * nx + sx]);
    let x = sx, y = sy, reached = false, flatRun = 0;
    let prevDx = 0, prevDy = 0, phase = rand() * Math.PI * 2;
    const freq = 0.30 + rand() * 0.25;
    for(let step=0; step<260; step++){
      const curD = dist[y * nx + x];
      let bx=-1, by=-1, bestScore = 1e9;
      const sway = Math.sin(step * freq + phase);
      for(const [dx,dy] of dirs8){
        const xx = x+dx, yy = y+dy;
        if(xx<0 || yy<0 || xx>=nx || yy>=ny) continue;
        const i2 = yy*nx+xx;
        if(dist[i2] < 0 || seen.has(i2)) continue;
        if(sea[i2] && dist[i2] === 0){ bx = xx; by = yy; reached = true; break; }
        // Never walk away from the sea; allow sideways steps (same dist) up to 3 in a row for meander
        if(dist[i2] > curD) continue;
        if(flatRun >= 3 && dist[i2] >= curD) continue;
        const len = (dx && dy) ? 1.414 : 1;
        const dot = (prevDx || prevDy) ? (dx*prevDx + dy*prevDy) / (len * Math.hypot(prevDx, prevDy)) : 0;
        const cross = (prevDx || prevDy) ? (prevDx*dy - prevDy*dx) / (len * Math.hypot(prevDx, prevDy)) : 0;
        const score = pot[i2] - dot * 0.35 - cross * sway * 0.95 + (rand() - 0.5) * 0.45;
        if(score < bestScore){ bestScore = score; bx = xx; by = yy; }
      }
      if(reached){ pts.push([bx,by]); break; }
      if(bx < 0) break;
      flatRun = (dist[by * nx + bx] < curD) ? 0 : (flatRun + 1);
      prevDx = bx - x; prevDy = by - y;
      x = bx; y = by;
      seen.add(y * nx + x);
      pts.push([x,y]);
    }
    if(!reached || pts.length < 8) continue;
    // Convert to map pixels with subtle organic jitter, then 2 passes of Chaikin smoothing
    let mp = pts.map(([px,py], idx) => {
      const j = (idx === 0 || idx === pts.length - 1) ? 0 : (rand() - 0.5) * STEP * 0.45;
      const j2 = (idx === 0 || idx === pts.length - 1) ? 0 : (rand() - 0.5) * STEP * 0.45;
      return [(px + 0.5) * STEP + j, (py + 0.5) * STEP + j2];
    });
    for(let pass = 0; pass < 2; pass++){
      const sm = [mp[0]];
      for(let k = 0; k < mp.length - 1; k++){
        const a = mp[k], b = mp[k + 1];
        sm.push([a[0]*0.75 + b[0]*0.25, a[1]*0.75 + b[1]*0.25]);
        sm.push([a[0]*0.25 + b[0]*0.75, a[1]*0.25 + b[1]*0.75]);
      }
      sm.push(mp[mp.length - 1]);
      mp = sm;
    }
    paths.push({
      points: mp,
      kind: 'river', color: '#3a7ca5', width: 2.2 + rand()*1.8, dash: false
    });
  }
  return paths;
}

/* ---------- the dice ------------------------------------------------------
   The page used to be something you read. This is the one part you can play:
   press and a whole world is drawn from a seed, with real rivers, real towns and
   real history around the coast. Hold, and it keeps rolling, because the fun of
   a generator is the eighth try, not the first.

   The facts under the plate are counted from what the generator actually laid
   down — towns are S.objects placed by the generator, rivers are the paths it
   traced — so the numbers are not decoration either. */
const Roller = {
  last: null, count: 0, holding: false, timer: 0, busy: false,
  cv: null, g: null,
  init(){
    this.cv = document.getElementById('rollCanvas');
    if(!this.cv) return;
    this.g = this.cv.getContext('2d');
    this.paintIdle();
    const btn = document.getElementById('rollBtn');
    if(!btn) return;
    // click rolls once; press-and-hold rolls on a timer until released
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      this.holding = true;
      this.roll();
      this.timer = setTimeout(() => this._holdLoop(), 480);
    });
    const stop = () => { this.holding = false; clearTimeout(this.timer); clearInterval(this.timer); };
    ['pointerup','pointerleave','pointercancel'].forEach(ev => btn.addEventListener(ev, stop));
    btn.addEventListener('keydown', e => {
      if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); if(!e.repeat) this.roll(); }
    });
    document.getElementById('rollKeepBtn').addEventListener('click', () => this.keep());
  },
  _holdLoop(){
    if(!this.holding) return;
    this.timer = setInterval(() => { if(this.holding && !this.busy) this.roll(); }, 260);
  },
  paintIdle(){
    const g = this.g, w = this.cv.width, h = this.cv.height;
    g.save();
    g.fillStyle = '#2d4751'; g.fillRect(0,0,w,h);
    g.strokeStyle = 'rgba(242,234,216,.16)'; g.lineWidth = 1;
    for(let x = 40; x < w; x += 56){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,h); g.stroke(); }
    for(let y = 40; y < h; y += 56){ g.beginPath(); g.moveTo(0,y); g.lineTo(w,y); g.stroke(); }
    g.restore();
  },
  roll(seed){
    if(this.busy) return;
    this.busy = true;
    const s = (typeof seed === 'number' && isFinite(seed)) ? seed : Math.floor(Math.random()*1e9);
    const prevStyle = S.style, prevSilent = S.silent;
    S.style = 'fantasy'; S.silent = true;
    generateWorld(s, { silent: true });
    S.paths = rollRivers(s, 7);
    // a land share worth reporting: sample the height field the coast came from
    let land = 0, n = 0;
    for(let y = 0; y < H; y += 20) for(let x = 0; x < W; x += 20){ n++; if(isLand(x, y)) land++; }
    render(this.g, this.cv.width, this.cv.height);
    this.last = {
      seed: s,
      land: Math.round(land / n * 100),
      towns: S.objects.length,
      rivers: S.paths.filter(p => p.kind === 'river').length
    };
    S.style = prevStyle; S.silent = prevSilent;
    this.count++;
    document.getElementById('rollSeed').textContent = t('roll.seed', { seed: s });
    document.getElementById('rollCount').textContent =
      this.count === 1 ? t('roll.first') : t('roll.count', { n: this.count });
    const facts = document.getElementById('rollFacts');
    facts.hidden = false;
    document.getElementById('factSeed').textContent = s;
    document.getElementById('factLand').textContent = this.last.land + '%';
    document.getElementById('factRivers').textContent = this.last.rivers;
    document.getElementById('factTowns').textContent = this.last.towns;
    document.getElementById('rollKeepBtn').disabled = false;
    document.getElementById('rollHint').textContent = t('roll.after');
    this.busy = false;
  },
  keep(){
    if(!this.last) return;
    const s = this.last.seed;
    openEditor('fantasy');
    generateWorld(s);
    S.paths = rollRivers(s, 7);
    document.getElementById('mapName').value = rfTitle(s);
    fitView(); render(); pushHistory();
    toast(t('toast.k.world_kept_seed', {seed: s}));
  }
};

// The home button used to call openEditor('dark') — it opened a *blank* dark
// map. Nothing generated, and the same nothing every time, which is why it read
// as "the random world is always the same world". This is what the label
// promised: a fresh seed, a generated world, and the seed in the map name so the
// result can be kept or handed to someone else.
function randomMap(seed){
  const s = (typeof seed === 'number' && isFinite(seed)) ? seed : Math.floor(Math.random()*1e9);
  openEditor('fantasy');
  generateWorld(s);
  // Not 'Realm ' + seed. Measured on a hero rolled from the home page: the map
  // went out titled "Realm 40601", on the cartouche and in the filename. The
  // title is a name.
  document.getElementById('mapName').value = rfTitle(s);
  fitView(); render(); pushHistory();
  toast(t('toast.k.new_world_seed')+s);
  return s;
}

/* ---------------------------------------------------------------- names ----
   One naming system for the whole app.

   Before this there were two, and both were wrong in the same way. The labels
   inside a generated world came from a fixed list of six, so every world the app
   ever made carried "Kingdom of Alden" and "The Shattered Isles"; and the map's
   own name came from `'Realm ' + seed`, so a hero rolled from the home page went
   out titled "Realm 40601". The second is the worse of the two, because the title
   is what appears on the cartouche and in the downloaded filename.

   `rfTitle(seed)` is deterministic: the same seed always gives the same title,
   which is what makes a shared seed reproduce a map rather than only its terrain.
   `rfWord(rng, n)` takes the caller's stream, for the labels inside a world where
   the ordering has to stay in step with the terrain. */
function rfNameRng(seed){
  const s = (typeof seed === 'number' && isFinite(seed)) ? seed : Math.floor(Math.random()*1e9);
  return mulberry32(s ^ 0x7a11e);
}
const RF_NAME = {
  onset: ['b','br','d','dr','f','g','gl','h','k','kr','l','m','n','p','r','s','sk','st','t','th','tr','v','w','z','sh','ch','gr'],
  // single vowels only: over 18 generated names the diphthongs produced
  // "Krauhourogh" and "Theiglaekraer" — names a person cannot say on the first
  // try, which is the one job a place name has.
  vowel: ['a','e','i','o','u','a','e','i','o','ai','ei','ou'],
  coda:  ['n','r','l','s','th','nd','rn','lm','sk','st',''],
};
function rfWord(rng, syllables){
  const n = syllables || (2 + Math.floor(rng()*2));
  let w = '';
  for(let k=0;k<n;k++){
    w += RF_NAME.onset[Math.floor(rng()*RF_NAME.onset.length)];
    w += RF_NAME.vowel[Math.floor(rng()*RF_NAME.vowel.length)];
    if(k === n-1) w += RF_NAME.coda[Math.floor(rng()*RF_NAME.coda.length)];
  }
  return w.charAt(0).toUpperCase() + w.slice(1);
}
function rfTitle(seed){
  const rng = rfNameRng(seed);
  // the title is not a realm: "Principality of X" belongs on a label inside the
  // map. A sheet is named for the land or the water it shows.
  const form = Math.floor(rng()*5);
  const mapWord = () => getLang()==='pt' && typeof ptName==='function' ? ptName(rng) : rfWord(rng);
  if(getLang()==='pt'){
    if(form===0){
      const name=mapWord(), place=['Costa de ','Extensão de ','Costa de ','Estuário de ','Terras de Fronteira de ','Ilhas de ','Estreito de ','Ermos de '][Math.floor(rng()*8)];
      return place+name;
    }
    if(form===1) return mapWord()+' e '+mapWord();
    if(form===2){
      const adj=Math.floor(rng()*9), noun=Math.floor(rng()*7);
      const adjectives=[['Estilhaçada','Estilhaçada','Estilhaçadas','Estilhaçado','Estilhaçados','Estilhaçadas','Estilhaçado'],['Inundada','Inundada','Inundadas','Inundado','Inundados','Inundadas','Inundado'],['Oca','Oca','Ocas','Oco','Ocos','Ocas','Oco'],['Dourada','Dourada','Douradas','Dourado','Dourados','Douradas','Dourado'],['Lamentosa','Lamentosa','Lamentosas','Lamentoso','Lamentosos','Lamentosas','Lamentoso'],['Silenciosa','Silenciosa','Silenciosas','Silencioso','Silenciosos','Silenciosas','Silencioso'],['Ardente','Ardente','Ardentes','Ardente','Ardentes','Ardentes','Ardente'],['Congelada','Congelada','Congeladas','Congelado','Congelados','Congeladas','Congelado'],['Esquecida','Esquecida','Esquecidas','Esquecido','Esquecidos','Esquecidas','Esquecido']];
      const nouns=['Costa','Extensão','Ilhas','Mar','Ermos','Terras de Fronteira','Estuário'];
      return nouns[noun]+' '+adjectives[adj][noun];
    }
    if(form===3){ const prefix=['Carta de','Levantamento de','Atlas de'][Math.floor(rng()*3)]; return prefix+' '+mapWord(); }
    const name=mapWord(), suffix=['Estuário de ','Vale de ','Vale de ','Colinas de ','Montanhas de ','Charnecas de '][Math.floor(rng()*6)];
    return suffix+name;
  }
  const FORMS = [
    () => 'The ' + mapWord() + ' ' + ['Reach','Expanse','Coast','Sound','Marches','Isles','Strait','Barrens'][Math.floor(rng()*8)],
    () => mapWord() + ' and ' + mapWord(),
    () => 'The ' + ['Shattered','Drowned','Hollow','Golden','Weeping','Quiet','Burning','Frozen','Forgotten'][Math.floor(rng()*9)] + ' ' + ['Coast','Reach','Isles','Sea','Wastes','Marches','Sound'][Math.floor(rng()*7)],
    () => 'The ' + ['Chart of','Survey of','Atlas of'][Math.floor(rng()*3)] + ' ' + mapWord(),
    () => mapWord() + ' ' + ['Sound','Hollow','Vale','Downs','Fells','Moors'][Math.floor(rng()*6)],
  ];
  return FORMS[form]();
}

/* ------------------------------------------------------- one-click hero ----
   The goal is a hero out of the app, and the shortest honest path to it is one
   press. Before this the shortest path was four: open the editor, pick a style,
   press Randomize, press Export — and the result came out titled "Realm 40601".

   `makeHero()` is that path, and it is deliberately the SAME path the app already
   takes: generateWorld, then render, then a canvas download. Nothing here is a
   special "export mode" that could drift from what the editor draws; the hero is
   the map, at print size.

   Sizes are the ones the export menu offers, so a hero is not a new concept. */
function makeHero(seed, width, type){
  const s = (typeof seed === 'number' && isFinite(seed)) ? seed : Math.floor(Math.random()*1e9);
  const px = width || 4096;
  const kind = type === 'jpeg' ? 'jpeg' : 'png';
  const label = document.getElementById('heroBtn');
  const restore = (txt) => { if(label){ label.disabled = false; label.textContent = txt; } };
  if(label){ label.disabled = true; label.textContent = 'Drawing…'; }
  // one frame, so the label paints before the main thread goes to work
  setTimeout(() => {
    try{
      openEditor('fantasy');
      generateWorld(s, { silent: true });
      const title = rfTitle(s);
      document.getElementById('mapName').value = title;
      fitView();
      const outH = Math.round(px * H / W);
      if(px * outH > 64e6) throw new Error('that size is too large for this browser');
      const out = makeCanvas(px, outH), g = out.getContext('2d');
      render(g, px, outH);
      const a = document.createElement('a');
      a.download = title.replace(/[^\w]+/g,'-').toLowerCase().replace(/^-|-$/g,'') + '-' + px + 'px.' + (kind === 'jpeg' ? 'jpg' : 'png');
      a.href = out.toDataURL('image/' + kind, .92);
      a.click();
      pushHistory();
      restore('Draw a hero');
      toast(t('toast.k.hero_drawn') + title + ' — ' + px + ' × ' + outH);
    }catch(err){
      restore('Draw a hero');
      toast(t('toast.k.could_not_draw_the_hero') + (err && err.message ? err.message : err));
      throw err;
    }
  }, 16);
  return s;
}

/* The second argument is the seed the card was drawn from.
   The home shows six plates and the page says "Choose one and the editor opens
   in that style". It did — in that style, and empty. Every card opened a blank
   sea with a frame, which is why the report was "the suggested maps on the home
   page do not open": they did open, onto nothing. With the seed, the card opens
   the map it advertised, and the title is regenerated from it as a hero does. */
function openEditor(style, seed){
  // The dashboard must be finished before the editor reads the same globals:
  // anything still queued or in flight is dropped, and the map is cleared, before
  // a single control is wired. Doing it in this order is what stops a plate that
  // finishes two seconds later from wiping the map under the pointer.
  document.getElementById('dashboard').style.display='none';
  abandonPlates();
  document.getElementById('livingWorld').hidden=true;
  document.getElementById('editor').hidden=false;
  S.style=style||'fantasy';
  document.getElementById('styleSelect').value=S.style;
  /* A new map starts with the defaults, not with whatever the last one had.
     S is one global object for the whole session, so "open a new map" used to
     carry over the previous map's frame, compass and grain: choose gold on one
     map, go back, open another, and the second was framed in gold before
     anything was asked for. The report — "the frame is still fixed, it should be
     optional" — was this plus the old gold default. S.frame is cleared rather
     than set, so the resolver and the select agree on 'none'. */
  S.frame = undefined;
  S.border = 'none';
  if(typeof S.showGrain === 'boolean') S.showGrain = true;
  /* Sprites were deferred on purpose while the home was showing (see
     loadSprites in sprites.js). An editor about to draw a map is the first
     thing that needs them, so this is where the deferral ends — before
     generateWorld below, which paints stamps. */
  if(typeof ensureSpritesScheduled === 'function') ensureSpritesScheduled('openEditor');
  paintWater();
  buildTerrainSwatches(); buildStampGrid(); buildLayers();
  setTool('select');
  if(typeof seed === 'number' && isFinite(seed)){
    /* A card's own world, not a random one: the plate on the home page was baked
       from this seed, so what opens is what was shown. generateWorld clears the
       object list and the canvases itself, so it goes before the first render. */
    S.history = []; S.hIndex = -1;
    generateWorld(seed, { silent: true, _resetHistory: true });
    if(typeof rfTitle === 'function') document.getElementById('mapName').value = rfTitle(seed);
  }
  requestAnimationFrame(()=>{ fitView(); render(); });
  if(S.history.length===0 && !(typeof worldPending === 'function' && worldPending())) pushHistory();

  // Autosave runs for the whole editing session. The editor opens on a blank
  // or randomised map; if a draft from an earlier session exists, the user is
  // offered it rather than having it forced under their hands.
  autosaveStart();
  offerAutosave();
}

function offerAutosave(){
  const info = autosaveInfo();
  const bar = document.getElementById('autosaveBar');
  if(!info || !bar) return;
  const when = new Date(info.at);
  const mins = Math.round((Date.now()-info.at)/60000);
  const age  = mins < 1 ? 'less than a minute ago'
             : mins < 60 ? mins+' minutes ago'
             : mins < 1440 ? Math.round(mins/60)+' hours ago'
             : Math.round(mins/1440)+' days ago';
  document.getElementById('autosaveMsg').innerHTML =
    t('autosave.founddetail', {name: info.name || t('editor.untilerealm'), age, kb: (info.size/1024|0)});
  bar.classList.add('show');
}
function showHelp(){document.getElementById('helpModal').classList.add('open')}
function showSkills(){document.getElementById('skillsModal').classList.add('open'); document.getElementById('skillsSection').scrollIntoView({behavior:'smooth'})}
function closeModal(id){document.getElementById(id).classList.remove('open')}
document.querySelectorAll('.modal-back').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('open')}));

/* ---------- self-test (in-app debugger) ---------- */
function runSelfTest(){
  document.getElementById('testModal').classList.add('open');
  const el=document.getElementById('testResults');
  const rows=[];
  const t=(name,fn)=>{ try{ const r=fn(); rows.push([name,!!r]); }catch(e){ rows.push([name,false,e.message]); } };
  t('Canvas exists & sized', ()=>canvas.width===W && canvas.height===H);
  t('All getElementById targets exist', ()=>{
    const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);
    return ['mapCanvas','mapName','styleSelect','spriteGrid','terrainSwatches','layersList','pixelCanvas'].every(id=>ids.includes(id));
  });
  t('Water painted', ()=>waterCtx.getImageData(10,10,1,1).data[3]>0);
  t('Terrain textures generate', ()=>Object.keys(TERRAINS).every(k=>getTexCanvas(k).width===160));
  t('Vector stamps defined (18)', ()=>STAMPS.length===18);
  t(`Sprite pack files referenced (${SPRITE_IDS.length})`, ()=>SPRITE_IDS.length===52);
  t('Sprites loaded', ()=>Object.keys(spriteImages).length>0);
  t('Random world generates objects', ()=>{ generateWorld(999,{silent:true}); return S.objects.length>10; });
  t('Render to offscreen (export path)', ()=>{ const c=makeCanvas(320,200); render(c.getContext('2d'),320,200); return c.getContext('2d').getImageData(160,100,1,1).data[3]>0; });
  t('Undo/redo history works', ()=>{ pushHistory(); const n=S.history.length; undo(); redo(); return S.history.length===n; });
  t('View system (CSS zoom)', ()=>{ fitView(); return canvas.style.width.length>0 && canvas.style.transform.includes('translate'); });
  el.innerHTML = rows.map(([n,ok,d])=>`<div class="test-row"><span>${n}${d?', '+d:''}</span><span class="${ok?'pass':'fail'}">${ok?'PASS':'FAIL'}</span></div>`).join('')
    + `<p style="margin-top:10px"><b>${rows.filter(r=>r[1]).length}/${rows.length} passed.</b> Full suite: <code>node tests/browser-test.mjs</code></p>`;
  // reset to blank after test generation
  landCtx.clearRect(0,0,W,H); terrainCtx.clearRect(0,0,W,H); if(typeof markPixelsDirty==='function') markPixelsDirty('all'); S.objects=[];S.texts=[];S.paths=[]; landDataCache=null; paintWater(); render();
}

/* test hook for Playwright */
function refreshPackNote(){
  const el=document.getElementById('spritePackNote'); if(!el) return;
  const ids=[...SPRITE_IDS, ...Object.keys(spriteImages)];
  const kit=ids.filter(id=>spriteSource[id]==='classic').length;
  const ai=ids.filter(id=>spriteSource[id]==='ai').length;
  el.innerHTML = ART_PACK==='ai'
    ? `Watercolour stamp pack — hand-painted, 256/128 px, in <code>sprites/ai/</code>.` +
      (kit? ` <b style="color:#a8422e">${kit} fell back to the kit</b>.` : '')
    : `Classic procedural kit in <code>sprites/</code>.`;
}
/* Switching packs is a choice the person makes, so it lives here rather than
   only on the test hook. Clearing the caches is the point: a stamp id maps to
   one file per pack, and the 128/256/64 art from the old pack must not survive
   the switch or the map keeps drawing the old pictures. */
function setArtPack(P){
  if(P !== 'ai' && P !== 'classic') return false;
  if(P === ART_PACK) return true;
  ART_PACK = P;
  try{ localStorage.setItem(ART_PACK_KEY, P); }catch(e){}
  Object.keys(spriteImages).forEach(k=>{ if(spriteSource[k] !== 'custom') delete spriteImages[k]; });
  Object.keys(spriteHiRes).forEach(k=>delete spriteHiRes[k]);
  ['smallSprites','smallWanted','hiWanted','spriteLoading'].forEach(n=>{
    const o = { smallSprites, smallWanted, hiWanted, spriteLoading }[n];
    Object.keys(o).forEach(k=>delete o[k]);
  });
  reloadSpritesNow(); refreshPackNote(); syncPackButtons();
  if(typeof render === 'function') render();
  return true;
}
/* The pack buttons are gone from the panel (see template.html): there is one
   pack to choose, so there is nothing to toggle. The function stays because
   callers ask "are the buttons in sync" and must get an answer, not a throw. */
function syncPackButtons(){ /* no buttons to sync */ }

window.__rf = { S, spriteImages, spriteSource, spriteHiRes, customSprites, stampDef, STAMPS,
  get LW(){ return LW; }, get lwTheme(){ return lwTheme; }, get lwTemper(){ return lwTemper; },
  generateWorld, render, fitView, runSelfTest, objCount:()=>S.objects.length,
  get artPack(){ return ART_PACK; }, setArtPack,
  activeStyle: ()=> typeof activeStyle==='function' ? activeStyle() : STYLES[S.style],
  get W(){return W}, get H(){return H}, get ratio(){return MAP_RATIO}, get layers(){return S.layers},
  snapshot, restore, paintLand, paintLight,
  historyStats: ()=> typeof historyStats==='function' ? historyStats() : null,
  stampGizmo: (o)=> typeof stampGizmo==='function' ? stampGizmo(o) : null,
  renderOverlay: ()=> typeof renderOverlay==='function' && renderOverlay(),
  setZenMode: (on)=> typeof setZenMode==='function' && setZenMode(on),
  setMeasureMode: (on)=> typeof setMeasureMode==='function' && setMeasureMode(on),
  measureStats: ()=> typeof measureDistanceInfo==='function' ? measureDistanceInfo() : null,
  importHeightmapImage: (img, sea)=> typeof importHeightmapImage==='function' ? importHeightmapImage(img, sea) : false,
  exportStampPack: (o)=> typeof exportStampPack==='function' ? exportStampPack(o) : null,
  importStampPack: (raw)=> typeof importStampPack==='function' ? importStampPack(raw) : Promise.resolve({ imported:0, ids:[], error:true }),
  exportStylePreset: (o)=> typeof exportStylePreset==='function' ? exportStylePreset(o) : null,
  importStylePreset: (raw)=> typeof importStylePreset==='function' ? importStylePreset(raw) : false,
  loadExternalMapImage: (img)=> typeof loadExternalMapImage==='function' ? loadExternalMapImage(img) : false,
  extractExternalMapLand: (o)=> typeof extractExternalMapLand==='function' ? extractExternalMapLand(o) : false,
  clearExternalMap: ()=> typeof clearExternalMap==='function' && clearExternalMap(),
  refImageState: ()=> S.refImage ? { visible: !!S.refImage.visible, opacity: S.refImage.opacity, includeExport: !!S.refImage.includeExport, w: S.refImage.img?.width||0, h: S.refImage.img?.height||0 } : null,
  lwParseDescription: (txt)=> typeof lwParseDescription==='function' ? lwParseDescription(txt) : null,
  lwApplyParsedSpec: (sp, run)=> typeof lwApplyParsedSpec==='function' && lwApplyParsedSpec(sp, run),
  lwExportStyledMap: (v, o)=> typeof lwExportStyledMap==='function' ? lwExportStyledMap(v, o) : null,
  get overlayCanvas(){ return overlayCanvas; },
  get lightCtx(){return lightCtx}, get shadeCtx(){return shadeCtx}, get landCtx(){return landCtx}, get terrainCtx(){return terrainCtx} };

/* ============================================================
   LIVING WORLD GENERATOR, staged world simulation
   Tectonics → Heightmap → Erosion → Climate → Hydrology →
   Biomes → Habitability → Peoples → Realms → History
   Grid 256×160, debug view per stage, antique final map.
   ============================================================ */
const GW=256, GH=160, GN=GW*GH;
const LW = window.LW = {
  running:false, view:'final', year:1000,
  // see lwGenerate: a cancelled run leaves ruins on the canvases, and a ruin
  // must not be exportable, openable in the editor, or offered as a map
  complete:false,
  height:new Float32Array(GN), tectonic:new Float32Array(GN), eroDelta:new Float32Array(GN),
  temp:new Float32Array(GN), precip:new Float32Array(GN), flow:new Float32Array(GN),
  coastDist:new Float32Array(GN), habit:new Float32Array(GN),
  plate:new Uint8Array(GN), boundary:new Uint8Array(GN), biome:new Uint8Array(GN),
  stress:new Float32Array(GN), bndDist:new Uint16Array(GN),
  culture:new Uint8Array(GN), realm:new Uint8Array(GN), lake:new Uint8Array(GN),
  riverCell:new Uint8Array(GN), seaLevel:0.5, plates:[], cultures:[], settlements:[], realms:[], rivers:[], events:[], snapshots:[]
};
const BIOMES=[
  {name:'Ocean', color:'#1d4a6b', terrain:null},
  {name:'Ice Cap', color:'#eef2f5', terrain:'snow'},
  {name:'Tundra', color:'#a8b89a', terrain:'tundra'},
  {name:'Alpine / Rock', color:'#8a8378', terrain:'rock'},
  {name:'Boreal Forest', color:'#3a5a2e', terrain:'forest'},
  {name:'Temperate Forest', color:'#4a7a3a', terrain:'forest'},
  {name:'Grassland', color:'#7fae4c', terrain:'grass'},
  {name:'Desert', color:'#d9a85e', terrain:'desert'},
  {name:'Savanna', color:'#c9b45e', terrain:'grass'},
  {name:'Jungle', color:'#2e6b3a', terrain:'forest'},
  {name:'Swamp', color:'#5a7a4a', terrain:'swamp'},
  {name:'Mangrove', color:'#6a8a5a', terrain:'swamp'}
];
const REALM_COLORS=['#c0392b','#3a7ca5','#7fae4c','#b8934f','#8e44ad','#d35400','#16a085','#c9a86a','#5a4a8a','#a83a5a'];
const LANGS=[
  {syl:['Ael','dor','tha','mir','sol','wyn','gar','eth','nor','sil'], suf:['ia','os','eth','ara','une','or']},
  {syl:['Kor','zan','ul','mek','dra','esh','oth','ur','gan','az'], suf:['ak','esh','or','ul','an']},
  {syl:['Fen','lir','a','wen','dor','syl','tha','riel','une','ael'], suf:['wen','dor','lir','a','eth']},
  {syl:['Bar','dum','gor','khaz','thra','mod','rin','dur','gim','li'], suf:['dum','gor','ak','im','or']},
  {syl:['Sha','ra','kha','men','tul','ira','qor','ash','un','ek'], suf:['ra','kha','un','ira','esh']},
  {syl:['Ny','xan','il','oth','ae','ri','seth','ul','or','ia'], suf:['xan','il','ae','oth','ri']},
  {syl:['Bel','gar','ion','tor','ess','al','dor','mir','an','th'], suf:['ion','ess','gar','tor','al']},
  {syl:['Ost','vik','rag','hal','fjor','skj','und','mar','sten','hol'], suf:['vik','land','mar','sten','hol']}
];
/* Theme vocabularies. Each theme biases the syllable pool so a world reads as
   one setting rather than generic fantasy: a nordic world gets frost-and-fjord
   names, a desert world gets caravan-and-oasis names, and so on. */
const LW_THEMES={
  classic:{syl:['Ael','dor','mir','sol','wyn','eth','nor'], suf:['ia','os','eth','ara','une'], words:{realm:['Kingdom','Duchy','Realm','March'],place:['Keep','Vale','Hollow','Crossing'],note:'high fantasy'}},
  nordic:{syl:['Fjor','skj','vik','hal','rag','sten','hol','und'], suf:['vik','land','mar','sten','hol'], words:{realm:['Jarldom','Clan','Hold','Thing'],place:['Fjord','Skar','Holm','Vik'],note:'frost, longships and runes'}},
  desert:{syl:['Sha','kha','men','tul','qor','ash','ira','zam'], suf:['ra','kha','un','ira','esh'], words:{realm:['Emirate','Sultanate','Caravan League','Tribe'],place:['Oasis','Wadi','Souk','Erg'],note:'caravans, oases and djinn'}},
  arcane:{syl:['Ny','xan','il','oth','ae','sy','vae','tal'], suf:['xan','il','ae','oth','ri'], words:{realm:['Conclave','Arcanum','Circle','Dominion'],place:['Spire','Ley','Sigil','Aether'],note:'floating towers and ley lines'}},
  fallen:{syl:['Ost','vel','thar','ru','mor','cal','dun','sep'], suf:['ium','ath','or','und','ex'], words:{realm:['Remnant','Successor State','Exarchate','Free Company'],place:['Ruin','Ash','Barren','Relic'],note:'a collapsed empire and its scavengers'}},
  coastal:{syl:['Mar','sel','cor','thal','is','nav','bre','lio'], suf:['is','mar','port','ay','een'], words:{realm:['Sea Kingdom','Trade League','Admiralty','Isles'],place:['Harbour','Sound','Reach','Bay'],note:'islands, sea kings and trade winds'}}
};
const LW_TEMPER={
  balanced:{traits:['Seafaring','Warlike','Scholarly','Nomadic','Devout','Mercantile'],war:0.5,trade:0.5,explore:0.5,note:'a bit of everything'},
  warlike:{traits:['Warlike','Warlike','Devout','Nomadic','Warlike','Seafaring'],war:0.82,trade:0.3,explore:0.45,note:'frequent wars, few treaties'},
  mercantile:{traits:['Mercantile','Seafaring','Mercantile','Scholarly','Nomadic','Mercantile'],war:0.28,trade:0.85,explore:0.6,note:'trade routes and city leagues'},
  scholarly:{traits:['Scholarly','Scholarly','Devout','Mercantile','Scholarly','Seafaring'],war:0.3,trade:0.55,explore:0.4,note:'slow expansion, many discoveries'},
  mystic:{traits:['Devout','Scholarly','Devout','Nomadic','Devout','Scholarly'],war:0.42,trade:0.4,explore:0.5,note:'omens, cults and strange ruins'},
  isolated:{traits:['Nomadic','Devout','Seafaring','Scholarly','Mercantile','Devout'],war:0.16,trade:0.32,explore:0.22,note:'few contacts, long peace'}
};
// Each stage is named for the thing on the map, and described by what the
// person will SEE after it runs. The descriptions used to name the technique —
// "Voronoi plates", "warped FBM noise", "hydraulic droplets + thermal talus",
// "Köppen-style classification" — which tells you how it is built and nothing
// about what you get. The method is documented in AUDIT.md and the README.
/* The eleven stages, by ID only. Their names and descriptions live in lang.js
   as `lw.stage.<id>` / `lw.stage.<id>.desc`, because they are read by a person,
   not by the generator — see t() there. */
const LW_STAGES=[{id:'plates'}, {id:'height'}, {id:'erosion'}, {id:'climate'}, {id:'rivers'}, {id:'biomes'}, {id:'peoples'}, {id:'realms'}, {id:'roads'}, {id:'history'}, {id:'final'}];
function lwBoxBlur(arr, radius, passes){
  const tmp=new Float32Array(arr.length);
  for(let p=0;p<passes;p++){
    // horizontal
    for(let y=0;y<GH;y++){
      let sum=0; const row=y*GW;
      for(let x=-radius;x<=radius;x++) sum+=arr[row+Math.max(0,Math.min(GW-1,x))];
      for(let x=0;x<GW;x++){
        tmp[row+x]=sum/(radius*2+1);
        sum-=arr[row+Math.max(0,Math.min(GW-1,x-radius))];
        sum+=arr[row+Math.max(0,Math.min(GW-1,x+radius+1))];
      }
    }
    // vertical
    for(let x=0;x<GW;x++){
      let sum=0;
      for(let y=-radius;y<=radius;y++) sum+=tmp[Math.max(0,Math.min(GH-1,y))*GW+x];
      for(let y=0;y<GH;y++){
        arr[y*GW+x]=sum/(radius*2+1);
        sum-=tmp[Math.max(0,Math.min(GH-1,y-radius))*GW+x];
        sum+=tmp[Math.max(0,Math.min(GH-1,y+radius+1))*GW+x];
      }
    }
  }
  return arr;
}
function lwIdx(x,y){return y*GW+x}
function lwTick(){return new Promise(r=>setTimeout(r,10))}
function lwTheme(){ return LW_THEMES[document.getElementById('lwTheme')?.value] || LW_THEMES.classic; }
function lwTemper(){ return LW_TEMPER[document.getElementById('lwTemper')?.value] || LW_TEMPER.balanced; }
function lwRandName(lang, r){
  /* Naming style override (FB3b): 'auto' preserves bilingual behavior (PT uses
     ptName, EN uses theme+culture syllables); explicit styles let any user pick
     Lusophone, High Fantasy, Nordic, Desert or Arcane names on demand. */
  const styleEl = typeof document !== 'undefined' ? document.getElementById('lwNameStyle') : null;
  const ns = styleEl ? styleEl.value : 'auto';
  if(ns === 'pt' && typeof ptName === 'function') return ptName(r, lang);
  if(ns === 'auto' && typeof getLang === 'function' && getLang() === 'pt' && typeof ptName === 'function') return ptName(r, lang);
  const L=LANGS[lang%LANGS.length];
  const T=(ns !== 'auto' && LW_THEMES[ns]) ? LW_THEMES[ns] : lwTheme();
  // the theme's own syllables are mixed into the language pool, so names sit
  // inside the chosen setting instead of always reading as generic fantasy
  // The theme carries the majority of the syllables; the language pool supplies
  // texture. Otherwise every culture's first syllable comes out of the same
  // base list and all worlds read alike.
  const syl = r()<0.72 ? T.syl : L.syl;
  const suf = r()<0.6 ? T.suf : L.suf;
  const pickDistinct = (pool, prev) => {
    let v = pool[Math.floor(r()*pool.length)];
    for(let k=0; k<6 && v.toLowerCase()===prev; k++) v = pool[Math.floor(r()*pool.length)];
    return v;
  };
  let s1 = syl[Math.floor(r()*syl.length)];
  let s2 = pickDistinct(syl, s1.toLowerCase());
  let n = s1 + s2.toLowerCase();
  let last = s2.toLowerCase();
  if(r()<0.6){
    const s3 = pickDistinct(syl, last);
    n += s3.toLowerCase();
    last = s3.toLowerCase();
  }
  const sf = pickDistinct(suf, last);
  n += sf;
  return n.charAt(0).toUpperCase()+n.slice(1);
}
const PT_THEME_WORDS={
  classic:{realm:['Reino','Ducado','Domínio','Marca'],place:['Forte','Vale','Covão','Vau']},
  nordic:{realm:['Jarlado','Clã','Bastião','Assembleia'],place:['Fiorde','Escarpa','Ilhote','Enseada']},
  desert:{realm:['Emirado','Sultanato','Liga das Caravanas','Tribo'],place:['Oásis','Uádi','Souq','Duna']},
  arcane:{realm:['Conclave','Arcano','Círculo','Domínio'],place:['Torre','Linha Ley','Selo','Éter']},
  fallen:{realm:['Remanescente','Estado Sucessor','Exarcado','Companhia Franca'],place:['Ruína','Cinza','Ermo','Relíquia']},
  coastal:{realm:['Reino do Mar','Liga de Comércio','Almirantado','Ilhas'],place:['Porto','Estreito','Baía','Enseada']}
};
function lwThemeKey(){ return document.getElementById('lwTheme')?.value || 'classic'; }
function lwThemeRealm(){
  const usePt = typeof getLang === 'function' && getLang() === 'pt';
  const w = (usePt && PT_THEME_WORDS[lwThemeKey()] ? PT_THEME_WORDS[lwThemeKey()].realm : lwTheme().words.realm);
  return w[Math.floor(Math.random()*w.length)];
}
function lwThemePlace(){
  const usePt = typeof getLang === 'function' && getLang() === 'pt';
  const w = (usePt && PT_THEME_WORDS[lwThemeKey()] ? PT_THEME_WORDS[lwThemeKey()].place : lwTheme().words.place);
  return w[Math.floor(Math.random()*w.length)];
}

