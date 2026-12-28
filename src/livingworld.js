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
  const rawLand = Number(document.getElementById('lwLand').value) / 100;
  return {
    seed:+document.getElementById('lwSeed').value||1,
    plates:+document.getElementById('lwPlates').value,
    land:Number.isFinite(rawLand) ? Math.max(0, Math.min(0.99, rawLand)) : 0.32,
    tect:+document.getElementById('lwTect').value/100,
    ero:+document.getElementById('lwEro').value/100,
    clim:+document.getElementById('lwClim').value/100,
    cult:+document.getElementById('lwCult').value,
    hist:+document.getElementById('lwHist').value,
    temper:document.getElementById('lwTemper')?.value||'balanced',
    theme:document.getElementById('lwTheme')?.value||'classic',
    scale:document.getElementById('lwScale')?.value||'continent',
    atlasPreset:document.getElementById('lwAtlasPreset')?.value||'',
    showBorders:!!document.getElementById('lwShowBorders')?.checked,
    showLegend:!!document.getElementById('lwShowLegend')?.checked,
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

async function lwGenerate(opts){
  const isSilent = !!(opts && opts.silent);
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
    if(!isSilent){
      lwSetStage('final', null);
      document.querySelectorAll('#lwStages .stage-row').forEach(r => r.classList.remove('running','done'));
      const st = document.getElementById('lwStatus');
      if(st) st.textContent = t('lw.cancelled');
      const pr = document.getElementById('lwProgress');
      if(pr) pr.style.width = '0%';
    }
  };
  const cfg = (opts && opts.cfg) ? Object.assign(lwConfig(), opts.cfg) : lwConfig();
  const r=mulberry32(cfg.seed);
  const total=LW_STAGES.length;
  const setProg = isSilent ? (() => {}) : ((n)=>{ const pr = document.getElementById('lwProgress'); if(pr) pr.style.width=Math.round(n/total*100)+'%'; });
  const status = isSilent ? (() => {}) : ((txt)=>{ const st = document.getElementById('lwStatus'); if(st) st.textContent=txt; });
  const stepStage = isSilent ? (() => {}) : ((id, st)=>{ lwSetStage(id, st); });
  const stepView = (v) => { LW.view = v; if(!isSilent){ lwBuildTabs(); lwRenderView(); } };
  const tick = isSilent ? (() => Promise.resolve()) : lwTick;
  // reset
  LW.plate.fill(0); LW.boundary.fill(0); LW.stress.fill(0); LW.ridge.fill(0);
  LW.biome.fill(0); LW.culture.fill(255); LW.realm.fill(255); LW.lake.fill(0); LW.riverCell.fill(0);
  LW.plates=[]; LW.cultures=[]; LW.settlements=[]; LW.realms=[]; LW.rivers=[]; LW.roads=[]; LW.events=[]; LW.snapshots=[];
  const nSeed = (cfg.seed | 0) || 42;
  LW.year=cfg.hist;
  if(!isSilent){
    document.getElementById('lwYear').max=cfg.hist;
    document.getElementById('lwYear').value=cfg.hist;
    document.getElementById('lwYearVal').textContent=cfg.hist;
    lwBuildStageList();
  }

  /* ---- Stage 1: Tectonics ---- */
  stepStage('plates','running'); status(t('lw.prog.plates')); await tick(); if(!alive()){ stopDead(); return; } {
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
    // Edge-oceanic plate bias: plates seeded near the outer frame become oceanic
    LW.plates=seeds.map((s)=>{
      const pu=s.x/GW, pv=s.y/GH;
      const nearEdge=Math.min(pu,1-pu,pv,1-pv)<0.14;
      return {x:s.x,y:s.y,vx:(r()-0.5)*2*cfg.tect,vy:(r()-0.5)*2*cfg.tect,oceanic:nearEdge?true:(r()<0.42)};
    });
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
    } else {
      // Guarantee at least 2-3 interior continental plates so worlds never turn all-ocean
      const interior=LW.plates.map((pl,idx)=>({idx,d:Math.hypot(pl.x/GW-0.5,pl.y/GH-0.5)})).sort((a,b)=>a.d-b.d);
      const minCont=Math.min(3, Math.max(2, Math.floor(N*0.25)));
      let contCount=LW.plates.filter(pl=>!pl.oceanic).length;
      for(const cand of interior){
        if(contCount>=minCont) break;
        if(LW.plates[cand.idx].oceanic){ LW.plates[cand.idx].oceanic=false; contCount++; }
      }
    }
    // Warped Voronoi nearest-plate lookup so plate boundaries snake organically
    for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){
      const u=x/(GW-1), v=y/(GH-1);
      const qx=x+(fbmNorm(u*3.2+2.3,v*3.2+6.1,3,nSeed+11)-0.5)*44;
      const qy=y+(fbmNorm(u*3.2+8.7,v*3.2+1.9,3,nSeed+17)-0.5)*34;
      let bi=0,bd=1e9;
      for(let i=0;i<N;i++){const d=(qx-seeds[i].x)**2+(qy-seeds[i].y)**2; if(d<bd){bd=d;bi=i}}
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
  stepStage('plates','done'); setProg(1); LW.view='plates'; if(!isSilent){ lwBuildTabs(); lwRenderView(); } /* ---- Stage 2: Heightmap ---- */
  stepStage('height','running'); status(t('lw.prog.height')); await tick(); if(!alive()){ stopDead(); return; }
  {
    let mn=1e9,mx=-1e9;
    // 1) hard plate base (oceanic low, continental high, with boundary swell)
    const base=new Float32Array(GN);
    for(let i=0;i<GN;i++){
      const pl=LW.plates[LW.plate[i]];
      const isOcean=pl&&pl.oceanic;
      base[i]=(isOcean?-0.42:0.30) + Math.min(1,LW.stress[i])*Math.exp(-LW.bndDist[i]/16)*0.45*cfg.tect;
    }
    // 2) ocean-padded blur melts Voronoi edges and sinks continental shelves near edges
    lwBoxBlur(base, 7, 3, -0.42);
    // 3) seeded two-stage domain warp + ridged uplift along convergent tectonic spines
    const raw=new Float32Array(GN);
    const warpU=new Float32Array(GN);
    const warpV=new Float32Array(GN);
    for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){
      const i=lwIdx(x,y), u=x/(GW-1), v=y/(GH-1);
      const wx1=u+(fbmNorm(u*2.6+3.1,v*2.6+1.9,3,nSeed+23)-0.5)*0.32;
      const wy1=v+(fbmNorm(u*2.6+7.4,v*2.6+5.2,3,nSeed+37)-0.5)*0.32;
      const wx2=wx1+(fbmNorm(wx1*6.0+11.3,wy1*6.0+2.7,3,nSeed+53)-0.5)*0.12;
      const wy2=wy1+(fbmNorm(wx1*6.0+4.8, wy1*6.0+9.5,3,nSeed+71)-0.5)*0.12;
      warpU[i]=wx2; warpV[i]=wy2;
      const broad=fbmNorm(wx1*1.9+14.2,wy1*1.9+6.7,3,nSeed+157);
      const detail=fbmNorm(wx2*4.8,wy2*4.8,5,nSeed+89);
      const micro=fbmNorm(wx2*12.5+2.1,wy2*12.5+8.3,3,nSeed+131);
      const ridge=ridgedFbm(wx2*3.6+15.0,wy2*3.6+7.0,4,nSeed+107);
      const tectBand=Math.min(1,LW.stress[i]*1.15)*Math.exp(-LW.bndDist[i]/12);
      const ridgeAmp=(0.12+0.36*tectBand)*(0.55+0.65*cfg.tect);
      const h=base[i]*0.90 + (broad-0.5)*0.56 + (detail-0.5)*0.74 + (micro-0.5)*0.18 + ridge*ridgeAmp;
      raw[i]=h;
      LW.ridge[i]=Math.min(1, ridge*(0.45+0.85*tectBand));
      if(h<mn)mn=h; if(h>mx)mx=h;
    }
    const rSpan=(mx-mn)||1;
    for(let i=0;i<GN;i++) LW.height[i]=(raw[i]-mn)/rSpan;

    // Multi-lobe seeded targetContinents (1..6) with ridged tectonic spines and seafloor noise
    if(cfg.targetContinents > 0 && cfg.shape !== 'archipelago'){
      const K = Math.max(1, Math.min(6, cfg.targetContinents));
      const centers = [];
      if(K === 1){
        centers.push([0.50 + (r()-0.5)*0.14, 0.50 + (r()-0.5)*0.12]);
      } else {
        const minSep = K===2 ? 0.36 : K===3 ? 0.29 : K===4 ? 0.25 : K===5 ? 0.22 : 0.19;
        for(let c=0;c<K;c++){
          let placed = false;
          for(let attempt=0;attempt<60;attempt++){
            const cx = 0.18 + r()*0.64, cy = 0.20 + r()*0.60;
            if(centers.every(([px,py]) => Math.hypot((cx-px)*1.32, cy-py) >= minSep)){
              centers.push([cx, cy]); placed = true; break;
            }
          }
          if(!placed){
            const ang = (c / K) * Math.PI * 2 + r()*0.7;
            const rad = 0.22 + r()*0.13;
            centers.push([
              Math.max(0.18, Math.min(0.82, 0.5 + Math.cos(ang)*rad)),
              Math.max(0.20, Math.min(0.80, 0.5 + Math.sin(ang)*rad))
            ]);
          }
        }
      }
      const baseR = (K===1?0.42:K===2?0.31:K===3?0.27:K===4?0.24:K===5?0.21:0.19) * (0.86 + cfg.land*0.48);
      // Each continent gets 2-4 anisotropic sub-lobes and a curved mountain spine axis
      const contMeta = centers.map(([cx,cy]) => {
        const mainAng = r() * Math.PI * 2;
        const nLobes = 2 + Math.floor(r()*3);
        const lobes = [];
        for(let l=0;l<nLobes;l++){
          const la = mainAng + (l===0 ? 0 : (r()-0.5)*2.8);
          const dist = l===0 ? 0 : (0.18 + r()*0.32) * baseR;
          const rot = r() * Math.PI * 2;
          lobes.push({
            cx: cx + Math.cos(la)*dist*0.76,
            cy: cy + Math.sin(la)*dist,
            cosA: Math.cos(rot), sinA: Math.sin(rot),
            sx: l===0 ? (0.85+r()*0.55) : (0.48+r()*0.48),
            sy: l===0 ? (0.68+r()*0.52) : (0.40+r()*0.42),
            rScale: l===0 ? (0.82+r()*0.28) : (0.48+r()*0.36)
          });
        }
        return {
          cx, cy, lobes,
          spineAng: mainAng + (r()-0.5)*0.6,
          spineCos: Math.cos(mainAng), spineSin: Math.sin(mainAng),
          spineLen: baseR * (0.58 + r()*0.38),
          spineOff: (r()-0.5)*0.18*baseR,
          spineBend: (r()-0.5)*1.8
        };
      });
      LW.stress.fill(0);
      LW.ridge.fill(0);
      let cMn=1e9, cMx=-1e9;
      const cRaw=new Float32Array(GN);
      var tcStrait=K>1?new Float32Array(GN):null;
      for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){
        const i = lwIdx(x,y), u = x/(GW-1), v = y/(GH-1);
        const wu = warpU[i], wv = warpV[i];
        // Compute multi-lobe smooth-min distance per continent so peninsulas melt organically
        let d1=1e9, d2=1e9, cIdx=0, c1=contMeta[0];
        for(let c=0;c<contMeta.length;c++){
          const m = contMeta[c];
          let dc = 1e9;
          for(let l=0;l<m.lobes.length;l++){
            const lb = m.lobes[l];
            const dx0 = (wu - lb.cx)*1.42, dy0 = (wv - lb.cy);
            const rx = (dx0*lb.cosA + dy0*lb.sinA) / lb.sx;
            const ry = (-dx0*lb.sinA + dy0*lb.cosA) / lb.sy;
            const dd = Math.hypot(rx, ry) / lb.rScale;
            if(dc > 1e8){ dc = dd; }
            else {
              const sk = 0.14;
              const hh = Math.max(sk - Math.abs(dc - dd), 0) / sk;
              dc = Math.min(dc, dd) - hh * hh * sk * 0.25;
            }
          }
          if(dc < d1){ d2 = d1; d1 = dc; cIdx = c; c1 = m; }
          else if(dc < d2){ d2 = dc; }
        }
        // Smooth radial falloff + guaranteed organic warped strait between distinct continents
        let dome = 1 - _smoothstep(baseR*0.18, baseR*1.08, d1);
        let sep = 1;
        if(K > 1){
          const bisWarp = (fbmNorm(wu*5.2+9.1, wv*5.2+3.7, 3, nSeed+197) - 0.5) * 0.044;
          const bisector = Math.max(0, (d2 - d1) + bisWarp);
          sep = _smoothstep(0.055, 0.195, bisector);
          if(tcStrait) tcStrait[i] = 1 - _smoothstep(0.032, 0.115, bisector);
        }
        // Smooth C-shape or Ring carve (no hard step cuts)
        if(cfg.shape === 'cshape' && K === 1){
          const dx = (wu - c1.cx)*1.42, dy = (wv - c1.cy), dist = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx);
          const innerCut = 1 - _smoothstep(baseR*0.26, baseR*0.50, dist);
          const wedgeCut = (1 - _smoothstep(0.32, 0.78, Math.abs(ang))) * _smoothstep(-0.08, 0.14, dx);
          dome *= Math.max(0.08, 1 - Math.max(innerCut, wedgeCut) * 0.92);
        } else if(cfg.shape === 'ring' && K === 1){
          const dist = Math.hypot((wu - c1.cx)*1.42, (wv - c1.cy));
          const innerCut = 1 - _smoothstep(baseR*0.25, baseR*0.48, dist);
          dome *= Math.max(0.08, 1 - innerCut * 0.92);
        }
        // Ridged convergent mountain spine along continent's warped axis
        const sdx = (wu - c1.cx)*1.42, sdy = (wv - c1.cy);
        const sAlong = sdx*c1.spineCos + sdy*c1.spineSin;
        const sCross = -sdx*c1.spineSin + sdy*c1.spineCos - c1.spineOff - Math.sin(sAlong*7.5)*0.025*c1.spineBend;
        const alongMask = 1 - _smoothstep(c1.spineLen*0.35, c1.spineLen*1.12, Math.abs(sAlong));
        const crossMask = Math.exp(-(sCross*sCross)/(2*0.048*0.048));
        const ridge = ridgedFbm(wu*4.4+11+cIdx*7, wv*4.4+5+cIdx*13, 4, nSeed+181+cIdx*29);
        const coastDetail = fbmNorm(wu*5.6+2.3, wv*5.6+8.1, 5, nSeed+211);
        const micro = fbmNorm(wu*13.0+4.1, wv*13.0+1.7, 3, nSeed+233);
        const spineVal = alongMask * crossMask * (0.45 + 0.55*ridge) * (0.55 + 0.65*cfg.tect);
        const landMask = dome * sep;
        // Faint seafloor bathymetry noise outside continental shelves prevents seaLevel collapse
        const seaNoise = (fbmNorm(wu*4.2+19.1, wv*4.2+6.3, 4, nSeed+251) - 1.0) * 0.28;
        let h = landMask > 0.001
          ? seaNoise*(1-landMask) + landMask*(0.28 + 0.44*coastDetail + 0.14*micro + 0.46*spineVal + 0.14*ridge)
          : seaNoise;
        if(landMask > 0.08){
          if(cfg.reliefDir==='north') h += (1-v)*0.18*landMask;
          else if(cfg.reliefDir==='south') h += v*0.18*landMask;
          else if(cfg.reliefDir==='west') h += (1-u)*0.18*landMask;
          else if(cfg.reliefDir==='east') h += u*0.18*landMask;
          else if(cfg.reliefDir==='center') h += Math.max(0, 1-Math.hypot((u-0.5)*2,(v-0.5)*2))*0.18*landMask;
        }
        LW.stress[i] = Math.min(1, spineVal * 1.45 * _smoothstep(0.08, 0.35, landMask));
        LW.ridge[i] = Math.min(1, (ridge*0.42 + spineVal*0.88) * _smoothstep(0.05, 0.30, landMask));
        cRaw[i] = h;
        if(h<cMn) cMn=h; if(h>cMx) cMx=h;
      }
      const cSpan=(cMx-cMn)||1;
      for(let i=0;i<GN;i++) LW.height[i]=(cRaw[i]-cMn)/cSpan;
    } else if((cfg.shape&&cfg.shape!=='normal') || (cfg.reliefDir&&cfg.reliefDir!=='none')){
      for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){
        const i=lwIdx(x,y), u=x/(GW-1), v=y/(GH-1);
        const wu=warpU[i], wv=warpV[i];
        const dx=(wu-0.5)*2, dy=(wv-0.5)*2, dist=Math.hypot(dx,dy);
        let h=LW.height[i];
        if(cfg.shape==='ring'){
          const ring=Math.exp(-Math.pow((dist-0.56)/0.22,2));
          const innerCut=(1-_smoothstep(0.18,0.36,dist))*0.38;
          h = h*0.45 + ring*0.62 - innerCut;
        } else if(cfg.shape==='cshape'){
          const ring=Math.exp(-Math.pow((dist-0.54)/0.24,2));
          const ang=Math.atan2(dy,dx);
          const gap=(1-_smoothstep(0.36,0.82,Math.abs(ang)))*_smoothstep(-0.08,0.16,dx)*0.54;
          const innerCut=(1-_smoothstep(0.16,0.34,dist))*0.32;
          h = h*0.42 + ring*0.64 - gap - innerCut;
        } else if(cfg.shape==='twin'){
          const d1=Math.hypot((wu-0.28)*2.3,(wv-0.5)*1.7), d2=Math.hypot((wu-0.72)*2.3,(wv-0.5)*1.7);
          const domes=Math.max(Math.exp(-d1*d1*1.4), Math.exp(-d2*d2*1.4));
          const strait=Math.exp(-Math.pow((wu-0.5)/0.09,2))*0.45;
          h = h*0.45 + domes*0.58 - strait;
        } else if(cfg.shape==='continent'){
          const dome=1-_smoothstep(0.35,1.08,dist);
          h = h*0.55 + dome*0.48;
        } else if(cfg.shape==='archipelago'){
          const hi=fbmNorm(wu*8.2+19,wv*8.2+7,4,nSeed+263);
          const lo=fbmNorm(wu*3.4+5,wv*3.4+13,3,nSeed+277);
          h = h*0.36 + hi*0.52 + (lo-0.5)*0.24;
        }
        if(cfg.reliefDir==='north') h += (1-v)*0.16;
        else if(cfg.reliefDir==='south') h += v*0.16;
        else if(cfg.reliefDir==='west') h += (1-u)*0.16;
        else if(cfg.reliefDir==='east') h += u*0.16;
        else if(cfg.reliefDir==='center') h += Math.max(0,1-dist)*0.18;
        LW.height[i]=Math.max(0,Math.min(1,h));
      }
    }

    // Organic warped radial/elliptical ocean envelope + coastal bay carving + offshore islets
    // Replaces the axis-aligned rectangular Math.min(ex, ey) cliff & hard mS>=0.10 clamp.
    {
      const sc = (cfg.targetContinents > 0 && cfg.shape !== 'archipelago') ? 'world' : (cfg.scale || 'continent');
      // Stronger off-center shift, random orientation & aspect so seeds never overlap around one centered blob
      const cxOff = (sc === 'island' ? 0.06 : 0.14) * (r()*2 - 1);
      const cyOff = (sc === 'island' ? 0.05 : 0.10) * (r()*2 - 1);
      const envRot = r() * Math.PI * 2;
      const envCos = Math.cos(envRot), envSin = Math.sin(envRot);
      const envAspect = sc === 'island' ? (0.86 + r()*0.28) : (0.76 + r()*0.48);
      const lobeFreqA = 2 + Math.floor(r()*2);
      const lobePhA = r()*Math.PI*2, lobePhB = r()*Math.PI*2;
      const lobeAmpA = 0.12 + r()*0.10, lobeAmpB = 0.07 + r()*0.07;
      const rxEnv = sc === 'island' ? 0.36 : sc === 'regional' ? 0.52 : 0.49;
      const ryEnv = sc === 'island' ? 0.34 : sc === 'regional' ? 0.48 : 0.44;
      // Randomized open sea side for regional maps (not always u > 0.72)
      const regSide = ['east','west','north','south'][Math.floor(r()*4)];
      // 1-3 seeded coastal gulfs / inland seas (Aldara-style indentations)
      const nBays = sc === 'archipelago' ? 0 : (1 + Math.floor(r()*3));
      const bays = [];
      for(let b=0;b<nBays;b++){
        const ba = r()*Math.PI*2;
        const br = 0.20 + r()*0.24;
        bays.push({
          bx: 0.5 + Math.cos(ba)*br*1.08,
          by: 0.5 + Math.sin(ba)*br*0.92,
          rad: 0.11 + r()*0.11,
          depth: 0.30 + r()*0.26
        });
      }
      // Optional interior ocean channel splitting natural worlds into 2-3 offset masses
      const splitWorld = (sc !== 'island' && sc !== 'archipelago' && sc !== 'regional' && cfg.targetContinents === 0 && r() < 0.62);
      const splitAng = r() * Math.PI * 2;
      const splitCos = Math.cos(splitAng), splitSin = Math.sin(splitAng);
      const splitOff = (r() - 0.5) * 0.20;
      const splitW = 0.08 + r() * 0.06;
      const splitDepth = 0.28 + r() * 0.24;

      // Seeded island centers for real multi-island archipelagos (avoids single-blob collapse)
      const archIslands = [];
      if(sc === 'archipelago'){
        const nArch = 7 + Math.floor(r() * 4);
        for(let ai = 0; ai < nArch; ai++){
          let placed = false;
          for(let attempt = 0; attempt < 50; attempt++){
            const ix = 0.14 + r() * 0.72, iy = 0.16 + r() * 0.68;
            if(archIslands.every(o => Math.hypot((ix - o.x) * 1.32, iy - o.y) >= 0.22)){
              archIslands.push({ x: ix, y: iy, rad: 0.072 + r() * 0.042, str: 0.78 + r() * 0.34, ang: r() * Math.PI * 2, asp: 0.78 + r() * 0.44 });
              placed = true; break;
            }
          }
          if(!placed && ai < 6){
            const a = (ai / 6) * Math.PI * 2 + r() * 0.45;
            archIslands.push({
              x: 0.5 + Math.cos(a) * 0.27, y: 0.5 + Math.sin(a) * 0.24,
              rad: 0.076 + r() * 0.032, str: 0.80 + r() * 0.26, ang: r() * Math.PI * 2, asp: 0.85 + r() * 0.30
            });
          }
        }
      }
      const landMargin = Math.max(0, cfg.land - 0.32) * 0.068;
      for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){
        const i = lwIdx(x,y), u = x/(GW-1), v = y/(GH-1);
        const wu = warpU[i], wv = warpV[i];
        const ox = (wu - (0.5 + cxOff)) / rxEnv;
        const oy = (wv - (0.5 + cyOff)) / ryEnv;
        const dxE = (ox*envCos + oy*envSin) * envAspect;
        const dyE = (-ox*envSin + oy*envCos) / Math.max(0.72, Math.sqrt(envAspect));
        const angE = Math.atan2(dyE, dxE);
        const lobeMod = 1.0 + Math.sin(angE*lobeFreqA+lobePhA)*lobeAmpA + Math.cos(angE*5+lobePhB)*lobeAmpB;
        const rEll = Math.hypot(dxE, dyE) / Math.max(0.72, lobeMod);
        const falloff = _smoothstep(0.58, 1.16, rEll);
        // Smooth low-frequency warped safety rim (~8.2% + land scaling) so peninsulas curve organically instead of flattening vertically against the margin
        const dEdge = Math.min(u, 1-u, v, 1-v);
        const edgeWarp = (fbmNorm(u*3.2+3.1, v*3.2+7.7, 3, nSeed+421) - 0.5) * 0.088;
        const rimW = 0.084 + landMargin + edgeWarp;
        const rimEff = Math.max(0.044, rimW);
        const safety = dEdge < rimEff ? Math.pow((rimEff - dEdge)/rimEff, 1.45) * 1.18 : 0;
        // Organic coastal bay carving in warped space
        let bayCarve = 0;
        for(let b=0;b<bays.length;b++){
          const bay = bays[b];
          const bd = Math.hypot((wu-bay.bx)*1.18, wv-bay.by) / bay.rad;
          if(bd < 1.35) bayCarve += (1 - _smoothstep(0.15, 1.25, bd)) * bay.depth;
        }
        // Optional warped seaway carving through interior for natural multi-continent diversity
        let seaway = 0;
        if(splitWorld){
          const sd = (wu - 0.5)*splitCos + (wv - 0.5)*splitSin - splitOff;
          seaway = Math.exp(-(sd*sd)/(2*splitW*splitW)) * splitDepth;
        }
        // Subtle offshore islet/archipelago shelf near outer coast
        const isletZone = _smoothstep(0.62, 0.88, rEll) * (1 - _smoothstep(0.98, 1.22, rEll));
        const isletNoise = fbmNorm(wu*11.5+3.7, wv*11.5+9.2, 3, nSeed+293);
        const islets = isletZone * Math.max(0, isletNoise - 0.55) * 0.84 * (1 - safety*1.25);

        let h = LW.height[i];
        if(sc === 'island'){
          const d = Math.hypot(dxE, dyE) / Math.max(0.80, lobeMod);
          const islandDome = 1 - _smoothstep(0.15, 0.96, d);
          h = h*0.64 + islandDome*0.56 + islets*0.6 - falloff*0.76 - bayCarve*0.72 - safety;
        } else if(sc === 'archipelago'){
          // True multi-island archipelago via Voronoi-bisector strait carving between distinct island domes
          let d1 = 1e9, d2 = 1e9, bestDome = 0;
          for(let ai = 0; ai < archIslands.length; ai++){
            const isl = archIslands[ai];
            const dx0 = (wu - isl.x) * 1.28, dy0 = wv - isl.y;
            const ca = Math.cos(isl.ang), sa = Math.sin(isl.ang);
            const rx = (dx0 * ca + dy0 * sa) * isl.asp;
            const ry = (-dx0 * sa + dy0 * ca) / Math.sqrt(isl.asp);
            const dNorm = Math.hypot(rx, ry) / isl.rad;
            const dRaw = Math.hypot(dx0, dy0);
            if(dRaw < d1){
              d2 = d1; d1 = dRaw;
              bestDome = (1 - _smoothstep(0.18, 1.08, dNorm)) * isl.str;
            } else if(dRaw < d2){
              d2 = dRaw;
            }
          }
          // Guarantee an open sea channel along the warped Voronoi bisector between every island pair
          const bWarp = (fbmNorm(wu*4.8+7.1, wv*4.8+2.9, 3, nSeed+337) - 0.5) * 0.022;
          const straitGap = Math.max(0, (d2 - d1) + bWarp);
          const straitCut = (1 - _smoothstep(0.018, 0.068, straitGap)) * 0.78;
          const coastDetail = fbmNorm(wu*9.2+13, wv*9.2+7, 4, nSeed+311);
          h = h*0.14 + bestDome*0.92 + (coastDetail-0.5)*0.22 - straitCut - falloff*0.24 - safety;
        } else if(sc === 'regional'){
          const wAxis = regSide==='east' ? wu : regSide==='west' ? (1-wu) : regSide==='south' ? wv : (1-wv);
          const openCoast = _smoothstep(0.56, 0.94, wAxis);
          const coastDetail = (fbmNorm(wu*6.5+4.1, wv*6.5+8.9, 3, nSeed+349) - 0.5) * 0.16;
          h = h*0.78 + 0.22 - (openCoast + coastDetail*openCoast)*0.72 - bayCarve*0.55 - falloff*0.44 - safety*1.15;
        } else if(cfg.targetContinents > 0){
          const straitCut = (typeof tcStrait !== 'undefined' && tcStrait) ? tcStrait[i] * 0.58 : 0;
          h = h + islets*0.35*(1 - Math.min(1, straitCut*2.4)) - falloff*0.42 - bayCarve*0.38 - straitCut - safety;
        } else {
          h = h + islets - falloff*0.74 - bayCarve*0.80 - seaway - safety;
        }
        LW.height[i] = h;
      }
    }
    // Re-normalize LW.height into [0,1] so downstream hillshading/3D/climate always see clean heights
    let hMn=1e9, hMx=-1e9;
    for(let i=0;i<GN;i++){ const v=LW.height[i]; if(v<hMn)hMn=v; if(v>hMx)hMx=v; }
    const hSpan=(hMx-hMn)||1;
    for(let i=0;i<GN;i++) LW.height[i]=(LW.height[i]-hMn)/hSpan;
    const sorted=Float32Array.from(LW.height).sort();
    const safeLand = Number.isFinite(cfg.land) ? Math.max(0, Math.min(0.99, cfg.land)) : 0.32;
    const slIdx = Math.min(GN - 1, Math.max(0, Math.floor(GN * (1 - safeLand))));
    LW.seaLevel = safeLand <= 0 ? (sorted[GN - 1] + 0.001) : sorted[slIdx];
    }
  stepStage('height','done'); setProg(2); LW.view='height'; if(!isSilent){ lwBuildTabs(); lwRenderView(); } /* ---- Stage 3: Erosion ---- */
  stepStage('erosion','running'); status(t('lw.prog.erosion')); await tick(); if(!alive()){ stopDead(); return; }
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
    // hydraulic droplets spawned strictly on land cells (3x higher effective erosion)
    const landCells=[];
    for(let y=2;y<GH-2;y++) for(let x=2;x<GW-2;x++){
      const i=lwIdx(x,y);
      if(h[i]>LW.seaLevel) landCells.push(i);
    }
    const drops=Math.round(2500+cfg.ero*5500);
    if(landCells.length){
      for(let d=0;d<drops;d++){
        const startI=landCells[Math.floor(r()*landCells.length)];
        let x=startI%GW, y=(startI/GW)|0;
        let sediment=0;
        for(let s=0;s<26;s++){
          if(x<1||y<1||x>=GW-1||y>=GH-1) break;
          const i=lwIdx(x,y); if(h[i]<=LW.seaLevel) break;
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
    // Light coastal erosion / shoreline roughening: remove 1-cell speckles, carve weak bays, preserve headlands
    {
      const snap=Float32Array.from(h);
      const sl=LW.seaLevel;
      for(let y=1;y<GH-1;y++) for(let x=1;x<GW-1;x++){
        const i=lwIdx(x,y);
        const isLand=snap[i]>sl;
        const w4=(snap[i-1]<=sl?1:0)+(snap[i+1]<=sl?1:0)+(snap[i-GW]<=sl?1:0)+(snap[i+GW]<=sl?1:0);
        if(isLand){
          if(w4===4){
            // isolated 1-cell noise speckle in sea
            const dh=sl-0.008-h[i]; h[i]+=dh; LW.eroDelta[i]+=dh;
          } else if(w4>=3){
            const elev=snap[i]-sl;
            const wave=fbmNorm(x*0.09+5.3,y*0.09+2.1,2,nSeed+379);
            if(elev<0.042 && LW.ridge[i]<0.45 && wave<0.56){
              const cut=Math.min(elev+0.006, 0.018+0.018*cfg.ero);
              h[i]-=cut; LW.eroDelta[i]-=cut;
            }
          }
        } else {
          if(w4===0){
            // isolated 1-cell pinhole in land
            const dh=sl+0.008-h[i]; h[i]+=dh; LW.eroDelta[i]+=dh;
          } else if(w4<=1 && snap[i]>sl-0.016){
            // subtle rocky headland accentuation
            const wave=fbmNorm(x*0.08+11.7,y*0.08+7.4,2,nSeed+397);
            if(wave>0.62 && LW.ridge[i]>0.30){
              const lift=0.010+0.010*wave;
              h[i]+=lift; LW.eroDelta[i]+=lift;
            }
          }
        }
      }
    }
    // Re-sync seaLevel percentile only if land fraction drifted > 2% from target
    let landCnt=0;
    for(let i=0;i<GN;i++) if(h[i]>LW.seaLevel) landCnt++;
    if(Math.abs(landCnt/GN - cfg.land) > 0.02){
      const reSorted=Float32Array.from(h).sort();
      const safeLand2 = Number.isFinite(cfg.land) ? Math.max(0, Math.min(0.99, cfg.land)) : 0.32;
      const reIdx = Math.min(GN - 1, Math.max(0, Math.floor(GN * (1 - safeLand2))));
      LW.seaLevel = safeLand2 <= 0 ? (reSorted[GN - 1] + 0.001) : reSorted[reIdx];
    }
    // Guarantee outer 3-cell safety border remains water after erosion
    for(let y=0;y<GH;y++) for(let x=0;x<GW;x++){
      if(x<3||y<3||x>=GW-3||y>=GH-3){
        const i=lwIdx(x,y);
        if(h[i]>=LW.seaLevel) h[i]=LW.seaLevel-0.015;
      }
    }
  }
  stepStage('erosion','done'); setProg(3); LW.view='erosion'; if(!isSilent){ lwBuildTabs(); lwRenderView(); }

  /* ---- Stage 4: Climate ---- */
  stepStage('climate','running'); status(t('lw.prog.climate')); await tick(); if(!alive()){ stopDead(); return; }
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
      const zonal=1700*Math.exp(-Math.pow(Math.abs(lat)-0.08,2)/0.07)+650*Math.exp(-Math.pow(Math.abs(lat)-0.55,2)/0.05)+240;
      // Windward-to-leeward 1D moisture sweep along latitude row for real orographic rain shadows
      const windX=Math.abs(lat)<0.3?-1:(Math.abs(lat)<0.65?1:-1);
      const xStart=windX>0?0:GW-1;
      const xEnd=windX>0?GW:-1;
      const xStep=windX;
      let moisture=1.15;
      let prevH=LW.height[lwIdx(xStart,y)];
      for(let x=xStart; x!==xEnd; x+=xStep){
        const i=lwIdx(x,y);
        const h=LW.height[i];
        const isWater=(h<=LW.seaLevel) || (LW.lake && LW.lake[i]);
        const hNorm=Math.max(0,(h-LW.seaLevel)/(1-LW.seaLevel||1));
        LW.temp[i]=29-36*Math.abs(lat)-hNorm*13+climOff;
        let rainFactor=1.0;
        if(isWater){
          // Recharge air mass over open sea / inland lakes
          moisture=Math.min(1.38, moisture + 0.085);
          prevH=LW.seaLevel;
          rainFactor=0.95;
        } else {
          const dh=h - prevH;
          if(dh > 0.008){
            // Upslope condensation: heavy orographic rainfall on windward flanks
            const lift=Math.min(0.65, dh * 9.5);
            const cond=moisture * lift;
            moisture=Math.max(0.14, moisture - cond * 0.92);
            rainFactor=0.92 + cond * 2.15;
          } else if(dh < -0.008){
            // Leeward descent: adiabatic drying & real rain shadow
            moisture=Math.max(0.12, moisture * 0.88);
            rainFactor=0.38 + moisture * 0.42;
          } else {
            // Flat interior: gradual moisture depletion with distance from coast
            const coastDecay=0.978;
            rainFactor=0.45 + moisture * 0.68;
            moisture=Math.max(0.14, moisture * coastDecay - 0.004);
          }
          // High ridges themselves intercept moisture sharply
          if(hNorm > 0.55) moisture=Math.max(0.12, moisture - 0.045);
          prevH=h;
        }
        let p=zonal * rainFactor * (0.72 + 0.28 * Math.exp(-LW.coastDist[i]/70));
        if(cfg.climDir==='north_cold') LW.temp[i] -= (1 - y/GH)*10;
        else if(cfg.climDir==='south_cold') LW.temp[i] -= (y/GH)*10;
        else if(cfg.climDir==='north_dry'){ p *= (0.35 + 0.85*(y/GH)); LW.temp[i] += (1-y/GH)*5; }
        else if(cfg.climDir==='south_dry'){ p *= (0.35 + 0.85*(1-y/GH)); LW.temp[i] += (y/GH)*5; }
        else if(cfg.climDir==='arid'){ p *= 0.35; LW.temp[i] += 5; }
        else if(cfg.climDir==='lush'){ p *= 1.55; }
        LW.precip[i]=Math.max(0,p*(0.88+r()*0.24));
      }
    }
  }
  stepStage('climate','done'); setProg(4); LW.view='climate'; if(!isSilent){ lwBuildTabs(); lwRenderView(); }

  /* ---- Stage 5: Hydrology ---- */
  stepStage('rivers','running'); status(t('lw.prog.rivers')); await tick(); if(!alive()){ stopDead(); return; }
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
  stepStage('rivers','done'); setProg(5); LW.view='rivers'; if(!isSilent){ lwBuildTabs(); lwRenderView(); }

  /* ---- Stage 6: Biomes ---- */
  stepStage('biomes','running'); status(t('lw.prog.biomes')); await tick(); if(!alive()){ stopDead(); return; }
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
  stepStage('biomes','done'); setProg(6); LW.view='biomes'; if(!isSilent){ lwBuildTabs(); lwRenderView(); }

  /* ---- Stage 7: Peoples & Settlements ---- */
  stepStage('peoples','running'); status(t('lw.prog.peoples')); await tick(); if(!alive()){ stopDead(); return; }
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
  stepStage('peoples','done'); setProg(7); LW.view='peoples'; if(!isSilent){ lwBuildTabs(); lwRenderView(); }

  /* ---- Stage 8: Realms ---- */
  stepStage('realms','running'); status(t('lw.prog.realms')); await tick(); if(!alive()){ stopDead(); return; }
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
    const hr = mulberry32(((cfg.seed | 0) || 1) ^ 0x5f3a);
    LW.realms.forEach(rm => { rm.heraldry = lwHeraldryFor(rm, hr); });
  }
  stepStage('realms','done'); setProg(8); LW.view='realms'; if(!isSilent){ lwBuildTabs(); lwRenderView(); }

  /* ---- Stage 8.5: Roads & trade routes ---- */
  // Roads follow a least-cost path across the terrain, the same principle the
  // rivers use for downhill. Before this the generator produced settlements and
  // no roads at all: the simulation tracked trade as a temperament statistic and
  // the editor map showed nothing, so a world with eighteen towns looked like a
  // world where nobody travelled.
  stepStage('roads','running'); status(t('lw.prog.roads')); await tick(); if(!alive()){ stopDead(); return; }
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

  stepStage('roads','done'); setProg(8.5); LW.view='roads'; if(!isSilent){ lwBuildTabs(); lwRenderView(); }

  /* ---- Stage 9: History ---- */
  stepStage('history','running'); status(t('lw.prog.history')); await tick(); if(!alive()){ stopDead(); return; }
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
  stepStage('history','done'); stepStage('final','done'); setProg(10); LW.view='final'; if(!isSilent){ lwBuildTabs(); lwRenderView(); }
  if(!isSilent){ lwUpdateSummary(cfg); lwUpdateEvents(); }
  status(t('lw.status.done', {name:cfg.name}));
  LW.complete=true;
  LW._lastSeed=cfg.seed;
  LW._lastCfg=Object.assign({}, cfg);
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
  } else { // final antique (or active Atlas preset)
    const presetKey = document.getElementById('lwAtlasPreset')?.value || '';
    const hasAtlas = !!(presetKey && typeof ATLAS_PRESETS !== 'undefined' && ATLAS_PRESETS[presetKey] && typeof synthesizeAtlasTerrain === 'function');
    if(hasAtlas){
      const cv = document.getElementById('lwCanvas');
      const gg = cv.getContext('2d');
      const preset = ATLAS_PRESETS[presetKey];
      // Paint water base in preview
      const wGrad = gg.createLinearGradient(0, 0, cv.width, cv.height);
      wGrad.addColorStop(0, preset.waterTop);
      wGrad.addColorStop(0.55, preset.waterBot);
      wGrad.addColorStop(1, preset.waterDeep);
      gg.fillStyle = wGrad;
      gg.fillRect(0, 0, cv.width, cv.height);
      // Synthesize crisp continuous terrain into offscreen buffer masked by land
      const landC = makeCanvas(cv.width, cv.height), lc = landC.getContext('2d');
      const maskS = makeCanvas(GW, GH), ms = maskS.getContext('2d');
      const mImg = ms.createImageData(GW, GH);
      for(let i=0;i<GN;i++){
        const on = LW.height[i]>LW.seaLevel && !(LW.lake && LW.lake[i]);
        mImg.data[i*4]=mImg.data[i*4+1]=mImg.data[i*4+2]=255; mImg.data[i*4+3]=on?255:0;
      }
      ms.putImageData(mImg, 0, 0);
      synthesizeAtlasTerrain(lc, presetKey, {
        height: LW.height, heightW: GW, heightH: GH, seaLevel: LW.seaLevel,
        temp: LW.temp, precip: LW.precip, coastDist: LW.coastDist, flow: LW.flow,
        lake: LW.lake, biome: LW.biome, realm: LW.realm
      }, cv.width, cv.height);
      lc.globalCompositeOperation = 'destination-in';
      lc.drawImage(maskS, 0, 0, cv.width, cv.height);
      lc.globalCompositeOperation = 'source-over';
      gg.drawImage(landC, 0, 0);
      // Skip the flat lwBlit since we painted directly at preview resolution
      lwLegend([['Ocean', preset.waterBot], ['Shelf', preset.shelfInner], ['River', preset.riverColor]]);
      // Draw rivers & overlays below (fall through to river stroke + settlements)
      if(LW.rivers.length){
        const rx = cv.width/GW, ry = cv.height/GH;
        gg.save(); gg.lineCap='round'; gg.lineJoin='round';
        LW.rivers.forEach(path=>{
          if(path.length<2) return;
          const rev = path.slice().reverse();
          for(let i=0;i<rev.length-1;i++){
            const frac = i / Math.max(1, rev.length-1);
            gg.strokeStyle = preset.riverColor;
            gg.lineWidth = Math.max(0.8, (0.4 + frac*1.4)*Math.max(1, rx*0.55));
            gg.beginPath();
            gg.moveTo(rev[i][0]*rx+rx/2, rev[i][1]*ry+ry/2);
            gg.lineTo(rev[i+1][0]*rx+rx/2, rev[i+1][1]*ry+ry/2);
            gg.stroke();
          }
        });
        gg.restore();
      }
      if(typeof lwRenderHeraldryRow==='function') lwRenderHeraldryRow();
      return;
    }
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
    const apEl=document.getElementById('lwAtlasPreset');
    if(apEl && typeof cfg.atlasPreset === 'string') apEl.value=cfg.atlasPreset;
    const bdEl=document.getElementById('lwShowBorders');
    if(bdEl && typeof cfg.showBorders === 'boolean') bdEl.checked=cfg.showBorders;
    const lgEl=document.getElementById('lwShowLegend');
    if(lgEl && typeof cfg.showLegend === 'boolean') lgEl.checked=cfg.showLegend;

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

  // Upscale smoothly into 1600x1000 canvas (or synthesize continuous Atlas terrain!)
  const exportAtlasKey = document.getElementById('lwAtlasPreset')?.value || '';
  const exportAtlas = (view === 'final' && exportAtlasKey && typeof ATLAS_PRESETS !== 'undefined' && ATLAS_PRESETS[exportAtlasKey]) ? ATLAS_PRESETS[exportAtlasKey] : null;
  if(exportAtlas && typeof synthesizeAtlasTerrain === 'function'){
    const wGrad = g.createLinearGradient(0, 0, EW, EH);
    wGrad.addColorStop(0, exportAtlas.waterTop);
    wGrad.addColorStop(0.55, exportAtlas.waterBot);
    wGrad.addColorStop(1, exportAtlas.waterDeep);
    g.fillStyle = wGrad;
    g.fillRect(0, 0, EW, EH);
    const landC = makeCanvas(EW, EH), lc = landC.getContext('2d');
    const maskS = makeCanvas(GW, GH), ms = maskS.getContext('2d');
    const mImg = ms.createImageData(GW, GH);
    for(let i=0;i<GN;i++){
      const on = LW.height[i]>LW.seaLevel && !(LW.lake && LW.lake[i]);
      mImg.data[i*4]=mImg.data[i*4+1]=mImg.data[i*4+2]=255; mImg.data[i*4+3]=on?255:0;
    }
    ms.putImageData(mImg, 0, 0);
    synthesizeAtlasTerrain(lc, exportAtlasKey, {
      height: LW.height, heightW: GW, heightH: GH, seaLevel: LW.seaLevel,
      temp: LW.temp, precip: LW.precip, coastDist: LW.coastDist, flow: LW.flow,
      lake: LW.lake, biome: LW.biome, realm: LW.realm
    }, EW, EH);
    lc.globalCompositeOperation = 'destination-in';
    lc.drawImage(maskS, 0, 0, EW, EH);
    lc.globalCompositeOperation = 'source-over';
    g.drawImage(landC, 0, 0);
  } else {
    g.imageSmoothingEnabled = true;
    g.drawImage(small, 0, 0, EW, EH);
  }

  const sx = EW / GW, sy = EH / GH;
  // 2. Smooth tapered rivers (reversed from upstream LW.rivers)
  if(LW.rivers.length){
    g.save();
    g.lineCap='round'; g.lineJoin='round';
    const rCol = (exportAtlas && exportAtlas.riverColor) || 'rgba(44,96,142,0.85)';
    const bCol = (exportAtlas && exportAtlas.riverBankColor) || null;
    LW.rivers.forEach(path=>{
      if(path.length<2) return;
      const rev = path.slice().reverse().map(([px,py]) => [px*sx+sx/2, py*sy+sy/2]);
      const pts = (typeof _subdivideSmooth === 'function') ? _subdivideSmooth(rev, 1) : rev;
      if(bCol){
        g.strokeStyle = bCol;
        for(let i=0;i<pts.length-1;i++){
          const f = i / Math.max(1, pts.length-1);
          g.lineWidth = Math.max(1.8, (1.4 + f*3.2) + 1.8);
          g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[i+1][0], pts[i+1][1]); g.stroke();
        }
      }
      g.strokeStyle = rCol;
      for(let i=0;i<pts.length-1;i++){
        const f = i / Math.max(1, pts.length-1);
        g.lineWidth = Math.max(1.1, 1.3 + f*3.0);
        g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[i+1][0], pts[i+1][1]); g.stroke();
      }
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
/* ---------- Atlas Cartography Engine (M4) ---------- */
function _atlasHash2(x, y){
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function _atlasNoise(x, y){
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = _atlasHash2(xi, yi), b = _atlasHash2(xi + 1, yi);
  const c = _atlasHash2(xi, yi + 1), d = _atlasHash2(xi + 1, yi + 1);
  return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
}
function _atlasFbm(x, y, oct){
  let s = 0, a = 0.5, f = 1, norm = 0;
  for(let i = 0; i < oct; i++){
    s += _atlasNoise(x * f, y * f) * a;
    norm += a; a *= 0.5; f *= 2.03;
  }
  return s / norm;
}
function _sampleBilinear(arr, sw, sh, fx, fy){
  if(!arr || !sw || !sh) return 0;
  const cx = Math.max(0, Math.min(sw - 1.001, fx));
  const cy = Math.max(0, Math.min(sh - 1.001, fy));
  const x0 = cx | 0, y0 = cy | 0;
  const tx = cx - x0, ty = cy - y0;
  const x1 = x0 + 1 < sw ? x0 + 1 : x0;
  const y1 = y0 + 1 < sh ? y0 + 1 : y0;
  const i00 = y0 * sw + x0, i10 = y0 * sw + x1;
  const i01 = y1 * sw + x0, i11 = y1 * sw + x1;
  const top = arr[i00] + (arr[i10] - arr[i00]) * tx;
  const bot = arr[i01] + (arr[i11] - arr[i01]) * tx;
  return top + (bot - top) * ty;
}
function _mix3(a, b, t){
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
function _smoothstep(e0, e1, x){
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0 || 1e-6)));
  return t * t * (3 - 2 * t);
}

/* Continuous high-resolution terrain synthesizer replacing flat GWxGH biome fills.
   Combines bilinear height, slope/rock outcrops, latitude, temperature, precipitation
   (real rain shadow), river floodplain proximity, coastal distance, and multi-octave fBm. */
function synthesizeAtlasTerrain(targetCtx, presetKey, src, outW, outH){
  const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  const preset = (typeof ATLAS_PRESETS !== 'undefined' && ATLAS_PRESETS[presetKey]) ? ATLAS_PRESETS[presetKey] : null;
  if(!preset || !src || !src.height || !src.heightW) return 0;
  const tw = outW || W, th = outH || H;
  // Synthesize at crisp 640x400 field then upscale smoothly + add fine WxH grain
  const rw = Math.min(tw, 640);
  const rh = Math.max(1, Math.round(rw * th / tw));
  const sw = src.heightW, sh = src.heightH;
  const Hfield = src.height, sea = src.seaLevel || 0;
  const hSpan = Math.max(0.08, 1 - sea);
  const Tfield = src.temp || null;
  const Pfield = src.precip || null;
  const Cfield = src.coastDist || null;
  const Ffield = src.flow || null;
  const Rfield = src.realm || null;
  const realmTintAlpha = preset.realmTintAlpha || 0;
  const realmColors = (typeof LW !== 'undefined' && Array.isArray(LW.realms))
    ? LW.realms.map(rm => {
        const n = parseInt(String(rm.color || '#8c6d46').replace('#',''), 16) || 0;
        return [(n>>16)&255, (n>>8)&255, n&255];
      }) : [];

  const buf = makeCanvas(rw, rh), bg = buf.getContext('2d');
  const img = bg.createImageData(rw, rh), d = img.data;
  const invSpan = 1 / hSpan;
  const id = preset.id;

  // Color anchors per Atlas preset
  const P = id === 'engraved' ? {
    beach: [216,192,148], low: [204,174,124], mid: [176,144,96],
    forest: [132,104,64], dry: [198,166,112], slope: [122,94,58],
    peak: [228,208,168], snow: [232,216,182], valley: [188,160,110]
  } : id === 'atlas_biomes' ? {
    ice: [224,230,228], tundra: [198,208,204], taiga: [60,86,62],
    temperate: [96,124,66], meadow: [132,150,76], steppe: [182,168,112],
    desert: [214,184,124], badlands: [176,120,76], savanna: [152,146,84],
    jungle: [54,94,48], swamp: [78,104,76], beach: [202,188,142],
    rock: [138,130,116], snow: [234,238,236]
  } : id === 'illustrated' ? {
    ice: [222,226,216], tundra: [174,178,136], taiga: [64,82,36],
    temperate: [126,136,52], meadow: [160,158,72], steppe: [176,154,84],
    desert: [206,174,104], badlands: [154,114,68], savanna: [166,148,68],
    jungle: [56,82,28], swamp: [88,100,52], beach: [204,184,122],
    rock: [148,124,78], snow: [230,222,198]
  } : { // continental macro realism
    ice: [234,234,220], tundra: [182,186,162], taiga: [52,64,32],
    temperate: [108,132,46], meadow: [140,154,60], steppe: [190,164,86],
    desert: [204,172,96], autumn: [158,78,38], volcanic: [78,74,66],
    jungle: [48,80,32], swamp: [82,98,52], beach: [200,174,106],
    rock: [128,118,98], snow: [238,238,228]
  };

  for(let py = 0; py < rh; py++){
    const v = py / rh;
    const fy = v * (sh - 1);
    const lat = Math.abs(v - 0.5) * 2; // 0 equator -> 1 poles
    for(let px = 0; px < rw; px++){
      const u = px / rw;
      const fx = u * (sw - 1);
      const h = _sampleBilinear(Hfield, sw, sh, fx, fy);
      const hN = Math.max(0, (h - sea) * invSpan);
      // Gradient slope for rock outcrops & ridge texture
      const hx = _sampleBilinear(Hfield, sw, sh, fx + 1.0, fy) - _sampleBilinear(Hfield, sw, sh, fx - 1.0, fy);
      const hy = _sampleBilinear(Hfield, sw, sh, fx, fy + 1.0) - _sampleBilinear(Hfield, sw, sh, fx, fy - 1.0);
      const slope = Math.hypot(hx, hy) * 14;
      const lit = Math.max(-1, Math.min(1, (-hx - hy) * 12));

      // Multi-octave fBm for natural organic transitions & micro-detail
      const nMacro = _atlasFbm(u * 6.5 + 3.1, v * 4.2 + 1.7, 3);
      const nMed   = _atlasFbm(u * 20.0 + 11.4, v * 13.0 + 5.9, 3);
      const nFine  = _atlasNoise(u * 68.0 + 27.3, v * 42.0 + 9.2);

      // Climate signals (with graceful fallback when LW_WORLD comes from classic generator)
      const temp = Tfield
        ? _sampleBilinear(Tfield, sw, sh, fx, fy) + (nMacro - 0.5) * 4.0
        : (28 - 36 * Math.pow(lat, 0.95) - hN * 14 + (nMacro - 0.5) * 7.5);
      const precip = Pfield
        ? _sampleBilinear(Pfield, sw, sh, fx, fy) + (nMacro - 0.5) * 180
        : (620 + (1 - Math.abs(lat - 0.25)) * 450 + (nMed - 0.5) * 520);
      const coast = Cfield ? _sampleBilinear(Cfield, sw, sh, fx, fy) : (hN * 18);
      const flow  = Ffield ? _sampleBilinear(Ffield, sw, sh, fx, fy) : 0;
      const riverBoost = _smoothstep(6, 48, flow);

      let col;
      if(id === 'engraved'){
        // Warm aged sepia parchment engraving: tonal modeling via elevation, slope & stipple
        col = _mix3(P.low, P.mid, _smoothstep(0.08, 0.55, hN + (nMacro - 0.5) * 0.22));
        // Subtle darker woodland wash on moist lowlands
        const woodMask = _smoothstep(480, 920, precip) * (1 - _smoothstep(0.45, 0.72, hN));
        col = _mix3(col, P.forest, woodMask * 0.32 * (0.6 + 0.4 * nMed));
        // Slight dry parchment warmth
        const dryMask = 1 - _smoothstep(220, 520, precip);
        col = _mix3(col, P.dry, dryMask * 0.28);
        // Steep slopes carved darker with cross-hatch feel
        const rockMask = _smoothstep(0.24, 0.72, slope + (nMed - 0.5) * 0.16);
        col = _mix3(col, P.slope, rockMask * 0.52);
        // High peaks keep bright antique parchment highlights
        const peakMask = _smoothstep(0.62, 0.88, hN + (nMed - 0.5) * 0.12);
        col = _mix3(col, P.peak, peakMask * 0.65);
        // Bright coastal rim highlight
        const beachMask = (1 - _smoothstep(0.4, 2.8, coast)) * 0.48;
        col = _mix3(col, P.beach, beachMask);
        // Directional etching shading & paper grain
        const hatch = (Math.sin((px * 0.75 + py * 0.45) * 1.4) * 0.5 + 0.5) * rockMask * 0.14;
        const shade = 0.90 + lit * 0.22 + (nFine - 0.5) * 0.16 + (nMed - 0.5) * 0.12 - hatch;
        col = [col[0] * shade, col[1] * shade, col[2] * shade];
      } else if(id === 'atlas_biomes'){
        // Aldara: crisp desaturated natural biomes with unmistakable rain-shadow contrast
        col = P.meadow;
        const arid = 1 - _smoothstep(180, 520, precip);
        const lush = _smoothstep(520, 1080, precip);
        const warm = _smoothstep(10, 22, temp);
        const cold = 1 - _smoothstep(-4, 9, temp);
        const arctic = 1 - _smoothstep(-11, -2, temp);
        // Lush temperate -> taiga/jungle
        col = _mix3(col, P.temperate, lush * 0.72);
        col = _mix3(col, P.jungle, lush * _smoothstep(19, 26, temp) * 0.55);
        col = _mix3(col, P.taiga, cold * (0.45 + 0.4 * lush));
        // Dry rain shadow: steppe -> sand desert -> terracotta badlands
        col = _mix3(col, P.steppe, arid * 0.85);
        col = _mix3(col, P.desert, _smoothstep(0.45, 0.88, arid + (nMacro - 0.5) * 0.25) * warm * 0.82);
        const badMask = _smoothstep(0.32, 0.72, slope) * arid * 0.75 + (nMacro > 0.62 && arid > 0.35 ? 0.38 : 0);
        col = _mix3(col, P.badlands, Math.min(0.85, badMask));
        // Savanna transition in warm moderate rainfall
        col = _mix3(col, P.savanna, warm * (1 - Math.abs(lush - 0.35) * 2.2) * 0.35);
        // River floodplains greener even across semi-arid plains
        col = _mix3(col, P.temperate, riverBoost * 0.48);
        // Coastal sand edge
        col = _mix3(col, P.beach, (1 - _smoothstep(0.4, 2.3, coast)) * 0.68);
        // Tundra & polar ice
        col = _mix3(col, P.tundra, _smoothstep(0.35, 0.85, cold + (nMed - 0.5) * 0.2) * 0.78);
        col = _mix3(col, P.ice, arctic * 0.90);
        // Steep rock outcrops & alpine snow peaks
        const rockMask = _smoothstep(0.28, 0.75, slope + (nMed - 0.5) * 0.14);
        col = _mix3(col, P.rock, rockMask * 0.68);
        const snowLine = _smoothstep(0.60, 0.84, hN + (nMed - 0.5) * 0.16);
        col = _mix3(col, P.snow, snowLine * 0.92);
        // Directional relief shading & subtle texture
        const shade = 0.92 + lit * 0.20 + (nMed - 0.5) * 0.13 + (nFine - 0.5) * 0.09;
        col = [col[0] * shade, col[1] * shade, col[2] * shade];
      } else if(id === 'illustrated'){
        // Eldoria: lush warm olive-gold fantasy with rich ochre rocky highlands
        const lush = _smoothstep(340, 920, precip);
        const arid = 1 - _smoothstep(180, 480, precip);
        const cold = 1 - _smoothstep(-3, 7, temp);
        col = _mix3(P.meadow, P.temperate, lush * 0.68);
        col = _mix3(col, P.taiga, lush * (0.28 + 0.35 * (nMed > 0.48 ? 1 : 0)) + cold * 0.32);
        col = _mix3(col, P.steppe, arid * 0.65);
        col = _mix3(col, P.desert, _smoothstep(0.55, 0.95, arid) * 0.55);
        col = _mix3(col, P.temperate, riverBoost * 0.52);
        // Subtle coastal golden sand beach
        col = _mix3(col, P.beach, (1 - _smoothstep(0.4, 2.4, coast)) * 0.72);
        // Warm ochre rock outcrops on highlands & steep slopes
        const rockMask = Math.max(
          _smoothstep(0.24, 0.72, slope + (nMed - 0.5) * 0.16),
          _smoothstep(0.44, 0.76, hN + (nMacro - 0.5) * 0.14) * 0.65
        );
        col = _mix3(col, P.rock, rockMask * 0.80);
        // Soft sunlit snow dusting on highest peaks
        const snowLine = _smoothstep(0.74, 0.94, hN + (nMed - 0.5) * 0.12);
        col = _mix3(col, P.snow, snowLine * 0.82);
        const shade = 0.90 + lit * 0.25 + (nMed - 0.5) * 0.15 + (nFine - 0.5) * 0.10;
        col = [col[0] * shade, col[1] * shade, col[2] * shade];
      } else {
        // Macro Continental: polar fjords/ice -> dark taiga -> fertile river plains -> steppe -> autumn/volcanic
        const lush = _smoothstep(380, 980, precip);
        const arid = 1 - _smoothstep(180, 520, precip);
        const cold = 1 - _smoothstep(-2, 10, temp);
        const polar = 1 - _smoothstep(-9, 1, temp + (1 - v) * 2.5);
        // Polar ice cap strongly favors northern latitudes + jagged meltline noise
        const polarCap = _smoothstep(0.76, 0.93, (1 - v) + (nMacro - 0.5) * 0.22 + (nMed - 0.5) * 0.10);
        col = _mix3(P.meadow, P.temperate, lush * 0.78);
        col = _mix3(col, P.taiga, Math.min(0.95, cold * 0.72 + (1 - v) * 0.25 * lush));
        col = _mix3(col, P.steppe, arid * 0.80);
        col = _mix3(col, P.desert, _smoothstep(0.55, 0.92, arid) * 0.52);
        // Fertile green river basins cutting through plains
        col = _mix3(col, P.temperate, riverBoost * 0.56);
        // Autumn/rust & volcanic basalt peninsulas in warm southern zones or high-noise pockets
        const southBias = _smoothstep(0.62, 0.88, v + (nMacro - 0.5) * 0.20);
        const autumnMask = southBias * _smoothstep(0.45, 0.72, nMed) * 0.72;
        col = _mix3(col, P.autumn, autumnMask);
        const volcMask = southBias * _smoothstep(0.70, 0.88, nMacro + slope * 0.25) * 0.82;
        col = _mix3(col, P.volcanic, volcMask);
        // Sandy beaches & shoal rims
        col = _mix3(col, P.beach, (1 - _smoothstep(0.4, 2.5, coast)) * 0.64);
        // Tundra belt & polar snowfields
        col = _mix3(col, P.tundra, Math.max(cold * 0.55, polar * 0.75));
        const snowMask = Math.max(polarCap * 0.96, _smoothstep(0.64, 0.88, hN + (nMed - 0.5) * 0.16) * 0.92);
        // Steep rock outcrops peeking through snow & hills
        const rockMask = _smoothstep(0.26, 0.72, slope + (nMed - 0.5) * 0.15);
        col = _mix3(col, P.rock, rockMask * 0.74);
        col = _mix3(col, P.snow, snowMask * (1 - rockMask * 0.35));
        const shade = 0.91 + lit * 0.24 + (nMed - 0.5) * 0.14 + (nFine - 0.5) * 0.11;
        col = [col[0] * shade, col[1] * shade, col[2] * shade];
      }

      // Optional subtle realm tint (0 by default for engraved/illustrated/continental/atlas_biomes)
      if(realmTintAlpha > 0 && Rfield && realmColors.length){
        const rIdx = Rfield[(Math.round(fy) * sw) + Math.round(fx)];
        if(rIdx !== 255 && realmColors[rIdx]){
          col = _mix3(col, realmColors[rIdx], realmTintAlpha);
        }
      }

      const o = (py * rw + px) * 4;
      d[o]   = Math.max(0, Math.min(255, col[0] | 0));
      d[o+1] = Math.max(0, Math.min(255, col[1] | 0));
      d[o+2] = Math.max(0, Math.min(255, col[2] | 0));
      d[o+3] = 255;
    }
  }
  bg.putImageData(img, 0, 0);

  targetCtx.save();
  targetCtx.clearRect(0, 0, tw, th);
  targetCtx.imageSmoothingEnabled = true;
  if('imageSmoothingQuality' in targetCtx) targetCtx.imageSmoothingQuality = 'high';
  targetCtx.drawImage(buf, 0, 0, tw, th);

  // Subtle crisp micro-grain pass at full output resolution so terrain never looks blurred
  if(tw >= 1000 && typeof waterGrainTexture === 'function'){
    targetCtx.globalCompositeOperation = 'soft-light';
    targetCtx.globalAlpha = id === 'engraved' ? 0.38 : 0.22;
    const pat = targetCtx.createPattern(waterGrainTexture(), 'repeat');
    if(pat){ targetCtx.fillStyle = pat; targetCtx.fillRect(0, 0, tw, th); }
  }
  targetCtx.restore();
  const t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  return Math.round((t1 - t0) * 10) / 10;
}

/* Extract dashed colored boundary polylines between realms or biomes (Aldara style). */
function extractRegionBorders(grid, height, seaLevel, gw, gh, mode){
  if(!grid || !height || !gw || !gh) return [];
  const pal = ['#f2eedc','#9ad96e','#5cc9c4','#f2c85b','#e68f4a','#d96b5a','#b49ee6','#8ac97e'];
  const edgeMap = new Map();
  const addEdge = (idA, idB, x0, y0, x1, y1) => {
    const key = idA < idB ? (idA + ':' + idB) : (idB + ':' + idA);
    if(!edgeMap.has(key)) edgeMap.set(key, { id: Math.max(idA, idB), segs: [] });
    edgeMap.get(key).segs.push([x0, y0, x1, y1]);
  };
  for(let y = 1; y < gh - 1; y++){
    for(let x = 1; x < gw - 1; x++){
      const i = y * gw + x;
      if(height[i] <= seaLevel) continue;
      const a = grid[i];
      if(a === 255 || (mode === 'biome' && a === 0)) continue;
      const rI = i + 1, dI = i + gw;
      if(height[rI] > seaLevel){
        const b = grid[rI];
        if(b !== a && b !== 255 && !(mode === 'biome' && b === 0)) addEdge(a, b, x + 1, y, x + 1, y + 1);
      }
      if(height[dI] > seaLevel){
        const b = grid[dI];
        if(b !== a && b !== 255 && !(mode === 'biome' && b === 0)) addEdge(a, b, x, y + 1, x + 1, y + 1);
      }
    }
  }
  const sx = W / gw, sy = H / gh;
  const out = [];
  let cIdx = 0;
  edgeMap.forEach(entry => {
    const segs = entry.segs;
    if(segs.length < 4) return;
    // Stitch unit segments into continuous polylines
    const adj = new Map();
    const pKey = (x, y) => x + ',' + y;
    for(let k = 0; k < segs.length; k++){
      const s = segs[k];
      const k0 = pKey(s[0], s[1]), k1 = pKey(s[2], s[3]);
      if(!adj.has(k0)) adj.set(k0, []);
      if(!adj.has(k1)) adj.set(k1, []);
      adj.get(k0).push(k);
      adj.get(k1).push(k);
    }
    const used = new Uint8Array(segs.length);
    const col = pal[(entry.id + cIdx++) % pal.length];
    for(let k = 0; k < segs.length; k++){
      if(used[k]) continue;
      used[k] = 1;
      const s0 = segs[k];
      const chain = [[s0[0], s0[1]], [s0[2], s0[3]]];
      const extend = (front) => {
        let guard = 0;
        while(guard++ < 400){
          const pt = front ? chain[0] : chain[chain.length - 1];
          const list = adj.get(pKey(pt[0], pt[1])) || [];
          let nextIdx = -1;
          for(let j = 0; j < list.length; j++){ if(!used[list[j]]){ nextIdx = list[j]; break; } }
          if(nextIdx < 0) break;
          used[nextIdx] = 1;
          const ns = segs[nextIdx];
          const np = (ns[0] === pt[0] && ns[1] === pt[1]) ? [ns[2], ns[3]] : [ns[0], ns[1]];
          if(front) chain.unshift(np); else chain.push(np);
        }
      };
      extend(false); extend(true);
      if(chain.length >= 16){
        // Subsample & gently smooth for sleek Aldara-style dashed borders
        const raw = [];
        for(let i = 0; i < chain.length; i++){
          if(i === 0 || i === chain.length - 1 || i % 3 === 0){
            raw.push([chain[i][0] * sx, chain[i][1] * sy]);
          }
        }
        const pts = (typeof _subdivideSmooth === 'function' && raw.length >= 3) ? _subdivideSmooth(raw, 1) : raw;
        out.push({ points: pts, color: col, width: 3.4, alpha: 0.90 });
      }
    }
  });
  return out;
}

/* Route water-only ocean sea lanes between ports (or coastal anchors) via binary min-heap A* over the main ocean. */
function generateSeaLanes(ports, seaDist, height, seaLevel, gw, gh){
  if(!ports || ports.length < 2 || !height || !seaDist) return [];
  const N = gw * gh;
  // Identify largest connected ocean component so coastal anchors never snap into inland lakes/ponds
  const compId = new Int32Array(N).fill(-1);
  const bfsQ = new Int32Array(N);
  let mainComp = -1, mainSize = 0, nextComp = 0;
  for(let i = 0; i < N; i++){
    if(compId[i] !== -1 || height[i] > seaLevel) continue;
    let qh = 0, qt = 0;
    compId[i] = nextComp; bfsQ[qt++] = i;
    while(qh < qt){
      const c = bfsQ[qh++], cx = c % gw, cy = (c / gw) | 0;
      if(cx > 0 && compId[c - 1] === -1 && height[c - 1] <= seaLevel){ compId[c - 1] = nextComp; bfsQ[qt++] = c - 1; }
      if(cx < gw - 1 && compId[c + 1] === -1 && height[c + 1] <= seaLevel){ compId[c + 1] = nextComp; bfsQ[qt++] = c + 1; }
      if(cy > 0 && compId[c - gw] === -1 && height[c - gw] <= seaLevel){ compId[c - gw] = nextComp; bfsQ[qt++] = c - gw; }
      if(cy < gh - 1 && compId[c + gw] === -1 && height[c + gw] <= seaLevel){ compId[c + gw] = nextComp; bfsQ[qt++] = c + gw; }
    }
    if(qt > mainSize){ mainSize = qt; mainComp = nextComp; }
    nextComp++;
  }
  if(mainComp < 0 || mainSize < 16) return [];

  const isOcean = (ni) => compId[ni] === mainComp && height[ni] <= seaLevel;
  const isWaterPx = (px, py) => {
    const fx = Math.max(0, Math.min(gw - 1, Math.floor(px / W * gw)));
    const fy = Math.max(0, Math.min(gh - 1, Math.floor(py / H * gh)));
    const rx = Math.max(0, Math.min(gw - 1, Math.round(px / W * gw)));
    const ry = Math.max(0, Math.min(gh - 1, Math.round(py / H * gh)));
    return height[fy * gw + fx] <= seaLevel && height[ry * gw + rx] <= seaLevel;
  };
  const snapToWater = (sx, sy) => {
    let best = -1, bestD = 9999;
    const x0 = Math.max(0, Math.round(sx)), y0 = Math.max(0, Math.round(sy));
    for(let r = 1; r <= 12; r++){
      for(let dy = -r; dy <= r; dy++){
        for(let dx = -r; dx <= r; dx++){
          const nx = x0 + dx, ny = y0 + dy;
          if(nx < 1 || ny < 1 || nx >= gw - 1 || ny >= gh - 1) continue;
          const ni = ny * gw + nx;
          if(isOcean(ni)){
            const d = Math.hypot(dx, dy);
            if(d < bestD){ bestD = d; best = ni; }
          }
        }
      }
      if(best >= 0) break;
    }
    return best;
  };
  const nodes = [];
  for(const p of ports){
    const wIdx = snapToWater(p.x, p.y);
    if(wIdx >= 0 && !nodes.some(n => Math.hypot((n%gw)-(wIdx%gw), ((n/gw)|0)-((wIdx/gw)|0)) < 14)){
      nodes.push(wIdx);
    }
  }
  if(nodes.length < 2) return [];

  // Compact reusable binary min-heap arrays for fast A*
  const prev = new Int32Array(N);
  const gScore = new Float32Array(N);
  const fScore = new Float32Array(N);
  const closed = new Uint8Array(N);
  const heap = [];
  const heapPush = (node, f) => {
    fScore[node] = f;
    let i = heap.length;
    heap.push(node);
    while(i > 0){
      const p = (i - 1) >> 1;
      if(fScore[heap[p]] <= fScore[node]) break;
      heap[i] = heap[p];
      i = p;
    }
    heap[i] = node;
  };
  const heapPop = () => {
    const top = heap[0];
    const last = heap.pop();
    if(heap.length){
      let i = 0;
      const n = heap.length;
      const lf = fScore[last];
      while(true){
        const l = (i << 1) + 1, r = l + 1;
        let sm = i, sf = lf;
        if(l < n && fScore[heap[l]] < sf){ sm = l; sf = fScore[heap[l]]; }
        if(r < n && fScore[heap[r]] < sf){ sm = r; }
        if(sm === i) break;
        heap[i] = heap[sm];
        i = sm;
      }
      heap[i] = last;
    }
    return top;
  };

  const segmentAllWater = (p0, p1) => {
    const mx = (p0[0] + p1[0]) * 0.5, my = (p0[1] + p1[1]) * 0.5;
    if(!isWaterPx(mx, my)) return false;
    const distPx = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const steps = Math.max(2, Math.ceil(distPx / Math.min(W / gw, H / gh) * 2));
    for(let s = 1; s < steps; s++){
      const t = s / steps;
      if(!isWaterPx(p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t)) return false;
    }
    return true;
  };

  const lanes = [];
  const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]];
  const seenPairs = new Set();
  for(let a = 0; a < nodes.length; a++){
    const ax = nodes[a] % gw, ay = (nodes[a] / gw) | 0;
    const order = nodes.map((ni, idx) => ({ idx, d: Math.hypot((ni%gw)-ax, ((ni/gw)|0)-ay) }))
      .filter(o => o.idx !== a && o.d >= 16)
      .sort((u, v) => u.d - v.d)
      .slice(0, 2);
    for(const target of order){
      const pk = a < target.idx ? (a+'-'+target.idx) : (target.idx+'-'+a);
      if(seenPairs.has(pk)) continue;
      seenPairs.add(pk);
      const start = nodes[a];
      const goal = nodes[target.idx];
      const gx = goal % gw, gy = (goal / gw) | 0;
      prev.fill(-1);
      gScore.fill(1e9);
      closed.fill(0);
      heap.length = 0;
      gScore[start] = 0;
      heapPush(start, Math.hypot((start%gw)-gx, ((start/gw)|0)-gy));
      let found = false, steps = 0;
      while(heap.length && steps++ < N){
        const cur = heapPop();
        if(closed[cur]) continue;
        if(cur === goal){ found = true; break; }
        closed[cur] = 1;
        const cx = cur % gw, cy = (cur / gw) | 0;
        const gc = gScore[cur];
        for(let di = 0; di < 8; di++){
          const dx = dirs[di][0], dy = dirs[di][1];
          const nx = cx + dx, ny = cy + dy;
          if(nx < 1 || ny < 1 || nx >= gw - 1 || ny >= gh - 1) continue;
          const ni = ny * gw + nx;
          if(closed[ni] || !isOcean(ni)) continue;
          // Prevent diagonal corner-cutting across a 1-cell land spit
          if(dx && dy && (height[cy * gw + nx] > seaLevel || height[ny * gw + cx] > seaLevel)) continue;
          const sd = seaDist[ni];
          const stepCost = (dx && dy ? 1.4142 : 1.0) + (sd < 2 ? 1.4 : 0) + (sd > 28 ? 0.22 : 0);
          const ng = gc + stepCost;
          if(ng < gScore[ni]){
            gScore[ni] = ng;
            prev[ni] = cur;
            heapPush(ni, ng + Math.hypot(nx - gx, ny - gy));
          }
        }
      }
      if(!found) continue;
      const raw = [];
      let c = goal;
      while(c >= 0 && raw.length < N){
        raw.push([(c % gw) / gw * W, ((c / gw) | 0) / gh * H]);
        c = prev[c];
      }
      raw.reverse();
      if(raw.length < 6) continue;
      // Start with graceful subsampled indices, then split any chord whose midpoint/line clips land
      const stride = Math.max(4, Math.round(raw.length / 12));
      const keep = [0];
      for(let i = stride; i < raw.length - 1; i += stride) keep.push(i);
      keep.push(raw.length - 1);
      const pts = [raw[keep[0]]];
      const pushSafe = (i0, i1) => {
        if(i1 - i0 <= 1 || segmentAllWater(raw[i0], raw[i1])){
          pts.push(raw[i1]);
          return;
        }
        const mid = (i0 + i1) >> 1;
        pushSafe(i0, mid);
        pushSafe(mid, i1);
      };
      for(let k = 0; k < keep.length - 1; k++) pushSafe(keep[k], keep[k + 1]);
      // Final safety filter guaranteeing every stored vertex sits over water
      const safePts = pts.filter(pt => isWaterPx(pt[0], pt[1]));
      if(safePts.length >= 2){
        lanes.push({ points: safePts, kind: 'seaLane', smooth: true, width: 1.7, dash: [2.2, 6.8], alpha: 0.78 });
      }
    }
  }
  return lanes;
}

