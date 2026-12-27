/* RealmForge — livingworld
   The whole Living World generator: ten stages, roads, history, rendering.
   Spliced into index.html by tools/build.py; do not edit the built file. */

/* ---------- cultures by hand ---------- */
// The generator invents cultures by default. This panel exists so a user who
// wants a specific world can name their peoples, pick each temperament and say
// how every pair regards one another — and get exactly that, while everything
// else (land, rivers, history) is still generated around them.
const CULT_REL = {
  ally:     {label:'Allied',    bias: 0.9,  war: -0.6},
  friendly: {label:'Friendly',  bias: 0.45, war: -0.25},
  neutral:  {label:'Neutral',   bias: 0.0,  war: 0.0},
  wary:     {label:'Wary',      bias:-0.4,  war: 0.3},
  hostile:  {label:'Hostile',   bias:-0.8,  war: 0.8}
};
function lwCultureState(){
  if(!window.__lwCults) window.__lwCults = { rows: [], rel: {} };
  return window.__lwCults;
}
function lwRelKey(a,b){ return a<b ? a+':'+b : b+':'+a; }
function lwAccentColour(k){
  const cols=['#b0492f','#2f6b8b','#7a8a2f','#8b5a9a','#b8862f','#3f7a52','#8b2f4a','#4a5a8b'];
  return cols[k%cols.length];
}
function lwRenderCultures(){
  const st = lwCultureState();
  const rowsEl = document.getElementById('lwCultRows');
  const relEl  = document.getElementById('lwRelGrid');
  rowsEl.innerHTML = '';
  st.rows.forEach((row, i) => {
    const d = document.createElement('div');
    d.className = 'cult-row';
    d.innerHTML =
      `<span class="swatch" style="background:${row.color}"></span>
       <input type="text" value="${row.name.replace(/"/g,'&quot;')}" placeholder="Culture ${i+1}" data-cult-name="${i}">
       <select data-cult-temper="${i}">
         ${Object.keys(LW_TEMPER).map(t =>
           `<option value="${t}"${t===row.temper?' selected':''}>${t}</option>`).join('')}
       </select>
       <button class="kill" data-cult-kill="${i}" title="Remove">×</button>`;
    rowsEl.appendChild(d);
  });
  // Relations as a list of pairs. A matrix of dropdowns needs more width than
  // the setup panel has, and half of it repeats itself because the relation is
  // symmetric; a plain list of every pair stays readable at 240px.
  const n = st.rows.length;
  relEl.style.gridTemplateColumns = '1fr';
  relEl.innerHTML = '';
  for(let a=0;a<n;a++){
    for(let b=a+1;b<n;b++){
      const key=lwRelKey(a,b);
      const cur=st.rel[key]||'neutral';
      const line=document.createElement('div');
      line.className='rel-line';
      line.innerHTML=`<span class="rel-a">${st.rows[a].name||('Culture '+(a+1))}</span>
        <select data-rel="${key}">${Object.entries(CULT_REL).map(([k,v])=>`<option value="${k}"${k===cur?' selected':''}>${v.label}</option>`).join('')}</select>
        <span class="rel-b">${st.rows[b].name||('Culture '+(b+1))}</span>`;
      relEl.appendChild(line);
    }
  }
  // wiring
  rowsEl.querySelectorAll('[data-cult-name]').forEach(inp=>{
    inp.oninput = () => { st.rows[+inp.dataset.cultName].name = inp.value; lwRenderCultures(); };
  });
  rowsEl.querySelectorAll('[data-cult-temper]').forEach(sel=>{
    sel.onchange = () => { st.rows[+sel.dataset.cultTemper].temper = sel.value; };
  });
  rowsEl.querySelectorAll('[data-cult-kill]').forEach(btn=>{
    btn.onclick = () => { st.rows.splice(+btn.dataset.cultKill,1); lwRenderCultures(); };
  });
  relEl.querySelectorAll('[data-rel]').forEach(sel=>{
    sel.onchange = () => { st.rel[sel.dataset.rel] = sel.value; };
  });
}
function lwSeedManualCultures(){
  const st = lwCultureState();
  if(st.rows.length) return;
  const n = +document.getElementById('lwCult').value || 5;
  for(let i=0;i<n;i++){
    st.rows.push({ name: '', temper: lwTemper().name || 'balanced', color: lwAccentColour(i) });
  }
  // give each row a suggested name in the current theme, so the panel opens
  // with something to edit rather than six empty boxes
  st.rows.forEach((row,i)=>{
    row.name = lwRandName(i%LANGS.length, mulberry32(7717+i*131));
    row.temper = lwTemper().name || 'balanced';
  });
  lwRenderCultures();
}
document.addEventListener('DOMContentLoaded', () => {
  const cb = document.getElementById('lwCultManual');
  if(!cb) return;
  cb.onchange = () => {
    const on = cb.checked;
    document.getElementById('lwCultEditor').hidden = !on;
    document.getElementById('lwCult').disabled = on;
    document.getElementById('lwCultHint').textContent = on
      ? 'Name each people, choose its temperament, then set how every pair regards one another. Land, rivers and history are generated around your choices.'
      : 'Leave this off and the generator invents the cultures. Turn it on to name them, choose their temperament and set how they regard one another.';
    if(on) lwSeedManualCultures();
  };
  document.getElementById('lwCultAdd').onclick = () => {
    const st = lwCultureState();
    st.rows.push({ name:'', temper: lwTemper().name || 'balanced', color: lwAccentColour(st.rows.length) });
    lwRenderCultures();
  };
});

function lwConfig(){
  return {
    seed:+document.getElementById('lwSeed').value||1,
    plates:+document.getElementById('lwPlates').value,
    land:+document.getElementById('lwLand').value/100,
    tect:+document.getElementById('lwTect').value/100,
    ero:+document.getElementById('lwEro').value/100,
    clim:+document.getElementById('lwClim').value/100,
    cult:+document.getElementById('lwCult').value,
    hist:+document.getElementById('lwHist').value,
    temper:document.getElementById('lwTemper')?.value||'balanced',
    theme:document.getElementById('lwTheme')?.value||'classic',
    scale:document.getElementById('lwScale')?.value||'continent',
    targetContinents:+(document.getElementById('lwTargetCont')?.value||0),
    shape:(window.__lwDescMod&&window.__lwDescMod.shape)||'normal',
    reliefDir:(window.__lwDescMod&&window.__lwDescMod.reliefDir)||'none',
    climDir:(window.__lwDescMod&&window.__lwDescMod.climDir)||'none',
    manualCults: (document.getElementById('lwCultManual')?.checked
                  && window.__lwCults && window.__lwCults.rows.length>=2)
                 ? { rows: window.__lwCults.rows.map(r=>({...r})), rel: {...window.__lwCults.rel} }
                 : null,
    name:document.getElementById('lwName').value||t('lw.untitled')
  };
}
function lwSetStage(id, state){
  const row=document.querySelector(`.stage-row[data-stage="${id}"]`);
  if(!row) return;
  row.classList.remove('running','done');
  if(state) row.classList.add(state);
}
function lwBuildStageList(){
  const el=document.getElementById('lwStages');
  if(!el) return;
  el.innerHTML='';
  LW_STAGES.forEach(st=>{
    const d=document.createElement('div'); d.className='stage-row'+(st.id===LW.view?' active':'');
    d.dataset.stage=st.id;
    d.innerHTML=`<span class="dot"></span><span>${t('lw.stage.'+st.id)}<small>${t('lw.stage.'+st.id+'.desc')}</small></span>`;
    d.title = t('lw.stage.'+st.id) + ' — ' + t('lw.stage.'+st.id+'.desc');
    d.onclick=()=>{ LW.view=st.id; lwBuildStageList(); lwBuildTabs(); lwRenderView(); };
    el.appendChild(d);
  });
}
const LW_CURATED_VIEWS=['height','climate','rivers','biomes','peoples','roads','final'];
function lwBuildTabs(){
  const el=document.getElementById('lwTabs');
  if(!el) return;
  el.innerHTML='';
  LW_STAGES.filter(st=>LW_CURATED_VIEWS.includes(st.id)).forEach(st=>{
    const b=document.createElement('button'); b.className='lw-tab'+(st.id===LW.view?' active':'');
    b.textContent=t('lw.stage.'+st.id);
    b.onclick=()=>{ LW.view=st.id; lwBuildStageList(); lwBuildTabs(); lwRenderView(); };
    el.appendChild(b);
  });
}
function lwSmallCanvas(){
  const c=makeCanvas(GW,GH); return {c, g:c.getContext('2d')};
}
function lwBlit(small, smooth){
  const cv=document.getElementById('lwCanvas'), g=cv.getContext('2d');
  g.save(); g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,cv.width,cv.height);
  g.imageSmoothingEnabled=smooth!==false;
  g.drawImage(small,0,0,cv.width,cv.height);
  g.restore();
}
function lwLegendLabel(label){
  return (typeof t === 'function' && T && T['lw.legend.' + label]) ? t('lw.legend.' + label) : label;
}
function lwLegend(items){
  const el=document.getElementById('lwLegend'); el.innerHTML='';
  items.forEach(([label,color])=>{
    const s=document.createElement('span');
    const sw=document.createElement('i');
    sw.className='legend-swatch';
    sw.style.background=color;
    s.appendChild(sw);
    s.appendChild(document.createTextNode(lwLegendLabel(label)));
    el.appendChild(s);
  });
}
function lwIsLand(i){ return LW.height[i] > LW.seaLevel && !LW.lake[i]; }

// Pressing "Quick generate" used to open the generator with whatever seed was
// in the box — 424242 on first load, and unchanged after that — so every press
// rebuilt the same world. The Dice button was the only way to reseed and nothing
// said so. This is the home button's job now: roll, then build.
function lwQuickGenerate(){
  openLivingWorld();
  const roll=()=>Math.floor(Math.random()*900000)+10000;
  document.getElementById('lwSeed').value=roll();
  // the stage list is rebuilt by lwGenerate, so a short wait is enough for the
  // view to settle; the generator refuses to run twice at once anyway
  setTimeout(()=>lwGenerate(), 300);
}

/* ---------- the preview that was never there -------------------------------
   The generator takes about 1.5 s for a whole world, and the settings panel sat
   next to an empty blue canvas saying "Configure a world, then press Generate".
   Nothing was wired to the sliders but their own labels, so the report was
   "the Living World does not show the map preview": it showed one, but only
   after a press nobody had been told was required, and never again after that.
   Now every settings change redraws, debounced so a slider drag does not queue
   nine worlds. The first visit generates on its own for the same reason a
   drawing app does not open on a blank sheet you must summon. */
let lwPreviewTimer = null;
function lwPreviewSoon(){
  if(LW.running) return;            // a run in flight will draw its own result
  clearTimeout(lwPreviewTimer);
  lwPreviewTimer = setTimeout(() => {
    // Only on the screen somebody can see, and not in the middle of a run.
    if(document.getElementById('livingWorld').hidden || LW.running || lwCancelled) return;
    lwGenerate();
  }, 450);
}
/* Set when the person cancels a run. Back, or an explicit press, clears it; a
   debounced preview does not. Without this the auto-preview re-ran the world three
   seconds after a cancel — measured: cancel at 350 ms, and 3 s later
   LW.complete was true with 36 settlements, a world nobody asked for. The
   cancelled-world has to stay cancelled, which is the whole contract of the
   lw-cancel suite. */
let lwCancelled = false;
function lwAutoPreview(){
  if(LW.settlements.length || LW.running || lwCancelled) return;
  lwPreviewSoon();
}
/* The first change on a screen that has never generated: the text still says
   "Configure a world, then press Generate", and the first slider the person
   touches should draw. After that the debounced preview takes over. */
function lwFirstTouchPreview(){
  /* Only two reasons to refuse: a run already going, or one cancelled and still
     on screen. NOT `LW.settlements.length` — the first version copied that guard
     from lwAutoPreview, and it made the preview follow exactly one change: after
     the first world existed, every later slider moved a value that nothing
     redrew. Measured: change Land to 48 with a world already drawn, and the
     canvas was identical five seconds later. */
  if(LW.running || lwCancelled) return;
  lwPreviewSoon();
}

/* Leaving the screen mid-run used to leave the generator working: measured,
   back was pressed 600 ms in with 10 of the 11 stages still to go, and all ten
   ran anyway (~1.5 s of CPU for a screen nobody was looking at, which then
   blocked whatever the person did next). Nothing threw and nothing was shown —
   the dashboard simply felt slow for a second and a half.

   A run now carries a token. Leaving bumps the token, and the run checks it at
   every stage boundary (each `await lwTick()` is one) and drops out. The token
   is a counter rather than a boolean so a second Generate after a cancel cannot
   be killed by the first run's check. */
let lwRunToken = 0;
function lwCancel(){
  clearTimeout(lwPreviewTimer); lwPreviewTimer = null;
  if(!LW.running) return false;
  lwCancelled = true;
  lwRunToken++;                 // every await in flight now belongs to a dead run
  LW.running = false;
  // drop the half-run's stage marks too: a row left on "running" reads as a
  // generation still going, and the next run starts with stale ticks
  document.querySelectorAll('#lwStages .stage-row').forEach(r => r.classList.remove('running','done'));
  lwSetStage('final', null);
  const st = document.getElementById('lwStatus');
  if(st) st.textContent = t('lw.cancelled');
  const pr = document.getElementById('lwProgress');
  if(pr) pr.style.width = '0%';
  return true;
}

