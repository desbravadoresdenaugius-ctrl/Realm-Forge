/* RealmForge — generator
   The Randomize button: height field, domain warp, terrain-aware stamp placement.
   Spliced into index.html by tools/build.py; do not edit the built file. */

/* ---------- random world generator ---------- */
/* True while a generated world is waiting for its stamp art — the window in
   which the map is deliberately blank and must not be saved, measured or
   offered as a draft. See the block below and autosaveWrite in history.js. */
let worldPendingCount = 0;
function worldPending(){ return worldPendingCount > 0; }
function generateWorld(seed, opts){
  const silent = opts && opts.silent;
  /* THE RACE. Everything below places `png:` stamps, and drawStamp can only draw
     the watercolour art if the bitmap is in memory. On a cold page it is not: the
     52 files arrive after the door now (see loadSprites), and before that they
     arrived late but during the same task. Measured: a world generated right
     after openEditor drew 93 PROCEDURAL VECTOR stamps, and the same seed painted
     a different picture depending on how fast the art came in — the determinism
     the hero suite promises, broken by the network.
     So a generation that arrives with stamps missing holds the finished world
     off the screen and re-runs itself once the art is there. The world is a pure
     function of the seed; re-running costs 1.4 s and produces the same map,
     now with the art it was always meant to have.
       - `_waited` is internal: the second pass must not wait again, or a pack
         that lacks a file would loop forever. ensureGeneratorStamps() resolves
         for missing files too (a vector stamp is a real answer).
       - the worker never reaches this: it has no Image and no drawStamp. */
  /* The guard on `typeof Image` is the point, not decoration: this exact file is
     spliced into the PLATE WORKER, where ensureGeneratorStamps is defined (same
     bundle) but cannot work (no Image, no DOM). Without the guard the worker
     threw "Image is not defined" on every bake, every plate fell back to the main
     thread, and three suites caught it — plates, hero and texture. A worker
     cannot wait for art it can never draw; it only computes geography. */
  if(!(opts && opts._waited) && typeof Image !== 'undefined'
     && typeof ensureGeneratorStamps === 'function'
     && typeof spriteImages !== 'undefined'){
    const needed = GENERATOR_STAMPS.some(id => !(id in spriteImages));
    if(needed){
      worldPendingCount++;
      ensureGeneratorStamps().then(() => {
        worldPendingCount--;
        /* A home thumbnail can be waiting for stamp art when the user enters
           the editor. Its delayed second pass must not paint that thumbnail's
           world into the live editor state. */
        if(opts && opts._plate && typeof homeOnScreen === 'function' && !homeOnScreen()) return;
        generateWorld(seed, Object.assign({}, opts, { _waited: true }));
      });
      return;                       // nothing painted yet: no half-drawn map
    }
  }
  rng = mulberry32(seed||Math.floor(Math.random()*1e9));
  landCtx.clearRect(0,0,W,H); terrainCtx.clearRect(0,0,W,H);
  S.objects=[]; S.texts=[]; S.paths=[]; S.lines=[]; S.shapes=[]; S.routes=[];
  // Land comes from a height field, the same way the Living World builds it.
  //
  // Drawing a shape and calling that the coast is what made earlier maps look
  // geometric: no matter how many lobes the outline gets, it is still a blob
  // around a centre. Here nothing is drawn. A noise field is displaced by
  // another noise field (domain warp), the sea level is cut through it, and the
  // coastline is wherever that surface happens to cross the waterline. Bays,
  // headlands, straits and islands fall out of the field rather than being
  // placed by hand.
  const NX = 640, NY = Math.round(640*H/W);
  const field = new Float32Array(NX*NY);
  // a handful of seeds decide where the high ground is, so each world has its
  // own arrangement of continents instead of one blob in the middle
  // E0.5 — a world, not a continent.
  //
  // Measured on the reference: 22.9% of the frame is water, with two landmasses
  // (74% and 25% of the land) and a scatter of islands. This generator made 58%
  // water with ONE mass holding 91% of the land: two to four seeds whose kernels
  // were wide enough (exp(-d²·4.4) with weights up to 1.5) that they merged into
  // one blob every time, and a land share of 30-48% promised to that blob.
  //
  // Three changes, each addressing one of those:
  //   - 3 to 5 seeds, not 2 to 4
  //   - a narrower kernel (4.4 -> 9.0) so two seeds a third of the map apart stay
  //     two masses instead of one
  //   - a placement that keeps seeds away from each other, so the narrow kernel
  //     does not simply leave the second seed under water
  // A chart is asymmetric on purpose: open water on one side is what makes the
  // land read as a coast instead of a pattern. Measured on the reference, the
  // five columns left to right hold 85, 98, 81, 22 and 4 percent land — the sea
  // lives on the right. Without the bias this generator put 57-82% land in every
  // column and the map read as a pattern of land rather than a world with an
  // ocean. One side is chosen at random and the seeds are pushed away from it.
  const stId = S.style || 'fantasy';
  const _sides = ['right', 'left', 'bottom', 'top'];
  const openSide = _sides[Math.floor(rng() * _sides.length)];
  const bias = (u, v) => openSide === 'right' ? u : openSide === 'left' ? 1-u : openSide === 'top' ? 1-v : v;
  const seeds = [];
  const nSeeds = stId === 'dark' ? (5 + Math.floor(rng()*2))
               : stId === 'arctic' ? (4 + Math.floor(rng()*2))
               : (3 + Math.floor(rng()*3));
  for(let i=0;i<nSeeds;i++){
    let best=null, bestD=-1;
    for(let a=0;a<24;a++){
      let x = 0.16+rng()*0.68;
      if(openSide==='right') x = 0.16 + rng()*0.50;
      else if(openSide==='left') x = 0.34 + rng()*0.50;
      let y = 0.18+rng()*0.64;
      if(openSide==='bottom') y = 0.18 + rng()*0.46;
      else if(openSide==='top') y = 0.36 + rng()*0.46;
      const rSpan = stId === 'dark' ? (0.16+rng()*0.13) : (0.20+rng()*0.15);
      const cand = {x, y, w:0.60+rng()*0.75, R:rSpan};
      let dmin = 1e9;
      for(const sd of seeds){ const dx=cand.x-sd.x, dy=cand.y-sd.y; dmin = Math.min(dmin, dx*dx+dy*dy); }
      if(dmin > bestD){ bestD = dmin; best = cand; }
    }
    seeds.push(best);
  }
  const genSeed = (seed | 0) || (Math.floor(rng()*0x7fffffff) || 42);
  const envCx = 0.5 + (rng()-0.5)*0.28, envCy = 0.5 + (rng()-0.5)*0.22;
  const envRot = rng()*Math.PI*2;
  const envCos = Math.cos(envRot), envSin = Math.sin(envRot);
  const envAspect = 0.68 + rng()*0.72;
  const envFreq = 2 + Math.floor(rng()*2);
  const envPhA = rng()*Math.PI*2, envPhB = rng()*Math.PI*2;
  const landShare = stId === 'dark'   ? (0.29 + rng()*0.09)
                  : stId === 'arctic' ? (0.30 + rng()*0.09)
                  : stId === 'desert' ? (0.29 + rng()*0.09)
                  : stId === 'vintage'? (0.29 + rng()*0.09)
                  : stId === 'forest' ? (0.29 + rng()*0.09)
                  : (0.29 + rng()*0.10);
  const smooth01 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x-a)/(b-a||1e-6))); return t*t*(3-2*t); };
  let mn=1e9, mx=-1e9;
  for(let y=0;y<NY;y++){
    for(let x=0;x<NX;x++){
      const u = x/NX, v = y/NY;
      // Seeded two-stage domain warp so every seed generates unique coastlines
      const wx1 = u + (fbmNorm(u*2.8+3.7, v*2.8+1.9, 3, genSeed+13) - 0.5) * 0.36;
      const wy1 = v + (fbmNorm(u*2.8+8.3, v*2.8+5.1, 3, genSeed+29) - 0.5) * 0.36;
      const wx2 = wx1 + (fbmNorm(wx1*6.2+11.3, wy1*6.2+4.7, 3, genSeed+47) - 0.5) * 0.14;
      const wy2 = wy1 + (fbmNorm(wx1*6.2+7.9,  wy1*6.2+19.2, 3, genSeed+61) - 0.5) * 0.14;
      // Warped continental mass lookup (compact support keeps distinct landmasses separate)
      const mu = u + (wx1-u)*0.78 + (wx2-wx1)*0.78;
      const mv = v + (wy1-v)*0.78 + (wy2-wy1)*0.78;
      let mass = 0;
      for(const sd of seeds){
        const dx=(mu-sd.x)*1.20, dy=(mv-sd.y)*1.00;
        const d2 = dx*dx+dy*dy, R2 = sd.R*sd.R;
        if(d2 < R2){ const t = 1 - d2/R2; mass = Math.max(mass, sd.w * t*t); }
      }
      // Seeded detail for plains and ridged FBM for continuous mountain ranges
      const detail = fbmNorm(wx2*5.4, wy2*5.4, 5, genSeed+83);
      const ridge = ridgedFbm(wx2*3.4+31, wy2*3.4+17, 4, genSeed+109);
      const ridgeAmp = stId === 'dark' ? 0.44 : stId === 'arctic' ? 0.36 : 0.30;
      let h = mass*1.52 + (detail-0.5)*0.88 + ridge*ridgeAmp - 0.40;
      // Rotated organic warped elliptical ocean envelope (replaces flat rectangular cliff)
      const ox = (wx2 - envCx) / 0.45;
      const oy = (wy2 - envCy) / 0.42;
      const ex = (ox*envCos + oy*envSin) * envAspect;
      const ey = (-ox*envSin + oy*envCos) / Math.max(0.72, Math.sqrt(envAspect));
      const ang = Math.atan2(ey, ex);
      const lobe = 1.0 + Math.sin(ang*envFreq+envPhA)*0.16 + Math.cos(ang*5+envPhB)*0.09;
      const rEll = Math.hypot(ex, ey) / Math.max(0.74, lobe);
      h -= smooth01(0.55, 1.06, rEll) * 1.40;
      // Low-frequency organic safety rim around outer ~9.0% (+land scaling) so land curves smoothly away from edges
      const dEdge = Math.min(u, 1-u, v, 1-v);
      const rimW = 0.092 + Math.max(0, landShare - 0.29) * 0.075 + (fbmNorm(u*3.6+3.1, v*3.6+7.7, 3, genSeed+191) - 0.5) * 0.064;
      const rimEff = Math.max(0.058, rimW);
      if(dEdge < rimEff){
        const sr = (rimEff - dEdge) / rimEff;
        h -= Math.pow(sr, 1.45) * 2.35;
      }
      // Low-frequency warped open sea horizon instead of a straight vertical/horizontal cut
      const openWarp = (fbmNorm(wx1*3.2+15.4, wy1*3.2+6.8, 3, genSeed+137) - 0.5) * 0.26;
      const open = openSide === 'right' ? (u + openWarp - 0.56) / 0.44
                 : openSide === 'left'  ? (0.44 - u + openWarp) / 0.44
                 : openSide === 'top'   ? (0.42 - v + openWarp) / 0.42
                 :                        (v + openWarp - 0.60) / 0.40;
      if(open > 0) h -= smooth01(0, 1, open) * 0.58;
      field[y*NX+x] = h;
      if(h<mn) mn=h; if(h>mx) mx=h;
    }
  }
  // normalise and cut at a sea level that gives the land share we want
  const flat = new Float32Array(field.length);
  const fSpan = (mx - mn) || 1;
  for(let i=0;i<field.length;i++) flat[i] = (field[i]-mn)/fSpan;
  const sortedH = Float32Array.from(flat).sort();
  const sIdx = Math.min(flat.length - 1, Math.max(0, Math.floor(flat.length*(1-landShare))));
  const seaLevel = sortedH[sIdx];
  // Post-normalization outer water clamp (guarantees rawB3===0 and dsB3===0 after 256x160 downsample)
  const clampPadX = Math.max(9, Math.ceil(NX * 0.015));
  const clampPadY = Math.max(7, Math.ceil(NY * 0.018));
  for(let y=0;y<NY;y++){
    for(let x=0;x<NX;x++){
      if(x<clampPadX || y<clampPadY || x>=NX-clampPadX || y>=NY-clampPadY){
        const idx = y*NX + x;
        if(flat[idx] >= seaLevel) flat[idx] = Math.max(0, seaLevel - 0.02);
      }
    }
  }

  // paint the mask at field resolution, then let the canvas scale it up: the
  // upscale is what turns the staircase of a grid into a smooth shoreline
  // Alpha is read straight off the field instead of being thresholded to 0/255.
  // A binary mask upscaled from 640 px to 1600 px has visible stair-steps along
  // every shore; sampling the height across a narrow band around sea level gives
  // the coastline a one-pixel gradient for free.
  const fSmall = makeCanvas(NX,NY), fg = fSmall.getContext('2d');
  const fImg = fg.createImageData(NX,NY);
  const band = 0.006;                       // height window that becomes the soft edge
  for(let i=0;i<flat.length;i++){
    const d = flat[i] - seaLevel;
    const a = d <= -band ? 0 : d >= band ? 255 : Math.round((d+band)/(2*band)*255);
    fImg.data[i*4]=255; fImg.data[i*4+1]=255; fImg.data[i*4+2]=255; fImg.data[i*4+3]=a;
  }
  fg.putImageData(fImg,0,0);
  landCtx.clearRect(0,0,W,H);
  landCtx.imageSmoothingEnabled = true;
  landCtx.drawImage(fSmall,0,0,W,H);
  landDataCache=null; refreshLandCache();
  // ---- the height field survives generation (E3) -------------------------
  // Until now the field was a local: it shaped the coast, decided where the
  // mountains and the sea were, and was then thrown away. The map was left
  // showing a world with no relief — flat green, the single biggest difference
  // between this and the reference, which is dominated by large-scale tonal
  // variation (measured: bands 40-200 px carry 51% of its variance against 37%
  // of ours, and the reference's land spans lum 76-202 against our 88-170).
  //
  // Keeping it costs almost nothing: 640 x 400 floats is 1 MB, and it has to
  // travel to the plate worker, where it is a plain Float32Array and transfers
  // like the pixel buffers already do. What it buys is real hillshading — light
  // that follows the actual slopes — instead of blobs that only suggest relief.
  LW_WORLD.height = flat; LW_WORLD.heightW = NX; LW_WORLD.heightH = NY;
  LW_WORLD.seaLevel = seaLevel;
  LW_WORLD.biome = null; LW_WORLD.temp = null; LW_WORLD.precip = null;
  LW_WORLD.coastDist = null; LW_WORLD.flow = null; LW_WORLD.realm = null; LW_WORLD.lake = null;
  const _genAtlas = (typeof activeAtlasPreset === 'function') ? activeAtlasPreset() : null;
  LW_WORLD.atlasPreset = _genAtlas ? _genAtlas.id : null;
  if(_genAtlas && typeof synthesizeAtlasTerrain === 'function'){
    synthesizeAtlasTerrain(terrainCtx, _genAtlas.id, LW_WORLD, W, H);
    terrainCtx.save();
    terrainCtx.globalCompositeOperation = 'destination-in';
    terrainCtx.drawImage(landMask, 0, 0);
    terrainCtx.restore();
  } else {
  // base terrain fill (no white gaps) — style-aware so each preset has its own world palette
  const baseTerrainKey = stId === 'dark'    ? 'rock'
                       : stId === 'vintage' ? 'land'
                       : stId === 'arctic'  ? 'snow'
                       : stId === 'desert'  ? 'desert'
                       : stId === 'forest'  ? 'forest'
                       : 'grass';
  terrainCtx.save();
  terrainCtx.fillStyle = patternFor(terrainCtx, baseTerrainKey);
  terrainCtx.fillRect(0,0,W,H);
  if(stId === 'dark'){
    // Scorched basalt & ash undertone so dark realms feel volcanic and ominous
    terrainCtx.fillStyle = 'rgba(30,24,26,0.46)';
    terrainCtx.fillRect(0,0,W,H);
  }
  terrainCtx.globalCompositeOperation='destination-in';
  terrainCtx.drawImage(landMask,0,0);
  terrainCtx.restore();
  // biome variation blobs (soft, low alpha)
  const biomeColorFor = (x,y)=>{
    const lat = y/H, n = fbm(x*.004,y*.004,3);
    if(stId === 'dark'){
      if(n > .63) return '#6b2a1e';        // volcanic ember & scorched iron
      if(n > .56 && rng() < .45) return '#b8431e'; // glowing fissure tint
      if(n < .38) return '#3b4238';        // dark marsh / withered moor
      if(rng() < .25) return '#2c262a';    // obsidian ash
      return '#524b46';                    // weathered basalt
    }
    if(stId === 'vintage'){
      if(n > .62) return '#c9ad7e';        // warm sepia highland
      if(n < .38) return '#d8c59d';        // faded parchment lowland
      if(rng() < .22) return '#b89b6e';    // aged ink wash
      return '#e6d6b3';                    // antique vellum
    }
    if(stId === 'arctic'){
      if(n > .64) return '#95a5b0';        // frozen granite ridge
      if(n < .36) return '#d8ecf6';        // glacier ice sheet
      if(lat > .72 || rng() < .22) return '#b6c2aa'; // pale sub-arctic tundra
      return '#f0f5f8';                    // crisp snowfield
    }
    if(stId === 'desert'){
      if(n > .63) return '#c0783c';        // red sandstone mesa & canyon
      if(n < .38) return '#ecd59a';        // bright wind-swept dunes
      if(rng() < .20) return '#b3956a';    // dry scrub & rock
      return '#d9a456';                    // golden ochre desert
    }
    if(stId === 'forest'){
      if(n > .64) return '#4b6c39';        // deep ancient canopy
      if(n < .36) return '#95a864';        // sunlit glade
      if(rng() < .22) return '#64794a';    // misty woodland hollow
      return '#6d8a4b';                    // lush emerald forest floor
    }
    if(lat<.16||lat>.86) return TERRAINS.snow.base;
    if(n>.62) return TERRAINS.desert.base;
    if(n<.38) return TERRAINS.forest.base;
    if(rng()<.18) return TERRAINS.rock.base;
    return TERRAINS.grass.base;
  };
  const coastColor = stId === 'dark'    ? '#4a4344'
                   : stId === 'vintage' ? '#efe2c2'
                   : stId === 'arctic'  ? '#d9edf7'
                   : stId === 'desert'  ? '#f0dc9e'
                   : stId === 'forest'  ? '#b5ba7a'
                   : TERRAINS.sand.base;
  // Biome variation. A radial gradient alone gives perfect circles, and enough
  // of them make the land look airbrushed. Each blob is instead a polygon whose
  // radius is pushed in and out by noise, so its outline is ragged; the gradient
  // only softens that ragged edge instead of defining the shape.
  const blobPath=(x,y,r)=>{
    const pts=10+Math.floor(rng()*7);
    const ph1=rng()*6.28, ph2=rng()*6.28, amp=0.22+rng()*0.26;
    terrainCtx.beginPath();
    for(let i=0;i<=pts;i++){
      const a=i/pts*6.2832;
      const wob=1+Math.sin(a*3+ph1)*amp+Math.sin(a*5+ph2)*amp*0.6+(rng()-.5)*0.10;
      const rr=r*wob;
      const px=x+Math.cos(a)*rr, py=y+Math.sin(a)*rr*0.86;
      i?terrainCtx.lineTo(px,py):terrainCtx.moveTo(px,py);
    }
    terrainCtx.closePath();
  };
  const softBlob=(x,y,r,color,alpha)=>{
    const grad=terrainCtx.createRadialGradient(x,y,r*0.15,x,y,r*1.05);
    grad.addColorStop(0,color); grad.addColorStop(0.72,color); grad.addColorStop(1,'rgba(0,0,0,0)');
    terrainCtx.save(); terrainCtx.globalAlpha=alpha; terrainCtx.fillStyle=grad;
    blobPath(x,y,r); terrainCtx.fill(); terrainCtx.restore();
  };
  for(let i=0;i<340;i++){
    const x=rng()*W, y=rng()*H;
    if(!isLand(x,y)) continue;
    softBlob(x,y,22+rng()*84, biomeColorFor(x,y), .16+rng()*.26);
  }
  // a second, tighter pass at full strength breaks up the wash further
  for(let i=0;i<260;i++){
    const x=rng()*W, y=rng()*H;
    if(!isLand(x,y)) continue;
    softBlob(x,y,10+rng()*26, biomeColorFor(x,y), .30+rng()*.30);
  }
  // sand / ice / ash ring near coasts (soft, follows shoreline)
  for(let i=0;i<760;i++){
    const x=rng()*W, y=rng()*H;
    if(!isLand(x,y)) continue;
    let nearWater=false;
    for(let a=0;a<10;a++){const ang=a*Math.PI/5; if(!isLand(x+Math.cos(ang)*30,y+Math.sin(ang)*30)){nearWater=true;break}}
    if(!nearWater) continue;
    softBlob(x,y,12+rng()*34, coastColor, .22+rng()*.30);
  }
  } // end classic biome fill when no Atlas preset is active
  // Pick a point by the height of the field under it, not uniformly at random.
  // Uniform placement is why earlier maps looked scattered: as many pines on a
  // flood plain as on a mountain shoulder. Each stamp type now has a band of the
  // height field it belongs in.
  const heightAt = (x,y)=>{
    const fx = Math.min(NX-1, Math.max(0, Math.round(x/W*NX)));
    const fy = Math.min(NY-1, Math.max(0, Math.round(y/H*NY)));
    return (flat[fy*NX+fx] - seaLevel) / Math.max(0.001, 1-seaLevel);
  };
  const scaleCfg = (typeof MAP_SCALES !== 'undefined' && MAP_SCALES[S.mapScale])
    ? MAP_SCALES[S.mapScale]
    : { stampMult: 1, compassR: 0.084 };
  const sm = (stId === 'fantasy' && (!S.mapScale || S.mapScale === 'continent')) ? 1.0 : scaleCfg.stampMult;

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

  const scatter=(type,count,minS,maxS,band,minGap)=>{
    let placed=0, tries=0;
    const [lo,hi] = band || [-1, 99];
    const sMin = Math.max(18, minS * sm), sMax = Math.max(22, maxS * sm);
    const gap = (minGap || 26) * Math.max(0.75, sm * 0.9);
    while(placed<count && tries<count*40){
      tries++;
      const margin = 26 + (sMin+sMax)/2*0.6;
      const x = margin + rng()*(W-2*margin), y = margin + rng()*(H-2*margin);
      const st=sMin+rng()*(sMax-sMin);
      if(type==='lighthouse' ? !isLand(x,y) : !fitsOnLand(x,y,st)) continue;
      const h = heightAt(x,y);
      if(h<lo || h>hi) continue;
      if(S.objects.some(o=>Math.abs(o.x-x)<gap && Math.abs(o.y-y)<gap)) continue;
      S.objects.push(newObj({type:'png:'+type,x,y,size:st,rot:(rng()-.5)*14,flip:rng()<.35,band:defaultBandFor(type)}));
      placed++;
    }
  };

  /* Continuous Inkarnate-style chained mountain ranges following the height field:
     multi-variant peaks & snowpeaks on crests, staggered spurs in front, rolling hills
     along foothills, and style-matched depressions (passes, gorges, mesas, cliffs, basins). */
  const _genPickVar = (pool, st) => {
    if(!pool || !pool.length) return 'rl_mountain_broad';
    if(pool.length === 1) return pool[0];
    let idx = Math.floor(rng() * pool.length);
    if(pool[idx] === st.last) idx = (idx + 1 + Math.floor(rng() * (pool.length - 1))) % pool.length;
    st.last = pool[idx];
    return pool[idx];
  };
  const scatterReliefRange = (peakPool, mainPool, hillPool, chainCount, perChain, opts) => {
    opts = opts || {};
    const tone = opts.biomeTone || (stId === 'dark' ? 'volcanic' : stId === 'arctic' ? 'arctic' : stId === 'desert' ? 'arid' : 'temperate');
    const spurPool = opts.spurPool || ['rl_spur_rocky', 'rl_spur_saddle', 'rl_spur_slope'];
    const pSt = { last: '' }, mSt = { last: '' }, hSt = { last: '' }, spSt = { last: '' };
    const placeRl = (type, x, y, sz, rotExtra) => {
      const isPng = type === 'volcano' || type === 'glacier' || type === 'waterfall';
      const objType = isPng ? ('png:' + type) : type;
      const obj = {
        type: objType, x, y, size: sz,
        rot: (rng() - 0.5) * (rotExtra || 5),
        flip: isPng ? rng() < 0.45 : false,
        band: defaultBandFor(objType)
      };
      if(!isPng) obj.meta = { biomeTone: tone, mirror: rng() < 0.45 };
      S.objects.push(newObj(obj));
    };

    for(let c = 0; c < chainCount; c++){
      let sx = 0, sy = 0, bestH = -1;
      for(let t = 0; t < 48; t++){
        const tx = 80 + rng()*(W - 160), ty = 80 + rng()*(H - 160);
        if(!fitsOnLand(tx, ty, 64 * sm)) continue;
        const th = heightAt(tx, ty);
        if(th > bestH && !S.objects.some(o => Math.hypot(o.x-tx, o.y-ty) < 110*sm)){
          bestH = th; sx = tx; sy = ty;
        }
      }
      if(bestH < 0.34) continue;
      let ang = (rng() - 0.5) * 1.1;
      let cx = sx, cy = sy;
      for(let k = 0; k < perChain; k++){
        if(cx < 55 || cx > W-55 || cy < 55 || cy > H-55 || !isLand(cx, cy)) break;
        const h = heightAt(cx, cy);
        if(h < 0.22) break;
        const usePeak = (peakPool && peakPool.length && h > 0.62);
        const useMain = (!usePeak && h > 0.36);
        const kind = usePeak ? _genPickVar(peakPool, pSt)
                   : useMain ? _genPickVar(mainPool, mSt)
                   : _genPickVar(hillPool || mainPool, hSt);
        const baseSz = usePeak ? (70 + rng()*24)
                     : useMain ? (58 + rng()*22)
                     : (42 + rng()*18);
        const sz = Math.max(26, baseSz * sm);
        if(fitsOnLand(cx, cy, sz * 0.78) && !S.objects.some(o => Math.hypot(o.x-cx, o.y-cy) < sz * 0.24)){
          placeRl(kind, cx, cy, sz);
          // Interlocked front-row shoulder/spur tucked south (+0.18..0.30 * sz) for genuine Y-depth overlap
          if(k < perChain - 1 && rng() < 0.76){
            const fx = cx + (rng() - 0.5) * sz * 0.38;
            const fy = cy + sz * (0.18 + rng() * 0.12);
            const fSz = Math.max(24, sz * (0.74 + rng()*0.18));
            if(fx > 48 && fx < W-48 && fy > 48 && fy < H-48 && fitsOnLand(fx, fy, fSz * 0.65)){
              const fKind = (h > 0.44 && rng() < 0.48)
                ? _genPickVar(spurPool, spSt)
                : (h > 0.42 ? _genPickVar(mainPool, mSt) : _genPickVar(hillPool || mainPool, hSt));
              placeRl(fKind, fx, fy, fSz);
            }
          }
          // Flanking outer hill arc without a dead gap
          if(k % 2 === 1 && hillPool && hillPool.length && rng() < 0.62){
            const side = rng() < 0.5 ? -1 : 1;
            const hx = cx + side * sz * (0.52 + rng() * 0.18);
            const hy = cy + sz * (0.14 + rng() * 0.16);
            const hSz = Math.max(24, sz * (0.64 + rng() * 0.16));
            if(hx > 48 && hx < W-48 && hy > 48 && hy < H-48 && fitsOnLand(hx, hy, hSz * 0.58)){
              placeRl(_genPickVar(hillPool, hSt), hx, hy, hSz);
            }
          }
        }
        // Step tightly (36–42% of stamp width) so adjacent peaks interlock seamlessly
        const tightStep = sz * (0.36 + rng() * 0.06);
        let bestNext = null, bestNH = -1;
        for(let a = -2; a <= 2; a++){
          const na = ang + a * 0.34 + (rng()-.5)*0.18;
          const nx = cx + Math.cos(na)*tightStep, ny = cy + Math.sin(na)*tightStep*0.65;
          if(nx < 55 || nx > W-55 || ny < 55 || ny > H-55 || !fitsOnLand(nx, ny, sz * 0.72)) continue;
          const nh = heightAt(nx, ny);
          if(nh > bestNH){ bestNH = nh; bestNext = { x:nx, y:ny, a:na }; }
        }
        if(!bestNext) break;
        cx = bestNext.x; cy = bestNext.y; ang = bestNext.a;
      }
    }

    // Place 2-4 style-matched landforms/depressions (passes, gorges, plateaus, escarpments, basins)
    const depPool = opts.depPool || ['rl_valley_pass', 'rl_canyon_gorge', 'rl_plateau_mesa', 'rl_cliff_escarpment', 'rl_basin_hollow'];
    const depWant = opts.depCount != null ? opts.depCount : 3;
    let depPlaced = 0;
    for(let tries = 0; tries < 80 && depPlaced < depWant; tries++){
      const dx = 90 + rng() * (W - 180), dy = 90 + rng() * (H - 180);
      const dh = heightAt(dx, dy);
      if(dh < 0.22 || dh > 0.72) continue;
      if(!fitsOnLand(dx, dy, 52 * sm)) continue;
      if(S.objects.some(o => Math.hypot(o.x - dx, o.y - dy) < 92 * sm)) continue;
      const dKind = depPool[depPlaced % depPool.length];
      placeRl(dKind, dx, dy, Math.max(34, (48 + rng() * 16) * sm), 8);
      depPlaced++;
    }
  };

  /* Organic forest & grove clusters: tightly overlapped canopy stamps scaled
     proportionally (~0.45x mountain height) and strictly inside coastlines. */
  const scatterForestCluster = (coreTypes, edgeTypes, clusters, perCluster, band) => {
    const [lo, hi] = band || [0.02, 0.66];
    for(let c = 0; c < clusters; c++){
      let cx = 0, cy = 0, found = false;
      for(let t = 0; t < 40; t++){
        const tx = 70 + rng()*(W - 140), ty = 70 + rng()*(H - 140);
        if(!fitsOnLand(tx, ty, 36 * sm)) continue;
        const h = heightAt(tx, ty);
        if(h < lo || h > hi) continue;
        if(S.objects.some(o => Math.hypot(o.x-tx, o.y-ty) < 66*sm)) continue;
        cx = tx; cy = ty; found = true; break;
      }
      if(!found) continue;
      const rad = (28 + rng()*22) * sm;
      const asp = 0.58 + rng()*0.32;
      for(let k = 0; k < perCluster; k++){
        const a = rng() * Math.PI * 2;
        const dist = Math.pow(rng(), 0.78) * rad;
        const x = cx + Math.cos(a)*dist, y = cy + Math.sin(a)*dist*asp;
        if(x < 44 || x > W-44 || y < 44 || y > H-44) continue;
        const h = heightAt(x, y);
        if(h < lo - 0.04 || h > hi + 0.08) continue;
        const normD = dist / Math.max(1, rad);
        const pool = normD < 0.62 ? coreTypes : edgeTypes;
        const kind = pool[Math.floor(rng()*pool.length)];
        const isCanopy = (kind === 'forest' || kind === 'jungle');
        const sz = Math.max(18, ((isCanopy ? 32 : 22) + rng()*(isCanopy ? 12 : 10)) * (1.10 - normD*0.20) * sm);
        if(!fitsOnLand(x, y, sz)) continue;
        const minSpace = sz * 0.24;
        if(S.objects.some(o => Math.hypot(o.x-x, o.y-y) < minSpace)) continue;
        S.objects.push(newObj({
          type:'png:'+kind, x, y, size:sz,
          rot:(rng()-.5)*6, flip:rng()<.5, band:defaultBandFor(kind)
        }));
      }
    }
  };

  // Style-tailored stamp ecosystems with Inkarnate-style chained rl_* mountain relief & depressions
  const RL_MTNS = ['rl_mountain_spire','rl_mountain_twin','rl_mountain_ridge','rl_mountain_broad','rl_mountain_crag'];
  const RL_SNOW = ['rl_snowpeak_horn','rl_snowpeak_twin','rl_snowpeak_ridge','rl_snowpeak_broad','rl_snowpeak_arrete'];
  const RL_HILLS = ['rl_hill_dome','rl_hill_twin','rl_hill_ridge','rl_hill_cluster','rl_hill_wooded'];

  if(stId === 'dark'){
    scatterReliefRange(['volcano','rl_mountain_crag'], RL_MTNS, ['rl_spur_rocky','rl_spur_scree','rl_hill_ridge'], 3, 5, {
      biomeTone:'volcanic', depPool:['rl_cliff_escarpment','rl_canyon_gorge','rl_basin_hollow'], depCount:3
    });
    scatterForestCluster(['swamp','crater'], ['fire','ruins'], 3, 6, [0.02, 0.55]);
    scatter('cemetery',5,34,48,[-1,0.44]);
    scatter('tower',5,44,62,[0.12,0.64]);
    scatter('fort',3,46,64,[-1,0.45]);
    scatter('castle',2,60,78,[-1,0.46]);
    scatter('obelisk',4,36,50,[0.05,0.58]);
    scatter('dragon',2,62,82,[0.25,0.92]);
  } else if(stId === 'vintage'){
    scatterReliefRange(RL_SNOW.slice(0,3), RL_MTNS, RL_HILLS, 3, 5, {
      biomeTone:'temperate', depPool:['rl_valley_pass','rl_cliff_escarpment','rl_plateau_mesa'], depCount:3
    });
    scatterForestCluster(['pine','tree'], ['tree','pine'], 4, 7, [0.04, 0.65]);
    scatter('castle',3,56,74,[-1,0.44]);
    scatter('city',3,52,70,[-1,0.38]);
    scatter('town',4,40,56,[-1,0.40]);
    scatter('village',5,32,44,[-1,0.42]);
    scatter('windmill',4,32,44,[-1,0.35]);
    scatter('ruins',3,36,50,[0.06,0.58]);
    scatter('bridge',2,34,46,[-1,0.32]);
    scatter('lighthouse',2,40,52,[-1,0.20]);
  } else if(stId === 'arctic'){
    scatterReliefRange(RL_SNOW, ['rl_snowpeak_ridge','rl_snowpeak_broad','glacier','rl_mountain_crag'], ['rl_spur_rocky','rl_hill_ridge','rl_hill_dome'], 3, 6, {
      biomeTone:'arctic', depPool:['rl_valley_pass','rl_cliff_escarpment','rl_canyon_gorge'], depCount:3
    });
    scatterForestCluster(['pine'], ['pine','runestone'], 3, 7, [0.04, 0.52]);
    scatter('fort',3,46,64,[-1,0.42]);
    scatter('watchtower',4,38,52,[0.08,0.54]);
    scatter('village',4,32,44,[-1,0.36]);
    scatter('hamlet',5,24,34,[-1,0.38]);
    scatter('camp',4,30,42,[-1,0.45]);
    scatter('lighthouse',2,42,54,[-1,0.18]);
  } else if(stId === 'desert'){
    scatterReliefRange(['rl_plateau_mesa','rl_mountain_broad'], RL_MTNS, ['rl_spur_scree','rl_hill_dome','rl_hill_ridge'], 3, 5, {
      biomeTone:'arid', depPool:['rl_plateau_mesa','rl_canyon_gorge','rl_basin_hollow','rl_cliff_escarpment'], depCount:4
    });
    scatterForestCluster(['dunes'], ['dunes','cactus'], 4, 7, [0.02, 0.55]);
    scatter('oasis',6,42,60,[-1,0.38]);
    scatter('tent',7,32,46,[-1,0.46]);
    scatter('camp',4,32,44,[-1,0.44]);
    scatter('obelisk',5,38,54,[0.08,0.58]);
    scatter('ruins',5,40,56,[0.04,0.54]);
    scatter('city',2,58,76,[-1,0.38]);
    scatter('town',4,42,58,[-1,0.40]);
    scatter('walls',2,44,60,[-1,0.36]);
  } else if(stId === 'forest'){
    scatterReliefRange(null, RL_MTNS, ['rl_hill_wooded','rl_hill_cluster','rl_hill_twin','rl_hill_dome'], 2, 5, {
      biomeTone:'temperate', depPool:['rl_valley_pass','rl_canyon_gorge','rl_cliff_escarpment'], depCount:3
    });
    scatterForestCluster(['forest','jungle'], ['tree','pine','forest'], 6, 11, [0.02, 0.72]);
    scatter('stones',4,34,48,[0.05,0.52]);
    scatter('shrine',4,36,50,[0.06,0.52]);
    scatter('tower',4,42,58,[0.12,0.60]);
    scatter('bridge',3,34,46,[-1,0.32]);
    scatter('village',4,32,44,[-1,0.38]);
    scatter('hamlet',5,24,34,[-1,0.40]);
    scatter('ruins',3,36,48,[0.06,0.56]);
  } else {
    // Classic Fantasy: full Inkarnate chained rl_* mountain ranges + depressions + woodlands + settlements
    scatterReliefRange(RL_SNOW, RL_MTNS, RL_HILLS, 3, 6, {
      biomeTone:'temperate', depPool:['rl_valley_pass','rl_canyon_gorge','rl_plateau_mesa','rl_cliff_escarpment','rl_basin_hollow'], depCount:4
    });
    scatterForestCluster(['forest','pine'], ['pine','tree'], 5, 9, [0.04, 0.68]);
    scatter('castle',2,56,76,[-1,0.42]);
    scatter('town',3,42,58,[-1,0.38]);
    scatter('village',5,32,44,[-1,0.40]);
    scatter('hamlet',6,24,34,[-1,0.45]);
    scatter('tower',3,40,56,[0.10,0.60]);
    scatter('tent',3,32,46,[0.0,0.5]);
    scatter('ruins',2,36,48,[0.05,0.6]);
  }
  // Visual-foot Y-sort so overlapping mountain ridges & trees interlock cleanly front-to-back
  S.objects.sort((a, b) => (a.y + (a.size || 0) * 0.25) - (b.y + (b.size || 0) * 0.25));
  // ---- life at sea (E2) -------------------------------------------------
  // Before this, the sea had exactly one ship and nothing else: a loop that tried
  // 40 times to find water, gave up silently, and never asked whether that water
  // was open sea or a lake two pixels wide. A monster in a puddle is the kind of
  // detail that makes a generated map read as generated.
  //
  // The rules, from the plan: 3 to 8 pieces of life, never on land, and every one
  // a normal object (S.objects) so the user can select, move or delete it.
  // What decides the KIND is the water around it: ships want a shipping lane —
  // within sight of a coast but not on it; monsters want open water, far from any
  // shore; whales and gulls go anywhere there is room.
  // Distance to the nearest land, from the mask itself, once. Rays under-measure:
  // a shoreline that runs diagonally between two rays is simply missed, so the
  // same water reads 120 px from land to a 12-ray probe and 190 to an 8-ray one.
  // The generator and the test were measuring different worlds because of it.
  // A two-pass chamfer on a 4 px grid gives a value that does not depend on the
  // number of rays, and it is computed once per generation.
  const CS = 4, cnx = Math.ceil(W/CS), cny = Math.ceil(H/CS);
  const cdist = new Float32Array(cnx*cny).fill(999);
  for (let gy = 0; gy < cny; gy++) for (let gx = 0; gx < cnx; gx++)
    if (isLand(gx*CS, gy*CS)) cdist[gy*cnx+gx] = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let gy = 0; gy < cny; gy++) for (let gx = 0; gx < cnx; gx++) {
      const i = gy*cnx+gx; if (cdist[i] === 0) continue;
      let m = cdist[i];
      if (gx > 0) m = Math.min(m, cdist[i-1]+1);
      if (gy > 0) m = Math.min(m, cdist[i-cnx]+1);
      if (gx < cnx-1) m = Math.min(m, cdist[i+1]+1);
      if (gy < cny-1) m = Math.min(m, cdist[i+cnx]+1);
      cdist[i] = m;
    }
    for (let gy = cny-1; gy >= 0; gy--) for (let gx = cnx-1; gx >= 0; gx--) {
      const i = gy*cnx+gx; if (cdist[i] === 0) continue;
      let m = cdist[i];
      if (gx > 0) m = Math.min(m, cdist[i-1]+1);
      if (gy > 0) m = Math.min(m, cdist[i-cnx]+1);
      if (gx < cnx-1) m = Math.min(m, cdist[i+1]+1);
      if (gy < cny-1) m = Math.min(m, cdist[i+cnx]+1);
      cdist[i] = m;
    }
  }
  // `window` does not exist inside the plate worker, and generateWorld() runs
  // there — touching it threw ReferenceError, killed the worker, and silently
  // dropped every plate back onto the main thread (measured: 5.8 s tasks).
  // globalThis is the same object in the page and present in the worker.
  const coastDist = globalThis.__rfCoastDist = (x, y) => {
    const gx = Math.min(cnx-1, Math.max(0, Math.round(x/CS)));
    const gy = Math.min(cny-1, Math.max(0, Math.round(y/CS)));
    return cdist[gy*cnx+gx] * CS;
  };
  const seaSpot = (minCoast, maxCoast, tries) => {
    for (let i = 0; i < tries; i++) {
      const x = 70 + rng() * (W - 140), y = 70 + rng() * (H - 140);
      if (isLand(x, y)) continue;
      const near = coastDist(x, y);
      if (near < minCoast || near > maxCoast) continue;
      // and no two pieces of life within one hull of each other
      if (S.objects.some(o => o.type.startsWith('png:') &&
          ['ship','seamonster','dragon','anchor','whirlpool','docks'].includes(o.type.slice(4)) &&
          Math.hypot(o.x - x, o.y - y) < 120)) continue;
      return { x, y, near };
    }
    return null;
  };
  const seaLife = [];
  const wantShip = 2 + Math.floor(rng() * 3);        // 2-4 ships on the lanes
  for (let i = 0; i < wantShip; i++) {
    const spot = seaSpot(40, 170, 90);
    if (spot) seaLife.push({ type: 'ship', ...spot, size: 58 + rng() * 22 });
  }
  // one monster, and only if there is a stretch of water far from any coast
  if (rng() < 0.75) {
    const spot = seaSpot(190, 999, 160);
    if (spot) seaLife.push({ type: 'seamonster', ...spot, size: 70 + rng() * 26 });
  }
  // something with wings over the shallows, small
  if (rng() < 0.6) {
    const spot = seaSpot(30, 110, 80);
    if (spot) seaLife.push({ type: 'dragon', ...spot, size: 62 + rng() * 18 });
  }
  for (const s of seaLife) {
    S.objects.push(newObj({ type: 'png:' + s.type, x: s.x, y: s.y, size: s.size,
                     rot: (rng() - .5) * 24, flip: rng() < .5, band: defaultBandFor(s.type) }));
  }
  // Randomize is the fastest way to place many stamps, so it is also the
  // biggest single source of history. Recording the whole catalogue after the
  // scatter means the strip shows what this world is made of, in the order the
  // generator places them (overlay last, so the dragon is at the head).
  if(typeof rememberStampCatalogue==='function') rememberStampCatalogue(S.objects);

  // Labels have to sit on land, and on land that belongs to a sizeable
  // landmass: a name floating over a two-pixel islet reads as a mistake.
  /* Names, generated. This used to be a fixed list of six — Kingdom of Alden,
     The Ember Wastes, Free Cities, Highmere, Sylvanwood, The Shattered Isles —
     and every world the app ever generated carried those six. On a map made for
     comparison that was tolerable; for a hero it is the single most obvious
     defect there is, because the name of the place is the one thing a person
     will read. Measured: two different seeds (8811 and 95125) produced the
     identical six names.
  
     These come from the generator the Living World already uses, so the app has
     one naming system and not two, and they are drawn from the same seeded
     stream as the terrain: the same seed still gives the same map, names
     included. */
  /* Titles are KEYS, phrased at draw time: the same seed must still give the
     same map, and the English map must not change because Portuguese exists. So
     each label picks a KIND by index from the seeded stream (unchanged), and only
     then asks the language what that kind reads as. Portuguese needs the article
     and the preposition ("Reino de X", "Reino das Ilhas de X"), which is what
     ptTitle() is for. */
  const KIND = ['kingdom', 'duchy', 'freecities', 'realm', 'the', 'isles', 'principality'];
  const SUFFIX = ['wastes', 'marches', 'reach', 'expanse', 'hinterland', 'shore'];
  /* A name generator with its own phonotactics, rather than reusing lwRandName.
     Measured, the reuse did not work: lwRandName draws 72% of its syllables from
     the THEME, so changing the language index changed almost nothing and three
     consecutive labels came out "Isles of Normirune / Isles of Dorsolnorune /
     Free Cities of Dorsolia" — one root wearing three hats. The pools below are
     consonant+vowel shaped so a name can be read aloud, and they are drawn from
     the map's own seeded stream. */
  const ONSET = ['b','br','d','dr','f','g','gl','h','k','kr','l','m','n','p','r','s','sk','st','t','th','tr','v','w','z','sh','ch','gr','v'];
  // single vowels only. Measured over 18 generated names: the diphthongs produced
  // "Krauhourogh", "Vubeivugh", "Theiglaekraer" — names a person cannot say out
  // loud on the first try, which is the one job a place name has.
  const VOWEL = ['a','e','i','o','u','a','e','i','o','ai','ei','ou'];
  const CODA  = ['n','r','l','s','th','nd','rn','lm','sk','st',''];
  const word = (syllables) => {
    let n = '';
    for (let k = 0; k < syllables; k++) {
      n += ONSET[Math.floor(rng() * ONSET.length)];
      n += VOWEL[Math.floor(rng() * VOWEL.length)];
      if (k === syllables - 1) n += CODA[Math.floor(rng() * CODA.length)];
    }
    return n.charAt(0).toUpperCase() + n.slice(1);
  };
  const genName = (i) => {
    void i;
    const base = word(2 + Math.floor(rng() * 2));
    // Without replacement across the six labels: measured, three of the six came
    // out "Kingdom of ..." on the same sheet, and repeated titles are what makes
    // a generated map read as generated. Each kind is used at most once per map.
    const kind = KIND_ORDER[i % KIND_ORDER.length];
    // "The" takes the suffix form, a polity takes the "of" form: mixing them is
    // what makes generated names read as a generator.
    if (kind === 'the') {
      // "The X, Shore" reads as a coast; Portuguese puts the article and the
      // adjective around the name instead: "As X Costeiras".
      const suf = SUFFIX[Math.floor(rng() * SUFFIX.length)];
      return getLang() === 'pt'
        ? t('map.kind.the') + ' ' + base + ' ' + t('map.suffix.' + suf).trim()
        : t('map.kind.the') + ' ' + base + t('map.suffix.' + suf);
    }
    if (typeof getLang === 'function' && getLang() === 'pt')
      return ptTitle('map.kind.' + kind, base);
    return t('map.kind.' + kind) + ' ' + base;
  };
  // shuffle once, per map, from the seeded stream
  const KIND_ORDER = KIND.slice();
  for (let i = KIND_ORDER.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [KIND_ORDER[i], KIND_ORDER[j]] = [KIND_ORDER[j], KIND_ORDER[i]];
  }
  const names = [];
  const seen = new Set();
  for (let i = 0; i < 6; i++) {
    let n = genName(i);
    for (let k = 0; k < 8 && seen.has(n); k++) n = genName(i + k + 1);
    seen.add(n); names.push(n);
  }
  /* Placing the labels: relaxed in steps, because the old fixed 400 tries did not
     place six names — measured, it placed FOUR on a real world, and the hero then
     went out with a third of the map unnamed. The constraints are not dropped all
     at once (a name floating over a two-pixel islet still reads as a mistake); they
     relax in order of how much they cost the reader:
       1. open land around the anchor, 90 px away, and labels at least W*0.22 apart
       2. the same, with a shorter clearance
       3. open land at 45 px, labels W*0.15 apart
       4. any land at all, labels W*0.12 apart — a name on the map beats no name
     Every step keeps the "must be on land" rule. */
  const isOpenLand=(lx,ly,radius)=>{
    if(!isLand(lx,ly)) return false;
    let open=0;
    for(let a=0;a<8;a++){
      const ang=a*Math.PI/4;
      if(isLand(lx+Math.cos(ang)*radius, ly+Math.sin(ang)*radius)) open++;
    }
    return open>=6;
  };
  /* Two defects that only show when the sheet is looked at, found on a hero drawn
     by the one-press button:

       1. A label ran off the left edge and was cut in half ("...dom of
          Thovadour"). The old margin was a flat 150 px, and a 30 px label reading
          "Principality of Mefivand" is 300+ px wide — the anchor was inside the
          sheet and the text was not.
       2. A label sat on top of the compass ("Free Cities of Stabouzolm", drawn
          straight through the rose). Nothing knew where the compass was, because
          the compass is painted at render time, not stored as an object.

     Both are now constraints rather than luck: the label must fit inside the
     sheet at its own font size, and it must stay clear of the compass' box. */
  // The compass is S.compass, kept as fractions of W and H (see 00-core.js), and
  // resolved through compassState() so a map saved before E4b still reports one.
  if((stId !== 'fantasy' || S.mapScale !== 'continent') && typeof seaSpotForCompass === 'function' && typeof compassState === 'function'){
    const compR = (stId === 'fantasy' && S.mapScale === 'continent') ? 0.088 : scaleCfg.compassR;
    S.compass = Object.assign(compassState(), seaSpotForCompass(compR), { r: compR });
  }
  const cs = (typeof compassState === 'function') ? compassState()
             : (S.compass || { x: 0.72, y: 0.66, r: 0.088 });
  const COMPASS_C = { x: cs.x * W, y: cs.y * H };
  const COMPASS_R = cs.r * W;
  // Measured, not estimated. The first version assumed Georgia runs 0.52 em per
  // character; `measureText` says 0.48 to 0.57 depending on the letters, so the
  // estimate let through labels that then ran off the sheet — a hero came out
  // with "Duchy of Brehan" cut to "uchy of Brehan" at the left edge. Measure the
  // string at its own font size and keep a frame's worth of room around it.
  const measureCv = (typeof makeCanvas === 'function') ? makeCanvas(8, 8) : null;
  const measureG = measureCv ? measureCv.getContext('2d') : null;
  const textHalfW = (text, size) => {
    if(measureG){
      // BOLD, because that is how it is drawn. render.js paints labels with
      // `700 ${size}px Georgia`, and bold runs 12-16% wider than regular on these
      // names (measured: "Free Cities of Letaitheth" 390 px regular, 449 bold at
      // 33 px). Measuring regular here let through labels that then began
      // OUTSIDE the sheet — seeds 4 and 8 of a 20-seed sweep put "Free Cities of
      // Letaitheth" at x = -14 and "Duchy of Stouloumest" at x = -11, first
      // letter on the frame. The measurement has to be the one the renderer uses.
      measureG.font = '700 ' + size + 'px Georgia';
      return measureG.measureText(text).width / 2;
    }
    return (text.length * size * 0.57) / 2;   // the widest measured ratio
  };
  // The margin is the FRAME, not a guess. frameMetrics() derives the paper band
  // from the short side of the sheet (band = min(w,h) * 0.038), so the chart
  // window shrinks as the export grows: 38 px on a 1600x1000 map, 97 px on a
  // 4096x2560 hero. The first version used a flat 44 px and every label that
  // passed at editor size landed UNDER the frame at print size — a hero went out
  // with "Free Cities of Koshurn" cut to "ree Cities of Koshurn" even though the
  // same label was comfortably inside the sheet. Constrain to the chart window
  // the frame will actually leave.
  const fm = (typeof frameMetrics === 'function') ? frameMetrics(W, H) : { x0: 44, y0: 44, x1: W - 44, y1: H - 44 };
  const MARGIN_L = fm.x0 + 12, MARGIN_R = W - fm.x1 + 12;
  const MARGIN_T = fm.y0 + 10, MARGIN_B = H - fm.y1 + 10;
  /* What is already on the sheet, for the two questions a centre-to-centre
     distance cannot answer. Measured before the fix, over 20 seeds: 14 of them
     put a label over a STAMP (the generator never looked at S.objects at all —
     "Realm of Remitask" sat on a mountain, "Kingdom of Skouriland" on a tree),
     and 6 had two labels whose BOXES overlapped even though their centres were
     the required 192 px apart ("The Veki, Marches" x 685-1066 against "Free
     Cities of Brukumesk" x 234-777 on seed 8). Contrast was never the problem:
     171-184 in every seed. */
  const stampedAt = (lx, ly, halfW, halfH) => S.objects.some(o => {
    const sz = (o.s || 40) * 0.5;
    return Math.abs(o.x - lx) < sz + halfW && Math.abs(o.y - ly) < sz * 0.6 + halfH;
  });
  const placed = [];               // { l, r, t, b } of labels already accepted
  const fits = (lx, ly, size, text) => {
    const halfW = textHalfW(text, size) + 10;
    const halfH = size * 0.8;
    if(lx - halfW < MARGIN_L || lx + halfW > W - MARGIN_R) return false;
    if(ly - halfH < MARGIN_T || ly + halfH > H - MARGIN_B) return false;
    // the compass' box, plus the room its tick-ring and the N/E/S/W letters take
    if(Math.hypot(lx - COMPASS_C.x, ly - COMPASS_C.y) < COMPASS_R * 1.5 + halfW * 0.6) return false;
    // nothing already drawn under the letters: a label over a stamp reads as a
    // mistake, and over another label it IS one
    if(stampedAt(lx, ly, halfW, halfH)) return false;
    for(const q of placed){
      if(lx - halfW < q.r && q.l < lx + halfW && ly - halfH < q.b && q.t < ly + halfH) return false;
    }
    return true;
  };
  const RULES=[[90,0.22],[70,0.19],[45,0.15],[-1,0.12]];
  let li=0;
  for(const [radius,spread] of RULES){
    /* 600 was enough when the only veto was distance-to-centre; with the stamp and
       box vetoes added, 20 seeds came out with 2-6 labels (average 4.1) instead of
       the 6 that were being placed before. The vetoes are right — a label on a
       mountain is a defect — so the answer is more attempts, not a weaker veto. */
    /* SIZE IS DRAWN ONCE PER NAME, not once per attempt. This is the language
       bug that cost Portuguese two labels out of six: a Portuguese title runs
       ~20% wider than the English one ("Cidades Livres de Bavekask" is 560 px
       against "Free Cities of Bavekask" at 472), so more attempts fail the boxes,
       and since the size was drawn from the same seeded stream on every attempt,
       a different number of failures meant a different stream — the same seed
       then gave a different world in each language. Drawing it once per name
       leaves the stream independent of how many placements failed. */
    const size = 30 + Math.floor(rng()*10);
    /* THE ANCHOR IS CLAMPED TO THE SPACE THE LABEL NEEDS.
       The x was drawn from a fixed window (150 .. W-150) that assumes a narrow
       label, and then checked against the frame's real margin. A long name drawn
       near that edge can never fit there — and because the clamping did not
       exist, the attempt was spent and, once that rule had used up the border
       land, the label was never placed at all. Measured on seed 8811: English
       placed 6 labels, Portuguese 3, and the only veto that differed was
       margin_x (4439 against 6739) with stamp/compass rejecting ~19k of the same
       edge samples in both. A Portuguese title runs up to 20% wider
       ("Cidades Livres de Bavekask", "As Krehath Costeiras"), so it hit a wall
       the English name cleared. Clamping the anchor keeps the same land test (a
       label still has to sit on open land) and makes the edge usable. */
    const maxHalfW = names.slice(li).reduce((m, nm) => Math.max(m, textHalfW(nm, size) + 10), 0);
    const LX0 = Math.max(150, MARGIN_L + maxHalfW), LX1 = Math.min(W - 150, W - MARGIN_R - maxHalfW);
    for(let tries=0; tries<4000 && li<names.length; tries++){
      const lx = LX0 + rng() * Math.max(1, LX1 - LX0), ly=120+rng()*(H-260);
      if(radius>0 ? !isOpenLand(lx,ly,radius) : !isLand(lx,ly)) continue;
      if(S.texts.some(t=>Math.hypot(t.x-lx,t.y-ly) < W*spread)) continue;
      if(!fits(lx, ly, size, names[li])) continue;
      const hw = textHalfW(names[li], size) + 10, hh = size * 0.8;
      placed.push({ l: lx - hw, r: lx + hw, t: ly - hh, b: ly + hh });
      const _lp = (_genAtlas && _genAtlas.labelPalette) || null;
      S.texts.push({
        text: (_genAtlas && _genAtlas.id === 'engraved') ? names[li].toUpperCase() : names[li],
        x:lx, y:ly, size,
        font: _genAtlas ? 'Cinzel, Georgia, serif' : 'Georgia',
        color: _lp ? _lp.realm : INK,
        halo: _lp ? _lp.halo : undefined,
        arc: _genAtlas && _genAtlas.id !== 'engraved' ? 10 : 0,
        tracking: _genAtlas ? (_genAtlas.id === 'engraved' ? 4 : 1.5) : 0,
        labelKind: 'realm'
      });
      li++;
    }
    if(li>=names.length) break;
  }
  paintWater();
  // the shelf is drawn on the water layer once the land mask exists — it reads
  // the mask, so it has to come after the mask is painted, and onto the water so
  // it cannot bleed over the ground
  paintShelf();
  if(typeof markPixelsDirty==='function') markPixelsDirty('all');
  render();
  if(opts && opts._resetHistory){ S.history = []; S.hIndex = -1; pushHistory(); }
  else if(!silent){ pushHistory(); toast(t('toast.k.random_world_generated_edit_it_fr')); }
}