/* Live Atlas preset switcher callable from the Editor Scene tab. */
function applyAtlasPreset(presetKey, opts){
  opts = opts || {};
  const key = (presetKey && typeof ATLAS_PRESETS !== 'undefined' && ATLAS_PRESETS[presetKey]) ? presetKey : null;
  S.atlasPreset = key;
  const preset = key ? ATLAS_PRESETS[key] : null;
  if(preset){
    // Keep S.renderMode vivid so CSS filter doesn't double-muddy preset colors
    if(!opts.keepRenderMode) S.renderMode = 'vivid';
    S.titleStyle = preset.titleStyle || 'box';
    if(opts.syncDefaults){
      S.showRegionBorders = !!preset.regionBorders;
    }
    // Update river & road colors cleanly to harmonize with preset
    (S.paths || []).forEach(p => {
      if(!p) return;
      if(p.kind === 'river'){
        p.color = preset.riverColor;
        p.bankColor = preset.riverBankColor || null;
      } else if(p.kind === 'road' && preset.roadColor){
        p.color = preset.roadColor;
      } else if(p.kind === 'seaLane'){
        p.color = preset.seaLaneColor;
      }
    });
    // Re-synthesize continuous terrain if LW_WORLD has elevation data
    if(typeof LW_WORLD !== 'undefined' && LW_WORLD.height && LW_WORLD.height.length && typeof terrainCtx !== 'undefined' && terrainCtx){
      synthesizeAtlasTerrain(terrainCtx, key, LW_WORLD, W, H);
      LW_WORLD.atlasPreset = key;
    }
    // Re-extract region borders if available
    if(typeof LW_WORLD !== 'undefined' && LW_WORLD.height && (LW_WORLD.biome || LW_WORLD.realm)){
      const bMode = key === 'atlas_biomes' && LW_WORLD.biome ? 'biome' : 'realm';
      const grid = bMode === 'biome' ? LW_WORLD.biome : (LW_WORLD.realm || LW_WORLD.biome);
      S.regionBorders = extractRegionBorders(grid, LW_WORLD.height, LW_WORLD.seaLevel, LW_WORLD.heightW, LW_WORLD.heightH, bMode);
    }
    // Harmonize label colors
    if(preset.labelPalette && Array.isArray(S.texts)){
      S.texts.forEach(tx => {
        if(tx.labelKind === 'water'){
          tx.color = preset.labelPalette.water;
          tx.halo = preset.labelPalette.waterHalo || preset.labelPalette.halo;
        } else if(tx.labelKind === 'feature'){
          tx.color = preset.labelPalette.feature;
          tx.halo = preset.labelPalette.halo;
        } else if(tx.labelKind === 'city'){
          tx.color = preset.labelPalette.city;
          tx.halo = preset.labelPalette.halo;
        } else {
          tx.color = preset.labelPalette.realm;
          tx.halo = preset.labelPalette.halo;
        }
      });
    }
    // Gentle compass positioning per preset (unless user opted out)
    if(!opts.keepCompass && preset.compassPos){
      if(presetKey === 'engraved' || (typeof isLand === 'function' && isLand(preset.compassPos.x * W, preset.compassPos.y * H))){
        S.compass = Object.assign(compassState(), lwBestOceanCompass(preset.compassPos.r, preset));
      } else {
        S.compass = Object.assign(compassState(), preset.compassPos);
      }
    }
  } else {
    S.titleStyle = 'box';
  }
  const rmEl = document.getElementById('renderModeSelect');
  if(rmEl) rmEl.value = S.renderMode;
  if(typeof paintWater === 'function') paintWater();
  if(typeof paintShelf === 'function') paintShelf();
  if(typeof markPixelsDirty === 'function') markPixelsDirty('terrain');
  if(typeof syncFrameUI === 'function') syncFrameUI();
  render();
  if(!opts.silent) pushHistory();
}