async function lwGenerate(){
  clearTimeout(lwPreviewTimer); lwPreviewTimer = null;
  if(LW.running) return;
  lwCancelled = false;      // an explicit press is a request; take it
  LW.running=true;
  // true only when the last stage ran to completion. A cancelled run leaves
  // ruins on the canvases, and "Export heightmap" or "Open in editor" on a ruin
  // is a promise the world cannot keep.
  LW.complete=false;
  const myRun = ++lwRunToken;
  // One guard, checked after every stage. `lwTick` is the only yield in the
  // generator, so this is the only place a cancel can land.
  const alive = () => myRun === lwRunToken;
  // A cancelled run leaves the panel describing a stage that is no longer
  // running: each stage writes its own "Stage N/9..." BEFORE it yields, so if the
  // cancel lands on that yield, the label the user sees is the stage that was
  // about to start. Measured in the suite: "Stage 5/9, Rivers & lakes (flow
  // accumulation)…" on screen after Back, while the status had been set to
  // "Cancelled" a moment earlier — the stage label simply won.
  // A dead run has one ending, and this is it.
  const stopDead = () => {
    LW.running = false;
    lwSetStage('final', null);
    document.querySelectorAll('#lwStages .stage-row').forEach(r => r.classList.remove('running','done'));
    const st = document.getElementById('lwStatus');
    if(st) st.textContent = t('lw.cancelled');
    const pr = document.getElementById('lwProgress');
    if(pr) pr.style.width = '0%';
  };
  const cfg=lwConfig();
  const r=mulberry32(cfg.seed);
  const total=LW_STAGES.length;
  const setProg=(n)=>{ document.getElementById('lwProgress').style.width=Math.round(n/total*100)+'%'; };
  const status=(t)=>{ document.getElementById('lwStatus').textContent=t; };
  // reset
  LW.plate.fill(0); LW.boundary.fill(0); LW.biome.fill(0); LW.culture.fill(255); LW.realm.fill(255); LW.lake.fill(0); LW.riverCell.fill(0);
  LW.plates=[]; LW.cultures=[]; LW.settlements=[]; LW.realms=[]; LW.rivers=[]; LW.roads=[]; LW.events=[]; LW.snapshots=[];
  LW.year=cfg.hist; document.getElementById('lwYear').max=cfg.hist; document.getElementById('lwYear').value=cfg.hist; document.getElementById('lwYearVal').textContent=cfg.hist;
  lwBuildStageList();

  /* ---- Stage 1: Tectonics ---- */
  lwSetStage('plates','running'); status(t('lw.prog.plates')); await lwTick(); if(!alive()){ stopDead(); return; } {
    const N=cfg.plates;
    // farthest-point sampling for seeds
    const seeds=[{x:r()*GW,y:r()*GH}];
    while(seeds.length<N){
      let best=null,bestD=-1;
      for(let t=0;t<160;t++){
        const cx=r()*GW, cy=r()*GH;
        let md=1e9; seeds.forEach(s=>{md=Math.min(md,(cx-s.x)**2+(cy-s.y)**2)});
        if(md>bestD){bestD=md;best={x:cx,y:cy}}
      }
      seeds.push(best);
    }
    LW.plates=seeds.map((s,i)=>({x:s.x,y:s.y,vx:(r()-0.5)*2*cfg.tect,vy:(r()-0.5)*2*cfg.tect,oceanic:r()<0.4}));
    if(cfg.targetContinents>0){
      // Pick K well-spaced interior plates as continental cores and the rest oceanic
      const K=Math.min(cfg.targetContinents, LW.plates.length);
      const interior=LW.plates.map((pl,idx)=>({idx,d:Math.hypot(pl.x/GW-0.5,pl.y/GH-0.5)})).sort((a,b)=>a.d-b.d);
      const chosen=[];
      for(const cand of interior){
        if(chosen.length>=K) break;
        const p0=LW.plates[cand.idx];
        if(chosen.every(ci=>Math.hypot((p0.x-LW.plates[ci].x)/GW,(p0.y-LW.plates[ci].y)/GH)>0.22/Math.sqrt(K))) chosen.push(cand.idx);
      }
      for(const cand of interior){ if(chosen.length>=K) break; if(!chosen.includes(cand.idx)) chosen.push(cand.idx); }
      LW.plates.forEach((pl,idx)=>{ pl.oceanic=!chosen.includes(idx); });
    }
    for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){
      let bi=0,bd=1e9;
      for(let i=0;i<N;i++){const d=(x-seeds[i].x)**2+(y-seeds[i].y)**2; if(d<bd){bd=d;bi=i}}
      LW.plate[lwIdx(x,y)]=bi;
    }
    // boundaries + stress
    for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){
      const i=lwIdx(x,y), p=LW.plate[i], me=LW.plates[p];
      let stress=0, bnd=0;
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{
        const nx=x+dx, ny=y+dy; if(nx<0||ny<0||nx>=GW||ny>=GH) return;
        const ni=lwIdx(nx,ny), np=LW.plate[ni]; if(np===p) return;
        const other=LW.plates[np];
        const rvx=me.vx-other.vx, rvy=me.vy-other.vy;
        const dot=rvx*dx+rvy*dy;
        if(dot>0.12){stress+=dot; bnd=1}
        else if(dot<-0.12){stress+=Math.abs(dot)*0.4; if(!bnd)bnd=2}
        else if(!bnd) bnd=3;
      });
      LW.boundary[i]=bnd;
      LW.stress[i]=stress;
    }
    // distance to nearest plate boundary (BFS), so uplift fades smoothly inland
    const bq=[]; let bqh=0;
    for(let i=0;i<GN;i++){ if(LW.boundary[i]){ LW.bndDist[i]=0; bq.push(i); } else LW.bndDist[i]=999; }
    while(bqh<bq.length){
      const i=bq[bqh++], x=i%GW, y=(i/GW)|0;
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{
        const nx=x+dx, ny=y+dy; if(nx<0||ny<0||nx>=GW||ny>=GH) return;
        const ni=lwIdx(nx,ny);
        if(LW.bndDist[ni]>LW.bndDist[i]+1){ LW.bndDist[ni]=LW.bndDist[i]+1; bq.push(ni); }
      });
    }
    // smooth tectonic field: plate base + boundary uplift that decays over ~10 cells
    for(let i=0;i<GN;i++){
      const pl=LW.plates[LW.plate[i]];
      const base=pl?(pl.oceanic?-0.28:0.1):0;
      const uplift=Math.min(1.0, LW.stress[i]) * Math.exp(-LW.bndDist[i]/10);
      LW.tectonic[i]=base+uplift*0.55;
    }
    // 3 box-blur passes kill any 1-cell lines (hexagon edges)
    for(let pass=0;pass<3;pass++){
      const tmp=Float32Array.from(LW.tectonic);
      for(let y=1;y<GH-1;y++) for(let x=1;x<GW-1;x++){
        const i=lwIdx(x,y);
        LW.tectonic[i]=(tmp[i]*4 + tmp[i-1] + tmp[i+1] + tmp[i-GW] + tmp[i+GW])/8;
      }
    }
  }
  lwSetStage('plates','done'); setProg(1); LW.view='plates'; lwBuildTabs(); lwRenderView(); /* ---- Stage 2: Heightmap ---- */
  lwSetStage('height','running'); status(t('lw.prog.height')); await lwTick(); if(!alive()){ stopDead(); return; }
  {
    let mn=1e9,mx=-1e9;
    // 1) hard plate base (oceanic low, continental high, with boundary swell)
    const base=new Float32Array(GN);
    for(let i=0;i<GN;i++){
      const pl=LW.plates[LW.plate[i]];
      const isOcean=pl&&pl.oceanic;
      base[i]=(isOcean?-0.42:0.30) + Math.min(1,LW.stress[i])*Math.exp(-LW.bndDist[i]/16)*0.45*cfg.tect;
    }
    // 2) large blur melts Voronoi edges into natural continent masses (no straight lines)
    lwBoxBlur(base, 7, 3);
    // 3) warped FBM on top gives irregular coasts and ranges; no ridged line network
    const raw=new Float32Array(GN);
    for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){
      const wx=x+42*(fbm(x*0.009+9,y*0.009+3,3)-0.5)*2;
      const wy=y+42*(fbm(x*0.009+31,y*0.009+17,3)-0.5)*2;
      const detail=fbm(wx*0.018,wy*0.018,5);
      const warp=fbm(wx*0.006+80,wy*0.006+22,2);
      const v=base[lwIdx(x,y)]*0.95 + (detail-0.5)*0.85 + (warp-0.5)*0.5;
      raw[lwIdx(x,y)]=v; if(v<mn)mn=v; if(v>mx)mx=v;
    }
    for(let i=0;i<GN;i++) LW.height[i]=(raw[i]-mn)/(mx-mn);
    // FB5 etapa 2 + FB6: when targetContinents (1..6) is set (and not archipelago),
    // synthesize K well-separated organic continental domes with FBM coastlines and
    // guaranteed oceanic straits so tectonic plates / noise never merge or invent extra continents.
    if(cfg.targetContinents > 0 && cfg.shape !== 'archipelago'){
      const K = Math.max(1, Math.min(6, cfg.targetContinents));
      const centers = [];
      if(K === 1){
        centers.push([0.50 + (r()-0.5)*0.16, 0.50 + (r()-0.5)*0.14]);
      } else {
        const minSep = K===2 ? 0.34 : K===3 ? 0.28 : K===4 ? 0.24 : K===5 ? 0.21 : 0.18;
        for(let c=0;c<K;c++){
          let placed = false;
          for(let attempt=0;attempt<60;attempt++){
            const cx = 0.16 + r()*0.68, cy = 0.18 + r()*0.64;
            if(centers.every(([px,py]) => Math.hypot((cx-px)*1.3, cy-py) >= minSep)){
              centers.push([cx, cy]); placed = true; break;
            }
          }
          if(!placed){
            const ang = (c / K) * Math.PI * 2 + r()*0.7;
            const rad = 0.22 + r()*0.14;
            centers.push([
              Math.max(0.15, Math.min(0.85, 0.5 + Math.cos(ang)*rad)),
              Math.max(0.17, Math.min(0.83, 0.5 + Math.sin(ang)*rad))
            ]);
          }
        }
      }
      const contMeta = centers.map(([cx,cy]) => {
        const ang = r() * Math.PI * 2;
        return {
          cx, cy,
          cosA: Math.cos(ang), sinA: Math.sin(ang),
          sx: 0.72 + r()*0.65, sy: 0.72 + r()*0.65,
          rScale: 0.82 + r()*0.36
        };
      });
      const baseR = (K===1?0.42:K===2?0.30:K===3?0.26:K===4?0.23:K===5?0.20:0.185) * (0.85 + cfg.land*0.5);
      for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){
        const i = lwIdx(x,y), u = x/(GW-1), v = y/(GH-1);
        const wu = u + (fbm(x*0.022+7, y*0.022+13, 4)-0.5)*0.22 + (fbm(x*0.055+19, y*0.055+29, 3)-0.5)*0.08;
        const wv = v + (fbm(x*0.022+31, y*0.022+47, 4)-0.5)*0.22 + (fbm(x*0.055+53, y*0.055+61, 3)-0.5)*0.08;
        let d1=1e9, d2=1e9, c1=contMeta[0];
        for(let c=0;c<contMeta.length;c++){
          const m = contMeta[c];
          const dx0 = (wu - m.cx)*1.42, dy0 = (wv - m.cy);
          const rx = (dx0*m.cosA + dy0*m.sinA) / m.sx;
          const ry = (-dx0*m.sinA + dy0*m.cosA) / m.sy;
          const dd = Math.hypot(rx, ry) / m.rScale;
          if(dd < d1){ d2 = d1; d1 = dd; c1 = m; }
          else if(dd < d2){ d2 = dd; }
        }
        let dome = Math.max(0, 1 - Math.pow(d1 / baseR, 1.75));
        // Guaranteed ocean strait along bisectors so continents never bridge
        let sep = 1;
        if(K > 1){
          const tSep = Math.max(0, Math.min(1, (d2 - d1) / 0.085));
          sep = tSep * tSep * (3 - 2 * tSep);
        }
        // Optional C-shape or Ring carve on primary continent
        if(cfg.shape === 'cshape' && K === 1){
          const dx = (wu - c1.cx)*1.42, dy = (wv - c1.cy), dist = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx);
          if(dist < baseR*0.42 || (Math.abs(ang) < 0.62 && dx > 0)) dome *= 0.08;
        } else if(cfg.shape === 'ring' && K === 1){
          const dist = Math.hypot((wu - c1.cx)*1.42, (wv - c1.cy));
          if(dist < baseR*0.40) dome *= 0.08;
        }
        const ridge = fbm(x*0.022+11, y*0.022+5, 4) * (0.4 + 0.5*cfg.tect);
        let h = dome * sep * (0.58 + 0.42 * ridge);
        if(h > 0.05){
          if(cfg.reliefDir==='north') h += (1-v)*0.18;
          else if(cfg.reliefDir==='south') h += v*0.18;
          else if(cfg.reliefDir==='west') h += (1-u)*0.18;
          else if(cfg.reliefDir==='east') h += u*0.18;
          else if(cfg.reliefDir==='center') h += Math.max(0, 1-Math.hypot((u-0.5)*2,(v-0.5)*2))*0.18;
        }
        LW.height[i] = Math.max(0, Math.min(1, h));
      }
    } else if((cfg.shape&&cfg.shape!=='normal') || (cfg.reliefDir&&cfg.reliefDir!=='none')){
      for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){
        const i=lwIdx(x,y), u=x/(GW-1), v=y/(GH-1);
        const dx=(u-0.5)*2, dy=(v-0.5)*2, dist=Math.hypot(dx,dy);
        let h=LW.height[i];
        if(cfg.shape==='ring'){
          const ring=Math.exp(-Math.pow((dist-0.56)/0.22,2));
          h = h*0.45 + ring*0.62 - (dist<0.28?0.36:0);
        } else if(cfg.shape==='cshape'){
          const ring=Math.exp(-Math.pow((dist-0.54)/0.24,2));
          const ang=Math.atan2(dy,dx);
          const gap=(Math.abs(ang)<0.68 && dx>0.02) ? 0.52 : 0;
          h = h*0.42 + ring*0.64 - gap - (dist<0.24?0.30:0);
        } else if(cfg.shape==='twin'){
          const d1=Math.hypot((u-0.28)*2.3,(v-0.5)*1.7), d2=Math.hypot((u-0.72)*2.3,(v-0.5)*1.7);
          const domes=Math.max(Math.exp(-d1*d1*1.4), Math.exp(-d2*d2*1.4));
          const strait=Math.exp(-Math.pow((u-0.5)/0.09,2))*0.45;
          h = h*0.45 + domes*0.58 - strait;
        } else if(cfg.shape==='continent'){
          const dome=Math.max(0, 1 - dist*dist*0.95);
          h = h*0.55 + dome*0.48;
        } else if(cfg.shape==='archipelago'){
          const hi=fbm(x*0.055+19,y*0.055+7,3);
          h = h*0.40 + hi*0.60;
        }
        if(cfg.reliefDir==='north') h += (1-v)*0.16;
        else if(cfg.reliefDir==='south') h += v*0.16;
        else if(cfg.reliefDir==='west') h += (1-u)*0.16;
        else if(cfg.reliefDir==='east') h += u*0.16;
        else if(cfg.reliefDir==='center') h += Math.max(0,1-dist)*0.18;
        LW.height[i]=Math.max(0,Math.min(1,h));
      }
    }
    // The living world ran its continents into the frame for the same reason the
    // quick generator did: the height field fills the rectangle and the sea level
    // is a percentile. Measured, 5-6% of the land of every world touched the outer
    // ring. The same smoothstep falloff over the outer 8% of the map keeps water
    // at the margin; it is applied after normalisation and before the sea level is
    // taken, so the land share the user asked for is still what they get.
    // Shape the height field according to the chosen map proportion:
    // - island: single centered landmass ringed by wide sea
    // - archipelago: higher-frequency noise carving island chains and straits
    // - regional: sweeping mainland filling most of the sheet with one open coast
    // - continent / world: tectonic multi-mass layout with clean margin falloff
    {
      const sc = (cfg.targetContinents > 0 && cfg.shape !== 'archipelago') ? 'world' : (cfg.scale || 'continent');
      const m = sc === 'regional' ? 0.04 : (sc === 'island' ? 0.14 : 0.08);
      for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){
        const i = lwIdx(x,y);
        const u = x/(GW-1), v = y/(GH-1);
        const e = Math.min(1, Math.min(Math.min(u,1-u), Math.min(v,1-v)) / m);
        const edge = e*e*(3-2*e);
        if(sc === 'island'){
          const d = Math.hypot((u - 0.5) * 1.15, (v - 0.5) * 1.25);
          LW.height[i] = LW.height[i] * 0.72 + Math.max(0, 1 - d * 1.65) * 0.58 - (1 - edge) * 0.60;
        } else if(sc === 'archipelago'){
          const isl = fbm(x * 0.045 + 13, y * 0.045 + 7, 4);
          LW.height[i] = LW.height[i] * 0.58 + (isl - 0.42) * 0.78 - (1 - edge) * 0.55;
        } else if(sc === 'regional'){
          const coast = Math.max(0, (u - 0.72) * 1.6);
          LW.height[i] = LW.height[i] * 0.85 + 0.18 - coast * 0.48 - (1 - edge) * 0.25;
        } else {
          LW.height[i] -= (1-edge)*0.55;
        }
      }
    }
    const sorted=Float32Array.from(LW.height).sort();
    LW.seaLevel=sorted[Math.floor(GN*(1-cfg.land))];
    }
  lwSetStage('height','done'); setProg(2); LW.view='height'; lwBuildTabs(); lwRenderView(); /* ---- Stage 3: Erosion ---- */
  lwSetStage('erosion','running'); status(t('lw.prog.erosion')); await lwTick(); if(!alive()){ stopDead(); return; }
  {
    LW.eroDelta.fill(0);
    const h=LW.height;
    // thermal talus passes
    const passes=2+Math.round(cfg.ero*3);
    for(let p=0;p<passes;p++){
      for(let y=1;y<GH-1;y++) for(let x=1;x<GW-1;x++){
        const i=lwIdx(x,y); if(h[i]<=LW.seaLevel) continue;
        [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{
          const ni=lwIdx(x+dx,y+dy), diff=h[i]-h[ni];
          if(diff>0.045){ const move=(diff-0.045)*0.25*cfg.ero; h[i]-=move; h[ni]+=move; LW.eroDelta[i]-=move; LW.eroDelta[ni]+=move; }
        });
      }
    }
    // hydraulic droplets
    const drops=Math.round(2500+cfg.ero*5500);
    for(let d=0;d<drops;d++){
      let x=2+Math.floor(r()*(GW-4)), y=2+Math.floor(r()*(GH-4));
      let sediment=0;
      for(let s=0;s<26;s++){
        const i=lwIdx(x,y); if(h[i]<=LW.seaLevel) break;
        // gradient to lowest neighbor
        let bx=x,by=y,bh=h[i];
        [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]].forEach(([dx,dy])=>{
          const nh=h[lwIdx(x+dx,y+dy)]; if(nh<bh){bh=nh;bx=x+dx;by=y+dy}
        });
        if(bx===x&&by===y){ // flat: deposit
          h[i]+=sediment*0.5; LW.eroDelta[i]+=sediment*0.5; break;
        }
        const erode=Math.min(0.012*cfg.ero+0.002, h[i]-bh);
        h[i]-=erode; LW.eroDelta[i]-=erode; sediment+=erode;
        x=bx; y=by;
        if(sediment>0.05){ const ni=lwIdx(x,y); h[ni]+=sediment*0.6; LW.eroDelta[ni]+=sediment*0.6; sediment*=0.4; }
      }
    }
  }
  lwSetStage('erosion','done'); setProg(3); LW.view='erosion'; lwBuildTabs(); lwRenderView();

  /* ---- Stage 4: Climate ---- */
  lwSetStage('climate','running'); status(t('lw.prog.climate')); await lwTick(); if(!alive()){ stopDead(); return; }
  {
    // Two fields, because one was doing two jobs badly under a name that only
    // described one of them.
    //
    // `LW.coastDist` is the distance FROM WATER, in cells: zero on the sea and
    // rising inland. Climate and mangroves read it that way, and they read it
    // right (rain falls off with distance from the sea). It is NOT "distance to
    // the coast" for a settlement, though the port rule assumed it was:
    // `coastDist[cell] <= 2` is true for EVERY sea cell and false for every land
    // cell, so the port check only ever passed for a cell that was water — and a
    // settlement is never on water. Measured: 28 192 sea cells, all of them
    // reading coastDist 0, and 0 to 2 ports in 36 settlements across five seeds.
    //
    // `LW.seaDist` is the distance FROM LAND: zero on the coast and rising
    // seaward. It is what a harbour and a ship both need, and what was missing.
    const bfs = (isSource) => {
      const d = new Float32Array(GN).fill(999);
      const q = []; let qh = 0;
      for (let i = 0; i < GN; i++) if (isSource(i)) { d[i] = 0; q.push(i); }
      while (qh < q.length) {
        const i = q[qh++], x = i % GW, y = (i / GW) | 0;
        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const nx = x+dx, ny = y+dy;
          if (nx<0||ny<0||nx>=GW||ny>=GH) continue;
          const ni = lwIdx(nx, ny);
          if (d[ni] > d[i] + 1) { d[ni] = d[i] + 1; q.push(ni); }
        }
      }
      return d;
    };
    LW.coastDist = bfs(i => LW.height[i] <= LW.seaLevel);   // from water, inland
    // `coastDist` is 0 on the sea and 1, 2, 3... inland, which IS "distance to the
    // coast" for anything on land: a settlement on the shore reads 1. The old port
    // rule (`coastDist <= 2`) was therefore not measuring the wrong thing — it was
    // simply too weak, because the ranking is habitability, where a river valley
    // (+0.25) always beats a shore (+0.15). Measured: 0 to 2 of 36 settlements
    // landed within 3 cells of the water. A harbour has to be picked FOR being a
    // harbour, which is what coastalRanked does below.
    // Distance from the coast OUT TO SEA, for ships: 0 on land, 1 at the shore,
    // rising as you go offshore. This is a second BFS seeded on land, and it is
    // the field the monster/ship rules need — the first version of this ignored
    // the seed and produced 0 everywhere on land, which made every sea cell look
    // like a shoreline.
    LW.seaDist = bfs(i => LW.height[i] > LW.seaLevel);
    const climOff=(cfg.clim-0.5)*10;
    for(let y=0;y<GH;y++){
      const lat=(y/GH-0.5)*2;
      const zonal=1700*Math.exp(-Math.pow(Math.abs(lat)-0.08,2)/0.07)+650*Math.exp(-Math.pow(Math.abs(lat)-0.55,2)/0.05)+220;
      for(let x=0;x<GW;x++){
        const i=lwIdx(x,y);
        const hNorm=Math.max(0,(LW.height[i]-LW.seaLevel)/(1-LW.seaLevel||1));
        LW.temp[i]=29-36*Math.abs(lat)-hNorm*13+climOff;
        // wind direction by band (for orographic lookup)
        const windX=Math.abs(lat)<0.3?-1:(Math.abs(lat)<0.65?1:-1);
        const ux=Math.max(0,Math.min(GW-1,x-windX*3)), uy=y;
        const upH=LW.height[lwIdx(ux,uy)];
        let p=zonal*(0.45+0.55*Math.exp(-LW.coastDist[i]/55));
        if(upH>LW.height[i]+0.03) p*=1.55; else if(upH<LW.height[i]-0.03) p*=0.62;
        if(cfg.climDir==='north_cold') LW.temp[i] -= (1 - y/GH)*10;
        else if(cfg.climDir==='south_cold') LW.temp[i] -= (y/GH)*10;
        else if(cfg.climDir==='north_dry'){ p *= (0.35 + 0.85*(y/GH)); LW.temp[i] += (1-y/GH)*5; }
        else if(cfg.climDir==='south_dry'){ p *= (0.35 + 0.85*(1-y/GH)); LW.temp[i] += (y/GH)*5; }
        else if(cfg.climDir==='arid'){ p *= 0.35; LW.temp[i] += 5; }
        else if(cfg.climDir==='lush'){ p *= 1.55; }
        LW.precip[i]=Math.max(0,p*(0.85+r()*0.3));
      }
    }
  }
  lwSetStage('climate','done'); setProg(4); LW.view='climate'; lwBuildTabs(); lwRenderView();

  /* ---- Stage 5: Hydrology ---- */
  lwSetStage('rivers','running'); status(t('lw.prog.rivers')); await lwTick(); if(!alive()){ stopDead(); return; }
  {
    LW.flow.fill(1);
    const order=Array.from({length:GN},(_,i)=>i).sort((a,b)=>LW.height[b]-LW.height[a]);
    const lowest=new Int32Array(GN).fill(-1);
    for(let k=0;k<GN;k++){
      const i=order[k], x=i%GW, y=(i/GW)|0;
      let bh=LW.height[i], bi=-1;
      [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]].forEach(([dx,dy])=>{
        const nx=x+dx,ny=y+dy; if(nx<0||ny<0||nx>=GW||ny>=GH)return;
        const nh=LW.height[lwIdx(nx,ny)]; if(nh<bh){bh=nh;bi=lwIdx(nx,ny)}
      });
      lowest[i]=bi;
      if(bi>=0) LW.flow[bi]+=LW.flow[i];
      else if(LW.height[i]>LW.seaLevel && LW.precip[i]>550) LW.lake[i]=1;
    }
    // A single-cell "lake" is the lowest point of a closed basin. On the map it
    // is one blue pixel surrounded by land, which reads as a stray mark. Merge
    // two or three neighbouring low cells into a small tarn, and erase the ones
    // that stand alone.
    {
      const low=Array.from({length:GN},()=>false);
      for(let i=0;i<GN;i++) if(LW.lake[i]) low[i]=true;
      const q=[];
      for(let i=0;i<GN;i++){
        if(!low[i]) continue;
        const x=i%GW, y=(i/GW)|0;
        [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{
          const nx=x+dx, ny=y+dy;
          if(nx<0||ny<0||nx>=GW||ny>=GH) return;
          const j=lwIdx(nx,ny);
          if(low[j]||LW.height[j]<=LW.seaLevel||LW.height[j]>LW.height[i]+0.006) return;
          q.push(j);
        });
      }
      q.forEach(j=>{ LW.lake[j]=1; });
      // any water cell that has no water neighbour is a speck: erase it
      let changed=true, guard=0;
      while(changed && guard++<4){
        changed=false;
        for(let i=0;i<GN;i++){
          if(!LW.lake[i]) continue;
          const x=i%GW, y=(i/GW)|0;
          let n=0;
          [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]].forEach(([dx,dy])=>{
            const nx=x+dx, ny=y+dy;
            if(nx<0||ny<0||nx>=GW||ny>=GH) return;
            if(LW.lake[lwIdx(nx,ny)]) n++;
          });
          if(n===0){ LW.lake[i]=0; changed=true; }
        }
      }
    }
    // Only large lakes stay: drop connected water bodies under LAKE_MIN cells
    {
      const LAKE_MIN=9, seen=new Uint8Array(GN);
      for(let i=0;i<GN;i++){
        if(!LW.lake[i]||seen[i]) continue;
        const comp=[i]; seen[i]=1;
        for(let k=0;k<comp.length;k++){
          const c=comp[k], x=c%GW, y=(c/GW)|0;
          [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]].forEach(([dx,dy])=>{
            const nx=x+dx, ny=y+dy; if(nx<0||ny<0||nx>=GW||ny>=GH) return;
            const j=lwIdx(nx,ny); if(LW.lake[j]&&!seen[j]){ seen[j]=1; comp.push(j); }
          });
        }
        if(comp.length<LAKE_MIN) comp.forEach(c=>{ LW.lake[c]=0; });
      }
    }
    for(let i=0;i<GN;i++) if(LW.height[i]>LW.seaLevel && LW.flow[i]>18) LW.riverCell[i]=1;
    // riverCell marks every upstream cell with enough accumulated flow, which
    // leaves thousands of one-cell marks scattered across the slopes. On the map
    // those are blue specks, not streams. Keep only cells that belong to a run
    // of water (they are redrawn as smooth strokes later anyway).
    // riverCell feeds the river tracer, which needs the full flow network: an
    // earlier version pruned isolated single cells here and the tracer then had
    // almost nothing to walk, leaving one river in the whole world. The mask is
    // only used as a routing grid; the specks the player sees are drawn from
    // LW.rivers, so nothing needs pruning in this array.
    
    // trace rivers upstream: start at outlets (highest flow), walk to headwaters
    const starts=Array.from({length:GN},(_,i)=>i).filter(i=>LW.riverCell[i]).sort((a,b)=>LW.flow[b]-LW.flow[a]);
    const used=new Uint8Array(GN);
    for(const s of starts){
      if(LW.rivers.length>=26) break;
      if(used[s]) continue;
      const path=[]; let cur=s, guard=0;
      while(cur>=0 && guard++<500){
        path.push([cur%GW,(cur/GW)|0]); used[cur]=1;
        // find upstream neighbor with highest flow that drains into cur
        const cx=cur%GW, cy=(cur/GW)|0;
        let bestUp=-1, bestFlow=0;
        [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]].forEach(([dx,dy])=>{
          const nx=cx+dx, ny=cy+dy; if(nx<0||ny<0||nx>=GW||ny>=GH)return;
          const ni=lwIdx(nx,ny);
          if(lowest[ni]===cur && LW.flow[ni]>bestFlow && !used[ni]){bestFlow=LW.flow[ni]; bestUp=ni}
        });
        if(bestUp<0) break;
        cur=bestUp;
      }
      if(path.length>10) LW.rivers.push(path);
    }
  }
  lwSetStage('rivers','done'); setProg(5); LW.view='rivers'; lwBuildTabs(); lwRenderView();

  /* ---- Stage 6: Biomes ---- */
  lwSetStage('biomes','running'); status(t('lw.prog.biomes')); await lwTick(); if(!alive()){ stopDead(); return; }
  {
    for(let i=0;i<GN;i++){
      if(LW.height[i]<=LW.seaLevel){LW.biome[i]=0;continue}
      const t=LW.temp[i], p=LW.precip[i], hN=Math.max(0,(LW.height[i]-LW.seaLevel)/(1-LW.seaLevel||1));
      let b;
      if(t<-8) b=1;
      else if(t<0) b=2;
      else if(hN>0.72) b=3;
      else if(p<260) b=7;
      else if(p<520) b=(t>20?8:6);
      else if(p<950) b=(t<6?4:5);
      else b=(t>22?9:5);
      if(p>750 && t>4 && LW.coastDist[i]<4) b=11;
      else if(p>900 && t>8 && LW.flow[i]>40) b=10;
      LW.biome[i]=b;
    }
    // majority smoothing (1 pass, land only)
    const src=Uint8Array.from(LW.biome);
    for(let y=1;y<GH-1;y++) for(let x=1;x<GW-1;x++){
      const i=lwIdx(x,y); if(src[i]===0) continue;
      const counts={};
      [[0,0],[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{const b=src[lwIdx(x+dx,y+dy)]; counts[b]=(counts[b]||0)+1});
      let best=src[i],bc=0; for(const k in counts) if(counts[k]>bc){bc=counts[k];best=+k}
      if(bc>=4) LW.biome[i]=best;
    }
  }
  lwSetStage('biomes','done'); setProg(6); LW.view='biomes'; lwBuildTabs(); lwRenderView();

  /* ---- Stage 7: Peoples & Settlements ---- */
  lwSetStage('peoples','running'); status(t('lw.prog.peoples')); await lwTick(); if(!alive()){ stopDead(); return; }
  {
    // habitability
    const suit={1:0,2:0.15,3:0.1,4:0.7,5:0.95,6:0.85,7:0.35,8:0.5,9:0.75,10:0.4,11:0.55};
    for(let i=0;i<GN;i++){
      if(LW.height[i]<=LW.seaLevel){LW.habit[i]=0;continue}
      let s=suit[LW.biome[i]]||0.4;
      if(LW.flow[i]>30||LW.lake[i]) s+=0.25;
      if(LW.coastDist[i]<8) s+=0.15;
      const x=i%GW,y=(i/GW)|0;
      const slope=Math.abs(LW.height[i]-LW.height[lwIdx(Math.min(GW-1,x+1),y)])+Math.abs(LW.height[i]-LW.height[lwIdx(x,Math.min(GH-1,y+1))]);
      s-=Math.min(0.45,slope*2.2);
      LW.habit[i]=Math.max(0,s);
    }
    // culture seeds: farthest among high-habit cells
    const cand=[]; for(let i=0;i<GN;i++) if(LW.habit[i]>0.55) cand.push(i);
    const seeds=[];
    if(cand.length){
      seeds.push(cand[Math.floor(r()*cand.length)]);
      while(seeds.length<cfg.cult){
        let best=null,bd=-1;
        for(let t=0;t<120;t++){
          const c=cand[Math.floor(r()*cand.length)];
          let md=1e9; seeds.forEach(s=>{md=Math.min(md,Math.abs(c%GW-s%GW)+Math.abs(((c/GW)|0)-((s/GW)|0)))});
          if(md>bd){bd=md;best=c}
        }
        if(best===null) break; seeds.push(best);
      }
    }
    // Cultures by hand, when the user asked for them: keep the names, colours,
    // temperaments and relations they entered. Seeds are still chosen by
    // habitability, so the peoples the user described settle the best land —
    // the generator only decides where, never who they are.
    if(cfg.manualCults && cfg.manualCults.rows.length>=2){
      const rows=cfg.manualCults.rows;
      // the slider still caps how many can fit; extra rows are trimmed in order
      const want=Math.min(rows.length, Math.max(2, cfg.cult));
      LW.cultures=seeds.slice(0,want).map((cell,k)=>{
        const row=rows[k];
        const temper=LW_TEMPER[row.temper] ? row.temper : 'balanced';
        return {
          seed:cell, lang:k%LANGS.length,
          color:row.color||REALM_COLORS[k%REALM_COLORS.length],
          name:(row.name||'').trim()||lwRandName(k%LANGS.length,r),
          temper, trait:LW_TEMPER[temper].traits[Math.floor(r()*LW_TEMPER[temper].traits.length)],
          manual:true
        };
      });
      LW.cultRelations={};
      Object.entries(cfg.manualCults.rel).forEach(([key,val])=>{
        const [a,b]=key.split(':').map(Number);
        if(a<want && b<want) LW.cultRelations[lwRelKey(a,b)]=val;
      });
    } else {
      LW.cultures=seeds.map((cell,k)=>({
        seed:cell, lang:k%LANGS.length, color:REALM_COLORS[k%REALM_COLORS.length],
        name:lwRandName(k%LANGS.length,r), trait:lwTemper().traits[Math.floor(r()*lwTemper().traits.length)]
      }));
      LW.cultRelations={};
    }
    // travel-cost Dijkstra (multi-source)
    const cost=new Array(GN).fill(1e9);
    const heap=[]; // simple binary heap of [cost, idx]
    const push=(c,i)=>{heap.push([c,i]);let k=heap.length-1;while(k>0){const p=(k-1)>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p}};
    const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let k=0;for(;;){let l=2*k+1,rr=2*k+2,m=k;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(rr<heap.length&&heap[rr][0]<heap[m][0])m=rr;if(m===k)break;[heap[k],heap[m]]=[heap[m],heap[k]];k=m}}return top};
    seeds.forEach((cell,k)=>{cost[cell]=0; LW.culture[cell]=k; push(0,cell)});
    const cellCost=(i)=>{
      if(LW.height[i]<=LW.seaLevel) return 7;
      const x=i%GW,y=(i/GW)|0;
      const slope=Math.abs(LW.height[i]-LW.height[lwIdx(Math.min(GW-1,x+1),y)]);
      return 1+slope*14+(LW.flow[i]>60?3:0)+(LW.height[i]>LW.seaLevel+0.45?5:0);
    };
    const done=new Uint8Array(GN);
    let _pops=0;
    while(heap.length){
      const [c,i]=pop(); _pops++; if(_pops>400000) break;
      if(done[i]) continue;
      if(c>cost[i]+1e-9) continue;
      done[i]=1;
      const x=i%GW,y=(i/GW)|0;
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{
        const nx=x+dx,ny=y+dy; if(nx<0||ny<0||nx>=GW||ny>=GH)return;
        const ni=lwIdx(nx,ny); if(done[ni]) return; const nc=c+cellCost(ni);
        if(nc<cost[ni]-1e-9){cost[ni]=nc; LW.culture[ni]=LW.culture[i]; push(nc,ni)}
      });
    }
    // settlements: best habitability, separated
    const ranked=Array.from({length:GN},(_,i)=>i).filter(i=>LW.height[i]>LW.seaLevel&&LW.habit[i]>0.4).sort((a,b)=>LW.habit[b]-LW.habit[a]);
    const placed=[];
    const far = (x,y) => !placed.some(p=>Math.abs(p.x-x)+Math.abs(p.y-y)<13);
    // Ports first, and that is a decision about the world, not about sorting.
    // Measured before this: 0 to 2 of 36 settlements landed within two cells of
    // the coast, so a world with 28 000 coastal cells had no ports at all — the
    // ranking is by habitability, where a river valley always beats a shore
    // (+0.25 for a river against +0.15 for being near the sea). A chart of a
    // continent has harbours; a continent with none reads as a map drawn by
    // someone who never looked at the edge.
    const coastalRanked = ranked.filter(i => LW.coastDist[i] >= 1 && LW.coastDist[i] <= 3 && LW.flow[i] > 8);
    const wantPorts = 3;
    for(const i of coastalRanked){
      if(placed.filter(p=>p.port).length >= wantPorts) break;
      const x=i%GW,y=(i/GW)|0;
      if(!far(x,y)) continue;
      placed.push({x,y,cell:i,culture:LW.culture[i],port:true});
    }
    for(const i of ranked){
      if(placed.length>=36) break;
      const x=i%GW,y=(i/GW)|0;
      if(placed.some(p=>Math.abs(p.x-x)+Math.abs(p.y-y)<13)) continue;
      placed.push({x,y,cell:i,culture:LW.culture[i]});
    }
    LW.settlements=placed.map((p,k)=>{
      const cult=LW.cultures[p.culture]||LW.cultures[0];
      // Size is decided by standing among the settlements of this world, not by
      // an absolute habitability figure. Habitability here runs about 1.08 to
      // 1.35, so scaling it directly saturates and every holding comes out the
      // same size. Rank within the generation spreads them properly.
      const standing = placed.length>1 ? 1 - (k/(placed.length-1)) : 0.5;
      const luck = 0.82 + r()*0.36;
      const wealth = Math.min(1, standing * luck * 1.15 + 0.08);
      let type;
      // A medieval world is mostly small. Twelve cities out of thirty-six
      // settlements is a planet of capitals, not a continent — and that is what
      // the absolute wealth thresholds produced, because wealth saturates near
      // the top of the ranking. The class now follows the rank itself: the first
      // tenth are cities, the rest fall away in a long tail of villages and
      // hamlets, which is what a map of one continent should look like.
      const tier = placed.length>1 ? k/(placed.length-1) : 0;
      // A settlement chosen for its harbour IS a port; a merely coastal one becomes
      // a port only if it also has trade (flow) and standing. Before this the class
      // was decided by three thresholds that almost never met.
      if(p.port) type='port';
      else if(LW.coastDist[p.cell]>=1 && LW.coastDist[p.cell]<=3 && LW.flow[p.cell]>20 && wealth>0.34) type='port';
      else if(LW.biome[p.cell]===7 && LW.flow[p.cell]>15) type='oasis';
      else if(tier<0.09) type='city';
      else if(tier<0.32) type='town';
      else if(tier<0.64) type='village';
      else type='hamlet';
      return {...p,type,name:lwRandName(cult?cult.lang:0,r),pop:Math.round(120+wealth*5200),wealth};
    });
    // capitals: best settlement per culture
    LW.cultures.forEach((c,k)=>{
      let best=null,bs=-1;
      LW.settlements.forEach(s=>{ if(s.culture===k && LW.habit[s.cell]>bs){bs=LW.habit[s.cell];best=s} });
      if(best){best.type='capital'; c.capital=best;}
    });
  }
  lwSetStage('peoples','done'); setProg(7); LW.view='peoples'; lwBuildTabs(); lwRenderView();

  /* ---- Stage 8: Realms ---- */
  lwSetStage('realms','running'); status(t('lw.prog.realms')); await lwTick(); if(!alive()){ stopDead(); return; }
  {
    LW.realm.fill(255);
    for(let i=0;i<GN;i++) if(LW.height[i]>LW.seaLevel && LW.culture[i]<255) LW.realm[i]=LW.culture[i];
    /* Governments are KEYS, not words: 'lw.gov.kingdom' reads "Kingdom" or
       "Reino" at the moment it is asked for, and the title is glued to the name
       with the right Portuguese article (see govTitle below). */
    const govs=['kingdom','empire','republic','theocracy','confederacy','freecities','sultanate','clans'];
    LW.realms=LW.cultures.map((c,k)=>({
      id:k, culture:k,
      // one draw of the government, used for the name AND stored on the realm:
      // the first version drew twice and then rebuilt the name from rm.gov, so
      // the title shown never matched the one that had been chosen
      gov:govs[Math.floor(r()*govs.length)], house:houseName(lwRandName(c.lang,r)),
      color:c.color, capital:c.capital?c.capital.name:',', strength:0.5+r()*0.5
    }));
    /* The name is built ONCE, from the government the realm actually has, and
       through govTitle so Portuguese gets its article and preposition
       ("Teocracia de Azeiteiragem", not "Azeiteiragem theocracy"). This line
       used to rebuild the name as `culture + ' ' + gov`, which threw away the
       title logic and printed the raw key's English word. */
    LW.realms.forEach(rm=>{ rm.name=govTitle(LW.cultures[rm.id].name, rm.gov); });
    // a themed world should not call every polity a 'Kingdom'
    LW.realms.forEach(rm=>{ if(rm.gov==='kingdom'){ rm.gov='kingdom'; rm.name=themeTitle(LW.cultures[rm.id].name); } });
  }
  // Heraldry is generated with the realms rather than as its own stage: a
  // shield is a property of a realm, not a step in the world's history.
  {
    // same seeded stream as the rest of the generation, so a shared code
    // reproduces the same shields
    const hr = mulberry32((+document.getElementById('lwSeed').value||1) ^ 0x5f3a);
    LW.realms.forEach(rm => { rm.heraldry = lwHeraldryFor(rm, hr); });
  }
  lwSetStage('realms','done'); setProg(8); LW.view='realms'; lwBuildTabs(); lwRenderView();

  /* ---- Stage 8.5: Roads & trade routes ---- */
  // Roads follow a least-cost path across the terrain, the same principle the
  // rivers use for downhill. Before this the generator produced settlements and
  // no roads at all: the simulation tracked trade as a temperament statistic and
  // the editor map showed nothing, so a world with eighteen towns looked like a
  // world where nobody travelled.
  lwSetStage('roads','running'); status(t('lw.prog.roads')); await lwTick(); if(!alive()){ stopDead(); return; }
  {
    // A road pays for the ground it crosses: cheap through grass and river
    // valleys, expensive over mountains and through marsh, impossible at sea.
    const roadCost = new Float32Array(GN);
    for(let i=0;i<GN;i++){
      if(LW.height[i]<=LW.seaLevel){ roadCost[i]=1e9; continue; }
      const b=LW.biome[i];
      let c = b===1?1.0 : b===4?1.2 : b===5?1.3 : b===6?1.6 : b===7?2.4 :
              b===8?3.2 : b===2?6.5 : b===3?7.5 : b===9?2.0 : b===10?5.0 : b===11?3.0 : 2.0;
      if(LW.flow[i]>30 || LW.lake[i]) c-=0.25;        // follow the water, not the ridge
      const x=i%GW, y=(i/GW)|0;
      const slope=Math.abs(LW.height[i]-LW.height[lwIdx(Math.min(GW-1,x+1),y)])
                 +Math.abs(LW.height[i]-LW.height[lwIdx(x,Math.min(GH-1,y+1))]);
      c += slope*70;                                   // a mountain pass costs dear
      roadCost[i] = Math.max(0.8, c);
    }

    // Dijkstra from one settlement over the grid, stopping when the targets are
    // settled. Full-grid flood from every capital would be 36 searches over
    // 16384 cells each; stopping early keeps it around a millisecond per road.
    const dijkstra = (from, targets) => {
      const dist=new Float32Array(GN).fill(Infinity), prev=new Int32Array(GN).fill(-1);
      const done=new Uint8Array(GN);
      // binary heap of [cost, cell]
      const heap=[[0,from]]; dist[from]=0;
      const push=(c,i)=>{ heap.push([c,i]); let k=heap.length-1;
        while(k>0){ const q=(k-1)>>1; if(heap[q][0]<=heap[k][0]) break; [heap[q],heap[k]]=[heap[k],heap[q]]; k=q; } };
      const pop=()=>{ const top=heap[0], last=heap.pop();
        if(heap.length){ heap[0]=last; let k=0;
          for(;;){ const l=k*2+1,r=l+1; let m=k;
            if(l<heap.length&&heap[l][0]<heap[m][0]) m=l;
            if(r<heap.length&&heap[r][0]<heap[m][0]) m=r;
            if(m===k) break; [heap[m],heap[k]]=[heap[k],heap[m]]; k=m; } }
        return top; };
      const want=new Set(targets);
      let found=0;
      while(heap.length && found<want.size){
        const [c,u]=pop();
        if(done[u]) continue; done[u]=1;
        if(want.has(u)) found++;
        const ux=u%GW, uy=(u/GW)|0;
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){
          const nx=ux+dx, ny=uy+dy;
          if(nx<0||ny<0||nx>=GW||ny>=GH) continue;
          const v=lwIdx(nx,ny);
          if(done[v]) continue;
          const step=roadCost[v]*(dx&&dy?1.414:1);
          if(step>=1e8) continue;
          const nd=c+step;
          if(nd<dist[v]){ dist[v]=nd; prev[v]=u; push(nd,v); }
        }
      }
      return {dist,prev};
    };

    LW.roads=[];
    const settled = LW.settlements.map((st,i)=>({i,cell:st.cell,type:st.type,wealth:st.wealth||0.5,
      x:st.x,y:st.y}));
    // Capitals and cities are the hubs; a hamlet only connects if nothing
    // bigger is near, otherwise every farmstead gets its own highway.
    const hubs = settled.filter(s=>['capital','city','port'].includes(s.type));
    const minor = settled.filter(s=>!['capital','city','port'].includes(s.type));
    const degree = new Uint8Array(settled.length);

    const addRoad = (a,b,kind)=>{
      const {prev} = dijkstra(a.cell,[b.cell]);
      if(!isFinite(prev[b.cell]) && prev[b.cell]!==a.cell && prev[b.cell]===-1 && a.cell!==b.cell) return null;
      const path=[]; let cur=b.cell, guard=0;
      while(cur!==-1 && guard++<4000){ path.push([cur%GW,(cur/GW)|0]); if(cur===a.cell) break; cur=prev[cur]; }
      if(path.length<3 || path[path.length-1][0]!==a.cell%GW) return null;
      path.reverse();
      return {points:path, kind, a:a.i, b:b.i};
    };

    // 1. Trunk roads: connect every hub to its two nearest hubs.
    for(const a of hubs){
      const near = hubs.filter(h=>h!==a)
        .map(h=>({h, d:Math.hypot(h.x-a.x,h.y-a.y)}))
        .sort((p,q)=>p.d-q.d).slice(0,2);
      for(const {h} of near){
        const r = addRoad(a,h,'highway');
        if(r){ r.roadClass='highway'; LW.roads.push(r); degree[a.i]++; degree[h.i]++; }
      }
    }
    // 2. Feeder roads: each minor settlement joins the nearest place that is
    //    already connected, so the network is a tree instead of a star.
    for(const m of minor){
      const near = settled.filter(o=>o.i!==m.i && degree[o.i]>0)
        .map(o=>({o, d:Math.hypot(o.x-m.x,o.y-m.y)}))
        .sort((p,q)=>p.d-q.d)[0];
      if(!near) continue;
      const r = addRoad(m, near.o, 'road');
      if(r){ r.roadClass = m.type==='hamlet' ? 'track' : 'road'; LW.roads.push(r); degree[m.i]++; degree[near.o.i]++; }
    }
    // 3. A mercantile world should look mercantile: extra long-haul links.
    const TR = (lwTemper() && lwTemper().trade) || 0.5;
    const extra = Math.round(2 + TR*8);
    for(let k=0;k<extra;k++){
      const a = hubs[Math.floor(r()*hubs.length)];
      if(!a) break;
      const far = hubs.filter(h=>h!==a && degree[h.i]>0)
        .map(h=>({h,d:Math.hypot(h.x-a.x,h.y-a.y)}))
        .sort((p,q)=>q.d-p.d)[0];
      if(!far) break;
      const rd = addRoad(a, far.h, 'highway');
      if(rd){ rd.roadClass='highway'; LW.roads.push(rd); degree[a.i]++; degree[far.h.i]++; }
    }
    // Deduplicate: two roads between the same pair of cells are one road.
    const seen=new Set(); LW.roads=LW.roads.filter(rd=>{
      const k=Math.min(rd.a,rd.b)+':'+Math.max(rd.a,rd.b);
      if(seen.has(k)) return false; seen.add(k); return true;
    });
  }

  lwSetStage('roads','done'); setProg(8.5); LW.view='roads'; lwBuildTabs(); lwRenderView();

  /* ---- Stage 9: History ---- */
  lwSetStage('history','running'); status(t('lw.prog.history')); await lwTick(); if(!alive()){ stopDead(); return; }
  {
    LW.snapshots=[{year:0, realm:Uint8Array.from(LW.realm)}];
    LW.events=[{year:0,text:`<b>`+t('lw.event.yearzero')+`</b>, `+t('lw.event.founded',{list:fmtList(LW.realms.map(x=>x.name))})}];
    const steps=Math.max(4,Math.round(cfg.hist/50));
    const houses=LW.realms.map(x=>x.house);
    // The temperament shapes the event mix, so choosing "warlike" really does
    // produce a bloodier history and "isolated" a quieter one, instead of only
    // relabelling the culture traits.
    const TP=lwTemper();
    let WAR=TP.war, TRADE=TP.trade;

    // Relations the user set by hand bend the event mix. A world of allies
    // should not keep producing border wars, and a world of hostile neighbours
    // should not be serene; read the matrix and shift war/trade accordingly.
    const RELS=LW.cultRelations||{};
    const relVals=Object.values(RELS).map(k=>CULT_REL[k]||CULT_REL.neutral);
    if(relVals.length){
      const meanWar=relVals.reduce((a,v)=>a+v.war,0)/relVals.length;
      const meanBias=relVals.reduce((a,v)=>a+v.bias,0)/relVals.length;
      WAR=Math.max(0.05,Math.min(0.95,WAR+meanWar*0.45));
      TRADE=Math.max(0.05,Math.min(0.95,TRADE-meanBias*0.30));
    }
    // pick a pair and read their standing, so a single hostile frontier can
    // break out while the rest of the world stays calm
    const relBetween=(a,b)=>{
      if(a===b) return CULT_REL.neutral;
      return CULT_REL[RELS[lwRelKey(a,b)]] || CULT_REL.neutral;
    };
    for(let s=1;s<=steps;s++){
      const year=Math.round(s*cfg.hist/steps);
      LW.realms.forEach(rm=>{ rm.strength=Math.max(0.15,Math.min(1,rm.strength+(r()-0.5)*0.14)); });
      const nEv=2+Math.floor(r()*3);
      for(let e=0;e<nEv;e++){
        const rm=LW.realms[Math.floor(r()*LW.realms.length)]; if(!rm) continue;
        let kind=r();
        // skew the draw: wars are weighted by WAR, councils/trade by TRADE
        const other=LW.realms[Math.floor(r()*LW.realms.length)];
        const pairRel=other?relBetween(rm.id,other.id):CULT_REL.neutral;
        if(kind>=0.75 && kind<0.9){
          // this is a war event: allies refuse, hostiles press the advantage
          if(r()>WAR || pairRel.bias>0.3) kind=0.9;
          else if(pairRel.bias<-0.5) kind=0.78+r()*0.10;
        }
        else if(kind>=0.9){ if(r()<TRADE) kind=0.6+r()*0.15; }     // trade replaces council
        if(kind<0.3){
          const old=rm.house; rm.house=houseName(lwRandName(LW.cultures[rm.id].lang,r));
          LW.events.push({year,text:`<b>${year}</b>, `+t('lw.event.dynasty',{y:'',old,house:rm.house,realm:rm.name}).replace(/^, /,'')});
        } else if(kind<0.55){
          // frontier shift: flip border cells toward stronger neighbor
          let flipped=0;
          for(let t=0;t<260 && flipped<40;t++){
            const i=Math.floor(r()*GN);
            if(LW.realm[i]===255||LW.realm[i]===rm.id) continue;
            const x=i%GW,y=(i/GW)|0;
            const near=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>{const nx=x+dx,ny=y+dy;return nx>=0&&ny>=0&&nx<GW&&ny<GH&&LW.realm[lwIdx(nx,ny)]===rm.id});
            if(near && r()<rm.strength){ LW.realm[i]=rm.id; flipped++; }
          }
          if(flipped>5) LW.events.push({year,text:`<b>${year}</b>, `+t('lw.event.frontier',{y:'',realm:rm.name,n:flipped}).replace(/^, /,'')});
        } else if(kind<0.75 && LW.settlements.length){
          const st=LW.settlements[Math.floor(r()*LW.settlements.length)];
          st.pop=Math.max(80,Math.round(st.pop*(0.7+r()*0.7)));
          LW.events.push({year,text:`<b>${year}</b>, `+t(r()<0.5?'lw.event.population.grow':'lw.event.population.decline',
            {y:'',place:st.name,n:fmtNum(st.pop)}).replace(/^, /,'')});
        } else if(kind<0.9){
          const strong=[...LW.realms].sort((a,b)=>b.strength-a.strength)[0];
          const weak=[...LW.realms].sort((a,b)=>a.strength-b.strength)[0];
          if(strong&&weak&&strong.id!==weak.id){
            let flipped=0;
            for(let t=0;t<400 && flipped<60;t++){
              const i=Math.floor(r()*GN);
              if(LW.realm[i]!==weak.id) continue;
              const x=i%GW,y=(i/GW)|0;
              const near=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>{const nx=x+dx,ny=y+dy;return nx>=0&&ny>=0&&nx<GW&&ny<GH&&LW.realm[lwIdx(nx,ny)]===strong.id});
              if(near){LW.realm[i]=strong.id;flipped++}
            }
            if(flipped>10) LW.events.push({year,text:`<b>${year}</b>, `+t('lw.event.conquest',{y:'',strong:strong.name,n:flipped,weak:weak.name}).replace(/^, /,'')});
          }
        } else {
          LW.events.push({year,text:`<b>${year}</b>, `+t('lw.event.council',{y:'',capital:rm.capital,n:LW.realms.length}).replace(/^, /,'')});
        }
      }
      if(s%4===0||s===steps) LW.snapshots.push({year, realm:Uint8Array.from(LW.realm)});
    }
    LW.events.sort((a,b)=>a.year-b.year);
  }
  lwSetStage('history','done'); lwSetStage('final','done'); setProg(10); LW.view='final'; lwBuildTabs(); lwRenderView();
  lwUpdateSummary(cfg); lwUpdateEvents();
  status(t('lw.status.done', {name:cfg.name}));
  LW.complete=true;
  LW.genSeq=(LW.genSeq||0)+1;
  LW.lastScale=cfg.scale;
  LW.running=false;
}