function lwBestOceanCompass(rWanted, preset, opts){
  opts = opts || {};
  const fm = typeof frameMetrics === 'function' ? frameMetrics(W, H) : { x0: 44, y0: 44, x1: W - 44, y1: H - 44 };
  const targetR = Math.max(0.056, Math.min(0.145, rWanted || 0.11));
  const seaDist = opts.seaDist || (LW && LW.seaDist && LW.seaDist.length ? LW.seaDist : null);
  const ht = opts.height || (LW && LW.height && LW.height.length ? LW.height : (typeof LW_WORLD !== 'undefined' ? LW_WORLD.height : null));
  const sl = (opts.seaLevel != null) ? opts.seaLevel : (LW && LW.height && LW.height.length ? LW.seaLevel : (typeof LW_WORLD !== 'undefined' ? LW_WORLD.seaLevel : 0));
  const gw = opts.gw || (ht === (typeof LW_WORLD !== 'undefined' && LW_WORLD.height) ? (LW_WORLD.heightW || GW) : GW);
  const gh = opts.gh || (ht === (typeof LW_WORLD !== 'undefined' && LW_WORLD.height) ? (LW_WORLD.heightH || GH) : GH);

  const reserved = [];
  if(S.showLegend) reserved.push({ x0: fm.x0, y0: H * 0.40, x1: fm.x0 + 250, y1: fm.y1 });
  if(S.showScale) reserved.push({ x0: fm.x0, y0: H - 115, x1: fm.x0 + 520, y1: fm.y1 });
  if(preset && preset.bannerPos === 'bottom-right'){
    reserved.push({ x0: fm.x1 - 470, y0: fm.y1 - 160, x1: fm.x1, y1: fm.y1 });
  } else if(preset && preset.bannerPos === 'top-left'){
    reserved.push({ x0: fm.x0, y0: fm.y0, x1: fm.x0 + 430, y1: fm.y0 + 140 });
  } else if(preset && preset.bannerPos === 'bottom-center'){
    reserved.push({ x0: W * 0.34, y0: fm.y1 - 140, x1: W * 0.66, y1: fm.y1 });
  }
  const hitsReserved = (px, py, pad) =>
    reserved.some(rc => (px + pad > rc.x0 && px - pad < rc.x1 && py + pad > rc.y0 && py - pad < rc.y1));

  const isWaterPx = (px, py) => {
    if(px < 0 || py < 0 || px >= W || py >= H) return false;
    if(ht && ht.length === gw * gh){
      const gx = Math.max(0, Math.min(gw - 1, Math.floor(px / W * gw)));
      const gy = Math.max(0, Math.min(gh - 1, Math.floor(py / H * gh)));
      return ht[gy * gw + gx] <= sl;
    }
    return typeof isLand === 'function' ? !isLand(px, py) : true;
  };

  let best = { x: (preset && preset.compassPos && preset.compassPos.x) || 0.78, y: (preset && preset.compassPos && preset.compassPos.y) || 0.44, r: Math.min(targetR, 0.095) };
  let bestScore = -1e9;
  const maxR = targetR * W;
  const stepX = 3, stepY = 3;

  if(seaDist && seaDist.length === gw * gh && ht && ht.length === gw * gh){
    const cellToPx = (W / gw + H / gh) * 0.5;
    for(let gy = 4; gy < gh - 4; gy += stepY){
      for(let gx = 4; gx < gw - 4; gx += stepX){
        const ci = gy * gw + gx;
        if(ht[ci] > sl) continue;
        const sd = seaDist[ci];
        if(sd < 5) continue;
        const px = gx / gw * W, py = gy / gh * H;
        const margin = Math.max(76, Math.min(maxR * 0.75, 110));
        if(px < fm.x0 + margin || px > fm.x1 - margin || py < fm.y0 + margin || py > fm.y1 - margin) continue;
        if(hitsReserved(px, py, Math.min(maxR * 0.85, sd * cellToPx * 0.9))) continue;
        // Pick radius scaled gracefully to the open ocean pocket so watermark never sprawls over land
        const sdPx = sd * cellToPx;
        const fitR = Math.max(0.068, Math.min(targetR, 0.118, (sdPx * 0.92) / W));
        const rPx = fitR * W;
        let clear = 0;
        for(let k = 0; k < 12; k++){
          const a = k * Math.PI / 6;
          if(isWaterPx(px + Math.cos(a) * rPx * 0.92, py + Math.sin(a) * rPx * 0.92)) clear++;
          if(isWaterPx(px + Math.cos(a) * rPx * 0.50, py + Math.sin(a) * rPx * 0.50)) clear += 0.5;
        }
        // Subtle bonus for open upper-mid/east oceans reminiscent of Aram-Qaru
        const prefX = Math.max(0, 1 - Math.abs(px / W - 0.78) * 1.2) * 5;
        const prefY = Math.max(0, 1 - Math.abs(py / H - 0.44) * 1.2) * 3;
        const score = sdPx * 1.5 + clear * 26 + prefX + prefY;
        if(score > bestScore){
          bestScore = score;
          best = { x: Math.max(0.08, Math.min(0.92, px / W)), y: Math.max(0.10, Math.min(0.88, py / H)), r: fitR };
        }
      }
    }
  } else {
    // Fallback when only canvas mask (isLand) is available
    const cols = 18, rows = 12;
    for(let ry = 1; ry < rows; ry++){
      for(let rx = 1; rx < cols; rx++){
        const px = fm.x0 + (fm.x1 - fm.x0) * (rx / cols);
        const py = fm.y0 + (fm.y1 - fm.y0) * (ry / rows);
        if(!isWaterPx(px, py) || hitsReserved(px, py, maxR * 0.7)) continue;
        let clear = 0;
        for(let k = 0; k < 16; k++){
          const a = k * Math.PI / 8;
          if(isWaterPx(px + Math.cos(a) * maxR * 0.82, py + Math.sin(a) * maxR * 0.82)) clear++;
        }
        if(clear > bestScore){
          bestScore = clear;
          best = { x: px / W, y: py / H, r: clear >= 14 ? targetR : Math.max(0.072, targetR * 0.72) };
        }
      }
    }
  }
  return best;
}