/* ---- Living World rendering ---- */
function lwRenderView(){
  const view=LW.view;
  const {c,g}=lwSmallCanvas();
  const img=g.createImageData(GW,GH);
  const d=img.data;
  const put=(i,rC,gC,bC)=>{d[i*4]=rC;d[i*4+1]=gC;d[i*4+2]=bC;d[i*4+3]=255};
  const lerp=(a,b,t)=>a+(b-a)*t;
  const grad=(t,stops)=>{
    t=Math.max(0,Math.min(1,t));
    for(let s=1;s<stops.length;s++){
      if(t<=stops[s][0]){const [p0,c0]=stops[s-1],[p1,c1]=stops[s];const k=(t-p0)/(p1-p0||1);return [lerp(c0[0],c1[0],k),lerp(c0[1],c1[1],k),lerp(c0[2],c1[2],k)]}
    }
    return stops[stops.length-1][1];
  };
  const hypso=[[0,[20,50,90]],[0.35,[40,90,140]],[0.5,[60,130,80]],[0.65,[150,170,90]],[0.8,[140,110,80]],[1,[245,245,245]]];
  if(view==='plates'){
    const cols=LW.plates.map((_,i)=>{const rr=mulberry32(i*77+3);return [60+rr()*170,60+rr()*170,60+rr()*170]});
    for(let i=0;i<GN;i++){
      const col=cols[LW.plate[i]%Math.max(1,cols.length)]||[120,120,120];
      let [R,G,B]=col;
      if(LW.boundary[i]===1){R=220;G=60;B=40} else if(LW.boundary[i]===2){R=60;G=140;B=220} else if(LW.boundary[i]===3){R=230;G=200;B=60}
      put(i,R,G,B);
    }
    lwLegend([['Convergent','rgb(220,60,40)'],['Divergent','rgb(60,140,220)'],['Transform','rgb(230,200,60)'],['Plate interior','rgb(120,120,120)']]);
  } else if(view==='height'){
    for(let i=0;i<GN;i++){const [R,G,B]=grad(LW.height[i],hypso);put(i,R,G,B)}
    lwLegend([['Deep ocean','rgb(20,50,90)'],['Coast','rgb(60,130,80)'],['Highland','rgb(140,110,80)'],['Peak','rgb(245,245,245)']]);
  } else if(view==='erosion'){
    for(let i=0;i<GN;i++){
      const [R,G,B]=grad(LW.height[i],hypso);
      const e=LW.eroDelta[i]*220;
      put(i,Math.max(0,Math.min(255,R+e)),Math.max(0,Math.min(255,G-Math.abs(e)*0.4)),Math.max(0,Math.min(255,B-Math.abs(e)*0.4)));
    }
    lwLegend([['Eroded (red)','rgb(220,80,60)'],['Deposited (blue)','rgb(60,120,220)'],['Height (faint)','rgb(100,140,100)']]);
  } else if(view==='climate'){
    for(let i=0;i<GN;i++){
      const t=(LW.temp[i]+20)/60;
      const [R,G,B]=grad(t,[[0,[40,80,180]],[0.5,[240,220,120]],[1,[200,60,40]]]);
      put(i,R,G,B);
    }
    lwLegend([['Cold','rgb(40,80,180)'],['Temperate','rgb(240,220,120)'],['Hot','rgb(200,60,40)']]);
  } else if(view==='rivers'){
    for(let i=0;i<GN;i++){
      if(LW.height[i]<=LW.seaLevel){const [R,G,B]=grad(LW.height[i]/LW.seaLevel,[[0,[15,40,80]],[1,[50,110,160]]]);put(i,R,G,B)}
      else if(LW.lake[i]) put(i,60,140,190);
      else if(LW.riverCell[i]) put(i,50,130,200);
      else {const [R,G,B]=grad(LW.height[i],hypso);put(i,R,G,B)}
    }
    lwLegend([['Ocean','rgb(50,110,160)'],['Lake','rgb(60,140,190)'],['River','rgb(50,130,200)'],['Land','rgb(100,140,100)']]);
  } else if(view==='biomes'){
    for(let i=0;i<GN;i++){
      const col=BIOMES[LW.biome[i]].color;
      const n=parseInt(col.slice(1),16);
      put(i,(n>>16)&255,(n>>8)&255,n&255);
    }
    lwLegend(BIOMES.filter(b=>b.name!=='Ocean').map(b=>[b.name,b.color]));
  } else if(view==='peoples'){
    for(let i=0;i<GN;i++){
      if(LW.height[i]<=LW.seaLevel){put(i,29,74,107);continue}
      const c=LW.cultures[LW.culture[i]%Math.max(1,LW.cultures.length)];
      const col=c?c.color:'#888'; const n=parseInt(col.slice(1),16);
      const k=0.45+LW.habit[i]*0.55;
      put(i,((n>>16)&255)*k,((n>>8)&255)*k,(n&255)*k);
    }
    lwLegend(LW.cultures.map(c=>[c.name,c.color]));
  } else if(view==='realms'||view==='history'){
    const snap=view==='history'?lwSnapshotForYear(LW.year):null;
    const grid=snap?snap.realm:LW.realm;
    for(let i=0;i<GN;i++){
      if(LW.height[i]<=LW.seaLevel){put(i,29,74,107);continue}
      const rid=grid[i];
      if(rid===255){put(i,120,120,110);continue}
      const rm=LW.realms[rid]; const col=rm?rm.color:'#888'; const n=parseInt(col.slice(1),16);
      // border darkening
      const x=i%GW,y=(i/GW)|0;
      const isBorder=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>{const nx=x+dx,ny=y+dy;return nx>=0&&ny>=0&&nx<GW&&ny<GH&&grid[lwIdx(nx,ny)]!==rid&&grid[lwIdx(nx,ny)]!==255});
      const k=isBorder?0.35:0.85;
      put(i,((n>>16)&255)*k,((n>>8)&255)*k,(n&255)*k);
    }
    lwLegend(LW.realms.map(rm=>[rm.name,rm.color]));
  } else { // final antique
    for(let i=0;i<GN;i++){
      if(LW.height[i]<=LW.seaLevel){
        const depth=LW.height[i]/LW.seaLevel;
        put(i,lerp(20,58,depth),lerp(58,124,depth),lerp(87,165,depth));
      } else if(LW.lake[i]) put(i,58,124,165);
      else {
        const col=BIOMES[LW.biome[i]].color; const n=parseInt(col.slice(1),16);
        let R=(n>>16)&255,G=(n>>8)&255,B=n&255;
        const rid=LW.realm[i];
        if(rid!==255&&LW.realms[rid]){
          const rn=parseInt(LW.realms[rid].color.slice(1),16);
          R=lerp(R,(rn>>16)&255,0.16); G=lerp(G,(rn>>8)&255,0.16); B=lerp(B,rn&255,0.16);
        }
        put(i,R,G,B);
      }
    }
    lwLegend([['Ocean','rgb(40,100,150)'],['Biome land','rgb(127,174,76)'],['Realm tint','rgb(192,57,43)'],['River','rgb(40,100,170)']]);
  }
  g.putImageData(img,0,0);
  const smooth=!(view==='plates'||view==='realms'||view==='history'||view==='peoples');
  lwBlit(c,smooth);
  // Rivers are stroked as continuous curves. Writing one pixel per grid cell
  // and letting the canvas upscale it turns every bend into a row of separate
  // dots, which is what read as stray marks scattered over the terrain.
  if(view==='final'&&LW.rivers.length){
    const rc=document.getElementById('lwCanvas'), rg=rc.getContext('2d');
    const rx=rc.width/GW, ry=rc.height/GH;
    rg.save();
    rg.lineCap='round'; rg.lineJoin='round';
    rg.strokeStyle='rgba(52,104,168,0.95)';
    rg.lineWidth=Math.max(1.4, rx*0.9);
    LW.rivers.forEach(path=>{
      if(path.length<2) return;
      rg.beginPath();
      path.forEach(([x,y],i)=>{
        const px=x*rx+rx/2, py=y*ry+ry/2;
        if(!i) rg.moveTo(px,py);
        else {
          const [qx,qy]=path[i-1];
          rg.quadraticCurveTo(qx*rx+rx/2, qy*ry+ry/2, (px+qx*rx+rx/2)/2, (py+qy*ry+ry/2)/2);
        }
      });
      rg.stroke();
    });
    rg.restore();
  }
  // overlays on final/peoples/realms: settlements + labels
  const cv=document.getElementById('lwCanvas'), gg=cv.getContext('2d');
  const sx=cv.width/GW, sy=cv.height/GH;
  /* A centred label at a capital near the coast runs off the canvas: measured
     on seed 424242, "Northaia Theocracy" is 164 px wide and its capital sits at
     x=66, so 16 px of the name were cut off — it read "orthaia Theocracy". The
     fix is not a wider canvas: any label can land near an edge. Clamp the text
     inside the margin and keep it centred when it fits, which is what a hand
     labelling a chart does. Returns the x actually used. */
  const lwLabelX = (px, text, font) => {
    gg.font = font;
    const w = gg.measureText(text).width;
    const pad = 4;
    return Math.max(pad + w/2, Math.min(cv.width - pad - w/2, px));
  };
  if(view==='final'||view==='peoples'||view==='realms'||view==='history'){
    LW.settlements.forEach(s=>{
      const px=s.x*sx, py=s.y*sy;
      // A bare dot with a light antialias ring reads as debris on textured
      // terrain. Draw an actual settlement mark instead: a small roof shape for
      // villages and towns, a ringed star for capitals.
      if(s.type==='capital'){
        gg.fillStyle='#ffd75a'; gg.strokeStyle=INK; gg.lineWidth=1.5;
        gg.beginPath();
        for(let k=0;k<5;k++){
          const a=-Math.PI/2+k*Math.PI*4/5;
          const r=k%2?2.6:5.6;
          k?gg.lineTo(px+Math.cos(a)*r,py+Math.sin(a)*r):gg.moveTo(px+Math.cos(a)*r,py+Math.sin(a)*r);
        }
        gg.closePath(); gg.fill(); gg.stroke();
      } else {
        const w=s.type==='city'?7:5, h=s.type==='city'?6:4.4;
        gg.fillStyle='#efe3c2'; gg.strokeStyle=INK; gg.lineWidth=1.2;
        gg.beginPath();
        gg.moveTo(px-w/2,py+h/2); gg.lineTo(px,py-h/2); gg.lineTo(px+w/2,py+h/2);
        gg.closePath(); gg.fill(); gg.stroke();
        gg.beginPath();
        gg.moveTo(px-w*0.22,py+h/2); gg.lineTo(px-w*0.22,py+h*0.95);
        gg.lineTo(px+w*0.22,py+h*0.95); gg.lineTo(px+w*0.22,py+h/2);
        gg.stroke();
      }
      if(s.type==='capital'||s.type==='city'){
        const tx = lwLabelX(px, s.name, '700 11px Georgia');
        gg.textAlign='center';
        gg.lineWidth=3; gg.strokeStyle='rgba(239,227,194,.9)'; gg.strokeText(s.name,tx,py-8);
        gg.fillStyle=INK; gg.fillText(s.name,tx,py-8);
      }
    });
    if(view==='final'){
      LW.realms.forEach(rm=>{
        const cap=LW.cultures[rm.id]&&LW.cultures[rm.id].capital;
        if(!cap) return;
        const px=cap.x*sx, py=cap.y*sy;
        const tx = lwLabelX(px, rm.name, '700 15px Georgia');
        gg.textAlign='center';
        gg.lineWidth=4; gg.strokeStyle='rgba(239,227,194,.9)'; gg.strokeText(rm.name,tx,py-16);
        gg.fillStyle=INK; gg.fillText(rm.name,tx,py-16);
        // the shield sits under the capital, where a cartographer would put it
        drawHeraldry(gg, rm.heraldry, px, py+22, 26);
      });
    }
  }
  if(typeof lwRenderHeraldryRow==='function') lwRenderHeraldryRow();
  if(view==='climate'){
    // wind arrows sampled
    gg.strokeStyle='rgba(255,255,255,.75)'; gg.fillStyle='rgba(255,255,255,.75)'; gg.lineWidth=1.5;
    for(let gy=10;gy<GH;gy+=18) for(let gx=10;gx<GW;gx+=18){
      const lat=(gy/GH-0.5)*2;
      const wx=Math.abs(lat)<0.3?-1:(Math.abs(lat)<0.65?1:-1);
      const px=gx*sx, py=gy*sy;
      gg.beginPath(); gg.moveTo(px,py); gg.lineTo(px+wx*10,py); gg.stroke();
      gg.beginPath(); gg.moveTo(px+wx*10,py); gg.lineTo(px+wx*6,py-3); gg.lineTo(px+wx*6,py+3); gg.closePath(); gg.fill();
    }
  }
}
function lwSnapshotForYear(year){
  let best=LW.snapshots[0];
  LW.snapshots.forEach(s=>{ if(s.year<=year) best=s; });
  return best;
}
/* Continents are a RESULT of the plates and the land slider, not an input. A
   continent here is a 4-connected land mass holding at least 3% of all land
   (minimum 12 cells), so a scatter of islets does not inflate the count. */
function lwCountContinents(){
  const seen=new Uint8Array(GN); let land=0;
  for(let i=0;i<GN;i++) if(LW.height[i]>LW.seaLevel) land++;
  const minCells=Math.max(12, Math.round(land*0.03)); let n=0;
  for(let i=0;i<GN;i++){
    if(seen[i]||LW.height[i]<=LW.seaLevel) continue;
    const q=[i]; seen[i]=1;
    for(let k=0;k<q.length;k++){
      const c=q[k], x=c%GW, y=(c/GW)|0;
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{
        const nx=x+dx, ny=y+dy; if(nx<0||ny<0||nx>=GW||ny>=GH) return;
        const j=lwIdx(nx,ny); if(!seen[j]&&LW.height[j]>LW.seaLevel){ seen[j]=1; q.push(j); }
      });
    }
    if(q.length>=minCells) n++;
  }
  return n;
}
function lwUpdateSummary(cfg){
  const landCells=Array.from(LW.height).filter(h=>h>LW.seaLevel).length;
  const biomeCounts={}; LW.biome.forEach(b=>{biomeCounts[b]=(biomeCounts[b]||0)+1});
  const biomeList=Object.entries(biomeCounts).filter(([b])=>+b!==0).sort((a,b)=>b[1]-a[1])
    .map(([b,n])=>`${lwLegendLabel(BIOMES[b].name)} ${Math.round(n/GN*100)}%`).join(', ');
  const longest=LW.rivers.reduce((m,p)=>Math.max(m,p.length),0);
  const cities=LW.settlements.filter(s=>s.type==='city'||s.type==='capital').length;
  const traitLbl=w=>(typeof traitName==='function'?traitName(w):w);
  const el=document.getElementById('lwSummary');
  el.innerHTML=`
    <b style="color:var(--gold2)">${cfg.name}</b> · ${t('lw.sum.seed', {seed: cfg.seed})}<br>
    ${t('lw.sum.geo', {continents: lwCountContinents(), plates: LW.plates.length, land: Math.round(landCells/GN*100), river: longest})}<br>
    ${t('lw.sum.biomes', {list: biomeList})}<br>
    ${t('lw.sum.cultures', {list: LW.cultures.map(c=>`${c.name} (${traitLbl(c.trait)})`).join(', ')})}<br>
    ${t('lw.sum.settlements', {total: LW.settlements.length, cities})}<br>
    ${t('lw.sum.realms', {list: LW.realms.map(rm=>`${rm.name}, cap. ${rm.capital}`).join('<br>· ')})}<br>
    ${t('lw.sum.history', {events: LW.events.length, years: cfg.hist})}`;
}
function lwUpdateEvents(){
  const el=document.getElementById('lwEvents');
  el.innerHTML=LW.events.map(e=>`<div>${e.text}</div>`).join('')||`<div>${t('lw.events.none')}</div>`;
  el.scrollTop=el.scrollHeight;
}
function lwShareEncode(){
  const cfg=lwConfig();
  // Version 2. The payload is the whole configuration, so an imported code
  // reproduces the world exactly rather than approximately.
  const code='RF2-'+btoa(unescape(encodeURIComponent(JSON.stringify(cfg)))).replace(/=/g,'');
  document.getElementById('lwShareCode').value=code;
  return code;
}
// The share code used to carry seed, land, climate and nothing else — so a
// hand-built culture list, a warlike temperament and a chosen theme all vanished
// the moment you sent a world to someone else. Version 2 carries the whole
// configuration, and still reads version 1 codes.
function lwShareDecode(code){
  try{
    const raw = code.replace(/^RF[12]-/,'').replace(/\s/g,'');
    const cfg=JSON.parse(decodeURIComponent(escape(atob(raw))));
    document.getElementById('lwSeed').value=cfg.seed;
    document.getElementById('lwPlates').value=cfg.plates;
    document.getElementById('lwLand').value=Math.round(cfg.land*100);
    document.getElementById('lwTect').value=Math.round(cfg.tect*100);
    document.getElementById('lwEro').value=Math.round(cfg.ero*100);
    document.getElementById('lwClim').value=Math.round(cfg.clim*100);
    document.getElementById('lwCult').value=cfg.cult;
    document.getElementById('lwHist').value=cfg.hist;
    if(!window.__lwNameLocked) document.getElementById('lwName').value=cfg.name||'Imported World';

    // temperament and theme decide the tone of everything downstream: the
    // history events, the realm names, the trade network. Losing them on import
    // meant the same seed produced a different world than the one sent.
    const temper=document.getElementById('lwTemper');
    if(temper && cfg.temper) temper.value=cfg.temper;
    const theme=document.getElementById('lwTheme');
    if(theme && cfg.theme) theme.value=cfg.theme;
    const scaleEl=document.getElementById('lwScale');
    if(scaleEl && cfg.scale) scaleEl.value=cfg.scale;

    // hand-written cultures, including the relations matrix
    const manual=document.getElementById('lwCultManual');
    if(manual){
      if(cfg.manualCults && cfg.manualCults.rows && cfg.manualCults.rows.length>=2){
        window.__lwCults = { rows: cfg.manualCults.rows.map(r=>({...r})), rel: {...(cfg.manualCults.rel||{})} };
        manual.checked = true;
      } else {
        window.__lwCults = null;
        manual.checked = false;
      }
      if(typeof lwRenderCultures==='function') lwRenderCultures();
    }

    ['Plates','Land','Tect','Ero','Clim','Cult','Hist'].forEach(k=>{
      const v=document.getElementById('lw'+k).value;
      const lab=document.getElementById('lw'+k+'Val'); if(lab) lab.textContent=v;
    });
    return true;
  }catch(e){ return false; }
}
function lwExportHeightmap(){
  const {c,g}=lwSmallCanvas();
  const img=g.createImageData(GW,GH);
  for(let i=0;i<GN;i++){const v=Math.round(LW.height[i]*255);img.data[i*4]=v;img.data[i*4+1]=v;img.data[i*4+2]=v;img.data[i*4+3]=255}
  g.putImageData(img,0,0);
  const out=makeCanvas(1024,640), og=out.getContext('2d');
  og.imageSmoothingEnabled=true; og.drawImage(c,0,0,1024,640);
  downloadCanvas(out, 'realmforge-heightmap.png', 'image/png');
  toast(t('toast.k.heightmap_exported'));
}