function lwToEditor(viewOverride, opts){
  if(!LW.height || !LW.height.length){ if(!(opts && opts.previewOnly)) toast(t('toast.k.world_unfinished')); return; }
  const previewOnly = !!(opts && opts.previewOnly);
  const view = (typeof viewOverride === 'string' && viewOverride) ? viewOverride : (LW.view || 'final');
  const cfg = (opts && opts.cfg) ? Object.assign(lwConfig(), opts.cfg) : lwConfig();
  const presetKey = (cfg.atlasPreset && typeof ATLAS_PRESETS !== 'undefined' && ATLAS_PRESETS[cfg.atlasPreset]) ? cfg.atlasPreset : null;
  const preset = presetKey ? ATLAS_PRESETS[presetKey] : null;
  const scaleCfg=(typeof MAP_SCALES!=='undefined' && MAP_SCALES[cfg.scale])
    ? MAP_SCALES[cfg.scale]
    : { scaleWidth:1800, unit:'km', stampMult:0.96, compassR:0.068 };
  const sm=scaleCfg.stampMult||1;

  // land mask from simulation (smooth anti-aliased edge around seaLevel)
  const small=makeCanvas(GW,GH), sg=small.getContext('2d');
  const img=sg.createImageData(GW,GH);
  const aaBand = 0.012;
  for(let i=0;i<GN;i++){
    const isLake = LW.lake && LW.lake[i];
    const d = isLake ? -1 : (LW.height[i] - LW.seaLevel);
    const a = d <= -aaBand ? 0 : d >= aaBand ? 255 : Math.round((d + aaBand) / (2 * aaBand) * 255);
    img.data[i*4]=255; img.data[i*4+1]=255; img.data[i*4+2]=255; img.data[i*4+3]=a;
  }
  sg.putImageData(img,0,0);

  const name = (opts && opts.mapName) || (document.getElementById('lwName') && document.getElementById('lwName').value) || 'Living World';
  if(previewOnly){
    S.style = 'fantasy';
    S.subtheme = null;
    S.customPalette = null;
    S.frame = undefined;
    S.border = 'none';
    S.showTitle = false;
  } else {
    openEditor('fantasy', null, { skipInitialRender: true });
    document.getElementById('mapName').value=name;
  }
  S.mapScale=cfg.scale||'continent';
  S.scaleWidth=scaleCfg.scaleWidth;
  S.scaleUnit=scaleCfg.unit;
  S.atlasPreset = presetKey;
  S.renderMode = preset ? 'vivid' : (S.renderMode || 'vivid');
  S.titleStyle = preset ? (preset.titleStyle || 'box') : 'box';
  S.showRegionBorders = !!cfg.showBorders;
  S.showLegend = !!cfg.showLegend;

  landCtx.clearRect(0,0,W,H); landCtx.imageSmoothingEnabled=true; landCtx.drawImage(small,0,0,W,H);
  landDataCache=null; refreshLandCache();

  // Hand the full simulation fields to LW_WORLD so drawRelief() & live Atlas preset switching work
  if(typeof LW_WORLD!=='undefined'){
    LW_WORLD.height=Float32Array.from(LW.height);
    LW_WORLD.heightW=GW;
    LW_WORLD.heightH=GH;
    LW_WORLD.seaLevel=LW.seaLevel;
    LW_WORLD.biome = LW.biome ? Uint8Array.from(LW.biome) : null;
    LW_WORLD.temp = LW.temp ? Float32Array.from(LW.temp) : null;
    LW_WORLD.precip = LW.precip ? Float32Array.from(LW.precip) : null;
    LW_WORLD.coastDist = LW.coastDist ? Float32Array.from(LW.coastDist) : null;
    LW_WORLD.flow = LW.flow ? Float32Array.from(LW.flow) : null;
    LW_WORLD.realm = LW.realm ? Uint8Array.from(LW.realm) : null;
    LW_WORLD.lake = LW.lake ? Uint8Array.from(LW.lake) : null;
    LW_WORLD.atlasPreset = presetKey;
  }

  // Synthesize high-resolution continuous terrain (replacing flat 256x160 biome fills!)
  let synthMs = 0;
  if(view === 'final' || view === 'biomes' || preset){
    synthMs = synthesizeAtlasTerrain(terrainCtx, presetKey || 'illustrated', LW_WORLD, W, H);
  } else {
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
      } else if(view==='climate' && LW.temp && LW.precip){
        const tp=Math.max(0, Math.min(1, (LW.temp[i] + 18) / 50));
        const ms=Math.max(0, Math.min(1, LW.precip[i] / 1400));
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
    terrainCtx.clearRect(0,0,W,H); terrainCtx.imageSmoothingEnabled=true; terrainCtx.drawImage(tSmall,0,0,W,H);
  }
  window.__lastAtlasSynthMs = synthMs;

  // Apply subtle realm tint only when preset allows it (keeps Atlas biomes clean!)
  const tintAlpha = preset ? (preset.realmTintAlpha || 0) : 0.08;
  if(tintAlpha > 0 && LW.realm && LW.realms){
    const rSmall=makeCanvas(GW,GH), rg=rSmall.getContext('2d');
    const rImg=rg.createImageData(GW,GH);
    for(let i=0;i<GN;i++){
      const rid=LW.realm[i];
      if(rid!==255&&LW.realms[rid]&&LW.height[i]>LW.seaLevel){
        const n=parseInt(LW.realms[rid].color.slice(1),16);
        rImg.data[i*4]=(n>>16)&255; rImg.data[i*4+1]=(n>>8)&255; rImg.data[i*4+2]=n&255; rImg.data[i*4+3]=Math.round(tintAlpha*255);
      }
    }
    rg.putImageData(rImg,0,0);
    terrainCtx.save(); terrainCtx.drawImage(rSmall,0,0,W,H); terrainCtx.restore();
  }
  if(typeof markPixelsDirty==='function') markPixelsDirty('all');

  // Precompute road polylines for mountain pass clearance
  const roadPolys = (LW.roads || []).map(rd => rd.points.map(([x,y]) => [x/GW*W, y/GH*H]));
  const nearRoad = (px, py, pad) => {
    const p2 = pad * pad;
    for(let ri = 0; ri < roadPolys.length; ri++){
      const pts = roadPolys[ri];
      for(let i = 0; i < pts.length; i += 2){
        const dx = pts[i][0] - px, dy = pts[i][1] - py;
        if(dx*dx + dy*dy < p2) return true;
      }
    }
    return false;
  };

  // Optional dashed regional/biome borders (Aldara style)
  {
    const bMode = (presetKey === 'atlas_biomes' && LW.biome) ? 'biome' : 'realm';
    const bGrid = bMode === 'biome' ? LW.biome : LW.realm;
    S.regionBorders = extractRegionBorders(bGrid, LW.height, LW.seaLevel, GW, GH, bMode);
  }

  // Settlements as PNG sprites
  const stampFor={
    capital:'png:castle', city:'png:city', town:'png:town',
    village:'png:village', hamlet:'png:hamlet',
    port:'png:docks', oasis:'png:oasis',
    fort:'png:fort'
  };
  const drawnSettlements=LW.settlements.filter((s,i)=>{
    if(s.type==='capital'||s.type==='city'||s.type==='port') return true;
    if(i%2!==0) return false;
    return true;
  });
  const isLwLandCell = (px, py) => {
    const fx = Math.max(0, Math.min(GW - 1, Math.floor(px / W * GW)));
    const fy = Math.max(0, Math.min(GH - 1, Math.floor(py / H * GH)));
    const rx = Math.max(0, Math.min(GW - 1, Math.round(px / W * GW)));
    const ry = Math.max(0, Math.min(GH - 1, Math.round(py / H * GH)));
    const fi = lwIdx(fx, fy), ri = lwIdx(rx, ry);
    return LW.height[fi] > LW.seaLevel && !(LW.lake && LW.lake[fi]) && LW.height[ri] > LW.seaLevel && !(LW.lake && LW.lake[ri]);
  };
  const fitsOnLand = (px, py, sz) => {
    if (!isLand(px, py) || !isLwLandCell(px, py)) return false;
    const rx = sz * 0.34, ry = sz * 0.22;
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
  // Compute sea-facing orientation (flip + subtle rot) from LW.seaDist gradient for ports
  const portFacing = (gx, gy) => {
    if(!LW.seaDist) return { flip: false, rot: 0 };
    const x0 = Math.max(1, Math.min(GW - 2, Math.round(gx)));
    const y0 = Math.max(1, Math.min(GH - 2, Math.round(gy)));
    const vx = (LW.seaDist[lwIdx(x0 + 1, y0)] || 0) - (LW.seaDist[lwIdx(x0 - 1, y0)] || 0);
    const vy = (LW.seaDist[lwIdx(x0, y0 + 1)] || 0) - (LW.seaDist[lwIdx(x0, y0 - 1)] || 0);
    return { flip: vx < 0, rot: Math.max(-14, Math.min(14, Math.round(vy * 4))) };
  };

  const sizeScale = presetKey === 'continental' ? 0.72 : (presetKey === 'engraved' ? 0.86 : 1.0);
  S.objects=drawnSettlements.map(s=>{
    const baseSize={capital:74, city:60, port:50, town:46, oasis:42, village:34, hamlet:24}[s.type]||38;
    let sz=Math.max(20, Math.round(baseSize * sm * sizeScale));
    let px=s.x/GW*W, py=s.y/GH*H;
    let flip = false, rot = 0;
    if(s.type==='port'){
      const pf = portFacing(s.x, s.y);
      flip = pf.flip; rot = pf.rot;
    } else {
      const nudged=nudgeInland(px, py, sz);
      if(nudged.ok){ px=nudged.x; py=nudged.y; }
      else { sz=Math.max(20, Math.round(sz * 0.72)); }
    }
    return newObj({
      type:stampFor[s.type]||'png:hamlet',
      x:px, y:py, size:sz, rot, flip,
      band: defaultBandFor(stampFor[s.type]||'hamlet')
    });
  });

  // Continuous Inkarnate-style chained ridge-spine ranges (NO maxMassifs cap!) + moisture-guided dense forest canopies
  const ridgeAnchors = [];
  const ridgeSpines = [];
  const forestAnchors = [];
  {
    const pr=mulberry32(((cfg.seed||42) ^ 0x51a7f3) >>> 0);
    let maxH=LW.seaLevel+0.01;
    for(let i=0;i<GN;i++) if(LW.height[i]>maxH) maxH=LW.height[i];
    const hSpan=Math.max(0.05, maxH-LW.seaLevel);
    const settlePts=S.objects.map(o=>({x:o.x, y:o.y}));
    const nearSettlement=(px,py,pad)=>settlePts.some(s=>Math.hypot(s.x-px,s.y-py)<pad);
    const placedPeaks=[];
    const placedSpurs=[];
    const placedHills=[];
    const placedLandforms=[];
    const placedForest=[];
    const nearAny=(arr,px,py,d)=>arr.some(p=>Math.hypot(p.x-px,p.y-py)<d);
    const clampG=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
    const cellAtPx=(px,py)=>{
      const gx=clampG(Math.round(px/W*GW),0,GW-1);
      const gy=clampG(Math.round(py/H*GH),0,GH-1);
      return lwIdx(gx,gy);
    };
    const biomeAtPx=(px,py)=>LW.biome[cellAtPx(px,py)];
    const hNormAtGrid=(gx,gy)=>{
      const ci=lwIdx(clampG(gx,0,GW-1), clampG(gy,0,GH-1));
      const h0=LW.height[ci];
      if(h0<=LW.seaLevel || (LW.lake && LW.lake[ci])) return -1;
      return (h0-LW.seaLevel)/hSpan;
    };
    const hNormAtPx=(px,py)=>hNormAtGrid(Math.round(px/W*GW), Math.round(py/H*GH));
    const gradAtPx=(px,py)=>{
      const gx=clampG(Math.round(px/W*GW),1,GW-2);
      const gy=clampG(Math.round(py/H*GH),1,GH-2);
      const hx=(LW.height[lwIdx(gx+1,gy)]-LW.height[lwIdx(gx-1,gy)])/(2*hSpan);
      const hy=(LW.height[lwIdx(gx,gy+1)]-LW.height[lwIdx(gx,gy-1)])/(2*hSpan);
      return { gx:hx, gy:hy, mag:Math.hypot(hx,hy) };
    };
    const biomeToneForCell=(ci)=>{
      const b=LW.biome[ci];
      if(b===7||b===8) return 'arid';
      if(b===1||b===2) return 'arctic';
      return 'temperate';
    };
    const pickVariant=(pool, state)=>{
      if(pool.length===1) return pool[0];
      let idx=Math.floor(pr()*pool.length);
      if(pool[idx]===state.last) idx=(idx+1+Math.floor(pr()*(pool.length-1)))%pool.length;
      state.last=pool[idx];
      return pool[idx];
    };

    const MTN_POOL=['rl_mountain_broad','rl_mountain_twin','rl_mountain_ridge','rl_mountain_spire','rl_mountain_crag'];
    const SNOW_POOL=['rl_snowpeak_broad','rl_snowpeak_horn','rl_snowpeak_ridge','rl_snowpeak_twin','rl_snowpeak_arrete'];
    const SPUR_FRONT_POOL=['rl_spur_rocky','rl_spur_saddle','rl_spur_slope'];
    const SPUR_OUTER_POOL=['rl_spur_scree','rl_spur_knoll'];
    const HILL_POOL=['rl_hill_ridge','rl_hill_twin','rl_hill_cluster','rl_hill_dome','rl_hill_wooded'];
    const mtnState={last:''}, snowState={last:''}, spurState={last:''}, hillState={last:''};

    // 1) Continuous chained ridge-spine walker (NO maxMassifs cap — every major ridge flows organically!)
    const mScale = presetKey === 'continental' ? 0.66 : (presetKey === 'engraved' ? 0.84 : 0.92);
    const snowBase = presetKey === 'atlas_biomes' ? 0.78 : 0.80;
    const basePeakSz = (presetKey === 'continental' ? 50 : 58) * sm * mScale;
    const seedGap = Math.max(76, 108 * sm * mScale);
    const coreMinGap = Math.max(22, 29 * sm * mScale);
    const passClearance = presetKey === 'continental' ? 20 : 24;

    const ridgeAt = (gx, gy, h0) => {
      const d = 4;
      const sample = (sx, sy) => LW.height[lwIdx(clampG(sx,0,GW-1), clampG(sy,0,GH-1))];
      const dx = h0 - 0.5 * (sample(gx - d, gy) + sample(gx + d, gy));
      const dy = h0 - 0.5 * (sample(gx, gy - d) + sample(gx, gy + d));
      const d1 = h0 - 0.5 * (sample(gx - d, gy - d) + sample(gx + d, gy + d));
      const d2 = h0 - 0.5 * (sample(gx - d, gy + d) + sample(gx + d, gy - d));
      const geomR = Math.max(0, dx, dy, d1, d2) / hSpan;
      const lwR = LW.ridge ? LW.ridge[lwIdx(gx, gy)] : 0;
      const lwS = LW.stress ? LW.stress[lwIdx(gx, gy)] : 0;
      return Math.max(geomR, lwR * 0.34, lwS * 0.28);
    };

    // 1a) Active road-pass framing: select up to 5 dramatic ridge crossings (never spam lowlands)
    const passSpots=[];
    for(let ri=0; ri<roadPolys.length && passSpots.length<5; ri++){
      const pts=roadPolys[ri];
      for(let i=2; i<pts.length-2 && passSpots.length<5; i+=3){
        const px=pts[i][0], py=pts[i][1];
        const hn=hNormAtPx(px,py);
        if(hn<0.48) continue;
        if(nearSettlement(px,py,54*sm*mScale) || nearAny(passSpots,px,py,140*sm*mScale)) continue;
        const p0=pts[Math.max(0,i-2)], p1=pts[Math.min(pts.length-1,i+2)];
        const rdx=p1[0]-p0[0], rdy=p1[1]-p0[1], rlen=Math.hypot(rdx,rdy)||1;
        const rtx=rdx/rlen, rty=rdy/rlen;
        // Normal perpendicular to road (aligns flanking cheeks across the road!)
        const pnx=-rty, pny=rtx;
        const passSz=Math.max(34, Math.round(basePeakSz*0.92));
        if(!fitsOnLand(px,py,passSz*0.65)) continue;
        const ci=cellAtPx(px,py);
        const tone=biomeToneForCell(ci);
        const passRot=clampG(Math.round(Math.atan2(pny,pnx)*180/Math.PI),-18,18);
        passSpots.push({x:px, y:py, rtx, rty, pnx, pny, sz:passSz});
        placedLandforms.push({x:px, y:py});
        S.objects.push(newObj({
          type:'rl_spur_saddle', x:px, y:py, size:passSz, rot:passRot, flip:false,
          band:defaultBandFor('rl_spur_saddle'), meta:{ biomeTone:tone, mirror:pr()<0.45 }
        }));
        for(const side of [-1, 1]){
          const sx=px + pnx*side*passSz*0.58 + (pr()-0.5)*6;
          const sy=py + pny*side*passSz*0.36 + (pr()-0.5)*4;
          const spSz=Math.max(24, Math.round(passSz*(0.70+pr()*0.16)));
          if(!nearSettlement(sx,sy,42*sm*mScale) && fitsOnLand(sx,sy,spSz*0.55)){
            placedSpurs.push({x:sx, y:sy, sz:spSz});
            S.objects.push(newObj({
              type:'rl_spur_rocky', x:sx, y:sy, size:spSz, rot:(pr()-0.5)*6, flip:false,
              band:defaultBandFor('rl_spur_rocky'), meta:{ biomeTone:tone, mirror:side>0 }
            }));
          }
        }
      }
    }

    const peakCandidates=[];
    const hillCandidates=[];
    const plateauCandidates=[];
    const basinCandidates=[];
    for(let gy=3; gy<GH-3; gy+=2){
      for(let gx=3; gx<GW-3; gx+=2){
        const ci=lwIdx(gx,gy);
        const h0=LW.height[ci];
        if(h0<=LW.seaLevel || (LW.lake && LW.lake[ci])) continue;
        const hNorm=(h0-LW.seaLevel)/hSpan;
        const ridge=ridgeAt(gx, gy, h0);
        const lwS=LW.stress ? LW.stress[ci] : 0;
        const lwR=LW.ridge ? LW.ridge[ci] : 0;
        // Selective crest threshold so chains read as dramatic distinct cordilleras separated by lush valleys!
        if(hNorm>=0.56 || (hNorm>=0.46 && (ridge>=0.14 || lwR>=0.50 || lwS>=0.42))){
          const score = hNorm*0.54 + Math.min(0.45, ridge*1.35)*0.26 + lwS*0.20;
          peakCandidates.push({gx, gy, hNorm, ridge, score});
        } else if(hNorm>=0.18 && hNorm<0.50){
          hillCandidates.push({gx, gy, hNorm, ridge, score: hNorm*0.7 + ridge*0.6 + pr()*0.20});
        }
        // Flat elevated bench next to a sharp drop -> plateau mesa / escarpment
        if(hNorm>=0.36 && hNorm<=0.65 && (gx&3)===1 && (gy&3)===1){
          const gxl=(LW.height[lwIdx(gx+2,gy)]-LW.height[lwIdx(gx-2,gy)])/hSpan;
          const gyl=(LW.height[lwIdx(gx,gy+2)]-LW.height[lwIdx(gx,gy-2)])/hSpan;
          const slopeLocal=Math.hypot(gxl,gyl);
          const avgRing=(hNormAtGrid(gx-4,gy)+hNormAtGrid(gx+4,gy)+hNormAtGrid(gx,gy-4)+hNormAtGrid(gx,gy+4))*0.25;
          if(slopeLocal<0.09 && avgRing>=0.05 && (hNorm-avgRing)>0.06){
            plateauCandidates.push({gx, gy, hNorm, drop:hNorm-avgRing, b:LW.biome[ci]});
          }
        }
        // Dry leeward hollow -> basin depression
        const precip = LW.precip ? LW.precip[ci] : 600;
        if(hNorm>=0.08 && hNorm<=0.42 && precip<380 && (gx&3)===3 && (gy&3)===3){
          const avgN=(hNormAtGrid(gx-3,gy)+hNormAtGrid(gx+3,gy)+hNormAtGrid(gx,gy-3)+hNormAtGrid(gx,gy+3))*0.25;
          if(avgN - hNorm > 0.025){
            basinCandidates.push({gx, gy, conc:avgN-hNorm, precip});
          }
        }
      }
    }
    peakCandidates.sort((a,b)=>b.score-a.score);

    const isSnowAt=(px,py,hNorm)=>{
      const latFrac=Math.abs(py/H - 0.5);
      const polarBoost=latFrac>0.34 ? (latFrac-0.34)*0.36 : 0;
      const b=biomeAtPx(px,py);
      const coldBoost=(b===1||b===2) ? 0.14 : 0;
      return (hNorm + polarBoost + coldBoost) > snowBase;
    };

    const placePeakAndSpurs=(cx, cy, hNorm, envFactor, allowFrontSpur)=>{
      if(cx<36 || cx>W-36 || cy<36 || cy>H-36) return null;
      if(nearRoad(cx, cy, passClearance)) return null;
      if(nearSettlement(cx, cy, 42*sm*mScale)) return null;
      if(nearAny(placedPeaks, cx, cy, coreMinGap)) return null;
      const snow=isSnowAt(cx, cy, hNorm);
      const sz=Math.max(26, Math.round(basePeakSz * envFactor * (0.94 + pr()*0.18)));
      if(!fitsOnLand(cx, cy, sz*0.58)) return null;
      const ci=cellAtPx(cx, cy);
      const tone=biomeToneForCell(ci);
      const kind=snow ? pickVariant(SNOW_POOL, snowState) : pickVariant(MTN_POOL, mtnState);
      const mir=pr()<0.45;
      placedPeaks.push({ x:cx, y:cy, hNorm, isSnow:snow, sz });
      S.objects.push(newObj({
        type:kind, x:cx, y:cy, size:sz,
        rot:(pr()-0.5)*5, flip:false, band:defaultBandFor(kind),
        meta:{ biomeTone:tone, mirror:mir }
      }));
      // Staggered front-row shoulder/spur tucked south (+0.18..0.32 * sz) for tight Y-depth overlap
      if(allowFrontSpur && pr()<0.42){
        const side=(pr()<0.5 ? -1 : 1);
        const fx=cx + side*sz*(0.18 + pr()*0.18);
        const fy=cy + sz*(0.18 + pr()*0.14);
        const fSz=Math.max(22, Math.round(sz*(0.72 + pr()*0.18)));
        if(fx>32 && fx<W-32 && fy>32 && fy<H-32 && !nearRoad(fx,fy,passClearance*0.85)
           && !nearSettlement(fx,fy,38*sm*mScale) && fitsOnLand(fx,fy,fSz*0.52)
           && !nearAny(placedSpurs,fx,fy,fSz*0.58)){
          const fKind=pr()<0.28 ? pickVariant(MTN_POOL, mtnState) : pickVariant(SPUR_FRONT_POOL, spurState);
          placedSpurs.push({ x:fx, y:fy, sz:fSz });
          S.objects.push(newObj({
            type:fKind, x:fx, y:fy, size:fSz,
            rot:(pr()-0.5)*5, flip:false, band:defaultBandFor(fKind),
            meta:{ biomeTone:tone, mirror:pr()<0.45 }
          }));
        }
      }
      return { x:cx, y:cy, sz, hNorm, isSnow:snow };
    };

    const spineSeeds=[];
    for(let i=0; i<peakCandidates.length; i++){
      const c=peakCandidates[i];
      const sx=c.gx/GW*W, sy=c.gy/GH*H;
      if(nearAny(spineSeeds, sx, sy, seedGap)) continue;
      if(nearAny(placedPeaks, sx, sy, seedGap*0.78)) continue;
      if(nearRoad(sx, sy, passClearance)) continue;
      if(nearSettlement(sx, sy, 44*sm*mScale)) continue;
      const head=placePeakAndSpurs(sx, sy, c.hNorm, 1.12 + pr()*0.24, true);
      if(!head) continue;
      spineSeeds.push({ x:sx, y:sy });

      // Compute perpendicular tangent to local height gradient: T = (-gy, gx)
      const gr=gradAtPx(sx, sy);
      let btx=-gr.gy, bty=gr.gx;
      let blen=Math.hypot(btx, bty);
      if(blen<1e-4){
        const ang=pr()*Math.PI*2;
        btx=Math.cos(ang); bty=Math.sin(ang);
      } else { btx/=blen; bty/=blen; }

      const spineBack=[], spineFwd=[];
      const walkDir=(sign)=>{
        let wx=sx, wy=sy, tx=btx*sign, ty=bty*sign;
        const pts=[];
        let prevSz=head.sz;
        for(let stepIdx=0; stepIdx<14; stepIdx++){
          const step=prevSz*(0.36 + pr()*0.09); // 55–64% overlap interlock!
          const ng=gradAtPx(wx, wy);
          let ntx=-ng.gy, nty=ng.gx;
          const nlen=Math.hypot(ntx, nty);
          if(nlen>0.012){
            ntx/=nlen; nty/=nlen;
            if(ntx*tx + nty*ty < 0){ ntx=-ntx; nty=-nty; }
            tx=tx*0.64 + ntx*0.36;
            ty=ty*0.64 + nty*0.36;
            const tl=Math.hypot(tx,ty)||1; tx/=tl; ty/=tl;
          }
          const wob=(pr()-0.5)*0.24;
          const ca=Math.cos(wob), sa=Math.sin(wob);
          const rx=tx*ca - ty*sa, ry=tx*sa + ty*ca;
          tx=rx; ty=ry;
          const nx=wx + tx*step, ny=wy + ty*step;
          if(nx<36 || nx>W-36 || ny<36 || ny>H-36) break;
          const nh=hNormAtPx(nx, ny);
          if(nh<0.36) break;
          if(nearRoad(nx, ny, passClearance)){
            wx=nx; wy=ny;
            continue;
          }
          const env=Math.max(0.74, (1.12 + pr()*0.22) - stepIdx*0.048);
          const placed=placePeakAndSpurs(nx, ny, nh, env, stepIdx%2===0);
          if(!placed){
            const lx=nx - ty*step*0.45, ly=ny + tx*step*0.45;
            const lh=hNormAtPx(lx, ly);
            if(lh>=0.36 && !nearRoad(lx,ly,passClearance)){
              const alt=placePeakAndSpurs(lx, ly, lh, env, false);
              if(alt){ wx=alt.x; wy=alt.y; prevSz=alt.sz; pts.push({x:alt.x,y:alt.y,hNorm:lh}); continue; }
            }
            if(nearAny(placedPeaks, nx, ny, coreMinGap*1.15) && stepIdx>1) break;
            wx=nx; wy=ny;
            continue;
          }
          wx=placed.x; wy=placed.y; prevSz=placed.sz;
          pts.push({ x:placed.x, y:placed.y, hNorm:nh });
        }
        return pts;
      };
      spineBack.push(...walkDir(-1).reverse());
      spineFwd.push(...walkDir(1));
      const fullSpine=[...spineBack, { x:head.x, y:head.y, hNorm:head.hNorm }, ...spineFwd];
      if(fullSpine.length>=2){
        ridgeSpines.push(fullSpine);
        ridgeAnchors.push({ x:head.x, y:head.y, hNorm:head.hNorm, spine:fullSpine });
      }
    }
    ridgeSpines.sort((a,b)=>b.length-a.length);
    ridgeAnchors.sort((a,b)=>((b.spine?b.spine.length:0)-((a.spine?a.spine.length:0))) || (b.hNorm-a.hNorm));

    // 1b) Outer foothills (rl_spur_scree / rl_spur_knoll) & sweeping rolling hill arcs (Crescent Hills / Lomas de Eldor!)
    hillCandidates.sort((a,b)=>b.score-a.score);
    const maxHills = presetKey === 'continental' ? 72 : 58;
    const hillClear = Math.max(20, Math.round(basePeakSz * 0.62));
    for(let i=0; i<hillCandidates.length && placedHills.length<maxHills; i++){
      const c=hillCandidates[i];
      const cx=c.gx/GW*W + (pr()-0.5)*14, cy=c.gy/GH*H + (pr()-0.5)*10;
      if(nearRoad(cx, cy, 18)) continue;
      if(nearSettlement(cx, cy, 38*sm*mScale)) continue;
      if(nearAny(placedPeaks, cx, cy, hillClear)) continue;
      if(nearAny(placedHills, cx, cy, Math.max(22, basePeakSz*0.64))) continue;
      const sz=Math.max(24, Math.round((36 + pr()*14)*sm*mScale));
      if(!fitsOnLand(cx, cy, sz*0.55)) continue;
      const ci=cellAtPx(cx, cy);
      const tone=biomeToneForCell(ci);
      const isFoothill=(c.hNorm>=0.34 && nearAny(placedPeaks, cx, cy, basePeakSz*1.35));
      const kind=isFoothill ? pickVariant(SPUR_OUTER_POOL, spurState) : pickVariant(HILL_POOL, hillState);
      placedHills.push({ x:cx, y:cy });
      S.objects.push(newObj({
        type:kind, x:cx, y:cy, size:sz,
        rot:(pr()-0.5)*5, flip:false, band:defaultBandFor(kind),
        meta:{ biomeTone:tone, mirror:pr()<0.45 }
      }));
    }

    // 1c) Depressions, gorges, plateaus & escarpments (Eldoria/Aldara geological variety!)
    if(LW.flow && LW.rivers && LW.rivers.length){
      let gorgesPlaced=0;
      for(let ri=0; ri<LW.rivers.length && gorgesPlaced<4; ri++){
        const rv=LW.rivers[ri];
        for(let i=3; i<rv.length-3 && gorgesPlaced<4; i+=4){
          const gx=clampG(Math.round(rv[i][0]),1,GW-2), gy=clampG(Math.round(rv[i][1]),1,GH-2);
          const ci=lwIdx(gx,gy);
          const flow=LW.flow[ci]||0;
          const hN=hNormAtGrid(gx,gy);
          if(flow<18 || hN<0.16) continue;
          const px=gx/GW*W, py=gy/GH*H;
          const gr=gradAtPx(px,py);
          if(gr.mag<0.055) continue;
          if(nearSettlement(px,py,44*sm*mScale) || nearAny(placedLandforms,px,py,96*sm*mScale)) continue;
          const p0=rv[Math.max(0,i-2)], p1=rv[Math.min(rv.length-1,i+2)];
          const ang=Math.atan2((p1[1]-p0[1])/GH*H, (p1[0]-p0[0])/GW*W)*180/Math.PI;
          const rot=clampG(Math.round(((ang%180)+180)%180 > 90 ? ((ang%180)+180)%180 - 180 : ((ang%180)+180)%180),-38,38);
          const sz=Math.max(30, Math.round((46 + pr()*12)*sm*mScale));
          if(!fitsOnLand(px,py,sz*0.62)) continue;
          placedLandforms.push({x:px,y:py});
          gorgesPlaced++;
          S.objects.push(newObj({
            type:'rl_canyon_gorge', x:px, y:py, size:sz, rot, flip:false,
            band:defaultBandFor('rl_canyon_gorge'), meta:{ biomeTone:biomeToneForCell(ci), mirror:pr()<0.45 }
          }));
        }
      }
    }
    plateauCandidates.sort((a,b)=>b.drop-a.drop);
    let plateausPlaced=0;
    for(let i=0; i<plateauCandidates.length && plateausPlaced<5; i++){
      const c=plateauCandidates[i];
      const px=c.gx/GW*W, py=c.gy/GH*H;
      if(nearSettlement(px,py,48*sm*mScale) || nearRoad(px,py,22)) continue;
      if(nearAny(placedPeaks,px,py,basePeakSz*0.85) || nearAny(placedLandforms,px,py,96*sm*mScale)) continue;
      const sz=Math.max(30, Math.round((44 + pr()*14)*sm*mScale));
      if(!fitsOnLand(px,py,sz*0.62)) continue;
      const ci=cellAtPx(px,py);
      const isArid=(c.b===7||c.b===8);
      const kind=(isArid ? pr()<0.65 : pr()<0.42) ? 'rl_plateau_mesa' : 'rl_cliff_escarpment';
      placedLandforms.push({x:px,y:py});
      plateausPlaced++;
      S.objects.push(newObj({
        type:kind, x:px, y:py, size:sz, rot:(pr()-0.5)*5, flip:false,
        band:defaultBandFor(kind), meta:{ biomeTone:biomeToneForCell(ci), mirror:pr()<0.45 }
      }));
    }
    basinCandidates.sort((a,b)=>b.conc-a.conc);
    let basinsPlaced=0;
    for(let i=0; i<basinCandidates.length && basinsPlaced<3; i++){
      const c=basinCandidates[i];
      const px=c.gx/GW*W, py=c.gy/GH*H;
      if(nearSettlement(px,py,44*sm*mScale) || nearRoad(px,py,22)) continue;
      if(nearAny(placedPeaks,px,py,basePeakSz*0.88) || nearAny(placedLandforms,px,py,96*sm*mScale)) continue;
      const sz=Math.max(28, Math.round((42 + pr()*12)*sm*mScale));
      if(!fitsOnLand(px,py,sz*0.60)) continue;
      const ci=cellAtPx(px,py);
      placedLandforms.push({x:px,y:py});
      basinsPlaced++;
      S.objects.push(newObj({
        type:'rl_basin_hollow', x:px, y:py, size:sz, rot:(pr()-0.5)*8, flip:false,
        band:defaultBandFor('rl_basin_hollow'), meta:{ biomeTone:biomeToneForCell(ci), mirror:pr()<0.45 }
      }));
    }

    // 2) Dense moisture- & rain-shadow-guided organic forest canopies
    const fScale = presetKey === 'continental' ? 0.68 : (presetKey === 'engraved' ? 0.84 : 0.96);
    const forestGap = Math.max(15, Math.round((presetKey === 'continental' ? 17 : 20) * sm));
    const maxTrees = presetKey === 'continental' ? 270 : (presetKey === 'illustrated' ? 235 : 195);
    const wetCandidates=[];
    for(let gy=3; gy<GH-3; gy+=3){
      for(let gx=3; gx<GW-3; gx+=3){
        const ci=lwIdx(gx,gy);
        if(LW.height[ci]<=LW.seaLevel || (LW.lake && LW.lake[ci])) continue;
        const b=LW.biome[ci];
        const precip = LW.precip ? LW.precip[ci] : 600;
        const flow = LW.flow ? LW.flow[ci] : 0;
        const hNorm=(LW.height[ci]-LW.seaLevel)/hSpan;
        // Favor wet windward slopes & river valleys; leave dry rain-shadow steppes/deserts open
        if((b===4 || b===5 || b===9 || (b===6 && precip>540 && flow>12)) && hNorm < 0.56){
          const score = precip + flow * 4 + pr() * 140;
          wetCandidates.push({ gx, gy, b, score, precip });
        }
      }
    }
    wetCandidates.sort((a,b)=>b.score-a.score);
    for(let i=0; i<wetCandidates.length && placedForest.length<maxTrees; i++){
      const c=wetCandidates[i];
      const cx=c.gx/GW*W + (pr()-0.5)*14, cy=c.gy/GH*H + (pr()-0.5)*10;
      if(nearSettlement(cx, cy, 34*sm*fScale)) continue;
      if(nearRoad(cx, cy, 16)) continue;
      if(nearAny(placedPeaks, cx, cy, 24*sm*mScale)) continue;
      if(nearAny(placedForest, cx, cy, forestGap)) continue;
      const isEdge = pr() < 0.34;
      const kind = c.b===9 ? 'png:jungle' : (c.b===4 ? 'png:pine' : (isEdge ? 'png:tree' : 'png:forest'));
      const sz = Math.max(15, Math.round(((isEdge ? 22 : 31) + pr()*10) * sm * fScale));
      if(!fitsOnLand(cx, cy, sz * 0.8)) continue;
      placedForest.push({ x:cx, y:cy, b:c.b });
      if(placedForest.length % 18 === 0) forestAnchors.push({ x:cx, y:cy, b:c.b });
      S.objects.push(newObj({
        type:kind, x:cx, y:cy, size:sz,
        rot:(pr()-0.5)*6, flip:pr()<0.5, band:defaultBandFor(kind)
      }));
    }

    // 3) Biome accents: glaciers (1), desert dunes/cacti (7), swamps (10, 11)
    let accents=0;
    for(let tries=0; tries<240 && accents<20; tries++){
      const gx=4+Math.floor(pr()*(GW-8)), gy=4+Math.floor(pr()*(GH-8));
      const ci=lwIdx(gx,gy);
      if(LW.height[ci]<=LW.seaLevel || (LW.lake && LW.lake[ci])) continue;
      const b=LW.biome[ci];
      let kind=null, baseSz=38;
      if(b===1){ kind='png:glacier'; baseSz=44+pr()*12; }
      else if(b===7){ kind=pr()<0.68?'png:dunes':'png:cactus'; baseSz=kind==='png:dunes'?40+pr()*12:20+pr()*8; }
      else if(b===10||b===11){ kind='png:swamp'; baseSz=34+pr()*10; }
      if(!kind) continue;
      const px=gx/GW*W, py=gy/GH*H;
      const sz=Math.max(16, Math.round(baseSz * sm * fScale));
      if(!fitsOnLand(px,py,sz) || nearSettlement(px,py,38*sm) || nearAny(placedPeaks,px,py,28*sm)) continue;
      placedPeaks.push({x:px, y:py});
      accents++;
      S.objects.push(newObj({
        type:kind, x:px, y:py, size:sz,
        rot:(pr()-0.5)*6, flip:pr()<0.5, band:defaultBandFor(kind)
      }));
    }
  }

  // Life at sea: ships on open water with generous frame/UI margins so sails are never clipped
  {
    const shipPr = mulberry32(((cfg.seed||42) ^ 0x9e3779b9) >>> 0);
    const padX = 68, padY = 64;
    const shipReserved = [];
    if(S.showLegend) shipReserved.push({ x0: 0, y0: H * 0.40, x1: 270, y1: H });
    if(S.showScale) shipReserved.push({ x0: 0, y0: H - 118, x1: 540, y1: H });
    if(preset && preset.bannerPos === 'bottom-right') shipReserved.push({ x0: W - 490, y0: H - 170, x1: W, y1: H });
    else if(preset && preset.bannerPos === 'top-left') shipReserved.push({ x0: 0, y0: 0, x1: 450, y1: 150 });
    else if(preset && preset.bannerPos === 'bottom-center') shipReserved.push({ x0: W * 0.34, y0: H - 150, x1: W * 0.66, y1: H });
    if(preset && preset.compassPos && presetKey !== 'engraved'){
      const cx0 = preset.compassPos.x * W, cy0 = preset.compassPos.y * H, cr = (preset.compassPos.r || 0.068) * W + 44;
      shipReserved.push({ x0: cx0 - cr, y0: cy0 - cr, x1: cx0 + cr, y1: cy0 + cr });
    }
    const hitsShipRes = (px, py, pad) =>
      shipReserved.some(rc => (px + pad > rc.x0 && px - pad < rc.x1 && py + pad > rc.y0 && py - pad < rc.y1));
    const ships=[];
    const want=3+Math.floor(shipPr()*3);
    for(let i=0;i<GN && ships.length<want;i++){
      const cell=Math.floor(shipPr()*GN);
      if(LW.height[cell]>LW.seaLevel) continue;
      const sd=LW.seaDist[cell];
      if(sd<3 || sd>40) continue;
      const x=cell%GW, y=(cell/GW)|0;
      const px=x/GW*W, py=y/GH*H;
      if(px < padX || px > W - padX || py < padY || py > H - padY) continue;
      if(hitsShipRes(px, py, 32)) continue;
      if(ships.some(s=>Math.abs(s.x-x)+Math.abs(s.y-y)<16)) continue;
      ships.push({x,y});
    }
    for(const s of ships){
      const sz = Math.max(28, Math.round((44+shipPr()*14)*sm*sizeScale));
      const sx = Math.max(padX, Math.min(W - padX, s.x/GW*W));
      const sy = Math.max(padY, Math.min(H - padY, s.y/GH*H));
      S.objects.push(newObj({
        type:'png:ship', x:sx, y:sy, size:sz,
        rot:(shipPr()-.5)*20, flip:shipPr()<.5, band: defaultBandFor('ship')
      }));
    }
  }
  S.objects.sort((a,b)=>(a.y+(a.size||0)*0.25)-(b.y+(b.size||0)*0.25));

  // Land-safe Chaikin curve smoothing (keeps start/end fixed and prevents roads from cutting into water)
  const isLandPxSim = (px, py) => {
    const gx = Math.max(0, Math.min(GW - 1, Math.round(px / W * GW)));
    const gy = Math.max(0, Math.min(GH - 1, Math.round(py / H * GH)));
    return LW.height[lwIdx(gx, gy)] > LW.seaLevel;
  };
  const chaikinLandSafe = (pts, passes) => {
    let cur = pts;
    for(let pass = 0; pass < passes; pass++){
      if(cur.length < 3) break;
      const out = [cur[0]];
      for(let i = 0; i < cur.length - 1; i++){
        const a = cur[i], b = cur[i + 1];
        const q = [a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25];
        const r = [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75];
        out.push(isLandPxSim(q[0], q[1]) ? q : a);
        out.push(isLandPxSim(r[0], r[1]) ? r : b);
      }
      out.push(cur[cur.length - 1]);
      cur = out;
    }
    return cur;
  };

  // Roads from the simulation (Chaikin-smoothed for organic winding paths, harmonized with preset roadColor)
  const roadPr = mulberry32(((cfg.seed||42) ^ 0x85ebca6b) >>> 0);
  const roadPaths = (LW.roads||[]).map(rd=>{
    const rawPts=[];
    for(let i=0;i<rd.points.length;i++){
      const [x,y]=rd.points[i];
      if(i>0 && i<rd.points.length-1){
        const [px,py]=rd.points[i-1], [nx,ny]=rd.points[i+1];
        if((x-px)===0&&(nx-x)===0) continue;
        if((y-py)===0&&(ny-y)===0) continue;
      }
      rawPts.push([x/GW*W,y/GH*H]);
    }
    const pts = chaikinLandSafe(rawPts, 2);
    const cls = ROAD_CLASSES[rd.roadClass||'road'];
    return {points:pts, kind:'road', roadClass:rd.roadClass||'road', seed:roadPr()*6.28,
      wobble:preset ? cls.wobble * 0.35 : cls.wobble, color:(preset&&preset.roadColor)||cls.color, width:cls.width, dash:cls.dash};
  });

  // Rivers: REVERSE upstream->downstream so tapered widths widen cleanly toward river mouths!
  const riverPaths = LW.rivers.map(path=>{
    const rev = path.slice().reverse();
    const pts=[];
    for(let i=0;i<rev.length;i++){
      const [x,y]=rev[i];
      if(i>0 && i<rev.length-1){
        const [px,py]=rev[i-1], [nx,ny]=rev[i+1];
        if((x-px)===0 && (nx-x)===0) continue;
        if((y-py)===0 && (ny-y)===0) continue;
      }
      pts.push([x/GW*W,y/GH*H]);
    }
    return {
      points:pts, kind:'river',
      color:(preset&&preset.riverColor)||'#3a7ca5',
      bankColor:(preset&&preset.riverBankColor)||null,
      width:presetKey==='engraved'?2.8:4.0,
      smooth:true, tapered:true, dash:false
    };
  });

  // Automatic ocean sea lanes between coastal ports (strictly water-only!)
  const portList = LW.settlements.filter(s => s.type === 'port');
  let seaLanePaths = generateSeaLanes(portList, LW.seaDist, LW.height, LW.seaLevel, GW, GH);
  if(seaLanePaths.length === 0){
    // Fall back to coastal settlements near ocean when a map has <2 ports or enclosed bay ports
    const nearOcean = (s) => {
      const x0 = Math.max(1, Math.min(GW - 2, Math.round(s.x)));
      const y0 = Math.max(1, Math.min(GH - 2, Math.round(s.y)));
      for(let r = 1; r <= 10; r++){
        for(let dy = -r; dy <= r; dy += r){
          for(let dx = -r; dx <= r; dx += r){
            const nx = x0 + dx, ny = y0 + dy;
            if(nx >= 1 && ny >= 1 && nx < GW - 1 && ny < GH - 1 && LW.height[lwIdx(nx, ny)] <= LW.seaLevel) return true;
          }
        }
      }
      return false;
    };
    const coastalExtra = [];
    for(const s of LW.settlements){
      if(s.type === 'port' || !nearOcean(s)) continue;
      if(portList.concat(coastalExtra).every(o => Math.hypot(o.x - s.x, o.y - s.y) >= 34)){
        coastalExtra.push(s);
        if(coastalExtra.length >= 4) break;
      }
    }
    const anchorPool = portList.concat(coastalExtra);
    if(anchorPool.length >= 2){
      seaLanePaths = generateSeaLanes(anchorPool, LW.seaDist, LW.height, LW.seaLevel, GW, GH);
    }
  }
  if(preset && preset.seaLaneColor){
    seaLanePaths.forEach(sl => { sl.color = preset.seaLaneColor; });
  }

  S.paths = roadPaths.concat(riverPaths, seaLanePaths);
  if(riverPaths.length === 0 && typeof rollRivers === 'function'){
    const extraRivers = rollRivers(cfg.seed || 42, 4);
    if(extraRivers && extraRivers.length){
      extraRivers.forEach(rv => {
        rv.color = (preset && preset.riverColor) || rv.color;
        rv.bankColor = (preset && preset.riverBankColor) || null;
        rv.smooth = true; rv.tapered = true;
      });
      S.paths = S.paths.concat(extraRivers);
    }
  }

  // Coats of arms (skipped in pure monochrome engraved preset for authentic Aram-Qaru ink look)
  if(presetKey !== 'engraved'){
    LW.realms.forEach(rm=>{
      const cap = LW.cultures[rm.id] && LW.cultures[rm.id].capital;
      if(!cap || !rm.heraldry) return;
      S.objects.push(newObj({
        type:'heraldry', heraldry: rm.heraldry, x: cap.x/GW*W, y: cap.y/GH*H + 44,
        size: Math.max(26, Math.round(36 * sm * sizeScale)), rot:0, flip:false, band:'stampHeraldry', realm: rm.name
      }));
    });
  }

  // Compass rose placement tuned to preset — engraved watermark always searches deepest open sea!
  if(typeof compassState==='function'){
    if(preset && preset.compassPos){
      const wantsSeaSearch = (presetKey === 'engraved') || isLandPxSim(preset.compassPos.x * W, preset.compassPos.y * H);
      if(wantsSeaSearch){
        S.compass = Object.assign(compassState(), lwBestOceanCompass(preset.compassPos.r, preset, { seaDist: LW.seaDist, height: LW.height, seaLevel: LW.seaLevel, gw: GW, gh: GH }));
      } else {
        S.compass = Object.assign(compassState(), preset.compassPos);
      }
    } else if(typeof seaSpotForCompass==='function'){
      const compR = scaleCfg.compassR || 0.064;
      S.compass = Object.assign(compassState(), seaSpotForCompass(compR), { r: compR });
    }
    if(!previewOnly && typeof syncCompassUI==='function') syncCompassUI();
  }

  // Cartographic labels including curved mountain, river, forest, and ocean labels
  S.texts = placeLwEditorLabels(scaleCfg, { preset, ridgeAnchors, ridgeSpines, forestAnchors });
  S.routes = [];
  if(previewOnly){
    paintWater(); paintShelf();
    return;
  }
  if(typeof seedLoreFromLivingWorld === 'function') seedLoreFromLivingWorld(LW, GW, GH);
  if(typeof syncFrameUI === 'function') syncFrameUI();
  paintWater(); paintShelf(); render(); pushHistory();
  toast((opts && opts.toastMsg) || t('toast.k.living_world_opened_in_editor_scul'));
}

function placeLwEditorLabels(scaleCfg, opts){
  opts = opts || {};
  const preset = opts.preset || (typeof activeAtlasPreset === 'function' ? activeAtlasPreset() : null);
  const lp = (preset && preset.labelPalette) || {
    realm: INK, city: INK, feature: INK, water: '#24475a',
    halo: 'rgba(239,227,194,0.88)', waterHalo: 'rgba(218,236,242,0.68)'
  };
  const isEngraved = preset && preset.id === 'engraved';
  const texts = [];
  const placed = []; // { x, y, hw, hh }
  const mCv = typeof makeCanvas === 'function' ? makeCanvas(8, 8) : null;
  const mG = mCv ? mCv.getContext('2d') : null;
  const measureBox = (text, size, tracking, font) => {
    const f = font || 'Cinzel, Georgia, serif';
    let w;
    if(mG){
      mG.font = `700 ${size}px ${f}`;
      w = mG.measureText(text).width;
    } else {
      w = text.length * size * 0.68;
    }
    w += Math.max(0, (tracking || 0) * Math.max(0, String(text||'').length - 1));
    // Extra safety margin for Cinzel uppercase & curved arcs
    w *= 1.08;
    return { hw: w / 2, hh: size * 0.64 };
  };
  const fm = typeof frameMetrics === 'function' ? frameMetrics(W, H) : { x0: 44, y0: 44, x1: W - 44, y1: H - 44 };
  const cs = typeof compassState === 'function' ? compassState() : (S.compass || { x: 0.72, y: 0.66, r: 0.064 });
  const compX = cs.x * W, compY = cs.y * H, compR = cs.r * W;
  const shields = S.objects.filter(o => o.band === 'stampHeraldry');
  const ships = S.objects.filter(o => /(?:^|:)ship$/.test(String(o.type || '')));
  const majorStamps = S.objects.filter(o => o.band !== 'stampHeraldry' && /castle|city|town|village|capital|mountain|snowpeak|(?:^|:)ship$/.test(String(o.type || '')));

  // Reserve approximate zones for Legend box and title banner/cartouche so labels stay clear
  const reservedRects = [];
  if(S.showLegend){
    reservedRects.push({ x0: fm.x0, y0: H * 0.42, x1: fm.x0 + 230, y1: fm.y1 });
  }
  if(S.showTitle){
    const titlePos = (S.titleStyle === 'scroll')
      ? ((preset && preset.bannerPos) || 'bottom-right')
      : 'bottom-center';
    if(titlePos === 'bottom-right'){
      reservedRects.push({ x0: fm.x1 - 460, y0: fm.y1 - 150, x1: fm.x1, y1: fm.y1 });
    } else if(titlePos === 'top-left'){
      reservedRects.push({ x0: fm.x0, y0: fm.y0, x1: fm.x0 + 420, y1: fm.y0 + 130 });
    } else if(titlePos === 'bottom-center'){
      reservedRects.push({ x0: W * 0.33, y0: fm.y1 - 145, x1: W * 0.67, y1: fm.y1 });
    }
  }

  const hitsReserved = (x, y, hw, hh) =>
    reservedRects.some(r => (x + hw > r.x0 && x - hw < r.x1 && y + hh > r.y0 && y - hh < r.y1));

  const inFrame = (x, y, hw, hh) =>
    x - hw >= fm.x0 + 22 && x + hw <= fm.x1 - 22 &&
    y - hh >= fm.y0 + 18 && y + hh <= fm.y1 - 18 &&
    !hitsReserved(x, y, hw, hh);

  const overlapsPlaced = (x, y, hw, hh) =>
    placed.some(b => Math.abs(b.x - x) < b.hw + hw + 12 && Math.abs(b.y - y) < b.hh + hh + 8);

  const hitsCompass = (x, y, hw, hh) => {
    if(!S.showCompass) return false;
    const dx = Math.max(0, Math.abs(x - compX) - hw);
    const dy = Math.max(0, Math.abs(y - compY) - hh);
    return Math.hypot(dx, dy) < compR * (isEngraved ? 1.28 : 1.48);
  };

  const hitsShip = (x, y, hw, hh) =>
    ships.some(o => {
      const r = (o.size || 56) * 0.65;
      return Math.abs(o.x - x) < hw + r + 10 && Math.abs(o.y - y) < hh + r + 10;
    });

  const clampToFrame = (x, y, hw, hh) => [
    Math.max(fm.x0 + 24 + hw, Math.min(fm.x1 - 24 - hw, x)),
    Math.max(fm.y0 + 20 + hh, Math.min(fm.y1 - 20 - hh, y))
  ];

  const stampPenalty = (x, y, hw, hh) => {
    let pen = 0;
    for(let i = 0; i < shields.length; i++){
      const o = shields[i], r = (o.size || 38) * 0.62;
      if(Math.abs(o.x - x) < hw + r + 4 && Math.abs(o.y - y) < hh + r + 4) pen += 180;
    }
    for(let i = 0; i < majorStamps.length; i++){
      const o = majorStamps[i], tp = String(o.type || '');
      const isShip = /(?:^|:)ship$/.test(tp);
      const isUrban = /castle|city|town|village|capital/.test(tp);
      const r = (o.size || (isShip ? 56 : 44)) * (isShip ? 0.62 : isUrban ? 0.54 : 0.44);
      const ry = isShip ? r + 6 : (isUrban ? r * 0.90 : r * 0.72);
      if(Math.abs(o.x - x) < hw + r && Math.abs(o.y - y) < hh + ry){
        pen += isShip ? 200 : (isUrban ? 170 : 60);
      }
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
    const samples = [];
    if(cells.length){
      const step = Math.max(1, Math.floor(cells.length / 14));
      for(let i = 0; i < cells.length && samples.length < 14; i += step) samples.push(cells[i]);
    }
    return { rm, cap, capX, capY, cx, cy, area: count, samples };
  }).filter(info => info.cap || info.area > 0);
  realmInfo.sort((a, b) => b.area - a.area);

  const scaleKey = S.mapScale || 'continent';
  const baseRealmSize = scaleKey === 'island' ? (realmInfo.length >= 5 ? 23 : 25)
                      : scaleKey === 'archipelago' ? 26
                      : scaleKey === 'regional' ? 27
                      : scaleKey === 'world' ? 30 : 28;
  const realmSizes = [baseRealmSize, Math.max(19, baseRealmSize - 4), Math.max(17, baseRealmSize - 7)];
  const realmTrack = isEngraved ? 5 : (preset && preset.id === 'illustrated' ? 2.5 : 1.2);

  // 1. Place realm names
  realmInfo.forEach(info => {
    const labelText = isEngraved ? String(info.rm.name).toUpperCase() : info.rm.name;
    let pushX = 0, pushY = -1, minD = Infinity;
    realmInfo.forEach(other => {
      if(other === info) return;
      const d = Math.hypot(info.cx - other.cx, info.cy - other.cy);
      if(d < minD && d > 0.1){ minD = d; pushX = (info.cx - other.cx) / d; pushY = (info.cy - other.cy) / d; }
    });
    const baseAngle = Math.atan2(pushY, pushX);
    const anchorX = info.area > 20 ? info.cx * 0.62 + info.capX * 0.38 : info.capX;
    const anchorY = info.area > 20 ? info.cy * 0.62 + (info.capY - 34) * 0.38 : info.capY - 34;

    let chosen = null;
    for(const sz of realmSizes){
      const { hw, hh } = measureBox(labelText, sz, realmTrack);
      const candidates = [
        [anchorX, anchorY], [info.capX, info.capY - 36], [info.cx, info.cy],
        [anchorX + pushX * 42, anchorY + pushY * 36], ...info.samples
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
        const score = Math.hypot(lx - anchorX, ly - anchorY) + (onOwn ? 0 : (onAnyLand ? 34 : 96)) + stampPenalty(lx, ly, hw, hh);
        if(score < bestScore){ bestScore = score; best = { x: lx, y: ly, hw, hh, size: sz }; }
      }
      if(best){ chosen = best; break; }
    }
    if(chosen){
      placed.push({ x: chosen.x, y: chosen.y, hw: chosen.hw, hh: chosen.hh });
      texts.push({
        text: labelText, x: Math.round(chosen.x), y: Math.round(chosen.y),
        size: chosen.size, font: 'Cinzel, Georgia, serif', color: lp.realm, halo: lp.halo,
        tracking: realmTrack, arc: isEngraved ? 0 : 12, labelKind: 'realm'
      });
    }
  });

  // Helper to keep urban labels anchored strictly on land (prevent floating over open ocean)
  const isLandPx = (x, y) => {
    const gx = Math.max(0, Math.min(GW - 1, Math.floor(x / W * GW)));
    const gy = Math.max(0, Math.min(GH - 1, Math.floor(y / H * GH)));
    return LW.height[lwIdx(gx, gy)] > LW.seaLevel;
  };
  const labelLandFrac = (x, y, hw) => {
    const xs = [x, x - hw * 0.65, x + hw * 0.65, x - hw * 0.3, x + hw * 0.3];
    let on = 0;
    for(let i = 0; i < xs.length; i++){ if(isLandPx(xs[i], y)) on++; }
    return on / xs.length;
  };

  // 2. Place capitals first, then major cities
  const baseCitySize = scaleKey === 'island' ? 16 : scaleKey === 'world' ? 18 : 17;
  const citySizes = [baseCitySize, Math.max(13, baseCitySize - 3)];
  const settlements = LW.settlements
    .filter(s => s.type === 'capital' || s.type === 'city' || s.type === 'port')
    .sort((a, b) => (a.type === 'capital' ? 0 : a.type === 'city' ? 1 : 2) - (b.type === 'capital' ? 0 : b.type === 'city' ? 1 : 2));

  settlements.forEach(s => {
    const sx = s.x / GW * W, sy = s.y / GH * H;
    const isPort = s.type === 'port';
    let chosen = null;
    for(const sz of citySizes){
      const fontSz = isPort ? Math.max(12, sz - 3) : sz;
      const { hw, hh } = measureBox(s.name, fontSz, 0.5);
      const offsets = s.type === 'capital'
        ? [[0, -34], [0, -48], [-(hw + 26), -8], [hw + 26, -8], [-(hw + 24), 18], [hw + 24, 18], [-(hw + 24), -28], [hw + 24, -28], [0, 56], [0, -64], [0, 86]]
        : [[0, 28], [0, -28], [-(hw + 22), 0], [hw + 22, 0], [-(hw + 18), 20], [hw + 18, 20], [-(hw + 18), -20], [hw + 18, -20]];
      const candidates = offsets.map(o => [sx + o[0], sy + o[1]]);
      if(!isPort){
        // Extra inland ring so coastal capitals/cities never get pushed out into the ocean
        const rings = [46, 70, 96];
        for(const r of rings){
          for(let k = 0; k < 12; k++){
            const a = (k * Math.PI * 2) / 12;
            candidates.push([sx + Math.cos(a) * r, sy + Math.sin(a) * r * 0.85]);
          }
        }
      }
      let best = null, bestScore = Infinity;
      for(let i = 0; i < candidates.length; i++){
        const [lx, ly] = clampToFrame(candidates[i][0], candidates[i][1], hw, hh);
        if(!inFrame(lx, ly, hw, hh) || overlapsPlaced(lx, ly, hw, hh) || hitsCompass(lx, ly, hw, hh)) continue;
        let waterPen = 0;
        if(!isPort){
          const centerLand = isLandPx(lx, ly);
          const frac = labelLandFrac(lx, ly, hw);
          waterPen = (centerLand ? 0 : 1200) + (1 - frac) * 520;
        }
        const score = Math.hypot(lx - sx, ly - sy) + (i < offsets.length ? i * 5 : 42) + stampPenalty(lx, ly, hw, hh) + waterPen;
        if(score < bestScore){ bestScore = score; best = { x: lx, y: ly, hw, hh, size: fontSz }; }
      }
      if(best){ chosen = best; break; }
    }
    if(chosen){
      placed.push({ x: chosen.x, y: chosen.y, hw: chosen.hw, hh: chosen.hh });
      texts.push({
        text: s.name, x: Math.round(chosen.x), y: Math.round(chosen.y),
        size: chosen.size, font: 'Georgia, serif',
        color: isPort ? lp.water : lp.city,
        halo: isPort ? (lp.waterHalo || lp.halo) : lp.halo,
        italic: isPort, arc: isPort ? -8 : 0, labelKind: 'city'
      });
    }
  });

  // 3. Curved geographic labels: mountain range, main river, forest, and open seas
  const isPt = (typeof getLang === 'function' && getLang() === 'pt');
  const rngL = mulberry32(7731);
  const pick = arr => arr[Math.floor(rngL() * arr.length)];
  const rangeNames = isPt
    ? ['Serra do Vento Frio', 'Espinha do Norte', 'Picos de Cinza', 'Cordilheira de Ferro']
    : ['Frostspine Range', 'Ironcrest Peaks', 'Ashfall Mountains', 'Highreach Ridge'];
  const riverNames = isPt
    ? ['Rio Claro', 'Rio Eldor', 'Rio Sereno', 'Rio das Águas']
    : ['Silverflow River', 'Eldor River', 'Clearwater River', 'Whispering River'];
  const forestNames = isPt
    ? ['Bosque Sussurrante', 'Floresta Velha', 'Mata Verde', 'Bosque da Bruma']
    : ['Whispering Woods', 'Elderwood', 'Greenreach Forest', 'Mistveil Woods'];
  const seaNames = isPt
    ? ['Mar da Tempestade', 'Oceano do Amanhecer', 'Mar de Âmbar', 'Baía Serena']
    : ['Storm Sea', 'Dawn Ocean', 'Amber Sea', 'Serene Bay'];

  // 3a. Curved mountain range labels following ordered spine polylines (Frostspine/Dawn Range style)
  if(opts.ridgeSpines && opts.ridgeSpines.length){
    let rangesLabeled = 0;
    const usedRangeNames = new Set();
    const rOffset = Math.floor(rngL() * rangeNames.length);
    const polyLength = (poly) => {
      let len = 0;
      for(let i = 0; i < poly.length - 1; i++) len += Math.hypot(poly[i+1][0] - poly[i][0], poly[i+1][1] - poly[i][1]);
      return len;
    };
    const extendCurveToLen = (poly, targetLen) => {
      let out = poly.map(p => [p[0], p[1]]);
      let curLen = polyLength(out);
      if(curLen >= targetLen || out.length < 2) return out;
      const pad = (targetLen - curLen) * 0.5;
      // Start tangent (pointing backwards from p0 -> p1)
      let sdx = out[0][0] - out[1][0], sdy = out[0][1] - out[1][1];
      let sl = Math.hypot(sdx, sdy) || 1;
      sdx /= sl; sdy /= sl;
      // End tangent (pointing forwards from p_{n-2} -> p_{n-1})
      const n = out.length;
      let edx = out[n-1][0] - out[n-2][0], edy = out[n-1][1] - out[n-2][1];
      let el = Math.hypot(edx, edy) || 1;
      edx /= el; edy /= el;
      const clampX = (x) => Math.max(fm.x0 + 26, Math.min(fm.x1 - 26, x));
      const clampY = (y) => Math.max(fm.y0 + 22, Math.min(fm.y1 - 22, y));
      const pStart = [clampX(out[0][0] + sdx * pad), clampY(out[0][1] + sdy * pad)];
      const pEnd = [clampX(out[n-1][0] + edx * pad), clampY(out[n-1][1] + edy * pad)];
      out.unshift(pStart);
      out.push(pEnd);
      // Guarantee left-to-right orientation after extension
      if(out[0][0] > out[out.length - 1][0]) out.reverse();
      return out.map(p => [Math.round(p[0]), Math.round(p[1])]);
    };
    const urbanObjs = S.objects.filter(o => /castle|city|town|capital/.test(String(o.type || '')));
    const curveClear = (curve, hh) => {
      const p0 = curve[0], pM = curve[Math.floor(curve.length / 2)], p1 = curve[curve.length - 1];
      const checks = [p0, pM, p1];
      for(let k = 0; k < checks.length; k++){
        const [cx, cy] = checks[k];
        if(!inFrame(cx, cy, 18, hh)) return false;
        if(hitsCompass(cx, cy, 18, hh)) return false;
        if(overlapsPlaced(cx, cy, 20, hh)) return false;
      }
      // Avoid parking curved range letters directly across castle/city roofs
      let hitsUrban = 0;
      for(let u = 0; u < urbanObjs.length; u++){
        const uo = urbanObjs[u];
        const ur = (uo.size || 44) * 0.50;
        for(let ci = 0; ci < curve.length; ci++){
          if(Math.hypot(curve[ci][0] - uo.x, curve[ci][1] - uo.y) < ur + hh){ hitsUrban++; break; }
        }
      }
      return hitsUrban < 2;
    };
    for(let si = 0; si < opts.ridgeSpines.length && rangesLabeled < 2; si++){
      const sp = opts.ridgeSpines[si];
      if(!sp || sp.length < 3) continue;
      // Pick up to 9 evenly sampled points along the spine segment for generous length
      let pts = sp.map(p => [p.x, p.y]);
      if(pts.length > 9){
        const start = Math.max(0, Math.floor((pts.length - 9) * 0.5));
        pts = pts.slice(start, start + 9);
      }
      // Ensure left-to-right orientation so curved text is never upside down
      if(pts[0][0] > pts[pts.length - 1][0]) pts.reverse();
      // Gently lift label slightly north (-16px) so it arches crisply above the ridge crest
      let curve = pts.map(([x, y]) => [Math.round(x), Math.round(y - 16)]);
      let rText = rangeNames[(rOffset + rangesLabeled) % rangeNames.length];
      if(usedRangeNames.has(rText)){
        rText = rangeNames.find(n => !usedRangeNames.has(n)) || rText;
      }
      const lbl = isEngraved ? rText.toUpperCase() : rText;
      const track = isEngraved ? 2.4 : 1.8;
      const { hw, hh } = measureBox(lbl, 16, track, 'Georgia, serif');
      const totalW = hw * 2;
      if(polyLength(curve) < totalW * 1.04){
        curve = extendCurveToLen(curve, totalW * 1.08);
      }
      const midPt = curve[Math.floor(curve.length / 2)];
      if(curveClear(curve, hh)){
        usedRangeNames.add(rText);
        placed.push({ x: midPt[0], y: midPt[1], hw: hw * 0.68, hh });
        texts.push({
          text: lbl, x: midPt[0], y: midPt[1], size: 16, font: 'Georgia, serif',
          color: lp.feature, halo: lp.halo, italic: !isEngraved,
          tracking: track, curve, alpha: 0.90, labelKind: 'feature'
        });
        rangesLabeled++;
      }
    }
  } else if(opts.ridgeAnchors && opts.ridgeAnchors.length >= 2){
    const r = opts.ridgeAnchors[0];
    const rText = pick(rangeNames);
    const { hw, hh } = measureBox(rText, 17, 2.5);
    if(inFrame(r.x, r.y, hw, hh) && !overlapsPlaced(r.x, r.y, hw * 0.8, hh) && !hitsCompass(r.x, r.y, hw, hh)){
      placed.push({ x: r.x, y: r.y, hw: hw * 0.8, hh });
      texts.push({
        text: isEngraved ? rText.toUpperCase() : rText,
        x: Math.round(r.x), y: Math.round(r.y), size: 17, font: 'Georgia, serif',
        color: lp.feature, halo: lp.halo, italic: !isEngraved, tracking: isEngraved ? 3.0 : 2.0,
        arc: 18, alpha: 0.90, labelKind: 'feature'
      });
    }
  }
  // 3b. Curved river label following the longest river polyline
  if(LW.rivers && LW.rivers.length){
    const longest = LW.rivers.slice().sort((a, b) => b.length - a.length)[0];
    if(longest && longest.length >= 16){
      const midIdx = Math.floor(longest.length * 0.5);
      const start = Math.max(0, midIdx - 6), end = Math.min(longest.length - 1, midIdx + 6);
      const curve = [];
      for(let i = start; i <= end; i += 2){
        curve.push([longest[i][0] / GW * W, longest[i][1] / GH * H]);
      }
      if(curve.length >= 3){
        const midPt = curve[Math.floor(curve.length / 2)];
        const rvName = pick(riverNames);
        const { hw, hh } = measureBox(rvName, 14, 1.5);
        if(inFrame(midPt[0], midPt[1], hw * 0.7, hh) && !overlapsPlaced(midPt[0], midPt[1], hw * 0.65, hh)){
          placed.push({ x: midPt[0], y: midPt[1], hw: hw * 0.65, hh });
          texts.push({
            text: rvName, x: Math.round(midPt[0]), y: Math.round(midPt[1]),
            size: 14, font: 'Georgia, serif', color: lp.water, halo: lp.waterHalo || lp.halo,
            italic: true, tracking: 1.5, curve, alpha: 0.92, labelKind: 'water'
          });
        }
      }
    }
  }
  // 3c. Curved forest label
  if(opts.forestAnchors && opts.forestAnchors.length){
    const fa = opts.forestAnchors[0];
    const fn = pick(forestNames);
    const { hw, hh } = measureBox(fn, 15, 1.8);
    if(inFrame(fa.x, fa.y, hw, hh) && !overlapsPlaced(fa.x, fa.y, hw * 0.75, hh) && !hitsCompass(fa.x, fa.y, hw, hh)){
      placed.push({ x: fa.x, y: fa.y, hw: hw * 0.75, hh });
      texts.push({
        text: isEngraved ? fn.toUpperCase() : fn,
        x: Math.round(fa.x), y: Math.round(fa.y), size: 15, font: 'Georgia, serif',
        color: lp.feature, halo: lp.halo, italic: !isEngraved, tracking: 1.8,
        arc: 14, alpha: 0.88, labelKind: 'feature'
      });
    }
  }
  // 3d. Open-sea curved ocean names
  if(LW.seaDist){
    let seaPlaced = 0;
    const usedSeaNames = new Set();
    const sOffset = Math.floor(rngL() * seaNames.length);
    for(let tries = 0; tries < 220 && seaPlaced < 2; tries++){
      const gx = 16 + Math.floor(rngL() * (GW - 32));
      const gy = 14 + Math.floor(rngL() * (GH - 28));
      const sd = LW.seaDist[lwIdx(gx, gy)];
      if(sd < 12) continue;
      const sx = gx / GW * W, sy = gy / GH * H;
      let sName = seaNames[(sOffset + seaPlaced) % seaNames.length];
      if(usedSeaNames.has(sName)) sName = seaNames.find(n => !usedSeaNames.has(n)) || sName;
      const lbl = isEngraved ? sName.toUpperCase() : sName;
      const { hw, hh } = measureBox(lbl, 19, 3.2);
      if(!inFrame(sx, sy, hw, hh) || overlapsPlaced(sx, sy, hw + 20, hh + 20) || hitsCompass(sx, sy, hw, hh) || hitsShip(sx, sy, hw, hh)) continue;
      usedSeaNames.add(sName);
      placed.push({ x: sx, y: sy, hw: hw + 10, hh: hh + 10 });
      texts.push({
        text: lbl, x: Math.round(sx), y: Math.round(sy), size: 19, font: 'Cinzel, Georgia, serif',
        color: lp.water, halo: lp.waterHalo || lp.halo, italic: !isEngraved,
        tracking: 3.4, arc: seaPlaced === 0 ? 14 : -12, alpha: 0.82, labelKind: 'water'
      });
      seaPlaced++;
    }
  }

  return texts;
}
function openLivingWorld(){
  // Same reason as openEditor: a plate finishing behind this screen would reset
  // the canvases the generator is about to write into.
  document.getElementById('dashboard').style.display='none';
  if(typeof ensureCanvasFonts === 'function') ensureCanvasFonts();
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
  const apEl = document.getElementById('lwAtlasPreset');
  if(apEl) apEl.addEventListener('change', e=>{
    const v = e.target.value;
    if(v === 'atlas_biomes'){
      const bd = document.getElementById('lwShowBorders'); if(bd) bd.checked = true;
    } else if(v === 'engraved'){
      const lg = document.getElementById('lwShowLegend'); if(lg) lg.checked = true;
    }
    if(LW.height && LW.height.length){ LW.view = 'final'; lwBuildStageList(); lwBuildTabs(); lwRenderView(); }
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