/* Stylized 1600x1000 antique cartographic PNG export for Living World views
 * (especially Peoples, Realms, History, Final & Biomes), complete with
 * topographic shading, smooth rivers, settlements, heraldry, cartouche title,
 * double ink frame, parchment grain, and a bottom-left legend card. */
function lwExportStyledMap(viewOverride, opts){
  if(!LW.complete || !LW.settlements.length){
    toast(t('toast.k.world_unfinished'));
    return null;
  }
  const view = viewOverride || LW.view || 'final';
  const EW = 1600, EH = 1000;
  const out = makeCanvas(EW, EH), g = out.getContext('2d');
  const lerp = (a,b,k)=>a+(b-a)*k;

  // 1. Build stylized 256x160 terrain/territory raster with hillshade & borders
  const { c: small, g: sg } = lwSmallCanvas();
  const img = sg.createImageData(GW, GH), d = img.data;
  const put = (i, r, gr, b)=>{
    d[i*4]=Math.max(0,Math.min(255,r));
    d[i*4+1]=Math.max(0,Math.min(255,gr));
    d[i*4+2]=Math.max(0,Math.min(255,b));
    d[i*4+3]=255;
  };
  const shadeAt = (x, y) => {
    const hL = LW.height[lwIdx(Math.max(0,x-1), y)];
    const hR = LW.height[lwIdx(Math.min(GW-1,x+1), y)];
    const hU = LW.height[lwIdx(x, Math.max(0,y-1))];
    const hD = LW.height[lwIdx(x, Math.min(GH-1,y+1))];
    return Math.max(-0.22, Math.min(0.22, ((hL - hR) + (hU - hD)) * 2.4));
  };
  const snap = view==='history' ? lwSnapshotForYear(LW.year) : null;
  const realmGrid = snap ? snap.realm : LW.realm;

  let legendItems = [];
  if(view === 'peoples'){
    const traitLbl = w => (typeof traitName === 'function' ? traitName(w) : w);
    legendItems = LW.cultures.map(c => ({ label: `${c.name} (${traitLbl(c.trait)})`, color: c.color }));
  } else if(view === 'realms' || view === 'history'){
    legendItems = LW.realms.map(rm => ({ label: rm.name, color: rm.color, heraldry: rm.heraldry }));
  } else if(view === 'biomes'){
    legendItems = BIOMES.filter(b => b.name !== 'Ocean').map(b => ({ label: lwLegendLabel(b.name), color: b.color }));
  } else if(view === 'final'){
    legendItems = LW.realms.map(rm => ({ label: rm.name, color: rm.color, heraldry: rm.heraldry }));
  }

  for(let y=0; y<GH; y++){
    for(let x=0; x<GW; x++){
      const i = y*GW + x;
      const isSea = LW.height[i] <= LW.seaLevel;
      if(isSea){
        // Antique coastal bathymetry tint
        const depth = Math.max(0, Math.min(1, LW.height[i] / Math.max(0.001, LW.seaLevel)));
        const nearCoast = LW.coastDist[i] <= 2.5 ? (1 - LW.coastDist[i]/2.5)*0.22 : 0;
        const tSea = Math.min(1, depth*0.78 + nearCoast);
        put(i, lerp(28, 92, tSea), lerp(64, 134, tSea), lerp(82, 138, tSea));
        continue;
      }
      const sh = shadeAt(x, y);
      const isCoast = [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>{
        const nx=x+dx, ny=y+dy;
        return nx>=0&&ny>=0&&nx<GW&&ny<GH && LW.height[lwIdx(nx,ny)] <= LW.seaLevel;
      });
      if(view === 'peoples'){
        const cid = LW.culture[i];
        const c = LW.cultures[cid % Math.max(1, LW.cultures.length)];
        const col = c ? c.color : '#a89f8c';
        const n = parseInt(col.slice(1), 16);
        const isBorder = [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>{
          const nx=x+dx, ny=y+dy;
          return nx>=0&&ny>=0&&nx<GW&&ny<GH && LW.height[lwIdx(nx,ny)] > LW.seaLevel && LW.culture[lwIdx(nx,ny)] !== cid;
        });
        // Warm parchment blend + habitability & relief shading
        let R = lerp((n>>16)&255, 232, 0.20), G = lerp((n>>8)&255, 218, 0.20), B = lerp(n&255, 184, 0.20);
        const k = (0.76 + LW.habit[i]*0.26 + sh) * (isCoast ? 0.56 : isBorder ? 0.48 : 1);
        put(i, R*k, G*k, B*k);
      } else if(view === 'realms' || view === 'history'){
        const rid = realmGrid[i];
        const rm = rid !== 255 ? LW.realms[rid] : null;
        const col = rm ? rm.color : '#c7bda4';
        const n = parseInt(col.slice(1), 16);
        const isBorder = rid !== 255 && [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>{
          const nx=x+dx, ny=y+dy;
          return nx>=0&&ny>=0&&nx<GW&&ny<GH && LW.height[lwIdx(nx,ny)] > LW.seaLevel && realmGrid[lwIdx(nx,ny)] !== rid;
        });
        let R = lerp((n>>16)&255, 235, 0.16), G = lerp((n>>8)&255, 220, 0.16), B = lerp(n&255, 188, 0.16);
        const k = (0.88 + sh) * (isCoast ? 0.52 : isBorder ? 0.42 : 1);
        put(i, R*k, G*k, B*k);
      } else if(view === 'biomes'){
        const col = BIOMES[LW.biome[i]].color;
        const n = parseInt(col.slice(1), 16);
        const k = (0.94 + sh) * (isCoast ? 0.62 : 1);
        put(i, ((n>>16)&255)*k, ((n>>8)&255)*k, (n&255)*k);
      } else {
        // final antique (or fallback): biome + subtle realm tint + relief
        if(LW.lake[i]){ put(i, 62, 122, 152); continue; }
        const col = BIOMES[LW.biome[i]].color;
        const n = parseInt(col.slice(1), 16);
        let R=(n>>16)&255, G=(n>>8)&255, B=n&255;
        const rid = LW.realm[i];
        if(rid!==255 && LW.realms[rid]){
          const rn=parseInt(LW.realms[rid].color.slice(1),16);
          R=lerp(R,(rn>>16)&255,0.22); G=lerp(G,(rn>>8)&255,0.22); B=lerp(B,rn&255,0.22);
        }
        const k = (0.94 + sh) * (isCoast ? 0.58 : 1);
        put(i, R*k, G*k, B*k);
      }
    }
  }
  sg.putImageData(img, 0, 0);

  // Upscale smoothly into 1600x1000 canvas
  g.imageSmoothingEnabled = true;
  g.drawImage(small, 0, 0, EW, EH);

  const sx = EW / GW, sy = EH / GH;
  // 2. Smooth rivers
  if(LW.rivers.length){
    g.save();
    g.lineCap='round'; g.lineJoin='round';
    g.strokeStyle='rgba(44,96,142,0.82)';
    g.lineWidth=3.0;
    LW.rivers.forEach(path=>{
      if(path.length<2) return;
      g.beginPath();
      path.forEach(([px,py], idx)=>{
        const x=px*sx+sx/2, y=py*sy+sy/2;
        if(!idx) g.moveTo(x,y);
        else {
          const [qx,qy]=path[idx-1];
          g.quadraticCurveTo(qx*sx+sx/2, qy*sy+sy/2, (x+qx*sx+sx/2)/2, (y+qy*sy+sy/2)/2);
        }
      });
      g.stroke();
    });
    g.restore();
  }

  // 3. Settlements + capitals + labels
  const clampX = (px, text, font) => {
    g.font = font;
    const w = g.measureText(text).width;
    return Math.max(44 + w/2, Math.min(EW - 44 - w/2, px));
  };
  LW.settlements.forEach(s=>{
    const px = s.x*sx, py = s.y*sy;
    if(s.type === 'capital'){
      g.save();
      g.fillStyle='#ffd75a'; g.strokeStyle=INK; g.lineWidth=2.2;
      g.beginPath();
      for(let k=0;k<5;k++){
        const a=-Math.PI/2+k*Math.PI*4/5, r=k%2?5.2:11.2;
        k?g.lineTo(px+Math.cos(a)*r,py+Math.sin(a)*r):g.moveTo(px+Math.cos(a)*r,py+Math.sin(a)*r);
      }
      g.closePath(); g.fill(); g.stroke();
      g.restore();
    } else if(s.type === 'city' || s.type === 'town' || s.type === 'port'){
      const w = s.type==='city' ? 12 : 9, h = s.type==='city' ? 10 : 7.5;
      g.save();
      g.fillStyle='#efe3c2'; g.strokeStyle=INK; g.lineWidth=1.8;
      g.beginPath();
      g.moveTo(px-w/2,py+h/2); g.lineTo(px,py-h/2); g.lineTo(px+w/2,py+h/2);
      g.closePath(); g.fill(); g.stroke();
      g.restore();
    }
    if(s.type==='capital' || s.type==='city'){
      const font = s.type==='capital' ? '700 18px Georgia, serif' : '600 15px Georgia, serif';
      const tx = clampX(px, s.name, font);
      g.save(); g.font = font; g.textAlign='center';
      g.lineWidth=4.5; g.strokeStyle='rgba(239,227,194,.92)'; g.strokeText(s.name, tx, py-14);
      g.fillStyle=INK; g.fillText(s.name, tx, py-14);
      g.restore();
    }
  });

  // 4. Realm / People banners & Heraldry shields
  if(view === 'peoples'){
    LW.cultures.forEach((c)=>{
      if(!c.capital) return;
      const px = c.capital.x*sx, py = c.capital.y*sy;
      const font = '700 24px Cinzel, Georgia, serif';
      const tx = clampX(px, c.name, font);
      g.save(); g.font = font; g.textAlign='center';
      g.lineWidth=6; g.strokeStyle='rgba(239,227,194,.92)'; g.strokeText(c.name, tx, py-36);
      g.fillStyle=INK; g.fillText(c.name, tx, py-36);
      g.restore();
    });
  } else if(view === 'realms' || view === 'history' || view === 'final'){
    LW.realms.forEach(rm=>{
      const cap = LW.cultures[rm.id] && LW.cultures[rm.id].capital;
      if(!cap) return;
      const px = cap.x*sx, py = cap.y*sy;
      const font = '700 24px Cinzel, Georgia, serif';
      const tx = clampX(px, rm.name, font);
      g.save(); g.font = font; g.textAlign='center';
      g.lineWidth=6; g.strokeStyle='rgba(239,227,194,.92)'; g.strokeText(rm.name, tx, py-36);
      g.fillStyle=INK; g.fillText(rm.name, tx, py-36);
      g.restore();
      if(rm.heraldry) drawHeraldry(g, rm.heraldry, px, py + 38, 42);
    });
  }

  // 5. Subtle antique parchment texture & vignette
  if(typeof parchmentNeutral === 'function'){
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = 0.28;
    const pat = g.createPattern(parchmentNeutral(), 'repeat');
    if(pat){ g.fillStyle = pat; g.fillRect(0, 0, EW, EH); }
    g.restore();
  }
  g.save();
  const vig = g.createRadialGradient(EW/2, EH/2, EH*0.36, EW/2, EH/2, EW*0.66);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(38,24,12,0.30)');
  g.fillStyle = vig; g.fillRect(0, 0, EW, EH);
  g.restore();

  // 6. Double ink cartographic border
  g.save();
  g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(18, 18, EW-36, EH-36);
  g.strokeStyle = '#c9a86a'; g.lineWidth = 1.5; g.strokeRect(25, 25, EW-50, EH-50);
  g.restore();

  // 7. Cartouche title (top center)
  const worldName = (document.getElementById('lwName') && document.getElementById('lwName').value.trim()) || 'Living World';
  const viewMeta = LW_STAGES.find(s => s.id === view);
  const viewLabel = view === 'history'
    ? `${t('lw.year')} ${LW.year}`
    : (viewMeta ? t('lw.stage.' + viewMeta.id) : view);
  const titleText = `${worldName} — ${viewLabel}`;
  g.save();
  g.font = '700 26px Cinzel, Georgia, serif';
  const tw = g.measureText(titleText).width;
  const cw = Math.min(EW - 140, tw + 64), ch = 54;
  const cx = (EW - cw) / 2, cy = 36;
  g.fillStyle = '#efe3c2'; g.fillRect(cx, cy, cw, ch);
  g.strokeStyle = INK; g.lineWidth = 2.5; g.strokeRect(cx, cy, cw, ch);
  g.strokeStyle = '#c9a86a'; g.lineWidth = 1.2; g.strokeRect(cx+5, cy+5, cw-10, ch-10);
  g.fillStyle = INK; g.textAlign='center'; g.textBaseline='middle';
  g.fillText(titleText, EW/2, cy + ch/2 + 1);
  g.restore();

  // 8. Styled Legend Card (bottom-left)
  if(legendItems.length){
    g.save();
    g.font = '600 15px Georgia, serif';
    const maxW = legendItems.reduce((m, it)=>Math.max(m, g.measureText(it.label).width), 120);
    const padX = 16, padY = 12, rowH = 26;
    const lw = Math.min(420, maxW + 66), lh = padY*2 + legendItems.length * rowH;
    const lx = 40, ly = EH - 40 - lh;
    g.fillStyle = 'rgba(239,227,194,0.94)'; g.fillRect(lx, ly, lw, lh);
    g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(lx, ly, lw, lh);
    g.strokeStyle = '#c9a86a'; g.lineWidth = 1; g.strokeRect(lx+4, ly+4, lw-8, lh-8);
    legendItems.forEach((it, idx)=>{
      const ry = ly + padY + idx * rowH + rowH/2;
      if(it.heraldry){
        drawHeraldry(g, it.heraldry, lx + padX + 9, ry, 18);
      } else {
        g.fillStyle = it.color; g.fillRect(lx + padX, ry - 7, 16, 14);
        g.strokeStyle = INK; g.lineWidth = 1.2; g.strokeRect(lx + padX, ry - 7, 16, 14);
      }
      g.fillStyle = INK; g.textAlign='left'; g.textBaseline='middle';
      g.fillText(it.label, lx + padX + 26, ry);
    });
    g.restore();
  }

  if(!(opts && opts.noDownload)){
    const slug = worldName.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'living-world';
    downloadCanvas(out, `${slug}-${view}.png`, 'image/png');
    toast(t('toast.k.lw_map_exported', { view: viewLabel }));
    return null;
  }
  return out.toDataURL('image/png');
}
function lwToEditor(viewOverride){
  if(!LW.height || !LW.height.length){ toast(t('toast.k.world_unfinished')); return; }
  const view = (typeof viewOverride === 'string' && viewOverride) ? viewOverride : (LW.view || 'final');
  // land mask from simulation
  const small=makeCanvas(GW,GH), sg=small.getContext('2d');
  const img=sg.createImageData(GW,GH);
  for(let i=0;i<GN;i++){
    const land=LW.height[i]>LW.seaLevel&&!(LW.lake&&LW.lake[i]);
    img.data[i*4]=land?255:0; img.data[i*4+1]=land?255:0; img.data[i*4+2]=land?255:0; img.data[i*4+3]=land?255:0;
  }
  sg.putImageData(img,0,0);
  // terrain from active view
  const tSmall=makeCanvas(GW,GH), tg=tSmall.getContext('2d');
  const tImg=tg.createImageData(GW,GH);
  const hypso=[[0,[31,58,82]],[0.36,[58,102,126]],[0.38,[123,148,89]],[0.52,[164,168,98]],[0.68,[157,123,79]],[0.82,[124,103,86]],[0.94,[232,226,213]]];
  const grad=(t,stops)=>{
    t=Math.max(0,Math.min(1,t));
    for(let s=1;s<stops.length;s++){
      if(t<=stops[s][0]){
        const [p0,c0]=stops[s-1],[p1,c1]=stops[s];
        const k=(t-p0)/(p1-p0||1);
        return [c0[0]+(c1[0]-c0[0])*k, c0[1]+(c1[1]-c0[1])*k, c0[2]+(c1[2]-c0[2])*k];
      }
    }
    return stops[stops.length-1][1];
  };
  for(let i=0;i<GN;i++){
    let r=122, g=138, b=90;
    if(view==='peoples' && LW.cultures && LW.cultures.length && LW.culture && LW.culture[i]>=0){
      const c=LW.cultures[LW.culture[i]];
      const n=parseInt((c&&c.color?c.color:'#8c6d46').slice(1),16);
      const h=(LW.habit&&LW.habit[i]!=null)?(0.65+0.35*LW.habit[i]):1;
      r=Math.min(255,Math.round(((n>>16)&255)*h));
      g=Math.min(255,Math.round(((n>>8)&255)*h));
      b=Math.min(255,Math.round((n&255)*h));
    } else if((view==='realms'||view==='history') && LW.realms && LW.realms.length && LW.realm && LW.realm[i]>=0){
      const rl=LW.realms[LW.realm[i]];
      const n=parseInt((rl&&rl.color?rl.color:'#8c6d46').slice(1),16);
      r=(n>>16)&255; g=(n>>8)&255; b=n&255;
    } else if(view==='height'||view==='relief'||view==='erosion'){
      const [hr,hg,hb]=grad(LW.height[i], hypso);
      r=Math.round(hr); g=Math.round(hg); b=Math.round(hb);
    } else if(view==='climate' && LW.temp && LW.moist){
      const tp=LW.temp[i], ms=LW.moist[i];
      r=Math.round(60+tp*180*(1-ms*0.4));
      g=Math.round(80+ms*140);
      b=Math.round(180-tp*130+ms*40);
    } else if(LW.biome && BIOMES[LW.biome[i]]){
      const col=BIOMES[LW.biome[i]].color; const n=parseInt(col.slice(1),16);
      r=(n>>16)&255; g=(n>>8)&255; b=n&255;
    }
    tImg.data[i*4]=r; tImg.data[i*4+1]=g; tImg.data[i*4+2]=b; tImg.data[i*4+3]=255;
  }
  tg.putImageData(tImg,0,0);
  const name=document.getElementById('lwName').value||'Living World';
  const cfg=lwConfig();
  const scaleCfg=(typeof MAP_SCALES!=='undefined' && MAP_SCALES[cfg.scale])
    ? MAP_SCALES[cfg.scale]
    : { scaleWidth:1800, unit:'km', stampMult:0.96, compassR:0.068 };
  const sm=scaleCfg.stampMult||1;
  openEditor('fantasy');
  document.getElementById('mapName').value=name;
  S.mapScale=cfg.scale||'continent';
  S.scaleWidth=scaleCfg.scaleWidth;
  S.scaleUnit=scaleCfg.unit;
  if(typeof syncFrameUI==='function') syncFrameUI();
  landCtx.clearRect(0,0,W,H); landCtx.imageSmoothingEnabled=true; landCtx.drawImage(small,0,0,W,H);
  landDataCache=null; refreshLandCache();
  terrainCtx.clearRect(0,0,W,H); terrainCtx.imageSmoothingEnabled=true; terrainCtx.drawImage(tSmall,0,0,W,H);
  // Hand the real height field to the editor so drawRelief() shades real slopes
  if(typeof LW_WORLD!=='undefined'){
    LW_WORLD.height=Float32Array.from(LW.height);
    LW_WORLD.heightW=GW;
    LW_WORLD.heightH=GH;
    LW_WORLD.seaLevel=LW.seaLevel;
  }
  // realm tint overlay
  const rSmall=makeCanvas(GW,GH), rg=rSmall.getContext('2d');
  const rImg=rg.createImageData(GW,GH);
  for(let i=0;i<GN;i++){
    const rid=LW.realm[i];
    if(rid!==255&&LW.realms[rid]&&LW.height[i]>LW.seaLevel){
      const n=parseInt(LW.realms[rid].color.slice(1),16);
      rImg.data[i*4]=(n>>16)&255; rImg.data[i*4+1]=(n>>8)&255; rImg.data[i*4+2]=n&255; rImg.data[i*4+3]=46;
    }
  }
  rg.putImageData(rImg,0,0);
  terrainCtx.save(); terrainCtx.globalAlpha=0.5; terrainCtx.drawImage(rSmall,0,0,W,H); terrainCtx.restore();
  if(typeof markPixelsDirty==='function') markPixelsDirty('all');
  // settlements as PNG sprites
  // Settlements use the scale that exists in the pack: a lone farmstead, a
  // cluster of houses, a walled town, a cathedral city, a castle. Tents are for
  // armies in the field, not for people who live somewhere — using them for
  // villages made every small holding read as a war camp.
  const stampFor={
    capital:'png:castle', city:'png:city', town:'png:town',
    village:'png:village', hamlet:'png:hamlet',
    port:'png:docks', oasis:'png:oasis',
    fort:'png:fort'
  };
  // The simulation tracks every holding; the drawn map only carries the ones
  // that matter at this scale, or it turns into wallpaper. Capitals and cities
  // always appear, villages and hamlets only when there is room.
  const drawnSettlements=LW.settlements.filter((s,i)=>{
    if(s.type==='capital'||s.type==='city'||s.type==='port') return true;
    if(i%2!==0) return false;
    return true;
  });
  const fitsOnLand = (px, py, sz) => {
    if (!isLand(px, py)) return false;
    const rx = sz * 0.36, ry = sz * 0.24;
    let wet = 0;
    const pts = [
      [px - rx, py], [px + rx, py],
      [px, py - ry], [px, py + ry],
      [px - rx * 0.72, py + ry * 0.72], [px + rx * 0.72, py + ry * 0.72],
      [px - rx * 0.72, py - ry * 0.72], [px + rx * 0.72, py - ry * 0.72]
    ];
    for (let k = 0; k < pts.length; k++) {
      if (!isLand(pts[k][0], pts[k][1])) { wet++; if (wet >= 2) return false; }
    }
    return true;
  };
  const nudgeInland = (px, py, sz) => {
    if (fitsOnLand(px, py, sz)) return { x: px, y: py, ok: true };
    const step = Math.max(8, sz * 0.22);
    for (let r = 1; r <= 3; r++) {
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4;
        const nx = px + Math.cos(a) * step * r;
        const ny = py + Math.sin(a) * step * r;
        if (fitsOnLand(nx, ny, sz)) return { x: nx, y: ny, ok: true };
      }
    }
    return { x: px, y: py, ok: false };
  };

  S.objects=drawnSettlements.map(s=>{
    const baseSize={capital:76, city:64, port:54, town:48, oasis:44, village:36, hamlet:26}[s.type]||40;
    let sz=Math.max(22, Math.round(baseSize * sm));
    let px=s.x/GW*W, py=s.y/GH*H;
    if(s.type!=='port'){
      const nudged=nudgeInland(px, py, sz);
      if(nudged.ok){ px=nudged.x; py=nudged.y; }
      else { sz=Math.max(22, Math.round(sz * 0.72)); }
    }
    return newObj({
      type:stampFor[s.type]||'png:hamlet',
      x:px, y:py,
      // the sprite scales proportionally with the map scale and settlement rank
      size:sz,
      rot:0, flip:false, band: defaultBandFor(stampFor[s.type]||'hamlet')
    });
  });

  // Interlocked 3D mountain massifs & lush overlapping forest canopies from LW.height & LW.biome
  {
    const pr=mulberry32(((cfg.seed||42) ^ 0x51a7f3) >>> 0);
    let maxH=LW.seaLevel+0.01;
    for(let i=0;i<GN;i++) if(LW.height[i]>maxH) maxH=LW.height[i];
    const hSpan=Math.max(0.05, maxH-LW.seaLevel);
    const settlePts=S.objects.map(o=>({x:o.x, y:o.y}));
    const nearSettlement=(px,py,pad)=>settlePts.some(s=>Math.hypot(s.x-px,s.y-py)<pad);
    const placedMassifs=[];
    const placedForest=[];
    const nearAny=(arr,px,py,d)=>arr.some(p=>Math.hypot(p.x-px,p.y-py)<d);
    const biomeAtPx=(px,py)=>{
      const gx=Math.max(0,Math.min(GW-1,Math.round(px/W*GW)));
      const gy=Math.max(0,Math.min(GH-1,Math.round(py/H*GH)));
      return LW.biome[lwIdx(gx,gy)];
    };

    // 1) Tightly interlocked 3D mountain massifs (back crests + overlapping front shoulders)
    const peakCandidates=[];
    for(let gy=4; gy<GH-4; gy+=3){
      for(let gx=4; gx<GW-4; gx+=3){
        const ci=lwIdx(gx,gy);
        if(LW.height[ci]<=LW.seaLevel || LW.lake[ci]) continue;
        const hNorm=(LW.height[ci]-LW.seaLevel)/hSpan;
        if(hNorm>=0.42) peakCandidates.push({gx, gy, hNorm});
      }
    }
    peakCandidates.sort((a,b)=>b.hNorm-a.hNorm);
    const maxMassifs=Math.min(10, Math.max(4, Math.round(8 / Math.max(0.85, Math.sqrt(sm)))));
    const massifGap=Math.max(88, Math.round(115 * sm));
    for(let i=0; i<peakCandidates.length && placedMassifs.length<maxMassifs; i++){
      const c=peakCandidates[i];
      const cx=c.gx/GW*W, cy=c.gy/GH*H;
      const primaryKind = c.hNorm>0.64 ? 'png:snowpeak' : 'png:mountain';
      const mainSz = Math.max(36, Math.round((70 + pr()*22) * sm));
      if(!fitsOnLand(cx, cy, mainSz * 0.9)) continue;
      if(nearSettlement(cx,cy,54*sm)) continue;
      if(nearAny(placedMassifs, cx, cy, massifGap)) continue;
      placedMassifs.push({x:cx, y:cy, hNorm:c.hNorm});

      // Back row: 3 interlocking main crests across the ridge
      const backOffsets = [
        { dx: -mainSz*0.36, dy:  mainSz*0.03, sc: 0.86 + pr()*0.10 },
        { dx:  0,           dy: -mainSz*0.05, sc: 1.00 + pr()*0.10 },
        { dx:  mainSz*0.36, dy:  mainSz*0.04, sc: 0.84 + pr()*0.12 }
      ];
      for(const o of backOffsets){
        const px=cx+o.dx+(pr()-0.5)*mainSz*0.08;
        const py=cy+o.dy+(pr()-0.5)*mainSz*0.06;
        const sz=Math.max(32, Math.round(mainSz*o.sc));
        if(!fitsOnLand(px,py,sz) || nearSettlement(px,py,38*sm)) continue;
        S.objects.push(newObj({
          type:primaryKind, x:px, y:py, size:sz,
          rot:(pr()-0.5)*4, flip:pr()<0.5, band:defaultBandFor(primaryKind)
        }));
      }
      // Front row: 2-3 slightly lower shoulder peaks overlapping the base of the back row
      const frontOffsets = [
        { dx: -mainSz*0.20, dy: mainSz*0.18, sc: 0.78 + pr()*0.10 },
        { dx:  mainSz*0.20, dy: mainSz*0.19, sc: 0.76 + pr()*0.10 }
      ];
      if(pr()<0.65) frontOffsets.push({ dx: (pr()-0.5)*mainSz*0.12, dy: mainSz*0.26, sc: 0.68 + pr()*0.10 });
      for(const o of frontOffsets){
        const px=cx+o.dx+(pr()-0.5)*mainSz*0.06;
        const py=cy+o.dy+(pr()-0.5)*mainSz*0.04;
        const sz=Math.max(28, Math.round(mainSz*o.sc));
        if(!fitsOnLand(px,py,sz) || nearSettlement(px,py,34*sm)) continue;
        const fKind = (c.hNorm>0.72 && pr()<0.65) ? 'png:snowpeak' : 'png:mountain';
        S.objects.push(newObj({
          type:fKind, x:px, y:py, size:sz,
          rot:(pr()-0.5)*4, flip:pr()<0.5, band:defaultBandFor(fKind)
        }));
      }

      // Foothill woodland skirt hugging the southern base of the massif (scaled ~0.46x mountain height)
      const footY = cy + mainSz * 0.34;
      const fb = biomeAtPx(cx, footY);
      const fSzBase = Math.max(18, Math.round((30 + pr()*9) * sm));
      if(fitsOnLand(cx, footY, fSzBase) && !nearSettlement(cx, footY, 32*sm) && (fb===4 || fb===5 || fb===9 || fb===6)){
        const skirtCore = fb===9 ? 'png:jungle' : 'png:forest';
        const skirtEdge = fb===4 ? 'png:pine' : 'png:forest';
        const skirtCount = 5 + Math.floor(pr()*3);
        for(let s=0; s<skirtCount; s++){
          const fx = cx + ((s/(skirtCount-1)) - 0.5) * mainSz * 0.68 + (pr()-0.5)*fSzBase*0.25;
          const fy = footY + (pr()-0.2) * fSzBase * 0.36;
          const fsz = Math.max(16, Math.round(fSzBase * (0.85 + pr()*0.25)));
          if(!fitsOnLand(fx,fy,fsz) || nearSettlement(fx,fy,28*sm)) continue;
          const fKind = s % 2 === 0 ? skirtCore : skirtEdge;
          S.objects.push(newObj({
            type:fKind, x:fx, y:fy, size:fsz,
            rot:(pr()-0.5)*5, flip:pr()<0.5, band:defaultBandFor(fKind)
          }));
        }
      }
    }

    // 2) Dense multi-stamp organic forest canopies (~0.45x mountain height) strictly inside coastlines
    const forestCells=[];
    for(let gy=4; gy<GH-4; gy+=4){
      for(let gx=4; gx<GW-4; gx+=4){
        const ci=lwIdx(gx,gy);
        if(LW.height[ci]<=LW.seaLevel || LW.lake[ci]) continue;
        const b=LW.biome[ci];
        if(b===4 || b===5 || b===9) forestCells.push({gx,gy,b});
      }
    }
    for(let i=forestCells.length-1; i>0; i--){
      const j=Math.floor(pr()*(i+1));
      const tmp=forestCells[i]; forestCells[i]=forestCells[j]; forestCells[j]=tmp;
    }
    const maxClusters=Math.min(20, Math.max(7, Math.round(13 / Math.max(0.85, Math.sqrt(sm)))));
    let clusters=0;
    const clusterGap=Math.max(66, Math.round(82 * sm));
    for(let k=0; k<forestCells.length && clusters<maxClusters; k++){
      const c=forestCells[k];
      const cx=c.gx/GW*W, cy=c.gy/GH*H;
      const probeSz=Math.max(20, Math.round(36 * sm));
      if(!fitsOnLand(cx, cy, probeSz)) continue;
      if(nearSettlement(cx,cy,42*sm)) continue;
      if(nearAny(placedMassifs, cx, cy, 42*sm)) continue;
      if(nearAny(placedForest, cx, cy, clusterGap)) continue;
      clusters++;
      placedForest.push({x:cx, y:cy});
      const coreType = c.b===9 ? 'png:jungle' : 'png:forest';
      const edgeType = c.b===4 ? 'png:pine' : 'png:tree';
      const count = 8 + Math.floor(pr()*5);
      const radius = (26 + pr()*18) * sm;
      const clusterPts=[];
      for(let m=0; m<count; m++){
        const frac = m < Math.ceil(count*0.58) ? (pr()*0.52) : (0.45 + pr()*0.55);
        const ang = pr()*Math.PI*2;
        const px = cx + Math.cos(ang)*radius*frac;
        const py = cy + Math.sin(ang)*radius*frac*0.62;
        const isCore = frac < 0.58;
        const kind = isCore ? coreType : edgeType;
        const sz = Math.max(16, Math.round((isCore ? (32 + pr()*11) : (23 + pr()*9)) * sm));
        if(!fitsOnLand(px,py,sz)) continue;
        if(nearSettlement(px,py,32*sm)) continue;
        if(nearAny(clusterPts, px, py, sz * 0.24)) continue;
        clusterPts.push({x:px, y:py});
        S.objects.push(newObj({
          type:kind, x:px, y:py, size:sz,
          rot:(pr()-0.5)*6, flip:pr()<0.5, band:defaultBandFor(kind)
        }));
      }
    }

    // 3) Biome accents: glaciers (1), desert dunes (7), swamps (10, 11)
    let accents=0;
    for(let tries=0; tries<180 && accents<14; tries++){
      const gx=4+Math.floor(pr()*(GW-8)), gy=4+Math.floor(pr()*(GH-8));
      const ci=lwIdx(gx,gy);
      if(LW.height[ci]<=LW.seaLevel || LW.lake[ci]) continue;
      const b=LW.biome[ci];
      let kind=null, baseSz=42;
      if(b===1){ kind='png:glacier'; baseSz=48+pr()*14; }
      else if(b===7){ kind=pr()<0.72?'png:dunes':'png:cactus'; baseSz=kind==='png:dunes'?44+pr()*12:22+pr()*8; }
      else if(b===10||b===11){ kind='png:swamp'; baseSz=36+pr()*10; }
      if(!kind) continue;
      const px=gx/GW*W, py=gy/GH*H;
      const sz=Math.max(18, Math.round(baseSz * sm));
      if(!fitsOnLand(px,py,sz) || nearSettlement(px,py,40*sm) || nearAny(placedMassifs,px,py,40*sm)) continue;
      placedMassifs.push({x:px, y:py});
      accents++;
      S.objects.push(newObj({
        type:kind, x:px, y:py, size:sz,
        rot:(pr()-0.5)*6, flip:pr()<0.5, band:defaultBandFor(kind)
      }));
    }
  }

  // Life at sea, the same rule as the editor's generator (E2): ships on the
  // water, never on a shore, one piece of life per stretch of sea. The Living
  // World draws from the same catalogue into the same S.objects, so a ship
  // generated here can be selected and deleted exactly like a hand-placed one.
  {
    const shipPr = mulberry32(((cfg.seed||42) ^ 0x9e3779b9) >>> 0);
    const ships=[];
    const want=3+Math.floor(shipPr()*3);
    for(let i=0;i<GN && ships.length<want;i++){
      const cell=Math.floor(shipPr()*GN);
      if(LW.height[cell]>LW.seaLevel) continue;             // must be water
      const sd=LW.seaDist[cell];
      if(sd<3 || sd>40) continue;                            // at sea, not in a puddle
      const x=cell%GW, y=(cell/GW)|0;
      if(ships.some(s=>Math.abs(s.x-x)+Math.abs(s.y-y)<14)) continue;
      ships.push({x,y});
    }
    /* newObj, not a bare push. The generator used to push ships straight into
       S.objects, so every generated ship had no id — and `objById(undefined)`
       returns the first object that also has no id, which is the first ship.
       A right-click on the third ship would then move, lock, or delete the
       first one. The object-id suite missed it because it builds its stamps
       with newObj by hand and never runs the generator. */
    for(const s of ships) S.objects.push(newObj({
      type:'png:ship', x:s.x/GW*W, y:s.y/GH*H, size:Math.max(32, Math.round((48+shipPr()*16)*sm)),
      rot:(shipPr()-.5)*20, flip:shipPr()<.5, band: defaultBandFor('ship')
    }));
  }
  // North-to-South Y-sorting so overlapping relief ranges and forest canopies read with real 3D depth
  S.objects.sort((a,b)=>a.y-b.y);

  // Roads from the simulation. They arrive as grid-cell paths and are drawn with
  // the same three classes as the hand-drawn Road tool, so a highway generated
  // here looks exactly like one drawn by hand.
  const roadPr = mulberry32(((cfg.seed||42) ^ 0x85ebca6b) >>> 0);
  const roadPaths = (LW.roads||[]).map(rd=>{
    const pts=[];
    for(let i=0;i<rd.points.length;i++){
      const [x,y]=rd.points[i];
      if(i>0 && i<rd.points.length-1){
        const [px,py]=rd.points[i-1], [nx,ny]=rd.points[i+1];
        if((x-px)===0&&(nx-x)===0) continue;
        if((y-py)===0&&(ny-y)===0) continue;
      }
      pts.push([x/GW*W,y/GH*H]);
    }
    const cls = ROAD_CLASSES[rd.roadClass||'road'];
    return {points:pts, kind:'road', roadClass:rd.roadClass||'road', seed:roadPr()*6.28,
      wobble:cls.wobble, color:cls.color, width:cls.width, dash:cls.dash};
  });

  // Rivers arrive as grid-cell paths, which have hard 90-degree corners. Smooth
  // them before handing them to the editor, otherwise every bend is a staircase
  // and the whole network reads as dashed blue lines over the land.
  S.paths=roadPaths.concat(LW.rivers.map(path=>{
    const pts=[];
    for(let i=0;i<path.length;i++){
      const [x,y]=path[i];
      if(i>0){
        const [px,py]=path[i-1];
        // drop points that continue in a straight line: they add corners without
        // adding shape
        const [nx,ny]=path[i+1]||[x,y];
        if((x-px)===0 && (nx-x)===0) continue;
        if((y-py)===0 && (ny-y)===0) continue;
      }
      pts.push([x/GW*W,y/GH*H]);
    }
    return {points:pts, kind:'river', color:'#3a7ca5', width:3.4, dash:false};
  }));
  // Coats of arms travel with the world. They were drawn in the Living World's
  // own final view and nowhere else, so the moment you opened a generated world
  // in the editor the nations lost their identities — the one thing the heraldry
  // step exists for. Each realm's shield becomes a real object on the Heraldry
  // band, at its capital, so it can be moved, resized (Scale), recoloured by
  // regenerating, and hidden with its layer.
  LW.realms.forEach(rm=>{
    const cap = LW.cultures[rm.id] && LW.cultures[rm.id].capital;
    if(!cap || !rm.heraldry) return;
    S.objects.push(newObj({
      type:'heraldry', heraldry: rm.heraldry, x: cap.x/GW*W, y: cap.y/GH*H + 46,
      size: Math.max(28, Math.round(38 * sm)), rot:0, flip:false, band:'stampHeraldry', realm: rm.name
    }));
  });

  // Proportional, unobtrusive compass positioned in open water away from landmasses
  if(typeof seaSpotForCompass==='function' && typeof compassState==='function'){
    const compR = scaleCfg.compassR || 0.064;
    S.compass = Object.assign(compassState(), seaSpotForCompass(compR), { r: compR });
    if(typeof syncCompassUI==='function') syncCompassUI();
  }

  // Fine-tuned cartographic labels: realms + capitals/cities with zero overlap
  // (respecting frame margins, compass rose, heraldry shields, and small islands).
  S.texts = placeLwEditorLabels(scaleCfg);
  S.routes = [];
  if(typeof seedLoreFromLivingWorld === 'function') seedLoreFromLivingWorld(LW, GW, GH);
  paintWater(); paintShelf(); render(); pushHistory();
  toast(t('toast.k.living_world_opened_in_editor_scul'));
}

function placeLwEditorLabels(scaleCfg){
  const texts = [];
  const placed = []; // { x, y, hw, hh }
  const mCv = typeof makeCanvas === 'function' ? makeCanvas(8, 8) : null;
  const mG = mCv ? mCv.getContext('2d') : null;
  const measureBox = (text, size) => {
    let w;
    if(mG){
      mG.font = `700 ${size}px Georgia`;
      w = mG.measureText(text).width;
    } else {
      w = text.length * size * 0.57;
    }
    return { hw: w / 2, hh: size * 0.58 };
  };
  const fm = typeof frameMetrics === 'function' ? frameMetrics(W, H) : { x0: 44, y0: 44, x1: W - 44, y1: H - 44 };
  const cs = typeof compassState === 'function' ? compassState() : (S.compass || { x: 0.72, y: 0.66, r: 0.064 });
  const compX = cs.x * W, compY = cs.y * H, compR = cs.r * W;
  const shields = S.objects.filter(o => o.band === 'stampHeraldry');
  const majorStamps = S.objects.filter(o => o.band !== 'stampHeraldry' && /castle|city|town|village|capital|mountain|snowpeak/.test(String(o.type || '')));

  const inFrame = (x, y, hw, hh) =>
    x - hw >= fm.x0 + 12 && x + hw <= fm.x1 - 12 &&
    y - hh >= fm.y0 + 10 && y + hh <= fm.y1 - 10;

  const overlapsPlaced = (x, y, hw, hh) =>
    placed.some(b => Math.abs(b.x - x) < b.hw + hw + 14 && Math.abs(b.y - y) < b.hh + hh + 10);

  const hitsCompass = (x, y, hw, hh) => {
    if(!S.showCompass) return false;
    const dx = Math.max(0, Math.abs(x - compX) - hw);
    const dy = Math.max(0, Math.abs(y - compY) - hh);
    return Math.hypot(dx, dy) < compR + 14;
  };

  const clampToFrame = (x, y, hw, hh) => [
    Math.max(fm.x0 + 14 + hw, Math.min(fm.x1 - 14 - hw, x)),
    Math.max(fm.y0 + 12 + hh, Math.min(fm.y1 - 12 - hh, y))
  ];

  const stampPenalty = (x, y, hw, hh) => {
    let pen = 0;
    for(let i = 0; i < shields.length; i++){
      const o = shields[i], r = (o.size || 38) * 0.62;
      if(Math.abs(o.x - x) < hw + r + 4 && Math.abs(o.y - y) < hh + r + 4) pen += 180;
    }
    for(let i = 0; i < majorStamps.length; i++){
      const o = majorStamps[i], r = (o.size || 44) * 0.42;
      if(Math.abs(o.x - x) < hw + r && Math.abs(o.y - y) < hh + r * 0.7) pen += 38;
    }
    return pen;
  };

  // Precompute realm territory centroids & interior samples from LW.realm
  const realmInfo = LW.realms.map(rm => {
    const cap = LW.cultures[rm.id] && LW.cultures[rm.id].capital;
    let sx = 0, sy = 0, count = 0;
    const cells = [];
    for(let gy = 0; gy < GH; gy++){
      for(let gx = 0; gx < GW; gx++){
        if(LW.realm[lwIdx(gx, gy)] === rm.id){
          sx += gx; sy += gy; count++;
          if(((gx + gy) & 3) === 0) cells.push([gx / GW * W, gy / GH * H]);
        }
      }
    }
    const capX = cap ? cap.x / GW * W : (count ? (sx / count) / GW * W : W / 2);
    const capY = cap ? cap.y / GH * H : (count ? (sy / count) / GH * H : H / 2);
    const cx = count ? (sx / count) / GW * W : capX;
    const cy = count ? (sy / count) / GH * H : capY;
    // Pick up to 14 evenly distributed territory sample points
    const samples = [];
    if(cells.length){
      const step = Math.max(1, Math.floor(cells.length / 14));
      for(let i = 0; i < cells.length && samples.length < 14; i += step) samples.push(cells[i]);
    }
    return { rm, cap, capX, capY, cx, cy, area: count, samples };
  }).filter(info => info.cap || info.area > 0);

  // Largest realms claim primary territory first
  realmInfo.sort((a, b) => b.area - a.area);

  const scaleKey = S.mapScale || 'continent';
  const baseRealmSize = scaleKey === 'island' ? (realmInfo.length >= 5 ? 24 : 26)
                      : scaleKey === 'archipelago' ? 28
                      : scaleKey === 'regional' ? 29
                      : scaleKey === 'world' ? 34 : 32;
  const realmSizes = [baseRealmSize, Math.max(20, baseRealmSize - 4), Math.max(18, baseRealmSize - 8)];

  // 1. Place realm names
  realmInfo.forEach(info => {
    // Outward push direction away from nearest neighbor realm (helps separate cramped islands)
    let pushX = 0, pushY = -1;
    let minD = Infinity;
    realmInfo.forEach(other => {
      if(other === info) return;
      const d = Math.hypot(info.cx - other.cx, info.cy - other.cy);
      if(d < minD && d > 0.1){
        minD = d;
        pushX = (info.cx - other.cx) / d;
        pushY = (info.cy - other.cy) / d;
      }
    });
    const baseAngle = Math.atan2(pushY, pushX);
    const anchorX = info.area > 20 ? info.cx * 0.62 + info.capX * 0.38 : info.capX;
    const anchorY = info.area > 20 ? info.cy * 0.62 + (info.capY - 34) * 0.38 : info.capY - 34;

    let chosen = null;
    for(const sz of realmSizes){
      const { hw, hh } = measureBox(info.rm.name, sz);
      const candidates = [
        [anchorX, anchorY],
        [info.capX, info.capY - 36],
        [info.cx, info.cy],
        [anchorX + pushX * 42, anchorY + pushY * 36],
        ...info.samples
      ];
      const rings = [28, 56, 88, 124, 164, 208, 256, 310];
      for(const r of rings){
        for(let k = 0; k < 16; k++){
          const a = baseAngle + (k * Math.PI * 2) / 16;
          candidates.push([anchorX + Math.cos(a) * r, anchorY + Math.sin(a) * r * 0.85]);
        }
      }
      let best = null, bestScore = Infinity;
      for(let i = 0; i < candidates.length; i++){
        const [lx, ly] = clampToFrame(candidates[i][0], candidates[i][1], hw, hh);
        if(!inFrame(lx, ly, hw, hh)) continue;
        if(overlapsPlaced(lx, ly, hw, hh)) continue;
        if(hitsCompass(lx, ly, hw, hh)) continue;
        const gx = Math.max(0, Math.min(GW - 1, Math.floor(lx / W * GW)));
        const gy = Math.max(0, Math.min(GH - 1, Math.floor(ly / H * GH)));
        const cellRid = LW.realm[lwIdx(gx, gy)];
        const onOwn = cellRid === info.rm.id;
        const onAnyLand = LW.height[lwIdx(gx, gy)] > LW.seaLevel;
        const dist = Math.hypot(lx - anchorX, ly - anchorY);
        const terrPen = onOwn ? 0 : (onAnyLand ? 34 : 52);
        const score = dist + terrPen + stampPenalty(lx, ly, hw, hh);
        if(score < bestScore){
          bestScore = score;
          best = { x: lx, y: ly, hw, hh, size: sz };
        }
      }
      if(best){ chosen = best; break; }
    }
    if(chosen){
      placed.push({ x: chosen.x, y: chosen.y, hw: chosen.hw, hh: chosen.hh });
      texts.push({ text: info.rm.name, x: Math.round(chosen.x), y: Math.round(chosen.y), size: chosen.size, font: 'Georgia', color: INK });
    }
  });

  // 2. Place capitals first, then major cities (never overlapping realm or other city labels)
  const baseCitySize = scaleKey === 'island' ? 17 : scaleKey === 'archipelago' || scaleKey === 'regional' ? 18 : scaleKey === 'world' ? 20 : 19;
  const citySizes = [baseCitySize, Math.max(14, baseCitySize - 3)];
  const settlements = LW.settlements
    .filter(s => s.type === 'capital' || s.type === 'city')
    .sort((a, b) => (a.type === 'capital' ? 0 : 1) - (b.type === 'capital' ? 0 : 1));

  settlements.forEach(s => {
    const sx = s.x / GW * W, sy = s.y / GH * H;
    let chosen = null;
    for(const sz of citySizes){
      const { hw, hh } = measureBox(s.name, sz);
      // Preferred positions around the settlement (capitals have a heraldry shield at sy + 46)
      const offsets = s.type === 'capital'
        ? [[0, -34], [0, -48], [hw + 28, -8], [-(hw + 28), -8], [hw + 26, 16], [-(hw + 26), 16], [0, 86], [0, -64], [hw + 34, -34], [-(hw + 34), -34], [0, 104]]
        : [[0, 30], [0, -30], [hw + 24, 0], [-(hw + 24), 0], [hw + 20, 22], [-(hw + 20), 22], [hw + 20, -22], [-(hw + 20), -22], [0, 48], [0, -48]];
      let best = null, bestScore = Infinity;
      for(let i = 0; i < offsets.length; i++){
        const [lx, ly] = clampToFrame(sx + offsets[i][0], sy + offsets[i][1], hw, hh);
        if(!inFrame(lx, ly, hw, hh)) continue;
        if(overlapsPlaced(lx, ly, hw, hh)) continue;
        if(hitsCompass(lx, ly, hw, hh)) continue;
        const dist = Math.hypot(lx - sx, ly - sy);
        const score = dist + i * 6 + stampPenalty(lx, ly, hw, hh);
        if(score < bestScore){
          bestScore = score;
          best = { x: lx, y: ly, hw, hh, size: sz };
        }
      }
      if(best){ chosen = best; break; }
    }
    if(chosen){
      placed.push({ x: chosen.x, y: chosen.y, hw: chosen.hw, hh: chosen.hh });
      texts.push({ text: s.name, x: Math.round(chosen.x), y: Math.round(chosen.y), size: chosen.size, font: 'Georgia', color: INK });
    }
  });

  return texts;
}
function openLivingWorld(){
  // Same reason as openEditor: a plate finishing behind this screen would reset
  // the canvases the generator is about to write into.
  document.getElementById('dashboard').style.display='none';
  abandonPlates();
  document.getElementById('editor').hidden=true;
  document.getElementById('livingWorld').hidden=false;
  lwBuildStageList(); lwBuildTabs();
  if(!LW.settlements.length || LW.complete===false){
    const cv=document.getElementById('lwCanvas'), g=cv.getContext('2d');
    g.fillStyle='#1d4a6b'; g.fillRect(0,0,cv.width,cv.height);
    g.fillStyle='#efe3c2'; g.font='700 22px Georgia'; g.textAlign='center';
    g.fillText(t('lw.canvas.ready'), cv.width/2, cv.height/2);
    lwLegend([]);
    /* Deliberately NOT generating here.
       The first version drew a preview the moment the screen opened, which read
       as a nice touch and was wrong twice: a screen that starts a 1.7 s job on
       arrival makes every arrival race its own state, and a test that wants to
       see what a seed produces gets a second world drawn over it. The preview
       follows the CONTROLS — move a slider, type a seed, press the dice — which
       is when a preview means something, and never on arrival. */
  } else lwRenderView();
}
/* wire Living World UI */
document.getElementById('lwGenerateBtn').onclick=lwGenerate;
document.getElementById('lwBackBtn').onclick=()=>{
  // A run nobody is watching is worse than no run: it costs a second and a half
  // of the main thread and leaves a half-built world behind the home screen.
  /* lwCancel() only cancels a run it can see (LW.running). But this screen is
     left while a *preview* is in flight, and a preview lwCancel cannot see keeps
     going: measured, Back was pressed 350 ms in, the world finished at ~1.7 s,
     the debounced preview then ran a second one, and 3 s later LW.complete was
     true — a world nobody asked for, handed to a screen nobody was looking at,
     and `lwToEditor()` happily opened it. Leaving bumps the token, so every
     await in flight belongs to a dead run whatever its own flags say. */
  lwRunToken++;
  lwCancelled = true;
  lwCancel();
  /* Back is leaving, not a cancelled world sitting in the panel. Clear the flag
     so the next visit draws a preview; a world cancelled and still on screen
     stays cancelled. */
  lwCancelled = false;
  document.getElementById('livingWorld').hidden=true;
  document.getElementById('dashboard').style.display='flex';
  buildDashboard();
};

document.getElementById('lwToEditorBtn').onclick=lwToEditor;
{ const _hb=document.getElementById('lwHeightBtn'); if(_hb) _hb.onclick=lwExportHeightmap; }
{
  const em = document.getElementById('lwExportMapBtn');
  const ep = document.getElementById('lwExportPeoplesBtn');
  const er = document.getElementById('lwExportRealmsBtn');
  if(em) em.onclick = ()=>lwExportStyledMap();
  if(ep) ep.onclick = ()=>lwExportStyledMap('peoples');
  if(er) er.onclick = ()=>lwExportStyledMap('realms');
}
document.getElementById('lwShareBtn').onclick=()=>{const c=lwShareEncode(); const inp=document.getElementById('lwShareCode'); inp.focus(); inp.select(); try{ const p=navigator.clipboard&&navigator.clipboard.writeText(c); if(p&&p.catch) p.catch(()=>{}); }catch(e){} toast(t('toast.k.share_code_ready') + c.slice(0,28) + '…')};
document.getElementById('lwImportBtn').onclick=()=>{const code=document.getElementById('lwShareCode').value.trim(); if(lwShareDecode(code)){toast(t('toast.k.code_imported_press_generate_to_bu')); lwGenerate();} else toast(t('toast.k.bad_share_code'))};
document.getElementById('lwDiceBtn').onclick=()=>{document.getElementById('lwSeed').value=Math.floor(Math.random()*900000)+10000};
[['lwPlates','lwPlatesVal'],['lwLand','lwLandVal'],['lwTect','lwTectVal'],['lwEro','lwEroVal'],['lwClim','lwClimVal'],['lwCult','lwCultVal'],['lwHist','lwHistVal']].forEach(([id,lab])=>{
  document.getElementById(id).addEventListener('input',e=>{
    document.getElementById(lab).textContent=e.target.value;
    lwFirstTouchPreview();         // the map follows the slider, not a button
  });
});
{
  const scEl = document.getElementById('lwScale');
  if(scEl) scEl.addEventListener('change', e=>{
    const preset = typeof MAP_SCALES !== 'undefined' ? MAP_SCALES[e.target.value] : null;
    if(preset){
      const pl = document.getElementById('lwPlates'), plv = document.getElementById('lwPlatesVal');
      const ln = document.getElementById('lwLand'),   lnv = document.getElementById('lwLandVal');
      if(pl && plv){ pl.value = preset.lwPlates; plv.textContent = String(preset.lwPlates); }
      if(ln && lnv){ ln.value = preset.lwLand;   lnv.textContent = String(preset.lwLand); }
    }
    lwFirstTouchPreview();
  });
}
// The seed field and the dice are settings too: typing a seed should show it.
['lwSeed'].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('change', lwFirstTouchPreview);
  if (el) el.addEventListener('input', lwFirstTouchPreview);
});
const lwDiceBtn = document.getElementById('lwDiceBtn');
if (lwDiceBtn) lwDiceBtn.addEventListener('click', lwFirstTouchPreview);
document.getElementById('lwYear').addEventListener('input',e=>{
  LW.year=+e.target.value; document.getElementById('lwYearVal').textContent=e.target.value;
  if(LW.view!=='history'){LW.view='history'; lwBuildStageList(); lwBuildTabs();}
  lwRenderView();
});

/* init */
paintWater();
if(typeof syncLandOpts==='function') syncLandOpts();
buildDashboard();
if(typeof Roller !== 'undefined') Roller.init();
buildTerrainSwatches(); buildLayers();
/* not loadSprites() here any more: on the dashboard the 52 stamp images are
   fetched and never drawn. They are requested by the first thing that needs
   them — opening or generating a world — which keeps the home's `load` event
   from waiting on art behind a screen the person has not asked for. */

/* ---------- heraldry ---------- */
// A realm with a name is a label; a realm with a shield is a nation. The coat
// of arms is generated from the realm's own properties so it never contradicts
// the map: a maritime realm gets a ship or a wave, a mountain realm a tower, a
// realm whose culture is devout gets a sun or a star.
//
// Everything is drawn in canvas paths, no images: it scales to any export size
// and adds nothing to the download.
const HERALDRY = {
  // field divisions
  divisions: ['plain','party','quarterly','bend','chevron','cross'],
  // charges, chosen by terrain and temperament
  ship:      { tags:['sea'], draw:(g,s)=>shipCharge(g,s) },
  tower:     { tags:['mountain','fort'], draw:(g,s)=>towerCharge(g,s) },
  sun:       { tags:['devout','warm'], draw:(g,s)=>sunCharge(g,s) },
  star:      { tags:['devout','scholarly'], draw:(g,s)=>starCharge(g,s) },
  tree:      { tags:['forest'], draw:(g,s)=>treeCharge(g,s) },
  wheat:     { tags:['plain'], draw:(g,s)=>wheatCharge(g,s) },
  wave:      { tags:['sea','river'], draw:(g,s)=>waveCharge(g,s) },
  sword:     { tags:['warlike'], draw:(g,s)=>swordCharge(g,s) },
  crown:     { tags:['capital'], draw:(g,s)=>crownCharge(g,s) },
  moon:      { tags:['mystic'], draw:(g,s)=>moonCharge(g,s) },
  fish:      { tags:['sea'], draw:(g,s)=>fishCharge(g,s) },
  mountain:  { tags:['mountain'], draw:(g,s)=>mountainCharge(g,s) }
};

function lwShieldPath(g,w,h){
  // a heater shield: flat top, curved sides meeting in a point
  g.beginPath();
  g.moveTo(0,0);
  g.lineTo(w,0);
  g.lineTo(w,h*0.52);
  g.quadraticCurveTo(w, h*0.90, w*0.5, h);
  g.quadraticCurveTo(0, h*0.90, 0, h*0.52);
  g.closePath();
}

function lwShade(hex,amt){
  const n=parseInt(hex.slice(1),16);
  const r=Math.max(0,Math.min(255,((n>>16)&255)+amt));
  const g=Math.max(0,Math.min(255,((n>>8)&255)+amt));
  const b=Math.max(0,Math.min(255,(n&255)+amt));
  return `rgb(${r},${g},${b})`;
}

// Charges are drawn in a 1x1 space and scaled, so the same code serves a 40 px
// shield on the map and a 400 px one in the export.
function shipCharge(g){ g.beginPath(); g.moveTo(0.2,0.62); g.lineTo(0.8,0.62); g.lineTo(0.68,0.82); g.lineTo(0.32,0.82); g.closePath(); g.fill();
  g.fillRect(0.48,0.22,0.04,0.42); g.beginPath(); g.moveTo(0.52,0.24); g.lineTo(0.52,0.56); g.lineTo(0.76,0.56); g.closePath(); g.fill(); }
function towerCharge(g){ g.fillRect(0.36,0.34,0.28,0.48); g.fillRect(0.30,0.28,0.10,0.12); g.fillRect(0.45,0.28,0.10,0.12); g.fillRect(0.60,0.28,0.10,0.12); }
function sunCharge(g){ g.beginPath(); g.arc(0.5,0.52,0.16,0,7); g.fill();
  for(let i=0;i<8;i++){ const a=i*Math.PI/4; g.beginPath(); g.moveTo(0.5+Math.cos(a)*0.22,0.52+Math.sin(a)*0.22);
    g.lineTo(0.5+Math.cos(a)*0.34,0.52+Math.sin(a)*0.34); g.lineWidth=0.05; g.stroke(); } }
function starCharge(g){ g.beginPath(); for(let i=0;i<10;i++){ const a=-Math.PI/2+i*Math.PI/5, r=i%2?0.12:0.30;
    const x=0.5+Math.cos(a)*r, y=0.52+Math.sin(a)*r; i?g.lineTo(x,y):g.moveTo(x,y);} g.closePath(); g.fill(); }
function treeCharge(g){ g.beginPath(); g.moveTo(0.5,0.20); g.lineTo(0.72,0.62); g.lineTo(0.28,0.62); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(0.5,0.40); g.lineTo(0.78,0.78); g.lineTo(0.22,0.78); g.closePath(); g.fill(); g.fillRect(0.46,0.76,0.08,0.10); }
function wheatCharge(g){ g.fillRect(0.48,0.40,0.04,0.42);
  for(let i=0;i<4;i++){ const y=0.30+i*0.10; g.beginPath(); g.ellipse(0.41,y,0.05,0.09,-0.5,0,7); g.fill();
    g.beginPath(); g.ellipse(0.59,y,0.05,0.09,0.5,0,7); g.fill(); } }
function waveCharge(g){ g.lineWidth=0.07;
  for(let i=0;i<3;i++){ g.beginPath(); const y=0.42+i*0.16;
    g.moveTo(0.18,y); g.quadraticCurveTo(0.34,y-0.13,0.5,y); g.quadraticCurveTo(0.66,y+0.13,0.82,y); g.stroke(); } }
function swordCharge(g){ g.fillRect(0.47,0.20,0.06,0.44);
  g.beginPath(); g.moveTo(0.5,0.14); g.lineTo(0.56,0.22); g.lineTo(0.44,0.22); g.closePath(); g.fill();
  g.fillRect(0.34,0.60,0.32,0.06); g.fillRect(0.46,0.64,0.08,0.18); }
function crownCharge(g){ g.beginPath(); g.moveTo(0.26,0.62); g.lineTo(0.26,0.40); g.lineTo(0.38,0.52);
  g.lineTo(0.5,0.32); g.lineTo(0.62,0.52); g.lineTo(0.74,0.40); g.lineTo(0.74,0.62); g.closePath(); g.fill(); }
function moonCharge(g){ g.beginPath(); g.arc(0.5,0.52,0.26,0,7); g.fill();
  g.globalCompositeOperation='destination-out'; g.beginPath(); g.arc(0.62,0.44,0.22,0,7); g.fill();
  g.globalCompositeOperation='source-over'; }
function fishCharge(g){ g.beginPath(); g.ellipse(0.46,0.52,0.26,0.14,0,0,7); g.fill();
  g.beginPath(); g.moveTo(0.70,0.52); g.lineTo(0.86,0.38); g.lineTo(0.86,0.66); g.closePath(); g.fill(); }
function mountainCharge(g){ g.beginPath(); g.moveTo(0.14,0.78); g.lineTo(0.42,0.30); g.lineTo(0.60,0.56);
  g.lineTo(0.72,0.42); g.lineTo(0.90,0.78); g.closePath(); g.fill(); }

function lwHeraldryFor(rm, r){
  const c = LW.cultures[rm.culture] || {};
  const tags = [];
  // what does this realm's land look like?
  const cells=[], cx=rm.capital?rm.capital.x:GW/2, cy=rm.capital?rm.capital.y:GH/2;
  for(let i=0;i<GN;i++) if(LW.realm[i]===rm.id) cells.push(i);
  let mountain=0, forest=0, sea=0, plain=0, river=0;
  cells.forEach(i=>{ const b=LW.biome[i];
    if(b===2||b===3) mountain++; else if(b===5||b===6) forest++;
    else if(b===1||b===4) plain++; else if(b===10||b===11) sea++;
    if(LW.flow[i]>25) river++; });
  const n=cells.length||1;
  if(sea/n>0.10) tags.push('sea');
  if(mountain/n>0.18) tags.push('mountain');
  if(forest/n>0.25) tags.push('forest');
  if(plain/n>0.30) tags.push('plain');
  if(river/n>0.12) tags.push('river');
  // temperament tags steer the charge: warlike gets a sword, devout a sun
  if(c.temper) tags.push(c.temper);
  if(rm.gov==='Kingdom'||rm.gov==='Empire') tags.push('fort');
  tags.push('capital');

  // only the charges are candidates; `divisions` lives in the same table
  const pool = Object.keys(HERALDRY)
    .filter(k => k !== 'divisions' && HERALDRY[k].tags)
    .filter(k => HERALDRY[k].tags.some(t => tags.includes(t)));
  const charge = (pool.length?pool:['tower','star','tree'])[Math.floor(r()*Math.max(1,pool.length))] || 'tower';
  const div = HERALDRY.divisions[Math.floor(r()*HERALDRY.divisions.length)];
  const field = rm.color;
  const tincture = r()<0.5 ? '#f0e6cc' : '#d8b44a';
  return { charge, division:div, field, tincture,
           secondary: r()<0.55 ? lwShade(field,-46) : lwShade(field,38) };
}

function drawHeraldry(g, h, x, y, w){
  if(!h || !h.charge) return;
  const hh = w*1.12;
  g.save();
  g.translate(x - w/2, y - hh/2);

  // 1. the field
  lwShieldPath(g,w,hh);
  g.fillStyle=h.field; g.fill();

  // 2. the division, clipped to the shield. save/restore around the clip so the
  //    transform is not left half-applied when the charge is drawn.
  g.save();
  lwShieldPath(g,w,hh); g.clip();
  g.fillStyle=h.secondary; g.globalAlpha=0.62;
  if(h.division==='party'){ g.fillRect(0,0,w/2,hh); }
  else if(h.division==='quarterly'){ g.fillRect(0,0,w/2,hh/2); g.fillRect(w/2,hh/2,w/2,hh/2); }
  else if(h.division==='bend'){ g.beginPath(); g.moveTo(0,0); g.lineTo(w,0);
    g.lineTo(w,hh*0.62); g.lineTo(0,hh*1.05); g.closePath(); g.fill(); }
  else if(h.division==='chevron'){ g.beginPath(); g.moveTo(0,hh); g.lineTo(w/2,hh*0.42); g.lineTo(w,hh);
    g.lineTo(w,hh*1.2); g.lineTo(w/2,hh*0.66); g.lineTo(0,hh*1.2); g.closePath(); g.fill(); }
  else if(h.division==='cross'){ g.fillRect(w*0.42,0,w*0.16,hh); g.fillRect(0,hh*0.30,w,hh*0.16); }
  g.restore();                                   // clip and alpha both undone

  // 3. the charge, in its own transform space so nothing leaks into the border
  g.save();
  g.beginPath(); g.rect(0,0,w,hh); g.clip();
  g.translate(w*0.5, 0);
  g.scale(w, hh*0.88);
  g.translate(-0.5, 0.06);
  g.fillStyle=h.tincture; g.strokeStyle=h.tincture;
  g.lineWidth = 0.05; g.lineCap='round';
  HERALDRY[h.charge].draw(g,1,1);
  g.restore();

  // 4. border
  lwShieldPath(g,w,hh);
  g.strokeStyle='rgba(43,33,24,.9)'; g.lineWidth=Math.max(1.2, w*0.05); g.stroke();
  g.restore();
}

function lwRenderHeraldryRow(){
  // the realm cards in the right panel get a small shield each
  const host = document.getElementById('lwHeraldry');
  if(!host || !LW.realms.length) return;
  host.innerHTML = '';
  LW.realms.forEach((rm,i)=>{
    const cell=document.createElement('div');
    cell.className='heraldry-cell';
    cell.title = rm.name + ' — ' + (rm.heraldry ? rm.heraldry.charge + ', ' + rm.heraldry.division : '');
    const cv=document.createElement('canvas'); cv.width=52; cv.height=58;
    drawHeraldry(cv.getContext('2d'), rm.heraldry, 26, 29, 44);
    const lab=document.createElement('span'); lab.textContent=rm.name.split(' ')[0];
    cell.appendChild(cv); cell.appendChild(lab);
    host.appendChild(cell);
  });
}

/* ============================================================
   FB6 — DESCRIBE YOUR WORLD (offline rules + optional free AI)
   Option A: user provides their own free key (Gemini / Groq / OpenRouter),
   stored only in localStorage. Without a key (or on error), falls back
   transparently to the deterministic PT/EN keyword parser.
   ============================================================ */
function lwParseDescription(rawText){
  const txt = String(rawText || '').trim();
  const s = txt.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const spec = { source: 'rules', chips: [] };
  if(!s) return spec;

  // Target continents (1..6) — digits or PT/EN number words
  const wordNumMap = { um:1, uma:1, one:1, dois:2, duas:2, two:2, tres:3, three:3, quatro:4, four:4, cinco:5, five:5, seis:6, six:6 };
  const mCont = s.match(/\b([1-6]|um|uma|one|dois|duas|two|tres|three|quatro|four|cinco|five|seis|six)\s*(continentes?|continents?|massas?)\b/);
  if(mCont){
    spec.targetContinents = wordNumMap[mCont[1]] || +mCont[1];
    spec.scale = spec.targetContinents >= 3 ? 'world' : 'continent';
  } else if(/\b(unico continente|um grande continente|single continent|pangea|pangeia)\b/.test(s)){
    spec.targetContinents = 1; spec.shape = 'continent'; spec.scale = 'continent';
  } else if(/\b(continentes gemeos|twin continents)\b/.test(s)){
    spec.targetContinents = 2; spec.shape = 'twin'; spec.scale = 'world';
  }

  // Shape masks
  if(/\b(forma de c|em c|formato de c|c-shape|c shaped|crescente|crescent)\b/.test(s)){
    spec.shape = 'cshape'; spec.targetContinents = spec.targetContinents || 1;
  } else if(/\b(anel|atol|atoll|ring|circular|caldeira)\b/.test(s)){
    spec.shape = 'ring'; spec.targetContinents = spec.targetContinents || 1;
  } else if(/\b(arquipelago|archipelago|muitas ilhas|varias ilhas|island chain|ilhas)\b/.test(s)){
    spec.shape = 'archipelago'; spec.scale = 'archipelago';
  } else if(/\b(ilha isolada|uma ilha|single island|island)\b/.test(s)){
    spec.scale = 'island'; spec.targetContinents = 1;
  }

  // Land coverage
  if(/\b(muito mar|oceanico|pouca terra|mostly ocean|water world)\b/.test(s)) spec.land = 22;
  else if(/\b(muita terra|pouco mar|continental|mostly land)\b/.test(s)) spec.land = 46;

  // Relief & directional elevation (decoupled from hasMtn)
  const hasMtn = /\b(montanh\w*|cordilheir\w*|serra\w*|pico\w*|planalt\w*|altiplano\w*|elevad\w*|colina\w*|mountain\w*|alpine|peaks?|highlands?|hills?|ridges?)\b/.test(s);
  const hasFlat = /\b(plano|planicie\w*|suave|baixo|estepe|flat|plains?|lowlands?|steppe|gentle)\b/.test(s);
  if(hasMtn) spec.tect = 88;
  else if(hasFlat) spec.tect = 25;

  if(/\b(norte|north|setentrional)\b/.test(s)) spec.reliefDir = 'north';
  else if(/\b(sul|south|meridional)\b/.test(s)) spec.reliefDir = 'south';
  else if(/\b(leste|east|oriental)\b/.test(s)) spec.reliefDir = 'east';
  else if(/\b(oeste|west|ocidental)\b/.test(s)) spec.reliefDir = 'west';
  else if(/\b(centro|central|center|meio)\b/.test(s)) spec.reliefDir = 'center';

  // Climate & directional desert/ice
  const hasDesert = /\b(deserto|arido|seco|escaldante|quente|savana|desert|arid|dry|scorching|savanna|wasteland|badlands)\b/.test(s);
  const hasCold = /\b(frio|gelo|gelado|gelido|artico|neve|tundra|glaciar|polar|inverno|cold|ice|icy|arctic|frozen|snow|glacier|frost|winter)\b/.test(s);
  const hasLush = /\b(floresta|selva|umido|tropical|verde|fertil|pantano|temperado|forest|jungle|lush|rainforest|fertile|swamp|marsh|woodland|temperate)\b/.test(s);
  if(hasDesert){
    spec.clim = 76;
    if(/\b(sul|south|meridional)\b/.test(s)) spec.climDir = 'south_dry';
    else if(/\b(norte|north|setentrional)\b/.test(s)) spec.climDir = 'north_dry';
    else spec.climDir = 'arid';
  } else if(hasCold){
    spec.clim = 22;
    if(/\b(norte|north|setentrional)\b/.test(s)) spec.climDir = 'north_cold';
    else if(/\b(sul|south|meridional)\b/.test(s)) spec.climDir = 'south_cold';
  } else if(hasLush){
    spec.clim = 62; spec.climDir = 'lush';
  }

  // Peoples / realms count (2..8)
  const mCult = s.match(/\b([2-8])\s*(povos?|reinos?|culturas?|imperios?|nacoes|peoples?|realms?|kingdoms?|cultures?)\b/);
  if(mCult) spec.cult = +mCult[1];

  // Theme
  if(/\b(nordic\w*|viking\w*|fiorde\w*|runa\w*)\b/.test(s)) spec.theme = 'nordic';
  else if(/\b(deserto|sultanato|caravana\w*|oasis|desert|duna\w*)\b/.test(s)) spec.theme = 'desert';
  else if(/\b(arcan\w*|magi\w*|feitic\w*|arcane|ley)\b/.test(s)) spec.theme = 'arcane';
  else if(/\b(ruina\w*|caido|decadente|fallen|apocalip\w*)\b/.test(s)) spec.theme = 'fallen';
  else if(/\b(costeir\w*|pirat\w*|maritim\w*|coastal|naval)\b/.test(s)) spec.theme = 'coastal';

  spec.chips = lwSpecToChips(spec);
  return spec;
}

function lwSpecToChips(spec){
  const pt = typeof getLang === 'function' && getLang() === 'pt';
  const chips = [];
  if(spec.targetContinents) chips.push({ key:'targetContinents', label:(pt?'Continentes: ':'Continents: ') + spec.targetContinents });
  const shapes = { cshape: pt?'Forma em C':'C-shaped', ring: pt?'Anel / Atol':'Ring / Atoll', twin: pt?'Continentes gêmeos':'Twin continents', continent: pt?'Continente único':'Single continent', archipelago: pt?'Arquipélago':'Archipelago' };
  if(spec.shape && shapes[spec.shape]) chips.push({ key:'shape', label:shapes[spec.shape] });
  if(spec.land) chips.push({ key:'land', label:(pt?'Terra: ':'Land: ') + spec.land + '%' });
  if(spec.tect) chips.push({ key:'tect', label:(pt?'Relevo: ':'Mountains: ') + spec.tect + '%' });
  const rdirs = { north: pt?'Montanhas ao norte':'Mountains north', south: pt?'Montanhas ao sul':'Mountains south', east: pt?'Montanhas a leste':'Mountains east', west: pt?'Montanhas a oeste':'Mountains west', center: pt?'Montanhas no centro':'Central mountains' };
  if(spec.reliefDir && rdirs[spec.reliefDir]) chips.push({ key:'reliefDir', label:rdirs[spec.reliefDir] });
  const cdirs = { north_cold: pt?'Norte frio':'Cold north', south_cold: pt?'Sul frio':'Cold south', north_dry: pt?'Norte árido':'Dry north', south_dry: pt?'Sul árido':'Dry south', arid: pt?'Árido':'Arid', lush: pt?'Úmido / Florestas':'Lush / Forests' };
  if(spec.climDir && cdirs[spec.climDir]) chips.push({ key:'climDir', label:cdirs[spec.climDir] });
  if(spec.cult) chips.push({ key:'cult', label:(pt?'Povos: ':'Peoples: ') + spec.cult });
  if(spec.theme) chips.push({ key:'theme', label:(pt?'Tema: ':'Theme: ') + spec.theme });
  return chips;
}

function lwValidateSpec(raw){
  const out = { source: 'ai' };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v))));
  if(Number.isFinite(+raw.targetContinents) && +raw.targetContinents >= 1) out.targetContinents = clamp(raw.targetContinents, 1, 6);
  if(['normal','cshape','ring','twin','continent','archipelago'].includes(raw.shape)) out.shape = raw.shape;
  if(['continent','regional','island','archipelago','world'].includes(raw.scale)) out.scale = raw.scale;
  if(Number.isFinite(+raw.land)) out.land = clamp(raw.land, 15, 55);
  if(Number.isFinite(+raw.tect)) out.tect = clamp(raw.tect, 10, 100);
  if(Number.isFinite(+raw.clim)) out.clim = clamp(raw.clim, 0, 100);
  if(Number.isFinite(+raw.cult)) out.cult = clamp(raw.cult, 2, 8);
  if(['classic','nordic','desert','arcane','fallen','coastal'].includes(raw.theme)) out.theme = raw.theme;
  if(['none','north','south','east','west','center'].includes(raw.reliefDir)) out.reliefDir = raw.reliefDir;
  if(['none','north_cold','south_cold','north_dry','south_dry','arid','lush'].includes(raw.climDir)) out.climDir = raw.climDir;
  out.chips = lwSpecToChips(out);
  return out;
}

async function lwParseDescriptionWithAI(text, provider, apiKey, proxyUrl){
  if(!provider || provider === 'none') return lwParseDescription(text);
  if(provider === 'proxy'){
    if(!proxyUrl) return lwParseDescription(text);
    try {
      const res = await fetch(proxyUrl, {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ text })
      });
      if(!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const parsed = lwValidateSpec(data && typeof data === 'object' ? (data.spec || data) : {});
      if(!parsed.chips.length) return lwParseDescription(text);
      return parsed;
    } catch(err){
      toast(t('toast.k.desc_ai_fallback'));
      return lwParseDescription(text);
    }
  }
  if(!apiKey) return lwParseDescription(text);
  const sys = 'Convert the user fantasy world description into ONLY a JSON object (no markdown, no explanation) with optional keys: targetContinents (1-6), shape ("normal"|"cshape"|"ring"|"twin"|"continent"|"archipelago"), scale ("continent"|"regional"|"island"|"archipelago"|"world"), land (15-55), tect (10-100), clim (0-100), cult (2-8), theme ("classic"|"nordic"|"desert"|"arcane"|"fallen"|"coastal"), reliefDir ("none"|"north"|"south"|"east"|"west"|"center"), climDir ("none"|"north_cold"|"south_cold"|"north_dry"|"south_dry"|"arid"|"lush").';
  try {
    let rawJson = '';
    if(provider === 'gemini'){
      const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey);
      const res = await fetch(url, {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ contents:[{ parts:[{ text: sys + '\nDescription: ' + text }] }], generationConfig:{ responseMimeType:'application/json', temperature:0.2 } })
      });
      if(!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else {
      const url = provider === 'groq' ? 'https://api.groq.com/openai/v1/chat/completions' : 'https://openrouter.ai/api/v1/chat/completions';
      const model = provider === 'groq' ? 'llama-3.3-70b-versatile' : 'openrouter/free';
      const res = await fetch(url, {
        method:'POST', headers:{ 'Content-Type':'application/json', 'Authorization':'Bearer ' + apiKey },
        body: JSON.stringify({ model, temperature:0.2, messages:[{role:'system',content:sys},{role:'user',content:text}] })
      });
      if(!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      rawJson = data?.choices?.[0]?.message?.content || '';
    }
    const m = rawJson.match(/\{[\s\S]*\}/);
    if(!m) throw new Error('No JSON');
    const parsed = lwValidateSpec(JSON.parse(m[0]));
    if(!parsed.chips.length) return lwParseDescription(text);
    return parsed;
  } catch(err){
    toast(t('toast.k.desc_ai_fallback'));
    return lwParseDescription(text);
  }
}

function lwRenderDescChips(chips, source){
  const host = document.getElementById('lwDescChips');
  if(!host) return;
  host.innerHTML = '';
  (chips || []).forEach(item => {
    const label = typeof item === 'string' ? item : item.label;
    const key = typeof item === 'string' ? '' : item.key;
    const sp = document.createElement('button');
    sp.type = 'button';
    sp.className = 'badge';
    sp.style.cssText = 'font-size:11px;cursor:pointer;background:transparent';
    sp.dataset.chipKey = key;
    sp.title = (typeof getLang==='function' && getLang()==='pt') ? 'Clique para remover' : 'Click to remove';
    sp.textContent = label + ' ×';
    sp.addEventListener('click', () => {
      if(!window.__lwLastSpec || !key) return;
      delete window.__lwLastSpec[key];
      if(key==='targetContinents'){ const el=document.getElementById('lwTargetCont'); if(el) el.value='0'; }
      if(key==='shape' && window.__lwDescMod) window.__lwDescMod.shape='normal';
      if(key==='reliefDir' && window.__lwDescMod) window.__lwDescMod.reliefDir='none';
      if(key==='climDir' && window.__lwDescMod) window.__lwDescMod.climDir='none';
      window.__lwLastSpec.chips = lwSpecToChips(window.__lwLastSpec);
      lwRenderDescChips(window.__lwLastSpec.chips, window.__lwLastSpec.source);
    });
    host.appendChild(sp);
  });
  if(source === 'ai' && chips && chips.length){
    const sp = document.createElement('span');
    sp.className = 'badge';
    sp.style.fontSize = '11px';
    sp.style.borderColor = 'var(--gold2)';
    sp.textContent = 'AI';
    host.appendChild(sp);
  }
}

function lwApplyParsedSpec(spec, runGen){
  window.__lwLastSpec = { ...spec };
  window.__lwDescMod = {
    shape: spec.shape || 'normal',
    reliefDir: spec.reliefDir || 'none',
    climDir: spec.climDir || 'none'
  };
  const setVal = (id, v, valId) => {
    const el = document.getElementById(id);
    if(!el || v == null) return;
    el.value = String(v);
    if(valId){ const lb = document.getElementById(valId); if(lb) lb.textContent = String(v); }
  };
  if(spec.targetContinents != null) setVal('lwTargetCont', spec.targetContinents);
  if(spec.scale) setVal('lwScale', spec.scale);
  if(spec.land != null) setVal('lwLand', spec.land, 'lwLandVal');
  if(spec.tect != null) setVal('lwTect', spec.tect, 'lwTectVal');
  if(spec.clim != null) setVal('lwClim', spec.clim, 'lwClimVal');
  if(spec.cult != null) setVal('lwCult', spec.cult, 'lwCultVal');
  if(spec.theme) setVal('lwTheme', spec.theme);
  lwRenderDescChips(spec.chips || lwSpecToChips(spec), spec.source);
  if(runGen) lwGenerate();
}

{
  const prov = document.getElementById('lwAiProvider');
  const keyEl = document.getElementById('lwAiKey');
  const proxyEl = document.getElementById('lwAiProxyUrl');
  const syncAiInputs = () => {
    const v = prov ? prov.value : 'none';
    if(keyEl) keyEl.hidden = (v === 'none' || v === 'proxy');
    if(proxyEl) proxyEl.hidden = (v !== 'proxy');
  };
  try {
    if(prov && localStorage.getItem('realmforge.ai.provider')) prov.value = localStorage.getItem('realmforge.ai.provider');
    if(keyEl && localStorage.getItem('realmforge.ai.key')) keyEl.value = localStorage.getItem('realmforge.ai.key');
    if(proxyEl && localStorage.getItem('realmforge.ai.proxy')) proxyEl.value = localStorage.getItem('realmforge.ai.proxy');
  } catch(e){}
  syncAiInputs();
  if(prov) prov.addEventListener('change', ()=>{ syncAiInputs(); try{ localStorage.setItem('realmforge.ai.provider', prov.value); }catch(e){} });
  if(keyEl) keyEl.addEventListener('change', ()=>{ try{ localStorage.setItem('realmforge.ai.key', keyEl.value.trim()); }catch(e){} });
  if(proxyEl) proxyEl.addEventListener('change', ()=>{ try{ localStorage.setItem('realmforge.ai.proxy', proxyEl.value.trim()); }catch(e){} });
  const btn = document.getElementById('lwDescApplyBtn');
  if(btn) btn.addEventListener('click', async ()=>{
    const text = document.getElementById('lwDescInput')?.value || '';
    if(!text.trim()){ toast(t('toast.k.desc_empty')); return; }
    const pVal = prov ? prov.value : 'none';
    const kVal = keyEl ? keyEl.value.trim() : '';
    const uVal = proxyEl ? proxyEl.value.trim() : '';
    btn.disabled = true;
    try {
      const useAi = (pVal === 'proxy' && uVal) || (pVal !== 'none' && pVal !== 'proxy' && kVal);
      const spec = useAi ? await lwParseDescriptionWithAI(text, pVal, kVal, uVal) : lwParseDescription(text);
      if(!spec.chips.length){ toast(t('toast.k.desc_nothing')); return; }
      lwApplyParsedSpec(spec, true);
      toast(t('toast.k.desc_applied', { n: spec.chips.length }));
    } finally { btn.disabled = false; }
  });
  // FB3b: lock world name so regenerating / switching language does not overwrite it
  const lockBtn = document.getElementById('lwNameLock');
  if(lockBtn) lockBtn.addEventListener('click', () => {
    const locked = lockBtn.getAttribute('aria-pressed') !== 'true';
    lockBtn.setAttribute('aria-pressed', locked ? 'true' : 'false');
    lockBtn.textContent = locked ? '🔒' : '🔓';
    window.__lwNameLocked = locked;
    const inp = document.getElementById('lwName');
    if(inp) inp.readOnly = locked;
  });
  const clr = document.getElementById('lwDescClearBtn');
  if(clr) clr.addEventListener('click', ()=>{
    window.__lwDescMod = null;
    const inp = document.getElementById('lwDescInput'); if(inp) inp.value = '';
    const tc = document.getElementById('lwTargetCont'); if(tc) tc.value = '0';
    lwRenderDescChips([], 'rules');
  });
}
